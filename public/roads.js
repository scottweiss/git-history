// Finds the ways through the land: roads that join, bend around what is there, and
// cross rivers on bridges and the sea by ferry.

import { HIGH, WIDE, flood, level, node, soften, spot } from './grid.js';
import { sole, visible } from './heights.js';
import { noise } from './noise.js';
import { clamp, mix } from './numbers.js';
import { shape } from './standing.js';

// Roads and marches keep to a coarser grid.
const WAY = 10;
const ACROSS = WIDE / WAY + 1;
const DOWN = HIGH / WAY + 1;
const step = (x, y) => clamp(Math.round(y / WAY), 0, DOWN - 1) * ACROSS + clamp(Math.round(x / WAY), 0, ACROSS - 1);

export function travel(peaks, { high }, capital) {
  const cost = new Float32Array(ACROSS * DOWN);
  const hill = noise('roads');
  for (let i = 0; i < cost.length; i++) {
    const [x, y] = [(i % ACROSS) * WAY, Math.floor(i / ACROSS) * WAY];
    cost[i] = high[node(x, y)] > 0 ? 1.15 + 0.7 * hill(x / 45, y / 45) : 3.4;
  }
  for (const p of peaks) for (let dx = -p.w / 2; dx <= p.w / 2; dx += WAY) cost[step(p.x + dx, p.y - p.h * 0.25)] += 5;
  // Nor does anybody walk through the walls of the castle, or its moat.
  for (let i = 0; i < cost.length; i++) if (Math.hypot(((i % ACROSS) * WAY - capital.x) / 34, (Math.floor(i / ACROSS) * WAY - capital.y) / 13) < 1) cost[i] += 9;
  return cost;
}

export const journey = (cost, to, from = -1) => flood(ACROSS, DOWN, [step(to.x, to.y)], cost, from);

// The way from a point to the gate of the castle.
export function path({ home, gate }, x, y) {
  const line = [x, y];
  let i = home[step(x, y)];
  for (let n = 0; i >= 0 && n < 4000; n++, i = home[i]) line.push((i % ACROSS) * WAY, Math.floor(i / ACROSS) * WAY);
  line.push(gate.x, gate.y);
  return soften(line, 4);
}

