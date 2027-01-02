// Everything that stands on the land, from the back to the front, and where to
// find it.

import { measured, spot } from './grid.js';
import { dice } from './noise.js';
import { speck } from './numbers.js';

export const LANDMARKS = new Set(['peak', 'pyramid', 'mill', 'ruin']);
export const LARGE = new Set([...LANDMARKS, 'hamlet', 'town']);

// How far a drawing reaches from its spot: to the sides, up and down.
const reach = (f) => {
  if (f.type === 'peak') return [f.w * 0.75, f.h * 1.15, f.w * 0.25];
  if (f.type === 'town') return [28, 30, 14];
  if (LANDMARKS.has(f.type)) return [f.w * 1.1, f.w * 1.6, f.w * 0.3];
  // The larger the file, the farther its shadow falls.
  const [half, up] = shape(f);
  if (f.type === 'tree') return [Math.max(16, half * 2 + 4), Math.max(38, up * 1.2), Math.max(8, half * 0.7 + 2)];
  if (f.type === 'hill') return [Math.max(24, half * 1.7 + 2), Math.max(26, up * 1.2), Math.max(10, half * 0.3 + 4)];
  return [16, 24, 8];
};

// What there is on dunes, for which of them, and how far down from its spot it reaches if
// the dune is large and if it has no size at all. Most are nothing but sand.
const FINDS = [
  [0.005, 0.034, 'oasis', 0.16, 1.5], [0.0525, 0.0668, 'skeleton', 0.14, 1.2], [0.09, 0.17, 'bushes', 0.2, 0.5], [0.178, 0.19, 'slither', 0.2, 0], [0.232, 0.25, 'wanderer', 0.2, 0],
  [0.265, 0.27, 'colossus', 0.2, 1.1], [0.2805, 0.2855, 'lost', 0.2, 0.9], [0.3, 0.37, 'shade', 0.2, 1], [0.37, 0.4, 'caravan', 0.3, 0.8], [0.4, 0.425, 'nomads', 0.26, 1.6],
  [0.425, 0.45, 'hall', 0.24, 1.8], [0.45, 0.48, 'arch', 0.2, 1.2], [0.48, 0.5, 'well', 0.24, 1.1],
];
export function found({ seed, bare }) {
  const luck = bare ? 1 : speck(seed, 60);
  return FINDS.find(([from, to]) => luck >= from && luck < to);
}
// Of two dunes that are close together only the first one has something large on it.
export function thin(features) {
  const rich = [];
  for (const f of features) if (f.type === 'dune' && found(f)?.[4] >= 0.8) {
    f.bare = rich.some((o) => Math.abs(o.x - f.x) < 9 && f.y - o.y < 6.5);
    if (!f.bare) rich.push(f);
  }
}

// How close one has to be to see the hamlets.
export const HAMLETS = 2.4;

// The shape of it: half as wide, how high above its spot and how far below, and
// how much it narrows to the top.
export function shape({ type, w, h, kb = 4, size, seed = 1, bare }) {
  if (type === 'peak') return [w / 2, h, w * 0.08, 1];
  if (type === 'pyramid') return [w / 2, w * 0.72, w * 0.06, 1];
  if (type === 'town') return [size * 3.5 + 1.6, size * 1.75 + 5, size * 1.75 + 1.5, 0.3];
  if (type === 'hamlet') return [6.4, 4.6, 3, 0.3];
  if (type === 'mill' || type === 'ruin') return [w * 0.6, w, 0.4, 0.5];
  // Trees and dunes are not all of the same size.
  const luck = type === 'tree' || type === 'dune' ? dice(seed)() : 0;
  const large = Math.log2(1 + kb);
  const r = { hill: Math.min(9.5, w * 0.42) * (0.7 + 0.12 * large), tree: Math.min(5.6, w * 0.36) * (0.78 + 0.1 * large) * (0.85 + 0.3 * luck), field: Math.min(9, w * 0.44), tuft: Math.min(5, w * 0.3), dune: Math.min(10, w * 0.8) * (0.7 + 0.6 * luck) }[type];
  const [, , , part, more] = (type === 'dune' && found({ seed, bare })) || [0, 0, '', 0.2, 0];
  return { hill: [r, r * 0.8, r * 0.3, 0.6], tree: [r, r * 2.8, 0.5, 0.4], field: [r, r * 0.7, r * 0.7, 0], tuft: [r, r * 0.8, r * 0.2, 0], dune: [r, r * 0.8, r * part + more, 0] }[type];
}
// A question to ask of many spots: whether it covers them.
export function cover(f) {
  const [half, up, down, lean] = shape(f);
  return (x, y) => {
    const high = (f.y - y) / (y < f.y ? up : down);
    return Math.abs(high) < 1 && Math.abs(f.x - x) < half * (1 - lean * Math.max(0, high));
  };
}
export const covers = (f, x, y) => cover(f)(x, y);

// The castle from its walls to its highest tower, in three steps: left, top,
// right and low of each.
const STEPS = [[21.5, -19.5, 9], [10.5, -29.5, -19.5], [6, -44, -29.5]];
export const castle = ({ x, y }) => STEPS.map(([half, top, low]) => [x - half, y + top, x + half, y + low]);

