import { ArrowsLeftRightIcon, CaretDownIcon, LightningIcon, MagnifyingGlassIcon, PlusIcon, SwordIcon, XIcon } from '@phosphor-icons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { ApiPokemon, ApiSpecies } from '../lib/api';
import { useJson } from '../lib/api';
import type { BattleData, Field, MoveResult, Side, Terrain, Weather } from '../lib/battle';
import { BERRY, DAMAGE_ABILITIES, SCENARIOS, SPEED_ABILITIES, TYPE_ITEM, calcMove, koText, speedOf, speedVerdict, useBattleData } from '../lib/battle';
import type { Dex, Species } from '../lib/dex';
import { norm, pad, pixelSprite } from '../lib/dex';
import { formLabel } from '../lib/evo';
import { useFavorites } from '../lib/store';
import { fmtMult } from '../lib/types';
import { MoveClass, SkeletonRows, TypeBadge } from './common';

// ---------- Estado (se guarda en el teléfono para no perderlo si iOS cierra la app en plena partida) ----------

interface Slot { id: number | null; form: string | null; ability: string; item: string }
interface State { me: Slot; rival: Slot; field: Field; attacker: 'me' | 'rival' }
const EMPTY: Slot = { id: null, form: null, ability: '', item: '' };
const INITIAL: State = { me: EMPTY, rival: EMPTY, field: { level: 50, doubles: false, weather: '', terrain: '', crit: false, trickRoom: false, tailwindMe: false, tailwindRival: false }, attacker: 'rival' };
const KEY = 'pokedex.battle';
function loadState(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '');
    return { ...INITIAL, ...s, field: { ...INITIAL.field, ...s.field } };
  } catch {
    return INITIAL;
  }
}

const WEATHERS: [Weather, string][] = [['', 'None'], ['sun', 'Sun'], ['rain', 'Rain'], ['sand', 'Sand'], ['snow', 'Snow']];
const TERRAINS: [Terrain, string][] = [['', 'None'], ['electric', 'Electric'], ['grassy', 'Grassy'], ['psychic', 'Psychic'], ['misty', 'Misty']];

// ---------- Datos de cada lado (forma, habilidades, movimientos) desde PokeAPI ----------

interface Loaded { sp: Species; side: Side; abilities: string[]; forms: string[]; moves: string[] }
function useSlot(dex: Dex, slot: Slot): { data: Loaded | null; loading: boolean; error: string | null } {
  const sp = slot.id ? dex.byId.get(slot.id) ?? null : null;
  const species = useJson<ApiSpecies>(sp ? `pokemon-species/${sp.id}` : null);
  const poke = useJson<ApiPokemon>(sp ? `pokemon/${slot.form ?? sp.id}` : null);
  const base = useJson<ApiPokemon>(sp && slot.form ? `pokemon/${sp.id}` : null); // las megas no traen movimientos: se usan los de la forma normal
  const data = useMemo<Loaded | null>(() => {
    const p = poke.data;
    if (!sp || !p || (slot.form && !base.data)) return null;
    const abilities = p.abilities.map((a) => a.ability.name);
    const ability = abilities.includes(slot.ability) ? slot.ability
      : abilities.find((a) => DAMAGE_ABILITIES.has(a)) ?? abilities.find((a) => SPEED_ABILITIES.has(a)) ?? abilities[0] ?? '';
    const moveSrc = p.moves.length ? p.moves : base.data?.moves ?? [];
    return {
      sp,
      abilities,
      forms: (species.data?.varieties ?? []).map((v) => v.pokemon.name).filter((n) => !/-(gmax|totem)/.test(n)),
      moves: moveSrc.map((m) => m.move.name),
      side: {
        name: sp.name,
        types: [...p.types].sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
        base: p.stats.map((s) => s.base_stat),
        ability,
        item: slot.item,
        weight: p.weight / 10,
      },
    };
  }, [sp, poke.data, base.data, species.data, slot]);
  return { data, loading: !!sp && !data && !poke.error, error: poke.error ?? base.error };
}

// ---------- Pantalla ----------

