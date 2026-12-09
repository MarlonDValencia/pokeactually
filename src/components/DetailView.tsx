import { ArrowDownIcon, CaretLeftIcon, CaretRightIcon, GenderFemaleIcon, GenderMaleIcon, SparkleIcon, SpeakerHighIcon, StarIcon } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, TouchEvent } from 'react';
import type { ApiEvolutionChain, ApiPokemon, ApiSpecies, EvoNode } from '../lib/api';
import { useJson } from '../lib/api';
import type { Dex, Species } from '../lib/dex';
import { GENERATIONS, STAT_NAMES, artwork, itemSprite, pad, debutGame } from '../lib/dex';
import { EGG_GROUPS, GROWTH, evoTexts, formLabel, methodLabel, methodRank, versionGroupLabel } from '../lib/evo';
import { back, replace, useFavorites } from '../lib/store';
import { defensiveChart, onColor, typeColor } from '../lib/types';
import { Matchups } from './Matchups';
import { MoveClass, SkeletonEvo, SkeletonLines, SkeletonRows, StageDots, TypeBadge } from './common';

type Tab = 'info' | 'stats' | 'evo' | 'moves';
const TABS: [Tab, string][] = [['info', 'Info'], ['stats', 'Stats'], ['evo', 'Evolution'], ['moves', 'Moves']];
let lastTab: Tab = 'info'; // se mantiene al pasar de un Pokémon a otro
let lastShiny = false;
const NONE = '-'; // dato que no existe (la guía de diseño prohíbe el guion largo)
const LOADING = <span className="sk sk-inline" aria-label="Loading" />;

export function DetailView({ dex, slug }: { dex: Dex; slug: string }) {
  const sp = dex.bySlug.get(slug);
  if (!sp) {
    return (
      <div className="page">
        <p className="empty">Couldn't find “{slug}”. <a href="#/">Back to the Pokédex</a></p>
      </div>
    );
  }
  return <Detail key={sp.id} dex={dex} sp={sp} />;
}