// Made once for each world.
const known = new WeakMap();
function standing(world) {
  if (known.has(world)) return known.get(world);
  const many = [...world.features, ...world.hamlets.map((h) => ({ ...h, type: 'hamlet' })), ...world.towns.map((t) => ({ ...t, type: 'town' }))].sort((a, b) => a.y - b.y);
  const squares = new Map();
  const farthest = [0, 0, 0];
  many.forEach((f, i) => {
    reach(f).forEach((far, n) => (farthest[n] = Math.max(farthest[n], far)));
    const key = Math.floor(f.x / 50) * 100 + Math.floor(f.y / 50);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(i);
  });
  known.set(world, { many, squares, farthest });
  return known.get(world);
}

// What can be seen in a part of the map, also of what stands beside it.
export function within(world, box) {
  const { many, squares, farthest: [side, up, low] } = standing(world);
  const shown = (f) => {
    const [a, b, c] = reach(f);
    return f.x + a > box.left && f.x - a < box.right && f.y + c > box.top && f.y - b < box.low;
  };
  if (box.right - box.left > 700) return many.filter(shown);
  const out = [];
  for (let i = Math.floor((box.left - side) / 50); i <= (box.right + side) / 50; i++) {
    for (let j = Math.floor((box.top - low) / 50); j <= (box.low + up) / 50; j++) for (const n of squares.get(i * 100 + j) ?? []) if (shown(many[n])) out.push(n);
  }
  return out.sort((a, b) => a - b).map((n) => many[n]);
}

// Whether anything but a tree stands at a spot, or in front of it. Around some the spot is
// in the middle and not at the foot.
const ROUND = new Set(['field', 'hamlet', 'town']);
export const taken = (world, x, y, gone) => within(world, { left: x, top: y, right: x, low: y }).some((f) => f.type !== 'tree' && !gone.has(f) && (f.y > y || ROUND.has(f.type)) && covers(f, x, y));

// Nothing small stands where a hamlet does or in the middle of a road, no tree hides a
// bridge, the houses of a hamlet or the gate of a town, and no field lies over another.
const AREA = 10;
export function crowded(world, roads = []) {
  const all = standing(world);
  if (all.roads === roads) return all.crowded;
  // Spots that stay clear: how far to the side, up and down, and how much of what stands
  // beside it counts.
  const areas = new Map();
  const clear = (x, y, ...room) => {
    const key = Math.floor(x / AREA) * 1000 + Math.floor(y / AREA);
    if (!areas.has(key)) areas.set(key, []);
    areas.get(key).push([x, y, ...room]);
  };
  for (const h of world.hamlets) clear(h.x, h.y, 5.5, 4, 7, 1);
  const sights = [...roads.flatMap((r) => r.bridges ?? []).map(([x, y]) => [x, y, 2]), ...world.hamlets.map((h) => [h.x, h.y - 1, 3]), ...world.towns.map((t) => [t.x, t.y + 1.75 * t.size + 0.4, 1.5])];
  const views = new Map();
  for (const [x, y, half] of sights) for (const d of [-half, 0, half]) {
    const key = Math.floor((x + d) / AREA);
    if (!views.has(key)) views.set(key, []);
    views.get(key).push([x + d, y]);
  }
  for (const { parts } of roads) {
    for (const { line, sea, worn } of parts) {
      if (sea) continue;
      const half = 0.75 + 0.55 * Math.min(1, worn);
      const run = measured(line);
      for (let s = 0; s < run.long; s += 1.5) clear(...spot(run, s), half + 0.3, half + 0.3, half, 0.7);
    }
  }
  const stands = (f) => {
    if (f.type === 'tree' && [-1, 0, 1].some((i) => views.get(Math.floor(f.x / AREA) + i)?.some(([x, y]) => f.y > y && covers(f, x, y)))) return true;
    const [wide, , low] = f.type === 'tree' || f.type === 'tuft' ? [0, 0, 0] : shape(f);
    for (let i = Math.floor((f.x - wide - 6) / AREA); i <= (f.x + wide + 6) / AREA; i++) {
      for (let j = Math.floor((f.y - low - 7) / AREA); j <= (f.y + low + 4) / AREA; j++) {
        for (const [x, y, side, up, down, much] of areas.get(i * 1000 + j) ?? []) {
          // The long tail of a dune covers as much as its middle.
          if (Math.abs(x - f.x) < side + wide * (f.type === 'dune' ? 1 : much) && f.y + low * much > y - up && f.y - (f.type === 'field' ? low * much : 0) < y + down) return true;
        }
      }
    }
    return false;
  };
  const gone = new Set(all.many.filter((f) => !LARGE.has(f.type) && stands(f)));
  // Of two fields the larger one stays. Their edges may meet.
  const rows = new Map();
  for (const f of all.many.filter((o) => o.type === 'field' && !gone.has(o)).sort((a, b) => shape(b)[0] - shape(a)[0])) {
    const [half, row] = [shape(f)[0], Math.floor(f.y / AREA)];
    const over = (o) => {
      const both = half + shape(o)[0];
      return Math.max(0, 1.1 * both - Math.abs(o.x - f.x)) * Math.max(0, 0.6 * both - Math.abs(o.y - f.y)) > 0.4 * half * half;
    };
    if ([-1, 0, 1].some((i) => rows.get(row + i)?.some(over))) gone.add(f);
    else rows.set(row, [...(rows.get(row) ?? []), f]);
  }
  Object.assign(all, { roads, crowded: gone });
  return gone;
}
