// Calculadora de daño (fórmula de la Gen 9, con los mismos redondeos que el juego y que la calculadora de Showdown).
// Es aproximada a propósito: no cubre Tera, cambios de stats, estados ni cada habilidad u objeto raro.
import { useEffect, useState } from 'react';
import type { Dex, MoveInfo } from './dex';

// ---------- Datos extra (public/data/battle.json, generado por scripts/build-battle.mjs) ----------

export interface BattleData {
  moves: Record<string, [string, (number | [number, number])?]>; // [flags, golpes]
  items: Record<string, string>; // slug -> nombre en español
}
let battlePromise: Promise<BattleData> | null = null;
let battleCached: BattleData | null = null;
export function useBattleData(): BattleData | null {
  const [data, setData] = useState(battleCached);
  useEffect(() => {
    if (battleCached) return;
    battlePromise ??= fetch(`${import.meta.env.BASE_URL}data/battle.json`).then((r) => r.json());
    battlePromise.then((d) => setData((battleCached = d)), () => (battlePromise = null));
  }, []);
  return data;
}

// ---------- Tipos de entrada ----------

export interface Side {
  name: string;
  types: string[];
  base: number[]; // PS, Atq, Def, AtE, DfE, Vel
  ability: string; // slug de PokeAPI
  item: string; // slug de PokeAPI o ''
  weight: number; // kg
}
export type Weather = '' | 'sun' | 'rain' | 'sand' | 'snow';
export type Terrain = '' | 'electric' | 'grassy' | 'psychic' | 'misty';
export interface Field {
  level: number; doubles: boolean; weather: Weather; terrain: Terrain; crit: boolean;
  trickRoom: boolean; tailwindMe: boolean; tailwindRival: boolean; // solo afectan a la velocidad
}

/** Inversión asumida en cada escenario: EVs (252 = máximo; en Champions equivale a 32 puntos) y naturaleza. */
export interface Scenario { label: string; short: string; atkEV: number; atkNat: number; hpEV: number; defEV: number; defNat: number }
export const SCENARIOS: Scenario[] = [
  { label: 'No investment', short: '0/0', atkEV: 0, atkNat: 1, hpEV: 0, defEV: 0, defNat: 1 },
  { label: 'Max attack vs. no defense', short: 'Max/0', atkEV: 252, atkNat: 1.1, hpEV: 0, defEV: 0, defNat: 1 },
  { label: 'Max attack vs. max HP and defense', short: 'Max/Max', atkEV: 252, atkNat: 1.1, hpEV: 252, defEV: 252, defNat: 1.1 },
];

export interface ScenarioResult { min: number; max: number; ko: number } // % de PS y probabilidad de KO (0..1)
export interface MoveResult {
  slug: string;
  type: string;
  cat: 'f' | 'e';
  eff: number;
  immune: string | null; // motivo si no le afecta
  variable: boolean; // potencia que depende de cosas que no se calculan (velocidad, PS restantes...)
  hits: string | null; // "2 golpes", "2-5 golpes"
  rows: ScenarioResult[];
  notes: string[];
}

// ---------- Utilidades de la fórmula ----------

const pokeRound = (x: number) => (x % 1 > 0.5 ? Math.ceil(x) : Math.floor(x));
/** Multiplicadores en base 4096 encadenados como lo hace el juego. */
const chain = (mods: number[]) => mods.reduce((m, x) => (x === 4096 ? m : (m * x + 2048) >> 12), 4096);
const applyMod = (v: number, mods: number[]) => pokeRound((v * chain(mods)) / 4096);

export function statValue(base: number, ev: number, nat: number, level: number) {
  return Math.floor((Math.floor(((2 * base + 31 + Math.floor(ev / 4)) * level) / 100) + 5) * nat);
}
export function hpValue(base: number, ev: number, level: number) {
  if (base === 1) return 1; // Shedinja
  return Math.floor(((2 * base + 31 + Math.floor(ev / 4)) * level) / 100) + level + 10;
}