export function BattleView({ dex }: { dex: Dex }) {
  const bd = useBattleData();
  const [state, setState] = useState<State>(loadState);
  const [picking, setPicking] = useState<'me' | 'rival' | null>(null);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);

  const me = useSlot(dex, state.me);
  const rival = useSlot(dex, state.rival);
  const setSlot = (who: 'me' | 'rival', patch: Partial<Slot>) => setState((s) => ({ ...s, [who]: { ...s[who], ...patch } }));
  const setField = (patch: Partial<Field>) => setState((s) => ({ ...s, field: { ...s.field, ...patch } }));
  const f = state.field;

  const [atkKey, defKey] = state.attacker === 'me' ? (['me', 'rival'] as const) : (['rival', 'me'] as const);
  const atk = state.attacker === 'me' ? me : rival;
  const def = state.attacker === 'me' ? rival : me;

  return (
    <div className="page battle-view">
      <header className="list-header">
        <h1>Battle</h1>
        <p className="muted">Pick your Pokémon and your opponent's to see how hard each attack hits.</p>
      </header>

      <div className="battle-slots">
        <SlotCard label="You" dex={dex} bd={bd} slot={state.me} loaded={me} onPick={() => setPicking('me')} onChange={(p) => setSlot('me', p)} />
        <SlotCard label="Opponent" dex={dex} bd={bd} slot={state.rival} loaded={rival} onPick={() => setPicking('rival')} onChange={(p) => setSlot('rival', p)} />
      </div>

      {me.data && rival.data && <SpeedPanel dex={dex} me={me.data} rival={rival.data} field={f} setField={setField} />}

      <details className="panel conditions">
        <summary>
          <span>Conditions</span>
          <span className="muted small">{conditionsSummary(f)}</span>
          <CaretDownIcon size={16} className="caret" aria-hidden />
        </summary>
        <div className="filter-label">Level</div>
        <div className="segmented">
          {[50, 100].map((l) => <button key={l} className={f.level === l ? 'on' : ''} onClick={() => setField({ level: l })}>{l === 50 ? '50 (VGC, Champions)' : '100 (Showdown)'}</button>)}
        </div>
        <div className="filter-label">Format</div>
        <div className="segmented">
          <button className={!f.doubles ? 'on' : ''} onClick={() => setField({ doubles: false })}>Singles</button>
          <button className={f.doubles ? 'on' : ''} onClick={() => setField({ doubles: true })}>Doubles</button>
        </div>
        <div className="filter-label">Weather</div>
        <div className="chips">
          {WEATHERS.map(([v, l]) => <button key={v} className={`chip${f.weather === v ? ' on' : ''}`} onClick={() => setField({ weather: v })}>{l}</button>)}
        </div>
        <div className="filter-label">Terrain</div>
        <div className="chips">
          {TERRAINS.map(([v, l]) => <button key={v} className={`chip${f.terrain === v ? ' on' : ''}`} onClick={() => setField({ terrain: v })}>{l}</button>)}
        </div>
        <div className="filter-label">Critical hit</div>
        <div className="segmented">
          <button className={!f.crit ? 'on' : ''} onClick={() => setField({ crit: false })}>Normal (1 in 24)</button>
          <button className={f.crit ? 'on' : ''} onClick={() => setField({ crit: true })}>Always crit</button>
        </div>
      </details>

      {!atk.data || !def.data || !bd ? (
        atk.error || def.error ? <p className="error">{atk.error ?? def.error}</p>
        : atk.loading || def.loading || (!bd && state.me.id && state.rival.id) ? <SkeletonRows rows={6} />
        : (
          <div className="empty">
            <SwordIcon size={40} aria-hidden />
            <p className="empty-title">Pick both Pokémon</p>
            <p>Tap "You" and "Opponent" to choose them. Then you'll see the effectiveness and damage of every attack.</p>
          </div>
        )
      ) : (
        <Results
          key={`${atkKey}-${atk.data.sp.id}-${def.data.sp.id}`}
          dex={dex}
          bd={bd}
          atk={atk.data}
          def={def.data}
          field={f}
          attackerLabel={atkKey === 'me' ? 'Your attacks' : "Opponent's attacks"}
          defenderLabel={defKey === 'me' ? 'on you' : 'on the opponent'}
          onSwap={() => setState((s) => ({ ...s, attacker: s.attacker === 'me' ? 'rival' : 'me' }))}
        />
      )}

      {picking && (
        <Picker
          dex={dex}
          title={picking === 'me' ? 'Your Pokémon' : "Opponent's Pokémon"}
          onClose={() => setPicking(null)}
          onPick={(id) => { setSlot(picking, { id, form: null, ability: '', item: '' }); setPicking(null); }}
        />
      )}
    </div>
  );
}

