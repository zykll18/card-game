// art.js — the card-face silhouettes: small original SVG shapes, one per creature kind
// and spell school, drawn in a deep tone over the card's tinted panel. No images are
// loaded; every glyph is a path written here.

const GLYPHS = {
  sprite: '<circle cx="50" cy="42" r="16"/><path d="M50 8 L58 30 L42 30 Z"/><path d="M22 70 Q50 52 78 70 L70 88 Q50 76 30 88 Z"/>',
  beast: '<path d="M14 66 Q10 44 30 38 L44 24 L52 34 L74 30 L88 42 L78 52 L84 72 L70 72 L64 58 L38 58 L32 74 L20 74 Z"/><circle cx="72" cy="42" r="3" fill="#ffd9a0"/>',
  knight: '<path d="M50 10 L66 20 L66 44 Q66 66 50 78 Q34 66 34 44 L34 20 Z"/><path d="M50 24 L50 64 M38 38 L62 38" stroke="#ffd9a0" stroke-width="5" fill="none"/>',
  golem: '<path d="M30 88 L26 46 L38 26 L62 26 L74 46 L70 88 L56 88 L54 62 L46 62 L44 88 Z"/><circle cx="43" cy="40" r="3.4" fill="#ffb35c"/><circle cx="57" cy="40" r="3.4" fill="#ffb35c"/>',
  archer: '<path d="M34 12 Q72 50 34 88" stroke-width="6" fill="none" stroke="currentColor"/><path d="M34 12 L34 88" stroke-width="2.4" fill="none" stroke="currentColor"/><path d="M30 50 L84 50 M72 40 L86 50 L72 60" stroke-width="5" fill="none" stroke="currentColor"/>',
  mage: '<path d="M50 8 L78 52 L22 52 Z"/><path d="M36 52 L64 52 L70 90 L30 90 Z"/><circle cx="50" cy="66" r="6" fill="#ffd9a0"/>',
  rider: '<path d="M16 74 Q30 52 52 54 L66 34 L78 40 L68 58 L84 74 L72 78 L58 66 L34 68 L28 82 L18 82 Z"/><path d="M52 54 L46 30 L58 22 L64 38 Z"/>',
  phoenix: '<path d="M50 34 Q44 14 58 6 Q56 22 66 30 Q84 16 92 22 Q80 34 70 40 Q84 44 88 56 Q70 56 60 66 L56 90 L50 74 L44 90 L40 66 Q30 56 12 56 Q16 44 30 40 Q20 34 8 22 Q16 16 34 30 Q44 22 42 6 Q56 14 50 34 Z"/>',
  dragon: '<path d="M50 46 Q30 18 8 14 Q20 34 26 48 Q12 44 6 52 Q24 60 34 58 L38 84 L46 66 L54 66 L62 84 L66 58 Q76 60 94 52 Q88 44 74 48 Q80 34 92 14 Q70 18 50 46 Z"/><path d="M44 40 L50 26 L56 40 L54 54 L46 54 Z"/>',
  bolt: '<path d="M56 6 L24 56 L46 56 L38 94 L78 40 L54 40 Z"/>',
  flame: '<path d="M50 6 Q62 30 74 44 Q86 60 76 78 Q66 94 50 94 Q34 94 24 78 Q14 60 28 42 Q34 34 38 24 Q42 34 48 38 Q44 20 50 6 Z"/>',
  anvil: '<path d="M12 34 L74 34 L92 44 L74 54 L58 54 L58 68 L70 68 L70 82 L30 82 L30 68 L42 68 L42 54 L26 54 Z"/>',
  wave: '<path d="M6 62 Q24 38 44 52 Q64 66 82 44 Q90 34 96 40 L94 78 Q76 62 56 74 Q34 86 16 74 Q8 70 6 62 Z"/><path d="M10 34 Q28 16 46 28" stroke-width="6" fill="none" stroke="currentColor"/>',
  hearth: '<path d="M22 90 L22 44 L50 20 L78 44 L78 90 L62 90 L62 62 Q50 50 38 62 L38 90 Z"/><circle cx="50" cy="72" r="7" fill="#ffd9a0"/>',
  star: '<path d="M50 8 L60 38 L92 38 L66 57 L76 90 L50 70 L24 90 L34 57 L8 38 L40 38 Z"/>',
};

/** Inline SVG for a card's art panel, tinted by the card's hue. */
export function artSvg(def) {
  const glyph = GLYPHS[def.art] ?? GLYPHS.flame;
  return `<svg class="card-art" viewBox="0 0 100 100" aria-hidden="true" style="--hue:${def.hue}">
    <defs><linearGradient id="g-${def.id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${def.hue} 72% 46%)"/>
      <stop offset="1" stop-color="hsl(${def.hue} 78% 20%)"/>
    </linearGradient></defs>
    <rect width="100" height="100" fill="url(#g-${def.id})"/>
    <circle cx="50" cy="46" r="34" fill="hsla(${def.hue}, 90%, 78%, 0.20)"/>
    <g fill="hsl(${def.hue} 45% 12%)" color="hsl(${def.hue} 45% 12%)">${glyph}</g>
  </svg>`;
}

/** Small inline icons for stats and chrome: sword, heart, gem, shield, deck. */
export const ICONS = {
  sword: '<svg viewBox="0 0 24 24" class="icon"><path d="M19.5 2.5 L21.5 4.5 L11 15 L9 13 Z M8.2 12.2 L11.8 15.8 L10.4 17.2 L6.8 13.6 Z M6.5 15.5 L8.5 17.5 L4.8 21.2 L2.8 19.2 Z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24" class="icon"><path d="M12 21 C6 16 3 12.5 3 8.8 C3 5.6 5.4 3.5 8.2 3.5 C9.8 3.5 11.2 4.3 12 5.4 C12.8 4.3 14.2 3.5 15.8 3.5 C18.6 3.5 21 5.6 21 8.8 C21 12.5 18 16 12 21 Z" fill="currentColor"/></svg>',
  gem: '<svg viewBox="0 0 24 24" class="icon"><path d="M12 2 L20 9 L12 22 L4 9 Z" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" class="icon"><path d="M12 2 L20 5 L20 12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 L4 5 Z" fill="currentColor"/></svg>',
  deck: '<svg viewBox="0 0 24 24" class="icon"><rect x="5" y="3" width="14" height="18" rx="2" fill="currentColor"/></svg>',
  flame: '<svg viewBox="0 0 24 24" class="icon"><path d="M12 2 C14 7 18 9.5 18 14.5 C18 18.6 15.3 21.5 12 21.5 C8.7 21.5 6 18.6 6 14.5 C6 11 8 9 9.5 6.5 C10.3 8.4 11.2 9.3 12 9.8 C11.4 7 11.5 4.4 12 2 Z" fill="currentColor"/></svg>',
};