export function effectiveness(dex: Dex, type: string, defTypes: string[]) {
  return defTypes.reduce((m, d) => m * (dex.types[type]?.atk[d] ?? 1), 1);
}

// ---------- Habilidades y objetos que se tienen en cuenta ----------

const MOLD_BREAKER = new Set(['mold-breaker', 'teravolt', 'turboblaze']);
const ATE: Record<string, string> = { pixilate: 'fairy', aerilate: 'flying', refrigerate: 'ice', galvanize: 'electric' };
const IMMUNE: Record<string, string> = {
  levitate: 'ground', 'earth-eater': 'ground', 'flash-fire': 'fire', 'well-baked-body': 'fire',
  'water-absorb': 'water', 'storm-drain': 'water', 'dry-skin': 'water',
  'volt-absorb': 'electric', 'lightning-rod': 'electric', 'motor-drive': 'electric', 'sap-sipper': 'grass',
};
const INTIMIDATE_IMMUNE = new Set(['clear-body', 'white-smoke', 'full-metal-body', 'hyper-cutter', 'inner-focus', 'oblivious', 'own-tempo', 'scrappy', 'guard-dog']);
export const TYPE_ITEM: Record<string, string> = {
  charcoal: 'fire', 'mystic-water': 'water', magnet: 'electric', 'miracle-seed': 'grass', 'never-melt-ice': 'ice', 'black-belt': 'fighting',
  'poison-barb': 'poison', 'soft-sand': 'ground', 'sharp-beak': 'flying', 'twisted-spoon': 'psychic', 'silver-powder': 'bug', 'hard-stone': 'rock',
  'spell-tag': 'ghost', 'dragon-fang': 'dragon', 'black-glasses': 'dark', 'metal-coat': 'steel', 'silk-scarf': 'normal', 'fairy-feather': 'fairy',
};
export const BERRY: Record<string, string> = {
  'occa-berry': 'fire', 'passho-berry': 'water', 'wacan-berry': 'electric', 'rindo-berry': 'grass', 'yache-berry': 'ice', 'chople-berry': 'fighting',
  'kebia-berry': 'poison', 'shuca-berry': 'ground', 'coba-berry': 'flying', 'payapa-berry': 'psychic', 'tanga-berry': 'bug', 'charti-berry': 'rock',
  'kasib-berry': 'ghost', 'haban-berry': 'dragon', 'colbur-berry': 'dark', 'babiri-berry': 'steel', 'roseli-berry': 'fairy', 'chilan-berry': 'normal',
};
/** Habilidades que la calculadora usa (para elegir una por defecto al cambiar de Pokémon). */
export const DAMAGE_ABILITIES = new Set([
  ...MOLD_BREAKER, ...Object.keys(ATE), ...Object.keys(IMMUNE), 'normalize', 'wonder-guard', 'soundproof', 'scrappy', 'minds-eye',
  'huge-power', 'pure-power', 'hustle', 'gorilla-tactics', 'solar-power', 'orichalcum-pulse', 'hadron-engine', 'adaptability', 'technician',
  'iron-fist', 'strong-jaw', 'mega-launcher', 'tough-claws', 'sharpness', 'reckless', 'sheer-force', 'punk-rock', 'sand-force', 'steelworker',
  'dragons-maw', 'transistor', 'rocky-payload', 'water-bubble', 'tinted-lens', 'sniper', 'neuroforce', 'thick-fat', 'heatproof', 'purifying-salt',
  'fur-coat', 'multiscale', 'shadow-shield', 'filter', 'solid-rock', 'prism-armor', 'fluffy', 'ice-scales', 'intimidate',
  'sword-of-ruin', 'beads-of-ruin', 'tablets-of-ruin', 'vessel-of-ruin',
]);

const WEATHER_NAME: Record<string, string> = { sun: 'Sun', rain: 'Rain', sand: 'Sand', snow: 'Snow' };
const fmt = (x: number) => String(x);

// ---------- Cálculo ----------

