import { useMemo, useState } from 'react';
import type { Dex } from '../lib/dex';
import { pixelSprite } from '../lib/dex';
import { defensiveChart, fmtMult, offensiveChart } from '../lib/types';
import { Matchups } from './Matchups';
import { TypeBadge, TypeChip } from './common';

export function TypesView({ dex }: { dex: Dex }) {
  const [sel, setSel] = useState<string[]>(['fire']);
  const toggle = (t: string) => setSel((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur.slice(-1), t]));
  const def = useMemo(() => (sel.length ? defensiveChart(dex, sel) : null), [dex, sel]);
  const matches = useMemo(
    () => dex.species.filter((s) => sel.length > 0 && s.types.length === sel.length && sel.every((t) => s.types.includes(t))),
    [dex, sel],
  );

  return (
    <div className="page types-view">
      <header className="list-header">
        <h1>Types</h1>
        <p className="muted">Pick one or two types to see weaknesses, resistances and offensive coverage.</p>
      </header>
      <div className={`chips type-filter types-picker${sel.length ? ' has-sel' : ''}`}>
        {Object.keys(dex.types).map((t) => (
          <TypeChip key={t} type={t} dex={dex} on={sel.includes(t)} onClick={() => toggle(t)} />
        ))}
      </div>

      {def && (
        <section className="panel">
          <h2>Defending</h2>
          <Matchups chart={def} dex={dex} />
        </section>
      )}

      {sel.map((t) => {
        const off = offensiveChart(dex, t);
        const groups: [number, string][] = [[2, 'Super effective against'], [0.5, 'Not very effective against'], [0, 'No effect on']];
        return (
          <section className="panel" key={t}>
            <h2 className="h2-badge">Attacking with <TypeBadge type={t} dex={dex} /></h2>
            {groups.map(([m, label]) => {
              const list = Object.keys(off).filter((d) => off[d] === m);
              if (!list.length) return null;
              return (
                <div className="mu-row" key={m}>
                  <span className={`mu-mult num m${String(m).replace('.', '')}`}>{fmtMult(m)}</span>
                  <span className="mu-label">{label}</span>
                  <div className="mu-types">
                    {list.map((d) => <TypeBadge key={d} type={d} dex={dex} small />)}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}

      {sel.length > 0 && (
        <section className="panel">
          <h2>Pokémon {sel.map((t) => dex.types[t]?.name).join(' / ')} <span className="muted">({matches.length})</span></h2>
          {matches.length === 0 ? (
            <p className="muted">No Pokémon has this type combination (regional forms not counted).</p>
          ) : (
            <div className="mini-grid">
              {matches.map((s) => (
                <a key={s.id} href={`#/p/${s.slug}`} className="mini" title={s.name}>
                  <img src={pixelSprite(s.id)} alt="" loading="lazy" width={56} height={56} />
                  <span>{s.name}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
