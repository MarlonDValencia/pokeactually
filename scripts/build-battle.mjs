// Datos extra para la pestaña Batalla -> public/data/battle.json
// - Flags de movimientos (contacto, puño, mordisco, a dos objetivos, golpes múltiples...) desde los datos
//   públicos de Pokémon Showdown, que PokeAPI no tiene.
// - Nombres en inglés de los objetos que cambian el daño, desde PokeAPI.
// Se ejecuta con `npm run data` después de build-data.mjs.
import { readFile, writeFile } from 'node:fs/promises';

const dex = JSON.parse(await readFile(new URL('../public/data/dex.json', import.meta.url), 'utf8'));
const sd = await (await fetch('https://play.pokemonshowdown.com/data/moves.json')).json();

const ALIAS = { 'vice-grip': 'visegrip' }; // nombres que no coinciden entre PokeAPI y Showdown

// Letras: c contacto, p puño, b mordisco, s sonido, u pulso, l cortante, r retroceso/estrellarse,
// e efecto secundario (Potencia Bruta), t a varios objetivos, k siempre crítico,
// D golpea la Defensa física (Psicocarga), O usa la Defensa propia (Plancha Corporal), F usa el Ataque del rival (Juego Sucio)
const moves = {};
let missing = 0;
for (const slug of Object.keys(dex.moves)) {
  const m = sd[ALIAS[slug] ?? slug.replace(/-/g, '')];
  if (!m) { missing++; continue; }
  const f = m.flags ?? {};
  let flags = '';
  if (f.contact) flags += 'c';
  if (f.punch) flags += 'p';
  if (f.bite) flags += 'b';
  if (f.sound) flags += 's';
  if (f.pulse) flags += 'u';
  if (f.slicing) flags += 'l';
  if (m.recoil || m.hasCrashDamage) flags += 'r';
  if (m.secondary || m.secondaries) flags += 'e';
  if (m.target === 'allAdjacentFoes' || m.target === 'allAdjacent') flags += 't';
  if (m.willCrit) flags += 'k';
  if (m.overrideDefensiveStat === 'def') flags += 'D';
  if (m.overrideOffensiveStat === 'def') flags += 'O';
  if (m.overrideOffensivePokemon === 'target') flags += 'F';
  const hits = m.multihit ?? 0;
  if (flags || hits) moves[slug] = hits ? [flags, hits] : [flags];
}

const ITEMS = [
  'choice-band', 'choice-specs', 'life-orb', 'expert-belt', 'muscle-band', 'wise-glasses', 'assault-vest', 'eviolite', 'focus-sash', 'choice-scarf',
  // potenciadores de tipo
  'charcoal', 'mystic-water', 'magnet', 'miracle-seed', 'never-melt-ice', 'black-belt', 'poison-barb', 'soft-sand', 'sharp-beak',
  'twisted-spoon', 'silver-powder', 'hard-stone', 'spell-tag', 'dragon-fang', 'black-glasses', 'metal-coat', 'silk-scarf', 'fairy-feather',
  // bayas que reducen un golpe súper eficaz
  'occa-berry', 'passho-berry', 'wacan-berry', 'rindo-berry', 'yache-berry', 'chople-berry', 'kebia-berry', 'shuca-berry', 'coba-berry',
  'payapa-berry', 'tanga-berry', 'charti-berry', 'kasib-berry', 'haban-berry', 'colbur-berry', 'babiri-berry', 'roseli-berry', 'chilan-berry',
];
const items = {};
for (const slug of ITEMS) {
  const it = await (await fetch(`https://pokeapi.co/api/v2/item/${slug}`)).json();
  items[slug] = it.names.find((n) => n.language.name === 'en')?.name ?? slug;
}

await writeFile(new URL('../public/data/battle.json', import.meta.url), JSON.stringify({ moves, items }));
console.log(`battle.json: ${Object.keys(moves).length} movimientos con flags (${missing} sin datos de Showdown), ${Object.keys(items).length} objetos`);