/** Daño de un movimiento de `atk` contra `def` en cada escenario. Devuelve null si es de estado. */
export function calcMove(dex: Dex, bd: BattleData, atk: Side, def: Side, slug: string, field: Field): MoveResult | null {
  const m: MoveInfo | undefined = dex.moves[slug];
  if (!m || m[2] === 's') return null;
  const [, baseType, cat, power] = m;
  const flags = bd.moves[slug]?.[0] ?? '';
  const hitsData = bd.moves[slug]?.[1];
  const has = (f: string) => flags.includes(f);
  const notes: string[] = [];
  const ab = atk.ability;
  const ignoresAbility = MOLD_BREAKER.has(ab);
  const dab = ignoresAbility ? '' : def.ability;
  const abName = (s: string) => dex.abilities[s]?.[0] ?? s;
  const itemName = (s: string) => bd.items[s] ?? s;
  const L = field.level;

  // Tipo final del movimiento
  let type = baseType;
  const bpMods: number[] = [];
  if (slug === 'weather-ball' && field.weather) {
    type = { sun: 'fire', rain: 'water', sand: 'rock', snow: 'ice' }[field.weather];
  } else if (ab === 'normalize') {
    type = 'normal';
    bpMods.push(4915);
  } else if (type === 'normal' && ATE[ab]) {
    type = ATE[ab];
    bpMods.push(4915);
    notes.push(`${abName(ab)}: becomes ${dex.types[type]?.name}-type ×1.2`);
  }

  // Efectividad e inmunidades
  let eff = effectiveness(dex, type, def.types);
  if (slug === 'freeze-dry' && def.types.includes('water')) eff *= 4; // de ½ a 2 contra Agua
  if (slug === 'flying-press') eff *= effectiveness(dex, 'flying', def.types);
  if (slug === 'thousand-arrows' && def.types.includes('flying')) eff = effectiveness(dex, 'ground', def.types.filter((t) => t !== 'flying'));
  if ((ab === 'scrappy' || ab === 'minds-eye') && (type === 'normal' || type === 'fighting') && def.types.includes('ghost')) {
    eff = effectiveness(dex, type, def.types.filter((t) => t !== 'ghost'));
  }
  let immune: string | null = eff === 0 ? 'type' : null; // 'type' = inmune por tipo; si no, el nombre de la habilidad
  if (!immune && IMMUNE[dab] === type && !(slug === 'thousand-arrows' && dab === 'levitate')) immune = abName(dab);
  if (!immune && dab === 'wonder-guard' && eff <= 1) immune = abName(dab);
  if (!immune && dab === 'soundproof' && has('s')) immune = abName(dab);
  if (immune) eff = 0;

  const base: Omit<MoveResult, 'rows' | 'variable' | 'hits'> = { slug, type, cat, eff, immune, notes };
  const empty = SCENARIOS.map(() => ({ min: 0, max: 0, ko: 0 }));
  if (immune) return { ...base, variable: false, hits: null, rows: empty };

  // Golpes múltiples
  let hitDist: [number, number][] = [[1, 1]]; // [golpes, probabilidad]
  let hits: string | null = null;
  if (Array.isArray(hitsData)) {
    if (ab === 'skill-link') { hitDist = [[hitsData[1], 1]]; hits = `${hitsData[1]} hits`; }
    else { hitDist = [[2, 0.35], [3, 0.35], [4, 0.15], [5, 0.15]]; hits = `${hitsData[0]}-${hitsData[1]} hits`; }
  } else if (typeof hitsData === 'number' && hitsData > 1) {
    hitDist = [[hitsData, 1]];
    hits = `${hitsData} hits`;
  }

  // Grounded: tocan el suelo (para los campos)
  const grounded = (s: Side) => !s.types.includes('flying') && s.ability !== 'levitate';

  // Daño fijo
  const fixed = slug === 'seismic-toss' || slug === 'night-shade' ? 'level' : ['super-fang', 'natures-madness', 'ruination'].includes(slug) ? 'half' : null;

  // Potencia base
  let bp = power ?? 0;
  const kgPower = (kg: number) => (kg < 10 ? 20 : kg < 25 ? 40 : kg < 50 ? 60 : kg < 100 ? 80 : kg < 200 ? 100 : 120);
  if (slug === 'low-kick' || slug === 'grass-knot') bp = kgPower(def.weight);
  if (slug === 'heavy-slam' || slug === 'heat-crash') {
    const r = atk.weight / Math.max(def.weight, 0.1);
    bp = r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40;
  }
  if (slug === 'crush-grip' || slug === 'wring-out') bp = 120;
  if (slug === 'hard-press') bp = 100;
  if (slug === 'weather-ball' && field.weather) bp = 100;
  if (slug === 'acrobatics' && !atk.item) bp = 110;
  const variable = !fixed && !bp;
  if (variable) return { ...base, variable: true, hits, rows: empty };
  if (slug === 'knock-off' && def.item) { bpMods.push(6144); notes.push('Knock Off ×1.5 (target holds an item)'); }

  // Modificadores de potencia
  const bpMod = (cond: boolean, mod: number, label: string) => { if (cond) { bpMods.push(mod); notes.push(label); } };
  bpMod(ab === 'technician' && bp <= 60, 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'iron-fist' && has('p'), 4915, `${abName(ab)} ×1.2`);
  bpMod(ab === 'strong-jaw' && has('b'), 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'mega-launcher' && has('u'), 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'tough-claws' && has('c'), 5325, `${abName(ab)} ×1.3`);
  bpMod(ab === 'sharpness' && has('l'), 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'reckless' && has('r'), 4915, `${abName(ab)} ×1.2`);
  bpMod(ab === 'sheer-force' && has('e'), 5325, `${abName(ab)} ×1.3`);
  bpMod(ab === 'punk-rock' && has('s'), 5325, `${abName(ab)} ×1.3`);
  bpMod(ab === 'sand-force' && field.weather === 'sand' && ['rock', 'ground', 'steel'].includes(type), 5325, `${abName(ab)} ×1.3`);
  bpMod(ab === 'steelworker' && type === 'steel', 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'dragons-maw' && type === 'dragon', 6144, `${abName(ab)} ×1.5`);
  bpMod(ab === 'transistor' && type === 'electric', 5325, `${abName(ab)} ×1.3`);
  bpMod(ab === 'rocky-payload' && type === 'rock', 6144, `${abName(ab)} ×1.5`);
  bpMod(dab === 'heatproof' && type === 'fire', 2048, `${abName(dab)} ×0.5`);
  bpMod(dab === 'dry-skin' && type === 'fire', 5120, `${abName(dab)} ×1.25`);
  bpMod(atk.item === 'muscle-band' && cat === 'f', 4505, `${itemName(atk.item)} ×1.1`);
  bpMod(atk.item === 'wise-glasses' && cat === 'e', 4505, `${itemName(atk.item)} ×1.1`);
  bpMod(TYPE_ITEM[atk.item] === type, 4915, `${itemName(atk.item)} ×1.2`);
  const terrainType = { electric: 'electric', grassy: 'grass', psychic: 'psychic' }[field.terrain as 'electric'];
  bpMod(!!terrainType && terrainType === type && grounded(atk), 5325, 'Terrain ×1.3');
  bpMod(field.terrain === 'misty' && type === 'dragon' && grounded(def), 2048, 'Misty Terrain ×0.5');
  bpMod(field.terrain === 'grassy' && ['earthquake', 'bulldoze'].includes(slug) && grounded(def), 2048, 'Grassy Terrain ×0.5');
  const finalBp = Math.max(1, pokeRound((bp * chain(bpMods)) / 4096));

  // Modificadores de ataque y defensa (los que no dependen del escenario)
  const atMods: number[] = [];
  const dfMods: number[] = [];
  const phys = cat === 'f';
  const atMod = (cond: boolean, mod: number, label: string) => { if (cond) { atMods.push(mod); notes.push(label); } };
  const dfMod = (cond: boolean, mod: number, label: string) => { if (cond) { dfMods.push(mod); notes.push(label); } };
  atMod((ab === 'huge-power' || ab === 'pure-power') && phys, 8192, `${abName(ab)} ×2`);
  atMod(ab === 'hustle' && phys, 6144, `${abName(ab)} ×1.5`);
  atMod(ab === 'gorilla-tactics' && phys, 6144, `${abName(ab)} ×1.5`);
  atMod(ab === 'solar-power' && !phys && field.weather === 'sun', 6144, `${abName(ab)} ×1.5`);
  atMod(ab === 'orichalcum-pulse' && phys && field.weather === 'sun', 5461, `${abName(ab)} ×1.33`);
  atMod(ab === 'hadron-engine' && !phys && field.terrain === 'electric', 5461, `${abName(ab)} ×1.33`);
  atMod(ab === 'water-bubble' && type === 'water', 8192, `${abName(ab)} ×2`);
  atMod(atk.item === 'choice-band' && phys, 6144, `${itemName(atk.item)} ×1.5`);
  atMod(atk.item === 'choice-specs' && !phys, 6144, `${itemName(atk.item)} ×1.5`);
  atMod(dab === 'thick-fat' && (type === 'fire' || type === 'ice'), 2048, `${abName(dab)} ×0.5`);
  atMod(dab === 'water-bubble' && type === 'fire', 2048, `${abName(dab)} ×0.5`);
  atMod(dab === 'purifying-salt' && type === 'ghost', 2048, `${abName(dab)} ×0.5`);
  atMod(def.ability === 'tablets-of-ruin' && phys && ab !== 'tablets-of-ruin', 3072, `${abName('tablets-of-ruin')} ×0.75`);
  atMod(def.ability === 'vessel-of-ruin' && !phys && ab !== 'vessel-of-ruin', 3072, `${abName('vessel-of-ruin')} ×0.75`);
  const usesDef = phys || has('D'); // Psicocarga y similares golpean la Defensa física
  dfMod(ab === 'sword-of-ruin' && usesDef && def.ability !== 'sword-of-ruin', 3072, `${abName(ab)} ×0.75`);
  dfMod(ab === 'beads-of-ruin' && !usesDef && def.ability !== 'beads-of-ruin', 3072, `${abName(ab)} ×0.75`);
  dfMod(def.item === 'assault-vest' && !usesDef, 6144, `${itemName(def.item)} ×1.5`);
  dfMod(def.item === 'eviolite', 6144, `${itemName(def.item)} ×1.5`);
  dfMod(dab === 'fur-coat' && usesDef, 8192, `${abName(dab)} ×2`);
  dfMod(field.weather === 'snow' && usesDef && def.types.includes('ice'), 6144, 'Snow: Ice-type Defense ×1.5');
  dfMod(field.weather === 'sand' && !usesDef && def.types.includes('rock'), 6144, 'Sand: Rock-type Sp. Def ×1.5');

  const intimidated = def.ability === 'intimidate' && phys && !has('O') && !has('F') && !INTIMIDATE_IMMUNE.has(ab);
  if (intimidated) notes.push(`Opponent's ${abName('intimidate')}: Attack -1`);

  // Modificadores finales
  const spread = field.doubles && has('t');
  if (spread) notes.push('Doubles: spread move ×0.75');
  let weatherMod = 4096;
  if (field.weather === 'sun') weatherMod = type === 'fire' ? 6144 : type === 'water' && slug !== 'hydro-steam' ? 2048 : 4096;
  if (field.weather === 'rain') weatherMod = type === 'water' ? 6144 : type === 'fire' ? 2048 : 4096;
  if (weatherMod !== 4096) notes.push(`${WEATHER_NAME[field.weather]} ×${weatherMod > 4096 ? '1.5' : '0.5'}`);
  const stab = atk.types.includes(type) ? (ab === 'adaptability' ? 8192 : 6144) : 4096;
  if (stab !== 4096) notes.push(`STAB ×${stab === 8192 ? '2' : '1.5'}`);
  const finalMods: number[] = [];
  const fin = (cond: boolean, mod: number, label: string) => { if (cond) { finalMods.push(mod); notes.push(label); } };
  fin((dab === 'multiscale' || def.ability === 'shadow-shield') && hitDist[0][0] === 1, 2048, `${abName(def.ability)} ×0.5 (at full HP)`);
  fin((dab === 'filter' || dab === 'solid-rock' || def.ability === 'prism-armor') && eff > 1, 3072, `${abName(def.ability)} ×0.75`);
  fin(dab === 'fluffy' && has('c') && type !== 'fire', 2048, `${abName(dab)} ×0.5`);
  fin(dab === 'fluffy' && type === 'fire' && !has('c'), 8192, `${abName(dab)} ×2 (Fire)`);
  fin(dab === 'ice-scales' && !phys, 2048, `${abName(dab)} ×0.5`);
  fin(dab === 'punk-rock' && has('s'), 2048, `${abName(dab)} ×0.5`);
  fin(ab === 'tinted-lens' && eff < 1, 8192, `${abName(ab)} ×2`);
  fin(ab === 'neuroforce' && eff > 1, 5120, `${abName(ab)} ×1.25`);
  fin(atk.item === 'expert-belt' && eff > 1, 4915, `${itemName(atk.item)} ×1.2`);
  fin(atk.item === 'life-orb', 5324, `${itemName(atk.item)} ×1.3`);
  fin(!!BERRY[def.item] && BERRY[def.item] === type && (eff > 1 || type === 'normal'), 2048, `${itemName(def.item)} ×0.5`);
  if (eff !== 1) notes.unshift(`Effectiveness ×${fmt(eff)}`);

  const critAlways = has('k');
  const critOnly = field.crit || critAlways;
  if (critAlways) notes.push('Always a critical hit');
  const sash = def.item === 'focus-sash' && hitDist.every(([h]) => h === 1);
  if (sash) notes.push(`${itemName(def.item)}: survives at 1 HP from full health`);

  const rows = SCENARIOS.map((sc) => {
    const hp = hpValue(def.base[0], sc.hpEV, L);
    // 16 tiradas aleatorias (85% a 100%), con y sin crítico
    const rolls = (crit: boolean): number[] => {
      if (fixed) return Array(16).fill(fixed === 'level' ? L : Math.max(1, Math.floor(hp / 2)));
      // Estadística de ataque
      let aBase = atk.base[1], aEV = sc.atkEV, aNat = sc.atkNat;
      if (!phys) aBase = atk.base[3];
      if (has('O')) aBase = atk.base[2]; // Plancha Corporal: usa su Defensa
      if (has('F')) { aBase = def.base[1]; aEV = sc.atkEV; aNat = sc.atkNat; } // Juego Sucio: usa el Ataque del rival
      let A = statValue(aBase, aEV, aNat, L);
      if (intimidated && !crit) A = Math.floor((A * 2) / 3);
      A = Math.max(1, pokeRound((A * chain(atMods)) / 4096));
      // Estadística de defensa
      const D = Math.max(1, pokeRound((statValue(usesDef ? def.base[2] : def.base[4], sc.defEV, sc.defNat, L) * chain(dfMods)) / 4096));
      let baseDmg = Math.floor(Math.floor((Math.floor((2 * L) / 5 + 2) * finalBp * A) / D) / 50) + 2;
      if (spread) baseDmg = pokeRound((baseDmg * 3072) / 4096);
      baseDmg = pokeRound((baseDmg * weatherMod) / 4096);
      if (crit) baseDmg = Math.floor(baseDmg * 1.5);
      const fm = crit && ab === 'sniper' ? [...finalMods, 6144] : finalMods;
      const out: number[] = [];
      for (let r = 85; r <= 100; r++) {
        let d = Math.floor((baseDmg * r) / 100);
        d = pokeRound((d * stab) / 4096);
        d = Math.floor(d * eff);
        d = applyMod(d, fm);
        out.push(Math.max(1, d));
      }
      return out;
    };
    const normal = rolls(critOnly);
    const critical = rolls(true);
    // Probabilidad de KO: tiradas que llegan a los PS, ponderando golpes múltiples y la probabilidad de crítico (1/24)
    const pKo = (rs: number[]) =>
      hitDist.reduce((acc, [h, p]) => acc + p * (sash && h === 1 ? 0 : rs.filter((d) => d * h >= hp).length / 16), 0);
    const pc = critOnly ? 1 : ab === 'super-luck' ? 1 / 8 : 1 / 24;
    const ko = critOnly ? pKo(critical) : (1 - pc) * pKo(normal) + pc * pKo(critical);
    const minH = hitDist[0][0], maxH = hitDist[hitDist.length - 1][0];
    return { min: (normal[0] * minH * 100) / hp, max: (normal[15] * maxH * 100) / hp, ko };
  });

  if (fixed) notes.push(fixed === 'level' ? `Fixed damage: ${L} HP (its level)` : 'Halves the remaining HP');
  return { ...base, variable: false, hits, rows };
}

