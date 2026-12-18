// rules.js — what may happen in a duel, and what happens when it does.
//
// Every action the player or the AI takes goes through here: playing a card from hand,
// attacking with a creature, ending the turn. Each returns a small event list the
// renderer turns into flashes and floating numbers, and each checks for a winner.
// Targets are described as { side, uid } for a creature or { side, hero: true }.

import { BOARD_LIMIT, beginTurn, drawCard, logLine, otherSide, summonInstance } from './state.js';
import { needsTarget } from './cards.js';

/** Can this side afford and legally play the card at hand index `i` right now? */
export function canPlay(state, sideKey, i) {
  const side = state[sideKey];
  const def = side.hand[i];
  if (!def || state.phase !== 'play' || state.active !== sideKey) return false;
  if (def.cost > side.mana) return false;
  if (def.kind === 'creature' && side.board.length >= BOARD_LIMIT) return false;
  if (def.kind === 'spell' && def.effect === 'buff' && side.board.length === 0) return false;
  return true;
}

/** Legal targets for a card that needs one (damage: anything; buff: own creatures). */
export function legalTargets(state, sideKey, def) {
  const targets = [];
  if (def.effect === 'buff') {
    for (const c of state[sideKey].board) targets.push({ side: sideKey, uid: c.uid });
    return targets;
  }
  for (const key of ['you', 'foe']) {
    targets.push({ side: key, hero: true });
    for (const c of state[key].board) targets.push({ side: key, uid: c.uid });
  }
  return targets;
}

/** Find a creature instance by uid on a side, or null. */
export function findCreature(state, sideKey, uid) {
  return state[sideKey].board.find((c) => c.uid === uid) ?? null;
}

/**
 * Play the card at hand index `i` for a side, at `target` when the card needs one.
 * Returns events: [{ type: 'summon'|'spell'|'damage'|'heal'|'draw', ... }].
 */
export function playCard(state, sideKey, i, target = null) {
  const side = state[sideKey];
  const def = side.hand[i];
  const events = [];
  if (!canPlay(state, sideKey, i)) return events;
  if (needsTarget(def) && !target) return events;
  side.hand.splice(i, 1);
  side.mana -= def.cost;

  if (def.kind === 'creature') {
    const creature = summonInstance(def);
    side.board.push(creature);
    logLine(state, `${side.name} summons ${def.name} (${def.atk}/${def.hp}).`);
    events.push({ type: 'summon', side: sideKey, uid: creature.uid });
    return events;
  }

  side.discard.push(def);
  logLine(state, `${side.name} casts ${def.name}.`);
  events.push({ type: 'spell', side: sideKey, name: def.name });
  if (def.effect === 'damage') {
    events.push(...dealDamage(state, target, def.amount));
  } else if (def.effect === 'draw') {
    for (let n = 0; n < def.amount; n++) drawCard(state, sideKey);
    events.push({ type: 'draw', side: sideKey });
  } else if (def.effect === 'buff') {
    const creature = findCreature(state, target.side, target.uid);
    if (creature) {
      creature.atk += def.amount;
      creature.hp += def.amount;
      creature.maxHp += def.amount;
      logLine(state, `${creature.def.name} swells to ${creature.atk}/${creature.hp}.`);
      events.push({ type: 'buff', side: target.side, uid: creature.uid });
    }
  } else if (def.effect === 'sweep') {
    const foeKey = otherSide(sideKey);
    for (const creature of [...state[foeKey].board]) {
      events.push(...dealDamage(state, { side: foeKey, uid: creature.uid }, def.amount));
    }
  } else if (def.effect === 'heal') {
    const healed = Math.min(def.amount, side.maxLife - side.life);
    side.life += healed;
    logLine(state, `${side.name} restores ${healed} life.`);
    events.push({ type: 'heal', side: sideKey, amount: healed });
  }
  checkWinner(state);
  return events;
}

/**
 * Deal damage to a hero or creature, honouring aegis, then sweep the dead.
 * Ember creatures bite the enemy hero on the way out. Returns damage/death events.
 */
export function dealDamage(state, target, amount) {
  const events = [];
  if (amount <= 0) return events;
  if (target.hero) {
    state[target.side].life -= amount;
    events.push({ type: 'damage', side: target.side, hero: true, amount });
    return events;
  }
  const creature = findCreature(state, target.side, target.uid);
  if (!creature) return events;
  if (creature.aegisUp) {
    creature.aegisUp = false;
    logLine(state, `${creature.def.name}'s aegis shatters, unharmed.`);
    events.push({ type: 'aegis', side: target.side, uid: creature.uid });
    return events;
  }
  creature.hp -= amount;
  events.push({ type: 'damage', side: target.side, uid: creature.uid, amount });
  events.push(...sweepDead(state));
  return events;
}

