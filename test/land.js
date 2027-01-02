// The land to draw in tests: a map with one of everything there is, and all who draw it.

import { survey } from '../src/survey.js';
import { Canvas } from './canvas.js';
import { everything } from './helpers.js';

const { letter } = await import('../public/names.js');
const { paper: sheet } = await import('../public/paper.js');
const { PALETTES } = await import('../public/pen.js');
const { pave } = await import('../public/roads.js');
const { found } = await import('../public/standing.js');
const { build } = await import('../public/world.js');
export const DRAW = {};
for (const file of ['castle', 'country', 'desert', 'ground', 'heights', 'hills', 'ornaments', 'seas', 'shores', 'swimmers', 'towns', 'ways', 'wilds', 'woods']) Object.assign(DRAW, await import(`../public/${file}.js`));

export const world = build({ name: 'Test', provinces: survey(everything(), null, 'Test').provinces });
export const labels = letter(new Canvas().getContext(), world);
const provinces = world.provinces.filter((p) => p.path).map((p) => p.path);
export const roads = pave(world, provinces.slice(1).map((p, i) => [provinces[0], p, 1 - i * 0.12]));
export const paper = sheet('day');
// Work was done around the castle only, as mixing its color takes long.
export const worked = [[-6, 2, 1], [4, -5, 2], [9, 6, 0.6]].map(([x, y, much], i) => [world.capital.x + x, world.capital.y + y, much, i]);
export const [WIDTH, HEIGHT, FIT] = [360, 240, 0.6];
export const WHOLE = { left: 0, top: 0, right: 2000, low: 1250 };

export const kinds = Object.groupBy([
  { ...world.capital, type: 'capital' }, ...world.features, ...world.hamlets.map((h) => ({ ...h, type: 'hamlet' })), ...world.towns.map((t) => ({ ...t, type: 'town' })),
  ...labels.list.filter((l) => ['compass', 'serpent', 'ship'].includes(l.type)),
], (f) => f.type);

// One dune and one mountain for each thing there is to find on them.
const first = (kind, what) => {
  const met = new Map();
  for (let seed = 1; seed < 6000; seed++) if (what(seed) && !met.has(what(seed))) met.set(what(seed), { ...kinds[kind][0], path: what(seed), seed });
  return [...met.values()];
};
export const finds = { dune: first('dune', (seed) => found({ seed })?.[2]), peak: first('peak', DRAW.find) };
// A sea without any land in it, so that there is room for all that swims.
const sea = { ...world, offshore: new Float32Array(world.offshore.length).fill(200) };
export const swimmers = (pen, pal, eye) => DRAW.swimmers(pen, sea, { list: [] }, pal, eye);
