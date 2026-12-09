import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, FunnelSimpleIcon, MagnifyingGlassIcon, StarIcon } from '@phosphor-icons/react';
import type { Dex, Species } from '../lib/dex';
import { GENERATIONS, STAT_SHORT, norm } from '../lib/dex';
import { useFavorites } from '../lib/store';
import { PokemonCard, TypeChip } from './common';

type Sort = 'id' | 'name' | 'bst' | `s${number}`;
const SORTS: [Sort, string][] = [
  ['id', 'Number'], ['name', 'Name'], ['bst', 'Base stat total'],
  ...STAT_SHORT.map((n, i) => [`s${i}` as Sort, n] as [Sort, string]),
];
const CATS: [string, string][] = [['', 'All'], ['LM', 'Legendary & Mythical'], ['L', 'Legendary'], ['M', 'Mythical'], ['B', 'Baby']];

export function ListView({ dex, favOnly }: { dex: Dex; favOnly: boolean }) {
  const { favs } = useFavorites();
  const [q, setQ] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [gens, setGens] = useState<number[]>([]);
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<Sort>('id');
  const [desc, setDesc] = useState(false);
  const [open, setOpen] = useState(false);
  const dq = useDeferredValue(q);

  const list = useMemo(() => {
    const nq = norm(dq).replace(/^0+(?=\d)/, '');
    const favSet = new Set(favs);
    let out = dex.species.filter((s) => {
      if (favOnly && !favSet.has(s.id)) return false;
      if (nq && !(/^\d+$/.test(nq) ? String(s.id).startsWith(nq) : s.search.includes(nq))) return false;
      if (types.length && !types.every((t) => s.types.includes(t))) return false;
      if (gens.length && !gens.includes(s.gen)) return false;
      if (cat && !cat.includes(s.flag || '-')) return false;
      return true;
    });
    const key: (s: Species) => number | string =
      sort === 'id' ? (s) => s.id : sort === 'name' ? (s) => s.name : sort === 'bst' ? (s) => s.bst : (s) => s.stats[Number(sort.slice(1))];
    const dir = (sort === 'id' || sort === 'name') !== desc ? 1 : -1; // stats: mayor primero por defecto
    out = [...out].sort((a, b) => {
      const ka = key(a), kb = key(b);
      const c = typeof ka === 'string' ? ka.localeCompare(kb as string, 'en') : ka - (kb as number);
      return c * dir || a.id - b.id;
    });
    return out;
  }, [dex, dq, types, gens, cat, sort, desc, favOnly, favs]);

  const toggleType = (t: string) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur.slice(-1), t]));
  const toggleGen = (g: number) => setGens((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  const activeFilters = types.length + gens.length + (cat ? 1 : 0) + (sort !== 'id' || desc ? 1 : 0);
  const favIds = new Set(favs);
  const showStat = sort !== 'id' && sort !== 'name';

  return (
    <div className="list-view">
      <header className="list-header">
        <h1>{favOnly ? 'Favorites' : 'Pokéctually'}</h1>
        <div className="search-row">
          <label className="search-box">
            <MagnifyingGlassIcon className="search-icon" size={18} aria-hidden />
            <input
            type="search"
            placeholder="Name or number"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Search Pokémon"
          />
          </label>
          <button className={`filter-btn${open ? ' on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <FunnelSimpleIcon size={18} aria-hidden />
            Filters{activeFilters > 0 && <span className="dot num">{activeFilters}</span>}
          </button>
        </div>
        {open && (
          <div className="filters">
            <div className="filter-label">Type <small>(up to 2)</small></div>
            <div className={`chips type-filter${types.length ? ' has-sel' : ''}`}>
              {Object.keys(dex.types).map((t) => (
                <TypeChip key={t} type={t} dex={dex} on={types.includes(t)} onClick={() => toggleType(t)} />
              ))}
            </div>
            <div className="filter-label">Generation</div>
            <div className="chips">
              {GENERATIONS.map(([g, roman, region]) => (
                <button key={g} className={`chip${gens.includes(g) ? ' on' : ''}`} onClick={() => toggleGen(g)} title={region}>
                  {roman} <small>{region}</small>
                </button>
              ))}
            </div>
            <div className="filter-label">Category</div>
            <div className="chips">
              {CATS.map(([v, l]) => (
                <button key={v} className={`chip${cat === v ? ' on' : ''}`} onClick={() => setCat(v)}>{l}</button>
              ))}
            </div>
            <div className="filter-label">Sort by</div>
            <div className="chips">
              {SORTS.map(([v, l]) => (
                <button key={v} className={`chip${sort === v ? ' on' : ''}`} onClick={() => (sort === v ? setDesc((d) => !d) : (setSort(v), setDesc(false)))}>
                  {l}
                  {sort === v && (desc !== (v !== 'id' && v !== 'name')
                    ? <ArrowDownIcon size={14} aria-label="descending" />
                    : <ArrowUpIcon size={14} aria-label="ascending" />)}
                </button>
              ))}
            </div>
            {activeFilters > 0 && (
              <button className="link-btn" onClick={() => { setTypes([]); setGens([]); setCat(''); setSort('id'); setDesc(false); }}>
                Clear filters
              </button>
            )}
          </div>
        )}
        <div className="result-count">{list.length} Pokémon</div>
      </header>

      {favOnly && favs.length === 0 ? (
        <div className="empty">
          <StarIcon size={40} aria-hidden />
          <p className="empty-title">No favorites yet</p>
          <p>Open any Pokémon and tap the star to save it here.</p>
          <a className="btn" href="#/">Go to the Pokédex</a>
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <MagnifyingGlassIcon size={40} aria-hidden />
          <p className="empty-title">No Pokémon match</p>
          <p>Try another name or number, or remove a filter.</p>
          {(q || activeFilters > 0) && (
            <button className="btn" onClick={() => { setQ(''); setTypes([]); setGens([]); setCat(''); }}>Clear search and filters</button>
          )}
        </div>
      ) : (
        <div className="grid">
          {list.map((s) => (
            <div key={s.id} className="grid-cell">
              <PokemonCard s={s} dex={dex} fav={favIds.has(s.id)} />
              {showStat && (
                <span className="card-stat num">{sort === 'bst' ? s.bst : s.stats[Number(sort.slice(1))]}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
