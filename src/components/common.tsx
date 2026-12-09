import type { CSSProperties } from 'react';
import type { Dex, Species } from '../lib/dex';
import { artwork, pad } from '../lib/dex';
import { typeColor } from '../lib/types';

export function TypeBadge({ type, dex, small }: { type: string; dex: Dex; small?: boolean }) {
  return (
    <span className={`type-badge${small ? ' small' : ''}`} style={{ background: typeColor(type) }}>
      {dex.types[type]?.es ?? type}
    </span>
  );
}

export function PokemonCard({ s, dex, fav }: { s: Species; dex: Dex; fav: boolean }) {
  const c = typeColor(s.types[0]);
  return (
    <a className="card" href={`#/p/${s.slug}`} style={{ '--c': c } as CSSProperties}>
      <div className="card-top">
        <span className="card-num">{pad(s.id)}</span>
        {fav && <span className="card-fav" aria-label="Favorito">★</span>}
      </div>
      <img className="card-img" src={artwork(s.id)} alt="" loading="lazy" decoding="async" width={120} height={120} />
      <div className="card-name">{s.name}</div>
      <div className="card-types">
        {s.types.map((t) => <TypeBadge key={t} type={t} dex={dex} small />)}
      </div>
    </a>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status">
      <div className="pokeball-spin" />
      {label && <span>{label}</span>}
    </div>
  );
}

const CLASS: Record<string, [string, string]> = { f: ['Físico', '#eb5628'], e: ['Especial', '#375ab2'], s: ['Estado', '#8a8a8a'] };
export function MoveClass({ c }: { c: 'f' | 'e' | 's' }) {
  const [label, color] = CLASS[c];
  return <span className="move-class" style={{ background: color }} title={label}>{label}</span>;
}
