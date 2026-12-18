// main.js — Emberfall Duels: screens, flow, and the duel loop.
//
// Screens: title (with difficulty and how-to-play), the table, and the win/loss
// verdict. The player's clicks build a selection (a hand card awaiting a target, or a
// ready creature awaiting someone to hit); rules.js validates and applies every action.
// After the player ends the turn, Vex acts one step at a time on a timer so each play
// can be watched. A ?stage= parameter deals a fixed mid-duel / victory / defeat scene,
// which doubles as a demo of the table without playing a whole game first.

import { newDuel, summonInstance, logLine } from './state.js';
import { attack, attackTargets, canPlay, endTurn, legalTargets, playCard } from './rules.js';
import { needsTarget, cardById } from './cards.js';
import { planStep } from './ai.js';
import { renderTable } from './render.js';
import { emberBurst, playEvents } from './effects.js';
import { bindInput } from './input.js';

let state = null;
const ui = {
  busy: false,
  selectedHand: null,
  selectedAttacker: null,
  targetUids: new Set(),
  targetHero: null,
  hint: null,
};

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function showScreen(name) {
  for (const screen of ['title', 'game', 'over']) {
    $(`screen-${screen}`).hidden = screen !== name;
  }
}

function clearSelection() {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.targetUids = new Set();
  ui.targetHero = null;
  ui.hint = null;
}

function paint(events = []) {
  renderTable(state, ui);
  if (events.length) playEvents(events);
  if (state.phase === 'over') setTimeout(showVerdict, 900);
}

/** Start a fresh duel at the chosen difficulty and show the table. */
function startDuel(difficulty) {
  state = newDuel(difficulty);
  clearSelection();
  ui.busy = false;
  showScreen('game');
  paint();
}

/** The win/loss verdict screen, with the duel's final numbers. */
function showVerdict() {
  const won = state.winner === 'you';
  $('verdict-title').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('verdict-title').className = won ? 'verdict won' : 'verdict lost';
  $('verdict-text').textContent = won
    ? `Vex crumbles into ash on turn ${state.turn}. The embers are yours, Duelist — ${state.you.life} life to spare.`
    : `Your embers gutter out on turn ${state.turn}. Vex keeps the ash, this time, with ${state.foe.life} life remaining.`;
  showScreen('over');
  if (won) emberBurst();
}

// --- player intents ---------------------------------------------------------

function onHandCard(index) {
  if (!state || ui.busy || state.active !== 'you' || state.phase !== 'play') return;
  if (ui.selectedHand === index) return cancel();
  if (!canPlay(state, 'you', index)) return;
  const def = state.you.hand[index];
  clearSelection();
  if (needsTarget(def)) {
    ui.selectedHand = index;
    const targets = legalTargets(state, 'you', def);
    ui.targetUids = new Set(targets.filter((t) => !t.hero).map((t) => t.uid));
    ui.targetHero = targets.find((t) => t.hero)?.side ?? null;
    ui.hint = `${def.name}: choose a target (Esc to cancel)`;
    paint();
  } else {
    paint(playCard(state, 'you', index));
  }
}

function onCreature(sideKey, uid) {
  if (!state || ui.busy || state.active !== 'you' || state.phase !== 'play') return;
  if (ui.selectedHand !== null && ui.targetUids.has(uid)) {
    const index = ui.selectedHand;
    clearSelection();
    return paint(playCard(state, 'you', index, { side: sideKey, uid }));
  }
  if (ui.selectedAttacker !== null && ui.targetUids.has(uid)) {
    const attacker = ui.selectedAttacker;
    clearSelection();
    return paint(attack(state, 'you', attacker, { side: sideKey, uid }));
  }
  if (sideKey === 'you') {
    const targets = attackTargets(state, 'you', uid);
    clearSelection();
    if (targets.length > 0) {
      ui.selectedAttacker = uid;
      ui.targetUids = new Set(targets.filter((t) => !t.hero).map((t) => t.uid));
      ui.targetHero = targets.find((t) => t.hero)?.side ?? null;
      ui.hint = ui.targetHero
        ? 'Choose who to attack — Vex, or one of their creatures'
        : 'A Guard blocks the way — attack it first';
    }
    paint();
  }
}