function Detail({ dex, sp }: { dex: Dex; sp: Species }) {
  const [tab, setTabState] = useState<Tab>(lastTab);
  const [shiny, setShinyState] = useState(lastShiny);
  const [form, setForm] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { isFav, toggle } = useFavorites();
  const setTab = (t: Tab) => setTabState((lastTab = t));
  const setShiny = (v: boolean) => setShinyState((lastShiny = v));

  const species = useJson<ApiSpecies>(`pokemon-species/${sp.id}`);
  const poke = useJson<ApiPokemon>(form ? `pokemon/${form}` : `pokemon/${sp.id}`);
  const evo = useJson<ApiEvolutionChain>(species.data?.evolution_chain?.url ?? null);
  const p = poke.data;

  const types = p ? p.types.map((t) => t.type.name) : sp.types;
  const stats = p ? p.stats.map((s) => s.base_stat) : sp.stats;
  const art = p?.sprites.other?.['official-artwork'];
  const img = (shiny ? art?.front_shiny : art?.front_default) ?? (form ? null : artwork(sp.id, shiny)) ?? p?.sprites.front_default;

  const prev = dex.byId.get(sp.id - 1);
  const next = dex.byId.get(sp.id + 1);

  // Flechas del teclado en PC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowLeft' && prev) replace(`/p/${prev.slug}`);
      if (e.key === 'ArrowRight' && next) replace(`/p/${next.slug}`);
      if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next]);

  // Deslizar en el móvil
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const target = dx < 0 ? next : prev;
      if (target) replace(`/p/${target.slug}`);
    }
  };

  const playCry = () => {
    const url = p?.cries?.latest ?? p?.cries?.legacy;
    if (!url) return;
    const a = new Audio(url);
    a.volume = 0.5;
    a.play().catch(() => {
      setToast("Your browser couldn't play the cry.");
      setTimeout(() => setToast(null), 2500);
    });
  };

  const c1 = typeColor(types[0]);
  const c2 = typeColor(types[1] ?? types[0]);
  const fav = isFav(sp.id);

  return (
    <div className="detail" style={{ '--c1': c1, '--c2': c2, '--on1': onColor(c1) } as CSSProperties}>
      <div className="hero" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="hero-bar">
          <button className="icon-btn" onClick={() => back()} aria-label="Back"><CaretLeftIcon size={22} /></button>
          <div className="hero-actions">
            <button className={`icon-btn${shiny ? ' on' : ''}`} onClick={() => setShiny(!shiny)} aria-label="Shiny" aria-pressed={shiny} title="Shiny"><SparkleIcon weight={shiny ? 'fill' : 'bold'} /></button>
            {p?.cries?.latest && <button className="icon-btn" onClick={playCry} aria-label="Play cry" title="Play cry"><SpeakerHighIcon /></button>}
            <button className={`icon-btn${fav ? ' on' : ''}`} onClick={() => toggle(sp.id)} aria-label="Favorite" aria-pressed={fav} title="Favorite"><StarIcon weight={fav ? 'fill' : 'bold'} /></button>
          </div>
        </div>
        <div className="hero-main">
          <div className="hero-text">
            <span className="hero-num-wrap">
              <span className="hero-num num">{pad(sp.id)}</span>
              {sp.stages > 1 && <StageDots stage={sp.stage} stages={sp.stages} />}
            </span>
            <h1>{sp.name}</h1>
            <div className="hero-genus">{sp.genus}</div>
            <div className="hero-types">{types.map((t) => <TypeBadge key={t} type={t} dex={dex} />)}</div>
            {sp.flag && <div className="hero-flag">{{ L: 'Legendary', M: 'Mythical', B: 'Baby' }[sp.flag]}</div>}
          </div>
          <div className="hero-img-wrap">
            {img ? <img className="hero-img" src={img} alt={sp.name} /> : <div className="hero-img placeholder" />}
          </div>
        </div>
        <div className="hero-nav">
          {prev ? <button onClick={() => replace(`/p/${prev.slug}`)}><CaretLeftIcon size={14} aria-hidden /><span className="num">{pad(prev.id)}</span> {prev.name}</button> : <span />}
          {next ? <button onClick={() => replace(`/p/${next.slug}`)}>{next.name} <span className="num">{pad(next.id)}</span><CaretRightIcon size={14} aria-hidden /></button> : <span />}
        </div>
      </div>

      {species.data && species.data.varieties.length > 1 && (
        <div className="forms chips">
          {species.data.varieties.map((v) => {
            const val = v.is_default ? null : v.pokemon.name;
            return (
              <button key={v.pokemon.name} className={`chip${form === val ? ' on' : ''}`} onClick={() => setForm(val)}>
                {v.is_default ? 'Normal' : formLabel(v.pokemon.name, sp.slug)}
              </button>
            );
          })}
        </div>
      )}

      <nav className="tabs">
        {TABS.map(([t, l]) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{l}</button>
        ))}
      </nav>

      <div className="tab-body">
        {(poke.error || species.error) && <p className="error">{poke.error ?? species.error}</p>}
        {tab === 'info' && <InfoTab dex={dex} sp={sp} p={p} s={species.data} types={types} />}
        {tab === 'stats' && <StatsTab dex={dex} stats={stats} />}
        {tab === 'evo' && (evo.data ? <EvoTab dex={dex} chain={evo.data.chain} current={sp.slug} /> : !species.error && <SkeletonEvo />)}
        {tab === 'moves' && (p ? <MovesTab dex={dex} p={p} types={types} /> : !poke.error && <SkeletonRows />)}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Info
