import { StarIcon } from '@phosphor-icons/react';
import type { CSSProperties } from 'react';
import type { Dex, Species } from '../lib/dex';
import { artwork, pad } from '../lib/dex';
import { onColor, typeColor, typeIcon, typeOnColor } from '../lib/types';

/** Etiqueta de tipo. El color del texto se elige por contraste (WCAG), no es siempre blanco. */
export function TypeBadge({ type, dex, small }: { type: string; dex: Dex; small?: boolean }) {
  return (
    <span
      className={`type-badge${small ? ' small' : ''}`}
      style={{ background: typeColor(type), color: typeOnColor(type) }}
    >
      {dex.types[type]?.name ?? type}
    </span>
  );
}

/** Chip de tipo seleccionable (filtro de la lista y selector de la pestaña Tipos). */
export function TypeChip({ type, dex, on, onClick }: { type: string; dex: Dex; on: boolean; onClick: () => void }) {
  return (
    <button
      className={`chip type-chip${on ? ' on' : ''}`}
      style={{ '--c': typeColor(type), '--on-c': typeOnColor(type) } as CSSProperties}
      aria-pressed={on}
      onClick={onClick}
    >
      <img className="type-icon" src={typeIcon(type)} alt="" width={18} height={18} />
      {dex.types[type]?.name ?? type}
    </button>
  );
}

export function PokemonCard({ s, dex, fav }: { s: Species; dex: Dex; fav: boolean }) {
  const c = typeColor(s.types[0]);
  return (
    <a className="card" href={`#/p/${s.slug}`} style={{ '--c': c } as CSSProperties}>
      <div className="card-top">
        <span className="card-num-wrap">
          <span className="card-num num">{pad(s.id)}</span>
          {s.stages > 1 && <StageDots stage={s.stage} stages={s.stages} />}
        </span>
        {fav && <StarIcon className="card-fav" weight="fill" size={14} aria-label="Favorite" />}
      </div>
      <img className="card-img" src={artwork(s.id)} alt="" loading="lazy" decoding="async" width={120} height={120} />
      <div className="card-name">{s.name}</div>
      <div className="card-types">
        {s.types.map((t) => <TypeBadge key={t} type={t} dex={dex} small />)}
      </div>
    </a>
  );
}

/** Etapa evolutiva en puntos: ●○○ básico, ●●○ primera evolución, ●●● segunda. */
export function StageDots({ stage, stages }: { stage: number; stages: number }) {
  return (
    <span className="stage-dots" role="img" aria-label={`Stage ${stage} of ${stages}`} title={`Stage ${stage} of ${stages}`}>
      {Array.from({ length: stages }, (_, i) => <span key={i} className={i < stage ? 'on' : ''} />)}
    </span>
  );
}

// ---------- Esqueletos de carga: tienen la forma del contenido que van a reemplazar ----------

export function SkeletonLines({ lines = 3 }: { lines?: number }) {
  return (
    <div className="sk-lines" role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="sk sk-line" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 12 }: { count?: number }) {
  return (
    <div className="list-view" role="status" aria-label="Loading Pokédex">
      <header className="list-header">
        <span className="sk sk-title" />
        <span className="sk sk-search" />
      </header>
      <div className="grid">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card sk-card">
            <span className="sk sk-line short" />
            <span className="sk sk-img" />
            <span className="sk sk-line mid" />
            <span className="sk sk-pill" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonEvo() {
  return (
    <section className="panel sk-evo" role="status" aria-label="Loading evolutions">
      {[0, 1, 2].map((i) => (
        <div key={i} className="sk-evo-node">
          <span className="sk sk-circle" />
          <span className="sk sk-line mid" />
        </div>
      ))}
    </section>
  );
}

export function SkeletonRows({ rows = 8 }: { rows?: number }) {
  return (
    <section className="panel" role="status" aria-label="Loading moves">
      <span className="sk sk-search" />
      <div className="sk-rows">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-row">
            <span className="sk sk-line" />
            <span className="sk sk-pill" />
          </div>
        ))}
      </div>
    </section>
  );
}

// Colores de las tres clases de movimiento. El texto se calcula por contraste igual que en los tipos.
const CLASS: Record<string, [string, string]> = { f: ['Physical', '#eb5628'], e: ['Special', '#375ab2'], s: ['Status', '#8a8a8a'] };
export function MoveClass({ c }: { c: 'f' | 'e' | 's' }) {
  const [label, color] = CLASS[c];
  return <span className="move-class" style={{ background: color, color: onColor(color) }} title={label}>{label}</span>;
}
