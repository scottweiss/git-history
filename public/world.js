// Makes the shape of the land from the survey: coasts, borders, mountain
// ranges, rivers and roads, and the spot of every file. No drawing here.

import { dice, hash, noise } from './noise.js';

export const WIDE = 2000;
export const HIGH = 1250;
export const CELL = 5;
export const COLS = WIDE / CELL + 1;
export const ROWS = HIGH / CELL + 1;

export const realmOf = (path) => path.split('/')[0];
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

export function build(land) {
  const provinces = land.provinces.map((p, id) => ({ ...p, id, realm: realmOf(p.path) }));
  const grid = shape(land.name, provinces);
  const world = {
    name: land.name,
    provinces: provinces.map(({ files, ...p }) => ({ ...p, count: files.length })),
    owner: grid.owner,
    high: grid.high,
    offshore: grid.offshore,
    coast: contour(grid.high, COLS, ROWS, 0).map((l) => crinkle(scaled(l), 1.5, 2)),
    waves: [5, 11, 18.5, 28].map((d) => contour(grid.offshore, COLS, ROWS, d).map((l) => soften(scaled(l), 3))),
    ...borders(grid.owner, provinces),
  };
  const areas = provinces.map((p) => measure(p, grid));
  const peaks = provinces.flatMap((p, i) => raise(p, areas[i], grid));
  world.capital = { x: provinces[0].x, y: provinces[0].y };
  const { rivers, wet } = rain(land.name, provinces, areas, peaks, grid);
  world.rivers = rivers;
  const { spots, features, towns } = people(provinces, areas, peaks, wet, grid, world.capital);
  Object.assign(world, { spots, towns, features: [...features, ...peaks].sort((a, b) => a.y - b.y) });
  world.areas = areas.map(({ x, y, angle, long, wide, size, spine }) => ({ x, y, angle, long, wide, size, spine }));
  world.cliffs = cliffs(world.coast);
  world.hamlets = hamlets(provinces, spots, towns, world.features);
  world.realms = realms(provinces, grid);
  world.seas = seas(grid);
  world.travel = travel(peaks, grid);
  world.home = journey(world.travel, world.capital);
  return world;
}

const node = (x, y) => clamp(Math.round(y / CELL), 0, ROWS - 1) * COLS + clamp(Math.round(x / CELL), 0, COLS - 1);
const place = (i) => [(i % COLS) * CELL, Math.floor(i / COLS) * CELL];
export const scaled = (line) => line.map((v) => v * CELL);

// Where there is land, how far everything is from the shore, and whose it is.
function shape(name, provinces) {
  const wind = noise(`${name} coast`);
  const drift = noise(`${name} drift`);
  const high = new Float32Array(COLS * ROWS);
  const owner = new Int16Array(COLS * ROWS);
  for (let j = 0, i = 0; j < ROWS; j++) {
    for (let k = 0; k < COLS; k++, i++) {
      const [x, y] = [k * CELL, j * CELL];
      const wx = x + 26 * drift(x / 150, y / 150, 2) + 7 * drift(x / 31, y / 31);
      const wy = y + 26 * drift(x / 150 + 40, y / 150 + 9, 2) + 7 * drift(x / 31 + 5, y / 31 + 80);
      let [sum, near, best] = [0, Infinity, 0];
      for (let p = 0; p < provinces.length; p++) {
        const c = provinces[p];
        const d = Math.hypot(c.x - wx, c.y - wy) - c.r;
        if (d < near) [near, best] = [d, p];
        if (d < 90) sum += Math.exp(-d / 12);
      }
      const rim = Math.min(x, y, WIDE - x, HIGH - y);
      high[i] = 12 * Math.log(sum + 1e-9) + 4 + 17 * wind(x / 95, y / 95, 2) + 9 * wind(x / 27 + 60, y / 27, 2) - Math.max(0, 46 - rim) * 3;
      owner[i] = best;
    }
  }
  // Puddles are filled in and specks sink, but real lakes stay.
  for (const { cells, land, rim } of patches(high)) {
    if (!land && !rim && cells.length < 34) for (const i of cells) high[i] = 1.5;
    if (land && cells.length < 9) for (const i of cells) high[i] = -1.5;
  }
  const offshore = distance(high, (h) => h > 0);
  const inland = distance(high, (h) => h <= 0);
  for (let i = 0; i < owner.length; i++) if (high[i] <= 0) owner[i] = -1;
  return { high, owner, offshore, inland };
}

