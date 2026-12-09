import type { Dex } from '../lib/dex';
import { fmtMult } from '../lib/types';
import { TypeBadge } from './common';

const GROUPS: [number, string][] = [
  [4, 'Very weak'], [2, 'Weak'], [0.5, 'Resists'], [0.25, 'Strongly resists'], [0, 'Immune'],
];

export function Matchups({ chart, dex }: { chart: Record<string, number>; dex: Dex }) {
  return (
    <div className="matchups">
      {GROUPS.map(([m, label]) => {
        const list = Object.keys(chart).filter((t) => chart[t] === m);
        if (!list.length) return null;
        return (
          <div className="mu-row" key={m}>
            <span className={`mu-mult num m${String(m).replace('.', '')}`}>{fmtMult(m)}</span>
            <span className="mu-label">{label}</span>
            <div className="mu-types">
              {list.map((t) => <TypeBadge key={t} type={t} dex={dex} small />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
