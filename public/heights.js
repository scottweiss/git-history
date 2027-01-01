// Mountains: the code. A mountain is one large file.

import { encloses, measured, spot } from './grid.js';
import { dice } from './noise.js';
import { clamp, mix } from './numbers.js';
import { back, black, down, flick, lash, shaky, smooth, speck, spread, stroke, swell, trace } from './pen.js';
import { both, boulder, comb, crag, drift, edge, evenly, hatch, length, level, on, outline, part, Rock, shade, shows, side, sorted, spans, stones, turf } from './stone.js';
import { eagles, find, finds, gate, gated, wear } from './wilds.js';

// The tip of a mountain is seldom right above its middle.
const lean = (luck) => (luck - 0.45) * 0.16;

// Where the smoke of a burning mountain comes from: the middle of its rim.
export const vent = ({ x, y, w, h, seed }) => [x + w * lean(dice(seed)()), y - h + w * 0.07];

// That smoke: where on the screen it rises, how large it is, and the box that holds it.
export function smoke(f, view) {
  const [mx, my] = vent(f);
  const s = clamp((f.w * view.k) / 40, 0.6, 28);
  const [x, y] = [mx * view.k + view.x, my * view.k + view.y - 2.8 * s];
  return { x, y, s, box: [x - 24 * s, y - 56 * s, x + 44 * s, y + 24 * s] };
}

// The outline of a mountain, for whatever passes behind it.
export function outskirts(f) {
  const { west, east } = bones(f);
  return [...west, ...east];
}

// How far down its foot comes at a spot between its two ends, as it bulges toward us.
export function sole({ x, y, w }, at) {
  const t = clamp(0.5 - (at - x) / w);
  return y + w * (0.02 * (1 - t) ** 2 + 0.14 * t * (1 - t));
}

// Where a river or a road can be seen between the mountains. Each stretch has where it
// begins and ends, and the mountain at whose foot it does, if it does not pass behind
// one there.
export function visible(line, peaks) {
  const near = peaks.filter((p) => line.some((v, i) => i % 2 === 0 && Math.abs(v - p.x) < p.w / 2 + 5 && Math.abs(line[i + 1] - p.y + p.h / 2) < p.h / 2 + 10));
  const walls = near.map((p) => [p, outskirts(p)]);
  const above = (x, y) => walls.filter(([p, wall]) => {
    const t = (x - p.x) / p.w + 0.5;
    return t > 0 && t < 1 && y < sole(p, x) && (y > p.y + 0.02 * p.w * t || encloses(wall, x, y));
  }).map(([p]) => p);
  const at = (list, [x, y]) => list.find((p) => y > sole(p, x) - 1 && Math.abs(x - p.x) < p.w / 2 - 1.5) ?? null;
  const run = measured(line);
  const parts = [];
  let [open, was, last] = [null, [], null];
  for (let s = 0; s <= run.long; s += 0.5) {
    const here = spot(run, s);
    const on = above(...here);
    if (!on.length && !open) parts.push((open = { from: s, to: run.long, out: at(was, here), into: null }));
    if (on.length && open) {
      [open.to, open.into] = [s, at(on, last)];
      open = null;
    }
    [was, last] = [on, here];
  }
  return { run, parts };
}

// Lava winds down from the mouth in three to five streams. One of them is long,
// on either side, and now and then it splits on its way.
function courses(w, h, tip, top, roll) {
  const many = 3 + Math.floor(2.99 * roll() ** 1.4);
  const side = roll() < 0.5 ? -1 : 1;
  const long = many - (roll() < 0.6 ? 2 : 1);
  const wind = (x, y, out, down, bend, steps) => Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [x + w * (out * t ** 1.3 + Math.sin(bend + t * 9) * 0.013 * Math.min(1, t * 4)), y + h * down * t];
  }).flat();
  const lines = Array.from({ length: many }, (_, i) => {
    const u = (side * (2 * i + 1 + 0.6 * (roll() - 0.5) - many)) / many;
    const down = i === long ? 0.62 + 0.18 * roll() : 0.3 + 0.24 * roll();
    // None of them leaves the slope.
    const out = clamp(0.22 * u + 0.05 * (roll() - 0.5), -0.38 * down - 0.08 * u, 0.38 * down - 0.08 * u);
    return wind(tip + 0.08 * u * w, top, out, down, roll() * 6, 14);
  });
  const from = 2 * (5 + Math.floor(4 * roll()));
  if (roll() < 0.5) lines.push(wind(lines[long][from], lines[long][from + 1], side * (roll() < 0.6 ? -0.11 : 0.08), 0.2 + 0.1 * roll(), 0, 8));
  return lines;
}

// The lines of a mountain. They are the same from near and far.
function bones({ x, y, w, h, seed, fire }) {
  const roll = dice(seed);
  const tip = x + w * lean(roll());
  const top = y - h;
  const [l, r] = [x - w / 2, x + w / 2];
  const mouth = fire ? w * 0.1 : 0;
  const west = shaky(l, y, tip - mouth, top + mouth * 0.7, 7, w * 0.03, roll);
  const east = shaky(tip + mouth, top + mouth * 0.7, r, y + w * 0.02, 8, w * 0.034, roll);
  // The slopes flatten towards the foot.
  for (const side of [west, east]) for (let i = 2; i < side.length - 2; i += 2) side[i + 1] += w * 0.055 * Math.sin((Math.PI * (side[i + 1] - top)) / h);

  // The ridge comes down toward us, and what is right of it lies in shade.
  const foot = x + w * (0.02 + 0.1 * roll());
  const ridge = [tip, top + mouth];
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    ridge.push(tip + (foot - tip) * t + (i % 2 ? 1 : -1) * w * 0.04 * (0.6 + 0.6 * roll()) * (1 - t * 0.3), top + mouth + (h * 0.88 - mouth) * t);
  }
  const cold = speck(seed, 723);
  const snow = fire || w < 34 || (w < 40 && cold < 0.7) ? 0 : 0.12 + (w < 40 ? 0 : 0.22 * cold) + 0.08 * roll();
  const rays = [];
  const many = Math.round((4 + w / 6) * 1.25);
  for (let i = 0; i < many; i++) {
    const t = (i + 0.3 + 0.5 * roll()) / many;
    if (t < snow) continue;
    const [sx, sy] = down(ridge, t);
    const [edge] = down(east, t);
    const reach = Math.max(0, edge - sx) * (0.5 + 0.42 * roll());
    rays.push({ t, x: sx, y: sy, reach, fall: reach * (h / w) * 1.55, bold: i % 3 ? 0.5 : 0.7 });
  }
  // Spurs: one into the light with little shade of its own, one into the dark.
  const spurs = [[-1, 0.3 + 0.15 * roll(), 0.3], [1, 0.42 + 0.15 * roll(), 0.2]].map(([side, from, far]) => {
    const [sx, sy] = down(ridge, from);
    const line = [sx, sy];
    for (let i = 1; i <= 4; i++) line.push(sx + side * w * far * (i / 4) + (i % 2 ? 0.02 : -0.02) * w, sy + (y - sy) * 0.82 * (i / 4) + (roll() - 0.5) * w * 0.03);
    return line;
  });
  const ticks = [];
  for (let i = 0; i < Math.round(w / 14); i++) {
    const t = 0.35 + 0.5 * roll();
    ticks.push([tip + (l - tip) * t * (0.35 + 0.35 * roll()), top + h * t]);
  }
  // The edge of the snow, from one slope to the other.
  const drift = [];
  if (snow) {
    const [[ax, ay], [bx, by]] = [down(west, 1 - snow), down(east, snow)];
    for (let i = 0; i <= 8; i++) drift.push(ax + ((bx - ax) * i) / 8, ay + ((by - ay) * i) / 8 + (i % 2 ? 0.05 : -0.02) * h + roll() * 0.03 * h);
  }
  const stones = [];
  for (let i = 0; i < Math.round(w / 9); i++) stones.push([l + w * roll(), y + w * (0.02 + 0.07 * roll()), 0.6 + 0.9 * roll()]);
  const streams = fire ? courses(w, h, tip, top + mouth * 1.1, dice(seed + 709)) : [];
  return { tip, top, l, r, mouth, west, east, ridge, snow, rays, spurs, ticks, drift, stones, streams };
}