/** Texto corto de cuántos golpes hacen falta, a partir de un escenario. */
export function koText(r: ScenarioResult): string {
  if (r.ko >= 0.999) return 'Guaranteed KO';
  if (r.ko > 0) return `KO ${Math.round(r.ko * 100) || '<1'}%`;
  if (r.min >= 50) return 'Guaranteed 2HKO';
  if (r.max >= 50) return 'Possible 2HKO';
  const avg = (r.min + r.max) / 2;
  return avg > 0 ? `${Math.ceil(100 / avg)}HKO or more` : '';
}

// ---------------------------------------------------------------- Velocidad

/** Habilidades que cambian la velocidad (con su condición). */
export const SPEED_ABILITIES = new Set(['swift-swim', 'chlorophyll', 'sand-rush', 'slush-rush', 'surge-surfer', 'protosynthesis', 'quark-drive', 'slow-start']);

/** Inversión en velocidad: mínima (0 EVs, 0 IVs y naturaleza que la baja, para Trick Room), sin invertir y máxima. */
export const SPEED_SETS = [
  { key: 'min', label: 'Min', ev: 0, iv: 0, nat: 0.9 },
  { key: 'neutral', label: 'No investment', ev: 0, iv: 31, nat: 1 },
  { key: 'max', label: 'Max', ev: 252, iv: 31, nat: 1.1 },
] as const;
type SpeedKey = (typeof SPEED_SETS)[number]['key'];

