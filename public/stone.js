// Rock: its broken edges, the shade an engraver would give it, and the rubble below.
// Mountains, cliffs of any kind and what is built into them are made of this.

import { clamp, mix } from './numbers.js';
import { black, flick, lash, speck, swell, trace } from './pen.js';

// A value that wanders between 0 and 1, the same at the same place.
export const drift = (t, seed) => mix(speck(Math.floor(t), seed), speck(Math.floor(t) + 1, seed), t - Math.floor(t));

// Breaks a line into crags. At a corner the rock falls first and then steps
// out, or steps out first and then falls, so its edges run along the beds and
// joints of the stone, and here and there a small slab stays whole. What is too
// small to see stays straight, and a closer look only adds corners. `at` tells
// how far down the plain line a point is.
export function crag(plain, seed, eye, { much = 0.4, lean = 0, steep = 1.35, least = 7, calm = 0 } = {}) {
  if (!much) return { line: plain, at: evenly(plain) };
  const small = least * eye.px;
  const [c, s, p, q] = [Math.cos(lean), Math.sin(lean), Math.cos(steep), Math.sin(steep)];
  const line = [plain[0], plain[1]];
  const at = [0];
  const split = (ax, ay, a, bx, by, b, id, much) => {
    const [ex, ey] = [bx - ax, by - ay];
    const long = Math.sqrt(ex * ex + ey * ey);
    if (long <= small || id > 1 << 20) {
      line.push(bx, by);
      at.push(b);
      return;
    }
    const [luck, where] = [speck(id, seed), speck(id, seed + 0.5)];
    const grown = Math.min(1, long / small - 1);
    const whole = luck < 0.3 && long < 2.5;
    const k = whole ? 0 : (luck % 0.35 < 0.175 ? -1 : 1) * (0.3 + 0.7 * where) * much * grown * (calm ? Math.min(1, a / calm) : 1);
    const f = 0.5 + (speck(id, seed + 0.25) - 0.5) * 0.5 * grown;
    // An edge that runs along a joint already breaks a little beside it.
    let [u, v] = [p, q];
    const off = (ey * p - ex * q) / (ex * p + ey * q);
    if (Math.abs(off) < 0.2) {
      const joint = steep + off - (off < 0 ? -0.2 : 0.2);
      [u, v] = [Math.cos(joint), Math.sin(joint)];
    }
    const along = (ex * v - ey * u) / (c * v - s * u);
    const mx = ax + ex * f + (along * c - ex / 2) * k;
    const my = ay + ey * f + (along * s - ey / 2) * k;
    const m = a + (b - a) * f;
    split(ax, ay, a, mx, my, m, id * 2, Math.min(much * 1.12, 0.6));
    split(mx, my, m, bx, by, b, id * 2 + 1, Math.min(much * 1.12, 0.6));
  };
  const n = plain.length / 2 - 1;
  for (let i = 0; i < n; i++) split(plain[2 * i], plain[2 * i + 1], i / n, plain[2 * i + 2], plain[2 * i + 3], (i + 1) / n, i + n + 1, much);
  return { line, at };
}

export const evenly = (line) => Array.from({ length: line.length / 2 }, (_, i) => i / (line.length / 2 - 1));

// The spot some way down a line of crags.
export function on({ line, at }, t) {
  let [a, b] = [0, at.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (at[m] <= t) a = m;
    else b = m;
  }
  const f = clamp((t - at[a]) / (at[b] - at[a] || 1));
  return [mix(line[2 * a], line[2 * b], f), mix(line[2 * a + 1], line[2 * b + 1], f)];
}

// Lines set side by side keep their places as one comes closer, and new ones
// grow in between. How far those have grown:
const young = (gap, pixels, eye) => Math.min(1, ((gap * eye.k) / (pixels * eye.dim) - 1) * 1.5);

// Such lines along something so many units long: how far along each is, a number
// of its own, and how strong it is by now.
export function comb(long, pixels, eye) {
  const gap = eye.gap(pixels);
  const fresh = young(gap, pixels, eye);
  const out = [];
  for (let j = 1; j * gap < long; j++) if (j % 2 === 0 || fresh > 0.1) out.push([(j * gap) / long, j * gap, j % 2 ? fresh : 1]);
  return out;
}