// What mountains are made of, and how many in a hundred there are of each: ribs side by
// side, beds that lie on each other, smooth slabs, or rock that is broken all over.
// `ribs` and `towers` tell how many of those it has, and `falls` which way the ribs run,
// by how much that differs, and how long they are. `tier` is how far the strokes of its
// shade run down before a ledge ends them, as a part of its height, `loose` how uneven
// those ledges are, `dark` how much of the shade is ink, and `bunch` how far strokes come
// down from the skyline into the light.
const ROCK = {
  ribbed: { many: 38, ribs: 1, falls: [1.55, 0.25, 1], towers: 1, tier: 0.34, loose: 0.7, dark: 0.06, bunch: 0.3 },
  bedded: { many: 22, ribs: 0.6, falls: [1.5, 0.3, 0.7], towers: 0.7, tier: 0.15, loose: 0.15, dark: 0, bunch: 0.12 },
  slabby: { many: 20, ribs: 1.3, falls: [1.02, 0.1, 1.5], towers: 0.6, tier: 0.46, loose: 0.9, dark: -0.1, bunch: 0.08 },
  broken: { many: 20, ribs: 1.7, falls: [1.05, 0.9, 0.7], towers: 1.7, tier: 0.2, loose: 1, dark: 0.04, bunch: 0.3 },
};
function made(seed) {
  let left = speck(seed, 720) * 100;
  const kind = Object.keys(ROCK).find((k) => (left -= ROCK[k].many) < 0) ?? 'ribbed';
  return { ...ROCK[kind], kind, rubble: 0.5 + speck(seed, 721), wooded: !find(seed) && speck(seed, 722) < 0.5 };
}

const crossed = (a, b, c, d, p, q, r, s) => {
  const [one, two] = [(c - a) * (q - b) - (d - b) * (p - a), (c - a) * (s - b) - (d - b) * (r - a)];
  const [three, four] = [(r - p) * (b - q) - (s - q) * (a - p), (r - p) * (d - q) - (s - q) * (c - p)];
  return one > 0 !== two > 0 && three > 0 !== four > 0;
};
// Whether a step from one spot to another would run over a line.
const meets = (line, a, b, c, d) => {
  for (let i = 2; i < line.length; i += 2) if (crossed(a, b, c, d, line[i - 2], line[i - 1], line[i], line[i + 1])) return true;
  return false;
};

// Ribs that come down the bright side, from the skyline and from the ridge, with
// smaller ones that part from them, and a few low cliffs in between.
function ribs({ y, w, h, seed, west, ridge, spurs, stuff }) {
  const roll = dice(seed + 101);
  const out = [];
  // No part of a rib is farther than its length from where it starts.
  const close = ({ line, long }, a, b, more) => Math.abs(line[0] - a) < long + more && Math.abs(line[1] - b) < long + more;
  const add = (sx, sy, lean, long, deep, reach = 0.2) => {
    const line = [sx, sy];
    const n = 3 + Math.round(long / 9);
    const side = roll() < 0.5 ? 1 : -1;
    for (let i = 1; i <= n; i++) {
      const k = long * (i / n);
      const off = (i % 2 ? side : -side) * long * 0.035 * (0.4 + roll());
      const [a, b] = [sx + Math.cos(lean) * k - Math.sin(lean) * off, sy + Math.sin(lean) * k + Math.cos(lean) * off];
      // It ends where it would leave the face or run into another.
      if (b > y || a < level(west, b) + w * 0.015 || a > level(ridge, b) - w * 0.03) break;
      if (i > 1 && out.some((rib) => close(rib, a, b, (2 * long) / n) && meets(rib.line, line[line.length - 2], line[line.length - 1], a, b))) break;
      line.push(a, b);
    }
    if (line.length < 6) return;
    long = length(line);
    out.push({ line, long, deep, reach: long * reach });
    if (deep > 1) return;
    const m = 2 + Math.floor(roll() * 2);
    for (let i = 0; i < m; i++) {
      const t = 0.15 + (0.75 * (i + roll())) / m;
      const [a, b] = down(line, t);
      add(a, b, lean + (roll() < 0.6 ? -0.3 : 0.22) * (0.6 + 0.6 * roll()), long * (0.28 + 0.2 * roll()) * (1.1 - 0.4 * t), deep + 1);
    }
  };
  out.push({ line: spurs[0], long: length(spurs[0]), deep: 0, reach: length(spurs[0]) * 0.2 });
  const [lean, loose, size] = stuff.falls;
  const many = Math.round((3 + w / 18) * stuff.ribs);
  for (let i = 0; i < many; i++) {
    const t = 0.12 + (0.74 * (i + 0.2 + 0.6 * roll())) / many;
    const [sx, sy] = down(west, 1 - t);
    add(sx + w * 0.004, sy, lean + loose * roll(), Math.min((y - sy) * 0.8, h * (0.16 + 0.2 * roll()) * size), 1);
  }
  for (const t of [0.14 + 0.1 * roll(), 0.6 + 0.15 * roll()]) {
    const [sx, sy] = down(ridge, t);
    add(sx - w * 0.01, sy, 1.95 + 0.2 * roll(), Math.min((y - sy) * 0.85, h * (0.2 + 0.14 * roll())), 1);
  }
  for (let i = 0; i < 5; i++) {
    const sy = y - h * (0.12 + 0.5 * roll());
    const [a, b] = [level(west, sy), level(ridge, sy)];
    add(mix(a, b, 0.12 + 0.6 * roll()), sy, 0.12 - 0.3 * roll(), (b - a) * (0.12 + 0.18 * roll()), 2, 0.3);
  }
  return out;
}

// Snow keeps to the gullies, so its edge runs down in tongues and rock stands
// up between them. From afar it is a jagged line.
function snowline({ h, seed, drift, ridge, fall: lean, near }) {
  const spots = [];
  for (let i = 0; i < drift.length / 2; i++) {
    const [a, b] = [drift[2 * i], drift[2 * i + 1]];
    const luck = speck(i, seed + 31);
    const fall = a < level(ridge, b) ? Math.PI - lean * 1.1 : lean * 1.08;
    const r = near * h * (i % 2 ? 0.02 + 0.17 * luck * luck : -0.035 * luck);
    spots.push([a + Math.cos(fall) * r, b + Math.sin(fall) * r]);
  }
  const line = [...spots[0]];
  for (let i = 1; i < spots.length; i++) {
    // A tongue is narrow for most of its length.
    const [up, low] = i % 2 ? [spots[i - 1], spots[i]] : [spots[i], spots[i - 1]];
    const dx = low[0] - up[0];
    const mid = [mix(up[0], low[0], 0.42) + dx * 0.2 * near, mix(up[1], low[1], 0.42) - Math.abs(dx) * 0.12 * near];
    line.push(...mid, ...spots[i]);
  }
  return line;
}

// The snow on the bright side and in the dark, and the edge it ends in.
function snowcap(m, eye) {
  const { snow, seed, bed, crest: { west, east, ridge } } = m;
  const hem = crag(snowline(m), seed + 5, eye, { much: 0.5, lean: bed, steep: 1.3, least: 5 });
  const { line } = hem;
  // Where it goes over the ridge.
  let i = 0;
  while (i < line.length - 4 && line[i] < level(ridge.line, line[i + 1])) i += 2;
  let t = 1;
  for (let j = 0; j < ridge.at.length; j++) if (ridge.line[2 * j + 1] >= line[i + 1]) { t = ridge.at[j]; break; }
  const crest = part(ridge, 0, t);
  let low = 0;
  for (let j = 1; j < line.length; j += 2) low = Math.max(low, line[j]);
  return {
    hem, low,
    light: [...line.slice(0, i), ...back(crest), ...back(part(west, 1 - snow, 1))],
    dark: [...crest, ...line.slice(i), ...back(part(east, 0, snow))],
  };
}