export interface SpeedInfo { min: number; neutral: number; max: number; notes: string[] }

const rawStat = (base: number, ev: number, iv: number, nat: number, level: number) =>
  Math.floor((Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + 5) * nat);

/** Velocidad real de un lado en los tres niveles de inversión, con objeto, habilidad, clima/campo y Tailwind. */
export function speedOf(dex: Dex, side: Side, field: Field, tailwind: boolean): SpeedInfo {
  const abName = (a: string) => dex.abilities[a]?.[0] ?? a;
  const ab = side.ability;
  const notes: string[] = [];
  const mods: number[] = [];
  const add = (cond: boolean, mod: number, note: string) => { if (cond) { mods.push(mod); notes.push(note); } };
  add(side.item === 'choice-scarf', 6144, 'Choice Scarf ×1.5');
  add(ab === 'swift-swim' && field.weather === 'rain', 8192, `${abName(ab)} ×2 (rain)`);
  add(ab === 'chlorophyll' && field.weather === 'sun', 8192, `${abName(ab)} ×2 (sun)`);
  add(ab === 'sand-rush' && field.weather === 'sand', 8192, `${abName(ab)} ×2 (sand)`);
  add(ab === 'slush-rush' && field.weather === 'snow', 8192, `${abName(ab)} ×2 (snow)`);
  add(ab === 'surge-surfer' && field.terrain === 'electric', 8192, `${abName(ab)} ×2 (Electric Terrain)`);
  add(ab === 'slow-start', 2048, `${abName(ab)} ×0.5 (first 5 turns)`);
  add(tailwind, 8192, 'Tailwind ×2');
  // Protosynthesis / Quark Drive: ×1.5 si la velocidad es su stat más alta (con sol o Campo Eléctrico).
  const paradox = (ab === 'protosynthesis' && field.weather === 'sun') || (ab === 'quark-drive' && field.terrain === 'electric');
  const out = { notes } as SpeedInfo;
  let paradoxNoted = false;
  for (const set of SPEED_SETS) {
    let spe = rawStat(side.base[5], set.ev, set.iv, set.nat, field.level);
    const others = side.base.slice(1, 5).map((b) => rawStat(b, 0, 31, 1, field.level));
    const m = [...mods];
    if (paradox && others.every((o) => spe > o)) {
      m.push(6144);
      if (!paradoxNoted) { notes.push(`${abName(ab)} ×1.5 (when Speed is its highest stat)`); paradoxNoted = true; }
    }
    out[set.key as SpeedKey] = applyMod(spe, m);
  }
  return out;
}

