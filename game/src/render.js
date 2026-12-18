// render.js — painting the table: heroes, hands, boards, and the cards themselves.
//
// Rendering is a pure function of (state, ui) into the page's fixed regions; input.js
// owns clicks and main.js owns the flow. Cards are DOM, not canvas, so text stays crisp
// at any size and hover zoom is a CSS transform. The opponent's hand is shown as a fan
// of card backs with a count — you can read how many answers Vex is holding, not which.

import { KEYWORD_TEXT } from './cards.js';
import { ICONS, artSvg } from './art.js';
import { canPlay } from './rules.js';

const $ = (id) => document.getElementById(id);

/** A full card face, as it appears in the player's hand. */
export function cardFaceHtml(def, extraClass = '') {
  const stats = def.kind === 'creature'
    ? `<span class="stat atk">${ICONS.sword}${def.atk}</span>
       <span class="stat hp">${ICONS.heart}${def.hp}</span>`
    : `<span class="stat spell-kind">SPELL</span>`;
  return `<div class="card rarity-${def.rarity} ${extraClass}" data-card="${def.id}">
    <div class="card-top">
      <span class="cost">${def.cost}</span>
      <span class="card-name">${def.name}</span>
    </div>
    ${artSvg(def)}
    <div class="card-text">${def.text}</div>
    <div class="card-foot">${stats}</div>
  </div>`;
}

/** A creature standing on the board: compact, with live attack/health. */
function boardCreatureHtml(creature, ui, sideKey) {
  const def = creature.def;
  const keywords = def.keywords.map((k) => `<span class="kw kw-${k}">${KEYWORD_TEXT[k]}</span>`).join('');
  const classes = ['board-card', `rarity-${def.rarity}`];
  if (sideKey === 'you' && creature.ready && !creature.attacked && creature.atk > 0) classes.push('ready');
  if (creature.attacked) classes.push('spent');
  if (creature.aegisUp) classes.push('aegis-up');
  if (ui.selectedAttacker === creature.uid) classes.push('selected');
  if (ui.targetUids?.has(creature.uid)) classes.push('targetable');
  const hurt = creature.hp < creature.maxHp ? ' hurt' : '';
  return `<button class="${classes.join(' ')}" data-side="${sideKey}" data-uid="${creature.uid}"
      aria-label="${def.name}, ${creature.atk} attack, ${creature.hp} health">
    <span class="board-name">${def.name}</span>
    ${artSvg(def)}
    <span class="board-kws">${keywords}</span>
    <span class="stat atk">${ICONS.sword}${creature.atk}</span>
    <span class="stat hp${hurt}">${ICONS.heart}${creature.hp}</span>
    ${creature.aegisUp ? `<span class="aegis-badge">${ICONS.shield}</span>` : ''}
  </button>`;
}

/** Mana gems: filled for mana available, hollow for spent, capped at the maximum. */
function manaHtml(side) {
  let gems = '';
  for (let i = 0; i < side.maxMana; i++) {
    gems += `<span class="gem ${i < side.mana ? 'full' : 'spent'}">${ICONS.gem}</span>`;
  }
  return `<span class="mana" title="Mana">${gems}<span class="mana-num">${side.mana}/${side.maxMana}</span></span>`;
}

/** One hero bar: portrait, name, life, mana, deck and discard counts. */
function heroHtml(state, sideKey, ui) {
  const side = state[sideKey];
  const active = state.active === sideKey && state.phase === 'play';
  const targetable = ui.targetHero === sideKey;
  return `<button class="hero ${sideKey}${active ? ' active' : ''}${targetable ? ' targetable' : ''}"
      data-hero="${sideKey}" aria-label="${side.name}, ${side.life} life">
    <span class="portrait portrait-${sideKey}">${sideKey === 'you' ? ICONS.flame : ICONS.shield}</span>
    <span class="hero-names"><span class="hero-name">${side.name}</span>
    <span class="hero-title">${side.title}</span></span>
    <span class="hero-life">${ICONS.heart}<strong>${side.life}</strong></span>
    ${manaHtml(side)}
    <span class="pile" title="Deck">${ICONS.deck}${side.deck.length}</span>
    <span class="pile discard" title="Discard">${side.discard.length}</span>
  </button>`;
}

/** The opponent's hand: a fan of card backs. */
function foeHandHtml(state) {
  const n = state.foe.hand.length;
  const backs = Array.from({ length: n }, (_, i) =>
    `<span class="card-back" style="--i:${i};--n:${n}">${ICONS.flame}</span>`).join('');
  return `<div class="foe-hand" aria-label="Vex holds ${n} cards">${backs}
    <span class="foe-hand-count">${n} in hand</span></div>`;
}

/** The player's hand: face-up, playable cards lit, unplayable dimmed. */
function yourHandHtml(state, ui) {
  return state.you.hand.map((def, i) => {
    const playable = canPlay(state, 'you', i) && !ui.busy;
    const classes = ['hand-slot', playable ? 'playable' : 'unplayable'];
    if (ui.selectedHand === i) classes.push('selected');
    return `<button class="${classes.join(' ')}" data-hand="${i}"
      style="--i:${i};--n:${state.you.hand.length}"
      aria-label="Play ${def.name}, cost ${def.cost}">${cardFaceHtml(def)}</button>`;
  }).join('');
}

/** Paint the whole table from state + ui selection. */
export function renderTable(state, ui) {
  $('foe-zone').innerHTML = `
    <div class="hero-row">${heroHtml(state, 'foe', ui)}${foeHandHtml(state)}</div>
    <div class="board foe-board">${state.foe.board.map((c) => boardCreatureHtml(c, ui, 'foe')).join('')
      || '<div class="board-empty">Vex\'s board is empty</div>'}</div>`;
  $('you-zone').innerHTML = `
    <div class="board you-board">${state.you.board.map((c) => boardCreatureHtml(c, ui, 'you')).join('')
      || '<div class="board-empty">Your board is empty — play a creature</div>'}</div>
    <div class="hero-row">${heroHtml(state, 'you', ui)}
      <div class="hand">${yourHandHtml(state, ui)}</div></div>`;

  const banner = $('turn-banner');
  if (state.phase === 'over') {
    banner.textContent = state.winner === 'you' ? 'Victory' : 'Defeat';
  } else if (ui.hint) {
    banner.textContent = ui.hint;
  } else {
    banner.textContent = state.active === 'you'
      ? `Turn ${state.turn} — your move`
      : `Turn ${state.turn} — Vex is thinking…`;
  }
  $('end-turn').disabled = state.active !== 'you' || state.phase !== 'play' || ui.busy;
  $('combat-log').innerHTML = state.log.slice(-3).map((line) => `<div>${line}</div>`).join('');
}