// Whether a line, or anything at most that far from it, is on the piece of map
// that is drawn.
export function shows(line, room, { box }) {
  if (!box) return true;
  let [left, top, right, low] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < line.length; i += 2) {
    left = Math.min(left, line[i]);
    right = Math.max(right, line[i]);
    top = Math.min(top, line[i + 1]);
    low = Math.max(low, line[i + 1]);
  }
  return left - room < box.right && right + room > box.left && top - room < box.low && low + room > box.top;
}

export const length = (line) => {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2) sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return sum;
};

// The pen's `flick`, left open. A fill closes every shape by itself, and to close
// thousands of them one by one takes a browser longer than all the rest.
export function hatch(ctx, ax, ay, bx, by, width, bend = 0) {
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [px, py] = [(-dy / long) * width * 0.5, (dx / long) * width * 0.5];
  const [mx, my] = [(ax + bx) / 2 + dy * bend, (ay + by) / 2 - dx * bend];
  ctx.moveTo(ax + px, ay + py);
  ctx.quadraticCurveTo(mx + px * 0.7, my + py * 0.7, bx, by);
  ctx.quadraticCurveTo(mx - px * 0.7, my - py * 0.7, ax - px, ay - py);
}

// Adds an edge of rock to the path. The pen leans on it where the stone turns
// from the light, and hardly touches the paper on the bright side.
export function edge(ctx, { line, at }, width, { taper = 0.5, from = 0.25, weigh = 0, turn = 1 } = {}) {
  const n = at.length;
  const right = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
    const long = Math.sqrt(dx * dx + dy * dy) || 1;
    const dark = ((dy * 0.8 - dx * 0.6) / long) * turn;
    const w = (width / 2) * (1 - taper + taper * Math.sin(Math.PI * (from + (1 - from) * at[i]))) * (1 + weigh * dark);
    const [px, py] = [(dy / long) * w, (dx / long) * w];
    ctx[i ? 'lineTo' : 'moveTo'](line[2 * i] - px, line[2 * i + 1] + py);
    right.push(line[2 * i] + px, line[2 * i + 1] - py);
  }
  for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
}

// How long the waves in a bed of rock are, from the largest to the smallest.
const BEDS = [5.3, 2.1, 0.8, 0.31];

// The blocks a mountain is made of. Each is split in two by a ledge or by a
// crack down the fall, and so are its halves, as far as one can see. What a
// block is like goes on in its halves, so dark blocks gather in the shade.
// Places are given across the fall and down it, with a ledge at one height.
export class Rock {
  constructor({ x, y, size, lean, bed, seed }) {
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    // How far down the fall a ledge drops on its way across.
    Object.assign(this, { x, y, c, s, seed, lean, bed, longest: size * 0.075, flat: -1 / Math.tan(lean - bed) });
    this.root = { id: 1, a: -size, b: size, p: -size, q: size * 2, dark: 0, turn: 0, halves: null };
  }

  // Which lines down the fall are on the piece of map that is drawn, and how
  // much of each. A crack that starts beside it may still run into it.
  view({ box }) {
    const { x, y, c, s, longest } = this;
    this.box = box && { left: box.left - x, top: box.top - y, right: box.right - x, low: box.low - y };
    [this.from, this.to] = box ? [-this.box.right * s + this.box.top * c - longest, -this.box.left * s + this.box.low * c + longest] : [-Infinity, Infinity];
    return this;
  }

  // Whether the fall from a line, or from near it, goes over that piece. Even
  // what is far above it matters then, as a stroke may start there.
  above(line, room) {
    const { x, y, c, s, from, to } = this;
    let [least, most] = [Infinity, -Infinity];
    for (let i = 0; i < line.length; i += 2) {
      const v = (line[i + 1] - y) * c - (line[i] - x) * s;
      least = Math.min(least, v);
      most = Math.max(most, v);
    }
    return most + room > from && least - room < to;
  }

