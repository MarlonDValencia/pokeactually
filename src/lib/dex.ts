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
  search: string; // texto normalizado para búsqueda
}
export interface TypeInfo {
  es: string;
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
      if (!r.ok) throw new Error(`No se pudo cargar la Pokédex (${r.status})`);
      return r.json();
    })
    .then((raw) => {
      const species: Species[] = raw.species.map(
        ([id, slug, name, genus, gen, types, stats, flag]: [number, string, string, string, number, string[], number[], Flag]) => ({
          id, slug, name, genus, gen, types, stats, flag,
          bst: stats.reduce((a, b) => a + b, 0),
          search: `${norm(name)} ${slug.replace(/-/g, ' ')} ${id}`,
        }),
      );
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
  [1, 'I', 'Kanto'], [2, 'II', 'Johto'], [3, 'III', 'Hoenn'], [4, 'IV', 'Sinnoh'], [5, 'V', 'Teselia'],
  [6, 'VI', 'Kalos'], [7, 'VII', 'Alola'], [8, 'VIII', 'Galar'], [9, 'IX', 'Paldea'],
];

export const STAT_NAMES = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad'];
export const STAT_SHORT = ['PS', 'Atq', 'Def', 'AtE', 'DfE', 'Vel'];

export const pad = (n: number) => `#${String(n).padStart(4, '0')}`;

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
export const artwork = (id: number, shiny = false) =>
  `${SPRITES}/pokemon/other/official-artwork/${shiny ? 'shiny/' : ''}${id}.png`;
export const pixelSprite = (id: number) => `${SPRITES}/pokemon/${id}.png`;
export const itemSprite = (name: string) => `${SPRITES}/items/${name}.png`;
