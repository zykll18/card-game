// cards.js — the Emberfall card pool: every creature and spell either duelist can draw.
//
// A card definition is plain data. Creatures carry cost / attack / health plus optional
// keywords the rules engine understands:
//   guard  — enemies must attack this creature before anything else
//   rush   — can attack the turn it is played (no summoning sickness)
//   aegis  — the first damage it would take is prevented, then the shield breaks
//   drain  — damage it deals also heals its hero
//   ember  — when it dies, deal 1 damage to the enemy hero
// Spells carry an effect name the rules engine resolves, with a numeric amount.
// `art` picks the silhouette drawn on the card face; `hue` tints its panel.

export const KEYWORD_TEXT = {
  guard: 'Guard',
  rush: 'Rush',
  aegis: 'Aegis',
  drain: 'Drain',
  ember: 'Ember',
};

export const CARD_POOL = [
  // --- cheap creatures: the early board ---
  { id: 'cinder-sprite', name: 'Cinder Sprite', kind: 'creature', cost: 1, atk: 2, hp: 1,
    keywords: ['rush'], art: 'sprite', hue: 24, rarity: 'common',
    text: 'Rush. A spark with somewhere to be.' },
  { id: 'ash-hound', name: 'Ash Hound', kind: 'creature', cost: 1, atk: 1, hp: 3,
    keywords: [], art: 'beast', hue: 18, rarity: 'common',
    text: 'It fetches. Mostly bones. Sometimes yours.' },
  { id: 'ember-squire', name: 'Ember Squire', kind: 'creature', cost: 2, atk: 2, hp: 3,
    keywords: [], art: 'knight', hue: 36, rarity: 'common',
    text: 'Polishes the sword. Sharpens the courage.' },
  { id: 'coal-golem', name: 'Coal Golem', kind: 'creature', cost: 2, atk: 1, hp: 5,
    keywords: ['guard'], art: 'golem', hue: 210, rarity: 'common',
    text: 'Guard. It does not move. That is the point.' },
  { id: 'flint-archer', name: 'Flint Archer', kind: 'creature', cost: 3, atk: 3, hp: 3,
    keywords: [], art: 'archer', hue: 96, rarity: 'common',
    text: 'Every arrow is a small, aimed argument.' },
  { id: 'pyre-adept', name: 'Pyre Adept', kind: 'creature', cost: 3, atk: 2, hp: 4,
    keywords: ['ember'], art: 'mage', hue: 280, rarity: 'rare',
    text: 'Ember: when this dies, deal 1 to the enemy hero.' },
  { id: 'slag-brute', name: 'Slag Brute', kind: 'creature', cost: 4, atk: 4, hp: 5,
    keywords: [], art: 'golem', hue: 14, rarity: 'common',
    text: 'Half statue, half landslide.' },
  { id: 'dusk-rider', name: 'Dusk Rider', kind: 'creature', cost: 4, atk: 4, hp: 3,
    keywords: ['rush'], art: 'rider', hue: 258, rarity: 'rare',
    text: 'Rush. Arrives before the thunder does.' },
  { id: 'hearth-warden', name: 'Hearth Warden', kind: 'creature', cost: 4, atk: 3, hp: 6,
    keywords: ['guard', 'drain'], art: 'knight', hue: 44, rarity: 'rare',
    text: 'Guard, Drain. The fire keeps what it guards.' },
  { id: 'storm-herald', name: 'Storm Herald', kind: 'creature', cost: 5, atk: 5, hp: 5,
    keywords: ['aegis'], art: 'mage', hue: 196, rarity: 'rare',
    text: 'Aegis. The first blow breaks on the weather.' },
  { id: 'magma-titan', name: 'Magma Titan', kind: 'creature', cost: 6, atk: 6, hp: 8,
    keywords: ['guard'], art: 'golem', hue: 8, rarity: 'epic',
    text: 'Guard. The mountain stood up to object.' },
  { id: 'phoenix-kin', name: 'Phoenix Kin', kind: 'creature', cost: 6, atk: 6, hp: 4,
    keywords: ['rush', 'ember'], art: 'phoenix', hue: 32, rarity: 'epic',
    text: 'Rush, Ember: when this dies, deal 1 to the enemy hero.' },
  { id: 'emberfall-dragon', name: 'Emberfall Dragon', kind: 'creature', cost: 8, atk: 8, hp: 8,
    keywords: ['aegis'], art: 'dragon', hue: 0, rarity: 'legendary',
    text: 'Aegis. The sky, briefly, is on fire.' },

  // --- spells: reach, removal, recovery ---
  { id: 'spark-bolt', name: 'Spark Bolt', kind: 'spell', cost: 1, effect: 'damage', amount: 2,
    art: 'bolt', hue: 48, rarity: 'common',
    text: 'Deal 2 damage to any creature or hero.' },
  { id: 'kindle', name: 'Kindle', kind: 'spell', cost: 2, effect: 'draw', amount: 2,
    art: 'flame', hue: 30, rarity: 'common',
    text: 'Draw 2 cards.' },
  { id: 'forge-blessing', name: 'Forge Blessing', kind: 'spell', cost: 2, effect: 'buff', amount: 2,
    art: 'anvil', hue: 40, rarity: 'common',
    text: 'Give a friendly creature +2/+2.' },
  { id: 'searing-wave', name: 'Searing Wave', kind: 'spell', cost: 4, effect: 'sweep', amount: 2,
    art: 'wave', hue: 16, rarity: 'rare',
    text: 'Deal 2 damage to all enemy creatures.' },
  { id: 'hearth-rest', name: 'Hearth Rest', kind: 'spell', cost: 3, effect: 'heal', amount: 6,
    art: 'hearth', hue: 52, rarity: 'common',
    text: 'Restore 6 life to your hero.' },
  { id: 'falling-star', name: 'Falling Star', kind: 'spell', cost: 5, effect: 'damage', amount: 5,
    art: 'star', hue: 222, rarity: 'epic',
    text: 'Deal 5 damage to any creature or hero.' },
];

// The 24-card deck both duelists shuffle up: two copies of the commons and rares that
// shape a curve, one each of the finishers. Same list for player and AI — the duel is
// decided by play, not by deck.
export const DECK_LIST = [
  'cinder-sprite', 'cinder-sprite', 'ash-hound', 'ash-hound',
  'ember-squire', 'ember-squire', 'coal-golem', 'coal-golem',
  'spark-bolt', 'spark-bolt', 'flint-archer', 'flint-archer',
  'pyre-adept', 'pyre-adept', 'kindle', 'forge-blessing',
  'slag-brute', 'slag-brute', 'dusk-rider', 'hearth-warden',
  'searing-wave', 'storm-herald', 'magma-titan', 'emberfall-dragon',
];

const BY_ID = new Map(CARD_POOL.map((card) => [card.id, card]));

/** Look up a card definition by id. */
export function cardById(id) {
  return BY_ID.get(id);
}

/** Does this card need a target chosen before it can be played? */
export function needsTarget(def) {
  return def.kind === 'spell' && (def.effect === 'damage' || def.effect === 'buff');
}