export function patches(high) {
  const seen = new Uint8Array(high.length);
  const out = [];
  for (let s = 0; s < high.length; s++) {
    if (seen[s]) continue;
    const land = high[s] > 0;
    const cells = [s];
    let rim = false;
    seen[s] = 1;
    for (let n = 0; n < cells.length; n++) {
      const i = cells[n];
      const [x, y] = [i % COLS, Math.floor(i / COLS)];
      if (!x || !y || x === COLS - 1 || y === ROWS - 1) rim = true;
      for (const [ok, k] of [[x > 0, i - 1], [x < COLS - 1, i + 1], [y > 0, i - COLS], [y < ROWS - 1, i + COLS]]) {
        if (!ok || seen[k] || high[k] > 0 !== land) continue;
        seen[k] = 1;
        cells.push(k);
      }
    }
    out.push({ cells, land, rim });
  }
  return out;
}

// How far each point is from the nearest one that passes, in map units.
export function distance(values, passes) {
  const far = 1e9;
  const d = Float64Array.from(values, (v) => (passes(v) ? 0 : far));
  const sweep = (n, at, step) => {
    const f = new Float64Array(n);
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) f[i] = d[at + i * step];
    let k = 0;
    [z[0], z[1]] = [-Infinity, Infinity];
    for (let q = 1; q < n; q++) {
      let s;
      do s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k] && --k >= 0);
      k++;
      v[k] = q;
      [z[k], z[k + 1]] = [s, Infinity];
    }
    for (let q = 0, i = 0; q < n; q++) {
      while (z[i + 1] < q) i++;
      d[at + q * step] = (q - v[i]) ** 2 + f[v[i]];
    }
  };
  for (let x = 0; x < COLS; x++) sweep(ROWS, x, COLS);
  for (let y = 0; y < ROWS; y++) sweep(COLS, y * COLS, 1);
  return Float32Array.from(d, (v) => Math.sqrt(v) * CELL);
}

// The lines along which a grid of numbers crosses a level, as flat lists of x
// and y. What is higher lies on their left.
export function contour(f, cols, rows, level) {
  const next = new Map();
  const point = new Map();
  const TURNS = [[], ['LT'], ['TR'], ['LR'], ['RB'], ['LT', 'RB'], ['TB'], ['LB'], ['BL'], ['BT'], ['TR', 'BL'], ['BR'], ['RL'], ['RT'], ['TL'], []];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const n = j * cols + i;
      const [a, b, c, d] = [f[n] - level, f[n + 1] - level, f[n + cols + 1] - level, f[n + cols] - level];
      const turns = TURNS[(a > 0) + 2 * (b > 0) + 4 * (c > 0) + 8 * (d > 0)];
      if (!turns.length) continue;
      const edge = { T: 2 * n, B: 2 * (n + cols), L: 2 * n + 1, R: 2 * (n + 1) + 1 };
      const spot = {
        T: () => [i + a / (a - b), j],
        B: () => [i + d / (d - c), j + 1],
        L: () => [i, j + a / (a - d)],
        R: () => [i + 1, j + b / (b - c)],
      };
      for (const [from, to] of turns) {
        next.set(edge[from], edge[to]);
        for (const e of [from, to]) if (!point.has(edge[e])) point.set(edge[e], spot[e]());
      }
    }
  }
  const ends = new Set(next.values());
  const out = [];
  const follow = (start) => {
    const line = [...point.get(start)];
    let at = start;
    while (next.has(at)) {
      const to = next.get(at);
      next.delete(at);
      line.push(...point.get(to));
      at = to;
    }
    if (line.length > 6) out.push(line);
  };
  for (const start of [...next.keys()]) if (!ends.has(start)) follow(start); // from the rim
  while (next.size) follow(next.keys().next().value);
  return out;
}

const closed = (l) => Math.hypot(l[0] - l[l.length - 2], l[1] - l[l.length - 1]) < 0.01;