// Rubble that came down a gully in a fan, the largest stones farthest.
function scree(list, ax, ay, long, lean, seed, eye) {
  const grown = eye.see(0.25, 0.6, 0.9);
  if (!grown || !eye.near(ax, ay + long / 2, long)) return;
  const n = Math.round(long * long * 1.7);
  for (let i = 0; i < n; i++) {
    const t = Math.sqrt(0.02 + 0.98 * spread(i));
    const luck = speck(i, seed + 2);
    const r = 0.05 + 0.05 * t + 0.5 * t * luck ** 14 + (i < long * 5 ? 0.13 * t : 0);
    const seen = eye.see(r, 0.8, 1.6) * grown;
    if (!seen) continue;
    // They lie in streaks, as they ran.
    const streak = Math.floor(speck(i, seed) * 9);
    const across = ((streak + 0.5 + (speck(i, seed + 1) - 0.5) * (0.3 + 0.9 * t) + 0.5 * Math.sin(t * 5 + streak)) / 9 - 0.5) * (0.1 + 0.85 * t);
    const [a, b] = [ax + (Math.cos(lean) * t - Math.sin(lean) * across) * long, ay + (Math.sin(lean) * t + Math.cos(lean) * across * 0.35) * long];
    if (eye.near(a, b, r * 3)) list.push([a, b, r * seen, seed + i]);
  }
}

// What stands on a crest: a fang, a block, a step and a pair of teeth. Given
// from its low end to its high end, across and up.
const TOWERS = [
  [0.06, 0.5, 0.16, 0.62, 0.2, 1.1, 0.42, 1.24, 0.5, 1.02, 0.72, 0.86],
  [0.05, 0.52, 0.1, 0.62, 0.13, 1, 0.44, 1.1, 0.52, 0.9, 0.76, 0.86],
  [0.05, 0.3, 0.1, 0.74, 0.34, 0.8, 0.52, 0.78, 0.68, 0.86, 0.86, 0.9],
  [0.05, 0.58, 0.12, 1.02, 0.25, 0.8, 0.34, 0.88, 0.44, 1.2, 0.68, 0.84],
];

// Sets towers of rock into a crest, most with a notch on their upper side. Some
// crowd together, and there are long even stretches between. `long` is how far
// the crest goes, and `dark` is one that comes down to the right.
function towers({ line, at }, { seed, count, tall, long, dark }, eye) {
  const out = { line: [], at: [], notches: [] };
  let i = 0;
  let last = 0;
  const go = (t) => {
    for (; i < at.length && at[i] <= t; i++) {
      out.line.push(line[2 * i], line[2 * i + 1]);
      out.at.push(at[i]);
    }
  };
  for (let n = 0; n < count; n++) {
    const luck = speck(n, seed);
    const size = tall * (0.35 + 0.9 * luck * luck);
    const wide = (size * (0.9 + 0.55 * speck(n, seed + 2))) / long;
    const from = Math.max(last, (dark ? 0.08 : 0.03) + (0.82 * (n + speck(n, seed + 1))) / count);
    const to = from + wide;
    last = to;
    const seen = eye.see(size, 4.5, 16);
    if (!seen || luck < 0.25) continue;
    go(from);
    while (i < at.length && at[i] < to) i++;
    const ends = [on({ line, at }, from), on({ line, at }, to)];
    const [low, high] = dark ? [ends[1], ends[0]] : ends;
    const [across, up] = [high[0] - low[0], low[1] - high[1]];
    // Up a steep side, over a broken top, and down into the notch.
    const shape = TOWERS[Math.floor(speck(n, seed + 4) * 4)];
    const tower = [0.2, 0.32, 0.5, 0.64, 0.74, 0.86].map((t, k) => {
      const own = speck(n * 8 + k, seed + 3) - 0.5;
      return [low[0] + across * mix(t, shape[2 * k] + 0.08 * own, seen), low[1] - up * mix(t, shape[2 * k + 1] + 0.14 * own, seen), dark ? mix(to, from, t) : mix(from, to, t)];
    });
    const notch = tower[tower.length - 1];
    out.notches.push([notch[0], notch[1], size * seen]);
    if (dark) tower.reverse();
    for (const [a, b, t] of [[...ends[0], from], ...tower, [...ends[1], to]]) {
      out.line.push(a, b);
      out.at.push(t);
    }
  }
  go(1);
  return out;
}

// The highest rock of all is a small block, worn and broken like the rest. It
// needs something broader than a needle to stand on.
function summit(west, east, { tip, top, seed, near }, eye) {
  for (const [{ line }, way] of [[west, -1], [east, 1]]) {
    for (let i = 0; i < line.length; i += 2) {
      const under = line[i + 1] - top;
      const thin = (0.3 + 0.12 * under) * way - (line[i] - tip);
      if (under < 5 && thin * way > 0) line[i] += thin * near * clamp(under * 2) * clamp(2 - under / 2.5);
    }
  }
  const size = 0.5 + 0.35 * speck(seed, 8);
  const seen = eye.see(size, 4, 14);
  if (!seen) return;
  const way = speck(seed, 9) < 0.5 ? 1 : -1;
  const [n, m] = [1 - (1.5 * size) / length(west.line), (1.5 * size) / length(east.line)];
  while (west.at[west.at.length - 1] > n) {
    west.at.pop();
    west.line.length -= 2;
  }
  let i = 0;
  while (east.at[i] < m) i++;
  east.at.splice(0, i);
  east.line.splice(0, i * 2);
  const plain = [[-0.36, 0.95], [-0.3, 0.34 - 0.2 * way], [-0.02 * way, 0], [0.3, 0.3 + 0.2 * way], [0.38, 0.9]];
  const old = [-0.4, -0.2, 0, 0.2, 0.4];
  const at = plain.map(([a, b], j) => [tip + mix(old[j], a, seen) * size, top + mix(Math.abs(old[j]) * 2.4, b, seen) * size]);
  west.line.push(...at[0], ...at[1], ...at[2]);
  west.at.push(mix(n, 1, 0.4), mix(n, 1, 0.8), 1);
  east.line.unshift(...at[2], ...at[3], ...at[4]);
  east.at.unshift(0, m * 0.3, m * 0.6);
}

// Cracks run in from a crest. Most follow the beds of the rock, some its fall,
// and one goes down from every notch.
function clefts(ctx, crest, { seed, count, long, dark, bed }, eye) {
  const cleft = (a, b, angle, size, id, wide) => {
    const seen = eye.see(size, 12, 30);
    if (!seen || !eye.near(a, b, size * 1.5)) return;
    const [c, s] = [Math.cos(angle) * size, Math.sin(angle) * size];
    edge(ctx, crag([a, b, a + c * 0.5, b + s * 0.5 + size * 0.06, a + c, b + s], seed + id, eye, { much: 0.6, lean: bed, least: 5 }), wide * eye.pen * seen, { taper: 0.9, from: 0.5 });
  };
  for (let i = 0; i < count; i++) {
    const [a, b] = on(crest, 0.03 + 0.92 * spread(i));
    const flat = bed + (dark ? Math.PI - 0.35 : 0.35);
    cleft(a, b, speck(i, seed + 1) < 0.6 ? flat : dark ? 1.9 : 1.25, long * (0.25 + 0.8 * speck(i, seed)), 60 + i, 0.42);
  }
  for (const [i, [a, b, size]] of crest.notches.entries()) cleft(a, b, dark ? 1.75 : 1.4, size * (0.9 + 0.8 * speck(i, seed + 2)), 90 + i, 0.6);
}

// A curve across the mouth of a burning mountain, from rim to rim.
function rim({ tip, top, mouth }, sag) {
  const line = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    line.push(tip + mouth * (2 * t - 1), top + mouth * (0.7 * ((1 - t) ** 2 + t * t) + sag * 2 * t * (1 - t)));
  }
  return line;
}

const HOT = '#ffb347';

