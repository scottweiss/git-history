// Makes the shape of the land from the survey: coasts, borders, mountain ranges and
// rivers, and the spot of every file. No drawing here.

import { CELL, COLS, HIGH, ROWS, WIDE, along, contour, crinkle, distance, flood, level, measured, node, patches, place, scaled, soften, spot } from './grid.js';
import { sole, visible } from './heights.js';
import { dice, hash, noise } from './noise.js';
import { clamp, speck } from './numbers.js';
import { journey, travel } from './roads.js';
import { shape as figure, thin } from './standing.js';

export const realmOf = (path) => path.split('/')[0];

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
  // Where the drawbridge ends. All ways to the castle and from it lead here.
  world.gate = { x: world.capital.x, y: world.capital.y + 10 };
  const { rivers, wet } = rain(land.name, provinces, areas, peaks, grid);
  world.rivers = springs(rivers, peaks);
  const { spots, features, towns } = people(provinces, areas, peaks, wet, grid, world.capital);
  const all = yielding(world.capital, peaks, { spots, features, towns, wet, rivers: world.rivers }, grid);
  Object.assign(world, { spots, towns, features: dry(all, world.rivers, grid).sort((a, b) => a.y - b.y) });
  world.areas = areas.map(({ x, y, angle, long, wide, size, spine }) => ({ x, y, angle, long, wide, size, spine }));
  world.cliffs = cliffs(world.coast);
  world.hamlets = trades(hamlets(provinces, spots, towns, world.features, wet, grid, world.capital), provinces, grid, wet);
  world.realms = realms(provinces, grid);
  world.seas = seas(grid);
  world.travel = travel(peaks, grid, world.capital);
  world.home = journey(world.travel, world.gate);
  thin(world.features);
  return world;
}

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
        const d = Math.sqrt((c.x - wx) ** 2 + (c.y - wy) ** 2) - c.r;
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
    if (line.length < 17) continue;
    const soft = soften(line, 6);
    rivers.push({ line: soft, size, whole: measured(soft).long });
  }
  return { rivers, wet };
}

// A river rises at the foot of its mountain, or behind it, and then `hidden`. What one
// would see of it before it goes out of sight again right away is left out.
const SCRAP = 12;
function springs(rivers, peaks) {
  return rivers.map((river) => {
    const { run, parts } = visible(river.line, peaks);
    const n = parts.findIndex((p, i) => p.to - p.from > SCRAP || i === parts.length - 1);
    const hidden = !parts[0]?.out && parts[0]?.from !== 0;
    if (n < 0 || (!n && !parts[0].out)) return { ...river, hidden };
    let from = parts[n].from;
    // So far from the foot that there is room for the spring.
    if (parts[n].out) for (let k = 0; k < 16 && spot(run, from)[1] < sole(parts[n].out, spot(run, from)[0]) + 1.7; k++) from += 0.5;
    else from -= Math.min(3, (from - parts[n - 1].to) / 2);
    const [x, y] = spot(run, from);
    // Nor does another one run into what is left out.
    if (rivers.some((o) => o !== river && run.far.some((s, i) => s < from && Math.hypot(run.line[2 * i] - o.line.at(-2), run.line[2 * i + 1] - o.line.at(-1)) < CELL))) return { ...river, hidden };
    const rest = run.far.findIndex((s) => s > from + 1);
    return { ...river, line: [x, y, ...river.line.slice(2 * rest)], size: [river.size[rest - 1], ...river.size.slice(rest)], hidden: !parts[n].out };
  });
}

