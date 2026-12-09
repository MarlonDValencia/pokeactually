// Datos de detalle desde la API REST de PokeAPI. El service worker los guarda
// en caché, así que cada Pokémon se descarga una sola vez.
import { useEffect, useState } from 'react';

const BASE = 'https://pokeapi.co/api/v2';
const memo = new Map<string, Promise<unknown>>();

export function getJson<T>(url: string): Promise<T> {
  const full = url.startsWith('http') ? url : `${BASE}/${url}`;
  let p = memo.get(full);
  if (!p) {
    p = fetch(full).then((r) => {
      if (!r.ok) throw new Error(`Error ${r.status} loading ${full}`);
      return r.json();
    });
    p.catch(() => memo.delete(full));
    memo.set(full, p);
  }
  return p as Promise<T>;
}

export function useJson<T>(url: string | null): { data: T | null; error: string | null; loading: boolean } {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string | null }>({ url: null, data: null, error: null });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    getJson<T>(url).then(
      (data) => alive && setState({ url, data, error: null }),
      (e) => alive && setState({ url, data: null, error: navigator.onLine ? String(e.message ?? e) : "You're offline and this data isn't saved for offline use yet." }),
    );
    return () => { alive = false; };
  }, [url]);
  const fresh = state.url === url;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, loading: !!url && !fresh };
}

interface Named { name: string; url: string }

export interface ApiPokemon {
  id: number;
  name: string;
  height: number; // decímetros
  weight: number; // hectogramos
  base_experience: number | null;
  types: { slot: number; type: Named }[];
  stats: { base_stat: number; effort: number; stat: Named }[];
  abilities: { ability: Named; is_hidden: boolean; slot: number }[];
  moves: { move: Named; version_group_details: { level_learned_at: number; move_learn_method: Named; version_group: Named; order?: number | null }[] }[];
  sprites: {
    front_default: string | null;
    front_shiny: string | null;
    other?: { 'official-artwork'?: { front_default: string | null; front_shiny: string | null }; home?: { front_default: string | null; front_shiny: string | null } };
  };
  cries?: { latest: string | null; legacy: string | null };
  species: Named;
}

export interface ApiSpecies {
  id: number;
  name: string;
  gender_rate: number; // -1 sin género, 0..8 octavos hembra
  capture_rate: number;
  base_happiness: number | null;
  hatch_counter: number | null;
  growth_rate: Named;
  egg_groups: Named[];
  habitat: Named | null;
  evolution_chain: { url: string } | null;
  flavor_text_entries: { flavor_text: string; language: Named; version: Named }[];
  varieties: { is_default: boolean; pokemon: Named }[];
}

export interface EvoDetail {
  trigger: Named;
  min_level: number | null;
  item: Named | null;
  held_item: Named | null;
  known_move: Named | null;
  known_move_type: Named | null;
  location: Named | null;
  min_happiness: number | null;
  min_affection: number | null;
  min_beauty: number | null;
  time_of_day: string;
  gender: number | null;
  needs_overworld_rain: boolean;
  party_species: Named | null;
  party_type: Named | null;
  relative_physical_stats: number | null;
  trade_species: Named | null;
  turn_upside_down: boolean;
  [k: string]: unknown;
}
export interface EvoNode {
  species: Named;
  evolution_details: EvoDetail[];
  evolves_to: EvoNode[];
}
export interface ApiEvolutionChain { id: number; chain: EvoNode }

export interface ApiMove {
  id: number;
  name: string;
  effect_chance: number | null;
  generation: Named;
  learned_by_pokemon: Named[];
}