// The mouth of a burning mountain. We look over the near rim at the far wall,
// and at the fire below it.
function crater(ctx, m, pal, eye) {
  const { mouth, seed, near, rocky, crest: { far } } = m;
  const [pool, lip, front] = [1.22, 1.5, 1.7].map((sag, i) => rocky(rim(m, sag), 91 + i, 0.5));
  ctx.beginPath();
  outline(ctx, [...far.line, ...back(front.line)]);
  ctx.fillStyle = pal.shade;
  ctx.globalAlpha = near;
  ctx.fill();
  ctx.fill();
  ctx.beginPath();
  outline(ctx, [...lip.line, ...back(front.line)]);
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.globalAlpha = 1;

  const strokes = comb(mouth * 2, 2.4, eye).map(([t, id, w]) => ({ t, w: eye.px * near * w, luck: drift(t * 9, seed + 94), own: speck(id, seed + 95) }));
  // The fire shines up the wall.
  ctx.fillStyle = pal.blood;
  ctx.beginPath();
  for (const { t, w, luck, own } of strokes) {
    const [a, b] = on(pool, t);
    const [c, d] = on(far, t);
    const k = (0.25 + 0.4 * luck) * (0.6 + 0.6 * own);
    flick(ctx, a, b + eye.px, mix(a, c, k), mix(b, d, k), w * 1.5);
  }
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const { t, w, luck, own } of strokes) {
    // No light falls on the left of the wall.
    const [a, b] = on(far, t);
    const [c, d] = on(pool, t);
    const k = (0.98 - 0.62 * t) * (0.45 + 0.75 * luck) * (0.8 + 0.3 * own);
    flick(ctx, a, b, mix(a, c, k), mix(b, d, k), w * (1.25 - 0.5 * t));
    // Outside, the rock is scorched below the rim.
    const [e, g] = on(front, t);
    const long = mouth * (0.1 + 0.55 * (1 - luck)) * (0.5 + 0.6 * own) * (0.55 + 0.8 * t);
    flick(ctx, e, g, e + long * (t - 0.4) * 0.9, g + long, w * 0.85);
  }
  edge(ctx, far, 0.95 * eye.pen * near, { taper: 0.4, weigh: 0.4 });
  edge(ctx, lip, 0.45 * eye.pen * near, { taper: 0.7 });
  edge(ctx, front, 1.05 * eye.pen * near, { taper: 0.4, weigh: 0.4 });
  ctx.fill();
  return [...pool.line, ...back(lip.line)];
}

// The ways the lava takes, and the arms that leave them, some only to come back
// further down. `half` is how wide a stream is to either side.
function flows({ w, seed, near, tip, mouth, west, east, streams }) {
  const wide = w * 0.032;
  const inside = (a, b) => mix(a, clamp(a, level(west, b) + wide * 1.2, level(east, b) - wide * 1.2), near);
  const out = [];
  for (const [i, plain] of streams.entries()) {
    const line = [mix(plain[0], tip, 0.1 * near), plain[1] - mouth * 0.14 * near];
    for (let j = 0; j < plain.length; j += 2) line.push(inside(plain[j], plain[j + 1]), plain[j + 1]);
    const way = smooth(line, 2);
    const main = { line: way, at: evenly(way), long: length(way), seed: seed + 400 + 40 * i, main: true, half: (t) => {
      // It is wide where the ground is flat, and narrow in a gully.
      return (wide / 2) * (0.15 + 0.85 * Math.sin(Math.PI * (0.6 + 0.4 * t))) * mix(1, 0.6 + 0.75 * drift(t * 8, seed + 438 + i), near);
    } };
    out.push(main);
    for (let k = 0; k < 3; k++) {
      const luck = speck(k, main.seed + 1);
      const from = 0.16 + 0.24 * k + 0.12 * luck;
      const long = Math.min(0.2 + 0.14 * speck(k, main.seed + 2), 0.97 - from);
      const home = k === (i % 2);
      const away = ((k + i) % 2 ? 1 : -1) * wide * (home ? 0.8 + 0.35 * luck : 1.1 + 1.3 * luck);
      const arm = [];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12;
        const [a, b] = on(main, Math.min(1, from + long * t));
        const off = home ? Math.sin(Math.PI * t) ** 1.5 : t ** 1.4;
        arm.push(inside(a + away * (off + 0.12 * Math.sin(t * 11 + k) * t) * near, b), b);
      }
      const width = wide * (0.09 + 0.08 * speck(k, main.seed + 3)) * near;
      out.push({ line: arm, at: evenly(arm), long: length(arm), seed: main.seed + 5 + k, half: (t) => width * (home ? 1 : 1.15 - t) });
    }
  }
  return out;
}

// One bank of a stream, `k` of its width from the middle. Where it stops it is
// round.
function bank({ line, at, long, half, seed }, k, id, eye, { from = 0, to = 1, much = 0.45, uneven = 0.5 } = {}) {
  const out = [];
  const steps = Math.max(6, Math.round(long * 1.3));
  for (let i = 0; i <= steps; i++) {
    const t = mix(from, to, i / steps);
    const [a, b] = on({ line, at }, t);
    const [c, d] = on({ line, at }, Math.min(1, t + 0.015));
    const [e, g] = on({ line, at }, Math.max(0, t - 0.015));
    const r = half(t) * k * (1 + (speck(i, seed + id) - 0.5) * uneven) * Math.sqrt(Math.min(1, (1 - i / steps) * (to < 1 ? 1 : 20)));
    const l = Math.hypot(c - e, d - g) || 1;
    out.push(a - ((d - g) / l) * r, b + ((c - e) / l) * r);
  }
  return crag(out, seed + id, eye, { much, least: 5 });
}

// The crust breaks into plates as the stream slows down, and the fire is seen
// in the cracks between them.
function crust(ctx, flow, eye) {
  const { long, half, seed } = flow;
  const wide = half(0) * 2;
  const rows = Math.round(long / (wide * 0.42));
  const spot = (t, q) => {
    const [a, b] = on(flow, t);
    const [c, d] = on(flow, Math.min(1, t + 0.02));
    const l = Math.hypot(c - a, d - b) || 1;
    const r = half(t) * q;
    return [a - ((d - b) / l) * r, b + ((c - a) / l) * r];
  };
  // Some plates are long and others short.
  const row = (i) => (i + 0.85 * (speck(i, seed + 20) - 0.5)) / rows;
  for (let i = 1; i < rows - 1; i++) {
    const [t, next] = [row(i), row(i + 1)];
    const r = half(t);
    const seen = eye.see(r, 2.4, 6);
    if (!seen || !eye.near(...on(flow, t), wide * 2)) continue;
    const cuts = [-0.88, -0.3 + 0.6 * (speck(i, seed + 21) - 0.5), 0.3 + 0.6 * (speck(i, seed + 22) - 0.5), 0.88];
    if (speck(i, seed + 23) < 0.5) cuts.splice(1 + (i % 2), 1);
    for (let j = 1; j < cuts.length; j++) {
      const id = i * 4 + j;
      if (speck(id, seed + 24) > 0.1 + 1.5 * t) continue;
      // The middle runs ahead, so the plates lie in bows.
      const plate = [];
      for (const [k, [p, q]] of [[0, 0], [0.5, -0.06], [1, 0], [1, 0.9], [0.45, 1], [0, 0.95]].entries()) {
        const tight = (0.09 + 0.36 * (1 - t) ** 1.5) * (0.4 + speck(id, seed + 25 + k));
        const across = mix(cuts[j - 1], cuts[j], mix(p, 0.5, tight));
        plate.push(...spot(clamp(mix(t, next, mix(q, 0.5, tight)) + (0.45 * (1 - across * across) - 0.2 + 0.3 * (speck(id, seed + 31 + k) - 0.5)) / rows), across * mix(0.7, 1, seen)));
      }
      outline(ctx, plate);
    }
  }
}