export function soften(line, times) {
  const loop = closed(line);
  const n = line.length;
  for (let t = 0; t < times; t++) {
    const old = line;
    line = old.slice();
    for (let i = 0; i < n; i += 2) {
      let [a, b] = [i - 2, i + 2];
      if (a < 0) a = loop ? n - 4 : i;
      if (b >= n) b = loop ? 2 : i;
      if (a === i || b === i) continue;
      line[i] = (old[a] + 2 * old[i] + old[b]) / 4;
      line[i + 1] = (old[a + 1] + 2 * old[i + 1] + old[b + 1]) / 4;
    }
  }
  return line;
}

// A number from 0 to 1 that belongs to a spot, so that a shore looks the same
// for as long as it stays where it is.
function speck(x, y) {
  let h = Math.imul(Math.round(x * 8), 374761393) ^ Math.imul(Math.round(y * 8), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

// Breaks a line into smaller, uneven steps, as a coast has.
export function crinkle(line, much, times) {
  for (let t = 0; t < times; t++) {
    const out = [line[0], line[1]];
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      const k = (speck(ax + bx, ay + by) - 0.5) * 2 * much * Math.min(1, Math.hypot(bx - ax, by - ay) / 4);
      const long = Math.hypot(bx - ax, by - ay) || 1;
      out.push((ax + bx) / 2 - ((by - ay) / long) * k, (ay + by) / 2 + ((bx - ax) / long) * k, bx, by);
    }
    line = out;
    much /= 2;
  }
  return line;
}

// The lines between provinces, and between realms.
function borders(owner, provinces) {
  const sides = new Map();
  const add = (a, b, from, to) => {
    if (a === b || a < 0 || b < 0) return;
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!sides.has(key)) sides.set(key, new Map());
    const links = sides.get(key);
    for (const [p, q] of [[from, to], [to, from]]) {
      if (!links.has(p)) links.set(p, []);
      links.get(p).push(q);
    }
  };
  const wide = COLS + 1;
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const n = j * COLS + i;
      if (i < COLS - 1) add(owner[n], owner[n + 1], j * wide + i + 1, (j + 1) * wide + i + 1);
      if (j < ROWS - 1) add(owner[n], owner[n + COLS], (j + 1) * wide + i, (j + 1) * wide + i + 1);
    }
  }
  const out = { frontiers: [], bounds: [] };
  for (const [key, links] of sides) {
    const [a, b] = key.split(' ').map(Number);
    const same = provinces[a].realm === provinces[b].realm;
    const walk = (at) => {
      const line = [];
      for (;;) {
        line.push(((at % wide) - 0.5) * CELL, (Math.floor(at / wide) - 0.5) * CELL);
        const to = links.get(at)?.pop();
        if (to === undefined) break;
        links.get(to).splice(links.get(to).indexOf(at), 1);
        at = to;
      }
      if (line.length > 8) out[same ? 'bounds' : 'frontiers'].push(soften(line, 6));
    };
    for (const [at, list] of links) if (list.length % 2) walk(at);
    for (const [at, list] of links) if (list.length) walk(at);
  }
  return out;
}

// The size and lie of a region, and a line down the middle of it.
function lie(cells, { inland }, tilt = 0) {
  if (!cells.length) return null;
  let [x, y] = [0, 0];
  for (const i of cells) {
    const [px, py] = place(i);
    x += px / cells.length;
    y += py / cells.length;
  }
  let [xx, yy, xy] = [0, 0, 0];
  for (const i of cells) {
    const [px, py] = place(i);
    xx += (px - x) ** 2;
    yy += (py - y) ** 2;
    xy += (px - x) * (py - y);
  }
  // Regions that are nearly round lie whichever way suits them.
  const round = 1 - Math.hypot(xx - yy, 2 * xy) / (xx + yy + 1e-6);
  let angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  if (round > 0.8) angle = tilt;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const bands = new Map();
  let [from, to, wide] = [Infinity, -Infinity, 0];
  for (const i of cells) {
    const [px, py] = place(i);
    const u = (px - x) * c + (py - y) * s;
    const v = (py - y) * c - (px - x) * s;
    const band = bands.get(Math.round(u / 10)) ?? [0, 0];
    const k = 0.2 + Math.min(40, inland[i]); // the middle counts for more
    band[0] += v * k;
    band[1] += k;
    bands.set(Math.round(u / 10), band);
    [from, to] = [Math.min(from, u), Math.max(to, u)];
    wide += v * v;
  }
  let spine = [];
  for (const b of [...bands.keys()].sort((a, b) => a - b)) spine.push(b * 10, bands.get(b)[0] / bands.get(b)[1]);
  spine = soften(spine, 5);
  const line = [];
  for (let i = 0; i < spine.length; i += 2) line.push(x + spine[i] * c - spine[i + 1] * s, y + spine[i] * s + spine[i + 1] * c);
  return { x, y, angle, from, to, long: to - from, wide: 4 * Math.sqrt(wide / cells.length), size: cells.length * CELL * CELL, spine: line };
}

