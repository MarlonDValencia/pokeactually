import { CaretLeftIcon, LightningIcon } from '@phosphor-icons/react';
import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import type { ApiMove } from '../lib/api';
import { useJson } from '../lib/api';
import type { Dex, Species } from '../lib/dex';
import { GENERATIONS, pixelSprite } from '../lib/dex';
import { back } from '../lib/store';
import { onColor, typeColor } from '../lib/types';
import { MoveClass, SkeletonLines, TypeBadge } from './common';

const NONE = '-';

// ---------- Página de un movimiento ----------

const ROMAN = Object.fromEntries(GENERATIONS.map(([g, r]) => [`generation-${r.toLowerCase()}`, g]));

export function MovePage({ dex, slug }: { dex: Dex; slug: string }) {
  const m = dex.moves[slug];
  const move = useJson<ApiMove>(m ? `move/${slug}` : null);

  // Los que lo aprenden: PokeAPI da Pokémon y formas (p. ej. "raichu-alola"); se agrupan por especie.
  const learners = useMemo(() => {
    if (!move.data) return null;
    const slugs = [...dex.bySlug.keys()].sort((a, b) => b.length - a.length);
    const out = new Map<number, Species>();
    for (const { name, url } of move.data.learned_by_pokemon) {
      const id = Number(url.split('/').filter(Boolean).pop());
      const sp = (id < 10000 && dex.byId.get(id)) || dex.bySlug.get(slugs.find((s) => name === s || name.startsWith(`${s}-`)) ?? '');
      if (sp) out.set(sp.id, sp);
    }
    return [...out.values()].sort((a, b) => a.id - b.id);
  }, [move.data, dex]);

  if (!m) {
    return (
      <div className="page">
        <div className="empty">
          <LightningIcon size={40} aria-hidden />
          <p className="empty-title">Couldn't find that move</p>
          <a className="btn" href="#/battle">Go to Battle</a>
        </div>
      </div>
    );
  }

  const [name, type, cls, power, acc, pp, priority, desc] = m;
  const c = typeColor(type);
  const gen = move.data ? GENERATIONS.find(([g]) => g === ROMAN[move.data!.generation.name]) : null;
  const facts: [string, string | number][] = [
    ['Power', power ?? NONE],
    ['Accuracy', acc ?? NONE],
    ['PP', pp ?? NONE],
    ['Priority', priority > 0 ? `+${priority}` : priority],
  ];

  return (
    <div className="detail" style={{ '--c1': c, '--c2': c, '--on1': onColor(c) } as CSSProperties}>
      <div className="hero move-hero">
        <div className="hero-bar">
          <button className="icon-btn" onClick={() => back()} aria-label="Back"><CaretLeftIcon size={22} /></button>
        </div>
        <div className="hero-main">
          <div className="hero-text">
            <h1>{name}</h1>
            <div className="hero-types"><TypeBadge type={type} dex={dex} /><MoveClass c={cls} /></div>
          </div>
        </div>
      </div>

      <div className="tab-body move-body">
        <section className="panel">
          <div className="percentiles">
            {facts.map(([l, v]) => (
              <div key={l} className="pct"><span className="pct-num">{v}</span><span className="pct-label">{l}</span></div>
            ))}
          </div>
          {desc && <p className="move-desc">{desc}</p>}
          {move.data?.effect_chance != null && <p className="muted small">Effect chance: <span className="num">{move.data.effect_chance}%</span></p>}
          {gen && <p className="muted small">Introduced in generation {gen[1]} ({gen[2]}).</p>}
        </section>

        <section className="panel">
          <h2>Learned by {learners && <span className="muted num">({learners.length})</span>}</h2>
          {move.error ? (
            <p className="error">{move.error}</p>
          ) : !learners ? (
            <SkeletonLines lines={4} />
          ) : learners.length === 0 ? (
            <p className="muted">No Pokémon learns it in the current games.</p>
          ) : (
            <div className="mini-grid">
              {learners.map((s) => (
                <a key={s.id} href={`#/p/${s.slug}`} className="mini" title={s.name}>
                  <img src={pixelSprite(s.id)} alt="" loading="lazy" width={56} height={56} />
                  <span>{s.name}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