// Lava winds down from the mouth, brightest where it is fresh.
function lava(ctx, m, pool, pal, eye) {
  const { w, near, rock, gap } = m;
  if (!near) {
    for (const [color, wide, part, options] of [[pal.blood, 0.032, 1, { taper: 0.85, from: 0.6 }], [HOT, 0.013, 2 / 3, { taper: 0.95, from: 0.5 }]]) {
      ctx.fillStyle = color;
      for (const line of m.streams) stroke(ctx, line.slice(0, 2 * Math.round((part * line.length) / 2)), w * wide, options);
    }
    return;
  }
  const all = flows(m).filter(({ line, long }) => eye.near(line[0], (line[1] + line[line.length - 1]) / 2, long * 0.7 + w * 0.1));
  const main = all.filter((flow) => flow.main);
  const ribbon = (flow, k, id, options) => [...bank(flow, k, id, eye, options).line, ...back(bank(flow, -k, id + 1, eye, options).line)];
  const fill = (color, shapes) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const shape of shapes) outline(ctx, shape);
    ctx.fill();
  };
  // The rock beside it is scorched, and it throws a shadow to the right.
  ctx.globalAlpha = 0.8 * near;
  fill(pal.shade, main.map((flow) => ribbon(flow, 1.5, 10, { uneven: 0.9 })));
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const flow of all) {
    const { c, s } = rock;
    const r = flow.main ? w * 0.03 : w * 0.012;
    const shadow = side(flow, c * r + r * 0.5, s * r, flow.seed + 9, eye, { from: 0.25, to: 0.95, uneven: 1.4, steps: Math.round(flow.long / 1.6) });
    shade(ctx, rock, sorted(spans(shadow, rock, gap)), gap, { wide: 0.95 * near, tone: 0.8, cracks: 0 }, eye);
  }
  ctx.fill();
  fill(pal.blood, all.map((flow) => ribbon(flow, 1, 12)));
  fill(HOT, all.map((flow) => ribbon(flow, 0.42, 14, { to: flow.main ? 0.66 : 0.5, uneven: 0.8 })));
  // It cools in streaks.
  ctx.fillStyle = pal.blood;
  ctx.beginPath();
  for (const flow of main) {
    for (let i = 0; i < 34; i++) {
      const t = 0.02 + (0.62 * (i + speck(i, flow.seed + 40))) / 34;
      const r = flow.half(t);
      const seen = eye.see(r, 3, 8);
      const [a, b] = on(flow, t);
      if (!seen || !eye.near(a, b, r * 6 + 3.5)) continue;
      const [c, d] = on(flow, t + (0.7 + 2.6 * speck(i, flow.seed + 41)) / flow.long);
      const off = (speck(i, flow.seed + 42) - 0.5) * 0.7 * r;
      lash(ctx, a + off, b, c + off * 0.9, d, r * (0.1 + 0.16 * speck(i, flow.seed + 43)) * seen, 0.1 * (speck(i, flow.seed + 44) - 0.5));
    }
  }
  ctx.fill();
  ctx.fillStyle = black(pal);
  ctx.beginPath();
  for (const flow of main) crust(ctx, flow, eye);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const flow of all) for (const side of [1, -1]) edge(ctx, bank(flow, side, side > 0 ? 12 : 13, eye), (flow.main ? 0.6 : 0.36) * eye.pen * near, { taper: 0.5, weigh: 0.45, turn: -side });
  ctx.fill();
  fill(HOT, [pool]);
}

// From afar the rim is a line of fire.
function brim(ctx, { tip, top, mouth, near }, pal, eye) {
  if (near === 1) return;
  ctx.strokeStyle = pal.blood;
  ctx.lineWidth = 1.3 * eye.pen * (1 - near);
  ctx.beginPath();
  ctx.moveTo(tip - mouth, top + mouth * 0.7);
  ctx.quadraticCurveTo(tip, top + mouth * 1.7, tip + mouth, top + mouth * 0.7);
  ctx.stroke();
}

// Whether any of a mountain is on the piece of map that is drawn. Most of the
// square it stands in is air.
function reaches({ y, w, west, east }, { box }) {
  if (!box) return true;
  const [low, room] = [Math.min(box.low, y), w * 0.08 + 3];
  return box.right + room > level(west, low) && box.left - room < level(east, low);
}

// Everything about a mountain that its parts have to agree on: its lines as
// broken as one can see them, the grain of its rock and where the snow lies.
function survey(it, eye) {
  const { y, w, h, seed, fire, near } = it;
  const bed = (speck(seed, 5) - 0.5) * 0.4;
  const fall = Math.atan2(h * 1.55, w);
  // From close by the ridge stays well inside the slopes.
  for (let i = 2; near && i < it.ridge.length; i += 2) it.ridge[i] = mix(it.ridge[i], Math.min(it.ridge[i], mix(it.tip, level(it.east, it.ridge[i + 1]), 0.6)), near);
  const rocky = (line, id, much, options) => crag(line, seed + id, eye, { much: much * near, lean: bed, ...options });
  const count = Math.round((3 + w / 9) * it.stuff.towers);
  const crowned = (rib, options) => (near ? towers(rib, { count, ...options }, eye) : rib);
  const crest = {
    west: crowned(rocky(it.west, 1, 0.36, { steep: -1.3 }), { seed: seed + 130, tall: w * 0.04, long: length(it.west) }),
    east: crowned(rocky(it.east, 2, 0.36, { steep: 1.3 }), { seed: seed + 131, tall: w * 0.042, long: length(it.east), dark: true }),
    ridge: rocky(it.ridge, 3, 0.4, { steep: 1.6, calm: 0.2 }),
    far: fire && rocky(rim(it, mix(1.7, 0.35, near)), 90, 0.7, { steep: -1.4 }),
  };
  if (near && !fire) {
    summit(crest.west, crest.east, it, eye);
    // Under the summit there is little room, and the ridge keeps to its own side.
    const { line, at } = crest.ridge;
    for (let i = 0; at[i] < 0.4; i++) line[2 * i] = mix(line[2 * i], Math.min(line[2 * i], mix(it.tip, level(crest.east.line, line[2 * i + 1]), 0.7)), near);
  }
  // The dark side ends in a ragged hem where the scree begins.
  const [fx, fy] = it.ridge.slice(-2);
  const hem = [it.r, y + w * 0.02];
  for (let i = 1; i < 9; i++) hem.push(mix(it.r, fx, i / 9), mix(y + w * 0.02, fy, i / 9) + near * w * (0.03 * Math.sin((Math.PI * i) / 9) + 0.05 * (speck(i, seed + 4) - 0.5)));
  const dark = [...crest.ridge.line, ...back(rocky([...hem, fx, fy], 4, 0.5, { lean: fall, steep: 0.3 }).line), ...back(crest.east.line)];
  const m = {
    ...it, bed, fall, rocky, crest, dark, fx, fy,
    ground: (at) => sole(it, at),
    shown: eye.see(h, 40, 90),
    close: eye.see(h, 170, 360),
    gap: eye.gap(2.8),
    rock: new Rock({ x: it.tip, y: it.top, size: h * 1.3, lean: fall, bed, seed }).view(eye),
  };
  m.cap = it.snow && near ? snowcap(m, eye) : null;
  return m;
}