function onHero(sideKey) {
  if (!state || ui.busy || state.active !== 'you' || state.phase !== 'play') return;
  if (ui.selectedHand !== null && ui.targetHero === sideKey) {
    const index = ui.selectedHand;
    clearSelection();
    paint(playCard(state, 'you', index, { side: sideKey, hero: true }));
  } else if (ui.selectedAttacker !== null && ui.targetHero === sideKey) {
    const attacker = ui.selectedAttacker;
    clearSelection();
    paint(attack(state, 'you', attacker, { side: sideKey, hero: true }));
  }
}

function cancel() {
  clearSelection();
  if (state) paint();
}

async function onEndTurn() {
  if (!state || ui.busy || state.active !== 'you' || state.phase !== 'play') return;
  clearSelection();
  ui.busy = true;
  paint(endTurn(state));
  await wait(650);
  // Vex acts one visible step at a time until the plan says end.
  for (let guard = 0; guard < 40 && state.phase === 'play' && state.active === 'foe'; guard++) {
    const step = planStep(state);
    if (step.kind === 'end') break;
    if (step.kind === 'play') paint(playCard(state, 'foe', step.index, step.target));
    else paint(attack(state, 'foe', step.uid, step.target));
    await wait(780);
  }
  if (state.phase === 'play' && state.active === 'foe') paint(endTurn(state));
  ui.busy = false;
  paint();
}

function onConcede() {
  if (!state || state.phase !== 'play') return;
  state.phase = 'over';
  state.winner = 'foe';
  logLine(state, 'You lower your hand and concede.');
  paint();
}

function onDigit(index) {
  if (!state || ui.busy || state.active !== 'you') return;
  if (index < state.you.hand.length) return onHandCard(index);
  const ready = state.you.board.filter((c) => c.ready && !c.attacked);
  const creature = ready[index - state.you.hand.length];
  if (creature) onCreature('you', creature.uid);
}

// --- staged demo scenes (?stage=mid|win|loss) --------------------------------

function stageScene(kind) {
  state = newDuel('standard');
  clearSelection();
  ui.busy = false;
  const put = (sideKey, id, ready = true) => {
    const creature = summonInstance(cardById(id));
    creature.ready = ready;
    state[sideKey].board.push(creature);
    return creature;
  };
  state.turn = 7;
  state.you.life = 21;
  state.foe.life = 17;
  state.you.maxMana = state.you.mana = 6;
  state.foe.maxMana = state.foe.mana = 5;
  put('you', 'hearth-warden');
  const archer = put('you', 'flint-archer');
  archer.hp = 2;
  put('you', 'cinder-sprite');
  put('foe', 'coal-golem');
  put('foe', 'slag-brute');
  const adept = put('foe', 'pyre-adept');
  adept.hp = 3;
  state.you.hand = ['emberfall-dragon', 'spark-bolt', 'dusk-rider', 'kindle', 'forge-blessing']
    .map(cardById);
  state.foe.hand = ['searing-wave', 'magma-titan', 'ash-hound', 'hearth-rest'].map(cardById);
  state.log = [
    'Vex summons Slag Brute (4/5).',
    'Flint Archer crashes into Pyre Adept.',
    '— Turn 7: your move. —',
    'You draw Forge Blessing.',
  ];
  if (kind === 'win') {
    state.foe.life = 0;
    state.phase = 'over';
    state.winner = 'you';
    showScreen('game');
    paint();
    showVerdict();
    return;
  }
  if (kind === 'loss') {
    state.you.life = 0;
    state.phase = 'over';
    state.winner = 'foe';
    showScreen('game');
    paint();
    showVerdict();
    return;
  }
  showScreen('game');
  paint();
}

// --- boot --------------------------------------------------------------------

bindInput({
  onHandCard,
  onCreature,
  onHero,
  onEndTurn,
  onConcede,
  onCancel: cancel,
  onDigit,
});

for (const button of document.querySelectorAll('[data-difficulty]')) {
  button.addEventListener('click', () => startDuel(button.dataset.difficulty));
}
$('rematch').addEventListener('click', () => startDuel(state?.difficulty ?? 'standard'));
$('to-title').addEventListener('click', () => showScreen('title'));

const stage = new URLSearchParams(location.search).get('stage');
if (stage === 'mid' || stage === 'win' || stage === 'loss') stageScene(stage);
else showScreen('title');
