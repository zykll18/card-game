// state.js — the duel's state and how a fresh one is dealt.
//
// State is a plain object the rules mutate and the renderer reads. Each side ('you' and
// 'foe') has a hero, a deck, a hand, a board of creatures in play, and a discard pile.
// A creature in play is an instance: it remembers its card definition plus current
// attack/health, whether its aegis shield is up, and whether it may attack this turn.

import { DECK_LIST, cardById } from './cards.js';

export const HERO_LIFE = 30;
export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 9;
export const MANA_CAP = 10;

let nextInstanceId = 1;

/** A shuffled copy of the shared deck list, as card definitions. */
export function shuffledDeck(random = Math.random) {
  const deck = DECK_LIST.map(cardById);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** One duelist's side of the table. */
export function makeSide(name, title) {
  return {
    name,
    title,
    life: HERO_LIFE,
    maxLife: HERO_LIFE,
    mana: 0,
    maxMana: 0,
    fatigue: 0,
    deck: shuffledDeck(),
    hand: [],
    board: [],
    discard: [],
  };
}

/** Turn a card definition into a creature standing on the board. */
export function summonInstance(def) {
  return {
    uid: nextInstanceId++,
    def,
    atk: def.atk,
    hp: def.hp,
    maxHp: def.hp,
    aegisUp: def.keywords.includes('aegis'),
    ready: def.keywords.includes('rush'),
    attacked: false,
  };
}

/**
 * Deal a fresh duel. The player moves first with 4 cards; the AI answers with 5,
 * the usual compensation for going second. Difficulty bends the AI's starting life.
 */
export function newDuel(difficulty = 'standard') {
  const state = {
    turn: 1,
    active: 'you',
    phase: 'play', // 'play' | 'over'
    winner: null,
    difficulty,
    you: makeSide('You', 'Ember Duelist'),
    foe: makeSide('Vex', 'Ashen Warlock'),
    log: [],
  };
  if (difficulty === 'casual') state.foe.life = state.foe.maxLife = 24;
  if (difficulty === 'brutal') state.foe.life = state.foe.maxLife = 36;
  for (let i = 0; i < 4; i++) drawCard(state, 'you');
  for (let i = 0; i < 5; i++) drawCard(state, 'foe');
  beginTurn(state, 'you', false); // opening hand already dealt; no first draw
  logLine(state, 'The duel begins. Your move, Ember Duelist.');
  return state;
}

/** The other side's key. */
export function otherSide(side) {
  return side === 'you' ? 'foe' : 'you';
}

/** Append a line to the combat log (kept short; the renderer shows the tail). */
export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

/**
 * Draw one card for a side. An empty deck bites: fatigue damage grows by 1 each time,
 * and a full hand burns the drawn card into the discard pile.
 */
export function drawCard(state, sideKey) {
  const side = state[sideKey];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    logLine(state, `${side.name} reaches for a card that is not there — ${side.fatigue} fatigue.`);
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length >= HAND_LIMIT) {
    side.discard.push(card);
    logLine(state, `${side.name}'s hand is full; ${card.name} burns away.`);
    return null;
  }
  side.hand.push(card);
  return card;
}

/** Start a side's turn: grow and refill mana, wake its creatures, draw. */
export function beginTurn(state, sideKey, draw = true) {
  const side = state[sideKey];
  state.active = sideKey;
  if (sideKey === 'you' && state.turn > 1) {
    // turn counter advances when play comes back to the player
  }
  side.maxMana = Math.min(MANA_CAP, side.maxMana + 1);
  side.mana = side.maxMana;
  for (const creature of side.board) {
    creature.ready = true;
    creature.attacked = false;
  }
  if (draw) drawCard(state, sideKey);
}