// Roads between provinces. Later ones prefer to join those already there, and
// where many go the same way there is only one road, as worn as all of them make
// it. The `line` of each goes all the way, for those who travel on it. Its `parts`
// are the stretches between two forks that no busier one uses, so the parts of all
// of them together are the roads of the land, each of them once.
export function pave(world, list) {
  const cost = world.travel.slice();
  // One can cross a river, but no road follows its bed.
  const off = (v) => v - Math.round(v / WAY) * WAY;
  for (const { line } of world.rivers) {
    for (let i = 0; i < line.length; i += 2) {
      const at = step(line[i], line[i + 1]);
      if (Math.hypot(off(line[i]), off(line[i + 1])) < 3) cost[at] = Math.max(cost[at], 3);
    }
  }
  // Nor does one go through a town. It ends at its gate, or goes around the walls. And
  // rather than climb a hill or cross a field one goes by.
  for (const it of things(world)) {
    if (it.type === 'tree') continue;
    const [wide, high] = KEEP[it.type](it);
    const dear = it.type === 'town' ? 5 : 1.5;
    for (let r = Math.ceil((it.y - high) / WAY); r * WAY < it.y + high; r++) {
      for (let c = Math.ceil((it.x - wide) / WAY); c * WAY < it.x + wide; c++) {
        if (r >= 0 && c >= 0 && r < DOWN && c < ACROSS && Math.hypot((c * WAY - it.x) / wide, (r * WAY - it.y) / high) < 1) cost[r * ACROSS + c] += dear;
      }
    }
  }
  const ends = new Map(world.provinces.map((p) => [p.path, { size: world.areas[p.id].size, ...goal(world, p) }]));
  // Into a mountain one goes from the front, and does not come through it from behind.
  for (const { x, y, peak } of ends.values()) {
    if (!peak) continue;
    const walls = new Set();
    for (let up = -2; up < peak.h * 0.6; up += WAY / 2) {
      const half = (peak.w / 2) * (1 - Math.max(0, up) / peak.h);
      for (let dx = -half; dx <= half; dx += WAY / 2) walls.add(step(peak.x + dx, peak.y - up));
    }
    walls.delete(step(x, y));
    for (const i of walls) cost[i] += 30;
  }
  // Where the roads pass each point of the grid. Whoever comes by a gate goes up to it.
  const doors = new Map([...new Set(list.flatMap(([from, to]) => [from, to]))].map((path) => ends.get(path)).filter((end) => end?.size).map(({ x, y }) => [step(x, y), [x, y]]));
  const spots = new Map(doors);
  const links = new Map(); // the way from one such point to the next, and whose it is
  const met = new Map(); // how many of them meet at a point
  const roads = [];
  for (const [from, to, worn] of [...list].sort((a, b) => b[2] - a[2])) {
    const [start, end] = [ends.get(from), ends.get(to)];
    if (!start?.size || !end?.size) continue;
    const first = step(start.x, start.y);
    const next = journey(cost, end, first);
    const stops = [];
    for (let i = first; i >= 0; i = next[i]) stops.push(i);
    if (stops.length < 2) continue;
    for (const i of stops) cost[i] = Math.min(cost[i], 0.45);
    bend(world, stops, spots);
    const road = { from, to, worn, stops };
    roads.push(road);
    stops.slice(1).forEach((b, n) => {
      const a = stops[n];
      if (!links.has(link(a, b))) {
        const way = { road, stops: [stops[n - 1] ?? a, a, b, stops[n + 2] ?? b], used: 0 };
        links.set(link(a, b), way);
        draw(world, way, spots, doors);
        for (const i of [a, b]) met.set(i, (met.get(i) ?? 0) + 1);
      }
      links.get(link(a, b)).used += worn * worn;
    });
  }
  retreat(world, { links, met, spots, doors });
  wind(world, [...links].map(([key, { line }]) => ({ a: Math.floor(key / (ACROSS * DOWN)), b: key % (ACROSS * DOWN), line })), doors);
  const peaks = world.features.filter((f) => f.type === 'peak');
  // Two roads that meet at a river share the bridge, and at a mountain the gate.
  const shared = (far) => {
    const known = [];
    return (at, x, y) => !known.some(([to, a, b]) => at === to && Math.hypot(a - x, b - y) < far) && known.push([at, x, y]);
  };
  const [span, gate] = [shared(8), shared(4)];
  // The last steps into a mountain are the same for all that end there.
  const inside = new Map();
  for (const { from, to, worn } of roads) for (const path of [from, to]) if (ends.get(path).into) inside.set(path, (inside.get(path) ?? 0) + worn * worn);
  const all = roads.map((road) => {
    const { stops, ...about } = road;
    const line = [];
    const own = [];
    let last = null;
    for (let n = 1; n < stops.length; n++) {
      const [a, b] = [stops[n - 1], stops[n]];
      const way = links.get(link(a, b));
      const piece = a < b ? way.line : turned(way.line);
      line.push(...(n > 1 ? piece.slice(2) : piece));
      if (way.road !== road) last = null;
      else if (last?.used === way.used && met.get(a) < 3) last.line.push(...piece.slice(2));
      else own.push((last = { used: way.used, line: [...piece] }));
    }
    for (const path of [about.from, about.to]) {
      const { x, y, into } = ends.get(path);
      if (!into) continue;
      line[path === about.to ? 'push' : 'unshift'](...into);
      if (inside.has(path)) own.push({ used: inside.get(path), line: [x, y, ...into] });
      inside.delete(path);
    }
    const parts = own.flatMap(({ used, line }) => ashore(world, line).map((p) => ({ ...p, worn: Math.sqrt(used) })));
    const dry = parts.filter((p) => !p.sea);
    return {
      ...about, line, parts,
      // None of one behind a mountain, as its ends would stick out.
      bridges: dry.flatMap((p) => crossings(p.line, world.rivers)).filter(([x, y]) => visible([x - 1, y, x + 1, y], peaks).parts.length && span('river', x, y)),
      gates: dry.flatMap((p) => gates(p, peaks)).filter((g) => gate(g.peak, g.x, g.y)),
    };
  });
  // From where to where one goes by ship, in units along the way.
  const ferries = all.flatMap((r) => r.parts.filter((p) => p.sea).map(({ line }) => [line.slice(0, 2), line.slice(-2)]));
  return all.map((r) => ({ ...r, ferries: ferries.map((shores) => shores.map((at) => passes(r.line, at))).filter((found) => found.every((at) => at !== null)).map(([a, b]) => [Math.min(a, b), Math.max(a, b)]) }));
}

