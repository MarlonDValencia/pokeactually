import { IconContext, ShapesIcon, SquaresFourIcon, StarIcon } from '@phosphor-icons/react';
import { useLayoutEffect, useRef } from 'react';
import { DetailView } from './components/DetailView';
import { ListView } from './components/ListView';
import { TypesView } from './components/TypesView';
import { SkeletonGrid } from './components/common';
import { useDex } from './lib/dex';
import { useRoute } from './lib/store';

type View = 'list' | 'favs' | 'types' | 'detail';

export default function App() {
  const { dex, error } = useDex();
  const route = useRoute();
  const view: View = route[0] === 'p' && route[1] ? 'detail' : route[0] === 'favoritos' ? 'favs' : route[0] === 'tipos' ? 'types' : 'list';

  // Recordar el scroll de cada pestaña al entrar y salir del detalle.
  const scrolls = useRef<Record<string, number>>({});
  const prevKey = useRef<string>('');
  const key = view === 'detail' ? `p/${route[1]}` : view;
  useLayoutEffect(() => {
    if (prevKey.current) scrolls.current[prevKey.current] = window.scrollY;
    prevKey.current = key;
    window.scrollTo(0, view === 'detail' ? 0 : scrolls.current[key] ?? 0);
  }, [key, view]);

  if (error) {
    return (
      <div className="page">
        <p className="error">{error}</p>
        <button className="chip" onClick={() => location.reload()}>Reintentar</button>
      </div>
    );
  }
  if (!dex) return <SkeletonGrid />;

  const listMode = view === 'list' || view === 'favs';
  const tab = (on: boolean) => ({ className: on ? 'on' : '', 'aria-current': on ? ('page' as const) : undefined });
  return (
    // Un solo peso de ícono para toda la app.
    <IconContext.Provider value={{ weight: 'bold', size: 20 }}>
      <main>
        {/* La lista se mantiene montada para no perder búsqueda ni filtros. */}
        <div hidden={!listMode}>
          <ListView dex={dex} favOnly={view === 'favs'} />
        </div>
        {view === 'detail' && <DetailView dex={dex} slug={route[1]} />}
        {view === 'types' && <TypesView dex={dex} />}
      </main>
      <nav className="tabbar">
        <a href="#/" {...tab(view === 'list')}><SquaresFourIcon size={24} weight={view === 'list' ? 'fill' : 'bold'} aria-hidden />Pokédex</a>
        <a href="#/favoritos" {...tab(view === 'favs')}><StarIcon size={24} weight={view === 'favs' ? 'fill' : 'bold'} aria-hidden />Favoritos</a>
        <a href="#/tipos" {...tab(view === 'types')}><ShapesIcon size={24} weight={view === 'types' ? 'fill' : 'bold'} aria-hidden />Tipos</a>
      </nav>
    </IconContext.Provider>
  );
}