  reach(v, more) {
    const { box, c, s } = this;
    if (!box) return [-Infinity, Infinity];
    return [Math.max((box.left + v * s) / c, (box.top - v * c) / s) - more, Math.min((box.right + v * s) / c, (box.low - v * c) / s) + more];
  }

  // Beds are never quite even.
  drop(v) {
    let sum = this.flat * v;
    for (let n = 0; n < BEDS.length; n++) sum += drift(v / BEDS[n], this.seed + n) * BEDS[n] * 0.42;
    return sum;
  }

  at(v, d) {
    return [this.x + d * this.c - v * this.s, this.y + d * this.s + v * this.c];
  }

  // A block that is high for its breadth breaks along a ledge.
  high({ a, b, p, q }) {
    return (q - p) * 0.62 > b - a;
  }

  // Many strokes run down a block, but it is only split once.
  halves(block) {
    return (block.halves ??= this.split(block));
  }

  split(block) {
    const { id, a, b, p, q, dark, turn } = block;
    const [k, l] = [speck(id, this.seed), speck(id, this.seed + 0.5)];
    const m = 0.34 + 0.32 * k;
    const [d, t] = [(l - 0.5) * 0.9, (k - 0.5) * 0.12];
    const half = (n, way) => ({ id: id * 2 + n, a, b, p, q, dark: dark * 0.55 + d * way, turn: turn * 0.8 + t * way, halves: null });
    const [one, two] = [half(0, 1), half(1, -1)];
    if (this.high(block)) one.q = two.p = p + (q - p) * m;
    else one.b = two.a = a + (b - a) * m;
    return [one, two];
  }
}

// Where lines down the fall cross a closed shape, as pairs of ways in and out
// for each line. The lines are counted from a corner that stays put.
export function spans(shape, { x, y, c, s, from: least, to: most }, gap, rows = new Map()) {
  const n = shape.length;
  for (let i = 0; i < n; i += 2) {
    const [ax, ay, bx, by] = [shape[i] - x, shape[i + 1] - y, shape[(i + 2) % n] - x, shape[(i + 3) % n] - y];
    const [p, q] = [(ay * c - ax * s) / gap, (by * c - bx * s) / gap];
    const [from, to] = [ax * c + ay * s, bx * c + by * s];
    const end = Math.min(Math.max(p, q), most / gap + 2);
    for (let j = Math.max(Math.ceil(Math.min(p, q)), Math.floor(least / gap) - 2); j < end; j++) {
      if (!rows.has(j)) rows.set(j, []);
      rows.get(j).push(from + ((to - from) * (j - p)) / (q - p));
    }
  }
  return rows;
}
export const sorted = (rows) => {
  for (const row of rows.values()) if (row.length > 2 || row[0] > row[1]) row.sort((a, b) => a - b);
  return rows;
};
// What two sets of spans have in common.
export const both = (one, two) => {
  const out = new Map();
  for (const [j, a] of one) {
    const b = two.get(j);
    if (!b) continue;
    const row = [];
    for (let i = 1; i < a.length; i += 2) for (let k = 1; k < b.length; k += 2) {
      const [p, q] = [Math.max(a[i - 1], b[k - 1]), Math.min(a[i], b[k])];
      if (q > p) row.push(p, q);
    }
    if (row.length) out.set(j, row);
  }
  return out;
};