// The body of a mountain. The paper around it stays bare, which keeps what is
// behind it at a distance.
function body(ctx, { x, y, w, l, near, dark, cap, crest }, pal, eye) {
  ctx.beginPath();
  trace(ctx, crest.west.line);
  if (crest.far) trace(ctx, crest.far.line, true);
  trace(ctx, crest.east.line, true);
  ctx.quadraticCurveTo(x, y + w * 0.07, l, y);
  ctx.strokeStyle = pal.land;
  ctx.lineWidth = 5 * eye.px * near;
  if (near) ctx.stroke();
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.beginPath();
  outline(ctx, dark);
  ctx.fillStyle = pal.shade;
  ctx.fill();
  if (!cap) return;
  // Snow is pale even in the shade.
  ctx.beginPath();
  outline(ctx, cap.dark);
  ctx.fillStyle = pal.land;
  ctx.globalAlpha = 0.45 * near;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// From afar every stroke is laid down by itself, and the ink gathers where two
// of them cross.
const dry = (ctx, { near }) => {
  if (near) return;
  ctx.fill();
  ctx.beginPath();
};

// The strokes an engraver lays down the fall of the rock. Lines that lie this close keep
// their places as one comes closer, and new ones grow in between. They leave one by one
// as `close` goes to 1.
const FINE = 2.3;
function strokes(ctx, rock, rows, wide, run, eye, close = 0) {
  const gap = eye.gap(FINE);
  const fresh = Math.min(1, ((gap * eye.k) / (FINE * eye.dim) - 1) * 1.5);
  for (const [j, row] of rows) {
    const v = j * gap;
    const w = (j % 2 ? fresh : 1) * wide * eye.px * clamp(2 - 2 * close - speck(v, rock.seed));
    if (w < 0.1 * eye.px) continue;
    for (let i = 1; i < row.length; i += 2) {
      for (const [from, to, k = 1] of run(v, row[i - 1], row[i])) {
        if (to - from < 1.6 * eye.px) continue;
        const [a, b] = rock.at(v, from);
        const [c, d] = rock.at(v, to);
        if (eye.near((a + c) / 2, (b + d) / 2, to - from)) hatch(ctx, a, b, c, d, w * k, -0.03);
      }
    }
  }
}

// How dark each place of the shaded side is: most of all in the gully above a rib, and
// hardly at all right below one. Ledges cut the strokes into tiers.
function gullies({ rock, h, seed, ribs, stuff }) {
  const banks = ribs.map(({ line }) => (line[1] - rock.y) * rock.c - (line[0] - rock.x) * rock.s).sort((a, b) => a - b);
  const tall = h * stuff.tier;
  return (v, from, to) => {
    const next = banks.findIndex((b) => b > v);
    const [low, high] = [banks[next - 1], banks[next]];
    const deep = low === undefined || high === undefined ? 0.5 : ((v - low) / (high - low || 1)) ** 1.3;
    const out = [];
    const drop = rock.drop(v);
    for (let n = Math.floor((from - drop) / tall) - 1; n * tall + drop < to; n++) {
      const ledge = drop + tall * (n + stuff.loose * drift(v / (h * 0.06), seed + 500 + n));
      const a = Math.max(from, ledge);
      const far = (a - from) / (to - from);
      const k = stuff.dark + 0.32 + 0.62 * deep + 0.5 * (drift(v / (h * 0.035), seed + 520 + n) - 0.5) + (ledge < from ? 0.25 : 0) - 0.3 * far;
      const luck = speck(v, seed + n);
      if (k < 0.2 + 0.25 * luck) continue;
      out.push([a, Math.min(to, a + tall * clamp(k, 0.45) * (0.75 + 0.4 * luck)), 0.55 + 0.65 * Math.min(1, k)]);
    }
    return out;
  };
}

// The same beds on the dark side: a line along the top of every tier of strokes.
function ledges(ctx, { rock, h, seed, stuff, shown, close }, face, eye) {
  const tall = h * stuff.tier;
  const gap = eye.gap(FINE);
  const rows = [...face.keys()].sort((a, b) => a - b);
  for (let n = 0; n * tall < h * 2; n++) {
    let line = [];
    const end = () => {
      if (line.length > 6) edge(ctx, { line, at: evenly(line) }, 0.36 * eye.pen * shown * (1 - close), { taper: 0.8 });
      line = [];
    };
    for (const j of rows) {
      const v = j * gap;
      const row = face.get(j);
      const d = rock.drop(v) + tall * (n + stuff.loose * drift(v / (h * 0.06), seed + 500 + n));
      if (d > row[0] && d < row[row.length - 1] && drift(v / (h * 0.11), seed + 530 + n) > 0.36) line.push(...rock.at(v, d));
      else end();
    }
    end();
  }
}

// The side away from the light. Every third ray that leaves the ridge is a rib
// with a bright side of its own, and the shade is deepest above it and right
// under the ridge.
function darkside(ctx, m, pal, eye) {
  const { y, w, seed, near, shown, close, rock, gap, dark, cap, rocky } = m;
  const { c, s } = rock;
  const rays = [];
  for (const [i, ray] of m.rays.entries()) {
    // Up close they all run one way and stop short of the foot.
    const room = mix(1, Math.min(1, ((y - ray.y) * 0.94) / ray.fall), near);
    const [reach, drop] = [ray.reach * room, Math.min(y - ray.y, ray.fall * room)];
    const plain = [ray.x, ray.y, ray.x + reach * 0.45, ray.y + drop * 0.4, ray.x + reach, ray.y + drop];
    if (rock.above(plain, w * 0.08 + drop * 0.3)) rays.push({ i, bold: ray.bold, line: rocky(plain, 20 + i, 0.36, { steep: 1.4 }) });
  }
  const ribs = shown ? rays.filter(({ i }) => i % 3 === 0) : [];
  const bright = ribs.map(({ i, line }) => side(line, -s * w * 0.035, c * w * 0.035, seed + i / 3, eye, { from: 0.02, to: 0.99 }));
  ctx.beginPath();
  for (const shape of bright) outline(ctx, shape);
  ctx.fillStyle = pal.land;
  ctx.globalAlpha = 0.6 * shown;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const { i, bold, line } of rays) {
    edge(ctx, line, bold * eye.pen * (i % 3 ? mix(1, 0.6, near) : 1), { from: 0.5, taper: 0.8, weigh: 0.4 * near });
    dry(ctx, m);
  }
  edge(ctx, rocky(m.spurs[1], 11, 0.4, { steep: 1.3 }), 0.6 * eye.pen, { taper: 0.75, weigh: 0.5 * near });
  if (shown && close < 1) {
    const fine = eye.gap(FINE);
    const face = spans(dark, rock, fine);
    if (cap) spans(cap.dark, rock, fine, face);
    sorted(face);
    if (m.stuff.kind === 'bedded') ledges(ctx, m, face, eye);
    strokes(ctx, rock, face, 1.05 * shown, gullies({ ...m, ribs }), eye, close);
  }
  if (close) {
    const face = spans(dark, rock, gap);
    if (cap) spans(cap.dark, rock, gap, face);
    const open = spans(dark, rock, gap);
    for (const shape of bright) spans(shape, rock, gap, open);
    shade(ctx, rock, both(sorted(face), sorted(open)), gap, { wide: 0.7 * close, tone: 0.3, first: 0, cracks: 0.45 }, eye);
    const deep = [side(m.crest.ridge, c * w * 0.13, s * w * 0.13, seed + 9, eye, { from: 0.12, to: 0.92, uneven: 0.9, steps: 24 })];
    for (const { i, line } of ribs) deep.push(side(line, s * w * 0.06, -c * w * 0.06, seed + 70 + i / 3, eye, { from: 0.05, to: 0.95 }));
    for (const shape of deep) shade(ctx, rock, both(sorted(spans(shape, rock, gap)), face), gap, { wide: 0.95 * close, tone: 0.75, cracks: 0 }, eye);
  }
  ctx.fill();
}

// Short strokes on the bright side: down from the skyline, where they gather in bunches,
// and in the shade of its ribs.
function hachures(ctx, m, open, lit, eye) {
  const { h, seed, shown, close, rock, stuff } = m;
  const gap = eye.gap(FINE);
  const face = sorted(spans(open, rock, gap));
  strokes(ctx, rock, face, 0.85 * shown, (v, from, to) => {
    const bunch = drift(v / (h * 0.06), seed + 540) - 0.42;
    return [[from, Math.min(to, from + h * stuff.bunch * bunch * (0.6 + 0.6 * speck(v, seed + 541)))]];
  }, eye, close);
  for (const { shape, long } of lit) {
    const wide = eye.see(long, 13, 34);
    if (wide) strokes(ctx, rock, both(sorted(spans(shape, rock, gap)), face), wide, (v, from, to) => [[from, mix(from, to, 0.45 + 0.6 * speck(v, seed + 542))]], eye, close);
  }
}

// Beds of rock that come out on the bright side as low cliffs, one above the other.
function beds(ctx, m, eye) {
  const { tip, top, h, w, seed, west, ridge, bed, rock, rocky, close } = m;
  for (let i = 0; i < 7; i++) {
    const sy = top + h * (0.2 + (0.7 * (i + 0.7 * speck(i, seed + 550))) / 7);
    const [a, b] = [level(west, sy), level(ridge, sy)];
    const spot = (t) => [mix(a, b, t), sy + Math.tan(bed) * 0.6 * (mix(a, b, t) - tip) * (1 - t) + h * 0.035 * t * t];
    for (let j = 0; j < 2; j++) {
      const id = i * 2 + j;
      const from = 0.03 + 0.5 * j + 0.2 * speck(id, seed + 551);
      const to = Math.min(0.96, from + 0.16 + 0.36 * speck(id, seed + 552));
      const long = (to - from) * (b - a);
      const seen = eye.see(long, 13, 32);
      if (!seen || speck(id, seed + 553) < 0.18) continue;
      const lip = rocky([...spot(from), ...spot(mix(from, to, 0.5)), ...spot(to)], 560 + id, 0.4, { steep: 1.3 });
      edge(ctx, lip, 0.42 * eye.pen * seen, { taper: 0.7, weigh: 0.3 });
      const deep = w * (0.02 + 0.03 * speck(id, seed + 554));
      strokes(ctx, rock, sorted(spans(side(lip, rock.c * deep, rock.s * deep, seed + 580 + id, eye), rock, eye.gap(FINE))), 0.8 * seen * mix(1, 0.7, close), (v, p, q) => [[p, mix(p, q, 0.5 + 0.6 * speck(v, seed + 555))]], eye);
    }
  }
}

