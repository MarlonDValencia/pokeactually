// Índice local (public/data/dex.json) generado por scripts/build-data.mjs.
import { useEffect, useState } from 'react';

export type Flag = '' | 'L' | 'M' | 'B';
export interface Species {
  id: number;
  slug: string;
  name: string;
  genus: string;
  gen: number;
  types: string[];
  stats: number[]; // hp, atk, def, spa, spd, spe
  bst: number;
  flag: Flag;
  chain: number; // familia evolutiva (id de la cadena en PokeAPI)
  stage: number; // etapa evolutiva: 1 básico, 2 primera evolución, 3 segunda
  stages: number; // cuántas etapas tiene su familia (1 = no evoluciona)
  search: string; // texto normalizado para búsqueda
}
export interface TypeInfo {
  name: string;
  atk: Record<string, number>; // multiplicadores != 1 al atacar
}
// [nombre, tipo, clase (f/e/s), poder, precisión, pp, prioridad, descripción]
export type MoveInfo = [string, string, 'f' | 'e' | 's', number | null, number | null, number | null, number, string];

export interface Dex {
  generated: string;
  species: Species[];
  bySlug: Map<string, Species>;
  byId: Map<number, Species>;
  types: Record<string, TypeInfo>;
  moves: Record<string, MoveInfo>;
  abilities: Record<string, [string, string]>;
  items: Record<string, string>;
  versionGroups: [string, number, string][];
  versions: Record<string, string>;
}

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let promise: Promise<Dex> | null = null;
export function loadDex(): Promise<Dex> {
  promise ??= fetch(`${import.meta.env.BASE_URL}data/dex.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Couldn't load the Pokédex (${r.status})`);
      return r.json();
    })
    .then((raw) => {
      const species: Species[] = raw.species.map(
        ([id, slug, name, genus, gen, types, stats, flag, chain, stage]: [number, string, string, string, number, string[], number[], Flag, number, number]) => ({
          id, slug, name, genus, gen, types, stats, flag, chain, stage, stages: 1,
          bst: stats.reduce((a, b) => a + b, 0),
          search: `${norm(name)} ${slug.replace(/-/g, ' ')} ${id}`,
        }),
      );
      const stages = new Map<number, number>();
      for (const s of species) stages.set(s.chain, Math.max(stages.get(s.chain) ?? 1, s.stage));
      for (const s of species) s.stages = stages.get(s.chain) ?? 1;
      return {
        ...raw,
        species,
        bySlug: new Map(species.map((s) => [s.slug, s])),
        byId: new Map(species.map((s) => [s.id, s])),
      } as Dex;
    });
  promise.catch(() => (promise = null));
  return promise;
}

let cached: Dex | null = null;
export function useDex(): { dex: Dex | null; error: string | null } {
  const [dex, setDex] = useState<Dex | null>(cached);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (cached) return;
    loadDex().then((d) => setDex((cached = d)), (e) => setError(String(e.message ?? e)));
  }, []);
  return { dex, error };
}

export const GENERATIONS: [number, string, string][] = [
  [1, 'I', 'Kanto'], [2, 'II', 'Johto'], [3, 'III', 'Hoenn'], [4, 'IV', 'Sinnoh'], [5, 'V', 'Unova'],
  [6, 'VI', 'Kalos'], [7, 'VII', 'Alola'], [8, 'VIII', 'Galar'], [9, 'IX', 'Paldea'],
];

export const STAT_NAMES = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
export const STAT_SHORT = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];

export const pad = (n: number) => `#${String(n).padStart(4, '0')}`;

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
export const artwork = (id: number, shiny = false) =>
  `${SPRITES}/pokemon/other/official-artwork/${shiny ? 'shiny/' : ''}${id}.png`;
export const pixelSprite = (id: number) => `${SPRITES}/pokemon/${id}.png`;
export const itemSprite = (name: string) => `${SPRITES}/items/${name}.png`;

/** Juego en el que apareció la especie por primera vez: el par principal de su generación, salvo las que
 *  llegaron después en otro juego o en un DLC de esa misma generación. */
const DEBUT_BY_GEN = ['', 'Red & Blue', 'Gold & Silver', 'Ruby & Sapphire', 'Diamond & Pearl', 'Black & White', 'X & Y', 'Sun & Moon', 'Sword & Shield', 'Scarlet & Violet'];
const DEBUT_EXCEPTIONS: [number, number, string][] = [
  [803, 807, 'Ultra Sun & Ultra Moon'], // Poipole, Naganadel, Stakataka, Blacephalon, Zeraora
  [808, 809, 'Pokémon GO'], // Meltan, Melmetal (antes que Let's Go)
  [891, 892, 'Sword & Shield: The Isle of Armor'], // Kubfu, Urshifu
  [894, 898, 'Sword & Shield: The Crown Tundra'], // Regieleki, Regidrago, Glastrier, Spectrier, Calyrex
  [899, 905, 'Legends: Arceus'], // Wyrdeer ... Enamorus
  [1011, 1017, 'Scarlet & Violet: The Teal Mask'], // Dipplin ... Ogerpon
  [1018, 1024, 'Scarlet & Violet: The Indigo Disk'], // Archaludon ... Terapagos
  [1025, 1025, 'Scarlet & Violet: Mochi Mayhem'], // Pecharunt
];
export const debutGame = (id: number, gen: number) =>
  DEBUT_EXCEPTIONS.find(([a, b]) => id >= a && id <= b)?.[2] ?? DEBUT_BY_GEN[gen] ?? '';