// Shade on part of the rock, as an engraver would lay it: every stroke runs down
// the fall and starts under a ledge or at the edge of the shape. The finer the
// strokes, the smaller the blocks they heed.
export function shade(ctx, rock, rows, gap, { px = 2.8, wide = 0.75, tone, cracks = 0.6, first = 0.2 }, eye) {
  if (!rows.size || wide < 0.05) return;
  const { c, s, seed, bed } = rock;
  const fresh = young(gap, px, eye);
  let [a, b, p, q] = [Infinity, -Infinity, Infinity, -Infinity];
  const drops = new Map();
  for (const [j, row] of rows) {
    const v = j * gap;
    const d = rock.drop(v);
    drops.set(j, d);
    a = Math.min(a, v - gap);
    b = Math.max(b, v + gap);
    p = Math.min(p, row[0] - d);
    q = Math.max(q, row[row.length - 1] - d);
  }
  const walk = (block, v, from, to, least, visit) => {
    if (block.q < from || block.p > to) return;
    if (block.q - block.p < least) return visit(block);
    const [one, two] = rock.halves(block);
    const ledge = rock.high(block);
    if (ledge || v < one.b) walk(one, v, from, to, least, visit);
    if (ledge || v >= one.b) walk(two, v, from, to, least, visit);
  };
  for (const [j, row] of rows) {
    const w = (j % 2 ? fresh : 1) * wide * eye.px;
    if (w < 0.1 * eye.px) continue;
    let order = gap;
    for (let n = Math.abs(j) || 64; n % 2 === 0 && order < 2; n /= 2) order *= 2;
    const v = j * gap;
    const d = drops.get(j);
    const [low, high] = rock.reach(v, order * 9 + gap);
    for (let i = 1; i < row.length; i += 2) {
      const [near, far] = [row[i - 1] - d, row[i] - d];
      if (far < low - d || near > high - d) continue;
      walk(rock.root, v, Math.max(near, low - d), Math.min(far, high - d), order * 9, (block) => {
        const u = Math.max(block.p, near);
        const k = tone + block.dark + (block.p < near ? first : 0);
        if (k < 0.04) return;
        if (k < 0.2) {
          // Between light and shade there are only dots.
          const [ax, ay] = rock.at(v, u + d + (block.q - block.p) * speck(j, seed + block.id) * 0.7);
          if (u + d < row[i] && eye.near(ax, ay, 1)) hatch(ctx, ax, ay, ax + c * eye.px * 1.4, ay + s * eye.px * 1.4, w * 1.1);
          return;
        }
        const across = (v - block.a) / (block.b - block.a);
        const long = Math.min((Math.min(block.q, far) - u) * clamp(0.35 + 0.75 * k) * (1 - 0.45 * across), order * 14) * (0.8 + 0.3 * speck(j, seed + block.id));
        const [ax, ay] = rock.at(v, u + d);
        if (!eye.near(ax + (long * c) / 2, ay + (long * s) / 2, long)) return;
        hatch(ctx, ax, ay, ax + long * (c - s * block.turn), ay + long * (s + c * block.turn), w * (0.55 + 0.6 * clamp(k)), 0.02);
      });
    }
  }
  if (!cracks) return;
  const inside = (v, u) => {
    const j = Math.round(v / gap);
    const row = rows.get(j);
    if (!row) return false;
    const here = u + drops.get(j);
    let n = 0;
    for (const at of row) if (at < here) n++;
    return n % 2 === 1;
  };
  const joints = (block, busy = 0.5) => {
    if (block.b < a || block.a > b || block.q < p || block.p > q) return;
    const ledge = rock.high(block);
    const r = ledge ? block.b - block.a : block.q - block.p;
    if (r * eye.k < 14) return;
    const [mx, my] = rock.at((block.a + block.b) / 2, (block.p + block.q) / 2 + rock.drop((block.a + block.b) / 2));
    if (!eye.near(mx, my, block.b - block.a + block.q - block.p)) return;
    const [one, two] = rock.halves(block);
    const luck = speck(block.id, seed + 0.75);
    joints(one, busy * 0.6 + luck * 0.4);
    joints(two, busy * 0.6 + (1 - luck) * 0.4);
    if (luck * 0.4 + busy * 0.6 > cracks || r > rock.longest) return;
    // Long ones are only drawn in part, and lightly.
    const w = (ledge ? 0.95 : 0.7) * eye.px * eye.see(r, 14, 40);
    const line = [];
    const n = 2 ** Math.ceil(Math.log2((r * eye.k) / 9));
    const part = mix(1, 0.45 + 0.3 * luck, eye.see(r, 60, 130));
    const from = (1 - part) * speck(block.id, seed + 0.25);
    for (let i = 0; i <= n; i++) {
      const t = from + (part * i) / n;
      const [v, u] = ledge ? [mix(block.a, block.b, t), one.q] : [one.b, mix(block.p, block.q, t)];
      if (inside(v, u)) line.push(...rock.at(v, u + rock.drop(v)));
      else if (line.length) break;
    }
    if (line.length < 6) return;
    const ends = [line[0], line[1], line[line.length - 2], line[line.length - 1]];
    edge(ctx, ledge ? { line, at: evenly(line) } : crag(ends, block.id + seed, eye, { much: 0.4, lean: bed, steep: 1.4 }), w, { taper: 0.8 });
  };
  joints(rock.root);
}