function measure(p, grid) {
  const cells = [];
  for (let i = 0; i < grid.owner.length; i++) if (grid.owner[i] === p.id) cells.push(i);
  const roll = dice(`${p.path} lie`);
  return { cells, ...(lie(cells, grid, (roll() - 0.5) * 1.1) ?? { x: p.x, y: p.y, angle: 0, from: 0, to: 0, long: 0, wide: 0, size: 0, spine: [p.x, p.y] }) };
}

// A point some way along a line, from 0 to 1.
export function along(line, t) {
  let all = 0;
  for (let i = 2; i < line.length; i += 2) all += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  let left = clamp(t, 0, 1) * all;
  for (let i = 2; i < line.length; i += 2) {
    const step = Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    if (left <= step && step > 0) {
      const k = left / step;
      return [line[i - 2] + (line[i] - line[i - 2]) * k, line[i - 1] + (line[i + 1] - line[i - 1]) * k];
    }
    left -= step;
  }
  return [line[line.length - 2], line[line.length - 1]];
}

// The biggest code files of a province stand as a range down the middle of it.
function raise(p, area, grid) {
  const room = area.size / 1500;
  const big = p.files.filter((f) => f[1] === 'rock' && f[2] > 5).sort((a, b) => b[2] - a[2]);
  const list = big.slice(0, Math.round(clamp(room, 0, 26))).sort((a, b) => a[3] - b[3]);
  const roll = dice(`${p.path} peaks`);
  const widths = list.map((f) => 15 + 6.4 * Math.log2(1 + f[2] / 5));
  const need = widths.reduce((a, b) => a + b, 0) * 0.6;
  const rows = Math.max(1, Math.ceil(need / Math.max(30, area.long * 0.72)));
  return list.map(([path, , kb], i) => {
    const w = widths[i];
    const t = 0.12 + (0.76 * (i + 0.5)) / list.length;
    let [x, y] = along(area.spine, t);
    const row = (i % rows) - (rows - 1) / 2;
    x += (roll() - 0.5) * 7 - Math.sin(area.angle) * row * 21;
    y += (roll() - 0.5) * 9 + Math.max(0.55, Math.cos(area.angle)) * row * 21 + w * 0.2;
    // Pulled back in if that is over the border or in the sea.
    for (let k = 0; k < 8 && (grid.owner[node(x, y)] !== p.id || grid.inland[node(x, y)] < w * 0.4); k++) {
      x += (area.x - x) * 0.2;
      y += (area.y - y) * 0.2;
    }
    return { type: 'peak', x, y, w, h: w * (0.72 + 0.32 * roll()), path, kb, province: p.id, seed: Math.floor(roll() * 1e9) };
  });
}

class Heap {
  items = [];
  push(cost, at) {
    const { items } = this;
    let i = items.length;
    items.push([cost, at]);
    while (i) {
      const up = (i - 1) >> 1;
      if (items[up][0] <= cost) break;
      items[i] = items[up];
      i = up;
    }
    items[i] = [cost, at];
  }
  pop() {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (!items.length) return top;
    let i = 0;
    for (;;) {
      let kid = 2 * i + 1;
      if (kid >= items.length) break;
      if (kid + 1 < items.length && items[kid + 1][0] < items[kid][0]) kid++;
      if (items[kid][0] >= last[0]) break;
      items[i] = items[kid];
      i = kid;
    }
    items[i] = last;
    return top;
  }
}