// The walls of the castle would hide the summit of a mountain close to it, or the
// summit would stand in its name, and a river would run into the foot of another. So
// these mountains step aside once all else has its place, as little as they can, to
// where one sees all of them, and what grew there makes room.
function yielding(capital, peaks, { spots, features, towns, wet, rivers }, grid) {
  const hidden = (x, y, { w, h }) => {
    const [dx, dy] = [Math.abs(x - capital.x), y - capital.y];
    const down = (Math.min(dy, 9) - dy) / h + 1;
    return dy > -38 && ((down > 0 && dx < 28 + w * (dy > 9 ? 0.5 * down : dy > -10 ? 0.5 : 0.25)) || (dy > 9 && dy - h < 34 && dx < 32 + w * 0.2));
  };
  const under = (p, x, y) => ((x - p.x) / (p.w * 0.52)) ** 2 + ((y - p.y + p.h * 0.28) / (p.h * 0.46)) ** 2 < 1;
  const large = [...peaks, ...features.filter((f) => f.type === 'pyramid' || f.type === 'mill')];
  const barred = new Set(rivers.flatMap(({ line }) => visible(line, peaks).parts.map((p) => p.into)));
  // Whether a river runs over the foot of a mountain that stands there, or along it.
  const water = rivers.flatMap(({ line }) => {
    const run = measured(line);
    return Array.from({ length: Math.floor(run.long) }, (_, i) => spot(run, i));
  });
  const flooded = (p) => water.some(([x, y]) => Math.abs(x - p.x) < p.w / 2 + 2 && y > p.y - 8 && y < sole(p, x) + 2);
  // No mountain stands with one foot in the sea.
  const firm = (p, side) => level(grid, p.x + side * (p.w / 2 + 0.5), p.y + 0.5) > 0;
  for (const p of peaks) for (const side of [-1, 1]) for (let i = 0; i < 24 && !firm(p, side) && firm(p, -side); i++) {
    p.x -= side * 0.5;
    spots[p.path][0] = p.x;
  }
  let rest = features;
  for (const p of peaks) {
    if (!hidden(p.x, p.y, p) && !barred.has(p)) continue;
    const free = (x, y) => {
      const n = node(x, y);
      return grid.owner[n] === p.province && grid.inland[n] > p.w * 0.4 && !wet[n] && !hidden(x, y, p)
        && !large.some((o) => o !== p && Math.abs(o.x - x) < (o.w + p.w) * 0.42 && Math.abs(o.y - y) < 17)
        && !towns.some((t) => Math.abs(t.x - x) < p.w * 0.5 + 9 && t.y > y - p.h && t.y < y + 15)
        && !flooded({ ...p, x, y });
    };
    let best;
    for (let far = 1; far < 70 && !best; far++) {
      for (let i = 0; i < 48; i++) {
        const [x, y] = [p.x + far * Math.cos((i * Math.PI) / 24), p.y + far * Math.sin((i * Math.PI) / 24)];
        if (free(x, y)) best ??= [x, y];
      }
    }
    if (!best) continue;
    [p.x, p.y] = best;
    spots[p.path] = [p.x, p.y - p.h * 0.35, p.province];
    rest = rest.filter((f) => !under(p, f.x, f.y));
  }
  return [...rest, ...peaks];
}