// Where a line that goes down or up is at some height.
export function level(line, y) {
  for (let i = 2; i < line.length; i += 2) {
    const [a, b] = [line[i - 1], line[i + 1]];
    if ((y >= a && y <= b) || (y >= b && y <= a)) return mix(line[i - 2], line[i], (y - a) / (b - a || 1));
  }
  return line[line[1] < line[line.length - 1] === y > line[1] ? line.length - 2 : 0];
}

// Part of a line of crags.
export function part(rib, from, to) {
  const out = [...on(rib, from)];
  for (let i = 0; i < rib.at.length; i++) if (rib.at[i] > from && rib.at[i] < to) out.push(rib.line[2 * i], rib.line[2 * i + 1]);
  out.push(...on(rib, to));
  return out;
}

// The shape between a line and where it would be if it were moved, more in the
// middle than at its ends. The far side is as broken as the rock.
export function side(rib, dx, dy, seed, eye, { from = 0.1, to = 0.98, uneven = 0.6, steps = 10, lean = 1 } = {}) {
  const far = [];
  for (let j = steps; j >= 0; j--) {
    const t = j / steps;
    const [a, b] = on(rib, t);
    const r = Math.sin(Math.PI * mix(from, to, t)) * (1 - uneven / 2 + uneven * speck(j, seed));
    far.push(a + dx * r, b + dy * r);
  }
  return [...rib.line, ...crag(far, seed + 1, eye, { much: 0.55, lean, steep: lean + 1.15 }).line];
}

export const outline = (ctx, shape) => {
  trace(ctx, shape);
  ctx.closePath();
};

// A boulder, with its shadow on the ground.
export function boulder(ctx, a, b, k, seed, pal, eye) {
  const seen = eye.see(k, 3.5, 9);
  const top = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    const push = 1 + (speck(i, seed) - 0.5) * 0.24 * seen * (i % 5 ? 1 : 0);
    top.push(a + (-p - 0.4 * q + r) * k * push, b - 1.5 * q * k * push);
  }
  const rib = crag(top, seed, eye, { much: 0.5 * seen, least: 4 });
  const low = [a + k * 0.55, b + k * 0.16 * seen, a - k * 0.3, b + k * 0.2 * seen];
  ctx.beginPath();
  outline(ctx, [...rib.line, ...low]);
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, rib, 0.42 * eye.pen, { taper: 0.4, weigh: 0.5 * seen });
  swell(ctx, [a + k, b, ...low, a - k, b], 0.3 * eye.pen * seen, { taper: 0.6 });
  // The face away from the light, and what it throws on the ground.
  const [cx, cy] = on(rib, 0.42);
  flick(ctx, cx, cy, a + k * 0.12, b + k * 0.02, 0.32 * eye.pen * seen, 0.1);
  for (const [t, id, w] of comb(k * 1.6, 2.4, eye)) {
    const [sx, sy] = on(rib, 0.42 + 0.56 * t);
    const long = k * (0.62 - 0.4 * t) * (0.7 + 0.5 * speck(id, seed + 2));
    flick(ctx, sx, sy, sx - long * 0.12, Math.min(b + k * 0.1, sy + long), eye.px * 0.6 * seen * w);
  }
  for (let i = 0; i < 4; i++) flick(ctx, a + k * (0.35 + 0.1 * i), b + k * (0.1 + 0.09 * i), a + k * (1.7 - 0.22 * i), b + k * (0.08 + 0.09 * i), eye.px * 0.7 * seen);
  ctx.fill();
}