// The cheapest way from everywhere to the nearest start, as the next step.
function flood(cols, rows, starts, cost) {
  const best = new Float64Array(cols * rows).fill(Infinity);
  const next = new Int32Array(cols * rows).fill(-1);
  const heap = new Heap();
  for (const s of starts) {
    best[s] = 0;
    heap.push(0, s);
  }
  while (heap.items.length) {
    const [far, i] = heap.pop();
    if (far > best[i]) continue;
    const [x, y] = [i % cols, Math.floor(i / cols)];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= cols || y + dy >= rows) continue;
        const k = i + dy * cols + dx;
        const to = far + (dx && dy ? 1.414 : 1) * cost[k];
        if (to >= best[k]) continue;
        best[k] = to;
        next[k] = i;
        heap.push(to, k);
      }
    }
  }
  return next;
}

// Rivers rise in the mountains and look for the sea, along borders where they
// can. As they all follow one search they join on the way down.
function rain(name, provinces, areas, peaks, grid) {
  const { owner, high, inland } = grid;
  const rough = noise(`${name} rivers`);
  const cost = new Float32Array(high.length);
  const starts = [];
  for (let i = 0; i < high.length; i++) {
    const [x, y] = place(i);
    if (high[i] <= 0) starts.push(i);
    const edge = i % COLS < COLS - 1 && i + COLS < owner.length && (owner[i] !== owner[i + 1] || owner[i] !== owner[i + COLS]);
    cost[i] = high[i] <= 0 ? 1e6 : (1.2 + 1.1 * rough(x / 38, y / 38, 2)) * (edge ? 0.5 : 1);
  }
  for (const p of peaks) {
    const reach = Math.ceil((p.w * 0.6) / CELL);
    const at = node(p.x, p.y - p.h * 0.2);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (cost[at + dy * COLS + dx] < 1e5) cost[at + dy * COLS + dx] += 2.4;
  }
  const next = flood(COLS, ROWS, starts, cost);
  const sources = provinces
    .map((p, i) => {
      const own = peaks.filter((k) => k.province === p.id).sort((a, b) => b.w - a.w);
      const from = own[0] ? node(own[0].x + own[0].w * 0.2, own[0].y + 5) : node(areas[i].x, areas[i].y);
      return { from, far: inland[from] * (own.length ? 1.5 : 0.8) };
    })
    .filter((s) => s.far > 52 && high[s.from] > 0)
    .sort((a, b) => b.far - a.far)
    .slice(0, 15);
  const flow = new Float32Array(high.length);
  for (const s of sources) for (let i = s.from; i >= 0; i = next[i]) flow[i]++;
  const wet = new Uint8Array(high.length);
  const met = new Set();
  const rivers = [];
  for (const s of sources) {
    const line = [];
    const size = [];
    let i = s.from;
    for (; i >= 0; i = next[i]) {
      line.push(...place(i));
      size.push(flow[i]);
      for (const k of [i, i - 1, i + 1, i - COLS, i + COLS]) wet[k] = 1;
      if (met.has(i) || high[i] <= 0) break;
      met.add(i);
    }
    if (line.length > 16) rivers.push({ line: soften(line, 6), size });
  }
  return { rivers, wet };
}

const SHOWN = { rock: 0.5, wood: 0.92, field: 0.62, moor: 0.55, waste: 0.32 };
const folderOf = (path) => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const FEATURES = { rock: 'hill', wood: 'tree', field: 'field', moor: 'tuft', waste: 'dune' };

