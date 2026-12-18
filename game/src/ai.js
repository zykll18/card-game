// ai.js — Vex, the Ashen Warlock: how the opponent takes its turn.
//
// The AI plans one action at a time so the renderer can animate each step: planStep
// returns the next single action ('play', 'attack', or 'end') given the state, and the
// caller applies it through rules.js, waits a beat, then asks again. Its heuristics:
// spend mana on the biggest creatures first, remove threats that out-trade its board,
// take favourable trades, respect guard, and go for the hero when ahead or when lethal
// is on the table. Difficulty bends how carefully it trades.

import { attackTargets, canPlay, findCreature, guardWall } from './rules.js';
import { needsTarget } from './cards.js';

/** Rough worth of a creature on the board, for trade arithmetic. */
export function creatureValue(creature) {
  let value = creature.atk * 1.15 + creature.hp;
  if (creature.def.keywords.includes('guard')) value += 1.2;
  if (creature.def.keywords.includes('drain')) value += 1.0;
  if (creature.aegisUp) value += 1.6;
  if (creature.def.keywords.includes('ember')) value += 0.6;
  return value;
}

/** Total attack a side could send at the hero next turn, ignoring guard. */
export function boardThreat(state, sideKey) {
  return state[sideKey].board.reduce((sum, c) => sum + c.atk, 0);
}

/**
 * The AI's next action. Returns { kind: 'play', index, target? },
 * { kind: 'attack', uid, target }, or { kind: 'end' }.
 */
export function planStep(state) {
  const foe = state.foe;
  const careful = state.difficulty !== 'casual';

  // Lethal first: if ready attackers can finish the hero (no guard in the way),
  // stop developing and swing.
  const ready = foe.board.filter((c) => c.ready && !c.attacked && c.atk > 0);
  const guards = guardWall(state, 'you');
  if (guards.length === 0) {
    const swing = ready.reduce((sum, c) => sum + c.atk, 0);
    if (swing >= state.you.life && ready.length > 0) {
      return { kind: 'attack', uid: ready[0].uid, target: { side: 'you', hero: true } };
    }
  }

  // Play cards: biggest creature the mana allows, then useful spells.
  const play = choosePlay(state, careful);
  if (play) return play;

  // Attack with whatever is ready, best trade first.
  for (const creature of ready) {
    const target = chooseAttackTarget(state, creature, careful);
    if (target) return { kind: 'attack', uid: creature.uid, target };
  }
  return { kind: 'end' };
}

/** Pick a card to play from the AI's hand, or null to move on to attacks. */
function choosePlay(state, careful) {
  const foe = state.foe;
  let best = null;
  for (let i = 0; i < foe.hand.length; i++) {
    if (!canPlay(state, 'foe', i)) continue;
    const def = foe.hand[i];
    let score = -1;
    let target = null;
    if (def.kind === 'creature') {
      score = def.cost * 2 + def.atk + def.hp * 0.6;
    } else if (def.effect === 'sweep') {
      const victims = state.you.board.filter((c) => c.hp <= def.amount && !c.aegisUp);
      score = victims.length >= 2 ? 9 : victims.length === 1 && careful ? 3 : -1;
    } else if (def.effect === 'damage') {
      target = removalTarget(state, def.amount, careful);
      score = target ? 8 : def.amount >= state.you.life ? 20 : -1;
      if (!target && score === 20) target = { side: 'you', hero: true };
    } else if (def.effect === 'buff') {
      const own = [...foe.board].sort((a, b) => creatureValue(b) - creatureValue(a))[0];
      if (own && (own.ready && !own.attacked)) {
        score = 6;
        target = { side: 'foe', uid: own.uid };
      }
    } else if (def.effect === 'draw') {
      score = foe.hand.length <= 3 ? 5 : 2;
    } else if (def.effect === 'heal') {
      score = foe.life <= 14 ? 7 : -1;
    }
    if (score >= 0 && (!best || score > best.score)) best = { kind: 'play', index: i, target, score };
  }
  if (!best) return null;
  const def = foe.hand[best.index];
  if (needsTarget(def) && !best.target) return null;
  return { kind: 'play', index: best.index, target: best.target };
}

/** A creature worth spending a damage spell on: dies to it and matters. */
function removalTarget(state, amount, careful) {
  const candidates = state.you.board
    .filter((c) => !c.aegisUp && c.hp <= amount)
    .sort((a, b) => creatureValue(b) - creatureValue(a));
  const top = candidates[0];
  if (!top) return null;
  if (careful && creatureValue(top) < amount * 0.9) return null;
  return { side: 'you', uid: top.uid };
}

/** Where one ready creature should swing: favourable trade, else the hero. */
function chooseAttackTarget(state, creature, careful) {
  const targets = attackTargets(state, 'foe', creature.uid);
  if (targets.length === 0) return null;
  const heroTarget = targets.find((t) => t.hero);
  const creatureTargets = targets.filter((t) => !t.hero);

  // Favourable trade: kill something worth more than what we lose.
  let bestTrade = null;
  for (const target of creatureTargets) {
    const defender = findCreature(state, 'you', target.uid);
    const kills = !defender.aegisUp && creature.atk >= defender.hp;
    const survives = defender.atk < creature.hp || creature.aegisUp;
    const gain = (kills ? creatureValue(defender) : 0) - (survives ? 0 : creatureValue(creature));
    if (kills && gain > 0 && (!bestTrade || gain > bestTrade.gain)) {
      bestTrade = { target, gain };
    }
  }
  if (bestTrade && (careful || bestTrade.gain > 2)) return bestTrade.target;

  // Behind on board and facing a big threat: trade into it even at a loss.
  if (careful && creatureTargets.length > 0) {
    const threat = boardThreat(state, 'you');
    const biggest = creatureTargets
      .map((t) => ({ t, c: findCreature(state, 'you', t.uid) }))
      .sort((a, b) => b.c.atk - a.c.atk)[0];
    if (threat >= 9 && biggest.c.atk >= 5 && creature.atk >= biggest.c.hp) return biggest.t;
  }

  // Guard leaves no choice; otherwise the hero is the default.
  if (!heroTarget) return creatureTargets[0] ?? null;
  return heroTarget;
}