// Blades of grass.
export function turf(ctx, a, b, tall, seed, eye) {
  const n = 3 + Math.floor(speck(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const long = tall * (0.65 + 0.5 * speck(seed, i + 2)) * (1 - 0.7 * Math.abs(t));
    hatch(ctx, a + t * tall * 0.5, b, a + t * tall * 1.5, b - long, eye.px * 0.65, t * 0.3);
  }
}

// Loose stones. First their dark bodies are laid down, then the side of each
// that is in the light. On large ones the dark side opens up into strokes.
export function stones(ctx, list, pal, eye) {
  const corner = (id, r, j, k = 1) => {
    const angle = Math.PI * (1.04 - j * 0.27 + 0.2 * (speck(id, j) - 0.5));
    const reach = r * k * (0.7 + 0.6 * speck(id, j + 9));
    // Slabs lie flat, and others stand on end.
    const tall = 0.4 + 0.75 * speck(id, 20);
    return [Math.cos(angle) * reach * (1.3 - 0.4 * tall), (j ? -Math.sin(angle) * tall : 0.12) * reach];
  };
  const large = list.filter(([, , r]) => r * eye.k > 2.6);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const [a, b, r, id] of list) {
    if (r * eye.k <= 2.6) {
      hatch(ctx, a, b, a + r * (id % 2 ? 1.2 : 0.6), b + r * 1.6, Math.min(r * 1.1, eye.px * 0.95));
      continue;
    }
    const line = [];
    for (let j = 0; j <= 4; j++) line.push(...corner(id, r, j));
    outline(ctx, [...line, r * 0.35, r * 0.26].map((v, i) => v + (i % 2 ? b : a)));
    // What it throws on the ground.
    const open = eye.see(r, 4, 9);
    if (open) lash(ctx, a - r * 0.2, b + r * 0.22, a + r * 1.7, b + r * 0.18, Math.min(r * 0.2, eye.px * 1.4) * open, 0.03);
  }
  ctx.fill();
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  for (const [a, b, r, id] of large) {
    const open = eye.see(r, 6, 11);
    const w = Math.min(0.3, (eye.px * 0.8) / r);
    const line = [];
    for (let j = 0; j <= 4; j++) {
      const [c, d] = corner(id, r, j, j < 2 ? 1 - w * 0.45 : 1 - w);
      const dark = j > 2 ? 1 - open : 0;
      line.push(a + mix(c, r * (j > 3 ? 0.2 : 0.3), dark * 0.85), b + d - r * w * 0.4);
    }
    outline(ctx, [...line, a + r * mix(0.1, 0.34, open), b + r * (0.24 - w)]);
  }
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const [a, b, r, id] of large) {
    const open = eye.see(r, 6, 11);
    if (!open) continue;
    const [[c, d], [e, g]] = [corner(id, r, 2), corner(id, r, 4)];
    for (const [t, , w] of comb(r, 2.4, eye)) hatch(ctx, a + mix(c, e, t) * 0.96, b + mix(d, g, t * t) * 0.96, a + mix(c * 0.6, e * 0.7, t), b + r * (0.05 + 0.12 * t), eye.px * 0.85 * open * w);
  }
  ctx.fill();
}

// Turns a small figure, given from its feet up and looking right, into places on
// the map.
export const place = (x, y, way, size) => (list) => list.map((v, i) => (i % 2 ? y - v * size : x + v * way * size));

// A way into the dark.
export function opening(ctx, line, pal) {
  ctx.fillStyle = black(pal);
  ctx.beginPath();
  outline(ctx, line);
  ctx.fill();
}

// Fills a figure with paper and draws around it.
export function figure(ctx, line, width, pal, fill = pal.land) {
  ctx.beginPath();
  outline(ctx, line);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, { line: [...line, line[0], line[1]], at: evenly([...line, 0, 0]) }, width, { taper: 0, weigh: 0.35, turn: -1 });
}