// Gives each file a spot in its province, near the others in its folder, and
// grows on the land what kind of file it is.
function people(provinces, areas, peaks, wet, grid, capital) {
  const spots = {}; // path -> [x, y, province]
  const features = [];
  const towns = [];
  for (const p of peaks) spots[p.path] = [p.x, p.y - p.h * 0.35, p.province];
  provinces.forEach((p, i) => {
    const area = areas[i];
    const own = peaks.filter((k) => k.province === p.id);
    const rest = p.files.filter((f) => !spots[f[0]]).sort((a, b) => a[3] - b[3]);
    const roll = dice(`${p.path} spots`);
    if (!rest.length || !area.cells.length) {
      for (const f of rest) spots[f[0]] = [p.x, p.y, p.id];
      if (!p.files.length && area.size) features.push({ type: 'ruin', x: area.x, y: area.y, w: 22, path: p.path, province: p.id, seed: 1 });
      return;
    }
    const free = Math.max(400, area.size - own.reduce((n, k) => n + k.w * k.w * 0.4, 0));
    const gap = clamp(Math.sqrt(free / rest.length) * 0.93, 7.2, 21);
    const [c, s] = [Math.cos(area.angle), Math.sin(area.angle)];
    const free2 = [];
    const [left, top] = [area.x - area.long, area.y - area.long];
    for (let y = top; y < area.y + area.long; y += gap) {
      for (let x = left; x < area.x + area.long; x += gap) {
        const [px, py] = [x + (roll() - 0.5) * gap * 0.75, y + (roll() - 0.5) * gap * 0.75];
        if (px < 0 || py < 0 || px > WIDE || py > HIGH) continue;
        const n = node(px, py);
        if (grid.owner[n] !== p.id || grid.inland[n] < 7 || wet[n]) continue;
        if (Math.hypot(px - capital.x, (py - capital.y) * 1.3) < 34) continue;
        if (own.some((k) => ((px - k.x) / (k.w * 0.52)) ** 2 + ((py - k.y + k.h * 0.28) / (k.h * 0.46)) ** 2 < 1)) continue;
        const u = Math.floor(((px - area.x) * c + (py - area.y) * s) / (gap * 2.6));
        const v = (py - area.y) * c - (px - area.x) * s;
        free2.push([px, py, u, u % 2 ? -v : v]);
      }
    }
    if (!free2.length) free2.push([area.x, area.y, 0, 0]);
    free2.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
    const many = free2.length;
    rest.forEach((f, k) => {
      const [path, kind, kb, t] = f;
      const from = k ? (rest[k - 1][3] + t) / 2 : 0;
      const to = k < rest.length - 1 ? (rest[k + 1][3] + t) / 2 : 1;
      const mid = free2[Math.min(many - 1, Math.floor(t * many))];
      spots[path] = [mid[0], mid[1], p.id];
      for (let n = Math.ceil(from * many - 0.5); n < Math.min(many, to * many - 0.5); n++) {
        const [x, y] = free2[Math.max(0, n)];
        if (roll() > SHOWN[kind]) continue;
        // Each folder in a forest has its own kind of tree.
        const breed = kind === 'wood' ? hash(folderOf(path)) % 5 : 0;
        features.push({ type: FEATURES[kind], x, y, w: gap, kb, path, breed, province: p.id, seed: Math.floor(roll() * 1e9) });
      }
    });
    towns.push(...settle(p, spots, own));
    // The heaviest generated files are pyramids, and the longest texts have a mill.
    const tall = (kind, least, most) => rest.filter((f) => f[1] === kind && f[2] > least).sort((a, b) => b[2] - a[2]).slice(0, most);
    for (const [type, list] of [['pyramid', tall('waste', 60, Math.min(5, 1 + area.size / 9000))], ['mill', tall('field', 14, Math.min(6, 1 + area.size / 7000))]]) {
      const kept = [];
      for (const [path, , kb] of list) {
        const [x, y] = spots[path];
        if (kept.some(([a, b]) => Math.hypot(a - x, b - y) < 34) || own.some((k) => Math.abs(k.x - x) < k.w * 0.6 && y < k.y + 9 && y > k.y - k.h)) continue;
        kept.push([x, y]);
        features.push({ type, x, y: y + 4, w: type === 'mill' ? 13 : Math.min(30, 10 + 2.4 * Math.log2(kb)), kb, path, province: p.id, seed: hash(path) });
      }
    }
  });
  // Nothing grows in the middle of a town.
  const large = features.filter((f) => f.type === 'pyramid' || f.type === 'mill');
  const clear = features.filter((f) => large.includes(f) || (!large.some((o) => Math.abs(o.x - f.x) < o.w * 0.75 && f.y < o.y + 5 && f.y > o.y - o.w * 0.9) && !towns.some((t) => Math.hypot(t.x - f.x, (t.y - f.y) * 1.25) < 10 + 2.6 * t.size)));
  return { spots, features: clear, towns };
}

