import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, FunnelSimpleIcon, MagnifyingGlassIcon, StarIcon } from '@phosphor-icons/react';
import type { Dex, Species } from '../lib/dex';
import { GENERATIONS, STAT_SHORT, norm } from '../lib/dex';
import { useFavorites } from '../lib/store';
import { PokemonCard, TypeChip } from './common';

type Sort = 'id' | 'name' | 'bst' | `s${number}`;
const SORTS: [Sort, string][] = [
  ['id', 'Número'], ['name', 'Nombre'], ['bst', 'Total stats'],
  ...STAT_SHORT.map((n, i) => [`s${i}` as Sort, n] as [Sort, string]),
];
const CATS: [string, string][] = [['', 'Todos'], ['LM', 'Legendarios y míticos'], ['L', 'Legendarios'], ['M', 'Míticos'], ['B', 'Bebés']];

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
      const c = typeof ka === 'string' ? ka.localeCompare(kb as string, 'es') : ka - (kb as number);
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
        <h1>{favOnly ? 'Favoritos' : 'Pokéctually'}</h1>
        <div className="search-row">
          <label className="search-box">
            <MagnifyingGlassIcon className="search-icon" size={18} aria-hidden />
            <input
            type="search"
            placeholder="Nombre o número"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Buscar Pokémon"
          />
          </label>
          <button className={`filter-btn${open ? ' on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <FunnelSimpleIcon size={18} aria-hidden />
            Filtros{activeFilters > 0 && <span className="dot num">{activeFilters}</span>}
          </button>
        </div>
        {open && (
          <div className="filters">
            <div className="filter-label">Tipo <small>(hasta 2)</small></div>
            <div className={`chips type-filter${types.length ? ' has-sel' : ''}`}>
              {Object.keys(dex.types).map((t) => (
                <TypeChip key={t} type={t} dex={dex} on={types.includes(t)} onClick={() => toggleType(t)} />
              ))}
            </div>
            <div className="filter-label">Generación</div>
            <div className="chips">
              {GENERATIONS.map(([g, roman, region]) => (
                <button key={g} className={`chip${gens.includes(g) ? ' on' : ''}`} onClick={() => toggleGen(g)} title={region}>
                  {roman} <small>{region}</small>
                </button>
              ))}
            </div>
            <div className="filter-label">Categoría</div>
            <div className="chips">
              {CATS.map(([v, l]) => (
                <button key={v} className={`chip${cat === v ? ' on' : ''}`} onClick={() => setCat(v)}>{l}</button>
              ))}
            </div>
            <div className="filter-label">Ordenar por</div>
            <div className="chips">
              {SORTS.map(([v, l]) => (
                <button key={v} className={`chip${sort === v ? ' on' : ''}`} onClick={() => (sort === v ? setDesc((d) => !d) : (setSort(v), setDesc(false)))}>
                  {l}
                  {sort === v && (desc !== (v !== 'id' && v !== 'name')
                    ? <ArrowDownIcon size={14} aria-label="descendente" />
                    : <ArrowUpIcon size={14} aria-label="ascendente" />)}
                </button>
              ))}
            </div>
            {activeFilters > 0 && (
              <button className="link-btn" onClick={() => { setTypes([]); setGens([]); setCat(''); setSort('id'); setDesc(false); }}>
                Limpiar filtros
              </button>
            )}
          </div>
        )}
        <div className="result-count">{list.length} Pokémon</div>
      </header>

      {favOnly && favs.length === 0 ? (
        <div className="empty">
          <StarIcon size={40} aria-hidden />
          <p className="empty-title">Aún no tienes favoritos</p>
          <p>Abre cualquier Pokémon y toca la estrella para guardarlo aquí.</p>
          <a className="btn" href="#/">Ir a la Pokédex</a>
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <MagnifyingGlassIcon size={40} aria-hidden />
          <p className="empty-title">Ningún Pokémon coincide</p>
          <p>Prueba con otro nombre o número, o quita algún filtro.</p>
          {(q || activeFilters > 0) && (
            <button className="btn" onClick={() => { setQ(''); setTypes([]); setGens([]); setCat(''); }}>Limpiar búsqueda y filtros</button>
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