// How far along a line it passes a spot, or nothing if it does not.
function passes(line, [x, y]) {
  let gone = 0;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = line.slice(i - 2, i + 2);
    const long = Math.hypot(bx - ax, by - ay);
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (long * long || 1));
    if (Math.hypot(mix(ax, bx, t) - x, mix(ay, by, t) - y) < 0.5) return gone + t * long;
    gone += long;
  }
  return null;
}

// Where a road goes straight into the foot of a mountain, or comes out of it, and how
// wide it is there.
function gates({ line, worn }, peaks) {
  const { run, parts } = visible(line, peaks);
  return parts.flatMap(({ from, to, out, into }) => [[out, from], [into, to]]).flatMap(([peak, at]) => {
    if (!peak) return [];
    const [[x], [ax, ay], [bx, by]] = [at, at - 1.5, at + 1.5].map((s) => spot(run, s));
    const steep = Math.abs(by - ay) / (Math.hypot(bx - ax, by - ay) || 1);
    return steep < 0.35 ? [] : [{ peak: peak.path, x, y: sole(peak, x), half: (0.75 + 0.55 * Math.min(1, worn)) / steep, worn }];
  });
}

// Where the roads of a province lead: to the castle, to the gate of its largest town, to
// the hamlet closest to its middle, to whatever else there is to see, or else to its largest
// mountain, and `into` that.
function goal({ gate, areas, towns, hamlets, features }, { id }) {
  if (!id) return gate;
  const { x, y } = areas[id];
  const far = (o) => Math.hypot(o.x - x, o.y - y);
  const own = (list) => list.filter((o) => o.province === id);
  const nearest = (list) => own(list).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
  const town = own(towns).reduce((a, b) => (a && a.size >= b.size ? a : b), null);
  if (town) return { x: town.x, y: town.y + 1.75 * town.size + 2 };
  const hamlet = nearest(hamlets);
  if (hamlet) return { x: hamlet.x, y: hamlet.y + 3.4 };
  const sight = nearest(features.filter((f) => f.type === 'mill' || f.type === 'pyramid' || f.type === 'ruin'));
  const to = sight ?? own(features).reduce((a, b) => (a && a.w >= b.w ? a : b), null);
  if (!to) return { x, y };
  if (to.type !== 'peak') return { x: to.x, y: to.y + 3 };
  const foot = sole(to, to.x);
  return { x: to.x, y: foot + 3, into: [to.x, foot - 1], peak: to };
}

const link = (a, b) => Math.min(a, b) * ACROSS * DOWN + Math.max(a, b);
const apart = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);

const turned = (line) => {
  const out = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
  return out;
};

