import type { Dex } from './dex';

export const TYPE_COLORS: Record<string, string> = {
  normal: '#9fa19f', fire: '#e62829', water: '#2980ef', electric: '#fac000', grass: '#3fa129', ice: '#3dcef3',
  fighting: '#ff8000', poison: '#9141cb', ground: '#915121', flying: '#81b9ef', psychic: '#ef4179', bug: '#91a119',
  rock: '#afa981', ghost: '#704170', dragon: '#5060e1', dark: '#624d4e', steel: '#60a1b8', fairy: '#ef70ef',
};

export const typeColor = (t: string) => TYPE_COLORS[t] ?? '#888';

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
