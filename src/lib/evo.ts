import type { EvoDetail } from './api';
import type { Dex } from './dex';

const pretty = (s: string) => s.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const TRIGGERS: Record<string, string> = {
  shed: 'Muda (hueco en el equipo + Poké Ball)',
  spin: 'Girar con un dulce',
  'tower-of-darkness': 'Torre de la Oscuridad',
  'tower-of-waters': 'Torre del Agua',
  'three-critical-hits': '3 golpes críticos en un combate',
  'take-damage': 'Recibir daño y pasar bajo el arco',
  'agile-style-move': 'Usar movimiento en estilo rápido',
  'strong-style-move': 'Usar movimiento en estilo fuerte',
  'recoil-damage': 'Recibir daño por retroceso',
  'use-move': 'Usar un movimiento',
  'three-defeated-bisharp': 'Derrotar 3 Bisharp líderes',
  'gimmighoul-coins': 'Reunir 999 monedas de Gimmighoul',
  other: 'Condición especial',
};

/** Texto en español de una condición de evolución. */
export function evoText(d: EvoDetail, dex: Dex): string {
  const parts: string[] = [];
  const t = d.trigger?.name;
  const item = (n?: string) => (n ? dex.items[n] ?? pretty(n) : '');
  const sp = (n?: string) => (n ? dex.bySlug.get(n)?.name ?? pretty(n) : '');

  if (t === 'level-up') parts.push(d.min_level ? `Nv. ${d.min_level}` : 'Subir de nivel');
  else if (t === 'trade') parts.push('Intercambio');
  else if (t === 'use-item') parts.push(item(d.item?.name));
  else if (t) parts.push(TRIGGERS[t] ?? pretty(t));

  if (d.item && t !== 'use-item') parts.push(item(d.item.name));
  if (d.held_item) parts.push(`con ${item(d.held_item.name)}`);
  if (d.min_happiness) parts.push('con amistad alta');
  if (d.min_affection) parts.push('con afecto alto');
  if (d.min_beauty) parts.push('con belleza alta');
  if (d.known_move) parts.push(`sabiendo ${dex.moves[d.known_move.name]?.[0] ?? pretty(d.known_move.name)}`);
  if (d.known_move_type) parts.push(`con mov. tipo ${dex.types[d.known_move_type.name]?.es ?? d.known_move_type.name}`);
  if (d.time_of_day === 'day') parts.push('de día');
  if (d.time_of_day === 'night') parts.push('de noche');
  if (d.time_of_day === 'dusk') parts.push('al atardecer');
  if (d.gender === 1) parts.push('(hembra)');
  if (d.gender === 2) parts.push('(macho)');
  if (d.location) parts.push('en un lugar concreto');
  if (d.needs_overworld_rain) parts.push('con lluvia');
  if (d.party_species) parts.push(`con ${sp(d.party_species.name)} en el equipo`);
  if (d.party_type) parts.push(`con tipo ${dex.types[d.party_type.name]?.es ?? d.party_type.name} en el equipo`);
  if (d.trade_species) parts.push(`por ${sp(d.trade_species.name)}`);
  if (d.relative_physical_stats === 1) parts.push('(Atq > Def)');
  if (d.relative_physical_stats === -1) parts.push('(Atq < Def)');
  if (d.relative_physical_stats === 0) parts.push('(Atq = Def)');
  if (d.turn_upside_down) parts.push('con la consola boca abajo');
  return parts.filter(Boolean).join(' ');
}

export function evoTexts(details: EvoDetail[], dex: Dex): string[] {
  return [...new Set(details.map((d) => evoText(d, dex)))].slice(0, 3);
}

export const FORM_LABELS: [RegExp, string][] = [
  [/-mega-x$/, 'Mega X'], [/-mega-y$/, 'Mega Y'], [/-mega$/, 'Mega'], [/-gmax$/, 'Gigamax'],
  [/-alola/, 'Alola'], [/-galar/, 'Galar'], [/-hisui/, 'Hisui'], [/-paldea/, 'Paldea'], [/-primal$/, 'Primigenio'],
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
  monster: 'Monstruo', water1: 'Agua 1', water2: 'Agua 2', water3: 'Agua 3', bug: 'Bicho', flying: 'Volador',
  ground: 'Campo', fairy: 'Hada', plant: 'Planta', humanshape: 'Humanoide', mineral: 'Mineral',
  indeterminate: 'Amorfo', ditto: 'Ditto', dragon: 'Dragón', 'no-eggs': 'Desconocido',
};
export const GROWTH: Record<string, string> = {
  slow: 'Lento', medium: 'Medio', fast: 'Rápido', 'medium-slow': 'Parabólico',
  'slow-then-very-fast': 'Errático', 'fast-then-very-slow': 'Fluctuante',
};
// Formas de aprender movimientos, en el orden en que se muestran.
// PokeAPI agrega métodos nuevos con cada juego (p. ej. `train` en Pokémon Champions),
// así que los desconocidos también se muestran, al final y con el nombre en inglés.
export const METHODS: [string, string][] = [
  ['level-up', 'Nivel'], ['machine', 'MT'], ['egg', 'Huevo'], ['tutor', 'Tutor'],
  ['reminder', 'Recordador'], ['train', 'Entrenamiento'], ['form-change', 'Cambio de forma'],
  ['zygarde-cube', 'Cubo Zygarde'], ['light-ball-egg', 'Huevo (Bola Luminosa)'],
];
export const methodLabel = (m: string) => METHODS.find(([k]) => k === m)?.[1] ?? pretty(m);
export const methodRank = (m: string) => {
  const i = METHODS.findIndex(([k]) => k === m);
  return i < 0 ? METHODS.length : i;
};

// Grupos de versiones que PokeAPI aún no tiene traducidos.
const VG_FALLBACK: Record<string, string> = { champions: 'Pokémon Champions' };
export const versionGroupLabel = (slug: string, es: string | undefined) =>
  es && es !== slug ? es : VG_FALLBACK[slug] ?? pretty(slug);