// No river runs over a hill, a dune or a field. They keep to its bank, and the feet of
// a hill end there.
function dry(features, rivers, grid) {
  const water = new Map();
  const square = (x, y) => Math.floor(x / 20) * 1000 + Math.floor(y / 20);
  for (const { line } of rivers) {
    const run = measured(line);
    for (let s = 0; s <= run.long; s += 1.5) {
      const at = spot(run, s);
      const key = square(...at);
      if (!water.has(key)) water.set(key, []);
      water.get(key).push(at);
    }
  }
  const around = [-20, 0, 20].flatMap((a) => [-20, 0, 20].map((b) => [a, b]));
  return features.filter((f) => {
    if (f.type !== 'hill' && f.type !== 'dune' && f.type !== 'field') return true;
    const near = () => around.flatMap(([a, b]) => water.get(square(f.x + a, f.y + b)) ?? []);
    if (!near().length) return true;
    const [half, , low] = figure(f);
    const [wide, high, down] = f.type === 'field' ? [half * 1.1 + 1.6, half * 0.6 + 1.6, 0] : [half + 2.5, low * 0.6 + 1.6, low * 0.5];
    const close = () => near().map(([x, y]) => [Math.hypot((f.x - x) / wide, (f.y + down - y) / high), x, y]).reduce((a, b) => (b[0] < a[0] ? b : a), [1]);
    for (let n = 0; n < 6; n++) {
      const [d, x, y] = close();
      if (d >= 0.999) break;
      const k = 1 / Math.max(d, 0.05);
      [f.x, f.y] = d < 0.05 ? [x + wide, f.y] : [x + (f.x - x) * k, y - down + (f.y + down - y) * k];
    }
    const at = node(f.x, f.y);
    f.inland = Math.min(grid.inland[at], ...near().map(([x, y]) => Math.hypot(f.x - x, 2.5 * (f.y - y)) - 1.2));
    return close()[0] > 0.9 && grid.owner[at] === f.province && grid.inland[at] > half * 0.6;
  });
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
        const spot = free2[Math.max(0, n)];
        if (roll() > SHOWN[kind]) continue;
        // Hills and dunes run out into the land, so they keep away from the shore.
        const [x, y] = kind === 'rock' || kind === 'waste' ? inward(grid, spot, gap * (kind === 'rock' ? 0.62 : 1.05)) : spot;
        // Each folder in a forest has its own kind of tree.
        const breed = kind === 'wood' ? hash(folderOf(path)) % 5 : 0;
        features.push({ type: FEATURES[kind], x, y, w: gap, kb, path, breed, province: p.id, inland: grid.inland[node(x, y)], seed: Math.floor(roll() * 1e9) });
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
        const w = type === 'mill' ? 13 : Math.min(30, 10 + 2.4 * Math.log2(kb));
        // On firm ground as close to its file as there is any, with some air around it.
        const firm = (air) => ([a, b]) => grid.owner[node(a, b)] === p.id && Math.hypot(a - capital.x, (b - capital.y) * 1.3) > 34 + w / 2
          && [-1, -0.5, 0, 0.5, 1].every((k) => [0, 5, 7 + air].map((down) => node(a + k * (w / 2 + air), b + down)).every((n) => grid.high[n] > 0 && !wet[n]))
          && !kept.some(([c, d]) => Math.hypot(a - c, b - d) < 34) && !own.some((k) => Math.abs(k.x - a) < k.w * 0.5 + w * 0.3 && b < k.y + 9 && b > k.y - k.h)
          && !towns.some((t) => Math.abs(t.x - a) < 3.5 * t.size + w / 2 + air - 3 && b + 8 + 2 * air > t.y - 1.75 * t.size && b + 4 - w * 0.7 < t.y);
        const near = Array.from({ length: 160 }, (_, i) => [x + Math.cos(i * 2.4) * 2.4 * Math.sqrt(i), y + Math.sin(i * 2.4) * 2.4 * Math.sqrt(i)]);
        const at = near.find(firm(3)) ?? near.find(firm(-2)) ?? [x, y];
        kept.push(at);
        spots[path] = [...at, p.id];
        features.push({ type, x: at[0], y: at[1] + 4, w, kb, path, province: p.id, seed: hash(path) });
      }
    }
  });
  // Nothing grows in the middle of a town.
  const large = features.filter((f) => f.type === 'pyramid' || f.type === 'mill');
  const clear = features.filter((f) => large.includes(f) || (!large.some((o) => Math.abs(o.x - f.x) < o.w * 0.75 && f.y < o.y + 5 && f.y > o.y - o.w * 0.9) && !towns.some((t) => Math.hypot(t.x - f.x, (t.y - f.y) * 1.25) < 10 + 2.6 * t.size)));
  adorn(clear.filter((f) => f.type === 'hill'));
  return { spots, features: clear, towns };
}

// A few hills bear a tree, and fewer still some old stones, which are far from the next ones.
function adorn(hills) {
  const old = [];
  for (const f of hills) {
    const roll = dice(f.seed);
    for (let i = 0; i < 7; i++) roll();
    const luck = roll();
    if (luck < 0.07) Object.assign(f, { bears: 'tree', breed: Math.floor(luck * 70) });
    else if (luck < 0.1 && old.every((o) => Math.hypot(o.x - f.x, o.y - f.y) > 80)) {
      f.bears = 'stones';
      old.push(f);
    }
  }
}