// The side in the light. It stays open, but for the ribs that come down it with
// their shade on the right, and a few cracks.
function brightside(ctx, m, pal, eye) {
  const { w, h, seed, near, shown, close, rock, gap, crest, rocky } = m;
  const lit = near ? [] : [{ line: rocky(m.spurs[0], 200, 0), seen: 1, deep: 0 }];
  for (const [i, rib] of near ? ribs(m).entries() : []) {
    const seen = i ? eye.see(rib.long, 13, 34) : 1;
    const shifted = rib.line.map((v, j) => v + (j % 2 ? rock.s : rock.c) * rib.reach);
    if (!seen || !shows([...rib.line, ...shifted], rib.long * 0.2 + 0.5, eye)) continue;
    const flat = rib.reach / rib.long > 0.25;
    const line = rocky(rib.line, 200 + i, flat ? 0.55 : 0.4, { steep: flat ? 1.2 : -1.3 });
    lit.push({ ...rib, line, seen, shape: side(line, rock.c * rib.reach, rock.s * rib.reach, seed + i, eye) });
  }
  if (near) {
    ctx.beginPath();
    for (const { shape, deep } of lit) if (deep < 2) outline(ctx, shape);
    ctx.fillStyle = pal.shade;
    ctx.globalAlpha = 0.7 * near;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const { line, seen, deep } of lit) edge(ctx, line, [0.6, 0.5, 0.4][deep] * eye.pen * seen, { taper: 0.75, weigh: 0.5 * near });
  dry(ctx, m);
  if (near) {
    const open = [...part(crest.west, 0.12, 1), ...crest.ridge.line];
    if (close < 1) hachures(ctx, m, open, lit, eye);
    const grain = eye.see(h, 100, 220);
    const face = grain && sorted(spans(open, rock, gap));
    if (grain) shade(ctx, rock, face, gap, { wide: 0.6 * grain, tone: -0.12, first: 0, cracks: 0.27 }, eye);
    for (const { shape, long } of lit) if (grain && eye.see(long, 40, 90)) shade(ctx, rock, both(sorted(spans(shape, rock, gap)), face), gap, { wide: 0.8 * eye.see(long, 40, 90), tone: 0.6, cracks: 0.3 }, eye);
  }
  const crack = (a, b, dx, id, { thick = 1, ...options }) => {
    if (!thick) return;
    edge(ctx, rocky([a, b, a + dx, b + h * 0.09], id, 0.6), mix(0.45, 0.32, near) * eye.pen * thick, { taper: 0.75, ...options });
    dry(ctx, m);
  };
  for (let i = 1; i < 5; i++) crack(...down(m.spurs[0], i / 5), w * 0.05, 300 + i, { from: 0.5 });
  const bedded = m.stuff.kind === 'bedded';
  if (near && bedded) beds(ctx, m, eye);
  for (const [i, [a, b]] of m.ticks.entries()) crack(a, b, -w * 0.05, 310 + i, { thick: bedded ? 1 - near : 1 });
  ctx.fill();
  wear(ctx, m, lit.flatMap(({ shape }) => (shape ? [shape] : [])), pal, eye);
}

// Snow lies on the rock and hides it, but for what stands out of it.
function snowfield(ctx, m, pal, eye) {
  const { top, h, seed, near, shown, rock, gap, crest: { west, ridge }, cap, rocky, bed } = m;
  if (near < 1) {
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    swell(ctx, m.drift, 0.55 * eye.pen * (1 - near), { taper: 0.4 });
    ctx.fill();
  }
  if (!cap || !shows([m.tip, top, ...cap.hem.line], h * 0.1 + 6, eye)) return;
  ctx.beginPath();
  outline(ctx, cap.light);
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  if (m.close < 1) strokes(ctx, rock, sorted(spans(cap.dark, rock, eye.gap(FINE))), 0.7 * shown, (v, from, to) => [[from, Math.min(to, from + h * 0.3 * (drift(v / (h * 0.05), seed + 560) - 0.3))]], eye, m.close);
  const grain = eye.see(h, 100, 220);
  if (grain) shade(ctx, rock, sorted(spans(cap.dark, rock, gap)), gap, { wide: 0.55 * mix(0.5, 1, m.close) * grain, tone: 0.06, first: 0.4, cracks: 0.15 }, eye);
  if (grain) shade(ctx, rock, sorted(spans(cap.light, rock, gap)), gap, { wide: 0.6 * grain, tone: -0.2, first: 0, cracks: 0.14 }, eye);
  for (let i = 0; i < 26 && eye.see(h * 0.1, 14); i++) {
    const luck = speck(i, seed + 33);
    const sy = mix(top + h * 0.06, cap.low, spread(i));
    const [a, b, c] = [m.west, m.ridge, m.east].map((line) => level(line, sy));
    const bright = i % 3 !== 1;
    const long = Math.min(h * (0.03 + 0.07 * speck(i, seed + 34)) * (i < 9 ? 1 : 0.5), (c - a) * 0.3);
    const sx = bright ? mix(a, b, 0.1 + 0.6 * speck(i, seed + 35)) : mix(b, c, 0.25 + 0.4 * speck(i, seed + 35));
    const seen = eye.see(long, 14, 32);
    if (!seen || !eye.near(sx, sy, long * 2) || sx + long * (bright ? 1.05 : 0.8) > (bright ? b : c)) continue;
    const rib = rocky([sx, sy, sx + long * 0.5, sy + long * (0.05 + 0.3 * luck), sx + long, sy + long * (0.1 + 0.5 * speck(i, seed + 36))], 340 + i, 0.6, { steep: 1.2 });
    edge(ctx, rib, 0.5 * eye.pen * seen, { taper: 0.7, weigh: 0.4 });
    shade(ctx, rock, sorted(spans(side(rib, rock.c * long * 0.45, rock.s * long * 0.45, seed + 370 + i, eye), rock, gap)), gap, { wide: 0.85 * seen, tone: 0.8, cracks: 0.3 }, eye);
  }
  // Dots along its edge, close together there and fewer further up.
  const n = Math.round(length(cap.hem.line) * eye.k * 0.42 * near);
  for (let i = 0; i < n; i++) {
    const [a, b] = on(cap.hem, spread(i));
    const off = speck(i, seed + 6) ** 3 * Math.min(2, 18 * eye.px);
    const [p, q] = [a - off * 0.3 + (speck(i, seed + 7) - 0.5) * eye.px * 4, b - off];
    if (eye.near(p, q, 1) && p > level(west.line, q) && p < level(m.crest.east.line, q)) hatch(ctx, p, q, p + eye.px * 1.2, q + eye.px * 0.7, eye.px);
  }
  // The wind has built a lip of snow along the crest, and combed the slope below.
  const step = m.snow / 22;
  for (let i = 0; i < 22; i++) {
    const [a, b] = on(west, 1 - step * (i + 0.6));
    const [c, d] = on(west, 1 - step * (i + 1.5));
    const seen = eye.see(Math.hypot(c - a, d - b), 9, 22);
    if (!seen || !eye.near(a, b, 9)) continue;
    const [luck, more] = [speck(i, seed + 26), speck(i, seed + 27)];
    const off = 0.3 + 0.35 * luck;
    lash(ctx, a + off, b + off * 0.5, c + off * 1.1, d + off * 0.5, eye.px * 0.8 * seen, 0.16);
    const [e, g] = [a + off + 0.7 + 2.4 * more, b + 0.9 + more];
    const long = 1.2 + 2.6 * luck;
    if (e + long * 0.6 < level(ridge.line, g + long)) for (let j = 0; j < 3; j++) lash(ctx, e + 0.3 * j, g + 0.35 * j * luck, e + 0.3 * j + long * Math.cos(1.25 + bed) * (1 - 0.2 * j), g + long * (1 - 0.25 * j), eye.px * 0.5 * seen, -0.05);
  }
  ctx.fill();
}

// A crest. The pen presses now more and now less, lifts for a moment here and there, and
// runs out at the foot, where `t` is `foot`.
function profile(ctx, { line, at }, width, { seed, long, near, foot, turn = 1 }) {
  const press = (t) => {
    if (!near) return 1;
    const s = t * long;
    const lift = clamp((drift(s / 2.6, seed) * 0.45 + drift(s / 0.9, seed + 1) * 0.55 - 0.17) * 6);
    return lift * (0.5 + 0.85 * drift(s / 4.1, seed + 2)) * clamp(Math.abs(t - foot) / 0.16 + 0.15);
  };
  const right = [];
  for (let i = 0; i < at.length; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(at.length - 1, i + 1)];
    const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
    const l = Math.hypot(dx, dy) || 1;
    const t = at[i];
    const plain = 0.5 + 0.5 * Math.sin(Math.PI * (foot ? 0.3 + 0.7 * t : 0.1 + 0.9 * t));
    const w = (width / 2) * mix(plain, press(t) * (1 + (0.6 * (dy * 0.8 - dx * 0.6) * turn) / l), near);
    const [px, py] = [(dy / l) * w, (dx / l) * w];
    ctx[i ? 'lineTo' : 'moveTo'](line[2 * i] - px, line[2 * i + 1] + py);
    right.push(line[2 * i] + px, line[2 * i + 1] - py);
  }
  for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
}

