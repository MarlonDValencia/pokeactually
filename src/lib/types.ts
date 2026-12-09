import type { Dex } from './dex';

export const TYPE_COLORS: Record<string, string> = {
  normal: '#9fa19f', fire: '#dc2623', water: '#2980ef', electric: '#fac000', grass: '#3fa129', ice: '#3dcef3',
  fighting: '#ff8000', poison: '#9141cb', ground: '#915121', flying: '#81b9ef', psychic: '#ef4179', bug: '#91a119',
  rock: '#afa981', ghost: '#704170', dragon: '#5060e1', dark: '#624d4e', steel: '#60a1b8', fairy: '#ef70ef',
};

export const typeColor = (t: string) => TYPE_COLORS[t] ?? '#888';

// Nunca blanco ni negro puros (deben coincidir con --white y --ink en styles.css).
export const OFF_WHITE = '#f8f8fa';
export const OFF_BLACK = '#17181c';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Color de texto legible sobre `bg`: el que dé más contraste (WCAG) entre casi-blanco y casi-negro. */
export const onColor = (bg: string) => (contrast(bg, OFF_WHITE) >= contrast(bg, OFF_BLACK) ? OFF_WHITE : OFF_BLACK);
export const typeOnColor = (t: string) => onColor(typeColor(t));

// IDs de PokeAPI, necesarios para armar la URL del ícono.
const TYPE_IDS: Record<string, number> = {
  normal: 1, fighting: 2, flying: 3, poison: 4, ground: 5, rock: 6, bug: 7, ghost: 8, steel: 9,
  fire: 10, water: 11, grass: 12, electric: 13, psychic: 14, ice: 15, dragon: 16, dark: 17, fairy: 18,
};
/** Símbolo del tipo (estilo Escarlata/Púrpura) desde el repo de sprites de PokeAPI. */
export const typeIcon = (t: string) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-ix/scarlet-violet/small/${TYPE_IDS[t]}.png`;

/** Multiplicador de daño que recibe un Pokémon con `defTypes` de cada tipo atacante. */
export function defensiveChart(dex: Dex, defTypes: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const atk of Object.keys(dex.types)) {
    out[atk] = defTypes.reduce((m, d) => m * (dex.types[atk].atk[d] ?? 1), 1);
  }
  return out;
}

/** Mejor multiplicador que logra un tipo atacante contra cada tipo defensor. */
export function offensiveChart(dex: Dex, atkType: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of Object.keys(dex.types)) out[d] = dex.types[atkType].atk[d] ?? 1;
  return out;
}

export const fmtMult = (m: number) => (m === 0.25 ? '¼' : m === 0.5 ? '½' : `${m}`) + '×';