// The larger folders in a province are its towns.
function settle(p, spots, own) {
  const met = new Map();
  for (const [path] of p.files) {
    const rest = p.path ? path.slice(p.path.length + 1) : path;
    if (p.path && !path.startsWith(`${p.path}/`)) continue;
    const cut = rest.indexOf('/');
    if (cut < 0) continue;
    const name = rest.slice(0, cut);
    if (!met.has(name)) met.set(name, []);
    met.get(name).push(spots[path]);
  }
  const out = [];
  const least = Math.max(4, p.files.length * 0.045);
  for (const [name, list] of [...met].sort((a, b) => b[1].length - a[1].length)) {
    if (list.length < least || out.length >= 5) break;
    const x = list.reduce((n, s) => n + s[0], 0) / list.length;
    const y = list.reduce((n, s) => n + s[1], 0) / list.length;
    // At the real spot nearest the middle that is clear of peaks and towns.
    const ok = list.filter(
      ([a, b]) => !out.some((t) => Math.hypot(t.x - a, t.y - b) < 40) && !own.some((k) => Math.abs(k.x - a) < k.w * 0.55 && b < k.y + 6 && b > k.y - k.h),
    );
    if (!ok.length) continue;
    const at = ok.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
    out.push({ name, path: p.path ? `${p.path}/${name}` : name, x: at[0], y: at[1], count: list.length, size: Math.min(4, 1 + Math.log10(list.length) * 1.3), province: p.id });
  }
  return out;
}

// Folders deeper down, too small for a town.
function hamlets(provinces, spots, towns, features) {
  const large = features.filter((f) => f.type === 'peak' || f.type === 'pyramid' || f.type === 'mill');
  const done = [];
  const taken = new Set(towns.map((t) => t.path));
  const met = new Map();
  for (const p of provinces) {
    for (const [path] of p.files) {
      const home = folderOf(path);
      if (!home || home === p.path || taken.has(home)) continue;
      if (!met.has(home)) met.set(home, []);
      met.get(home).push(spots[path]);
    }
  }
  return [...met].filter(([, list]) => list.length > 1).map(([path, list]) => {
    // On open ground if one of its files lies there.
    const open = list.find(([x, y]) => !large.some((f) => Math.abs(f.x - x) < f.w * 0.5 + 3 && y < f.y + 4 && y > f.y - (f.h ?? f.w)) &&
      !towns.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.7) < 6 + 4 * t.size) && !done.some(([a, b]) => Math.hypot(a - x, b - y) < 9));
    const [x, y] = open ?? list[list.length >> 1];
    done.push([x, y]);
    return { path, name: path.slice(path.lastIndexOf('/') + 1), x, y, count: list.length };
  });
}

// Short strokes under the shores that face us, as if the land stood above the sea.
export function cliffs(coast) {
  const out = [];
  for (const line of coast) {
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      const long = Math.hypot(bx - ax, by - ay);
      if (Math.floor(ax / 2.5) === Math.floor(bx / 2.5)) continue;
      // Land lies on the left of a coast, so one that runs west to east has sea below.
      const facing = (bx - ax) / long;
      if (facing > 0.25) out.push([bx, by, (3.4 + 3.6 * speck(bx, by)) * facing, facing]);
    }
  }
  return out;
}

function realms(provinces, grid) {
  const out = [];
  for (const name of new Set(provinces.map((p) => p.realm))) {
    if (!name) continue;
    const ids = new Set(provinces.filter((p) => p.realm === name).map((p) => p.id));
    const cells = [];
    for (let i = 0; i < grid.owner.length; i++) if (ids.has(grid.owner[i])) cells.push(i);
    const about = lie(cells, grid);
    if (about) out.push({ name, provinces: [...ids], ...about });
  }
  return out.sort((a, b) => b.size - a.size);
}

// The middles of the widest waters.
function seas({ offshore, high }) {
  const out = [];
  for (let n = 0; n < 10; n++) {
    let best = null;
    for (let i = 0; i < offshore.length; i += 3) {
      if (high[i] > 0) continue;
      const [x, y] = place(i);
      let room = Math.min(offshore[i], (x - 30) * 0.8, (WIDE - 30 - x) * 0.8, y - 30, HIGH - 30 - y);
      for (const o of out) room = Math.min(room, Math.hypot((o.x - x) * 0.7, o.y - y) - o.room * 0.75);
      if (!best || room > best.room) best = { x, y, room };
    }
    if (best.room < 34) break;
    out.push(best);
  }
  return out;
}

