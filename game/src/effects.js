// effects.js — the juice: floating damage numbers, heal glows, and screen shake.
//
// Rules return event lists; this module turns them into transient DOM that floats over
// the table and removes itself. It reads positions from the live layout, so it runs
// after renderTable has painted the new state.

const layer = () => document.getElementById('fx-layer');

/** Centre point of an element, in page coordinates. */
function centreOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** The on-screen element an event points at (creature card or hero bar). */
function elementFor(event) {
  if (event.hero) return document.querySelector(`[data-hero="${event.side}"]`);
  return document.querySelector(`[data-side="${event.side}"][data-uid="${event.uid}"]`);
}

/** One floating label that rises and fades. */
function floatText(x, y, text, className) {
  const el = document.createElement('div');
  el.className = `fx-float ${className}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer().appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

/** Brief class pulse on an element (hit flash, summon glow, shield break). */
function pulse(el, className, ms = 450) {
  if (!el) return;
  el.classList.add(className);
  setTimeout(() => el.classList.remove(className), ms);
}

/** Play a list of rules events as visual effects. */
export function playEvents(events) {
  for (const event of events) {
    const el = elementFor(event);
    if (event.type === 'damage' && el) {
      const { x, y } = centreOf(el);
      floatText(x, y, `-${event.amount}`, 'fx-damage');
      pulse(el, 'fx-hit');
      if (event.hero && event.side === 'you') pulse(document.body, 'fx-shake', 320);
    } else if (event.type === 'heal') {
      const hero = document.querySelector(`[data-hero="${event.side}"]`);
      if (hero) {
        const { x, y } = centreOf(hero);
        floatText(x, y, `+${event.amount}`, 'fx-heal');
        pulse(hero, 'fx-healed');
      }
    } else if (event.type === 'summon' && el) {
      pulse(el, 'fx-summoned', 600);
    } else if (event.type === 'buff' && el) {
      const { x, y } = centreOf(el);
      floatText(x, y, '+2/+2', 'fx-buff');
      pulse(el, 'fx-healed');
    } else if (event.type === 'aegis' && el) {
      const { x, y } = centreOf(el);
      floatText(x, y, 'Aegis broken', 'fx-aegis');
    } else if (event.type === 'clash' && el) {
      pulse(el, 'fx-lunge', 380);
    }
  }
}

/** A burst of embers across the table, for the win screen. */
export function emberBurst(count = 42) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'fx-ember';
    el.style.left = `${Math.random() * 100}vw`;
    el.style.animationDelay = `${Math.random() * 0.9}s`;
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`);
    layer().appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }
}