// The ridge and the crests, drawn last and strongest.
function skyline(ctx, m, pal, eye) {
  const { w, seed, near, bed, crest: { west, east, ridge } } = m;
  const { pen } = eye;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, ridge, 0.75 * pen, { taper: 0.6, weigh: 0.5 * near });
  dry(ctx, m);
  profile(ctx, west, mix(1.05, 0.8, near) * pen, { seed: seed + 140, long: length(m.west), near, foot: 0, turn: -1 });
  dry(ctx, m);
  profile(ctx, east, mix(1.35, 1.1, near) * pen, { seed: seed + 143, long: length(m.east), near, foot: 1 });
  if (near) {
    clefts(ctx, west, { seed: seed + 120, count: 18, long: w * 0.045, bed }, eye);
    clefts(ctx, east, { seed: seed + 121, count: 18, long: w * 0.05, dark: true, bed }, eye);
  }
  ctx.fill();
}

// Firs that climb the foot of some mountains, in bands that thin out further up.
function firs(ctx, m, pal, eye) {
  const { w, h, l, seed, west, east } = m;
  const seen = eye.see(2.2, 5.5, 8.5);
  const grown = mix(0.55, 1, seen);
  const list = [];
  for (let i = 0; seen && i < w * 1.3; i++) {
    const t = 0.04 + 0.92 * spread(i);
    const band = drift(t * 6, seed + 620);
    if (band < 0.35 || speck(i, seed + 621) > band + 0.2) continue;
    const a = l + w * t;
    const b = m.ground(a) - h * (band - 0.2) * 0.34 * speck(i, seed + 622) ** 1.4;
    const tall = 1.7 + 1.1 * speck(i, seed + 623);
    if (a < level(west, b) + 0.5 || a > level(east, b) - 0.5 || gated(m, a, 1.2) || !eye.near(a, b - 1, 3)) continue;
    list.push([a, b, tall, i]);
  }
  const open = eye.see(2.2, 16, 30);
  list.sort((a, b) => a[1] - b[1]);
  for (const [a, b, tall, i] of list) {
    ctx.beginPath();
    outline(ctx, [a, b - tall, a + tall * 0.24, b - tall * 0.12, a - tall * 0.24, b - tall * 0.12]);
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = seen;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    hatch(ctx, a, b + tall * 0.03, a, b - tall * 1.05 * grown, Math.min(0.2, Math.max(0.1, eye.px * 0.9)) * seen);
    const wide = Math.min(tall * 0.11, eye.px * 1.5) * seen;
    for (let n = 0; n < 12; n++) {
      const t = (Math.floor(n / 2) + 0.5 + 0.4 * speck(i, n + 20)) / 6;
      const way = n % 2 ? -1 : 1;
      const long = tall * (0.06 + 0.28 * t) * (0.7 + 0.55 * speck(i, n)) * grown;
      const sy = b - tall * (1 - 0.82 * t) * grown;
      hatch(ctx, a - way * wide * 0.3, sy, a + way * long, sy + long * 0.55, way > 0 ? wide : wide * 0.7, -0.12 * way);
      // Its twigs hang down.
      for (let j = 0; open && j < 6; j++) {
        const k = (j + 0.5 + 0.5 * speck(i * 12 + n, j)) / 6.5;
        const [c, d] = [a + way * long * k, sy + long * k * (0.3 + 0.25 * k)];
        hatch(ctx, c, d, c + way * tall * 0.02, d + tall * (0.05 + 0.07 * speck(i * 12 + n, j + 9)) * (1.2 - 0.6 * k), eye.px * (way > 0 ? 1 : 0.7) * open);
      }
    }
    ctx.fill();
  }
}

// Where the mountain meets the land: scree below the gullies, grass and stones.
function foot(ctx, m, pal, eye) {
  const { y, w, h, l, r, seed, fire, near, fx, fy, stuff } = m;
  if (near) {
    const list = [];
    const fan = h * (0.55 + 0.45 * stuff.rubble);
    // Pebbles all along, so that no line ends in the air.
    for (let i = 0; i < w * 2.4 * stuff.rubble && eye.see(0.46, 0.7); i++) {
      const t = spread(i);
      const heap = drift(t * 9, seed + 590);
      if (speck(i, seed + 591) > 0.15 + heap) continue;
      const size = 0.16 + 0.3 * speck(i, seed + 592) ** 3;
      const a = l + w * t;
      const b = m.ground(a) - h * 0.1 * heap * speck(i, seed + 593) ** 2;
      const seen = eye.see(size, 0.45, 0.9);
      if (seen && eye.near(a, b, 2) && !gated(m, a, 0.5)) list.push([a, b, size * seen, seed + 600 + i]);
    }
    scree(list, fx - w * 0.01, fy - h * 0.04, fan * 0.2, 1.62, seed + 40, eye);
    scree(list, mix(fx, r, 0.4), y - h * 0.14, fan * 0.16, 1.4, seed + 42, eye);
    scree(list, mix(l, fx, 0.62), y - h * 0.24, fan * 0.27, 1.8, seed + 44, eye);
    scree(list, mix(l, fx, 0.26), y - h * 0.15, fan * 0.16, 1.8, seed + 45, eye);
    stones(ctx, list, pal, eye);
    const seen = eye.see(1.1, 2.5, 5);
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let i = 0; seen && i < (fire ? 9 : 26); i++) {
      const grown = i % 3 ? eye.see(1.1, 7, 14) : seen;
      if (!grown) continue;
      const [t, luck] = [speck(i, seed + 46), speck(i, seed + 47)];
      const [a, b] = [l + w * t, y + w * (0.055 * Math.sin(Math.PI * t) + 0.03 * (luck - 0.7))];
      if (eye.near(a, b, 2) && !gated(m, a, 0.7)) turf(ctx, a, b, Math.max(0.7 + 0.5 * speck(i, seed + 48), 3.5 * eye.px) * grown, seed + i * 3, eye);
    }
    ctx.fill();
  }
  if (near && stuff.wooded && !fire) firs(ctx, m, pal, eye);
  // Rubble. From afar a stone is only an arc.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.42 * eye.pen;
  ctx.beginPath();
  for (const [a, b, k] of m.stones) {
    if (eye.see(k, 3.5, 9)) continue;
    ctx.moveTo(a - k, b);
    ctx.quadraticCurveTo(a - k * 0.4, b - k * 1.5, a + k, b);
  }
  ctx.stroke();
  for (const [i, [a, b, k]] of m.stones.entries()) if (eye.see(k, 3.5, 9) && eye.near(a, b, k * 3)) boulder(ctx, a, b, k, seed + 80 + i, pal, eye);
}

// A mountain, lit from the left. The tallest have snow. One that is on fire has
// lost its top.
export function peak(ctx, f, pal, eye) {
  const it = { ...f, ...bones(f), near: eye.see(f.w, 46, 110), stuff: made(f.seed) };
  if (it.near && !f.fire && find(f.seed) === 'eagles') eagles(ctx, it, pal, eye);
  if (!reaches(it, eye)) return;
  const m = survey(it, eye);
  body(ctx, m, pal, eye);
  darkside(ctx, m, pal, eye);
  brightside(ctx, m, pal, eye);
  if (m.snow) snowfield(ctx, m, pal, eye);
  skyline(ctx, m, pal, eye);
  foot(ctx, m, pal, eye);
  if (m.fire) {
    const pool = m.near && crater(ctx, m, pal, eye);
    lava(ctx, m, pool, pal, eye);
    brim(ctx, m, pal, eye);
  } else if (m.near) finds(ctx, m, pal, eye);
  if (eye.see(5, 12, 26)) for (const g of f.gates ?? []) if (eye.near(g.x, g.y, 8)) gate(ctx, m, g, pal, eye);
}