/** Remove creatures at or below 0 health; ember deaths strike the enemy hero. */
export function sweepDead(state) {
  const events = [];
  for (const sideKey of ['you', 'foe']) {
    const side = state[sideKey];
    const dead = side.board.filter((c) => c.hp <= 0);
    for (const creature of dead) {
      side.board.splice(side.board.indexOf(creature), 1);
      side.discard.push(creature.def);
      logLine(state, `${creature.def.name} falls.`);
      events.push({ type: 'death', side: sideKey, uid: creature.uid });
      if (creature.def.keywords.includes('ember')) {
        const foeKey = otherSide(sideKey);
        state[foeKey].life -= 1;
        logLine(state, `Its ember scorches ${state[foeKey].name} for 1.`);
        events.push({ type: 'damage', side: foeKey, hero: true, amount: 1 });
      }
    }
  }
  checkWinner(state);
  return events;
}

/** Creatures the defending side forces attackers to hit first (guard), if any. */
export function guardWall(state, defenderKey) {
  return state[defenderKey].board.filter((c) => c.def.keywords.includes('guard'));
}

/** May this creature attack right now, and what may it attack? */
export function attackTargets(state, sideKey, uid) {
  const creature = findCreature(state, sideKey, uid);
  if (!creature || !creature.ready || creature.attacked || creature.atk <= 0) return [];
  if (state.phase !== 'play' || state.active !== sideKey) return [];
  const foeKey = otherSide(sideKey);
  const guards = guardWall(state, foeKey);
  if (guards.length > 0) return guards.map((c) => ({ side: foeKey, uid: c.uid }));
  return [
    { side: foeKey, hero: true },
    ...state[foeKey].board.map((c) => ({ side: foeKey, uid: c.uid })),
  ];
}

/**
 * Attack with a creature: both combatants deal their attack to each other, drain
 * heals the attacker's hero, and the attacker is spent for the turn.
 */
export function attack(state, sideKey, uid, target) {
  const events = [];
  const legal = attackTargets(state, sideKey, uid);
  const ok = legal.some((t) => t.side === target.side && t.uid === target.uid && !!t.hero === !!target.hero);
  if (!ok) return events;
  const attacker = findCreature(state, sideKey, uid);
  attacker.attacked = true;
  const foeKey = otherSide(sideKey);

  if (target.hero) {
    logLine(state, `${attacker.def.name} strikes ${state[foeKey].name} for ${attacker.atk}.`);
    events.push(...dealDamage(state, { side: foeKey, hero: true }, attacker.atk));
    events.push(...drainHeal(state, sideKey, attacker, attacker.atk));
  } else {
    const defender = findCreature(state, foeKey, target.uid);
    logLine(state, `${attacker.def.name} crashes into ${defender.def.name}.`);
    events.push({ type: 'clash', side: sideKey, uid, foeUid: target.uid });
    const dealt = attacker.atk;
    events.push(...dealDamage(state, { side: foeKey, uid: target.uid }, dealt));
    events.push(...drainHeal(state, sideKey, attacker, dealt));
    // The defender deals its damage back in the clash, even if it died doing so.
    if (defender.atk > 0) {
      events.push(...dealDamage(state, { side: sideKey, uid }, defender.atk));
    }
  }
  checkWinner(state);
  return events;
}

/** Drain keyword: the hero regains life equal to the damage dealt. */
function drainHeal(state, sideKey, creature, dealt) {
  if (!creature.def.keywords.includes('drain') || dealt <= 0) return [];
  const side = state[sideKey];
  const healed = Math.min(dealt, side.maxLife - side.life);
  if (healed <= 0) return [];
  side.life += healed;
  logLine(state, `${creature.def.name} drains ${healed} life back.`);
  return [{ type: 'heal', side: sideKey, amount: healed }];
}

/** End the active side's turn and hand play to the other duelist. */
export function endTurn(state) {
  if (state.phase !== 'play') return [];
  const next = otherSide(state.active);
  if (next === 'you') state.turn += 1;
  logLine(state, next === 'you' ? `— Turn ${state.turn}: your move. —` : `— Vex takes the turn. —`);
  beginTurn(state, next);
  checkWinner(state);
  return [{ type: 'turn', side: next }];
}

/** A hero at or below 0 life ends the duel; both down is a draw for the defender. */
export function checkWinner(state) {
  if (state.phase !== 'play') return;
  const youDown = state.you.life <= 0;
  const foeDown = state.foe.life <= 0;
  if (!youDown && !foeDown) return;
  state.phase = 'over';
  state.winner = foeDown && !youDown ? 'you' : 'foe';
  logLine(state, state.winner === 'you' ? 'Vex crumbles into ash. Victory!' : 'Your embers gutter out. Defeat.');
}