// Finds the spots where a road passes the points of the grid: in soft bends, but
// on the roads that are there already, and not in the water.
function bend(world, stops, spots) {
  const grid = stops.map((i) => [(i % ACROSS) * WAY, Math.floor(i / ACROSS) * WAY]);
  const kept = stops.map((i) => spots.get(i));
  let line = grid.flatMap((p, n) => kept[n] ?? p);
  for (let t = 0; t < 5; t++) {
    line = soften(line, 1);
    kept.forEach((p, n) => p && ([line[2 * n], line[2 * n + 1]] = p));
  }
  stops.forEach((i, n) => {
    if (kept[n]) return;
    const [[a, b], [x, y]] = [grid[n], [line[2 * n], line[2 * n + 1]]];
    let k = 0;
    while (k < 1 && level(world, a, b) > 0 && level(world, x + (a - x) * k, y + (b - y) * k) < 3) k += 0.25;
    spots.set(i, [x + (a - x) * k, y + (b - y) * k]);
  });
}

// A spot on a road, or one beside it if a river rises there: a road goes around
// the spring, on the side where no water runs off.
const SPRING = 6;

function around({ rivers }, x, y) {
  for (const { line } of rivers) {
    const [dx, dy] = [x - line[0], y - line[1]];
    if (Math.hypot(dx, dy) > SPRING) continue;
    const away = Math.atan2(line[1] - line[7], line[0] - line[6]);
    const a = away + (1.1 / SPRING) * (dy * Math.cos(away) - dx * Math.sin(away));
    return [line[0] + SPRING * Math.cos(a), line[1] + SPRING * Math.sin(a)];
  }
  return [x, y];
}

// The way between the middle two of four spots, wandering a little, but straight up to
// a gate. It only depends on where it is, so that roads meet however they come.
const stray = noise('stray');

function tread(world, [p, q, r, s], [leaves, enters]) {
  const out = [];
  for (let k = 0; k <= 4; k++) {
    const t = k / 4;
    const [x, y] = [0, 1].map((i) => q[i] + 0.5 * t * (r[i] - p[i] + t * (2 * p[i] - 5 * q[i] + 4 * r[i] - s[i] + t * (3 * (q[i] - r[i]) + s[i] - p[i]))));
    const much = clamp(level(world, x, y) / 9, 0, 1) * (leaves ? t : 1) * (enters ? 1 - t : 1);
    out.push(...around(world, x + much * (2.6 * stray(x / 43, y / 43) + 0.9 * stray(x / 14, y / 14 + 50)), y + much * (2.6 * stray(x / 43 + 70, y / 43) + 0.9 * stray(x / 14 + 70, y / 14 + 50))));
  }
  return out;
}

// Draws the way from one point of the grid to the next, from the lower one to the higher.
function draw(world, way, spots, doors) {
  const [, a, b] = way.stops;
  const line = tread(world, way.stops.map((i) => spots.get(i)), [a, b].map((i) => doors.has(i)));
  way.line = a < b ? line : turned(line);
}

// Roads that meet right beside a river would do so on the bridge there. They meet a few
// steps away from the water instead.
const RAMP = 6.5;

function retreat(world, { links, met, spots, doors }) {
  for (const [at, many] of met) {
    if (many < 3 || doors.has(at)) continue;
    const [x, y] = spots.get(at);
    const near = [...links.values()].filter((l) => l.stops.includes(at));
    for (const { stops: [, a, b], line } of near) {
      if (a !== at && b !== at) continue;
      const over = crossings(line, world.rivers).find((to) => apart(to, [x, y]) < RAMP);
      if (!over) continue;
      // Straight away from the river, on the side where one comes from.
      const [u, v] = [-Math.sin(over[3]), Math.cos(over[3])];
      const [c, d] = spots.get(a === at ? b : a);
      const side = Math.sign((x - c) * u + (y - d) * v);
      const to = Array.from({ length: 20 }, (_, i) => [x + side * u * 0.5 * i, y + side * v * 0.5 * i]).find((to) => apart(to, over) >= RAMP);
      if (!to || level(world, ...to) < 3 || crossings([x, y, ...to], world.rivers).length > (apart(over, [x, y]) < 0.3 ? 1 : 0)) continue;
      spots.set(at, to);
      for (const l of near) draw(world, l, spots, doors);
      break;
    }
  }
}

