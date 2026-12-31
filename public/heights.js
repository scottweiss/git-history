// Mountains and hills: the code. A mountain is one large file.

import { dice } from './noise.js';
import { down, flick, lash, shaky, smooth, speck, spread, stroke, swell, trace } from './pen.js';
import { tree } from './woods.js';

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// The dark of a cave is ink by day, but by moonlight the ink shines, and the
// dark is the bare sheet.
const moonlit = (pal) => pal.paint === 'screen';
const black = (pal) => (moonlit(pal) ? pal.sheet : pal.ink);
const white = (pal) => (moonlit(pal) ? pal.ink : pal.card);

// A value that wanders between 0 and 1, the same at the same place.
const drift = (t, seed) => mix(speck(Math.floor(t), seed), speck(Math.floor(t) + 1, seed), t - Math.floor(t));

// Breaks a line into crags. At a corner the rock falls first and then steps
// out, or steps out first and then falls, so its edges run along the beds and
// joints of the stone, and here and there a small slab stays whole. What is too
// small to see stays straight, and a closer look only adds corners. `at` tells
// how far down the plain line a point is.
function crag(plain, seed, eye, { much = 0.4, lean = 0, steep = 1.35, least = 7, calm = 0 } = {}) {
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

const evenly = (line) => Array.from({ length: line.length / 2 }, (_, i) => i / (line.length / 2 - 1));

// The spot some way down a line of crags.
function on({ line, at }, t) {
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
function comb(long, pixels, eye) {
  const gap = eye.gap(pixels);
  const fresh = young(gap, pixels, eye);
  const out = [];
  for (let j = 1; j * gap < long; j++) if (j % 2 === 0 || fresh > 0.1) out.push([(j * gap) / long, j * gap, j % 2 ? fresh : 1]);
  return out;
}

// Whether a line, or anything at most that far from it, is on the piece of map
// that is drawn.
function shows(line, room, { box }) {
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

const length = (line) => {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2) sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return sum;
};

// The pen's `flick`, left open. A fill closes every shape by itself, and to close
// thousands of them one by one takes a browser longer than all the rest.
function hatch(ctx, ax, ay, bx, by, width, bend = 0) {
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
function edge(ctx, { line, at }, width, { taper = 0.5, from = 0.25, weigh = 0, turn = 1 } = {}) {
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
class Rock {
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
function spans(shape, { x, y, c, s, from: least, to: most }, gap, rows = new Map()) {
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
const sorted = (rows) => {
  for (const row of rows.values()) if (row.length > 2 || row[0] > row[1]) row.sort((a, b) => a - b);
  return rows;
};
// What two sets of spans have in common.
const both = (one, two) => {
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
function shade(ctx, rock, rows, gap, { px = 2.8, wide = 0.75, tone, cracks = 0.6, first = 0.2 }, eye) {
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

// The tip of a mountain is seldom right above its middle.
const lean = (luck) => (luck - 0.45) * 0.16;

// Where the smoke of a burning mountain comes from: the middle of its rim.
export const vent = ({ x, y, w, h, seed }) => [x + w * lean(dice(seed)()), y - h + w * 0.07];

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
  const snow = !fire && w > 40 ? 0.26 + 0.08 * roll() : 0;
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
  // Lava winds down from the mouth.
  const streams = !fire ? [] : [[-0.06, 0.5, -0.1], [0.055, 0.74, 0.13], [0.0, 0.42, 0.015], [0.075, 0.36, 0.17]].map(([dx, k, away]) => {
    const line = [];
    const turn = roll() * 6;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      line.push(tip + dx * w + away * w * t ** 1.3 + Math.sin(turn + t * 9) * w * 0.013 * Math.min(1, t * 4), top + mouth * 1.1 + h * k * t);
    }
    return line;
  });
  return { tip, top, l, r, mouth, west, east, ridge, snow, rays, spurs, ticks, drift, stones, streams };
}

// Where a line that goes down or up is at some height.
function level(line, y) {
  for (let i = 2; i < line.length; i += 2) {
    const [a, b] = [line[i - 1], line[i + 1]];
    if ((y >= a && y <= b) || (y >= b && y <= a)) return mix(line[i - 2], line[i], (y - a) / (b - a || 1));
  }
  return line[line[1] < line[line.length - 1] === y > line[1] ? line.length - 2 : 0];
}

// Part of a line of crags.
function part(rib, from, to) {
  const out = [...on(rib, from)];
  for (let i = 0; i < rib.at.length; i++) if (rib.at[i] > from && rib.at[i] < to) out.push(rib.line[2 * i], rib.line[2 * i + 1]);
  out.push(...on(rib, to));
  return out;
}
const back = (line) => {
  const out = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
  return out;
};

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
function ribs({ x, y, w, h, seed, west, ridge, spurs }) {
  const roll = dice(seed + 101);
  const out = [];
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
      if (i > 1 && out.some((rib) => meets(rib.line, ...line.slice(-2), a, b))) break;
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
  const many = 3 + Math.round(w / 18);
  for (let i = 0; i < many; i++) {
    const t = 0.12 + (0.74 * (i + 0.2 + 0.6 * roll())) / many;
    const [sx, sy] = down(west, 1 - t);
    add(sx + w * 0.004, sy, 1.55 + 0.25 * roll(), Math.min((y - sy) * 0.8, h * (0.16 + 0.2 * roll())), 1);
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

// The shape between a line and where it would be if it were moved, more in the
// middle than at its ends. The far side is as broken as the rock.
function side(rib, dx, dy, seed, eye, { from = 0.1, to = 0.98, uneven = 0.6, steps = 10, lean = 1 } = {}) {
  const far = [];
  for (let j = steps; j >= 0; j--) {
    const t = j / steps;
    const [a, b] = on(rib, t);
    const r = Math.sin(Math.PI * mix(from, to, t)) * (1 - uneven / 2 + uneven * speck(j, seed));
    far.push(a + dx * r, b + dy * r);
  }
  return [...rib.line, ...crag(far, seed + 1, eye, { much: 0.55, lean, steep: lean + 1.15 }).line];
}

const outline = (ctx, shape) => {
  trace(ctx, shape);
  ctx.closePath();
};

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

// A boulder, with its shadow on the ground.
function boulder(ctx, a, b, k, seed, pal, eye) {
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
function turf(ctx, a, b, tall, seed, eye) {
  const n = 3 + Math.floor(speck(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const long = tall * (0.65 + 0.5 * speck(seed, i + 2)) * (1 - 0.7 * Math.abs(t));
    hatch(ctx, a + t * tall * 0.5, b, a + t * tall * 1.5, b - long, eye.px * 0.65, t * 0.3);
  }
}

// Loose stones. First their dark bodies are laid down, then the side of each
// that is in the light. On large ones the dark side opens up into strokes.
function stones(ctx, list, pal, eye) {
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

// Rubble that came down a gully in a fan, the largest stones farthest.
function scree(list, ax, ay, long, lean, seed, eye) {
  if (!eye.near(ax, ay + long / 2, long)) return;
  const n = Math.round(long * long * 1.7);
  for (let i = 0; i < n; i++) {
    const t = Math.sqrt(0.02 + 0.98 * spread(i));
    // They lie in streaks, as they ran.
    const streak = Math.floor(speck(i, seed) * 9);
    const across = ((streak + 0.5 + (speck(i, seed + 1) - 0.5) * (0.3 + 0.9 * t) + 0.5 * Math.sin(t * 5 + streak)) / 9 - 0.5) * (0.1 + 0.85 * t);
    const luck = speck(i, seed + 2);
    const r = 0.05 + 0.05 * t + 0.5 * t * luck ** 14;
    const seen = eye.see(r, 0.8, 1.6);
    if (!seen) continue;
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
    const seen = eye.see(size, 6, 20);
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
function flows({ w, seed, near, tip, mouth, east, streams }) {
  const wide = w * 0.032;
  const inside = (a, b) => mix(a, Math.min(a, level(east, b) - wide * 1.2), near);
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
    for (const [color, wide, count, options] of [[pal.blood, 0.032, 30, { taper: 0.85, from: 0.6 }], [HOT, 0.013, 20, { taper: 0.95, from: 0.5 }]]) {
      ctx.fillStyle = color;
      for (const line of m.streams) stroke(ctx, line.slice(0, count), w * wide, options);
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
      if (!seen || !eye.near(a, b, r * 6)) continue;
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

// Turns a small figure, given from its feet up and looking right, into places on
// the map.
const place = (x, y, way, size) => (list) => list.map((v, i) => (i % 2 ? y - v * size : x + v * way * size));

// A way into the dark.
function opening(ctx, line, pal) {
  ctx.fillStyle = black(pal);
  ctx.beginPath();
  outline(ctx, line);
  ctx.fill();
}

// Fills a figure with paper and draws around it.
function figure(ctx, line, width, pal, fill = pal.land) {
  ctx.beginPath();
  outline(ctx, line);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, { line: [...line, line[0], line[1]], at: evenly([...line, 0, 0]) }, width, { taper: 0, weigh: 0.35, turn: -1 });
}

function goat(ctx, x, y, way, pal, eye) {
  const at = place(x, y, way, 1);
  const thin = 0.3 * eye.pen;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const leg of [[0.25, 0.4, 0.31, 0], [0.15, 0.36, 0.13, 0.03], [-0.32, 0.45, -0.24, 0.2, -0.33, 0], [-0.24, 0.4, -0.15, 0.2, -0.19, 0.02]]) swell(ctx, at(leg), 0.075, { taper: 0.4 });
  ctx.fill();
  figure(ctx, at([-0.36, 0.56, -0.1, 0.57, 0.16, 0.64, 0.28, 0.8, 0.36, 0.88, 0.47, 0.81, 0.58, 0.69, 0.51, 0.64, 0.38, 0.64, 0.34, 0.42, 0.18, 0.31, -0.1, 0.33, -0.28, 0.32, -0.4, 0.44]), thin, pal);
  // Horns, a beard, a tail, and shade under the belly.
  for (const [a, b, c, d, wide, bend] of [[0.36, 0.87, 0.1, 1, 0.06, 0.25], [0.51, 0.64, 0.47, 0.5, 0.05, 0], [-0.36, 0.55, -0.46, 0.63, 0.06, 0], [-0.2, 0.44, -0.24, 0.34, 0.03, 0], [-0.08, 0.42, -0.12, 0.34, 0.03, 0], [0.04, 0.42, 0, 0.33, 0.03, 0], [0.16, 0.44, 0.12, 0.33, 0.03, 0]]) flick(ctx, ...at([a, b, c, d]), wide, bend * way);
  ctx.fill();
}

// A heap of flat stones that shows the way.
function cairn(ctx, x, y, seed, pal, eye) {
  let high = 0;
  for (let i = 0; i < 6; i++) {
    const luck = speck(i, seed);
    const [r, tall] = [0.5 - 0.07 * i, 0.16 + 0.08 * luck];
    const at = place(x + (luck - 0.5) * 0.14, y - high, 1, 1);
    figure(ctx, at([-r, 0.03, -r * 0.9, tall * 0.8, -r * 0.2, tall * 1.05, r * 0.7, tall, r, tall * 0.45, r * 0.8, 0]), 0.28 * eye.pen, pal);
    for (let j = 0; j < 4; j++) flick(ctx, ...at([r * (0.9 - 0.2 * j), tall * 0.7, r * (0.8 - 0.2 * j), 0.02]), 0.03);
    ctx.fill();
    high += tall * 0.93;
  }
}

// A pine that the west wind has bent for a hundred years.
function pine(ctx, x, y, seed, pal, eye) {
  const at = place(x, y, 1, 0.9 + 0.35 * speck(seed, 1));
  const trunk = at([-0.05, -0.1, 0.05, 0.5, 0.3, 1.1, 0.42, 1.7, 0.8, 2.3]);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  swell(ctx, smooth(trunk), 0.2, { taper: 0.75, from: 0.45 });
  for (const [a, b, c, d] of [[0.28, 1.05, 1, 1.35], [0.36, 1.4, -0.25, 1.62], [0.45, 1.75, 1.35, 2.05], [-0.05, 0, -0.4, -0.12], [0, 0, 0.35, -0.1]]) flick(ctx, ...at([a, b, c, d]), 0.08, 0.1);
  ctx.fill();
  // The needles lie in flat clouds, dark below.
  for (const [i, [a, b, r]] of [[1.15, 1.35, 0.45], [-0.3, 1.66, 0.4], [1.4, 2.05, 0.5], [0.85, 2.42, 0.6]].entries()) {
    const cloud = [];
    for (let j = 0; j < 12; j++) {
      const angle = (j / 12) * Math.PI * 2;
      const k = r * (0.85 + 0.35 * speck(i * 12 + j, seed));
      cloud.push(a + Math.cos(angle) * k, b + Math.max(-0.12, Math.sin(angle) * k * 0.45));
    }
    figure(ctx, at(smooth([...cloud, cloud[0], cloud[1]])), 0.26 * eye.pen, pal);
    for (let j = 0; j < 13; j++) {
      const [c, luck] = [a - r * 0.8 + (r * 1.7 * j) / 12, speck(i * 20 + j, seed + 1)];
      flick(ctx, ...at([c, b - 0.1, c + 0.06, b - 0.08 + r * (0.12 + 0.35 * luck) * (0.6 + (0.8 * j) / 12)]), 0.055);
    }
    ctx.fill();
  }
}

// An old man in a cloak, on his way over the mountains.
function wanderer(ctx, x, y, way, pal, eye) {
  const at = place(x, y, way, 1);
  figure(ctx, at([-0.24, 0, -0.2, 0.4, -0.12, 0.74, 0, 0.84, 0.1, 0.74, 0.12, 0.5, 0.16, 0.2, 0.18, 0]), 0.28 * eye.pen, pal);
  for (let i = 0; i < 5; i++) flick(ctx, ...at([-0.1 + 0.03 * i, 0.7 - 0.05 * i, -0.2 + 0.05 * i, 0.03]), 0.04);
  flick(ctx, ...at([0.02, 0.56, 0.27, 0.6]), 0.09);
  lash(ctx, ...at([0.32, 0, 0.26, 1.12]), 0.045);
  lash(ctx, ...at([-0.22, 0.88, 0.22, 0.9]), 0.07);
  outline(ctx, at([-0.12, 0.89, -0.1, 1.22, 0.1, 0.89]));
  ctx.fill();
}

// A hut of stones with its back to the rock, and somebody at home.
function hut(ctx, x, y, seed, pal, eye) {
  const at = place(x, y, 1, 1);
  const thin = 0.32 * eye.pen;
  figure(ctx, at([-1, 0, -0.95, 1, 0.9, 1, 0.95, 0.02]), thin, pal, pal.card);
  for (let i = 0; i < 18; i++) {
    const [a, b] = [-0.85 + 1.65 * speck(i, seed), 0.1 + 0.8 * speck(i, seed + 1)];
    if (a < -0.15 || a > 0.4) lash(ctx, ...at([a, b, a + 0.2, b + 0.02]), 0.025);
  }
  for (let i = 0; i < 9; i++) flick(ctx, ...at([0.56 + 0.04 * i, 0.98, 0.54 + 0.04 * i, 0.98 - 0.09 * i - 0.1]), 0.028);
  ctx.fill();
  opening(ctx, at([-0.12, 0, -0.12, 0.62, 0.12, 0.72, 0.34, 0.62, 0.34, 0]), pal);
  figure(ctx, at([-1.2, 0.88, -0.78, 1.72, 0.7, 1.76, 1.16, 0.86, 0.05, 0.95]), thin, pal, pal.red);
  for (let i = 0; i < 12; i++) flick(ctx, ...at([-0.66 + 0.115 * i, 1.68, -1 + 0.172 * i, 0.98]), 0.03);
  outline(ctx, at([0.3, 1.6, 0.3, 2.05, 0.55, 2.05, 0.55, 1.6]));
  ctx.fill();
  // Smoke.
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  swell(ctx, smooth(at([0.42, 2.12, 0.5, 2.5, 0.34, 2.85, 0.62, 3.25, 0.5, 3.7, 0.95, 4.2]), 2), 0.07, { taper: 0.8, from: 0.4 });
  ctx.fill();
}

// A hole that goes who knows how deep. Now and then something looks out.
function cave(ctx, x, y, seed, pal, eye) {
  const r = 0.8 + 0.5 * speck(seed, 2);
  const at = place(x, y, 1, r);
  const rock = { much: 0.5, least: 5 };
  const mouth = crag(at([-0.85, 0, -0.95, 0.5, -0.6, 1.1, -0.05, 1.4, 0.5, 1.2, 0.86, 0.6, 0.8, 0]), seed, eye, rock);
  const brow = crag(at([-1.7, 0.1, -1.35, 0.95, -0.95, 1.5, -0.1, 1.8, 0.7, 1.62, 1.2, 1.1, 1.5, 0]), seed + 1, eye, rock);
  ctx.beginPath();
  outline(ctx, brow.line);
  ctx.fillStyle = pal.land;
  ctx.fill();
  opening(ctx, mouth.line, pal);
  // The rock hangs over it and is dark below its brow.
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, mouth, 0.3 * eye.pen, { taper: 0.4 });
  edge(ctx, brow, 0.42 * eye.pen, { taper: 0.6, weigh: 0.4 });
  for (let i = 0; i < 26; i++) {
    const t = 0.06 + (0.88 * (i + 0.6 * speck(i, seed + 2))) / 26;
    const [a, b] = on(brow, t);
    const [c, d] = on(mouth, t);
    const k = (0.3 + 0.6 * speck(Math.floor(i / 4), seed + 7)) * (0.7 + 0.4 * speck(i, seed + 8)) * (0.6 + 0.5 * t);
    flick(ctx, a, b, mix(a, c, k), mix(b, d, k), eye.px * 0.85);
  }
  ctx.fill();
  stones(ctx, Array.from({ length: 8 }, (_, i) => [x + r * (2.6 * speck(i, seed + 3) - 1.3), y + r * (0.12 + 0.3 * speck(i, seed + 4)), 0.1 + 0.14 * speck(i, seed + 5), seed + i]), pal, eye);
  if (speck(seed, 3) > 0.35) return;
  ctx.fillStyle = white(pal);
  ctx.beginPath();
  for (const a of [0.12, 0.32]) lash(ctx, ...at([a, 0.52, a + 0.12, 0.55]), 0.06, 0.2);
  ctx.fill();
}

// A door that dwarves have cut into the rock, with steps up to it.
function door(ctx, x, y, pal, eye) {
  const at = place(x, y, 1, 1);
  const thin = 0.3 * eye.pen;
  for (let i = 0; i < 3; i++) {
    const [r, b] = [1.1 - 0.16 * i, 0.17 * i];
    figure(ctx, at([-r, b, -r, b + 0.17, r, b + 0.17, r, b]), thin, pal);
    ctx.fill();
  }
  figure(ctx, at([-0.78, 0.5, -0.78, 1.9, -0.45, 2.3, 0, 2.48, 0.45, 2.3, 0.78, 1.9, 0.78, 0.5]), thin * 1.2, pal, pal.card);
  for (const a of [-0.62, 0.62]) for (const k of [-0.05, 0.05]) lash(ctx, ...at([a + k, 0.55, a + k, 1.85]), 0.025);
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.14 + 0.12 * i);
    flick(ctx, ...at([Math.cos(angle) * 0.52, 1.72 + Math.sin(angle) * 0.46, Math.cos(angle) * 0.74, 1.72 + Math.sin(angle) * 0.7]), 0.03);
  }
  ctx.fill();
  opening(ctx, at([-0.45, 0.5, -0.45, 1.65, -0.28, 1.95, 0, 2.08, 0.28, 1.95, 0.45, 1.65, 0.45, 0.5]), pal);
  ctx.fillStyle = white(pal);
  ctx.beginPath();
  lash(ctx, ...at([0, 0.56, 0, 1.98]), 0.03);
  for (const a of [-0.1, 0.1]) lash(ctx, ...at([a, 1.1, a, 1.24]), 0.05);
  ctx.fill();
}

function eagle(ctx, x, y, size, turn, pal) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (list) => {
    const out = [];
    for (let i = 0; i < list.length; i += 2) out.push(x + (list[i] * c + list[i + 1] * s) * size, y + (list[i] * s - list[i + 1] * c) * size);
    return out;
  };
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const k of [-1, 1]) {
    outline(ctx, at([0.03 * k, 0.12, 0.22 * k, 0.22, 0.48 * k, 0.26, 0.62 * k, 0.2, 0.5 * k, 0.1, 0.28 * k, 0.02, 0.05 * k, -0.06]));
    // The long feathers at the end of a wing stand apart.
    for (let i = 0; i < 4; i++) flick(ctx, ...at([(0.46 + 0.02 * i) * k, 0.22 - 0.03 * i, (0.82 - 0.05 * i) * k, 0.3 - 0.11 * i]), 0.055 * size);
  }
  outline(ctx, at([-0.06, 0.1, -0.03, 0.22, 0.03, 0.27, 0.05, 0.2, 0.06, 0.08, 0.04, -0.14, 0.12, -0.32, -0.12, -0.32, -0.04, -0.14]));
  ctx.fill();
}

// A thread of water that falls from ledge to ledge.
function waterfall(ctx, x, y, long, seed, pal, eye) {
  let sx = x;
  let from = y;
  for (let i = 0; i < 3; i++) {
    const to = from + long * (0.24 + 0.18 * speck(i, seed));
    const wide = 0.2 + 0.07 * i;
    const lean = 0.35 * speck(i, seed + 1);
    // The rock behind it is wet and dark, the water bright.
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let j = 0; j < 9; j++) {
      const [t, luck] = [(j + 0.5) / 9, speck(i * 9 + j, seed + 2)];
      const [a, b] = [sx + lean * t, mix(from, to, t)];
      if (luck < 0.75) flick(ctx, a + wide, b, a + wide + 0.25 + 0.4 * luck, b + 0.3 + 0.5 * luck, eye.px * 0.9);
      if (luck > 0.45) flick(ctx, a - wide, b, a - wide - 0.12, b + 0.35 + 0.4 * luck, eye.px * 0.7);
    }
    lash(ctx, sx - wide * 2.6, from + 0.04, sx + wide * 1.2, from, eye.px * 1.3, -0.05);
    ctx.fill();
    ctx.fillStyle = pal.land;
    ctx.beginPath();
    outline(ctx, [sx - wide * 0.7, from, sx + wide * 0.7, from, sx + lean + wide * 1.3, to, sx + lean - wide * 1.3, to]);
    ctx.fill();
    ctx.fillStyle = pal.river;
    ctx.beginPath();
    for (let j = 0; j < 5; j++) {
      const a = (j / 4 - 0.5) * wide * 1.7;
      const [p, q] = [0.12 * speck(i * 9 + j, seed + 3), 0.8 + 0.2 * speck(i * 9 + j, seed + 4)];
      const line = [];
      for (let k = 0; k <= 5; k++) {
        const t = mix(p, q, k / 5);
        line.push(sx + a * (0.7 + 0.6 * t) + lean * t + (speck(i * 40 + j * 7 + k, seed + 5) - 0.5) * 0.07, mix(from, to, t));
      }
      swell(ctx, line, eye.px * (j % 4 ? 0.6 : 1), { taper: 0.6 });
    }
    // Spray where it strikes.
    for (let j = 0; j < 12; j++) {
      const [a, b] = [sx + lean + (speck(j, seed + 6 + i) - 0.5) * wide * 6, to - speck(j, seed + 9 + i) ** 2 * 0.5];
      flick(ctx, a, b, a + eye.px, b + eye.px, eye.px);
    }
    lash(ctx, sx + lean - wide * 2.4, to + 0.05, sx + lean + wide * 2.6, to + 0.1, eye.px * 1.2, -0.06);
    ctx.fill();
    sx += lean + (speck(i, seed + 12) - 0.35) * 0.5;
    from = to;
  }
}

// A rope bridge over a gully, with a board missing.
function bridge(ctx, ax, ay, bx, by, seed, pal, eye) {
  const sag = (bx - ax) * 0.13;
  const rope = (up, t) => [mix(ax, bx, t), mix(ay, by, t) + sag * 4 * t * (1 - t) - up * (0.75 + 0.25 * Math.abs(2 * t - 1))];
  const line = (up) => Array.from({ length: 13 }, (_, i) => rope(up, i / 12)).flat();
  ctx.beginPath();
  outline(ctx, [...line(0.75), ...back(line(-0.12))]);
  ctx.fillStyle = pal.land;
  ctx.globalAlpha *= 0.75;
  ctx.fill();
  ctx.globalAlpha /= 0.75;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const up of [0.72, 0.04]) swell(ctx, line(up), 0.07, { taper: 0.2 });
  const boards = Math.round((bx - ax) / 0.3);
  const gone = 2 + Math.floor(speck(seed, 4) * (boards - 4));
  for (let i = 0; i <= boards; i++) {
    const t = i / boards;
    const [a, b] = rope(0, t);
    if (i !== gone) flick(ctx, a - 0.09, b + 0.02, a + 0.13, b + 0.1, 0.12);
    if (i % 2 === 0) lash(ctx, a, b, ...rope(0.72, t), 0.03);
  }
  for (const [a, b] of [[ax, ay], [bx, by]]) for (const k of [-0.05, 0.13]) swell(ctx, [a + k, b + 0.2 + k, a + k * 0.9, b - 0.4 + k, a + k * 0.7, b - 0.98 + k], 0.11, { taper: 0.25 });
  ctx.fill();
}

// What only those find who come close, and how many in a hundred there are of
// each. Most mountains have nothing but stone.
const FINDS = { goat: 20, pine: 14, cairn: 10, wanderer: 8, hut: 6, cave: 13, door: 6, eagles: 11, waterfall: 7, bridge: 5 };
function find(seed) {
  if (speck(seed, 700) > 0.42) return null;
  let left = speck(seed, 702) * 100;
  return Object.keys(FINDS).find((what) => (left -= FINDS[what]) < 0);
}

// Draws a small thing as soon as it is large enough to be seen.
function show(ctx, size, eye, draw) {
  ctx.globalAlpha = eye.see(size, 6, 9);
  if (ctx.globalAlpha) draw();
  ctx.globalAlpha = 1;
}

function finds(ctx, m, pal, eye) {
  const { x, y, w, h, seed, west, ridge, rock, gap } = m;
  const luck = (i) => speck(seed, 700 + i);
  const what = find(seed);
  // A ledge on the bright side, wide enough to stand on.
  const ledge = (up, across, wide, draw) => {
    const sy = y - h * up;
    const [a, b] = [level(west, sy) + wide * 0.8, level(ridge, sy) - wide];
    const sx = mix(a, Math.max(a, b), across);
    if (!eye.near(sx, sy, wide * 2 + 4)) return;
    show(ctx, wide * 0.6, eye, () => {
      const lip = crag([sx - wide / 2, sy - 0.05, sx + wide * 0.1, sy + 0.08, sx + wide / 2, sy], seed + 600, eye, { much: 0.4 });
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      edge(ctx, lip, 0.5 * eye.pen, { taper: 0.7, weigh: 0.4 });
      shade(ctx, rock, sorted(spans(side(lip, wide * 0.12, wide * 0.5, seed + 601, eye), rock, gap)), gap, { wide: 0.95, tone: 0.9, cracks: 0.4 }, eye);
      ctx.fill();
      draw(sx, sy);
    });
  };
  const foot = (across, size, draw) => {
    const [sx, sy] = [mix(x - w * 0.36, x - w * 0.02, across), y - h * 0.035 - size * 0.2];
    if (eye.near(sx, sy, size * 3)) show(ctx, size * 0.5, eye, () => draw(sx, sy));
  };
  const way = luck(1) < 0.5 ? 1 : -1;
  if (what === 'goat') ledge(0.24 + 0.34 * luck(3), luck(4), 2.6, (a, b) => {
    goat(ctx, a - 0.35, b, way, pal, eye);
    if (luck(5) < 0.4) goat(ctx, a + 0.75, b + 0.04, -way, pal, eye);
  });
  else if (what === 'pine') ledge(0.2 + 0.4 * luck(3), luck(4), 1.9, (a, b) => pine(ctx, a, b, seed + 610, pal, eye));
  else if (what === 'cairn') ledge(0.2 + 0.4 * luck(3), luck(4), 1.7, (a, b) => cairn(ctx, a, b, seed + 611, pal, eye));
  else if (what === 'wanderer') ledge(0.18 + 0.25 * luck(3), luck(4), 2.2, (a, b) => wanderer(ctx, a, b, way, pal, eye));
  else if (what === 'hut') ledge(0.17 + 0.18 * luck(3), luck(4), 3.4, (a, b) => hut(ctx, a, b, seed + 612, pal, eye));
  else if (what === 'cave') foot(luck(3), 2.2, (a, b) => cave(ctx, a, b, seed + 613, pal, eye));
  else if (what === 'door') foot(luck(3), 2.4, (a, b) => door(ctx, a, b, pal, eye));
  else if (what === 'waterfall') {
    const from = y - h * (0.42 + 0.12 * luck(3));
    const sx = level(ridge, from) - w * 0.05;
    if (eye.near(sx, from + h * 0.15, h * 0.3)) show(ctx, 3, eye, () => waterfall(ctx, sx, from, h * (0.2 + 0.08 * luck(4)), seed + 614, pal, eye));
  } else if (what === 'bridge') {
    const sy = y - h * (0.4 + 0.1 * luck(3));
    const [a, b] = [level(m.spurs[0], sy), level(ridge, sy)];
    if (b - a > 3 && b - a < 12 && eye.near(a, sy, 12)) show(ctx, 3, eye, () => bridge(ctx, a, sy + 0.2, b + 0.1, sy, seed + 615, pal, eye));
  }
}

// Eagles that circle the summit.
function eagles(ctx, { w, h, tip, top, seed }, pal, eye) {
  const luck = (i) => speck(seed, 700 + i);
  show(ctx, 1.6, eye, () => {
    for (let i = 0; i < 1 + Math.round(luck(3)); i++) eagle(ctx, tip - w * (0.16 + 0.1 * luck(4 + i)) - i * 2.4, top + h * (0.04 + 0.12 * luck(6 + i)) + i * 1.6, 1.15 - 0.25 * i, (luck(8 + i) - 0.5) * 0.9, pal);
  });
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
  const count = 3 + Math.round(w / 9);
  const crest = {
    west: towers(rocky(it.west, 1, 0.36, { steep: -1.3 }), { seed: seed + 130, count, tall: w * 0.04, long: length(it.west) }, eye),
    east: towers(rocky(it.east, 2, 0.36, { steep: 1.3 }), { seed: seed + 131, count, tall: w * 0.042, long: length(it.east), dark: true }, eye),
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
    shown: eye.see(h, 60, 130),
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

// The side away from the light. Every third ray that leaves the ridge is a rib
// with a bright side of its own, and the shade is deepest above it and right
// under the ridge.
function darkside(ctx, m, pal, eye) {
  const { y, w, h, seed, near, shown, rock, gap, dark, cap, rocky } = m;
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
  if (shown) {
    const face = spans(dark, rock, gap);
    if (cap) spans(cap.dark, rock, gap, face);
    const open = spans(dark, rock, gap);
    for (const shape of bright) spans(shape, rock, gap, open);
    shade(ctx, rock, both(sorted(face), sorted(open)), gap, { wide: 0.7 * shown, tone: 0.3, first: 0, cracks: 0.45 }, eye);
    const deep = [side(m.crest.ridge, c * w * 0.13, s * w * 0.13, seed + 9, eye, { from: 0.12, to: 0.92, uneven: 0.9, steps: 24 })];
    for (const { i, line } of ribs) deep.push(side(line, s * w * 0.06, -c * w * 0.06, seed + 70 + i / 3, eye, { from: 0.05, to: 0.95 }));
    for (const shape of deep) shade(ctx, rock, both(sorted(spans(shape, rock, gap)), face), gap, { wide: 0.95 * shown, tone: 0.75, cracks: 0 }, eye);
  }
  ctx.fill();
}

// The side in the light. It stays open, but for the ribs that come down it with
// their shade on the right, and a few cracks.
function brightside(ctx, m, pal, eye) {
  const { w, h, seed, near, shown, rock, gap, crest, rocky } = m;
  const lit = near ? [] : [{ line: rocky(m.spurs[0], 200, 0), seen: 1, deep: 0 }];
  for (const [i, rib] of near ? ribs(m).entries() : []) {
    const seen = i ? eye.see(rib.long, 26, 60) : 1;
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
    const face = sorted(spans([...part(crest.west, 0.12, 1), ...crest.ridge.line], rock, gap));
    shade(ctx, rock, face, gap, { wide: 0.6 * shown, tone: -0.12, first: 0, cracks: 0.27 }, eye);
    for (const { shape, long } of lit) shade(ctx, rock, both(sorted(spans(shape, rock, gap)), face), gap, { wide: 0.8 * eye.see(long, 40, 90), tone: 0.6, cracks: 0.3 }, eye);
  }
  const crack = (a, b, dx, id, options) => {
    edge(ctx, rocky([a, b, a + dx, b + h * 0.09], id, 0.6), mix(0.45, 0.32, near) * eye.pen, { taper: 0.75, ...options });
    dry(ctx, m);
  };
  for (let i = 1; i < 5; i++) crack(...down(m.spurs[0], i / 5), w * 0.05, 300 + i, { from: 0.5 });
  for (const [i, [a, b]] of m.ticks.entries()) crack(a, b, -w * 0.05, 310 + i);
  ctx.fill();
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
  shade(ctx, rock, sorted(spans(cap.dark, rock, gap)), gap, { wide: 0.55 * shown, tone: 0.06, first: 0.4, cracks: 0.15 }, eye);
  shade(ctx, rock, sorted(spans(cap.light, rock, gap)), gap, { wide: 0.6 * shown, tone: -0.2, first: 0, cracks: 0.14 }, eye);
  for (let i = 0; i < 26; i++) {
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
    if (eye.near(p, q, 1) && p > level(west.line, q)) hatch(ctx, p, q, p + eye.px * 1.2, q + eye.px * 0.7, eye.px);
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

// The ridge and the crests, drawn last and strongest.
function skyline(ctx, m, pal, eye) {
  const { w, seed, near, bed, crest: { west, east, ridge } } = m;
  const { pen } = eye;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, ridge, 0.75 * pen, { taper: 0.6, weigh: 0.5 * near });
  dry(ctx, m);
  edge(ctx, west, 1.05 * pen, { taper: 0.5, from: 0.1, weigh: 0.5 * near, turn: -1 });
  dry(ctx, m);
  edge(ctx, east, 1.35 * pen, { taper: 0.5, from: 0.3, weigh: 0.5 * near });
  if (near) {
    clefts(ctx, west, { seed: seed + 120, count: 18, long: w * 0.045, bed }, eye);
    clefts(ctx, east, { seed: seed + 121, count: 18, long: w * 0.05, dark: true, bed }, eye);
  }
  ctx.fill();
}

// Where the mountain meets the land: scree below the gullies, grass and stones.
function foot(ctx, m, pal, eye) {
  const { y, w, h, l, r, seed, fire, near, fx, fy } = m;
  if (near) {
    const list = [];
    scree(list, fx - w * 0.01, fy - h * 0.04, h * 0.2, 1.62, seed + 40, eye);
    scree(list, mix(fx, r, 0.4), y - h * 0.14, h * 0.16, 1.4, seed + 42, eye);
    scree(list, mix(l, fx, 0.62), y - h * 0.24, h * 0.27, 1.8, seed + 44, eye);
    scree(list, mix(l, fx, 0.26), y - h * 0.15, h * 0.16, 1.8, seed + 45, eye);
    stones(ctx, list, pal, eye);
    const seen = eye.see(1.1, 7, 14);
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let i = 0; seen && i < (fire ? 9 : 26); i++) {
      const [t, luck] = [speck(i, seed + 46), speck(i, seed + 47)];
      const [a, b] = [l + w * t, y + w * (0.055 * Math.sin(Math.PI * t) + 0.03 * (luck - 0.7))];
      if (eye.near(a, b, 2)) turf(ctx, a, b, (0.7 + 0.5 * speck(i, seed + 48)) * seen, seed + i * 3, eye);
    }
    ctx.fill();
  }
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
  const it = { ...f, ...bones(f), near: eye.see(f.w, 46, 110) };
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
}

// A sheep: a woolly cloud on four short legs, with a dark face.
function sheep(ctx, x, y, way, seed, pal, eye) {
  const at = place(x, y, way, 0.92);
  const grazing = speck(seed, 1) < 0.65;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const a of [-0.24, -0.15, 0.13, 0.22]) swell(ctx, at([a, 0.24, a + 0.02, 0]), 0.06, { taper: 0.3 });
  ctx.fill();
  const wool = [];
  for (let i = 0; i <= 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const k = 1 + (i % 2 ? 0.1 : -0.04);
    wool.push(-0.02 + Math.cos(angle) * 0.36 * k, 0.4 + Math.sin(angle) * 0.22 * k);
  }
  figure(ctx, at(wool), 0.26 * eye.pen, pal);
  const [a, b] = grazing ? [0.4, 0.16] : [0.44, 0.54];
  outline(ctx, at([a - 0.13, b + 0.12, a - 0.02, b + 0.13, a + 0.09, b - 0.02, a + 0.06, b - 0.09, a - 0.04, b - 0.05]));
  flick(ctx, ...at([a - 0.09, b + 0.11, a - 0.19, b + 0.05]), 0.06);
  for (let i = 0; i < 6; i++) flick(ctx, ...at([-0.3 + 0.1 * i, 0.27 + 0.1 * speck(i, seed + 2), -0.22 + 0.1 * i, 0.22 + 0.1 * speck(i, seed + 2)]), 0.035, 0.3);
  ctx.fill();
}

// A bush or a small tree in a hedge, dark on the right.
function bush(ctx, x, y, r, seed, pal, eye) {
  const crown = [];
  for (let i = 0; i <= 9; i++) {
    const angle = Math.PI * (1.08 - (1.16 * i) / 9);
    const k = r * (0.86 + 0.26 * speck(i, seed));
    crown.push(x + Math.cos(angle) * k, y - r * 0.12 - Math.sin(angle) * k);
  }
  ctx.beginPath();
  outline(ctx, crown);
  ctx.fillStyle = pal.land;
  ctx.fill();
  // The dark half of it.
  const [a, b] = on({ line: crown, at: evenly(crown) }, 0.45);
  ctx.beginPath();
  outline(ctx, [a, b, x + r * 0.05, y - r * 0.5, x - r * 0.25, y, ...back(part({ line: crown, at: evenly(crown) }, 0.45, 1))]);
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 2; i < crown.length; i += 2) lash(ctx, crown[i - 2], crown[i - 1], crown[i], crown[i + 1], eye.pen * (0.2 + 0.12 * (i / crown.length)), 0.3);
  const n = Math.min(22, Math.ceil((r * eye.k) / 1.1));
  for (let i = 0; i < n; i++) {
    const [u, v] = [spread(i) * 1.7 - 0.8, 0.12 + 0.75 * speck(i, seed + 1)];
    if (u * u + v * v > 0.72 || u * 0.8 - v * 0.6 < -0.35) continue;
    const k = r * (0.13 + 0.06 * speck(i, seed + 2));
    lash(ctx, x + u * r - k, y - v * r, x + u * r + k, y - v * r, eye.px * 0.9, 0.45);
  }
  for (let i = 0; i < 4; i++) flick(ctx, x + r * (0.05 + 0.25 * i), y - r * 0.02, x + r * (0.75 + 0.27 * i), y + r * (0.06 + 0.04 * i), eye.px * 0.9);
  ctx.fill();
}

const ease = (t) => t * t * (3 - 2 * t);

// The form of a hill. `back` is its outline, and `at` the spot `q` of the way
// down from there to its foot, as water would run. From afar it is a plain arc.
// The more `real` it gets, the more softly it runs out into the land, if there is
// `room` for that before the shore, and it has a shoulder on one side.
function form({ x, y, r, h, seed = 0, real = 0, room = Infinity }) {
  const luck = (i) => speck(seed, 60 + i);
  const most = Math.max(0, (room - 2) / r - 1);
  const [left, right] = [Math.min(most, 0.42 + 0.3 * luck(1)), Math.min(most, 0.5 + 0.35 * luck(2))];
  const [place, size] = [luck(3) < 0.5 ? 0.26 + 0.08 * luck(4) : 0.66 + 0.08 * luck(4), 0.05 + 0.1 * luck(5)];
  const back = (t) => {
    const p = 1 - t;
    const [m, n] = [clamp(1 - t / 0.4), clamp(1 - p / 0.4)];
    const side = t ** 3 + 1.5 * p * t * t - 1.8 * p * p * t - p ** 3;
    const up = 3.75 * p * p * t + 3.9 * p * t * t;
    const worn = 0.07 * (drift(t * 5, seed + 1) - 0.5) + 0.025 * (drift(t * 21, seed + 2) - 0.5);
    const lump = size * Math.max(0, 1 - ((t - place) / 0.16) ** 2) ** 2;
    return [
      x + r * (side + real * (right * n * n - left * m * m)),
      y - h * (up * (1 - real * ease(m)) * (1 - real * ease(n)) + real * Math.sin(Math.PI * t) * (worn + lump)) + r * 0.08 * t ** 3,
    ];
  };
  const at = (t, q) => {
    const [a, b] = back(t);
    const low = y + r * (0.08 * t + 0.15 * Math.sin(Math.PI * t));
    const out = 0.34 * r * clamp((t - 0.24) * 5, -1, 1) * Math.min(1, (t < 0.3 ? t : 1 - t) * 3.2);
    return [a + out * q * (1.5 - 0.5 * q), mix(b, low, q)];
  };
  return { x, y, r, h, room, back, at };
}

// The back of a hill. The pen touches the paper softly at one foot, leans on it
// where the light is lost, and lifts off again before the other.
function crest(ctx, land, width, seed, real = 1) {
  const [left, right] = [[], []];
  const lift = 0.14 + 0.2 * speck(seed, 26);
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const [[ax, ay], [x, y], [bx, by]] = [land.back(Math.max(0, t - 0.01)), land.back(t), land.back(Math.min(1, t + 0.01))];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const lean = Math.sin(Math.PI * t) ** 0.55 * (0.5 + 0.95 * t) * (Math.abs(t - lift) < 0.025 ? 0.25 : 1);
    const w = (width / 2) * mix(1, lean, real);
    left.push(x + ((by - ay) / long) * w, y - ((bx - ax) / long) * w);
    right.push(x - ((by - ay) / long) * w, y + ((bx - ax) / long) * w);
  }
  outline(ctx, [...left, ...back(right)]);
}

// Strokes down the dark side, the way hills are engraved: broad where they leave
// the back of the hill and thin where they end, and a second row at the foot.
function hachures(ctx, land, seed, eye, { from = 0.36, wide = 1, deep = 1 } = {}) {
  const { r, at } = land;
  const fall = (t, a, b, w) => {
    const [[ax, ay], [mx, my], [bx, by]] = [at(t, a), at(t, (a + b) / 2), at(t, b)];
    if (!eye.near(mx, my, r)) return;
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [px, py] = [(-(by - ay) / long) * w * 0.5, ((bx - ax) / long) * w * 0.5];
    const [cx, cy] = [2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2];
    ctx.moveTo(ax + px, ay + py);
    ctx.quadraticCurveTo(cx + px * 0.7, cy + py * 0.7, bx, by);
    ctx.quadraticCurveTo(cx - px * 0.7, cy - py * 0.7, ax - px, ay - py);
  };
  for (const [t, id, grown] of comb(r * 1.3, 1.7, eye)) {
    if (t < from || t > 0.97) continue;
    const luck = speck(id, seed + 11);
    const dark = clamp((t - from) * 2.6) * clamp((1 - t) * 9) * (0.55 + 0.6 * drift(id * 0.9, seed + 10)) * deep;
    const w = eye.px * wide * grown;
    const end = (0.16 + 0.5 * dark) * (0.65 + 0.6 * luck);
    if (dark > 0.06) fall(t, 0.01 + 0.05 * speck(id, seed + 12), end, w * (0.6 + 0.7 * dark));
    const low = clamp((t - from - 0.14) * 2.6) * (0.4 + 0.8 * drift(id * 0.7, seed + 13)) * deep;
    const start = Math.max(end + 0.06, 0.55 + 0.14 * drift(id * 0.8, seed + 14));
    if (low > 0.14 && start < 0.84) fall(t + 0.12 / r, start, Math.min(0.97, start + low * (0.28 + 0.16 * luck)), w * (0.5 + 0.5 * low));
  }
}

// A thin wash over the dark side, twice where it is darkest.
function veil(ctx, { back, at }, seed, near, pal) {
  ctx.fillStyle = pal.shade;
  ctx.globalAlpha = 0.42 * near;
  for (const from of [0.5, 0.68]) {
    const hem = [];
    for (let i = 0; i <= 7; i++) hem.push(...at(from + 0.2 * (drift(i * 0.9, seed + 16 + from) - 0.5) + 0.06 * (i / 7), 1 - i / 7));
    const line = smooth(hem, 2);
    for (let i = 1; i <= 8; i++) line.push(...back(mix(from + 0.06, 1, i / 8)));
    for (let i = 1; i < 8; i++) line.push(...at(mix(1, from, i / 8), 1));
    ctx.beginPath();
    outline(ctx, line);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Sheep have trodden narrow steps along the bright side, and between them grass
// stands in tufts.
function walks(ctx, { r, at }, seed, eye) {
  const n = Math.round(6 + r * 2.2);
  for (let i = 0; i < n; i++) {
    const [t, q] = [0.06 + 0.5 * spread(i), 0.16 + 0.78 * speck(i, seed + 20)];
    const long = (0.04 + 0.12 * speck(i, seed + 21)) * (0.5 + q * 0.6);
    const seen = eye.see(long * r * 2, 7, 16);
    if (!seen) continue;
    const [a, b] = at(t, q);
    if (!eye.near(a, b, r)) continue;
    const [c, d] = at(Math.min(0.8, t + long), q + 0.02);
    lash(ctx, a, b, c, d, eye.px * 0.7 * seen, 0.07);
    if (i % 3 === 0) turf(ctx, ...at(t + long * speck(i, seed + 22), q - 0.02), (0.22 + 0.2 * speck(i, seed + 23)) * seen, seed + i * 5, eye);
  }
  // Short blades, that lean with the slope.
  const m = Math.round(r * 9);
  const seen = eye.see(0.16, 1.4, 3);
  for (let i = 0; seen && i < m; i++) {
    const [t, q] = [0.05 + 0.62 * spread(i), 0.08 + 0.86 * speck(i, seed + 27)];
    // They grow in patches.
    if (drift(t * 9 + 40 * Math.floor(q * 5), seed + 28) < 0.52) continue;
    const [a, b] = at(t, q);
    const tall = 0.1 + 0.12 * speck(i, seed + 29);
    if (eye.near(a, b, 1)) hatch(ctx, a, b, a + tall * (0.75 * speck(i, seed + 30) - 0.2), b - tall, eye.px * 0.7 * seen);
  }
}

function flock(ctx, { r, at }, seed, pal, eye) {
  const n = 2 + Math.floor(speck(seed, 30) * Math.min(5, r * 0.8));
  const [t, q] = [0.2 + 0.2 * speck(seed, 31), 0.45 + 0.25 * speck(seed, 32)];
  const spots = [];
  for (let i = 0; i < n; i++) spots.push([...at(t + (0.62 * (spread(i) - 0.5) + 0.08 * speck(i, seed + 33)) * Math.min(1, 6 / r), clamp(q + 0.5 * (speck(i, seed + 34) - 0.5), 0.16, 0.95)), i]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [a, b, i] of spots) sheep(ctx, a, b, speck(i, seed + 35) < 0.5 ? 1 : -1, seed + 36 + i, pal, eye);
}

// A path worn into the turf, up to the top.
function track(ctx, { at }, seed, pal, eye) {
  const [left, right, middle] = [[], [], []];
  const turn = 6 * speck(seed, 40);
  for (let i = 0; i <= 16; i++) {
    const s = i / 16;
    const [a, b] = at(0.3 + 0.12 * speck(seed, 41) + 0.17 * Math.sin(turn + s * 6.5) * (1 - 0.5 * s), 1.06 - s * 1.04);
    const wide = 0.3 * (1 - s) ** 0.7 + 0.07;
    middle.push(a, b);
    left.push(a - wide, b + 0.04);
    right.push(a + wide, b - 0.02);
  }
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, [...smooth(left), ...back(smooth(right))]);
  ctx.fill();
  ctx.fillStyle = pal.road;
  ctx.beginPath();
  for (const [k, line] of [smooth(left), smooth(right)].entries()) {
    const rib = { line, at: evenly(line) };
    for (let i = 0; i < 12; i++) {
      const [from, luck] = [(i + 0.3 * speck(i, seed + 42 + k)) / 12, speck(i, seed + 44 + k)];
      if (luck > 0.15) swell(ctx, part(rib, from, Math.min(1, from + 0.05 + 0.04 * luck)), eye.px * 0.95, { taper: 0.6 });
    }
  }
  ctx.fill();
}

// A hedge over the hill, with a gap where the gate was.
function hedge(ctx, { r, at }, seed, pal, eye) {
  const [from, to] = [0.12 + 0.2 * speck(seed, 50), 0.34 + 0.24 * speck(seed, 51)];
  const n = Math.round(r * 1.9);
  const gate = 2 + Math.floor(speck(seed, 52) * (n - 4));
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const [a, b] = at(mix(to, from, s) + 0.03 * Math.sin(s * 7), 0.03 + 0.94 * s ** 1.15);
    const size = (0.3 + 0.32 * s) * (0.8 + 0.5 * speck(i, seed + 53));
    if (i !== gate) bush(ctx, a, b + size * 0.2, size, seed + 60 + i, pal, eye);
  }
}

function thorns(ctx, { at }, seed, pal, eye) {
  const n = 1 + Math.floor(speck(seed, 70) * 3);
  for (let i = 0; i < n; i++) {
    const [a, b] = at(0.14 + 0.75 * speck(i, seed + 71), 0.1 + 0.75 * speck(i, seed + 72));
    bush(ctx, a, b, 0.5 + 0.5 * speck(i, seed + 73), seed + 74 + i, pal, eye);
  }
}

// Bare rock where the turf has slipped.
function outcrop(ctx, { at }, seed, pal, eye) {
  const [t, q] = [0.3 + 0.4 * speck(seed, 80), 0.25 + 0.45 * speck(seed, 81)];
  const n = 2 + Math.floor(speck(seed, 82) * 3);
  const spots = [];
  for (let i = 0; i < n; i++) spots.push([...at(t + 0.2 * (speck(i, seed + 83) - 0.5), q + 0.24 * (speck(i, seed + 84) - 0.5)), (0.5 + 0.75 * speck(i, seed + 85)) * (i ? 0.7 : 1), seed + 86 + i]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [a, b, k, id] of spots) boulder(ctx, a, b, k, id, pal, eye);
}

function rabbit(ctx, x, y, way, pal, eye) {
  const at = place(x, y, way, 1.15);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  flick(ctx, ...at([0.1, 0.27, 0, 0.5]), 0.07, 0.1 * way);
  flick(ctx, ...at([0.13, 0.28, 0.11, 0.52]), 0.06);
  ctx.fill();
  figure(ctx, smooth(at([-0.2, 0, -0.24, 0.12, -0.14, 0.24, 0, 0.23, 0.08, 0.31, 0.19, 0.28, 0.22, 0.2, 0.12, 0.14, 0.13, 0, -0.04, 0.01])), 0.22 * eye.pen, pal);
  lash(ctx, ...at([-0.26, 0.06, -0.2, 0.13]), 0.05);
  lash(ctx, ...at([-0.1, 0.02, -0.02, 0.14]), 0.025, -0.4 * way);
  ctx.fill();
}

// Rabbits live here.
function burrows(ctx, { at }, seed, pal, eye) {
  const [t, q] = [0.3 + 0.2 * speck(seed, 90), 0.5 + 0.2 * speck(seed, 91)];
  for (let i = 0; i < 3; i++) {
    const [a, b] = at(t + 0.5 * (spread(i) - 0.4), q + 0.5 * (speck(i, seed + 92) - 0.5));
    const k = 0.2 + 0.08 * speck(i, seed + 93);
    opening(ctx, smooth([a - k, b + k * 0.1, a - k * 0.75, b - k * 0.55, a, b - k * 0.8, a + k * 0.75, b - k * 0.5, a + k * 0.9, b + k * 0.05, a, b + k * 0.2]), pal);
    // Turf hangs over the hole, and loose earth lies before it.
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let j = 0; j < 7; j++) flick(ctx, a + k * (0.4 * j - 1.2), b - k * 0.55, a + k * (0.42 * j - 1.35), b - k * (1.05 + 0.5 * speck(j, seed + 94 + i)), eye.px * 0.8);
    for (let j = 0; j < 9; j++) {
      const [e, g] = [a + k * (2.8 * speck(j, seed + 97 + i) - 1.4), b + k * (0.35 + 0.9 * speck(j, seed + 100 + i))];
      flick(ctx, e, g, e + eye.px * 1.4, g + eye.px * 0.6, eye.px * 0.9);
    }
    ctx.fill();
    if (speck(i, seed + 95) < 0.55) rabbit(ctx, a + k * 3, b + k * 0.9, speck(i, seed + 96) < 0.5 ? 1 : -1, pal, eye);
  }
}

// A stone that somebody set up long ago.
function menhir(ctx, x, y, wide, tall, seed, pal, eye) {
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

// The grave of a king whose name is lost, with a door of three stones.
function barrow(ctx, x, y, seed, pal, eye) {
  const [r, h] = [1.9, 1.35];
  const mound = form({ x, y, r, h });
  const line = [];
  for (let i = 0; i <= 14; i++) line.push(...mound.back(i / 14));
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, line);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, { line, at: evenly(line) }, 0.42 * eye.pen, { taper: 0.4, weigh: 0.3 });
  hachures(ctx, mound, seed, eye, { from: 0.45, wide: 0.85 });
  ctx.fill();
  const at = place(x - 0.35, y + 0.12, 1, 1);
  opening(ctx, at([-0.36, 0, -0.36, 0.72, 0.36, 0.72, 0.36, 0]), pal);
  for (const stone of [[-0.58, 0, -0.6, 0.72, -0.34, 0.74, -0.32, 0], [0.32, 0, 0.34, 0.72, 0.6, 0.7, 0.62, 0], [-0.8, 0.7, -0.76, 0.98, 0.1, 1.04, 0.82, 0.94, 0.8, 0.68]]) {
    figure(ctx, at(stone), 0.32 * eye.pen, pal);
    ctx.fill();
  }
}

// A round door in the side of the hill, a round window, and tea on the fire.
function smial(ctx, x, y, top, seed, pal, eye) {
  const ring = (a, b, r) => Array.from({ length: 21 }, (_, i) => [a + Math.cos((i / 10) * Math.PI) * r, b - Math.sin((i / 10) * Math.PI) * r]).flat();
  const thin = 0.32 * eye.pen;
  figure(ctx, ring(x, y - 0.6, 0.74), thin, pal, pal.card);
  ctx.fill();
  figure(ctx, ring(x, y - 0.6, 0.55), thin, pal, pal.red);
  for (const a of [-0.36, -0.18, 0, 0.18, 0.36]) lash(ctx, x + a, y - 0.6 - Math.sqrt(0.29 - a * a), x + a, y - 0.6 + Math.sqrt(0.29 - a * a), 0.022);
  for (let i = 0; i < 16; i++) {
    const [c, s] = [Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)];
    flick(ctx, x + c * 0.58, y - 0.6 + s * 0.58, x + c * 0.74, y - 0.6 + s * 0.74, 0.03);
  }
  ctx.fill();
  figure(ctx, ring(x + 1.45, y - 0.66, 0.32), thin, pal, pal.card);
  lash(ctx, x + 1.13, y - 0.66, x + 1.77, y - 0.66, 0.03);
  lash(ctx, x + 1.45, y - 0.98, x + 1.45, y - 0.34, 0.03);
  ctx.fill();
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  lash(ctx, x + 0.02, y - 0.6, x + 0.12, y - 0.6, 0.09);
  ctx.fill();
  // Steps, and the chimney on top.
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) lash(ctx, x - 0.5 - 0.08 * i, y + 0.2 + 0.16 * i, x + 0.5 + 0.02 * i, y + 0.2 + 0.16 * i, eye.px * 1.2, 0.05);
  for (let i = 0; i < 6; i++) turf(ctx, x + (i < 3 ? -1.6 + 0.35 * i : 0.4 + 0.36 * i), y + 0.12, 0.28, seed + i, eye);
  ctx.fill();
  const [a, b] = top;
  figure(ctx, [a - 0.2, b + 0.1, a - 0.18, b - 0.6, a + 0.18, b - 0.6, a + 0.2, b + 0.1], thin, pal, pal.card);
  ctx.fill();
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  swell(ctx, smooth([a, b - 0.7, a + 0.1, b - 1.1, a - 0.08, b - 1.5, a + 0.24, b - 2, a + 0.2, b - 2.4], 2), 0.07, { taper: 0.8, from: 0.4 });
  ctx.fill();
}

// What there is on a hill for those who come close.
function pasture(ctx, land, seed, near, lone, pal, eye) {
  const { x, y, r, h, room, at } = land;
  const luck = (i) => speck(seed, 800 + i);
  veil(ctx, land, seed, near, pal);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  hachures(ctx, land, seed, eye, { wide: near });
  walks(ctx, land, seed, eye);
  // Its shadow lies on the ground.
  for (const [t, id, grown] of comb(r * 0.3, 2.4, eye)) {
    const [a, b] = [x + r * (1.02 - 0.75 * t + 0.1 * speck(id, seed + 15)), y + r * (0.05 + 0.24 * t)];
    const end = Math.min(x + room - 3, a + r * (0.62 - 0.3 * t) * (0.7 + 0.5 * speck(id, seed + 16)));
    if (end > a) lash(ctx, a, b, end, b + r * 0.015, eye.px * 0.75 * near * grown, 0.03);
  }
  ctx.fill();
  // The ground rises once more in front of it.
  let warren = land;
  if (luck(0) < 0.5) {
    const knoll = form({ x: x + r * (luck(1) < 0.5 ? 0.34 : -0.4) + r * 0.2 * (luck(2) - 0.5), y: y + r * 0.13, r: r * (0.5 + 0.14 * luck(3)), h: h * (0.26 + 0.12 * luck(4)), seed: seed + 7, real: near });
    warren = knoll;
    const line = [];
    for (let i = 0; i <= 16; i++) line.push(...knoll.back(i / 16));
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = near;
    ctx.beginPath();
    outline(ctx, line);
    ctx.fill();
    ctx.globalAlpha = 1;
    veil(ctx, knoll, seed + 7, near, pal);
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    crest(ctx, knoll, 0.42 * eye.pen * near, seed + 7);
    hachures(ctx, knoll, seed + 7, eye, { from: 0.42, wide: 0.85 * near, deep: 0.75 });
    ctx.fill();
  }
  const put = (size, draw, ...more) => show(ctx, size, eye, () => draw(ctx, ...more, pal, eye));
  // Most have one or two of these, some have none.
  const rare = luck(5);
  if (rare < 0.035 && r > 4) return put(1.6, smial, ...at(0.3, 0.72), at(0.52, 0), seed);
  if (rare < 0.07 && r > 4) return put(2, barrow, ...at(0.4, 0.5), seed);
  if (rare < 0.12 && !lone) put(1.4, menhir, ...at(0.45, 0.1), 0.75 + 0.3 * luck(6), 1.8 + 0.9 * luck(7), seed + 8);
  if (luck(8) < 0.15) put(1.2, track, land, seed);
  if (luck(9) < 0.16) put(1.3, hedge, land, seed);
  else if (luck(9) < 0.42) put(1.3, thorns, land, seed);
  if (luck(10) < 0.24) put(1.3, outcrop, land, seed);
  else if (luck(10) < 0.38) put(0.8, burrows, warren, seed);
  if (luck(11) < 0.36) put(1.1, flock, land, seed);
}

// A hill. The closer one looks, the more there is on it.
export function hill(ctx, f, pal, eye) {
  const { x, y, w, kb = 4, seed } = f;
  const { pen } = eye;
  const roll = dice(seed);
  const r = Math.min(9.5, w * 0.42) * (0.7 + 0.12 * Math.log2(1 + kb));
  const h = r * (0.55 + 0.3 * roll());
  const near = eye.see(r, 8.5, 17);
  const land = form({ x, y, r, h, seed, real: near, room: f.inland });
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  if (near) {
    const body = [];
    for (let i = 0; i <= 48; i++) body.push(...land.back(i / 48));
    for (let i = 11; i > 0; i--) body.push(...land.at(i / 12, near));
    outline(ctx, body);
  } else {
    ctx.moveTo(x - r, y);
    ctx.bezierCurveTo(x - r * 0.6, y - h * 1.25, x + r * 0.5, y - h * 1.3, x + r, y + r * 0.08);
  }
  ctx.fillStyle = pal.land;
  ctx.fill();
  if (near) {
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    crest(ctx, land, 0.62 * pen, seed, near);
    ctx.fill();
  } else {
    ctx.lineWidth = 0.62 * pen;
    ctx.stroke();
  }
  const lines = [];
  for (let i = 0; i < 3; i++) {
    const t = 0.42 + i * 0.17;
    const sx = x - r + 2 * r * t;
    const sy = y - h * 0.95 * Math.sin(Math.PI * Math.min(0.95, t)) + r * 0.06;
    lines.push([sx, sy + 0.5, sx + r * 0.16, sy + h * (0.5 - 0.1 * i)]);
  }
  // Grass, and now and then a stone or a tree standing by itself.
  const grass = [];
  for (let i = 0; i < 3; i++) grass.push([x - r + 2.2 * r * roll(), y + r * (0.12 + 0.28 * roll())]);
  const odd = roll();
  if (near) pasture(ctx, land, seed, near, odd < 0.1, pal, eye);
  ctx.lineWidth = mix(0.42, 0.3, near) * pen;
  ctx.beginPath();
  if (near < 1) {
    // These give way to the many strokes on its dark side.
    for (const [i, [a, b, c, d]] of lines.entries()) {
      const t = 0.45 + i * 0.14;
      const [[p, q], [e, g]] = [land.at(t, 0.05), land.at(t, 0.4)];
      ctx.moveTo(mix(a, p, near), mix(b, q, near));
      ctx.lineTo(mix(mix(c, a, near), e, near), mix(mix(d, b, near), g, near));
    }
  }
  const size = mix(1, 0.8, near);
  for (const [a, b] of grass) {
    ctx.moveTo(a, b);
    ctx.lineTo(a - 0.4 * size, b - 1.3 * size);
    ctx.moveTo(a + 0.5, b);
    ctx.lineTo(a + 0.5 + 0.5 * size, b - 1.1 * size);
  }
  ctx.stroke();
  const blades = Array.from({ length: 9 }, (_, j) => eye.see(1.3, 4 + 1.8 * j, 7 + 2.4 * j)).filter((seen) => seen);
  if (blades.length) {
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (const [i, [a, b]] of grass.entries()) {
      for (const [j, seen] of blades.entries()) {
        const [t, luck] = [spread(j), speck(i * 9 + j, seed + 17)];
        flick(ctx, a + 0.02 + 0.46 * t, b + 0.03 * luck, a + mix(-0.7, 1.3, t) + 0.3 * (luck - 0.5), b - (0.35 + 0.75 * luck) * seen, eye.px * 0.75, (t - 0.5) * 0.4);
      }
      if (blades[3]) lash(ctx, a - 0.2, b + 0.05, a + 1, b + 0.08, eye.px * 0.7 * blades[3], 0.04);
    }
    ctx.fill();
  }
  if (odd < 0.07) tree(ctx, { x: x + r * 0.9, y: y + r * 0.2, w: 11, seed, breed: Math.floor(odd * 70) }, pal, eye);
  else if (odd < 0.1) {
    ctx.beginPath();
    for (const [dx, tall] of [[-2.4, 3.6], [0, 4.6], [2.4, 3.4]]) ctx.rect(x + dx - 0.7, y - h * 0.5 - tall, 1.4, tall);
    ctx.lineWidth = 0.42 * pen;
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = 1 - near;
    ctx.fill();
    ctx.stroke();
    // They are as old as the hill, and look it.
    ctx.globalAlpha = near;
    if (near) for (const [i, [dx, tall]] of [[-2.4, 3.6], [0, 4.6], [2.4, 3.4]].entries()) menhir(ctx, x + dx, y - h * 0.5, 1.4, tall, seed + 18 + i, pal, eye);
    ctx.globalAlpha = 1;
  }
}