// The nearest spot that lies this far from the sea, or as far as one gets.
function inward({ inland, owner }, [x, y], far) {
  const id = owner[node(x, y)];
  for (let i = 0; i < 12 && inland[node(x, y)] < far; i++) {
    const [a, b] = [inland[node(x + 10, y)] - inland[node(x - 10, y)], inland[node(x, y + 10)] - inland[node(x, y - 10)]];
    const long = Math.hypot(a, b);
    if (!long || owner[node(x + (a / long) * 1.5, y + (b / long) * 1.5)] !== id) break;
    [x, y] = [x + (a / long) * 1.5, y + (b / long) * 1.5];
  }
  return [x, y];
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
    const size = Math.min(4, 1 + Math.log10(list.length) * 1.3);
    // At the real spot nearest the middle that is clear of peaks and towns, and if
    // there is one where no summit stands before its walls.
    const clear = list.filter(([a, b]) => !out.some((t) => Math.hypot(t.x - a, t.y - b) < 40) && !own.some((k) => Math.abs(k.x - a) < k.w * 0.55 && b < k.y + 6 && b > k.y - k.h));
    const open = clear.filter(([a, b]) => !own.some((k) => Math.abs(k.x - a) < 3.5 * size && b < k.y && b > k.y - k.h - 1.75 * size - 2));
    const ok = open.length ? open : clear;
    if (!ok.length) continue;
    const at = ok.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
    out.push({ name, path: p.path ? `${p.path}/${name}` : name, x: at[0], y: at[1], count: list.length, size, province: p.id });
  }
  return out;
}

// Every other folder with a few files is a hamlet, on open ground near them, if
// there is room for one.
function hamlets(provinces, spots, towns, features, wet, grid, capital) {
  const large = features.filter((f) => f.type === 'peak' || f.type === 'pyramid' || f.type === 'mill');
  // How far to the side, up and down what stands at its best must be from it: fields, and
  // the mills with their sails.
  const wide = features.filter((f) => f.type === 'field' || f.type === 'mill').map((f) => {
    const r = figure(f)[0];
    return f.type === 'mill' ? { x: f.x, y: f.y, side: 15, up: 19, low: 5.5 } : { x: f.x, y: f.y, side: 1.1 * r + 5.5, up: 0.6 * r + 3, low: 0.6 * r + 3.5 };
  });
  const taken = new Set(towns.map((t) => t.path));
  const met = new Map();
  for (const p of provinces) {
    for (const [path] of p.files) {
      const home = folderOf(path);
      if (!home || home === p.path || taken.has(home)) continue;
      if (!met.has(home)) met.set(home, [p.id]);
      met.get(home).push(spots[path]);
    }
  }
  const done = [];
  // How far it is to the next hamlet, where 1 is as far as they are wide or high.
  const room = ([x, y]) => {
    let least = 1;
    for (const h of done) least = Math.min(least, Math.max(Math.abs(h.x - x) / 17, Math.abs(h.y - y) / 10));
    return least;
  };
  const open = ([x, y], id) => {
    const n = node(x, y);
    return grid.owner[n] === id && grid.inland[n] >= 7 && !wet[n] && Math.hypot(capital.x - x, (capital.y - y) * 1.3) > 34 &&
      !large.some((f) => Math.abs(f.x - x) < f.w * 0.5 + 3 && y < f.y + 4 && y > f.y - (f.h ?? f.w)) &&
      !towns.some((t) => Math.hypot((t.x - x) / (3.5 * t.size + 8), (t.y - y) / (1.75 * t.size + 8)) < 1);
  };
  const clear = ([x, y]) => grid.inland[node(x, y)] >= 10 && !wet[node(x - 6, y)] && !wet[node(x + 6, y)]
    && !wide.some((f) => Math.abs(f.x - x) < f.side && y > f.y - f.up && y < f.y + f.low);
  for (const [path, [id, ...list]] of met) {
    if (list.length < 2) continue;
    const [mx, my] = list[list.length >> 1];
    const around = Array.from({ length: 100 }, (_, i) => [mx + Math.cos(i * 2.4) * 5 * Math.sqrt(i), my + Math.sin(i * 2.4) * 4 * Math.sqrt(i)]);
    let [best, most] = [null, 0];
    for (const spot of [...list, ...around]) {
      if (most >= 1) break;
      const free = room(spot);
      if (free <= 0.5 || free <= most || !open(spot, id)) continue;
      const good = clear(spot) ? free : free * 0.6;
      if (good > most) [best, most] = [spot, good];
    }
    if (best) done.push({ path, name: path.slice(path.lastIndexOf('/') + 1), x: best[0], y: best[1], count: list.length, province: id });
  }
  return done;
}