export interface SpeedVerdict {
  first: 'me' | 'rival' | 'tie';
  /** always: gana con cualquier inversión razonable; same: gana con la misma inversión; depends: depende de la inversión */
  strength: 'always' | 'same' | 'depends';
  text: string;
  detail: string;
  tag: string; // etiqueta en la fila del que va primero
}

/** Quién se mueve primero. Sin Trick Room se compara entre "sin invertir" y "máxima"; con Trick Room, entre "mínima" y "sin invertir". */
export function speedVerdict(me: SpeedInfo, rival: SpeedInfo, names: { me: string; rival: string }, trickRoom: boolean): SpeedVerdict {
  type Who = 'me' | 'rival';
  const [lo, hi]: [SpeedKey, SpeedKey] = trickRoom ? ['min', 'neutral'] : ['neutral', 'max'];
  const beats = (a: number, b: number) => (trickRoom ? a < b : a > b);
  const sp = { me, rival };
  const winner = (k: SpeedKey): Who | 'tie' => (me[k] === rival[k] ? 'tie' : beats(me[k], rival[k]) ? 'me' : 'rival');
  const tr = trickRoom ? ' Trick Room is up: the slower one moves first.' : '';
  const a = winner(lo); // los dos sin invertir (o al mínimo, con Trick Room)
  const b = winner(hi); // los dos al máximo (o sin invertir, con Trick Room)
  if (a === 'tie' && b === 'tie') {
    return { first: 'tie', strength: 'same', tag: '', text: 'Speed tie', detail: `Same Speed with the same investment: a coin flip each turn.${tr}` };
  }
  if (a !== b) {
    // Cambia según la inversión (o empatan en un extremo)
    const say = (w: Who | 'tie') => (w === 'tie' ? 'speed tie' : `${names[w]} first`);
    return {
      first: b === 'tie' ? (a as Who) : b, strength: 'depends', text: 'Depends on investment',
      tag: b === 'tie' ? (trickRoom ? 'Min: 1st' : 'No investment: 1st') : trickRoom ? 'No investment: 1st' : 'Max Speed: 1st',
      detail: `${trickRoom ? 'Both at minimum' : 'No investment on either'}: ${say(a)}. ${trickRoom ? 'No investment on either' : 'Both at max Speed'}: ${say(b)}.${tr}`,
    };
  }
  const w: Who = a !== 'tie' ? a : (b as Who);
  const l: Who = w === 'me' ? 'rival' : 'me';
  // Peor caso del ganador contra el mejor caso del perdedor
  const wWorst = trickRoom ? sp[w][hi] : sp[w][lo];
  const lBest = trickRoom ? sp[l][lo] : sp[l][hi];
  if (beats(wWorst, lBest)) {
    return {
      first: w, strength: 'always', tag: '1st', text: `${names[w]} moves first`,
      detail: `Always, even if ${names[l]} ${trickRoom ? 'minimizes' : 'maxes'} its Speed and ${names[w]} doesn't.${tr}`,
    };
  }
  return {
    first: w, strength: 'same', tag: '1st', text: `${names[w]} moves first`,
    detail: `With the same investment. ${names[l]} only gets ahead if it ${trickRoom ? 'minimizes' : 'maxes'} its Speed and ${names[w]} doesn't.${tr}`,
  };
}
