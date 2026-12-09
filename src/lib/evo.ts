import type { EvoDetail } from './api';
import type { Dex } from './dex';

const pretty = (s: string) => s.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const TRIGGERS: Record<string, string> = {
  shed: 'Shed (empty party slot + Poké Ball)',
  spin: 'Spin while holding a Sweet',
  'tower-of-darkness': 'Tower of Darkness',
  'tower-of-waters': 'Tower of Waters',
  'three-critical-hits': '3 critical hits in one battle',
  'take-damage': 'Take damage, then walk under the arch',
  'agile-style-move': 'Use a move in Agile Style',
  'strong-style-move': 'Use a move in Strong Style',
  'recoil-damage': 'Take recoil damage',
  'use-move': 'Use a move',
  'three-defeated-bisharp': 'Defeat 3 Bisharp leaders',
  'gimmighoul-coins': 'Collect 999 Gimmighoul Coins',
  other: 'Special condition',
};

/** Texto (en inglés) de una condición de evolución. */
export function evoText(d: EvoDetail, dex: Dex): string {
  const parts: string[] = [];
  const t = d.trigger?.name;
  const item = (n?: string) => (n ? dex.items[n] ?? pretty(n) : '');
  const sp = (n?: string) => (n ? dex.bySlug.get(n)?.name ?? pretty(n) : '');

  if (t === 'level-up') parts.push(d.min_level ? `Lv. ${d.min_level}` : 'Level up');
  else if (t === 'trade') parts.push('Trade');
  else if (t === 'use-item') parts.push(item(d.item?.name));
  else if (t) parts.push(TRIGGERS[t] ?? pretty(t));

  if (d.item && t !== 'use-item') parts.push(item(d.item.name));
  if (d.held_item) parts.push(`holding ${item(d.held_item.name)}`);
  if (d.min_happiness) parts.push('with high friendship');
  if (d.min_affection) parts.push('with high affection');
  if (d.min_beauty) parts.push('with high beauty');
  if (d.known_move) parts.push(`knowing ${dex.moves[d.known_move.name]?.[0] ?? pretty(d.known_move.name)}`);
  if (d.known_move_type) parts.push(`knowing a ${dex.types[d.known_move_type.name]?.name ?? d.known_move_type.name}-type move`);
  if (d.time_of_day === 'day') parts.push('during the day');
  if (d.time_of_day === 'night') parts.push('at night');
  if (d.time_of_day === 'dusk') parts.push('at dusk');
  if (d.gender === 1) parts.push('(female)');
  if (d.gender === 2) parts.push('(male)');
  if (d.location) parts.push('at a specific location');
  if (d.needs_overworld_rain) parts.push('while raining');
  if (d.party_species) parts.push(`with ${sp(d.party_species.name)} in the party`);
  if (d.party_type) parts.push(`with a ${dex.types[d.party_type.name]?.name ?? d.party_type.name}-type in the party`);
  if (d.trade_species) parts.push(`for ${sp(d.trade_species.name)}`);
  if (d.relative_physical_stats === 1) parts.push('(Atk > Def)');
  if (d.relative_physical_stats === -1) parts.push('(Atk < Def)');
  if (d.relative_physical_stats === 0) parts.push('(Atk = Def)');
  if (d.turn_upside_down) parts.push('holding the console upside down');
  return parts.filter(Boolean).join(' ');
}

export function evoTexts(details: EvoDetail[], dex: Dex): string[] {
  return [...new Set(details.map((d) => evoText(d, dex)))].slice(0, 3);
}

export const FORM_LABELS: [RegExp, string][] = [
  [/-mega-x$/, 'Mega X'], [/-mega-y$/, 'Mega Y'], [/-mega$/, 'Mega'], [/-gmax$/, 'Gigantamax'],
  [/-alola/, 'Alola'], [/-galar/, 'Galar'], [/-hisui/, 'Hisui'], [/-paldea/, 'Paldea'], [/-primal$/, 'Primal'],
];
export function formLabel(pokemonName: string, speciesSlug: string): string {
  for (const [re, label] of FORM_LABELS) if (re.test(pokemonName)) {
    const rest = pokemonName.replace(speciesSlug, '').replace(re, '').replace(/^-/, '');
    return rest ? `${label} ${pretty(rest)}` : label;
  }
  const rest = pokemonName.replace(`${speciesSlug}-`, '');
  return rest === pokemonName ? 'Normal' : pretty(rest);
}

export const EGG_GROUPS: Record<string, string> = {
  monster: 'Monster', water1: 'Water 1', water2: 'Water 2', water3: 'Water 3', bug: 'Bug', flying: 'Flying',
  ground: 'Field', fairy: 'Fairy', plant: 'Grass', humanshape: 'Human-Like', mineral: 'Mineral',
  indeterminate: 'Amorphous', ditto: 'Ditto', dragon: 'Dragon', 'no-eggs': 'Undiscovered',
};
export const GROWTH: Record<string, string> = {
  slow: 'Slow', medium: 'Medium Fast', fast: 'Fast', 'medium-slow': 'Medium Slow',
  'slow-then-very-fast': 'Erratic', 'fast-then-very-slow': 'Fluctuating',
};
// Formas de aprender movimientos, en el orden en que se muestran.
// PokeAPI agrega métodos nuevos con cada juego (p. ej. `train` en Pokémon Champions),
// así que los desconocidos también se muestran, al final y con el nombre de PokeAPI.
export const METHODS: [string, string][] = [
  ['level-up', 'Level'], ['machine', 'TM'], ['egg', 'Egg'], ['tutor', 'Tutor'],
  ['reminder', 'Reminder'], ['train', 'Training'], ['form-change', 'Form change'],
  ['zygarde-cube', 'Zygarde Cube'], ['light-ball-egg', 'Egg (Light Ball)'],
];
export const methodLabel = (m: string) => METHODS.find(([k]) => k === m)?.[1] ?? pretty(m);
export const methodRank = (m: string) => {
  const i = METHODS.findIndex(([k]) => k === m);
  return i < 0 ? METHODS.length : i;
};

// Grupos de versiones que PokeAPI aún no tiene traducidos.
const VG_FALLBACK: Record<string, string> = { champions: 'Pokémon Champions' };
export const versionGroupLabel = (slug: string, name: string | undefined) =>
  name && name !== slug ? name : VG_FALLBACK[slug] ?? pretty(slug);