// A block with its corners worn off, dark on one side and scarred all over.
export function block(ctx, [a, b, c, d, e, f, g, h], dark, seed, pal, eye) {
  const line = [];
  const corners = [[a, b], [c, d], [e, f], [g, h]];
  for (const [i, [p, q]] of corners.entries()) {
    for (const [u, v] of [corners[(i + 3) % 4], corners[(i + 1) % 4]]) {
      const k = (0.05 + 0.06 * speck(i, seed)) / (Math.hypot(u - p, v - q) || 1);
      line.push(mix(p, u, k), mix(q, v, k));
    }
  }
  figure(ctx, line, 0.34 * eye.pen, pal, pal.card);
  for (const [t, id, w] of comb(Math.hypot(g - e, h - f), 2.4, eye)) {
    const k = dark * (0.3 + 0.7 * speck(id, seed + 1));
    const [p, q] = [mix(e, g, t), mix(f, h, t)];
    hatch(ctx, p, q, mix(p, mix(c, a, t), k), mix(q, mix(d, b, t), k), eye.px * 0.9 * w);
  }
  for (let i = 0; i < 4; i++) {
    const [s, t] = [0.14 + 0.5 * speck(i, seed + 2), 0.16 + 0.66 * speck(i, seed + 3)];
    const [p, q] = [mix(mix(a, g, s), mix(c, e, s), t), mix(mix(b, h, s), mix(d, f, s), t)];
    lash(ctx, p, q, p + 0.05 + 0.09 * speck(i, seed + 4), q + 0.08 * (speck(i, seed + 5) - 0.3), Math.min(0.02, eye.px * 0.7), 0.2);
  }
  ctx.fill();
}

// Draws a small thing as soon as it is large enough to be seen.
export function show(ctx, size, eye, draw) {
  ctx.globalAlpha = eye.see(size, 6, 9);
  if (ctx.globalAlpha) draw();
  ctx.globalAlpha = 1;
}

// A stone that somebody set up long ago.
export function menhir(ctx, x, y, wide, tall, seed, pal, eye) {
  const lean = (speck(seed, 1) - 0.5) * 0.16 * tall;
  const line = [x - wide * 0.5, y, x - wide * 0.52 + lean * 0.5, y - tall * 0.5, x - wide * 0.36 + lean, y - tall * 0.96, x + wide * 0.12 + lean, y - tall, x + wide * 0.4 + lean, y - tall * 0.9, x + wide * 0.52 + lean * 0.4, y - tall * 0.45, x + wide * 0.5, y];
  const rib = crag(line, seed, eye, { much: 0.3, least: 5 });
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, rib.line);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, rib, 0.5 * eye.pen, { taper: 0.2, weigh: 0.45 });
  // Its dark side, some cracks, and grass that nobody cuts.
  for (const [t, id, w] of comb(tall, 3.4, eye)) {
    const [a, b] = on(rib, mix(0.62, 0.99, t));
    const long = wide * (0.22 + 0.42 * drift(id * 2, seed + 2));
    flick(ctx, a, b, a - long, b + long * 0.35, eye.px * 0.85 * w);
  }
  for (let i = 0; i < 3; i++) {
    const [a, b] = [x + wide * (speck(i, seed + 3) * 0.5 - 0.35) + lean * 0.5, y - tall * (0.25 + 0.6 * speck(i, seed + 4))];
    lash(ctx, a, b, a + wide * 0.14, b + tall * 0.13, eye.px * 0.8, 0.2);
  }
  for (let i = 0; i < 4; i++) turf(ctx, x + wide * (i * 0.34 - 0.5), y + 0.06, 0.3 + 0.2 * speck(i, seed + 5), seed + i, eye);
  for (let i = 0; i < 4; i++) flick(ctx, x + wide * (0.4 + 0.1 * i), y + 0.05 + 0.07 * i, x + wide * (0.6 + 0.1 * i) + tall * 0.32, y + 0.08 + 0.07 * i, eye.px * 0.9);
  ctx.fill();
}