function conditionsSummary(f: Field) {
  const parts = [`Lv. ${f.level}`, f.doubles ? 'Doubles' : 'Singles'];
  if (f.weather) parts.push(WEATHERS.find(([v]) => v === f.weather)![1]);
  if (f.terrain) parts.push(`${TERRAINS.find(([v]) => v === f.terrain)![1]} Terrain`);
  if (f.crit) parts.push('Crit');
  return parts.join(' · ');
}

// ---------- Velocidad: quién se mueve primero ----------

function SpeedPanel({ dex, me, rival, field, setField }: { dex: Dex; me: Loaded; rival: Loaded; field: Field; setField: (p: Partial<Field>) => void }) {
  const sMe = speedOf(dex, me.side, field, field.tailwindMe);
  const sRival = speedOf(dex, rival.side, field, field.tailwindRival);
  const v = speedVerdict(sMe, sRival, { me: me.sp.name, rival: rival.sp.name }, field.trickRoom);
  const [lo, hi] = field.trickRoom ? (['min', 'neutral'] as const) : (['neutral', 'max'] as const);
  const priority = (l: Loaded) =>
    [...new Set(l.moves)]
      .map((m) => [m, dex.moves[m]] as const)
      .filter(([, m]) => m && m[6] > 0 && m[2] !== 's')
      .sort((a, b) => b[1][6] - a[1][6] || a[1][0].localeCompare(b[1][0], 'en'));
  const rows = [['me', 'You', me, sMe] as const, ['rival', 'Opponent', rival, sRival] as const];
  return (
    <section className={`panel speed-panel${v.first === 'tie' ? ' tie' : ''}`} aria-live="polite">
      <div className="speed-verdict">
        <LightningIcon size={26} weight="fill" aria-hidden />
        <div>
          <strong>{v.text}</strong>
          <p className="small">{v.detail}</p>
        </div>
      </div>
      <div className="speed-rows">
        {rows.map(([who, label, l, s]) => {
          const prio = priority(l);
          return (
            <div key={who} className={`speed-row${v.first === who ? ' first' : ''}`}>
              <div className="speed-name">
                <span className="muted small">{label}</span>
                <strong>{l.sp.name}</strong>
                {v.first === who && <span className="tag speed-tag">{v.tag}</span>}
              </div>
              <div className="speed-base">
                <span className="speed-bar"><span style={{ width: `${Math.min(100, (l.side.base[5] / 200) * 100)}%` }} /></span>
                <span className="num"><span className="muted small">Base</span> {l.side.base[5]}</span>
              </div>
              <div className="speed-real small">
                <span className="num">Lv. {field.level}: {s[lo]}-{s[hi]}</span>
                <span className="muted"> ({field.trickRoom ? 'min to no investment' : 'no investment to max'})</span>
                {s.notes.length > 0 && <span className="speed-notes">{s.notes.join(' · ')}</span>}
                {prio.length > 0 && (
                  <span className="speed-prio">Priority: {prio.map(([, m]) => `${m[0]} +${m[6]}`).join(', ')}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="chips speed-toggles">
        <button className={`chip${field.tailwindMe ? ' on' : ''}`} aria-pressed={field.tailwindMe} onClick={() => setField({ tailwindMe: !field.tailwindMe })}>Tailwind (you)</button>
        <button className={`chip${field.tailwindRival ? ' on' : ''}`} aria-pressed={field.tailwindRival} onClick={() => setField({ tailwindRival: !field.tailwindRival })}>Tailwind (opponent)</button>
        <button className={`chip${field.trickRoom ? ' on' : ''}`} aria-pressed={field.trickRoom} onClick={() => setField({ trickRoom: !field.trickRoom })}>Trick Room</button>
      </div>
      <p className="muted small">Weather and terrain (in Conditions) count for abilities like Swift Swim or Chlorophyll. Choice Scarf is in each Pokémon's items.</p>
    </section>
  );
}

// ---------- Tarjeta de cada lado ----------

function SlotCard({ label, dex, bd, slot, loaded, onPick, onChange }: {
  label: string; dex: Dex; bd: BattleData | null; slot: Slot; loaded: ReturnType<typeof useSlot>; onPick: () => void; onChange: (p: Partial<Slot>) => void;
}) {
  const sp = slot.id ? dex.byId.get(slot.id) : null;
  const d = loaded.data;
  const itemKeys = bd ? Object.keys(bd.items) : [];
  const general = itemKeys.filter((k) => !TYPE_ITEM[k] && !BERRY[k]);
  const itemLabel = (k: string) => bd!.items[k] + (TYPE_ITEM[k] ? ` (${dex.types[TYPE_ITEM[k]].name})` : BERRY[k] ? ` (${dex.types[BERRY[k]].name})` : '');
  return (
    <section className="slot panel">
      <div className="slot-label">{label}</div>
      <button className="slot-pick" onClick={onPick} aria-label={`Choose ${label}`}>
        {sp ? (
          <>
            <img src={pixelSprite(sp.id)} alt="" width={64} height={64} />
            <span className="slot-name">{sp.name}</span>
            <span className="slot-types">{(d?.side.types ?? sp.types).map((t) => <TypeBadge key={t} type={t} dex={dex} small />)}</span>
          </>
        ) : (
          <>
            <span className="slot-empty"><PlusIcon size={28} aria-hidden /></span>
            <span className="slot-name muted">Choose</span>
          </>
        )}
      </button>
      {sp && d && (
        <div className="slot-opts">
          {d.forms.length > 1 && (
            <label className="select-label">Form
              <select value={slot.form ?? ''} onChange={(e) => onChange({ form: e.target.value || null, ability: '' })}>
                {d.forms.map((n, i) => <option key={n} value={i === 0 ? '' : n}>{i === 0 ? 'Base' : formLabel(n, sp.slug)}</option>)}
              </select>
            </label>
          )}
          <label className="select-label">Ability
            <select value={d.side.ability} onChange={(e) => onChange({ ability: e.target.value })}>
              {d.abilities.map((a) => <option key={a} value={a}>{dex.abilities[a]?.[0] ?? a}</option>)}
            </select>
          </label>
          <label className="select-label">Item
            <select value={slot.item} onChange={(e) => onChange({ item: e.target.value })}>
              <option value="">No item</option>
              <optgroup label="Items">{general.map((k) => <option key={k} value={k}>{itemLabel(k)}</option>)}</optgroup>
              <optgroup label="Type boosters ×1.2">{itemKeys.filter((k) => TYPE_ITEM[k]).map((k) => <option key={k} value={k}>{itemLabel(k)}</option>)}</optgroup>
              <optgroup label="Berries that weaken a super-effective hit">{itemKeys.filter((k) => BERRY[k]).map((k) => <option key={k} value={k}>{itemLabel(k)}</option>)}</optgroup>
            </select>
          </label>
        </div>
      )}
      {sp && loaded.loading && <span className="sk sk-line" />}
    </section>
  );
}

// ---------- Resultados ----------

function Results({ dex, bd, atk, def, field, attackerLabel, defenderLabel, onSwap }: {
  dex: Dex; bd: BattleData; atk: Loaded; def: Loaded; field: Field; attackerLabel: string; defenderLabel: string; onSwap: () => void;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const dq = useDeferredValue(q);
  const results = useMemo(() => {
    const out = [...new Set(atk.moves)]
      .map((m) => calcMove(dex, bd, atk.side, def.side, m, field))
      .filter((r): r is MoveResult => !!r);
    // Los que más pegan primero; los que no le afectan o no se pueden calcular, al final
    const score = (r: MoveResult) => (r.immune ? -2 : r.variable ? -1 : r.rows[1].max);
    return out.sort((a, b) => score(b) - score(a) || dex.moves[a.slug][0].localeCompare(dex.moves[b.slug][0], 'en'));
  }, [dex, bd, atk, def, field]);
  const nq = norm(dq);
  const list = nq ? results.filter((r) => norm(dex.moves[r.slug][0]).includes(nq) || r.slug.replace(/-/g, ' ').includes(nq)) : results;

  return (
    <section className="panel">
      <div className="results-head">
        <h2>{attackerLabel} <span className="muted">({atk.sp.name})</span> {defenderLabel} <span className="muted">({def.sp.name})</span></h2>
        <button className="chip swap" onClick={onSwap}><ArrowsLeftRightIcon size={16} aria-hidden /> Swap</button>
      </div>
      <label className="search-box results-search">
        <MagnifyingGlassIcon className="search-icon" size={18} aria-hidden />
        <input type="search" placeholder="Search attacks" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Search attacks" />
        {q && <button className="search-clear" onClick={() => setQ('')} aria-label="Clear"><XIcon size={16} /></button>}
      </label>
      <p className="muted small legend">
        % of HP removed, across the game's 16 damage rolls. Columns: attacker / defender investment
        (Max = 252 EVs, or 32 points in Champions, plus a boosting nature). KO odds include crits, not accuracy.
      </p>
      <div className="dmg-table">
        <div className="dmg-row head">
          <span>Attack</span>
          <span className="dmg-eff">Eff.</span>
          {SCENARIOS.map((s) => <span key={s.short} className="dmg-cell">{s.short}</span>)}
        </div>
        {list.length === 0 && <p className="muted center">No attacks match.</p>}
        {list.map((r) => {
          const m = dex.moves[r.slug];
          const isOpen = open === r.slug;
          return (
            <div key={r.slug} className={`dmg-row${isOpen ? ' open' : ''}${r.immune ? ' immune' : ''}`} onClick={() => setOpen(isOpen ? null : r.slug)}>
              <span className="mv-name">
                <span className="mv-title">{m[0]}{m[6] !== 0 && <span className={`prio${m[6] > 0 ? ' up' : ''}`} title="Priority">{m[6] > 0 ? '+' : ''}{m[6]}</span>}</span>
                <span className="mv-meta"><TypeBadge type={r.type} dex={dex} small /><MoveClass c={r.cat} /></span>
              </span>
              <span className={`dmg-eff eff m${String(r.eff).replace('.', '')}`}>{fmtMult(r.eff)}</span>
              {r.immune || r.variable ? (
                <span className="dmg-cell wide">{r.immune ? `No effect${r.immune === 'type' ? '' : ` (${r.immune})`}` : 'Variable power'}</span>
              ) : r.rows.map((x, i) => (
                <span key={i} className={`dmg-cell num${x.ko >= 0.999 ? ' ko-sure' : x.ko > 0 ? ' ko-maybe' : ''}`}>
                  <span>{Math.floor(x.min)}-{Math.floor(x.max)}</span>
                  {x.ko > 0 && <small>KO {x.ko >= 0.999 ? '100' : Math.round(x.ko * 100) || '<1'}%</small>}
                </span>
              ))}
              {isOpen && (
                <div className="dmg-detail" onClick={(e) => e.stopPropagation()}>
                  {!r.immune && !r.variable && SCENARIOS.map((s, i) => (
                    <div key={s.short} className="dmg-scn">
                      <span>{s.label}</span>
                      <span className="num">{r.rows[i].min.toFixed(1)}% - {r.rows[i].max.toFixed(1)}%</span>
                      <strong>{koText(r.rows[i])}</strong>
                    </div>
                  ))}
                  <p className="muted small">
                    {[`Power ${m[3] ?? '-'}`, `Accuracy ${m[4] ?? '-'}`, r.hits, ...r.notes].filter(Boolean).join(' · ')}
                  </p>
                  {m[7] && <p className="small">{m[7]}</p>}
                  <a className="link-btn" href={`#/m/${r.slug}`}>View move</a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Selector de Pokémon ----------

function Picker({ dex, title, onPick, onClose }: { dex: Dex; title: string; onPick: (id: number) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const { favs } = useFavorites();
  const dq = useDeferredValue(q);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  const list = useMemo(() => {
    const nq = norm(dq).replace(/^0+(?=\d)/, '');
    if (!nq) return favs.map((id) => dex.byId.get(id)).filter((s): s is Species => !!s);
    return dex.species.filter((s) => (/^\d+$/.test(nq) ? String(s.id).startsWith(nq) : s.search.includes(nq))).slice(0, 50);
  }, [dq, dex, favs]);

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label={title}>
      <div className="picker-head">
        <label className="search-box">
          <MagnifyingGlassIcon className="search-icon" size={18} aria-hidden />
          <input autoFocus type="search" placeholder={title} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
        </label>
        <button className="link-btn" onClick={onClose}>Cancel</button>
      </div>
      {!q && <div className="filter-label">{favs.length ? 'Your favorites' : 'Type a name or number'}</div>}
      <div className="picker-list">
        {list.map((s) => (
          <button key={s.id} className="picker-item" onClick={() => onPick(s.id)}>
            <img src={pixelSprite(s.id)} alt="" width={48} height={48} loading="lazy" />
            <span className="picker-name">{s.name} <span className="muted num small">{pad(s.id)}</span></span>
            <span className="card-types">{s.types.map((t) => <TypeBadge key={t} type={t} dex={dex} small />)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
