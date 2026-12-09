// Estado persistente en localStorage (favoritos, preferencias) y router por hash.
import { useCallback, useSyncExternalStore } from 'react';

function createStore<T>(key: string, initial: T) {
  let value: T = (() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  })();
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      localStorage.setItem(key, JSON.stringify(next));
      subs.forEach((f) => f());
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

const favStore = createStore<number[]>('pokedex.favs', []);
export function useFavorites() {
  const favs = useSyncExternalStore(favStore.subscribe, favStore.get);
  const toggle = useCallback((id: number) => {
    const cur = favStore.get();
    favStore.set(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  }, []);
  return { favs, isFav: (id: number) => favs.includes(id), toggle };
}

// ---------- Router por hash: #/, #/p/pikachu, #/m/surf, #/favorites, #/battle, #/types ----------
const getHash = () => window.location.hash.replace(/^#\/?/, '');
const subscribeHash = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};
export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribeHash, getHash);
  return hash.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
}
export const go = (path: string) => {
  window.location.hash = path;
};
/** Navega sin crear entrada en el historial (prev/siguiente), así "atrás" vuelve a la lista. */
let replacing = false;
let navigated = false;
export const replace = (path: string) => {
  replacing = true;
  window.location.replace(`#${path}`);
};
window.addEventListener('hashchange', () => {
  if (replacing) replacing = false;
  else navigated = true;
});
/** Atrás dentro de la app; si se abrió un enlace directo, va a `fallback` (por defecto, la Pokédex). */
export const back = (fallback = '/') => (navigated ? history.back() : go(fallback));