// What the people of a hamlet live from suits the files there are in the folder, and is
// not what their neighbors do.
export const TRADES = {
  neighbors: 'good neighbors', gardeners: 'gardeners', farm: 'farmers', horses: 'horse breeders', fisher: 'fishers', smith: 'a smith', miller: 'a miller', shepherd: 'shepherds',
  woodcutter: 'woodcutters', beekeeper: 'beekeepers', chapel: 'monks', inn: 'an innkeeper', market: 'traders', wainwright: 'a wainwright',
};
const SUITS = {
  rock: ['smith', 'inn', 'market', 'neighbors', 'chapel', 'wainwright'],
  wood: ['woodcutter', 'beekeeper', 'wainwright', 'gardeners', 'shepherd', 'neighbors'],
  field: ['farm', 'miller', 'gardeners', 'horses', 'inn'],
  moor: ['shepherd', 'horses', 'farm', 'beekeeper'],
  waste: ['market', 'chapel', 'horses', 'inn'],
};
function trades(hamlets, provinces, grid, wet) {
  const kinds = new Map();
  for (const p of provinces) for (const [path, kind] of p.files) {
    const own = kinds.get(folderOf(path)) ?? {};
    kinds.set(folderOf(path), { ...own, [kind]: (own[kind] ?? 0) + 1 });
  }
  // They choose one after the other, in an order that stays the same, and only look at
  // those around them. So a new file changes what is near it, and not all of the land.
  const apart = (o, h) => ((o.x - h.x) ** 2 + 2.5 * (o.y - h.y) ** 2) / 120 ** 2;
  const done = new Map();
  for (const h of [...hamlets].sort((a, b) => hash(a.path) - hash(b.path))) {
    const own = hash(h.path);
    const most = Object.entries(kinds.get(h.path)).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const water = grid.inland[node(h.x, h.y)] < 24 || [-14, 14].some((d) => wet[node(h.x + d, h.y)] || wet[node(h.x, h.y + d)]);
    const around = [...done.values()].map((o) => ({ ...o, far: apart(o, h) })).filter((o) => o.far < 1).sort((a, b) => a.far - b.far);
    const score = Object.keys(TRADES).map((trade, i) => {
      const fit = trade === 'fisher' ? (water ? -0.7 : 3) : SUITS[most].includes(trade) ? 0 : 0.45;
      return [around.reduce((sum, o) => sum + (o.trade === trade ? 0.25 / o.far - 0.25 : 0), fit + 0.5 * dice(own + i)()), trade];
    });
    const trade = score.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
    // The nearest of its kind is laid out the other way around.
    const like = around.find((o) => o.trade === trade);
    done.set(h.path, { ...h, trade, side: like ? -like.side : own % 2 ? 1 : -1 });
  }
  return hamlets.map((h) => done.get(h.path));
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
      if (facing > 0.25) out.push([bx, by, (3.4 + 3.6 * speck(bx, by, 8)) * facing, facing]);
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
      if (best && room <= best.room) continue;
      for (const o of out) room = Math.min(room, Math.hypot((o.x - x) * 0.7, o.y - y) - o.room * 0.75);
      if (!best || room > best.room) best = { x, y, room };
    }
    if (best.room < 34) break;
    out.push(best);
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