// Roads and marches keep to a coarser grid.
const WAY = 10;
const ACROSS = WIDE / WAY + 1;
const DOWN = HIGH / WAY + 1;
const step = (x, y) => clamp(Math.round(y / WAY), 0, DOWN - 1) * ACROSS + clamp(Math.round(x / WAY), 0, ACROSS - 1);

function travel(peaks, { high }) {
  const cost = new Float32Array(ACROSS * DOWN);
  const hill = noise('roads');
  for (let i = 0; i < cost.length; i++) {
    const [x, y] = [(i % ACROSS) * WAY, Math.floor(i / ACROSS) * WAY];
    cost[i] = high[node(x, y)] > 0 ? 1.15 + 0.7 * hill(x / 45, y / 45) : 3.4;
  }
  for (const p of peaks) for (let dx = -p.w / 2; dx <= p.w / 2; dx += WAY) cost[step(p.x + dx, p.y - p.h * 0.25)] += 5;
  return cost;
}
const journey = (cost, to) => flood(ACROSS, DOWN, [step(to.x, to.y)], cost);

// The way from a point to where a search began.
export function path(next, x, y) {
  const line = [x, y];
  let i = next[step(x, y)];
  for (let n = 0; i >= 0 && n < 4000; n++, i = next[i]) line.push((i % ACROSS) * WAY, Math.floor(i / ACROSS) * WAY);
  return soften(line, 4);
}

// Roads between provinces. Later ones prefer to join those already there.
export function pave(world, list) {
  const cost = world.travel.slice();
  const at = new Map(world.provinces.map((p) => [p.path, world.areas[p.id]]));
  const out = [];
  for (const [a, b, worn] of list) {
    const [from, to] = [at.get(a), at.get(b)];
    if (!from?.size || !to?.size) continue;
    const spot = (p) => (p === world.areas[0] ? world.capital : p);
    const line = path(journey(cost, spot(to)), spot(from).x, spot(from).y);
    for (let i = 0; i < line.length; i += 2) cost[step(line[i], line[i + 1])] = Math.min(cost[step(line[i], line[i + 1])], 0.45);
    // Over the sea it is a ferry.
    let part = [];
    let sea = null;
    const parts = [];
    for (let i = 0; i < line.length; i += 2) {
      const wet = world.high[node(line[i], line[i + 1])] <= 0;
      if (wet !== sea && part.length) {
        parts.push({ sea, line: [...part, line[i], line[i + 1]] });
        part = [];
      }
      sea = wet;
      part.push(line[i], line[i + 1]);
    }
    parts.push({ sea, line: part });
    out.push({ from: a, to: b, worn, line, parts: parts.filter((p) => p.line.length > 4), bridges: crossings(line, world.rivers) });
  }
  return out;
}

// Where a road crosses a river, and which way it goes there.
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
        if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([ax + (bx - ax) * t, ay + (by - ay) * t, Math.atan2(by - ay, bx - ax)]);
      }
    }
  }
  return out;
}

// The spot of a file, or of the nearest thing to it if it is not on the trunk.
export function finder(world) {
  const paths = Object.keys(world.spots).sort();
  const near = (a, b) => {
    let [i, cut] = [0, 0];
    for (; i < a.length && i < b.length && a[i] === b[i]; i++) if (a[i] === '/') cut = i + 1;
    return cut * 1000 + i;
  };
  return (path) => {
    if (world.spots[path]) return world.spots[path];
    if (!paths.length) return [world.capital.x, world.capital.y, 0];
    let [low, high] = [0, paths.length];
    while (low < high) {
      const mid = (low + high) >> 1;
      if (paths[mid] < path) low = mid + 1;
      else high = mid;
    }
    const [a, b] = [paths[Math.max(0, low - 1)], paths[Math.min(paths.length - 1, low)]];
    return world.spots[near(a, path) >= near(b, path) ? a : b];
  };
}

export { clamp, node };
