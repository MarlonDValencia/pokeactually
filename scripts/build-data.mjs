// Genera public/data/dex.json a partir de la API GraphQL de PokeAPI.
// Se ejecuta en build (npm run data), así la app carga UN solo archivo
// con todo el índice en inglés y funciona offline.
import { writeFile, mkdir } from 'node:fs/promises';

const ENDPOINT = 'https://graphql.pokeapi.co/v1beta2';
const EN = '{language:{name:{_eq:"en"}}}';

async function gql(query) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.errors) throw new Error(JSON.stringify(json.errors));
      return json.data;
    }
    console.warn(`GraphQL ${res.status}, reintento ${attempt}…`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  throw new Error('GraphQL falló');
}

const clean = (s) => (s ?? '').replace(/[\n\f­]+/g, ' ').replace(/\s+/g, ' ').trim();
const STAT_ORDER = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'];

console.log('Descargando especies…');
const { pokemonspecies } = await gql(`{
  pokemonspecies(order_by:{id:asc}) {
    id name generation_id is_legendary is_mythical is_baby evolution_chain_id evolves_from_species_id
    pokemonspeciesnames(where:${EN}) { name genus }
    pokemons(where:{is_default:{_eq:true}}) {
      pokemontypes(order_by:{slot:asc}) { type { name } }
      pokemonstats { base_stat stat { name } }
    }
  }
}`);

// Etapa evolutiva: 1 = básico, 2 = primera evolución, 3 = segunda.
const fromOf = new Map(pokemonspecies.map((s) => [s.id, s.evolves_from_species_id]));
const stageOf = (id) => { let n = 1; for (let f = fromOf.get(id); f; f = fromOf.get(f)) n++; return n; };
const species = pokemonspecies.map((s) => {
  const p = s.pokemons[0];
  const n = s.pokemonspeciesnames[0];
  const stats = STAT_ORDER.map((k) => p.pokemonstats.find((x) => x.stat.name === k)?.base_stat ?? 0);
  const flag = s.is_mythical ? 'M' : s.is_legendary ? 'L' : s.is_baby ? 'B' : '';
  // [id, slug, nombre, categoría, gen, tipos, stats, flag, familia evolutiva, etapa]
  return [s.id, s.name, n?.name ?? s.name, n?.genus ?? '', s.generation_id, p.pokemontypes.map((t) => t.type.name), stats, flag, s.evolution_chain_id ?? 0, stageOf(s.id)];
});

console.log('Descargando tipos…');
const { type, typeefficacy } = await gql(`{
  type(where:{id:{_lt:10000}}, order_by:{id:asc}) { id name typenames(where:${EN}) { name } }
  typeefficacy { damage_type_id target_type_id damage_factor }
}`);
const typeById = Object.fromEntries(type.map((t) => [t.id, t.name]));
const types = {};
for (const t of type) {
  if (t.name === 'unknown' || t.name === 'shadow' || t.name === 'stellar') continue;
  types[t.name] = { name: t.typenames[0]?.name ?? t.name, atk: {} };
}
for (const e of typeefficacy) {
  const a = typeById[e.damage_type_id];
  const d = typeById[e.target_type_id];
  if (types[a] && types[d] && e.damage_factor !== 100) types[a].atk[d] = e.damage_factor / 100;
}

console.log('Descargando movimientos…');
const { move } = await gql(`{
  move(order_by:{id:asc}) {
    name power accuracy pp priority type { name } movedamageclass { name }
    movenames(where:${EN}) { name }
    moveflavortexts(where:${EN}, order_by:{version_group_id:desc}, limit:4) { flavor_text }
  }
}`);
const moves = {};
for (const m of move) {
  // [nombre, tipo, clase, poder, precisión, pp, prioridad, descripción]
  moves[m.name] = [
    m.movenames[0]?.name ?? m.name,
    m.type?.name ?? 'normal',
    m.movedamageclass?.name?.[0] ?? 's', // p / s / s(tatus) -> se resuelve abajo
    m.power || null, // PokeAPI guarda algunos movimientos de estado con potencia/precisión 0 en vez de null
    m.accuracy || null,
    m.pp,
    m.priority,
    // Los juegos nuevos describen los movimientos eliminados como "no se puede usar": se usa la descripción anterior
    clean((m.moveflavortexts.find((f) => !/can.?t be used|cannot be used/i.test(f.flavor_text)) ?? m.moveflavortexts[0])?.flavor_text),
  ];
  const dc = m.movedamageclass?.name;
  moves[m.name][2] = dc === 'physical' ? 'f' : dc === 'special' ? 'e' : 's';
}

console.log('Descargando habilidades…');
const { ability } = await gql(`{
  ability(order_by:{id:asc}) {
    name
    abilitynames(where:${EN}) { name }
    abilityflavortexts(where:${EN}, order_by:{version_group_id:desc}, limit:1) { flavor_text }
  }
}`);
const abilities = {};
for (const a of ability) abilities[a.name] = [a.abilitynames[0]?.name ?? a.name, clean(a.abilityflavortexts[0]?.flavor_text)];

console.log('Descargando objetos de evolución y versiones…');
const { pokemonevolution, versiongroup } = await gql(`{
  pokemonevolution { evolution_item_id held_item_id }
  versiongroup(order_by:{order:asc}) { name generation_id versions { name versionnames(where:${EN}) { name } } }
}`);
const itemIds = [...new Set(pokemonevolution.flatMap((e) => [e.evolution_item_id, e.held_item_id]).filter(Boolean))];
const { item } = await gql(`{ item(where:{id:{_in:[${itemIds.join(',')}]}}) { name itemnames(where:${EN}) { name } } }`);
const items = Object.fromEntries(item.map((i) => [i.name, i.itemnames[0]?.name ?? i.name]));

const versionGroups = versiongroup.map((v) => [
  v.name,
  v.generation_id,
  v.versions.map((x) => x.versionnames[0]?.name).filter(Boolean).join(' / ') || v.name,
]);

const versions = {};
for (const v of versiongroup) for (const x of v.versions) versions[x.name] = x.versionnames[0]?.name ?? x.name;

const out = { generated: new Date().toISOString().slice(0, 10), species, types, moves, abilities, items, versionGroups, versions };
await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
const file = new URL('../public/data/dex.json', import.meta.url);
await writeFile(file, JSON.stringify(out));
console.log(`Listo: ${species.length} especies, ${Object.keys(moves).length} movimientos, ${Object.keys(abilities).length} habilidades.`);