// How far a road stays away from things, to the side and up or down.
const KEEP = {
  // Pines and firs have boughs close to the ground.
  tree: (f) => [Math.max(2.9, (f.breed === 1 ? 1 : f.breed === 4 ? 0.72 : 0) * shape(f)[0] + 1.4), 2.6],
  hill: (f) => [shape(f)[0] + 1.6, 0.3 * shape(f)[0] + 1.6],
  dune: (f) => [shape(f)[0] + 1, 0.2 * shape(f)[0] + 1.6],
  field: (f) => [1 + 1.1 * shape(f)[0], 1 + 0.6 * shape(f)[0]],
  mill: () => [5.5, 2.8],
  pyramid: ({ w }) => [w / 2 + 1.5, 3],
  ruin: ({ w }) => [w / 2 + 1, 3],
  hamlet: () => [7.3, 3.4],
  town: ({ size }) => [3.5 * size + 2.5, 1.75 * size + 2],
};
const things = (world) => [...world.features.filter((f) => KEEP[f.type]), ...world.hamlets.map((h) => ({ ...h, type: 'hamlet' })), ...world.towns.map((t) => ({ ...t, type: 'town' }))];

// Roads bend around trees, hills, fields and houses, softly, as what pushes one point
// aside takes those before and after it along. They stay as they are at bridges and
// shores and where they end.
function wind(world, links, doors) {
  const squares = new Map();
  const square = (x, y) => Math.floor(x / 10) * 1000 + Math.floor(y / 10);
  for (const it of things(world)) {
    const [wide, high] = KEEP[it.type](it);
    const one = { x: it.x, y: it.y, wide, high, home: it.type === 'hamlet' || it.type === 'town' };
    // It is known in all squares from where a road could come too close.
    for (let x = Math.floor((it.x - wide - 6) / 10) * 10; x < it.x + wide + 6; x += 10) {
      for (let y = Math.floor((it.y - high - 6) / 10) * 10; y < it.y + high + 6; y += 10) {
        const at = square(x, y);
        if (squares.has(at)) squares.get(at).push(one);
        else squares.set(at, [one]);
      }
    }
  }
  const shared = new Map();
  const points = [];
  const point = (x, y) => points[points.push({ x, y, dx: 0, dy: 0, next: [] }) - 1];
  const ways = links.map(({ a, b, line }) => {
    const own = [];
    for (let i = 0; i < line.length; i += 2) {
      const end = i ? (i === line.length - 2 ? b : null) : a;
      if (end !== null && !shared.has(end)) shared.set(end, Object.assign(point(line[i], line[i + 1]), { still: doors.has(end) }));
      own.push(end === null ? point(line[i], line[i + 1]) : shared.get(end));
      if (i) {
        own.at(-1).next.push(own.at(-2));
        own.at(-2).next.push(own.at(-1));
      }
    }
    for (const [x, y] of crossings(line, world.rivers)) for (const p of own) p.still ||= Math.hypot(p.x - x, p.y - y) < 6;
    return own;
  });
  for (const p of points) p.still ||= p.next.length < 2 || level(world, p.x, p.y) < 5;
  // What is too close to a stretch, and on which side of it the road goes by. Houses come
  // last, so that no tree pushes a road into a yard.
  const near = ways.flatMap((own) => {
    const met = new Set(own.flatMap(({ x, y }) => squares.get(square(x, y)) ?? []));
    return [...met].flatMap((it) => {
      let best = null;
      for (let i = 1; i < own.length; i++) {
        const [p, q] = [own[i - 1], own[i]];
        const [ux, uy] = [q.x - p.x, q.y - p.y];
        const long = Math.hypot(ux, uy) || 1;
        const t = clamp(((it.x - p.x) * ux + (it.y - p.y) * uy) / long ** 2, 0, 1);
        const far = Math.hypot(p.x + ux * t - it.x, p.y + uy * t - it.y);
        const side = (it.x - p.x) * uy - (it.y - p.y) * ux > 0 ? 1 : -1;
        const [nx, ny] = [(-uy / long) * side, (ux / long) * side];
        const room = Math.hypot(it.wide * nx, it.high * ny);
        // It may yet come closer, as it goes around something else.
        if (far < Math.min(room + 6, best?.far ?? Infinity)) best = { x: it.x, y: it.y, home: it.home, own, far, nx, ny, room, along: Math.hypot(it.wide * ny, it.high * nx) };
      }
      return best ?? [];
    });
  }).sort((a, b) => a.home - b.home);
  for (let round = 0; round < 20; round++) {
    for (const p of points) {
      const n = p.next.length || 1;
      [p.ax, p.ay] = p.still ? [0, 0] : [0.4 * p.dx + (0.6 / n) * p.next.reduce((v, q) => v + q.dx, 0), 0.4 * p.dy + (0.6 / n) * p.next.reduce((v, q) => v + q.dy, 0)];
    }
    for (const p of points) [p.dx, p.dy] = [p.ax, p.ay];
    for (const { x, y, room, along, own, nx, ny } of near) {
      for (const p of own) {
        const [rx, ry] = [p.x + p.dx - x, p.y + p.dy - y];
        const off = rx * nx + ry * ny;
        const past = Math.max(0, Math.abs(rx * ny - ry * nx) - 1.3);
        const push = past < along ? room * Math.sqrt(1 - (past / along) ** 2) - off : 0;
        if (push > 0 && !p.still) [p.dx, p.dy] = [p.dx + nx * push, p.dy + ny * push];
      }
    }
  }
  links.forEach(({ line }, n) => ways[n].forEach((p, i) => ([line[2 * i], line[2 * i + 1]] = [p.x + p.dx, p.y + p.dy])));
}

