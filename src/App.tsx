import { IconContext, ShapesIcon, SquaresFourIcon, StarIcon, SwordIcon } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DetailView } from './components/DetailView';
import { ListView } from './components/ListView';
import { BattleView } from './components/BattleView';
import { MovePage } from './components/MovePage';
import { TypesView } from './components/TypesView';
import { SkeletonGrid } from './components/common';
import { useDex } from './lib/dex';
import { useRoute } from './lib/store';

type View = 'list' | 'favs' | 'battle' | 'types' | 'detail' | 'move';
type ListTab = 'list' | 'favs';

export default function App() {
  const { dex, error } = useDex();
  const route = useRoute();
  const view: View =
    route[0] === 'p' && route[1] ? 'detail'
    : route[0] === 'm' && route[1] ? 'move'
    : route[0] === 'favorites' ? 'favs'
    : route[0] === 'battle' ? 'battle'
    : route[0] === 'types' ? 'types'
    : 'list';
  const page = view === 'detail' || view === 'move'; // páginas de un Pokémon o un movimiento: siempre empiezan arriba

  // Recordar el scroll de cada pestaña al entrar y salir del detalle. Se guarda mientras se hace scroll, no al
  // cambiar de vista: para entonces la lista ya está oculta, la página es más corta y el navegador ya recortó el scroll.
  const scrolls = useRef<Record<string, number>>({});
  const curKey = useRef<string>('');
  const key = page ? `${route[0]}/${route[1]}` : view;
  useEffect(() => {
    history.scrollRestoration = 'manual'; // el scroll lo maneja la app, no el navegador
    const save = () => { if (curKey.current) scrolls.current[curKey.current] = window.scrollY; };
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);
  useLayoutEffect(() => {
    curKey.current = key;
    window.scrollTo(0, page ? 0 : scrolls.current[key] ?? 0);
  }, [key, page]);

  // "Pokédex" y "Favoritos" en la barra inferior, como en las apps del iPhone: desde otra pantalla vuelven a la lista
  // tal como quedó; si ya estás en esa lista, la dejan como nueva (sin búsqueda, filtros ni orden) y arriba del todo.
  // Batalla no se reinicia: es una partida en curso.
  const [resets, setResets] = useState({ list: 0, favs: 0 });
  const resetList = (which: ListTab) => () => {
    if (view !== which) return;
    setResets((r) => ({ ...r, [which]: r[which] + 1 }));
    scrolls.current[which] = 0;
    window.scrollTo(0, 0);
  };

  if (error) {
    return (
      <div className="page">
        <p className="error">{error}</p>
        <button className="chip" onClick={() => location.reload()}>Retry</button>
      </div>
    );
  }
  if (!dex) return <SkeletonGrid />;

  const tab = (on: boolean) => ({ className: on ? 'on' : '', 'aria-current': on ? ('page' as const) : undefined });
  return (
    // Un solo peso de ícono para toda la app.
    <IconContext.Provider value={{ weight: 'bold', size: 20 }}>
      <main>
        {/* Pokédex y Favoritos son dos listas separadas, cada una con su búsqueda y sus filtros.
            Se mantienen montadas (ocultas) para no perderlos al entrar a un Pokémon y volver. */}
        <div hidden={view !== 'list'}>
          <ListView key={resets.list} dex={dex} favOnly={false} />
        </div>
        <div hidden={view !== 'favs'}>
          <ListView key={resets.favs} dex={dex} favOnly />
        </div>
        <div hidden={view !== 'battle'}>
          <BattleView dex={dex} />
        </div>
        {view === 'detail' && <DetailView dex={dex} slug={route[1]} />}
        {view === 'move' && <MovePage key={route[1]} dex={dex} slug={route[1]} />}
        {view === 'types' && <TypesView dex={dex} />}
      </main>
      <nav className="tabbar">
        <a href="#/" onClick={resetList('list')} {...tab(view === 'list')}><SquaresFourIcon size={24} weight={view === 'list' ? 'fill' : 'bold'} aria-hidden />Pokédex</a>
        <a href="#/favorites" onClick={resetList('favs')} {...tab(view === 'favs')}><StarIcon size={24} weight={view === 'favs' ? 'fill' : 'bold'} aria-hidden />Favorites</a>
        <a href="#/battle" {...tab(view === 'battle')}><SwordIcon size={24} weight={view === 'battle' ? 'fill' : 'bold'} aria-hidden />Battle</a>
        <a href="#/types" {...tab(view === 'types')}><ShapesIcon size={24} weight={view === 'types' ? 'fill' : 'bold'} aria-hidden />Types</a>
      </nav>
    </IconContext.Provider>
  );
}
