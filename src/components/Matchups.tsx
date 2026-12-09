import type { Dex } from '../lib/dex';
import { fmtMult, typeColor } from '../lib/types';

const GROUPS: [number, string][] = [
  [4, 'Muy débil'], [2, 'Débil'], [0.5, 'Resiste'], [0.25, 'Resiste mucho'], [0, 'Inmune'],
];

export function Matchups({ chart, dex }: { chart: Record<string, number>; dex: Dex }) {
  return (
    <div className="matchups">
      {GROUPS.map(([m, label]) => {
        const list = Object.keys(chart).filter((t) => chart[t] === m);
        if (!list.length) return null;
        return (
          <div className="mu-row" key={m}>
            <span className={`mu-mult m${String(m).replace('.', '')}`}>{fmtMult(m)}</span>
            <span className="mu-label">{label}</span>
            <div className="mu-types">
              {list.map((t) => (
                <span key={t} className="type-badge small" style={{ background: typeColor(t) }}>{dex.types[t].es}</span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