// Cuts a stretch where it meets the shore. Over the sea it is a ferry, unless it
// is only a few steps to the other side.
const FERRY = 6;

function ashore(world, line) {
  const parts = [{ sea: level(world, line[0], line[1]) <= 0, line: line.slice(0, 2) }];
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = line.slice(i - 2, i + 2);
    const [a, b] = [level(world, ax, ay), level(world, bx, by)];
    if (b <= 0 !== parts.at(-1).sea) {
      const shore = [ax + ((bx - ax) * a) / (a - b), ay + ((by - ay) * a) / (a - b)];
      parts.at(-1).line.push(...shore);
      parts.push({ sea: b <= 0, line: shore });
    }
    parts.at(-1).line.push(bx, by);
  }
  return parts.reduce((out, p) => {
    const last = out.at(-1);
    const [before, long] = [last ? length(last.line) : Infinity, length(p.line)];
    if (!last || (Math.min(before, long) > FERRY && last.sea !== p.sea)) return [...out, p];
    if (long > before) last.sea = p.sea;
    last.line.push(...p.line.slice(2));
    return out;
  }, []);
}

const length = (line) => line.reduce((sum, v, i) => (i < 2 || i % 2 ? sum : sum + Math.hypot(v - line[i - 2], line[i + 1] - line[i - 1])), 0);

// Where a road crosses a river, and which way both of them go there.
function crossings(road, rivers) {
  const out = [];
  for (let i = 2; i < road.length; i += 2) {
    const [ax, ay, bx, by] = [road[i - 2], road[i - 1], road[i], road[i + 1]];
    for (const { line } of rivers) {
      for (let j = 2; j < line.length; j += 2) {
        const [cx, cy, dx, dy] = [line[j - 2], line[j - 1], line[j], line[j + 1]];
        const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
        if (!d) continue;
        const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
        const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
        if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([ax + (bx - ax) * t, ay + (by - ay) * t, Math.atan2(by - ay, bx - ax), Math.atan2(dy - cy, dx - cx)]);
      }
    }
  }
  return out;
}
