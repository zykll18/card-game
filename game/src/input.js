// input.js — mouse and keyboard, translated into game intents.
//
// Clicks are delegated from the table root: a hand card, a board creature, or a hero
// bar each report what was clicked; main.js decides what that means given the current
// selection. Keyboard: 1–9 picks a hand card (or a ready attacker when none is picked),
// Space / Enter ends the turn, Esc cancels a selection, C concedes after a confirm.

/** Wire table clicks and keys to the handlers main.js supplies. */
export function bindInput(handlers) {
  document.getElementById('table').addEventListener('click', (event) => {
    const hand = event.target.closest('[data-hand]');
    if (hand) return handlers.onHandCard(Number(hand.dataset.hand));
    const creature = event.target.closest('[data-uid]');
    if (creature) return handlers.onCreature(creature.dataset.side, Number(creature.dataset.uid));
    const hero = event.target.closest('[data-hero]');
    if (hero) return handlers.onHero(hero.dataset.hero);
    return undefined;
  });

  document.getElementById('end-turn').addEventListener('click', () => handlers.onEndTurn());
  document.getElementById('concede').addEventListener('click', () => handlers.onConcede());

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') return handlers.onCancel();
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      return handlers.onEndTurn();
    }
    const digit = Number(event.key);
    if (digit >= 1 && digit <= 9) return handlers.onDigit(digit - 1);
    return undefined;
  });
}