function InfoTab({ dex, sp, p, s, types }: { dex: Dex; sp: Species; p: ApiPokemon | null; s: ApiSpecies | null; types: string[] }) {
  const entries = useMemo(() => {
    if (!s) return [];
    const map = new Map<string, string[]>();
    for (const e of s.flavor_text_entries) {
      if (e.language.name !== 'en') continue;
      const txt = e.flavor_text.replace(/[\n\f­]+/g, ' ').replace(/\s+/g, ' ').trim();
      map.set(txt, [...(map.get(txt) ?? []), dex.versions[e.version.name] ?? e.version.name]);
    }
    return [...map.entries()].reverse();
  }, [s, dex]);
  const [showAll, setShowAll] = useState(false);
  const chart = useMemo(() => defensiveChart(dex, types), [dex, types]);
  const gen = GENERATIONS[sp.gen - 1];

  // Orden pensado para batalla: primero debilidades y habilidades; la entrada de la Pokédex al final.
  return (
    <>
      <section className="panel">
        <h2>Damage taken</h2>
        <Matchups chart={chart} dex={dex} />
      </section>

      <section className="panel">
        <h2>Abilities</h2>
        {!p ? <SkeletonLines lines={4} /> : (
          <ul className="abilities">
            {p.abilities.map((a) => {
              const [name, desc] = dex.abilities[a.ability.name] ?? [a.ability.name, ''];
              return (
                <li key={a.ability.name}>
                  <div className="ab-name">{name}{a.is_hidden && <span className="tag">Hidden</span>}</div>
                  {desc && <div className="ab-desc">{desc}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Data</h2>
        <dl className="facts">
          <div><dt>Height</dt><dd>{p ? `${(p.height / 10).toLocaleString('en')} m` : LOADING}</dd></div>
          <div><dt>Weight</dt><dd>{p ? `${(p.weight / 10).toLocaleString('en')} kg` : LOADING}</dd></div>
          <div><dt>Generation</dt><dd>{gen ? `${gen[1]} · ${gen[2]}` : sp.gen}</dd></div>
          <div><dt>Debut</dt><dd>{debutGame(sp.id, sp.gen)}</dd></div>
          <div><dt>Base exp.</dt><dd>{p ? p.base_experience ?? NONE : LOADING}</dd></div>
          <div><dt>Catch rate</dt><dd>{s ? `${s.capture_rate} (${captureChance(s.capture_rate)})` : LOADING}</dd></div>
          <div><dt>Base friendship</dt><dd>{s ? s.base_happiness ?? NONE : LOADING}</dd></div>
          <div><dt>Growth rate</dt><dd>{s ? GROWTH[s.growth_rate.name] ?? s.growth_rate.name : LOADING}</dd></div>
          <div><dt>EV yield</dt><dd>{p ? evYield(p) : LOADING}</dd></div>
        </dl>
      </section>

      <section className="panel">
        <h2>Breeding</h2>
        {!s ? <SkeletonLines lines={3} /> : (
          <dl className="facts">
            <div className="wide">
              <dt>Gender</dt>
              <dd>
                {s.gender_rate < 0 ? 'Genderless' : (
                  <div className="gender">
                    <div className="gender-bar"><span style={{ width: `${(8 - s.gender_rate) * 12.5}%` }} /></div>
                    <span className="male"><GenderMaleIcon size={16} aria-label="Male" /> {((8 - s.gender_rate) * 12.5).toLocaleString('en')}%</span>
                    <span className="female"><GenderFemaleIcon size={16} aria-label="Female" /> {(s.gender_rate * 12.5).toLocaleString('en')}%</span>
                  </div>
                )}
              </dd>
            </div>
            <div><dt>Egg groups</dt><dd>{s.egg_groups.map((g) => EGG_GROUPS[g.name] ?? g.name).join(', ')}</dd></div>
            <div><dt>Hatch time</dt><dd>{s.hatch_counter != null ? `${s.hatch_counter} cycles (~${(s.hatch_counter * 257).toLocaleString('en')} steps)` : NONE}</dd></div>
          </dl>
        )}
      </section>

      <section className="panel">
        <h2>Pokédex entry</h2>
        {!s ? <SkeletonLines lines={3} /> : entries.length === 0 ? <p className="muted">No description available.</p> : (
          <>
            {(showAll ? entries : entries.slice(0, 1)).map(([txt, vers]) => (
              <blockquote key={txt} className="flavor">
                <p>{txt}</p>
                <cite>{vers.join(' · ')}</cite>
              </blockquote>
            ))}
            {entries.length > 1 && (
              <button className="link-btn" onClick={() => setShowAll(!showAll)}>
                {showAll ? 'Show less' : `Show all ${entries.length} entries`}
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}

function captureChance(rate: number) {
  // Probabilidad aprox. con Poké Ball, PS al máximo y sin estado (fórmula Gen III+).
  const a = rate / 3;
  if (a >= 255) return '100%';
  const b = 65536 / Math.pow(255 / a, 0.25);
  return `${(Math.pow(b / 65536, 4) * 100).toFixed(1)}%`;
}

function evYield(p: ApiPokemon) {
  const out = p.stats.map((s, i) => (s.effort ? `${s.effort} ${STAT_NAMES[i]}` : '')).filter(Boolean);
  return out.join(', ') || NONE;
}

// ---------------------------------------------------------------- Stats
function statColor(v: number) {
  if (v < 50) return '#f34444';
  if (v < 70) return '#ff7f0f';
  if (v < 90) return '#ffdd57';
  if (v < 110) return '#a0e515';
  if (v < 140) return '#23cd5e';
  return '#00c2b8';
}

function StatsTab({ dex, stats }: { dex: Dex; stats: number[] }) {
  const total = stats.reduce((a, b) => a + b, 0);
  const pct = (i: number, v: number) => {
    const all = dex.species.map((s) => (i < 0 ? s.bst : s.stats[i]));
    return Math.round((all.filter((x) => x < v).length / all.length) * 100);
  };
  return (
    <>
      <section className="panel">
        <h2>Base stats</h2>
        <div className="stats">
          {stats.map((v, i) => {
            const [min, max] = range(i, v);
            return (
              <div className="stat-row" key={i}>
                <span className="stat-name">{STAT_NAMES[i]}</span>
                <span className="stat-val">{v}</span>
                <div className="stat-bar"><span style={{ width: `${Math.min(100, (v / 200) * 100)}%`, background: statColor(v) }} /></div>
                <span className="stat-range num" title="Minimum and maximum at level 100">{min}-{max}</span>
              </div>
            );
          })}
          <div className="stat-row total">
            <span className="stat-name">Total</span>
            <span className="stat-val">{total}</span>
            <div className="stat-bar"><span style={{ width: `${Math.min(100, (total / 720) * 100)}%`, background: statColor(total / 6) }} /></div>
            <span className="stat-range" />
          </div>
        </div>
        <p className="muted small">Range at level 100: minimum with 0 IVs, 0 EVs and a hindering nature; maximum with 31 IVs, 252 EVs and a beneficial nature.</p>
      </section>
      <section className="panel">
        <h2>Compared with every Pokémon</h2>
        <div className="percentiles">
          {[...stats.map((v, i) => [i, v]), [-1, total]].map(([i, v]) => (
            <div key={i} className="pct">
              <span className="pct-num">{pct(i, v)}%</span>
              <span className="pct-label">{i < 0 ? 'Total' : STAT_NAMES[i]}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Share of Pokémon (base forms) with a lower value.</p>
      </section>
    </>
  );
}

function range(i: number, b: number): [number, number] {
  if (i === 0) return b === 1 ? [1, 1] : [2 * b + 110, 2 * b + 204]; // Shedinja siempre 1 PS
  return [Math.floor((2 * b + 5) * 0.9), Math.floor((2 * b + 99) * 1.1)];
}

// ---------------------------------------------------------------- Evolución
function EvoTab({ dex, chain, current }: { dex: Dex; chain: EvoNode; current: string }) {
  if (chain.evolves_to.length === 0) {
    return (
      <section className="panel">
        <EvoCard dex={dex} slug={chain.species.name} current={current} />
        <p className="muted center">This Pokémon doesn't evolve.</p>
      </section>
    );
  }
  return (
    <section className="panel">
      <EvoBranch dex={dex} node={chain} current={current} />
    </section>
  );
}

function EvoBranch({ dex, node, current }: { dex: Dex; node: EvoNode; current: string }) {
  return (
    <div className="evo-branch">
      <EvoCard dex={dex} slug={node.species.name} current={current} />
      {node.evolves_to.length > 0 && (
        <div className={`evo-children${node.evolves_to.length > 1 ? ' many' : ''}`}>
          {node.evolves_to.map((child) => (
            <div className="evo-child" key={child.species.name}>
              <div className="evo-arrow">
                <ArrowDownIcon className="arrow" size={18} aria-hidden />
                {evoTexts(child.evolution_details, dex).map((t) => {
                  const itemName = child.evolution_details.find((d) => d.item)?.item?.name;
                  return (
                    <span key={t} className="evo-cond">
                      {itemName && t.includes(dex.items[itemName] ?? '§') && <img src={itemSprite(itemName)} alt="" width={24} height={24} />}
                      {t}
                    </span>
                  );
                })}
              </div>
              <EvoBranch dex={dex} node={child} current={current} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EvoCard({ dex, slug, current }: { dex: Dex; slug: string; current: string }) {
  const s = dex.bySlug.get(slug);
  if (!s) return <div className="evo-card">{slug}</div>;
  return (
    <a href={`#/p/${s.slug}`} className={`evo-card${s.slug === current ? ' current' : ''}`}>
      <img src={artwork(s.id)} alt="" loading="lazy" width={88} height={88} />
      <span className="evo-num">{pad(s.id)}</span>
      <span className="evo-name">{s.name}</span>
    </a>
  );
}

// ---------------------------------------------------------------- Movimientos
function MovesTab({ dex, p, types }: { dex: Dex; p: ApiPokemon; types: string[] }) {
  const vgOrder = useMemo(() => new Map(dex.versionGroups.map(([n], i) => [n, i])), [dex]);
  const groups = useMemo(() => {
    const set = new Set<string>();
    p.moves.forEach((m) => m.version_group_details.forEach((d) => set.add(d.version_group.name)));
    return [...set].sort((a, b) => (vgOrder.get(b) ?? -1) - (vgOrder.get(a) ?? -1));
  }, [p, vgOrder]);
  const [vg, setVg] = useState(groups[0]);
  const [method, setMethod] = useState('level-up');
  const [open, setOpen] = useState<string | null>(null);
  const activeVg = groups.includes(vg) ? vg : groups[0];

  const rows = useMemo(() => {
    const all: { name: string; level: number; method: string }[] = [];
    const counts: Record<string, number> = {};
    for (const m of p.moves) {
      for (const d of m.version_group_details) {
        if (d.version_group.name !== activeVg) continue;
        const meth = d.move_learn_method.name;
        counts[meth] = (counts[meth] ?? 0) + 1;
        all.push({ name: m.move.name, level: d.level_learned_at, method: meth });
      }
    }
    // Solo los métodos que existen en este juego; si el elegido no está, el primero disponible.
    const methods = Object.keys(counts).sort((a, b) => methodRank(a) - methodRank(b));
    const active = methods.includes(method) ? method : methods[0];
    const nameOf = (n: string) => dex.moves[n]?.[0] ?? n;
    const list = all
      .filter((r) => r.method === active)
      .sort((a, b) => (active === 'level-up' ? a.level - b.level : 0) || nameOf(a.name).localeCompare(nameOf(b.name), 'en'));
    return { list, counts, methods, active };
  }, [p, activeVg, method, dex]);

  if (!groups.length) return <p className="muted">No move data for this form.</p>;
  const vgLabel = (n: string) => versionGroupLabel(n, dex.versionGroups.find(([v]) => v === n)?.[2]);
  const activeMethod = rows.active;

  return (
    <section className="panel">
      <label className="select-label">
        Game
        <select value={activeVg} onChange={(e) => setVg(e.target.value)}>
          {groups.map((g) => <option key={g} value={g}>{vgLabel(g)}</option>)}
        </select>
      </label>
      <div className="segmented">
        {rows.methods.map((k) => (
          <button key={k} className={activeMethod === k ? 'on' : ''} onClick={() => setMethod(k)}>
            {methodLabel(k)} <small>{rows.counts[k]}</small>
          </button>
        ))}
      </div>
      {rows.list.length === 0 ? <p className="muted">None in this game.</p> : (
        <div className="moves">
          <div className="move-row head">
            {activeMethod === 'level-up' && <span className="mv-lv">Lv.</span>}
            <span className="mv-name">Move</span>
            <span className="mv-num">Pow.</span>
            <span className="mv-num">Acc.</span>
            <span className="mv-num">PP</span>
          </div>
          {rows.list.map((r, i) => {
            const m = dex.moves[r.name];
            const key = `${r.name}-${r.level}-${i}`;
            const stab = m && m[2] !== 's' && types.includes(m[1]);
            return (
              <div key={key} className={`move-row${open === key ? ' open' : ''}`} onClick={() => setOpen(open === key ? null : key)}>
                {activeMethod === 'level-up' && <span className="mv-lv" title={r.level ? undefined : 'On evolution'}>{r.level || 'Evo'}</span>}
                <span className="mv-name">
                  <span className="mv-title">{m?.[0] ?? r.name}{stab && <StarIcon className="stab" weight="fill" size={12} aria-label="Same type (STAB)" />}</span>
                  {m && (
                    <span className="mv-meta">
                      <TypeBadge type={m[1]} dex={dex} small />
                      <MoveClass c={m[2]} />
                    </span>
                  )}
                </span>
                <span className="mv-num num">{m?.[3] ?? NONE}</span>
                <span className="mv-num num">{m?.[4] ?? NONE}</span>
                <span className="mv-num num">{m?.[5] ?? NONE}</span>
                {open === key && (
                  <span className="mv-desc">
                    {m?.[7]}{m?.[6] ? ` Priority ${m[6] > 0 ? '+' : ''}${m[6]}.` : ''}
                    {m && <a className="link-btn mv-link" href={`#/m/${r.name}`} onClick={(e) => e.stopPropagation()}>View move</a>}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="muted small"><StarIcon className="stab" weight="fill" size={12} aria-hidden /> Same type as the Pokémon (STAB bonus ×1.5). Tap a move to see its description.</p>
    </section>
  );
}
