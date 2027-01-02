// What lies on the ground between everything else: grass, stones and flowers.
// It is strewn in squares, and each closer look has squares half as large. By
// then what was small has become a drawing, with smaller things around it.

import { AFIELD, YARD } from './beasts.js';
import { between as blend, tone } from './figures.js';
import { dyed, scarecrow as strawman, stand, sunlit, warmth } from './folk.js';
import { CELL, COLS, HIGH, ROWS, WIDE, node } from './grid.js';
import { dice, noise } from './noise.js';
import { TAU } from './numbers.js';
import { down, flick, lash, rough, smooth, speck, spread, swell, trace } from './pen.js';
import { hazel } from './woods.js';

const WIDEST = 22; // the first squares, in map units
const MARGIN = 4; // how far around a picture to look for what may be in the way, in squares
const lush = noise('ground');

// Everything here adds strokes in soft ink to one open path. A path that gets
// long is slow, so it is inked every few strokes.
function ink(ctx) {
  ctx.fill();
  ctx.beginPath();
}

// Covers what lies behind with the color of the paper, or another one. What
// waits to be inked comes first.
function solid(ctx, pal, color, shape, alpha = 1) {
  ink(ctx);
  if (typeof shape === 'function') shape(ctx);
  else trace(ctx, shape);
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  ctx.fillStyle = color;
  ink(ctx);
  ctx.globalAlpha = a;
  ctx.fillStyle = pal.soft;
}

// A line through the points that `at` gives from 0 to 1.
function curve(n, at) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(...at(i / n));
  return out;
}

// The points of a line, given as one number after the other, where `at` puts them.
function corners(at, line) {
  const out = [];
  for (let i = 0; i < line.length; i += 2) out.push(...at(line[i], line[i + 1]));
  return out;
}

const dot = (ctx, x, y, r) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
};

// Calls for strokes along a line, at least so many pixels apart, with where
// they are and how far they have grown. As one comes closer new ones come up
// between the others.
function rungs(long, gap, eye, mark) {
  const n = Math.max(1, (long * eye.k) / (gap * eye.dim));
  const all = 2 ** Math.floor(Math.log2(n));
  const young = n / all - 1;
  for (let i = 0; i <= 2 * all; i++) {
    if (i % 2 === 0) mark(i / (2 * all), 1);
    else if (young > 0.1) mark(i / (2 * all), young);
  }
}

// Blades of grass from one root, bent by the same wind.
function blades(ctx, x, y, h, many, seed, eye, { fan = 0.7, root = 0.22, wind = 0.14, wide = 0.62 } = {}) {
  for (let i = 0; i < many; i++) {
    const side = spread(i) * 2 - 1;
    const k = speck(seed, i);
    const long = h * (1 - 0.45 * Math.abs(side)) * (0.62 + 0.5 * k) * Math.min(1, many - i);
    const a = side * fan + wind + (k - 0.5) * 0.3;
    const foot = x + side * h * root;
    flick(ctx, foot, y + (speck(i, seed) - 0.5) * h * 0.08, foot + Math.sin(a) * long, y - Math.cos(a) * long, wide * eye.pen, side * 0.2 + 0.06);
  }
}

// The shadow of a thing on the ground to its right.
function shadow(ctx, x, y, w, eye) {
  const deep = Math.min(w * 0.14, 0.5);
  rungs(deep, 2.5, eye, (t, grown) => {
    const [v, k] = [y + deep * t, speck(x + t, y)];
    lash(ctx, x - w * (0.24 - 0.5 * t - 0.08 * k), v, x + w * (0.3 + (0.28 - 0.1 * t + 0.2 * (k - 0.5)) * grown), v, 0.36 * eye.pen * grown);
  });
}

// A stone, lit from the left. Its dark face is lined down the slope.
function stone(ctx, { x, y, w, h, seed }, pal, eye, alone = true) {
  const roll = dice(seed);
  const jot = (much) => (roll() - 0.5) * 2 * much;
  const at = (u, v) => [x + (u * w) / 2, y - v * h];
  const top = 0.02 + jot(0.3);
  const worn = roll() < 0.45;
  const near = eye.see(w, 34, 70);
  const bend = (line) => (!eye.see(w, 8) ? line : worn ? smooth(line, eye.see(w, 30) ? 2 : 1) : rough(line, Math.max(w * 0.06, 5 * eye.px), 0.09));
  const west = bend(corners(at, [-1, 0, -0.93 + jot(0.06), 0.38 + jot(0.14), -0.55 + jot(0.14), 0.84 + jot(0.1), top - 0.1, 1]));
  const east = bend(corners(at, [top - 0.1, 1, top + 0.38 + jot(0.1), 0.9 + jot(0.07), 0.86 + jot(0.07), 0.45 + jot(0.14), 1, 0]));
  const ridge = bend(corners(at, [top + 0.24, 0.93, top + 0.3 + jot(0.1), 0.62, top + 0.1 + jot(0.12), 0.32, top + 0.24 + jot(0.1), -0.05]));
  const back = [];
  for (let i = east.length - 2; i >= 0; i -= 2) if (east[i] >= ridge[0]) back.push(east[i], east[i + 1]);
  const bold = 0.55 + 0.45 * eye.see(w, 10, 30);
  if (eye.see(w, 5)) solid(ctx, pal, pal.land, [...west, ...east, ...at(0.5, -0.08), ...at(-0.5, -0.08)]);
  if (eye.see(w, 11, 16)) solid(ctx, pal, pal.shade, [...ridge, ...at(0.6, -0.07), ...back]);
  if (alone) shadow(ctx, x + w * 0.2, y, w * 0.8, eye);
  rungs(h * 1.1, 2.7, eye, (t, grown) => {
    if (t > 0.97) return;
    const k = speck(seed, t * 64);
    const [ax, ay] = down(ridge, t);
    const [bx, by] = down(east, Math.min(1, 0.3 + t * 0.75));
    const far = (0.5 + 0.45 * k) * grown;
    flick(ctx, ax, ay, ax + (bx - ax) * far, ay + (by - ay) * far + w * 0.02, 0.5 * eye.pen * bold, -0.05);
  });
  swell(ctx, west, 0.52 * eye.pen * bold, { taper: 0.6, from: 0.2 });
  swell(ctx, east, 0.85 * eye.pen * bold, { taper: 0.5, from: 0.2 });
  swell(ctx, ridge, 0.42 * eye.pen * bold, { taper: 0.7 });
  lash(ctx, ...at(-0.9, -0.04), ...at(0.5, -0.07), 0.3 * eye.pen, -0.02);
  if (near) {
    // The edge of the upper face, a crack or two, and lichen.
    const mid = down(ridge, 0.3);
    swell(ctx, rough([...mid, ...at(-0.2 + jot(0.1), 0.66), ...at(-0.62, 0.72)], 4 * eye.px, 0.1), 0.3 * eye.pen * near);
    const [cx, cy] = at(-0.75 + jot(0.15), 0.3 + jot(0.15));
    swell(ctx, rough([cx, cy, cx + w * 0.12, cy + h * 0.1, cx + w * 0.2, cy + h * 0.3], 3 * eye.px, 0.2), 0.34 * eye.pen * near);
    const many = 26 * eye.see(w, 40, 200);
    for (let i = 0; i < many; i++) {
      const [u, v] = [-0.8 + 1.1 * speck(seed, i + 300), 0.08 + 0.5 * speck(seed, i + 400)];
      const [a, b] = at(u, v * (1 - 0.3 * Math.abs(u)));
      lash(ctx, a, b, a + eye.px * 1.5, b + eye.px * 0.4, eye.px * 0.9);
    }
  }
  if (!alone || !eye.see(w, 10, 16)) return;
  blades(ctx, x - w * 0.42, y + h * 0.08, Math.min(0.9, h * 0.42), 3 + 3 * eye.see(w, 20, 60), seed + 1, eye, { wide: 0.5 });
  if (seed % 3) blades(ctx, x + w * (0.1 + 0.3 * speck(seed, 5)), y + h * 0.1, Math.min(0.7, h * 0.32), 3 + 3 * eye.see(w, 24, 70), seed + 2, eye, { wide: 0.5 });
}

// Smaller stones lying together, no two heaps alike.
function stones(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 2 + (seed % 4);
  const list = [];
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const s = w * (i ? 0.16 + 0.2 * k : 0.34 + 0.14 * k);
    list.push({ x: x + (((i * 0.618 + speck(seed, 9)) % 1) - 0.5) * w * 0.8, y: y - h * 0.5 * speck(i, seed), w: s, h: s * (0.46 + 0.36 * speck(seed, i + 20)), seed: seed + 7 * i });
  }
  list.sort((a, b) => a.y - b.y);
  for (const m of list) stone(ctx, m, pal, eye);
}

// Stones that travellers have piled up, each of them one.
function cairn(ctx, { x, y, w, h, seed }, pal, eye) {
  shadow(ctx, x + w * 0.1, y, w, eye);
  [[-0.24, 0, 0.5], [0.24, 0.01, 0.52], [0.02, 0.24, 0.5], [-0.12, 0.46, 0.36], [0.14, 0.48, 0.34], [0.01, 0.72, 0.28], [-0.4, -0.05, 0.26], [0.03, -0.06, 0.34], [0.44, -0.04, 0.24]].forEach(([u, v, s], i) => {
    const k = speck(seed, i);
    stone(ctx, { x: x + (u + (k - 0.5) * 0.08) * w, y: y - v * h, w: s * w, h: h * s * (0.52 + 0.16 * k), seed: 3 * (seed + 5 * i) }, pal, eye, false);
  });
}

function pebbles(ctx, { x, y, w, seed }, pal, eye) {
  const many = 5 + (seed % 3);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const r = w * (0.05 + 0.06 * k * k);
    const [a, b] = [x + (spread(i) - 0.5) * w, y + (speck(i, seed) - 0.5) * w * 0.3];
    lash(ctx, a - r, b, a + r, b - r * 0.1, 0.42 * eye.pen, 0.75);
    lash(ctx, a + r, b - r * 0.1, a - r * 0.7, b + r * 0.12, 0.5 * eye.pen, 0.2);
    flick(ctx, a + r * 0.2, b + r * 0.02, a + r * 0.62, b - r * 0.42, 0.6 * eye.pen);
  }
}

// Earth that the sun has cracked into plates.
function cracks(ctx, { x, y, w, h, seed }, pal, eye) {
  const [across, deep] = [9, 7];
  const at = (i, j) => {
    const u = (i + 0.8 * (speck(seed + i, j) - 0.5)) / across - 0.5;
    const v = (j + ((i + j) % 2 ? 0.2 : -0.2) + 0.6 * (speck(seed + j, i + 50) - 0.5)) / deep - 0.5;
    return [x + u * w, y - h / 2 + v * h, 1 - 4 * (u * u + v * v)];
  };
  const size = w / across;
  const fine = 0.5 + 0.5 * eye.see(size, 4, 12);
  const crack = ([ax, ay, a], [bx, by, b]) => {
    const open = Math.min(a, b) - 0.5 * speck(ax, by);
    if (open < 0) return;
    swell(ctx, rough([ax, ay, bx, by], 3 * eye.px, 0.18), (0.4 + 0.5 * open) * eye.pen * fine, { taper: 0.7 });
    // The plates curl up at their edges, and break further.
    const near = eye.see(size, 14, 30);
    if (!near) return;
    lash(ctx, ax + (bx - ax) * 0.2, ay + (by - ay) * 0.2 + size * 0.09, ax + (bx - ax) * 0.8, ay + (by - ay) * 0.8 + size * 0.09, 0.32 * eye.pen * near, 0.08);
    if (speck(bx, ay) < 0.3) swell(ctx, rough([(ax + bx) / 2, (ay + by) / 2, (ax + bx) / 2 + size * 0.22, (ay + by) / 2 + size * 0.2], 3 * eye.px, 0.2), 0.4 * eye.pen * near, { from: 0.5 });
  };
  for (let j = 0; j <= deep; j++) {
    for (let i = 0; i <= across; i++) {
      if (i < across) crack(at(i, j), at(i + 1, j));
      if (j < deep && (i + j) % 2) crack(at(i, j), at(i, j + 1));
    }
  }
}

// Waves that the wind has combed into the sand, side by side.
function ripples(ctx, { x, y, w, h, seed }, pal, eye) {
  const tilt = 0.24 * lush(x / 60 + 12, y / 60); // all over there they lean the same way
  const [a, b] = [speck(seed, 1) * 6, speck(seed, 2) * 6];
  rungs(h, 3.3, eye, (t, grown) => {
    const v = 2 * t - 1;
    const half = (w / 2) * Math.sqrt(1 - v * v) * (0.72 + 0.4 * speck(seed + 3, t * 64));
    const many = 1 + Math.floor(2.7 * speck(seed + 4, t * 64));
    for (let i = 0; i < many; i++) {
      const from = -half + ((2 * half) / many) * (i + 0.24 * speck(seed + i, t * 64));
      const long = ((2 * half) / many) * (0.58 + 0.3 * speck(t * 64, seed + i)) * (0.3 + 0.7 * grown);
      const n = Math.max(3, Math.min(18, Math.ceil((long * eye.k) / 11)));
      const line = curve(n, (k) => {
        const u = from + long * k;
        return [x + u, y - h / 2 + (v * h) / 2 + tilt * u + 0.17 * Math.sin(u * 1.1 + a + 1.3 * v) + 0.07 * Math.sin(u * 2.7 + b + 3 * v)];
      });
      swell(ctx, line, (0.24 + 0.16 * speck(seed + 9, t * 64)) * eye.pen * (0.4 + 0.6 * grown), { taper: 0.9, from: 0.06 });
    }
  });
}

// Rocks that the wind has worn to pillars, each with a hard layer on its head.
function spires(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 2 + (seed % 3);
  const list = Array.from({ length: many }, (_, i) => {
    const k = speck(seed, i);
    return { x: x + (i ? (i % 2 ? 1 : -1) * w * (0.26 + 0.1 * k + 0.05 * i) : w * 0.1 * (k - 0.5)), y: y + h * 0.1 * (speck(i, seed) - 0.6), w: w * (i ? 0.24 + 0.1 * k : 0.34), h: h * (i ? 0.42 + 0.4 * speck(i + 4, seed) : 1), seed: seed + 13 * i };
  });
  for (const m of list.sort((a, b) => a.y - b.y)) spire(ctx, m, pal, eye);
}

function spire(ctx, { x, y, w, h, seed }, pal, eye) {
  const near = eye.see(w, 9, 18);
  // How wide each layer is, from the foot up.
  const layers = 5 + (seed % 3);
  const wide = Array.from({ length: layers }, (_, i) => (i === layers - 1 ? 0.86 + 0.2 * speck(seed, 30) : i === layers - 2 ? 0.44 + 0.1 * speck(seed, 31) : 1.06 - (0.5 * i) / layers + 0.24 * (speck(seed, i + 32) - 0.5)));
  const level = Array.from({ length: layers + 1 }, (_, i) => h * ((i + (i && i < layers ? 0.5 * (speck(seed, i + 40) - 0.5) : 0)) / layers));
  const lean = 0.16 * (speck(seed, 50) - 0.5);
  const edge = (s) => wide.flatMap((k, i) => [[0.9, 0.06], [1.05, 0.5], [0.92, 0.94]].flatMap(([out, t]) => {
    const v = level[i] + (level[i + 1] - level[i]) * t;
    return [x + lean * v + (s * w * k * out) / 2, y - v];
  }));
  const [west, east] = [edge(-1), edge(1)].map((line) => rough(smooth(line, 1), 3 * eye.px, 0.1));
  const all = [...west, ...curve(4, (t) => [west.at(-2) + (east.at(-2) - west.at(-2)) * t, west.at(-1) - 0.1 * h * Math.sin(Math.PI * t) * speck(seed, 51)])];
  for (let i = east.length - 2; i >= 0; i -= 2) all.push(east[i], east[i + 1]);
  solid(ctx, pal, pal.land, all);
  const dark = [];
  for (let i = 0; i < east.length; i += 2) dark.push(east[i] - w * (0.26 + 0.05 * Math.sin(i)), east[i + 1]);
  for (let i = east.length - 2; i >= 0; i -= 2) dark.push(east[i], east[i + 1]);
  solid(ctx, pal, pal.shade, dark, near);
  shadow(ctx, x + w * 0.3, y, w * 1.1, eye);
  rungs(h, 2.5, eye, (t, grown) => {
    const [a, b] = down(east, t);
    const k = speck(seed, t * 64);
    flick(ctx, a, b, a - w * (0.16 + 0.24 * k) * grown, b + w * 0.05, 0.5 * eye.pen, 0.06);
  });
  for (let i = 1; i < layers; i++) {
    const [a, b] = [down(west, i / layers), down(east, i / layers)];
    const k = speck(seed, i + 60);
    swell(ctx, rough([a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05 * w, ...(k < 0.4 ? [] : b)], 4 * eye.px, 0.07), 0.44 * eye.pen, { taper: 0.7 });
  }
  swell(ctx, west, 0.5 * eye.pen, { taper: 0.5, from: 0.2 });
  swell(ctx, all.slice(west.length - 2), 0.8 * eye.pen, { taper: 0.5, from: 0.2 });
}

// Thick leaves with a thorn at the end of each, and every few years a flower that is
// taller than all the rest of it.
function aloe(ctx, { x, y, h, seed }, pal, eye) {
  const near = eye.see(h, 7, 12);
  const many = 9 + (seed % 3);
  shadow(ctx, x + h * 0.15, y, h * 1.1, eye);
  if (seed % 10 < 3) {
    const [a, b] = [x + h * 0.14, y - h * 2.1];
    swell(ctx, [x, y - h * 0.3, x + h * 0.08, y - h * 1.2, a, b], 0.8 * eye.pen, { taper: 0.5, from: 0.4 });
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      lash(ctx, a - h * 0.05 * (1 - t), b + h * 0.75 * (1 - t), a + (i % 2 ? 1 : -1) * h * (0.04 + 0.13 * (1 - t)), b + h * (0.8 * (1 - t) + 0.06), Math.max(0.5 * eye.pen, h * 0.03), 0.2);
    }
  }
  for (let i = 0; i < many; i++) {
    // From the middle to the sides, as the lower ones are in front.
    const a = (i % 2 ? 1 : -1) * 1.42 * (Math.ceil(i / 2) / Math.floor(many / 2)) + 0.16 * (speck(seed, i) - 0.5);
    const long = h * (1.02 - 0.16 * Math.abs(a)) * (0.85 + 0.25 * speck(i, seed));
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const at = (t, side) => {
      const wide = side * long * 0.1 * (1 - t) ** 0.7 * (0.7 + 1.2 * t);
      return [x + s * long * t + c * wide + Math.sign(a) * 0.1 * long * t * t, y - c * long * t + s * wide - 0.16 * long * Math.sin(Math.PI * t * 0.8) * Math.abs(s)];
    };
    const [left, right] = [curve(7, (t) => at(t, -1)), curve(7, (t) => at(1 - t, 1))];
    solid(ctx, pal, pal.card, [...left, ...right], near);
    swell(ctx, left, 0.5 * eye.pen, { taper: 0.4 });
    swell(ctx, right, 0.62 * eye.pen, { taper: 0.4 });
    lash(ctx, ...at(0.12, 0.2), ...at(0.86, 0.1), 0.34 * eye.pen * near, 0.02);
    if (eye.see(h, 18, 30)) for (let t = 0.2; t < 0.9; t += 0.14) for (const side of [-1, 1]) {
      const [p, q] = at(t, side);
      const [e, f] = at(t + 0.06, side * 1.5);
      flick(ctx, p, q, e, f, 0.5 * eye.pen * eye.see(h, 18, 30));
    }
  }
}

// Somebody has come this way, and the wind has not yet taken the prints.
function tracks(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = Math.round(w / 0.5);
  const [a, b] = [speck(seed, 1) * 6, 0.7 + speck(seed, 2)];
  for (let i = 0; i < many; i++) {
    const t = (i + 0.5) / many;
    const grown = Math.min(1, 5 * t, 5 * (1 - t));
    const [p, q] = [x + (t - 0.5) * w, y - h / 2 + 0.36 * h * Math.sin(t * 4.4 * b + a) + (i % 2 ? 0.13 : -0.13)];
    for (const v of [-0.035, 0.035]) lash(ctx, p - 0.1 * grown, q + v, p + 0.1 * grown, q + v - 0.01, Math.max(0.028, 0.34 * eye.pen) * grown, v > 0 ? -0.1 : 0.1);
  }
}

// Melons as bitter as they are pretty.
function gourds(ctx, { x, y, w, seed }, pal, eye) {
  const many = 3 + (seed % 2);
  const vine = curve(10, (t) => [x + (t - 0.5) * w * 1.1, y - 0.03 * w + 0.07 * w * Math.sin(t * 8 + seed)]);
  swell(ctx, vine, 0.5 * eye.pen, { taper: 0.6 });
  for (let i = 0; i < 9; i++) {
    const [a, b] = down(vine, (i + 0.5) / 9);
    const s = i % 2 ? 1 : -1;
    for (const turn of [-0.5, 0.1, 0.7]) flick(ctx, a, b, a + w * 0.07 * Math.sin(turn), b - s * w * 0.07 * Math.cos(turn), 0.9 * eye.pen);
  }
  for (let i = 0; i < many; i++) {
    const r = w * (0.085 + 0.035 * speck(seed, i));
    const [a, b] = [x + ((i + 0.1 + 0.8 * speck(i, seed)) / many - 0.5) * w, y - r * 0.7 + w * 0.14 * (speck(seed, i + 9) - 0.5)];
    const rim = curve(16, (t) => [a + Math.cos(t * TAU) * r * 1.08, b + Math.sin(t * TAU) * r]);
    solid(ctx, pal, pal.card, rim);
    swell(ctx, rim, 0.56 * eye.pen, { taper: 0.3 });
    for (const k of [-0.8, -0.34, 0.14, 0.6]) lash(ctx, a, b - r * 0.94, a, b + r * 0.94, 0.5 * eye.pen * eye.see(r, 2.5, 6), k * 1.1);
    lash(ctx, a - r, b + r * 1.06, a + r * 1.6, b + r * 1.06, 0.4 * eye.pen);
  }
}

// A beetle, and the ball that it rolls home.
function scarab(ctx, { x, y, w, seed }, pal, eye) {
  const near = eye.see(w, 9, 15);
  const s = seed % 2 ? 1 : -1;
  const at = (u, v) => [x + s * u * w, y - v * w];
  const oval = (u, v, a, b) => curve(16, (t) => at(u + Math.cos(t * TAU) * a, v + Math.sin(t * TAU) * b));
  const [ball, body, head] = [oval(0.24, 0.27, 0.27, 0.27), oval(-0.26, 0.2, 0.2, 0.13), oval(-0.45, 0.13, 0.07, 0.07)];
  // Its back is to the ball, and its hind legs push.
  for (const [a, b, c, d] of [[-0.14, 0.26, 0.04, 0.42], [-0.18, 0.2, 0.02, 0.24], [-0.24, 0.1, -0.16, 0], [-0.34, 0.1, -0.3, 0], [-0.4, 0.12, -0.48, 0]]) flick(ctx, ...at(a, b), ...at(c, d), 0.9 * eye.pen * near);
  for (const line of [ball, head, body]) {
    solid(ctx, pal, line === ball ? pal.card : pal.soft, line, near);
    swell(ctx, line, 0.56 * eye.pen * near, { taper: 0.2 });
  }
  for (let i = 0; i < 16 * near; i++) {
    const [a, far] = [i * 2.4, 0.22 * Math.sqrt(speck(seed, i))];
    lash(ctx, ...at(0.24 + Math.cos(a) * far, 0.27 + Math.sin(a) * far), ...at(0.28 + Math.cos(a) * far, 0.25 + Math.sin(a) * far), 0.5 * eye.pen);
  }
  for (const v of [-0.03, 0.02]) lash(ctx, ...at(0.5, v), ...at(1.7, v - 0.02), 0.34 * eye.pen * near);
}

function tuft(ctx, { x, y, h, seed }, pal, eye) {
  blades(ctx, x, y, h, 5 + 7 * eye.see(h, 12, 48), seed, eye);
  if (eye.see(h, 8, 14)) shadow(ctx, x, y + h * 0.04, h * 0.9, eye);
}

// A patch of grass, the tufts behind first, and in many of them flowers.
function meadow(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 8 + (seed % 5);
  const flowers = seed % 9 < 4 ? 0 : 1 + ((seed >> 4) % 4);
  const dense = 0.5 + 0.6 * eye.see(w, 16, 42);
  const poppies = [];
  for (let i = 0; i < many; i++) {
    const grown = Math.min(1, (dense - speck(seed + 3, i)) * 8);
    if (grown <= 0) continue;
    const v = (i + 0.5) / many - 0.5;
    const u = (((i * 0.618 + speck(seed, 2)) % 1) - 0.5) * Math.sqrt(1 - 3 * v * v);
    const k = speck(seed, 20 + i);
    const [a, b] = [x + u * w, y + v * w * 0.32];
    if (flowers && k < 0.62) {
      const head = flower(ctx, a, b, h * (0.85 + 0.5 * k) * grown, flowers, seed + i, eye);
      if (flowers === 1) poppies.push([...head, seed + i]);
    }
    blades(ctx, a, b, h * (0.5 + 0.6 * k) * grown, 3 + 6 * eye.see(h, 8, 40) * k, seed + 9 * i, eye);
  }
  if (!poppies.length) return;
  // From afar they are nothing but red.
  const near = eye.see(h, 11, 20);
  if (near < 1) solid(ctx, pal, pal.red, (c) => {
    for (const [a, b, r] of poppies) {
      c.moveTo(a + r * 1.15, b);
      c.ellipse(a, b, r * 1.15, r * 0.85, 0, 0, TAU);
    }
  }, 0.75 * (1 - near));
  if (near) for (const one of poppies) poppy(ctx, one, near, pal, eye);
}

// Petals as thin as paper around a dark heart: seen from above or from the side, or still
// in a bud that hangs its head.
const PETALS = [
  { back: [-0.9, 0, -1.02, -0.52, -0.5, -0.94, 0, -0.76, 0.42, -1, 1, -0.6, 0.92, 0], front: [-1.14, -0.16, -1.1, 0.4, -0.55, 0.7, -0.06, 0.52, 0.42, 0.76, 1.08, 0.4, 1.16, -0.2, 0.5, -0.08, 0.02, -0.16, -0.5, -0.06, -1.14, -0.16], folds: [-0.06, 0.52, -0.02, 0.06, -0.62, 0.46, -0.3, 0.02, 0.6, 0.5, 0.3, 0.02, -0.5, -0.66, -0.2, -0.3, 0.52, -0.7, 0.2, -0.3], heart: [0, -0.16, 0.36, 0.22] },
  { back: [-1, -0.2, -0.86, -0.74, -0.4, -0.66, 0, -0.92, 0.46, -0.68, 0.96, -0.62, 1, -0.1], front: [-1.14, -0.36, -0.7, -0.2, -0.36, -0.42, 0.1, -0.2, 0.5, -0.42, 1.16, -0.3, 0.98, 0.26, 0.4, 0.74, -0.34, 0.74, -0.98, 0.3, -1.14, -0.36], folds: [-0.04, 0.68, 0.08, -0.12, -0.2, 0.64, -0.64, -0.08, 0.2, 0.64, 0.7, -0.12, -0.1, 0.66, -0.3, -0.2, 0.1, 0.66, 0.4, -0.26] },
];
function poppy(ctx, [x, y, r, seed], near, pal, eye) {
  const luck = speck(seed, 70);
  const lean = 0.9 * (speck(seed, 71) - 0.5);
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const at = (u, v) => [x + r * (u * c - v * s), y + r * (u * s + v * c)];
  const pen = eye.pen * near;
  if (luck < 0.16) {
    const side = seed % 2 ? 1 : -1;
    const bud = smooth(corners(at, [0.5, -0.5, 0.86, -0.1, 0.78, 0.5, 0.5, 0.72, 0.2, 0.5, 0.14, -0.1, 0.5, -0.5].map((v, i) => (i % 2 ? v : v * side))), 2);
    swell(ctx, smooth(corners(at, [0, 0.3, 0.02 * side, -0.5, 0.3 * side, -0.9, 0.5 * side, -0.46]), 1), 0.6 * pen, { taper: 0.1 });
    solid(ctx, pal, pal.card, bud, near);
    swell(ctx, bud, 0.5 * pen, { taper: 0.2 });
    lash(ctx, ...at(0.5 * side, -0.3), ...at(0.46 * side, 0.66), r * 0.16, 0.1);
    for (const u of [0.28, 0.72]) lash(ctx, ...at(u * side, -0.1), ...at((0.5 + (u - 0.5) * 0.7) * side, 0.5), 0.36 * pen, 0.1);
    return;
  }
  const { back, front, folds, heart } = PETALS[luck < 0.6 ? 0 : 1];
  for (const petal of [back, front]) {
    const line = smooth(corners(at, petal), 2);
    solid(ctx, pal, pal.card, line, near);
    solid(ctx, pal, pal.red, line, (petal === back ? 0.86 : 0.7) * near);
    swell(ctx, line, 0.46 * pen, { taper: 0.25 });
  }
  const fine = eye.see(r, 2.6, 4.4);
  for (let i = 0; i < folds.length * fine; i += 4) lash(ctx, ...at(folds[i], folds[i + 1]), ...at(folds[i + 2], folds[i + 3]), 0.36 * pen * fine, 0.06);
  if (!heart) return;
  solid(ctx, pal, pal.ink, (o) => o.ellipse(...at(heart[0], heart[1]), r * heart[2], r * heart[3], lean, 0, TAU), 0.9 * near);
  for (let i = 0; i < 11 * fine; i++) {
    const a = (i / 11) * TAU;
    dot(ctx, ...at(Math.cos(a) * 0.56, heart[1] + Math.sin(a) * 0.36), r * 0.05);
  }
}

// One flower: poppy, daisy, cow parsley or bellflower. Tells where its head is.
function flower(ctx, x, y, h, kind, seed, eye) {
  const k = speck(seed, 7);
  const [hx, hy] = [x + (0.1 + 0.25 * k) * h, y - h];
  const r = h * [0, 0.15, 0.15, 0.24, 0.1][kind];
  flick(ctx, x, y, hx, hy, Math.max(0.46 * eye.pen, 0.03 * h), 0.08 + 0.1 * k);
  if (kind === 2) {
    for (let i = 0; i < 9; i++) {
      const [c, s] = [Math.cos((i / 9) * TAU), Math.sin((i / 9) * TAU) * 0.8];
      lash(ctx, hx + c * r * 0.35, hy + s * r * 0.35, hx + c * r, hy + s * r, Math.max(0.5 * eye.pen, r * 0.16), 0.1);
    }
  } else if (kind === 3) {
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3;
      const [a, b] = [hx + u * r, hy - r * 0.35 * (1 - u * u)];
      flick(ctx, hx, hy + r * 0.7, a, b, 0.36 * eye.pen);
      lash(ctx, a - r * 0.13, b, a + r * 0.13, b, Math.max(0.7 * eye.pen, r * 0.12), 0.3);
    }
  } else if (kind === 4) {
    for (let i = 0; i < 4; i++) {
      const [a, b] = down([x, y, (x + hx) / 2 - h * 0.05, (y + hy) / 2, hx, hy], 0.55 + i * 0.15);
      const s = r * (1.25 - 0.2 * i);
      flick(ctx, a, b, a + s, b + s * 0.8, Math.max(0.9 * eye.pen, s * 0.5), -0.3);
    }
  }
  return [hx, hy, r];
}

const HEAPS = [[0.08, 0.64, 0.3], [-0.2, 0.55, 0.27], [0.3, 0.44, 0.24], [-0.35, 0.24, 0.19], [0.4, 0.2, 0.17], [0.02, 0.3, 0.29]];

// A bush: heaps of leaves, light above and dark below and where one of them
// stands before another.
function bush(ctx, { x, y, w, h, seed }, pal, eye) {
  const roll = dice(seed);
  const heaps = HEAPS.map(([u, v, r]) => [x + (u + (roll() - 0.5) * 0.16) * w, y - (v + (roll() - 0.5) * 0.16) * h, r * (0.78 + 0.4 * roll()) * w * 0.9]);
  const edge = leafy(around(heaps, x, y), Math.max(5 * eye.px * eye.dim, w * 0.016));
  shadow(ctx, x + w * 0.14, y, w * 0.95, eye);
  solid(ctx, pal, pal.land, [...edge, edge[edge.length - 2], y, edge[0], y]);
  ctx.fillStyle = pal.ink; // as dark as the trees
  ctx.beginPath();
  for (let i = 2; i < edge.length; i += 2) {
    const [ax, ay, bx, by] = [edge[i - 2], edge[i - 1], edge[i], edge[i + 1]];
    const dark = (by - ay - bx + ax) / (Math.hypot(bx - ax, by - ay) || 1);
    scallop(ctx, ax, ay, bx, by, (0.8 + 0.3 * dark) * eye.pen);
  }
  const s = Math.min(Math.max(1.85 * eye.px * eye.dim, 0.09), w * 0.12); // half a leaf
  const many = (w * h * 1.4) / (s * 1.6) ** 2;
  for (let i = 0; i < many; i++) {
    if (i % 100 === 0) ink(ctx);
    const px = x + (((i * 0.7549 + 0.06 * speck(seed, i + 0.5)) % 1) - 0.5) * w * 1.1;
    const py = y - ((i * 0.5698 + 0.06 * speck(i, seed)) % 1) * h * 1.12;
    // The foremost heap that it is on, and how near the next one is before it.
    let [own, gap] = [null, 1];
    for (let j = heaps.length - 1; j >= 0 && !own; j--) {
      const [cx, cy, r] = heaps[j];
      const far = ((px - cx) * (px - cx) + (py - cy) * (py - cy)) / (r * r);
      if (far < 1) own = heaps[j];
      else if (far < 1.67) gap = Math.min(gap, (Math.sqrt(far) - 1) * 3.4);
    }
    if (!own) continue;
    const [nx, ny] = [(px - own[0]) / own[2], (py - own[1]) / own[2]];
    const dark = 0.04 + 0.5 * (nx * 0.8 + ny) + 0.36 * ((px - x) / w) + 0.55 * (1 - gap) + 0.4 * (1 - (y - py) / h) ** 3;
    const k = speck(seed, i);
    if (k > dark) continue;
    const a = Math.atan2(ny, nx) + (speck(k, i) - 0.5) * 1.8;
    const long = s * (0.75 + 0.5 * k);
    const [c, d] = [Math.sin(a) * long, Math.cos(a) * long];
    lash(ctx, px + c, py - d, px - c, py + d, (0.4 + 0.4 * Math.min(1, dark)) * eye.pen, 0.42);
    if (i % 3 === 0) lash(ctx, px + c, py - d, px - c, py + d, 0.44 * eye.pen, -0.34);
  }
  rungs(w * 0.72, 3.4, eye, (t, grown) => {
    const k = speck(seed, t * 64 + 9);
    if (k < 0.75) flick(ctx, x + (t - 0.48) * w * 0.72, y + h * 0.01, x + (t - 0.48) * w * 0.7 + (k - 0.4) * h * 0.1, y - h * (0.04 + 0.12 * k) * grown, 0.62 * eye.pen);
  });
  ink(ctx);
  ctx.fillStyle = pal.soft;
  if (seed % 9 || !eye.see(w, 40, 60)) return;
  for (let i = 0; i < 14; i++) solid(ctx, pal, pal.red, (c) => dot(c, x + (spread(i) - 0.45) * w * 0.7, y - h * (0.15 + 0.6 * speck(seed, i + 60)), w * 0.013), eye.see(w, 40, 60)); // berries
}

// Where the bushes of a thicket stand, those behind first: across, towards us,
// how wide and how tall. A small one is a single bush.
const THICKETS = [
  [[0, 0, 1, 1]],
  [[-0.17, -0.04, 0.62, 1], [0.25, 0.03, 0.5, 0.74]],
  [[0.08, -0.05, 0.5, 1], [-0.28, 0, 0.44, 0.8], [0.29, 0.04, 0.42, 0.62]],
  [[-0.11, -0.06, 0.42, 1], [0.21, -0.04, 0.4, 0.86], [-0.34, 0.01, 0.34, 0.66], [0.05, 0.04, 0.34, 0.58], [0.37, 0.03, 0.27, 0.5]],
];

// Close by a large bush has as many leaves as the trees beside it.
function thicket(ctx, { x, y, w, h, seed }, pal, eye) {
  const near = eye.see(0.44, 1.3, 1.9);
  const much = ctx.globalAlpha;
  const turned = seed % 2 ? -1 : 1;
  THICKETS[[4.4, 6.2, 8].filter((most) => w > most).length].forEach(([u, v, wide, tall], i) => {
    const k = speck(seed, i + 30);
    const one = { x: x + turned * u * w, y: y + v * w, w: wide * w * (0.92 + 0.14 * k), h: tall * h * (1.04 - 0.16 * k), seed: seed + 17 * i };
    if (near < 1) {
      if (near) solid(ctx, pal, pal.land, (c) => c.ellipse(one.x, one.y - 0.45 * one.h, 0.42 * one.w, 0.45 * one.h, 0, 0, TAU));
      ctx.globalAlpha = much * Math.min(1, 2 - 2 * near);
      bush(ctx, one, pal, eye);
      ink(ctx);
    }
    if (near) hazel(ctx, one, near, pal, eye);
    ctx.globalAlpha = much;
    ctx.fillStyle = pal.soft;
    ctx.beginPath();
  });
}

// One bump on the edge of a mass of leaves.
function scallop(ctx, ax, ay, bx, by, wide) {
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [px, py] = [(dy / long) * wide, (-dx / long) * wide];
  const [mx, my] = [(ax + bx) / 2 + dy * 0.5, (ay + by) / 2 - dx * 0.5];
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx + px, my + py, bx, by);
  ctx.lineTo(bx - px * 0.4, by - py * 0.4);
  ctx.quadraticCurveTo(mx, my, ax - px * 0.4, ay - py * 0.4);
}

// The outline of some round heaps together, from the left foot over the top.
function around(heaps, x, y) {
  const line = [];
  for (let i = 0; i <= 16; i++) {
    const a = (1.02 + (0.96 * i) / 16) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let far = 0;
    for (const [cx, cy, r] of heaps) {
      const [dx, dy] = [cx - x, cy - y];
      const on = dx * c + dy * s;
      const off = dx * dx + dy * dy - on * on;
      if (off < r * r) far = Math.max(far, on + Math.sqrt(r * r - off));
    }
    if (far > heaps[0][2]) line.push(x + c * far, y + s * far);
  }
  return line;
}

// The edge of a mass of leaves, from left to right over the top: bumps on
// bumps, and smaller ones the closer one looks.
function leafy(line, least) {
  const out = [line[0], line[1]];
  const split = (ax, ay, bx, by, deep) => {
    const [dx, dy] = [bx - ax, by - ay];
    const k = speck(ax + bx, ay + by);
    if (deep && dx * dx + dy * dy > least * least * (0.5 + 2.4 * k)) {
      const t = 0.5 + (speck(ay + by, ax) - 0.5) * 0.4;
      const up = 0.08 + 0.26 * speck(by, bx);
      const [mx, my] = [ax + dx * t + dy * up, ay + dy * t - dx * up];
      split(ax, ay, mx, my, deep - 1);
      split(mx, my, bx, by, deep - 1);
    } else out.push(bx, by);
  };
  let [ax, ay] = line;
  for (let i = 2; i < line.length; i += 2) {
    const [bx, by] = [line[i], line[i + 1]];
    if (i < line.length - 2 && (bx - ax) ** 2 + (by - ay) ** 2 < 0.2 * least * least) continue;
    split(ax, ay, bx, by, 6);
    [ax, ay] = [bx, by];
  }
  return out;
}

// A fern: fronds that arch out of one root, each a small feather.
function fern(ctx, { x, y, h, seed }, pal, eye) {
  const many = 5 + (seed % 3);
  for (let i = many - 1; i >= 0; i--) {
    const side = (spread(i) * 2 - 1) * 1.04;
    const k = speck(seed, i);
    const long = h * (0.95 + 0.3 * k) * (1 + 0.12 * Math.abs(side));
    const a = side * 1.15 + (k - 0.5) * 0.2;
    const line = curve(eye.see(h, 10) ? 8 : 4, (t) => [x + Math.sin(a) * long * t, y - Math.cos(a) * long * t + long * 0.42 * Math.abs(Math.sin(a)) * t * t]);
    swell(ctx, line, 0.42 * eye.pen, { taper: 0.6, from: 0.4 });
    rungs(long, 3.1, eye, (t, grown) => {
      if (t < 0.1) return;
      const [px, py] = down(line, t);
      const [qx, qy] = down(line, Math.min(1, t + 0.06));
      const turn = Math.atan2(qy - py, qx - px);
      const l = (long * 0.24 * Math.min(1, t * 5) * (1 - t) ** 0.8 + long * 0.015) * grown;
      for (const s of [-1, 1]) flick(ctx, px, py, px + Math.cos(turn + s * 0.95) * l, py + Math.sin(turn + s * 0.95) * l, 0.5 * eye.pen, s * 0.12);
    });
  }
}

// A thistle: spiny leaves up the stalk, and heads with a crown.
function thistle(ctx, { x, y, h, seed }, pal, eye) {
  const heads = 2 + (seed % 3);
  const bold = (0.5 + 0.45 * eye.see(h, 14, 44)) * eye.pen;
  const spines = eye.see(h, 10) ? 5 : 2;
  for (let i = 0; i < 7; i++) {
    const s = i % 2 ? 1 : -1;
    const [a, b] = [x + s * h * 0.01, y - h * (0.02 + 0.09 * i)];
    const long = h * (0.42 - 0.045 * i);
    const rib = curve(5, (t) => [a + s * long * t, b - long * (0.8 * t - 0.85 * t * t)]);
    // Each leaf runs out into spines on both sides.
    for (let j = 0; j <= spines; j++) {
      const t = j / spines;
      const [p, q] = down(rib, t);
      const spine = long * (0.3 - 0.13 * Math.abs(2 * t - 0.8));
      flick(ctx, p - s * long * 0.05, q, p + s * spine * 0.7, q - spine * 0.8, bold);
      flick(ctx, p - s * long * 0.05, q, p + s * spine * 0.8, q + spine * 0.62, bold);
    }
    swell(ctx, rib, 0.6 * eye.pen, { from: 0.5 });
  }
  for (let i = 0; i < heads; i++) {
    const side = i ? (i % 2 ? 1 : -1) * (0.26 + 0.1 * i) : 0.04;
    const long = h * (i ? 0.62 + 0.2 * speck(seed, i) : 1);
    const stem = [x, y, x + side * h * 0.3, y - long * 0.5, x + side * h * 0.8, y - long];
    swell(ctx, smooth(stem, 2), 0.72 * eye.pen, { taper: 0.5, from: 0.5 });
    const [hx, hy] = [stem[4], stem[5]];
    const r = h * 0.095;
    const crown = 7 + 6 * eye.see(h, 30, 80);
    for (let j = 0; j < crown; j++) {
      const a = (spread(j) - 0.5) * 1.9;
      flick(ctx, hx + Math.sin(a) * r * 0.7, hy - r * 0.45, hx + Math.sin(a) * r * 2.1, hy - r * 0.4 - Math.cos(a) * r * 1.9, 0.62 * eye.pen);
    }
    solid(ctx, pal, pal.land, (c) => c.ellipse(hx, hy, r, r * 1.05, 0, 0, TAU));
    lash(ctx, hx - r, hy - r * 0.3, hx + r, hy - r * 0.3, 0.6 * eye.pen, -0.95);
    lash(ctx, hx - r, hy - r * 0.3, hx + r, hy - r * 0.3, 0.5 * eye.pen, 0.3);
    const net = 5 * eye.see(h, 22, 44);
    for (let j = 0; j < net; j++) {
      lash(ctx, hx - r * 0.7 + j * r * 0.36, hy - r * 0.2, hx - r * 0.1 + j * r * 0.22, hy + r * 0.85, 0.4 * eye.pen);
      lash(ctx, hx + r * 0.8 - j * r * 0.36, hy - r * 0.2, hx + r * 0.3 - j * r * 0.22, hy + r * 0.85, 0.34 * eye.pen);
    }
  }
}

// Reeds, some with brown heads, and the wet ground they stand in.
function reeds(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 5 + (seed % 3) + 5 * eye.see(w, 12, 26) + 7 * eye.see(w, 30, 90);
  for (let i = 0; i < many; i++) {
    const u = spread(i) - 0.5;
    const k = speck(seed, i);
    const long = h * (0.55 + 0.5 * k) * (1 - 1.2 * u * u) * Math.min(1, many - i);
    const [a, b] = [x + u * w, y + (speck(i, seed) - 0.5) * w * 0.14];
    const [tx, ty] = [a + (u * 0.5 + 0.1 + (k - 0.5) * 0.24) * long, b - long];
    flick(ctx, a, b, tx, ty, 0.62 * eye.pen, 0.05);
    if (k > 0.55) lash(ctx, a + (tx - a) * 0.72, b - long * 0.72, a + (tx - a) * 0.93, b - long * 0.93, Math.max(1.3 * eye.pen, h * 0.04));
    else if (k > 0.2) {
      const [t, s] = [0.25 + 0.5 * speck(seed, i + 70), k > 0.36 ? 1 : -1];
      flick(ctx, a + (tx - a) * t, b - long * t, a + (tx - a) * t + s * h * 0.22, b - long * (t - 0.02), 0.5 * eye.pen, s * 0.4);
    }
  }
  for (let i = 0; i < 4; i++) {
    const v = y + w * (0.05 + 0.05 * i);
    const c = x + (speck(seed, i + 40) - 0.45) * w * 0.4;
    lash(ctx, c - w * (0.42 - 0.07 * i), v, c + w * (0.46 - 0.08 * i), v, 0.36 * eye.pen);
  }
}

// Heather: a low cushion of sprigs, with small bells up each of them.
function heather(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 6 + 7 * eye.see(w, 12, 26) + 24 * eye.see(w, 26, 120);
  for (let i = 0; i < many; i++) {
    const u = spread(i) * 2 - 1;
    const k = speck(seed, i);
    const long = h * (1 - 0.5 * u * u) * (0.6 + 0.45 * k) * Math.min(1, many - i);
    const [a, b] = [x + u * w * 0.38, y + (speck(i, seed) - 0.4) * h * 0.24];
    const [tx, ty] = [a + (u * 0.5 + 0.1) * long, b - long];
    flick(ctx, a, b, tx, ty, 0.5 * eye.pen, u * 0.12);
    const bells = 1 + eye.see(h, 6, 12) + 5 * eye.see(h, 14, 44);
    for (let j = 0; j < bells; j++) {
      const t = 0.98 - j * (0.6 / bells);
      const [p, q] = [a + (tx - a) * t + (j % 2 ? 1 : -1) * h * 0.035, b - long * t];
      const r = Math.max(h * 0.024, 0.5 * eye.px);
      lash(ctx, p - r, q, p + r, q + r * 0.5, r * 1.6);
    }
  }
  shadow(ctx, x + w * 0.1, y + h * 0.06, w * 0.9, eye);
}

// Bog cotton: white tufts that all nod the way the wind blows.
function cotton(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 7 + (seed % 4);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const [a, b] = [x + (spread(i) - 0.5) * w, y + (speck(i, seed) - 0.5) * w * 0.26];
    const long = h * (0.7 + 0.35 * k);
    const [hx, hy] = [a + long * 0.24, b - long];
    const r = h * 0.12;
    flick(ctx, a, b, hx, hy, 0.46 * eye.pen, 0.16);
    if (k > 0.5) blades(ctx, a, b, h * 0.42, 4, seed + i, eye, { wide: 0.5 });
    if (!eye.see(r, 1.4)) {
      for (const bend of [0.8, -0.8]) lash(ctx, hx, hy, hx + r * 1.6, hy + r * 0.4, 0.5 * eye.pen, bend);
      continue;
    }
    const puff = [[-0.1, 0.1], [0.1, -0.7], [0.9, -0.75], [1.5, -0.1], [1.7, 0.8], [1.1, 1.25], [0.4, 0.8], [-0.1, 0.1]].flatMap(([u, v]) => [hx + u * r, hy + v * r]);
    solid(ctx, pal, pal.card, smooth(puff, 1));
    for (let j = 2; j < puff.length; j += 2) lash(ctx, puff[j - 2], puff[j - 1], puff[j], puff[j + 1], (j > 5 && j < 12 ? 0.6 : 0.4) * eye.pen, 0.3);
    for (let j = 0; j < 3 * eye.see(r, 3, 7); j++) flick(ctx, hx + r * (0.2 + 0.3 * j), hy + r * (0.1 - 0.2 * j), hx + r * (0.7 + 0.35 * j), hy + r * (0.95 - 0.1 * j), 0.36 * eye.pen, -0.16);
  }
}

// A young tree, not much more than a switch with some leaves.
function sapling(ctx, { x, y, h, seed }, pal, eye) {
  const lean = (speck(seed, 1) - 0.4) * 0.3;
  const at = (t) => [x + h * lean * t * t, y - h * t];
  const near = eye.see(h, 14, 36);
  shadow(ctx, x + h * 0.08, y, h * 0.36, eye);
  flick(ctx, x, y + h * 0.01, ...at(1), Math.max(1.1 * eye.pen, h * 0.026), lean * 0.5);
  const many = 9 + (seed % 4);
  for (let i = 0; i < many; i++) {
    const [t, k, s] = [0.3 + (0.68 * i) / (many - 1), speck(seed, 10 + i), i % 2 ? 1 : -1];
    const [a, b] = at(t);
    const long = h * (0.34 - 0.26 * t) * (0.8 + 0.4 * k);
    const [p, q] = [a + s * long, b - long * (0.7 + 0.3 * k)];
    flick(ctx, a, b, p, q, 0.56 * eye.pen, s * 0.14);
    if (!eye.see(h, 10)) continue;
    // Leaves along the twig, and one at its end.
    for (let j = 0; j < 2 + 3 * near; j++) {
      const v = 1 - 0.75 * spread(j) * (j ? 1 : 0);
      const [c, d] = [a + (p - a) * v, b + (q - b) * v];
      const turn = (j % 2 ? 0.5 : -0.7) + 0.6 * speck(seed + i, j);
      const l = h * 0.062 * (0.8 + 0.5 * speck(i, seed + j)) * Math.min(1, 2 + 3 * near - j);
      const [e, f] = [c + s * Math.cos(turn) * l, d - Math.sin(turn) * l];
      lash(ctx, c, d, e, f, 0.46 * eye.pen, 0.42);
      lash(ctx, c, d, e, f, 0.5 * eye.pen, -0.42);
    }
  }
  blades(ctx, x + h * 0.03, y + h * 0.02, h * 0.17, 5, seed, eye, { wide: 0.5 });
}

// A leafless shrub, all forks and thorns.
function shrub(ctx, { x, y, h, seed }, pal, eye) {
  const deep = 2 + eye.see(h, 16, 30) + eye.see(h, 40, 70);
  const grow = (ax, ay, a, long, wide, step, id) => {
    const k = speck(seed, id);
    const grown = Math.min(1, deep - step);
    if (grown <= 0) return;
    const [bx, by] = [ax + Math.sin(a) * long * grown, ay - Math.cos(a) * long * grown];
    flick(ctx, ax, ay, bx, by, wide, (k - 0.5) * 0.36);
    for (const s of [-1, 1]) {
      const t = 0.42 + 0.4 * speck(id, seed + s);
      grow(ax + (bx - ax) * t, ay + (by - ay) * t, a + s * (0.36 + 0.5 * speck(seed + s, id)), long * (0.5 + 0.2 * k), wide * 0.72, step + 1, id * 2 + (s > 0 ? 1 : 0));
    }
  };
  for (let i = 0; i < 5; i++) {
    const side = spread(i) * 2 - 1;
    grow(x + side * h * 0.08, y, side * 1.15 + 0.08, h * (0.8 + 0.3 * speck(seed, i)) * (1 - 0.2 * Math.abs(side)), 0.8 * eye.pen, 0, 100 + 40 * i);
  }
  shadow(ctx, x + h * 0.1, y, h * 0.9, eye);
}

// A fallen trunk, with rings on its cut end and lines along its bark.
function trunk(ctx, { x, y, w, seed }, pal, eye) {
  const roll = dice(seed);
  const r = w * (0.085 + 0.025 * roll());
  const tilt = (roll() - 0.5) * 0.16;
  const sag = (roll() - 0.3) * 0.05;
  const at = (u, v) => [x + (u - 0.5) * w, y - r * 0.95 + (u - 0.5) * w * tilt + Math.sin(u * 3) * sag * w + v * r * (1 - 0.34 * u)];
  const near = eye.see(r, 4, 10);
  const side = (v) => rough(curve(eye.see(w, 24) ? 5 : 2, (t) => at(t, v)), Math.max(w * 0.04, 6 * eye.px), 0.07);
  const [top, low] = [side(-1), side(1)];
  const end = corners(at, [1, -1, 1.025, -0.4, 0.99, -0.1, 1.035, 0.35, 1, 1]);
  shadow(ctx, x - w * 0.1, y + r * 0.1, w, eye);
  // The stub of a branch.
  const s = 0.42 + 0.3 * roll();
  const [bx, by] = at(s, -0.7);
  const stub = [bx - r * 0.4, by + r * 0.2, bx + r * 0.5, by - r * 1.5, bx + r * 1.0, by - r * 1.35, bx + r * 0.42, by + r * 0.2];
  if (near) solid(ctx, pal, pal.land, stub);
  swell(ctx, stub.slice(0, 4), 0.5 * eye.pen);
  swell(ctx, stub.slice(4), 0.8 * eye.pen);
  lash(ctx, stub[2], stub[3], stub[4], stub[5], 0.6 * eye.pen, 0.3);
  const back = [];
  for (let i = low.length - 2; i >= 0; i -= 2) back.push(low[i], low[i + 1]);
  solid(ctx, pal, pal.land, [...top, ...end, ...back]);
  if (eye.see(w, 20, 34)) solid(ctx, pal, pal.shade, [...curve(5, (t) => at(t, 0.25)), ...end.slice(6), ...back]);
  // Bark.
  rungs(r * 2, 2.7, eye, (t, grown) => {
    if (t < 0.06 || t > 0.97) return;
    for (let i = 0; i < 7; i++) {
      const k = speck(seed + i, t * 64);
      if (k > 0.2 + 0.7 * t) continue;
      const u = (i + 0.7 * speck(t * 64, seed + i)) / 7;
      const far = Math.min(1, u + (0.05 + 0.13 * k) * grown);
      lash(ctx, ...at(u, t * 2 - 1), ...at(far, t * 2 - 1 + 0.04), 0.4 * eye.pen);
    }
  });
  swell(ctx, top, 0.5 * eye.pen, { taper: 0.5 });
  swell(ctx, low, 0.9 * eye.pen, { taper: 0.4 });
  swell(ctx, end, 0.6 * eye.pen, { taper: 0.4 });
  // The cut end faces the light.
  const [cx, cy] = at(0, 0);
  const ring = (k) => curve(near ? 14 : 6, (t) => [cx + Math.cos(t * TAU) * r * 0.46 * k, cy + Math.sin(t * TAU) * r * k]);
  if (near) solid(ctx, pal, pal.card, ring(1.04));
  swell(ctx, ring(1.04), 0.7 * eye.pen, { taper: 0.4 });
  if (near) for (const k of [0.76, 0.5, 0.24]) swell(ctx, ring(k), 0.36 * eye.pen * near, { taper: 0.9 });
  if (near && seed % 3 === 0) for (let i = 0; i < 3; i++) mushroom(ctx, at(0.24 + 0.09 * i, 0)[0], y + r * 0.2, r * (0.3 + 0.12 * speck(seed, i)) * near, seed + i, pal, eye);
  blades(ctx, x - w * 0.36, y + r * 0.35, r * 1.5, 6, seed, eye);
  blades(ctx, x + w * 0.4, y + r * 0.4, r * 1.7, 6, seed + 1, eye);
}

// What is left of a felled tree, holding on with its roots.
function stump(ctx, { x, y, w, h, seed }, pal, eye) {
  const a = w * 0.29;
  const at = (u, v) => [x + u * w, y - v * h];
  const left = smooth(corners(at, [-0.29, 1, -0.3, 0.5, -0.36, 0.2, -0.52, 0]), 2);
  const right = smooth(corners(at, [0.29, 1, 0.31, 0.46, 0.37, 0.2, 0.54, -0.02]), 2);
  const toes = smooth(corners(at, [-0.52, 0, -0.34, 0.05, -0.2, -0.1, -0.06, 0.05, 0.12, -0.12, 0.28, 0.04, 0.54, -0.02]), 1);
  const back = [];
  for (let i = right.length - 2; i >= 0; i -= 2) back.push(right[i], right[i + 1]);
  shadow(ctx, x + w * 0.2, y, w, eye);
  solid(ctx, pal, pal.land, [...left, ...toes, ...back]);
  rungs(a * 2, 2.6, eye, (t, grown) => {
    const k = speck(seed, t * 64);
    if (k > 0.35 + 0.6 * t) return;
    const u = t * 2 - 1;
    const from = 0.95 - 0.3 * k + 0.24 * (1 - u * u) * -1;
    flick(ctx, ...at(u * 0.29, from), ...at(u * 0.36, from - (0.3 + 0.5 * k) * grown), 0.5 * eye.pen);
  });
  swell(ctx, left, 0.55 * eye.pen, { taper: 0.4 });
  swell(ctx, right, 0.95 * eye.pen, { taper: 0.4 });
  swell(ctx, toes, 0.5 * eye.pen, { taper: 0.4 });
  const ring = (k) => curve(14, (t) => [x + Math.cos(t * TAU) * a * k, y - h + Math.sin(t * TAU) * a * 0.36 * k]);
  const near = eye.see(w, 20, 44);
  if (near) solid(ctx, pal, pal.card, ring(1));
  swell(ctx, ring(1), 0.62 * eye.pen, { taper: 0.4 });
  if (near) for (const k of [0.74, 0.5, 0.26]) swell(ctx, ring(k), 0.36 * eye.pen * near, { taper: 0.9 });
  if (near && seed % 3 === 0) for (let i = 0; i < 3; i++) mushroom(ctx, x - w * (0.6 - 0.12 * i), y + h * (0.02 + 0.06 * i), w * (0.05 + 0.03 * speck(seed, i)), seed + i, pal, eye);
  blades(ctx, x + w * 0.42, y + h * 0.06, h * 0.55, 6, seed, eye);
  if (seed % 5) return;
  // The axe is still in it.
  const [ax, ay] = [x + a * 0.2, y - h * 0.98];
  flick(ctx, ax + h * 0.62, ay - h * 0.62, ax - h * 0.02, ay - h * 0.1, Math.max(1.2 * eye.pen, h * 0.07), 0.08);
  const head = [ax - h * 0.1, ay - h * 0.26, ax + h * 0.12, ay - h * 0.28, ax + h * 0.06, ay + h * 0.02, ax - h * 0.16, ay + h * 0.04, ax - h * 0.1, ay - h * 0.26];
  solid(ctx, pal, pal.card, head);
  swell(ctx, head, 0.62 * eye.pen, { taper: 0.2 });
}

// A mushroom whose hat reaches `r` to each side.
function mushroom(ctx, x, y, r, seed, pal, eye) {
  const kind = seed % 13 === 0 ? 3 : seed % 3; // now and then a red one
  const up = r * (1.1 + 1.2 * speck(seed, 4));
  const tall = r * [0.95, 1.5, 0.55, 0.9][kind];
  const [hx, hy] = [x + (speck(seed, 3) - 0.5) * 0.6 * r, y - up];
  if (!eye.see(r, 2)) {
    // From afar it is no more than a hat on a stalk.
    lash(ctx, x, y, hx, hy, 0.7 * eye.pen);
    lash(ctx, hx - r, hy, hx + r, hy, 0.6 * eye.pen, tall / r);
    lash(ctx, hx - r, hy, hx + r, hy, 0.6 * eye.pen, -0.15);
    return;
  }
  const dome = curve(10, (t) => [hx - Math.cos(t * Math.PI) * r * (kind === 1 ? 1 - 0.3 * Math.sin(t * Math.PI) : 1), hy - Math.sin(t * Math.PI) ** 0.8 * tall]);
  solid(ctx, pal, pal.card, [x - r * 0.24, y, hx - r * 0.17, hy, hx + r * 0.2, hy, x + r * 0.3, y, x, y + r * 0.1]);
  flick(ctx, hx - r * 0.17, hy, x - r * 0.24, y, 0.5 * eye.pen, 0.05);
  flick(ctx, x + r * 0.3, y, hx + r * 0.2, hy, 0.8 * eye.pen, 0.05);
  const hat = (c) => {
    trace(c, dome);
    c.quadraticCurveTo(hx, hy + r * 0.36, dome[0], dome[1]);
  };
  solid(ctx, pal, pal.land, hat);
  const near = eye.see(r, 4, 9);
  if (kind === 3) solid(ctx, pal, pal.red, hat, 0.55);
  swell(ctx, dome, 0.6 * eye.pen, { taper: 0.4 });
  lash(ctx, hx - r, hy, hx + r, hy, 0.55 * eye.pen, -0.18);
  for (let i = 0; i < 4 * near; i++) flick(ctx, hx + r * (0.9 - 0.16 * i), hy + r * 0.02, hx + r * (0.62 - 0.12 * i), hy - tall * (0.72 - 0.06 * i), 0.46 * eye.pen, -0.2);
  if (kind === 3 && near) for (let i = 0; i < 4; i++) solid(ctx, pal, pal.card, (c) => dot(c, hx + (spread(i) - 0.55) * r * 1.3, hy - tall * (0.3 + 0.4 * speck(seed, i)), r * 0.11));
}

function mushrooms(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 3 + (seed % 4);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const [a, b] = [x + (((i * 0.618 + 0.4) % 1) - 0.5) * w * 0.8, y + (i / many - 0.6) * w * 0.26];
    mushroom(ctx, a, b, h * (0.16 + 0.12 * k), (seed % 39) + 39 * i, pal, eye);
    if (i % 2) blades(ctx, a + h * 0.2, b + h * 0.05, h * 0.45, 4, seed + i, eye, { wide: 0.5 });
  }
}

// Leaves that fell last autumn.
function leaves(ctx, { x, y, w, seed }, pal, eye) {
  const many = 5 + (seed % 4);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const [a, b] = [x + (((i * 0.618 + k * 0.2) % 1) - 0.5) * w, y + (speck(i, seed) - 0.5) * w * 0.4];
    const turn = k * TAU;
    const long = w * (0.09 + 0.05 * speck(seed, i + 20));
    const [c, s] = [Math.cos(turn) * long, Math.sin(turn) * long * 0.6];
    lash(ctx, a - c, b - s, a + c, b + s, 0.6 * eye.pen, -0.42);
    if (!eye.see(long, 1.5)) continue;
    lash(ctx, a - c, b - s, a + c, b + s, 0.42 * eye.pen, 0.5);
    flick(ctx, a - c * 1.5, b - s * 1.5, a + c * 0.7, b + s * 0.7, 0.4 * eye.pen);
  }
}

// A rick of hay around a pole, taller than a man. Some are round like a loaf and
// some as steep as a hat, for each farmer has his own way.
function rick(ctx, { x, y, w: room, h: tall, seed }, pal, eye) {
  const luck = (i) => speck(seed, 20 + i);
  const [w, h] = [room * (0.78 + 0.28 * luck(0)), tall * (0.78 + 0.42 * luck(1))];
  const [foot, belly, steep] = [0.72 + 0.22 * luck(2), 0.14 + 0.3 * luck(3), 0.55 + 0.75 * luck(4) ** 1.5];
  const reach = (v) => (v < belly ? foot + ((1 - foot) * v) / belly : Math.cos(((v - belly) / (1 - belly)) * Math.PI * 0.5) ** steep);
  const at = (u, v) => [x + (u * w * reach(v)) / 2 + v * v * w * 0.05 * (speck(seed, 3) - 0.5), y - v * h];
  shadow(ctx, x + w * 0.2, y, w, eye);
  const pole = [x - w * 0.025, y - h * 0.9, x - w * 0.02, y - h * 1.17, x + w * 0.03, y - h * 1.18, x + w * 0.035, y - h * 0.9];
  solid(ctx, pal, pal.land, pole);
  swell(ctx, pole, 0.6 * eye.pen, { taper: 0.2 });
  const [west, east] = [curve(12, (t) => at(-1, t)), curve(12, (t) => at(1, 1 - t))];
  solid(ctx, pal, pal.land, [...west, ...east]);
  rungs(w, 3, eye, (t, grown) => {
    for (let part = 0; part < 4; part++) {
      const k = speck(seed + part, t * 64);
      if (k > 0.16 + 0.8 * t) continue;
      const u = t * 2 - 1 + (k - 0.5) * 0.06;
      const from = 0.96 - part * 0.24 - 0.12 * k;
      swell(ctx, curve(4, (q) => at(u, Math.max(0, from - q * (0.12 + 0.2 * k) * grown))), (0.36 + 0.22 * t) * eye.pen, { taper: 0.9 });
    }
  });
  swell(ctx, rough(west, 5 * eye.px, 0.09), 0.56 * eye.pen, { taper: 0.4 });
  swell(ctx, rough(east, 5 * eye.px, 0.09), 0.95 * eye.pen, { taper: 0.4 });
  // Loose hay at its foot, and now and then a ladder, a fork or a bird.
  rungs(w * 1.1, 3.4, eye, (t, grown) => {
    const k = speck(seed + 9, t * 64);
    flick(ctx, x + (t - 0.5) * w * 1.05, y + h * 0.02, x + (t - 0.5) * w * 1.05 + (k - 0.5) * h * 0.2, y - h * 0.13 * k * grown, 0.5 * eye.pen);
  });
  const near = eye.see(h, 12, 22);
  if (!near) return;
  const what = luck(5);
  if (what < 0.24) {
    const rail = (s, t) => [x - w * (0.62 - 0.36 * t) + s * h * 0.07, y - h * 0.92 * t];
    for (const s of [-1, 1]) flick(ctx, ...rail(s, 0), ...rail(s, 1), 0.8 * eye.pen * near);
    for (let i = 1; i < 9; i++) lash(ctx, ...rail(-1, i / 9), ...rail(1, i / 9), 0.6 * eye.pen * near);
  } else if (what < 0.4) {
    // Stuck into the ground beside it.
    const s = what < 0.32 ? 1 : -1;
    const [a, b] = [x + 0.66 * w * s, y - 1.1];
    swell(ctx, [a - 0.12 * s, y + 0.06, a, b], 0.07 * near, { taper: 0.1 });
    for (const d of [-0.16, 0, 0.16]) flick(ctx, a, b, a + d + 0.05 * s, b - 0.42, 0.05 * near, d * 1.4);
  } else if (what < 0.56) {
    const bird = what < 0.47 ? crow : finch;
    bird(ctx, { x: x + w * 0.005, y: y - h * 1.18, h: what < 0.47 ? 0.5 : 0.36, seed }, pal, eye);
  }
}

// Sheaves leaning together until the cart comes.
function stook(ctx, { x, y, w, h, seed }, pal, eye) {
  const near = eye.see(h, 8, 14);
  shadow(ctx, x + w * 0.12, y, w * 0.9, eye);
  for (const [u, v, turn, size] of [[0, 0.1, 0.03, 1], [-0.27, 0.02, 0.26, 0.92], [0.28, 0.02, -0.26, 0.9], [0.02, -0.06, 0.04, 0.84]]) {
    const [bx, by, tall] = [x + u * w, y - v * h, h * size];
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const at = (a, b) => [bx + a * tall * c + b * tall * s, by - b * tall * c + a * tall * s * 0.4];
    // The ears first, then the straw below the band over them.
    const ears = 3 + 4 * eye.see(tall, 8, 14) + 8 * eye.see(tall, 20, 60);
    if (near) solid(ctx, pal, pal.land, corners(at, [-0.08, 0.56, -0.25, 0.9, 0, 1, 0.25, 0.9, 0.08, 0.56]));
    for (let i = 0; i < ears; i++) {
      const p = spread(i) * 2 - 1;
      const top = 0.98 - 0.16 * Math.abs(p) + 0.1 * speck(seed + i, u);
      flick(ctx, ...at(p * 0.07, 0.57), ...at(p * 0.25, top), 0.36 * eye.pen, -p * 0.08);
      lash(ctx, ...at(p * 0.215, top - 0.1), ...at(p * 0.265, top + 0.03), Math.max(0.62 * eye.pen, tall * 0.014), 0.1);
    }
    const foot = corners(at, [-0.08, 0.56, -0.13, 0.3, -0.21, 0, 0, -0.03, 0.21, 0, 0.13, 0.3, 0.08, 0.56]);
    if (near) solid(ctx, pal, pal.land, foot);
    swell(ctx, foot.slice(0, 6), 0.5 * eye.pen);
    swell(ctx, foot.slice(8), 0.9 * eye.pen);
    rungs(tall * 0.3, 2.6, eye, (t, grown) => {
      const k = speck(seed + t * 64, u);
      if (k > 0.25 + 0.75 * t) return;
      flick(ctx, ...at(t * 0.36 - 0.18, 0.03 * k), ...at((t * 0.36 - 0.18) * 0.5, 0.2 + 0.28 * k * grown), 0.46 * eye.pen);
    });
    for (const d of [0.55, 0.585]) lash(ctx, ...at(-0.09, d), ...at(0.09, d), 0.62 * eye.pen, -0.2);
  }
}

// Fresh earth that a mole has thrown up.
function molehills(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 2 + (seed % 3);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const [a, b] = [x + (spread(i) - 0.5) * w * 1.1, y + (speck(i, seed) - 0.6) * w * 0.3];
    const [r, tall] = [h * (0.75 + 0.35 * k), h * (0.7 + 0.3 * k)];
    const near = eye.see(r, 4, 9);
    const dome = curve(near ? 8 : 5, (t) => [a - Math.cos(t * Math.PI) * r, b - Math.sin(t * Math.PI) ** 1.3 * tall]);
    if (near) solid(ctx, pal, pal.land, dome);
    swell(ctx, rough(dome, 3.4 * eye.px, 0.2), 0.52 * eye.pen, { taper: 0.6 });
    const crumbs = 5 + 8 * near + 40 * eye.see(r, 8, 40);
    for (let j = 0; j < crumbs; j++) {
      const [u, v] = [(((j * 0.7549 + k) % 1) - 0.28) * 1.4, (j * 0.5698 + k) % 1];
      if (v > Math.sqrt(Math.max(0, 1 - u * u)) || speck(seed + j, i) > 0.3 + 0.7 * u + 0.3 * (1 - v)) continue;
      const s = Math.max(0.6 * eye.px, r * 0.03);
      lash(ctx, a + u * r - s, b - v * tall * 0.9, a + u * r + s, b - v * tall * 0.9, s * 1.4, 0.5);
    }
    for (let j = 0; j < 4 * near; j++) dot(ctx, a + (speck(seed + i, j) - 0.5) * r * 2.9, b + r * 0.12 * speck(j, seed), Math.max(0.5 * eye.px, r * 0.035));
  }
}

// A pool under a dark bank, with a glint on it.
function pool(ctx, { x, y, w, h, seed }, pal, eye) {
  const cy = y - h / 2;
  const rim = curve(22, (t) => {
    const a = t * TAU;
    const far = 1 + 0.42 * lush(Math.cos(a) * 1.3 + (seed % 97), Math.sin(a) * 1.3);
    return [x + (Math.cos(a) * w * far) / 2, cy + (Math.sin(a) * h * far) / 2];
  });
  solid(ctx, pal, pal.land, rim);
  solid(ctx, pal, pal.river, rim, 0.34);
  const far = rim.slice(22); // the far bank
  swell(ctx, rough(far, 7 * eye.px, 0.08), 0.95 * eye.pen, { taper: 0.6 });
  swell(ctx, rough(rim.slice(0, 24), 7 * eye.px, 0.08), 0.5 * eye.pen, { taper: 0.7 });
  rungs(w, 3, eye, (t, grown) => {
    const [a, b] = down(far, t);
    const long = h * 0.17 * Math.sin(Math.PI * t) * (0.5 + 0.6 * speck(seed, t * 64)) * grown;
    if (long > eye.px) flick(ctx, a, b, a, b + long, 0.5 * eye.pen);
  });
  rungs(h, 3.6, eye, (t, grown) => {
    if (t < 0.2 || t > 0.94) return;
    const half = (w / 2) * Math.sqrt(1 - (2 * t - 1) ** 2) * 0.86;
    const k = speck(seed, t * 64);
    const glint = x - w * 0.16 + (k - 0.5) * w * 0.2;
    const v = cy + (t - 0.5) * h;
    const reach = half * (0.35 + 0.6 * k) * grown;
    if (k < 0.7) lash(ctx, x + half - reach, v, x + half * 0.98, v, 0.4 * eye.pen);
    if (k > 0.4) lash(ctx, glint - reach * 0.5, v, glint - reach * 0.05, v, 0.34 * eye.pen);
  });
  reeds(ctx, { x: x - w * 0.36, y: cy + h * 0.2, w: w * 0.2, h: Math.min(2.2, w * 0.3), seed }, pal, eye);
  blades(ctx, x + w * 0.4, cy - h * 0.2, Math.min(1.1, h * 0.5), 6, seed, eye);
  if (seed % 3 === 0) for (const [u, v] of [[0.08, 0.02], [0.2, 0.16]]) duck(ctx, { x: x + u * w, y: cy + v * h, h: 0.5, seed }, pal, eye);
  blades(ctx, x + w * 0.1, y + h * 0.1, Math.min(0.9, h * 0.4), 7, seed + 1, eye);
}

// Tall grass on a small heap of sand, blown over by the wind from the sea.
function marram(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 11 + 12 * eye.see(w, 26, 90);
  for (let i = 0; i < many; i++) {
    const u = spread(i) - 0.5;
    const k = speck(seed, i);
    const long = h * (0.75 + 0.5 * k) * (1 - 0.6 * Math.abs(u)) * Math.min(1, many - i);
    const [a, b] = [x + u * w * 0.6, y - h * 0.16 * (1 - 4 * u * u) + speck(i, seed) * h * 0.1];
    flick(ctx, a, b, a + long * (0.35 + 0.5 * k + 0.4 * u), b - long * (0.95 - 0.4 * k), 0.56 * eye.pen, 0.2 + 0.1 * k);
  }
  const sand = curve(8, (t) => [x + (t - 0.5) * w * 1.15, y + h * 0.1 - h * 0.2 * Math.sin(Math.PI * t)]);
  swell(ctx, sand.slice(8), 0.4 * eye.pen);
  grains(ctx, { x: x + w * 0.12, y: y + h * 0.2, w: w * 0.9, h: h * 0.3, seed }, pal, eye);
}

// Sand, as dots that thin out to the sides.
function grains(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 12 + 60 * eye.see(w, 14, 160);
  for (let i = 0; i < many; i++) {
    const a = i * 2.39996;
    const far = Math.sqrt(speck(seed, i + 0.5)) * (0.75 + 0.5 * speck(seed, i));
    const r = eye.px * (0.3 + 0.28 * speck(i, seed));
    ctx.rect(x + Math.cos(a) * far * w * 0.5 - r, y - h * 0.5 + Math.sin(a) * far * h * 0.5 - r, 2 * r, 2 * r);
  }
}

// A bleached branch that the sea has brought.
function driftwood(ctx, { x, y, w, h, seed }, pal, eye) {
  const s = seed % 2 ? 1 : -1;
  const k = speck(seed, 1);
  // One limb, from its thick end, bending as it grows.
  const limb = (ax, ay, turn, long, wide, bend) => {
    const at = (t, side) => {
      const a = turn + bend * (t - 0.3);
      const thick = side * wide * (1 - 0.85 * t) * (1 + 0.22 * Math.sin(t * 13 + 9 * k));
      return [ax + s * (Math.cos(a) * long * t - Math.sin(a) * thick), ay - Math.sin(a) * long * t - Math.cos(a) * thick];
    };
    const [top, low] = [curve(9, (t) => at(t, 1)), curve(9, (t) => at(1 - t, -1))];
    solid(ctx, pal, pal.card, [...top, ...low]);
    swell(ctx, top, 0.52 * eye.pen, { taper: 0.4 });
    swell(ctx, low, 0.86 * eye.pen, { taper: 0.4 });
    lash(ctx, ...at(0, 1), ...at(0, -1), 0.6 * eye.pen, 0.3 * s);
    rungs(wide * 2, 2.6, eye, (v, grown) => {
      if (v < 0.12 || v > 0.92) return;
      const from = 0.04 + 0.3 * speck(seed + long, v * 64);
      swell(ctx, curve(4, (t) => at(from + t * 0.4 * grown, 1 - 2 * v)), (0.3 + 0.16 * v) * eye.pen);
    });
  };
  shadow(ctx, x, y, w * 0.9, eye);
  const [ox, oy] = [x - s * w * 0.46, y - h * 0.16];
  limb(ox + s * w * 0.3, oy - h * 0.04, 0.75 + 0.3 * k, w * 0.36, h * 0.1, 0.5);
  limb(ox + s * w * 0.56, oy - h * 0.16, 0.95, w * 0.2, h * 0.06, -0.4);
  limb(ox, oy, 0.06, w, h * 0.17, 0.24 + 0.2 * k);
}

// Shells, and now and then a starfish.
function shells(ctx, { x, y, w, seed }, pal, eye) {
  const many = 3 + (seed % 3);
  for (let i = 0; i < many; i++) {
    const k = speck(seed, i);
    const r = w * (0.07 + 0.045 * k);
    const [a, b] = [x + (spread(i) - 0.5) * w, y + (speck(i, seed) - 0.5) * w * 0.4];
    if (eye.see(r, 1.8)) [cockle, whelk, cockle, star][(seed + i * 5) % 4](ctx, a, b, r, k * TAU, pal, eye);
    else for (const bend of [0.9, -0.4]) lash(ctx, a - r, b, a + r, b + r * (k - 0.5), 0.55 * eye.pen, bend);
  }
}

function cockle(ctx, x, y, r, turn, pal, eye) {
  const lean = Math.sin(turn) * 0.5;
  const at = (a, far) => [x + Math.sin(a + lean) * r * far, y + r * 0.5 - Math.cos(a + lean) * r * far * 1.25];
  const rim = curve(8, (t) => at((t - 0.5) * 2.1, 1));
  solid(ctx, pal, pal.card, [x, y + r * 0.5, ...rim]);
  for (let i = 2; i < rim.length; i += 2) lash(ctx, rim[i - 2], rim[i - 1], rim[i], rim[i + 1], 0.55 * eye.pen, 0.3);
  const many = 3 + 4 * eye.see(r, 4, 9);
  for (let i = 0; i < many; i++) flick(ctx, x, y + r * 0.5, ...at((spread(i) - 0.5) * 2, 0.9), 0.5 * eye.pen);
  lash(ctx, ...at(-1.05, 1), x, y + r * 0.5, 0.5 * eye.pen);
  lash(ctx, ...at(1.05, 1), x, y + r * 0.5, 0.7 * eye.pen);
}

function whelk(ctx, x, y, r, turn, pal, eye) {
  const s = Math.cos(turn) < 0 ? -1 : 1;
  const at = (u, v) => [x + s * u * r, y - v * r];
  const body = corners(at, [-1.2, 0.25, -0.6, 0.62, 0.1, 0.78, 0.7, 0.5, 0.95, 0, 0.7, -0.45, 0, -0.4, -0.6, -0.1, -1.2, 0.25]);
  solid(ctx, pal, pal.card, smooth(body, 2));
  swell(ctx, smooth(body, 2), 0.6 * eye.pen, { taper: 0.4 });
  for (const [u, k] of [[-0.75, 0.24], [-0.4, 0.4], [0.05, 0.56]]) lash(ctx, ...at(u - 0.1, 0.25 + k * 0.5), ...at(u + 0.1, 0.12 - k * 0.7), 0.5 * eye.pen, -0.24);
  lash(ctx, ...at(0.3, -0.3), ...at(0.85, 0.2), 0.8 * eye.pen, 0.3);
}

function star(ctx, x, y, r, turn, pal, eye) {
  const line = curve(10, (t) => {
    const a = turn + t * TAU;
    const far = Math.round(t * 10) % 2 ? 0.42 : 1.15;
    return [x + Math.cos(a) * far * r, y + Math.sin(a) * far * r * 0.75];
  });
  solid(ctx, pal, pal.card, smooth(line, 1));
  swell(ctx, smooth(line, 1), 0.6 * eye.pen, { taper: 0.3 });
  if (eye.see(r, 4, 7)) for (let i = 0; i < 10; i += 2) for (const k of [0.35, 0.6, 0.85]) dot(ctx, x + (line[2 * i] - x) * k, y + (line[2 * i + 1] - y) * k, 0.5 * eye.px);
}

// The ribs of some great beast, half under the sand, and its horned skull.
function bones(ctx, { x, y, w, h, seed }, pal, eye) {
  const s = seed % 2 ? 1 : -1;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const tall = h * (0.5 + 0.5 * Math.sin(Math.PI * (0.2 + 0.65 * t))) * (0.88 + 0.2 * speck(seed, i));
    const bx = x + s * (t - 0.66) * w * 0.74;
    const at = (q, off) => [bx + s * (tall * 0.52 * (1 - Math.cos(q * 1.95)) + off * (1 - q * q)), y - Math.sin(q * 1.95) * tall];
    const [out, inner] = [curve(9, (q) => at(q, 0)), curve(9, (q) => at(1 - q, h * 0.085))];
    solid(ctx, pal, pal.card, [...out, ...inner]);
    swell(ctx, out, (s > 0 ? 0.55 : 0.85) * eye.pen, { taper: 0.4 });
    swell(ctx, inner, (s > 0 ? 0.85 : 0.55) * eye.pen, { taper: 0.4 });
    lash(ctx, bx - h * 0.12, y + h * 0.02, bx + h * 0.2, y + h * 0.02, 0.5 * eye.pen, -0.08);
  }
  skull(ctx, { x: x + s * w * 0.42, y: y + h * 0.1, w: h * 0.85, h: h * 0.56 }, pal, eye);
  grains(ctx, { x, y: y + h * 0.24, w, h: h * 0.3, seed }, pal, eye);
}

function skull(ctx, { x, y, w, h }, pal, eye) {
  const at = (u, v) => [x + u * w * 0.5, y - v * h];
  for (const s of [-1, 1]) {
    const horn = corners((u, v) => at(s * u, v), [0.3, 0.84, 0.75, 0.86, 0.98, 1.05, 1, 1.36, 0.8, 1.02, 0.6, 0.68, 0.3, 0.66]);
    solid(ctx, pal, pal.card, smooth(horn, 1));
    swell(ctx, smooth(horn, 2), 0.6 * eye.pen, { taper: 0.4 });
  }
  const face = smooth(corners(at, [-0.28, 0.98, 0.28, 0.98, 0.38, 0.72, 0.26, 0.5, 0.17, 0.12, 0.1, 0, -0.1, 0, -0.17, 0.12, -0.26, 0.5, -0.38, 0.72, -0.28, 0.98]), 1);
  solid(ctx, pal, pal.card, face);
  swell(ctx, face, 0.66 * eye.pen, { taper: 0.3 });
  for (const s of [-1, 1]) {
    lash(ctx, ...at(s * 0.1, 0.6), ...at(s * 0.3, 0.72), Math.max(0.8 * eye.pen, h * 0.13), s * 0.2);
    lash(ctx, ...at(s * 0.05, 0.08), ...at(s * 0.09, 0.24), Math.max(0.5 * eye.pen, h * 0.05));
  }
  shadow(ctx, x + w * 0.05, y, w * 0.5, eye);
}

// Animals that look to the right: an outline as x and y in parts of their
// height, with y going up, legs behind it, and lines on it that go from here to
// there with a width and a bend.
const BEASTS = {
  rabbit: {
    body: [0.5, 0.5, 0.43, 0.62, 0.35, 0.66, 0.34, 0.82, 0.29, 1, 0.22, 0.98, 0.21, 0.8, 0.23, 0.64, 0.14, 0.54, -0.02, 0.58, -0.24, 0.55, -0.4, 0.42, -0.47, 0.32, -0.6, 0.32, -0.62, 0.18, -0.5, 0.12, -0.42, 0, -0.1, -0.01, 0.06, 0, 0.05, 0.07, 0.16, 0.12, 0.2, 0.01, 0.34, 0, 0.38, 0.05, 0.31, 0.12, 0.31, 0.26, 0.39, 0.37, 0.48, 0.42],
    back: [[0.2, 0.62, 0.08, 0.94, 2.2, 0.1]],
    lines: [[-0.3, 0.36, -0.02, 0.06, 0.8, 0.45], [-0.47, 0.32, -0.48, 0.14, 0.6, 0.3], [-0.36, 0.3, -0.28, 0.12, 0.6, -0.1], [-0.2, 0.5, -0.02, 0.5, 0.5, -0.1], [0.16, 0.42, 0.26, 0.3, 0.6, 0], [-0.1, 0.42, 0.06, 0.38, 0.5, 0]],
    eye: [0.38, 0.54],
  },
  fox: {
    body: [1.1, 0.6, 0.94, 0.74, 0.88, 0.78, 0.83, 0.98, 0.75, 0.8, 0.62, 0.7, 0.3, 0.64, 0, 0.64, -0.3, 0.62, -0.45, 0.56, -0.72, 0.5, -1, 0.36, -1.22, 0.16, -0.96, 0.14, -0.68, 0.24, -0.46, 0.38, -0.44, 0.26, -0.52, 0.02, -0.42, 0, -0.32, 0.2, -0.16, 0.3, 0.1, 0.3, 0.3, 0.27, 0.32, 0.14, 0.28, 0, 0.37, 0, 0.44, 0.16, 0.5, 0.32, 0.66, 0.42, 0.8, 0.52, 0.96, 0.52],
    back: [[-0.24, 0.3, -0.18, 0, 3, 0.1], [0.52, 0.32, 0.68, 0.02, 3, -0.1]],
    lines: [[-0.3, 0.56, -0.38, 0.3, 0.7, -0.3], [0.52, 0.62, 0.46, 0.38, 0.7, -0.2], [-0.96, 0.3, -1.12, 0.17, 0.8, 0.2], [-0.9, 0.36, -0.96, 0.18, 0.7, 0.2], [-0.1, 0.36, 0.2, 0.36, 0.6, 0.1], [-0.6, 0.32, -0.8, 0.24, 0.6, 0], [0.7, 0.62, 0.62, 0.5, 0.6, 0]],
    eye: [0.9, 0.66],
  },
  // A small fox that hears the beetles walk under the sand.
  fennec: {
    body: [1.06, 0.6, 0.95, 0.74, 0.91, 0.8, 1.02, 1.2, 0.9, 1.12, 0.79, 0.86, 0.72, 0.86, 0.62, 1.24, 0.55, 1.02, 0.6, 0.76, 0.48, 0.66, 0.3, 0.6, 0, 0.6, -0.3, 0.58, -0.45, 0.5, -0.7, 0.48, -0.98, 0.36, -1.12, 0.18, -0.9, 0.12, -0.66, 0.2, -0.46, 0.34, -0.44, 0.24, -0.5, 0.02, -0.4, 0, -0.32, 0.18, -0.16, 0.28, 0.1, 0.28, 0.3, 0.25, 0.32, 0.14, 0.28, 0, 0.37, 0, 0.44, 0.16, 0.5, 0.32, 0.66, 0.42, 0.8, 0.52, 0.94, 0.52],
    back: [[-0.24, 0.3, -0.18, 0, 2.6, 0.1], [0.52, 0.32, 0.66, 0.02, 2.6, -0.1]],
    lines: [[0.96, 1.1, 0.84, 0.86, 0.9, 0.1], [0.62, 1.1, 0.67, 0.84, 0.9, -0.1], [-0.3, 0.54, -0.38, 0.28, 0.7, -0.3], [0.52, 0.6, 0.46, 0.36, 0.7, -0.2], [-0.92, 0.3, -1.06, 0.18, 1, 0.2], [-0.86, 0.34, -0.92, 0.16, 0.8, 0.2], [-0.1, 0.34, 0.2, 0.34, 0.6, 0.1]],
    eye: [0.88, 0.66],
  },
  deer: {
    body: [0.47, 0.57, 0.43, 0.61, 0.37, 0.66, 0.32, 0.67, 0.23, 0.71, 0.28, 0.63, 0.24, 0.54, 0.18, 0.47, 0.1, 0.43, -0.08, 0.42, -0.25, 0.43, -0.33, 0.38, -0.36, 0.29, -0.32, 0.28, -0.32, 0.15, -0.33, 0, -0.29, 0, -0.27, 0.14, -0.2, 0.24, -0.07, 0.25, 0.07, 0.23, 0.1, 0.17, 0.09, 0, 0.13, 0, 0.15, 0.14, 0.2, 0.25, 0.25, 0.34, 0.31, 0.46, 0.35, 0.53, 0.42, 0.55],
    back: [[-0.2, 0.26, -0.23, 0, 1.5, 0.08], [0.16, 0.24, 0.2, 0, 1.5, -0.04], [0.32, 0.66, 0.29, 1, 1.5, 0.24], [0.277, 0.76, 0.35, 0.86, 1, -0.1], [0.265, 0.84, 0.16, 0.95, 1, 0.1], [0.36, 0.66, 0.39, 1, 1.5, -0.24], [0.403, 0.76, 0.5, 0.83, 1, -0.1], [0.417, 0.84, 0.51, 0.96, 1, -0.1]],
    lines: [[-0.18, 0.39, -0.21, 0.25, 0.7, -0.24], [0.14, 0.4, 0.11, 0.25, 0.7, -0.2], [-0.07, 0.28, 0.06, 0.27, 0.6, 0.1], [0.24, 0.47, 0.21, 0.38, 0.6, 0], [-0.2, 0.41, -0.05, 0.4, 0.5, 0]],
    eye: [0.37, 0.61],
  },
  squirrel: {
    body: [0.46, 0.6, 0.4, 0.71, 0.33, 0.75, 0.31, 0.86, 0.25, 0.75, 0.14, 0.64, 0.02, 0.46, -0.06, 0.26, -0.12, 0.3, -0.18, 0.48, -0.14, 0.66, -0.2, 0.86, -0.36, 0.95, -0.5, 0.86, -0.4, 0.8, -0.5, 0.62, -0.48, 0.34, -0.32, 0.1, -0.1, 0, 0.2, 0, 0.36, 0.02, 0.24, 0.1, 0.28, 0.26, 0.26, 0.38, 0.36, 0.42, 0.44, 0.4, 0.45, 0.46, 0.34, 0.52, 0.4, 0.55],
    lines: [[-0.38, 0.78, -0.36, 0.3, 0.7, -0.24], [-0.3, 0.8, -0.28, 0.36, 0.7, -0.24], [-0.02, 0.24, 0.2, 0.1, 0.8, 0.6], [0.02, 0.4, 0.12, 0.3, 0.6, 0]],
    eye: [0.37, 0.63],
  },
  crow: {
    body: [0.62, 0.72, 0.42, 0.8, 0.34, 0.9, 0.2, 0.92, 0.08, 0.8, -0.1, 0.62, -0.4, 0.42, -0.72, 0.24, -0.66, 0.16, -0.4, 0.22, -0.1, 0.2, 0.14, 0.26, 0.3, 0.46, 0.36, 0.66],
    back: [[0.02, 0.24, 0.06, 0, 1.2, 0], [0.12, 0.26, 0.16, 0, 1.2, 0]],
    dark: true,
  },
  wader: {
    body: [0.72, 0.56, 0.4, 0.86, 0.3, 0.92, 0.18, 0.86, 0.08, 0.7, -0.16, 0.62, -0.5, 0.42, -0.3, 0.4, -0.06, 0.36, 0.12, 0.42, 0.26, 0.6, 0.36, 0.76],
    back: [[0, 0.4, -0.04, 0, 0.9, 0.06], [0.08, 0.4, 0.1, 0, 0.9, -0.06]],
    lines: [[0.05, 0.6, -0.34, 0.42, 0.8, 0.1], [0, 0.52, -0.2, 0.42, 0.7, 0.1]],
    eye: [0.3, 0.83],
  },
  finch: {
    body: [0.6, 0.66, 0.42, 0.8, 0.28, 0.88, 0.1, 0.8, -0.06, 0.6, -0.4, 0.4, -0.74, 0.3, -0.7, 0.22, -0.36, 0.22, -0.06, 0.16, 0.18, 0.2, 0.38, 0.4, 0.42, 0.6],
    back: [[0, 0.2, 0, 0, 0.9, 0], [0.1, 0.2, 0.12, 0, 0.9, 0]],
    lines: [[0.08, 0.6, -0.42, 0.32, 1, 0.14], [0.02, 0.46, -0.3, 0.3, 0.8, 0.14], [0.2, 0.3, 0.3, 0.42, 0.6, -0.2]],
    eye: [0.34, 0.72],
  },
  duck: {
    body: [0.78, 0.6, 0.6, 0.72, 0.5, 0.84, 0.34, 0.82, 0.28, 0.62, 0.2, 0.42, -0.1, 0.46, -0.4, 0.4, -0.7, 0.5, -0.62, 0.22, -0.4, 0.06, 0, 0, 0.36, 0.08, 0.48, 0.28, 0.5, 0.52, 0.6, 0.58],
    lines: [[0.12, 0.34, -0.5, 0.32, 1, 0.24], [0, 0.24, -0.4, 0.22, 0.7, 0.2], [-0.4, -0.12, 0.5, -0.12, 0.6, 0]],
    eye: [0.5, 0.7],
  },
  frog: {
    body: [0.62, 0.56, 0.5, 0.78, 0.4, 0.94, 0.26, 0.9, 0.22, 0.76, -0.1, 0.62, -0.44, 0.34, -0.5, 0.12, -0.3, 0, 0.1, 0.02, 0.04, 0.12, 0.26, 0.2, 0.3, 0, 0.5, 0, 0.44, 0.14, 0.46, 0.34, 0.6, 0.44],
    lines: [[-0.36, 0.36, 0.08, 0.1, 0.9, 0.5], [0.3, 0.52, 0.6, 0.52, 0.7, -0.14], [-0.2, 0.46, -0.1, 0.5, 0.7, 0], [0, 0.56, 0.1, 0.6, 0.7, 0]],
    eye: [0.37, 0.82],
  },
};

// Up close they have the color of their coat, and what of it has another one: shapes that end
// wherever the animal does.
const COATS = {
  fox: ['russet', ['linen', [-1.4, 0.05, -1.3, 0.3, -1.02, 0.37, -0.92, 0.28, -0.96, 0.08]], ['linen', [0.42, 0.18, 0.48, 0.44, 0.7, 0.56, 0.9, 0.62, 1.16, 0.61, 0.96, 0.44, 0.66, 0.32]], ['umber', [-0.62, -0.1, -0.62, 0.13, 0.52, 0.13, 0.52, -0.1]]],
  fennec: ['camel', ['umber', [-1.3, 0.05, -1.2, 0.3, -1.0, 0.37, -0.95, 0.26, -0.98, 0.08]], ['linen', [0.42, 0.18, 0.48, 0.42, 0.7, 0.54, 0.9, 0.6, 1.1, 0.58, 0.94, 0.42, 0.66, 0.32]], ['rose', [0.86, 0.86, 0.95, 1.08, 1.0, 1.12, 0.95, 0.92]], ['rose', [0.63, 0.82, 0.58, 1.02, 0.61, 1.12, 0.69, 0.86]]],
  deer: ['ox', ['linen', [-0.4, 0.44, -0.31, 0.43, -0.28, 0.32, -0.34, 0.26, -0.42, 0.28]], ['flax', [-0.24, 0.2, -0.18, 0.29, 0, 0.3, 0.13, 0.28, 0.13, 0.2]], ['flax', [0.18, 0.3, 0.2, 0.42, 0.31, 0.56, 0.45, 0.58, 0.44, 0.52, 0.34, 0.46, 0.27, 0.32]],
    ...[[-0.24, 0.38], [-0.17, 0.4], [-0.09, 0.38], [-0.02, 0.4], [0.05, 0.37], [-0.21, 0.34], [-0.13, 0.35], [-0.05, 0.34], [0.02, 0.345]].map(([a, b]) => ['linen', [a - 0.009, b, a, b + 0.009, a + 0.009, b, a, b - 0.009]])],
  squirrel: ['copper', ['linen', [0.34, 0.5, 0.2, 0.4, 0.17, 0.24, 0.24, 0.06, 0.42, 0.06, 0.42, 0.42]]],
  wader: ['linen', ['walnut', [-0.62, 0.44, -0.18, 0.68, 0.1, 0.74, 0.18, 0.62, 0.02, 0.5, -0.28, 0.43]], ['black', [0.38, 0.92, 0.44, 0.8, 0.8, 0.6, 0.72, 0.5, 0.36, 0.76]]],
  frog: ['moss', ['linen', [0.24, 0.16, 0.3, 0.42, 0.46, 0.52, 0.64, 0.5, 0.5, 0.3, 0.46, 0.1]]],
};
// Some are the same as elsewhere: the drawing, its size and its shadow.
const SAME = { rabbit: [AFIELD.rabbit, 0.82, 1.5], crow: [AFIELD.crow, 1.3, 1.6], finch: [AFIELD.finch, 1.4, 1], duck: [YARD.duck, 1.1, 0] };

const animal = (name) => (ctx, { x, y, h, seed }, flat, eye) => {
  const near = eye.see(h, 5, 9);
  if (!near) return;
  const { body, back = [], lines = [], eye: look, dark } = BEASTS[name];
  const s = seed % 2 ? 1 : -1;
  const at = (u, v) => [x + s * u * h, y - v * h];
  if (full(ctx, SAME[name], x, y, flat, eye, s, seed)) return;
  const [coat, ...patches] = COATS[name] ?? [];
  const warm = coat ? warmth(eye) : 0;
  const pal = warm ? { ...flat, soft: blend(flat.soft, flat.ink, 0.8 * warm) } : flat;
  if (warm) {
    ink(ctx);
    ctx.fillStyle = pal.soft;
  }
  const outline = corners(at, body);
  const shape = smooth([...outline, outline[0], outline[1]], eye.see(h, 13) ? 2 : 1);
  if (warm) shadow(ctx, x, y, h * 0.5, eye);
  else lash(ctx, ...at(-0.7, -0.02), ...at(0.9, -0.02), 0.5 * eye.pen * near);
  for (const [a, b, c, d, wide, bend] of back) flick(ctx, ...at(a, b), ...at(c, d), Math.max(wide * 0.6 * eye.pen, h * 0.02 * wide) * near, bend * s);
  solid(ctx, pal, dyed(dark ? pal.soft : pal.card, coat, warm, pal), shape, near);
  if (warm) {
    const draw = (right, low) => trace(ctx, shape.map((v, i) => v + (i % 2 ? low : right)));
    ctx.save();
    draw(0, 0);
    ctx.clip();
    ctx.globalAlpha *= warm;
    for (const [tint, line] of patches) {
      const patch = corners(at, line);
      ctx.fillStyle = tone(tint, pal);
      ctx.beginPath();
      trace(ctx, smooth([...patch, patch[0], patch[1]], 1));
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    draw(0, 0);
    sunlit(ctx, x, y, h, body, warm, pal, draw);
    ctx.beginPath();
    ctx.fillStyle = pal.soft;
  }
  swell(ctx, shape, (dark ? 0.4 : 0.62) * eye.pen * near, { taper: 0.3 });
  for (const [a, b, c, d, wide, bend] of lines) flick(ctx, ...at(a, b), ...at(c, d), wide * 0.6 * eye.pen * near, bend * s);
  if (look) dot(ctx, ...at(...look), Math.max(0.5 * eye.px, h * (name === 'deer' ? 0.012 : 0.03)));
  if (!dark) fur(ctx, shape, h * 0.09, eye);
  if (!warm) return;
  ink(ctx);
  ctx.fillStyle = flat.soft;
};

// Draws one that is known from elsewhere, once it can be told. What waits to be inked
// comes first.
function full(ctx, known, x, y, pal, eye, turn, seed) {
  if (!known) return false;
  ink(ctx);
  const [draw, size, wide] = known;
  const done = stand(ctx, draw, x, y, pal, eye, { size, turn, seed, wide });
  ctx.beginPath();
  return done;
}

// Short strokes inside an outline, where it turns away from the light.
function fur(ctx, shape, long, eye) {
  const near = eye.see(long, 1.2, 3);
  if (!near) return;
  let area = 0;
  for (let i = 2; i < shape.length; i += 2) area += shape[i - 2] * shape[i + 1] - shape[i] * shape[i - 1];
  const turn = Math.sign(area);
  for (let i = 2; i < shape.length; i += 2) {
    const [ax, ay, bx, by] = [shape[i - 2], shape[i - 1], shape[i], shape[i + 1]];
    const step = Math.hypot(bx - ax, by - ay) || 1e-6;
    const [nx, ny] = [(turn * (by - ay)) / step, (-turn * (bx - ax)) / step];
    const k = speck(ax, by);
    const dark = (nx * 0.45 + ny * 0.85) * Math.min(1, (step * eye.k) / (1.2 + 1.6 * k));
    if (dark < 0.1) continue;
    flick(ctx, ax, ay, ax - long * (0.3 * nx + 0.5) * (0.5 + k) * dark, ay - long * (0.9 * ny + 0.15) * (0.5 + k) * dark, 0.38 * eye.pen * near);
  }
}

// The outline of something long and bent, with how thick it is to each side.
function tube(n, at, thick) {
  const [top, low] = [[], []];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = at(t);
    const [a, b] = at(Math.max(0, t - 0.02));
    const [c, d] = at(Math.min(1, t + 0.02));
    const k = thick(t) / (Math.hypot(c - a, d - b) || 1);
    top.push(x + (d - b) * k, y - (c - a) * k);
    low.unshift(x - (d - b) * k, y + (c - a) * k);
  }
  return [...top, ...low];
}

function hedgehog(ctx, { x, y, h, seed }, pal, eye) {
  const near = eye.see(h, 5, 9);
  const s = seed % 2 ? 1 : -1;
  const at = (u, v) => [x + s * u * h, y - v * h];
  const body = smooth(corners(at, [-0.85, 0.1, -0.7, 0.6, -0.1, 0.9, 0.5, 0.66, 0.8, 0.36, 1.18, 0.2, 1.14, 0.1, 0.7, 0.02, -0.7, 0, -0.85, 0.1]), 1);
  solid(ctx, pal, dyed(pal.card, 'hound', warmth(eye), pal), body, near);
  swell(ctx, body.slice(16), 0.6 * eye.pen * near, { taper: 0.2 });
  for (const u of [-0.5, -0.3, 0.4, 0.58]) flick(ctx, ...at(u, 0.05), ...at(u + 0.1, -0.05), 1.1 * eye.pen * near);
  dot(ctx, ...at(1.16, 0.16), h * 0.05 * near);
  dot(ctx, ...at(0.86, 0.29), h * 0.035 * near);
  // Rows of spines, all of them laid back.
  for (let i = 0; i < 90 * near; i++) {
    const a = Math.PI * (0.06 + 0.92 * spread(i));
    const far = 0.3 + 0.62 * Math.sqrt(speck(seed, i));
    const [u, v] = [Math.cos(a) * far * 0.8 - 0.14, Math.sin(a) * far * 0.86 + 0.08];
    flick(ctx, ...at(u, v), ...at(u + 0.13 * Math.cos(a) - 0.1, v + 0.15 * Math.sin(a) + 0.02), 0.5 * eye.pen * near);
  }
}

function lizard(ctx, { x, y, w, seed }, pal, eye) {
  const near = eye.see(w, 9, 16);
  const s = seed % 2 ? 1 : -1;
  const at = (t) => [x + s * (t - 0.5) * w, y - w * 0.05 + Math.sin(t * 7) * w * 0.07 * (1.15 - t)];
  const body = tube(18, at, (t) => w * (t < 0.45 ? 0.006 + 0.07 * t : t < 0.82 ? 0.042 : t < 0.88 ? 0.026 : 0.036 * Math.sqrt(1.001 - t) * 2.6));
  for (const [t, a, b, c, d] of [[0.47, 0.03, 0.09, -0.07, 0.12], [0.5, 0.05, -0.08, -0.04, -0.12], [0.78, -0.03, 0.09, 0.07, 0.12], [0.8, 0, -0.08, 0.1, -0.1]]) {
    const [p, q] = at(t);
    const [e, f] = [p + s * a * w, q + b * w];
    lash(ctx, p, q, e, f, Math.max(0.8 * eye.pen, w * 0.02) * near);
    for (const v of [-0.02, 0.015]) lash(ctx, e, f, p + s * c * w, q + (d + v) * w, Math.max(0.6 * eye.pen, w * 0.01) * near);
  }
  solid(ctx, pal, dyed(pal.card, 'moss', warmth(eye), pal), body, near);
  swell(ctx, [...body, body[0], body[1]], 0.56 * eye.pen * near, { taper: 0.2 });
  rungs(0.4 * w, 2.6, eye, (t, grown) => {
    const [p, q] = at(0.36 + 0.46 * t);
    lash(ctx, p, q - w * 0.03, p + s * w * 0.012, q + w * 0.03, 0.6 * eye.pen * near * grown);
  });
  dot(ctx, at(0.94)[0], at(0.94)[1] - w * 0.012, Math.max(0.5 * eye.px, w * 0.009) * near);
}

// It winds from one end to the other, and its back is striped.
function snake(ctx, { x, y, w, seed }, pal, eye) {
  const near = eye.see(w, 12, 20);
  const s = seed % 2 ? 1 : -1;
  const at = (t) => [x + s * (t - 0.5) * w, y - w * 0.1 + Math.sin(t * 17 + 1) * w * 0.06 * (1.1 - 0.6 * t * t)];
  const thick = (t) => w * (t < 0.92 ? 0.004 + 0.028 * Math.min(1, t * 2.4) : 0.034 * Math.sqrt(Math.max(0, 1 - ((t - 0.95) / 0.052) ** 2)) + 0.004);
  const body = tube(44, at, thick);
  solid(ctx, pal, dyed(pal.card, 'weld', warmth(eye), pal), body, near);
  swell(ctx, [...body, body[0], body[1]], 0.56 * eye.pen * near, { taper: 0.2 });
  rungs(w * 1.4, 3, eye, (t, grown) => {
    if (t > 0.9) return;
    const [p, q] = at(t);
    lash(ctx, p, q - thick(t), p + s * w * 0.01, q + thick(t), 0.8 * eye.pen * near * grown);
  });
  const [p, q] = at(1);
  for (const v of [-1, 1]) flick(ctx, p, q, p + s * w * 0.05, q + v * w * 0.014, 0.5 * eye.pen * near);
}

function crab(ctx, { x, y, h, seed }, pal, eye) {
  const near = eye.see(h, 5, 9);
  const shelled = dyed(pal.card, 'madder', warmth(eye), pal);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const [a, b] = [x + s * h * (0.7 + 0.12 * i), y - h * (0.5 - 0.1 * i)];
      flick(ctx, x + s * h * 0.45, y - h * 0.4, a, b, 0.9 * eye.pen * near);
      flick(ctx, a, b, a + s * h * 0.2, y + h * 0.05 * (i - 1), 0.7 * eye.pen * near);
    }
    flick(ctx, x + s * h * 0.5, y - h * 0.5, x + s * h * 0.95, y - h * 0.86, 1.2 * eye.pen * near, -0.2 * s);
    const claw = corners((u, v) => [x + s * h * u, y - h * v], [0.9, 0.8, 0.72, 1.12, 0.9, 1.24, 0.94, 1.04, 1.12, 1.16, 1.1, 0.9, 0.9, 0.8]);
    solid(ctx, pal, shelled, claw, near);
    swell(ctx, claw, 0.56 * eye.pen * near, { taper: 0.3 });
    lash(ctx, x + s * h * 0.16, y - h * 0.7, x + s * h * 0.2, y - h * 0.9, 0.8 * eye.pen * near);
    dot(ctx, x + s * h * 0.2, y - h * 0.92, h * 0.05 * near);
  }
  const shell = curve(16, (t) => [x + Math.cos(t * TAU) * h * 0.62, y - h * 0.44 + Math.sin(t * TAU) * h * (Math.sin(t * TAU) > 0 ? 0.26 : 0.34)]);
  solid(ctx, pal, shelled, shell, near);
  if (seed % 2) solid(ctx, pal, pal.red, shell, 0.4 * near);
  swell(ctx, shell, 0.62 * eye.pen * near, { taper: 0.3 });
  lash(ctx, x - h * 0.3, y - h * 0.5, x + h * 0.3, y - h * 0.5, 0.4 * eye.pen * near, 0.3);
}

// A few of them over the grass, and the way that one of them has come.
function butterflies(ctx, { x, y, w, h, seed }, pal, eye) {
  const r = h * 0.17;
  const near = eye.see(r, 3, 6);
  if (!near) return;
  for (let i = 0; i < 2 + (seed % 2); i++) {
    const [cx, cy] = [x + (((i * 0.618 + speck(seed, 3)) % 1) - 0.5) * w, y - h * (0.35 + 0.65 * speck(seed, i))];
    const turn = (speck(i, seed) - 0.5) * 1.2;
    const at = (a, b) => [cx + r * (a * Math.cos(turn) - b * Math.sin(turn)), cy + r * (a * Math.sin(turn) + b * Math.cos(turn))];
    for (const s of [-1, 1]) {
      const wing = smooth(corners(at, [0, 0, s * 0.5, -0.95, s * 1.15, -0.85, s * 0.95, -0.1, s * 0.8, 0.5, s * 0.35, 0.66, 0, 0]), 2);
      const warm = warmth(eye);
      solid(ctx, pal, i ? dyed(pal.card, i % 2 ? 'weld' : 'woad', warm, pal) : pal.red, wing, i ? near : (0.6 + 0.3 * warm) * near);
      swell(ctx, wing, 0.5 * eye.pen * near, { taper: 0.3 });
      lash(ctx, ...at(0, 0), ...at(s * 0.85, -0.6), 0.4 * eye.pen * near);
      lash(ctx, ...at(0, 0.05), ...at(s * 0.95, -0.1), 0.4 * eye.pen * near);
      flick(ctx, ...at(0, -0.35), ...at(s * 0.3, -0.95), 0.4 * eye.pen * near);
    }
    lash(ctx, ...at(0, -0.45), ...at(0, 0.55), Math.max(0.9 * eye.pen, r * 0.2) * near);
    if (!i) for (let j = 1; j < 16; j++) dot(ctx, ...at(-j * 0.42 + Math.sin(j * 0.8) * 0.5, 0.9 + Math.cos(j * 0.8) * 0.8 + j * 0.1), 0.42 * eye.px * near);
  }
}

// An old coat on two poles, and a crow that is not afraid of it.
function scarecrow(ctx, { x, y, h, seed }, pal, eye) {
  const s = seed % 2 ? 1 : -1;
  const at = (u, v) => [x + s * u * h, y - v * h];
  if (full(ctx, [strawman, 1.5, 2.4], x, y, pal, eye, s, seed)) return crow(ctx, { x: x - s * 0.55, y: y - 1.04, h: 0.45, seed: seed + 1 }, pal, eye);
  shadow(ctx, x + h * 0.06, y, h * 0.5, eye);
  flick(ctx, ...at(0, 0.6), ...at(0.01, -0.02), Math.max(1.4 * eye.pen, h * 0.04));
  lash(ctx, ...at(-0.44, 0.7), ...at(0.44, 0.75), Math.max(1.3 * eye.pen, h * 0.03));
  const coat = corners(at, [-0.07, 0.8, -0.36, 0.76, -0.38, 0.62, -0.15, 0.62, -0.2, 0.24, -0.1, 0.28, -0.05, 0.2, 0.04, 0.27, 0.12, 0.2, 0.19, 0.26, 0.14, 0.64, 0.36, 0.66, 0.36, 0.8, 0.07, 0.81, -0.07, 0.8]);
  solid(ctx, pal, pal.land, coat);
  swell(ctx, coat, 0.62 * eye.pen, { taper: 0.2 });
  const folds = [[0.02, 0.78, 0.01, 0.27], [0.11, 0.62, 0.14, 0.28], [0.08, 0.6, 0.09, 0.26], [-0.1, 0.6, -0.12, 0.34], [0.16, 0.68, 0.34, 0.69]];
  for (const [a, b, c, d] of folds) flick(ctx, ...at(a, b), ...at(c, d), 0.46 * eye.pen);
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) flick(ctx, ...at(k * 0.36, 0.71), ...at(k * (0.46 + 0.02 * (i % 2)), 0.64 + 0.04 * i), 0.5 * eye.pen); // straw
  solid(ctx, pal, pal.card, (c) => dot(c, ...at(0, 0.88), h * 0.075));
  const head = (k) => at(0.075 * Math.cos(k * 1.57), 0.88 + 0.075 * Math.sin(k * 1.57));
  for (let k = 0; k < 4; k++) lash(ctx, ...head(k), ...head(k + 1), 0.5 * eye.pen, 0.28 * s);
  for (const u of [-0.025, 0.035]) dot(ctx, ...at(u, 0.89), Math.max(0.4 * eye.px, h * 0.01));
  const hat = corners(at, [-0.15, 0.92, -0.07, 0.95, -0.05, 1.05, 0.05, 1.07, 0.07, 0.96, 0.15, 0.94, 0, 0.91, -0.15, 0.92]);
  solid(ctx, pal, pal.shade, hat);
  swell(ctx, hat, 0.66 * eye.pen, { taper: 0.2 });
  const [bx, by] = at(-0.3, 0.77);
  crow(ctx, { x: bx, y: by, h: h * 0.2, seed: seed + 1 }, pal, eye);
}

// Hives of straw on a bench, with bees on their way.
function skeps(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 2 + (seed % 2);
  const seat = y - h * 0.24;
  shadow(ctx, x + w * 0.1, y, w * 0.9, eye);
  for (const u of [-0.42, 0.42]) flick(ctx, x + u * w, seat, x + u * w * 1.04, y, Math.max(1.3 * eye.pen, h * 0.07));
  const bench = [x - w * 0.52, seat, x + w * 0.52, seat, x + w * 0.52, seat + h * 0.07, x - w * 0.52, seat + h * 0.07, x - w * 0.52, seat];
  const warm = warmth(eye);
  solid(ctx, pal, dyed(pal.land, 'pale', warm, pal), bench);
  swell(ctx, bench, 0.56 * eye.pen, { taper: 0.2 });
  for (let i = 0; i < many; i++) {
    const [c, r] = [x + ((i + 0.5) / many - 0.5) * w * 0.94, (w / many) * 0.4];
    const tall = h * (0.62 + 0.12 * speck(seed, i));
    const reach = (v) => r * Math.cos(Math.min(1, v * 1.02) ** 2.4 * Math.PI * 0.5) ** 0.55;
    const dome = [...curve(10, (t) => [c - reach(t), seat - t * tall]), ...curve(10, (t) => [c + reach(1 - t), seat - (1 - t) * tall])];
    solid(ctx, pal, dyed(pal.card, 'corn', warm, pal), dome);
    rungs(tall, 2.8, eye, (t, grown) => {
      if (t < 0.05 || t > 0.93) return;
      lash(ctx, c - reach(t) * (0.95 - 1.1 * (1 - grown)), seat - t * tall, c + reach(t) * 0.97, seat - t * tall, 0.46 * eye.pen, -0.09);
    });
    swell(ctx, dome.slice(0, 22), 0.56 * eye.pen, { taper: 0.3 });
    swell(ctx, dome.slice(20), 0.95 * eye.pen, { taper: 0.3 });
    const door = curve(6, (t) => [c - r * 0.1 - Math.cos(t * Math.PI) * r * 0.24, seat - Math.sin(t * Math.PI) * tall * 0.24]);
    solid(ctx, pal, pal.soft, door);
  }
  for (let i = 0; i < 9; i++) dot(ctx, x + (speck(seed, i + 9) - 0.4) * w * 1.4, seat - h * (0.2 + 1.1 * speck(i, seed)), Math.max(0.5 * eye.px, 0.03) * eye.see(h, 14, 24));
}

// A sword in a stone, waiting for the right hand.
function sword(ctx, { x, y, w, h, seed }, pal, eye) {
  const at = (u, v) => [x + u * h - v * h * 0.12, y - v * h];
  const blade = corners(at, [-0.035, 0.3, -0.035, 0.7, 0.035, 0.7, 0.035, 0.3]);
  solid(ctx, pal, dyed(pal.card, 'steel', warmth(eye), pal), blade);
  swell(ctx, blade.slice(0, 4), 0.5 * eye.pen, { taper: 0.2 });
  swell(ctx, blade.slice(4), 0.8 * eye.pen, { taper: 0.2 });
  lash(ctx, ...at(0, 0.34), ...at(0, 0.68), 0.36 * eye.pen);
  lash(ctx, ...at(-0.17, 0.69), ...at(0.17, 0.71), Math.max(1.5 * eye.pen, h * 0.05));
  flick(ctx, ...at(0, 0.7), ...at(0, 0.98), Math.max(1.5 * eye.pen, h * 0.06));
  dot(ctx, ...at(0, 0.95), h * 0.045);
  stone(ctx, { x, y, w, h: h * 0.46, seed: 3 * seed }, pal, eye);
}

// A wheel that some cart has lost.
function wheel(ctx, { x, y, h, seed }, pal, eye) {
  const r = h / 2;
  const ring = (k) => curve(20, (t) => [x + Math.cos(t * TAU) * r * 0.82 * k, y - r + Math.sin(t * TAU) * r * k]);
  shadow(ctx, x, y, h, eye);
  const wood = dyed(pal.land, 'cut', warmth(eye), pal);
  solid(ctx, pal, wood, ring(1));
  const near = eye.see(r, 5, 9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + speck(seed, 1);
    if (i !== seed % 11) lash(ctx, x, y - r, x + Math.cos(a) * r * 0.72, y - r + Math.sin(a) * r * 0.88, Math.max(1.1 * eye.pen, r * 0.1));
  }
  swell(ctx, ring(1), 0.8 * eye.pen, { taper: 0.2 });
  swell(ctx, ring(0.84), 0.5 * eye.pen * near, { taper: 0.2 });
  solid(ctx, pal, wood, ring(0.2));
  swell(ctx, ring(0.2), 0.6 * eye.pen, { taper: 0.2 });
  blades(ctx, x - r * 0.5, y + r * 0.08, r * 1.2, 7, seed, eye);
  blades(ctx, x + r * 0.4, y + r * 0.12, r * 0.9, 5, seed + 1, eye);
}

// A small boat, pulled up on the sand.
function boat(ctx, { x, y, w, h, seed }, pal, eye) {
  const s = seed % 2 ? 1 : -1;
  const at = (u, v) => [x + s * u * w * 0.5, y - v * h];
  shadow(ctx, x + w * 0.04, y - h * 0.02, w * 0.9, eye);
  const far = curve(10, (t) => at(-0.94 + 1.94 * t, 0.62 + 0.42 * (t * 1.7 - 0.8) ** 2 + 0.06));
  const rim = curve(10, (t) => at(1 - 1.94 * t, 0.34 + 0.6 * ((1 - t) * 1.7 - 0.8) ** 2));
  const keel = curve(10, (t) => at(-0.86 + 1.86 * t ** 0.94, 0.02 + 0.92 * Math.max(0, t - 0.72) ** 1.4 * 6 * 0.6));
  const wood = dyed(pal.land, 'pale', warmth(eye), pal);
  solid(ctx, pal, wood, [...far, ...rim]);
  solid(ctx, pal, pal.shade, [...far, ...rim]);
  for (const u of [-0.45, 0.05, 0.45]) {
    lash(ctx, ...at(u, 0.6), ...at(u + 0.04, 0.42), Math.max(1.6 * eye.pen, h * 0.07));
  }
  const back = [];
  for (let i = rim.length - 2; i >= 0; i -= 2) back.push(rim[i], rim[i + 1]);
  const under = [];
  for (let i = keel.length - 2; i >= 0; i -= 2) under.push(keel[i], keel[i + 1]);
  solid(ctx, pal, wood, [...back, ...under]);
  for (const k of [0.3, 0.58, 0.82]) {
    const plank = curve(10, (t) => {
      const [[a, b], [c, d]] = [down(back, t), down(keel, t)];
      return [a + (c - a) * k, b + (d - b) * k];
    });
    swell(ctx, plank, (0.4 + 0.24 * k) * eye.pen, { taper: 0.4 });
  }
  swell(ctx, far, 0.5 * eye.pen, { taper: 0.3 });
  swell(ctx, back, 0.72 * eye.pen, { taper: 0.3 });
  swell(ctx, keel, 0.95 * eye.pen, { taper: 0.3 });
  lash(ctx, back[0], back[1], keel[0], keel[1], 0.7 * eye.pen);
  // An oar over the side.
  lash(ctx, ...at(-0.2, 0.78), ...at(0.5, 0.02), Math.max(0.9 * eye.pen, h * 0.045));
  lash(ctx, ...at(0.3, 0.24), ...at(0.52, 0), Math.max(1.4 * eye.pen, h * 0.11));
}

// Where the fairies have danced.
function ring(ctx, { x, y, w, h, seed }, pal, eye) {
  const many = 11 + (seed % 4);
  const spots = [];
  for (let i = 0; i < many; i++) {
    const a = ((i + 0.5 * speck(seed, i)) / many) * TAU;
    spots.push([x + Math.cos(a) * w * 0.48, y - h * 0.5 + Math.sin(a) * h * 0.5, i]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [a, b, i] of spots) mushroom(ctx, a, b, w * (0.035 + 0.022 * speck(i, seed)), 39 * i + (seed % 2 ? 13 : 2), pal, eye);
}

const [rabbit, fox, fennec, deer, squirrel, crow, wader, finch, duck, frog] = Object.keys(BEASTS).map(animal);
const KINDS = ['rock', 'hill', 'wood', 'field', 'moor', 'waste', 'shore'];
const [FIELD, WASTE] = [3, 5];
const GROUND = { peak: 'rock', hill: 'hill', tree: 'wood', field: 'field', mill: 'field', tuft: 'moor', ruin: 'moor', dune: 'waste', pyramid: 'waste' };

// For each kind of ground what one finds there, from the largest squares to the
// smallest: the drawing, how wide and how tall. Neighbors in a list also grow
// next to each other on the land.
const GROWS = {
  rock: [
    [[stones, 10, 3.4], [stone, 7, 4.4], [cairn, 4, 4]],
    [[stone, 4.4, 2.8], [stones, 6, 2.2], [stones, 5, 1.7], [thistle, 1.4, 1.5]],
    [[stones, 3, 1.1], [stone, 1.8, 1.2], [pebbles, 3, 0.6], [meadow, 3.4, 0.7], [thistle, 1.1, 1.2]],
    [[pebbles, 1.9, 0.4], [stone, 0.8, 0.5], [tuft, 0.8, 0.8]],
    [[pebbles, 0.9, 0.2], [tuft, 0.4, 0.4]],
  ],
  hill: [
    [[stones, 9, 2.8], [thicket, 6, 3.6], [thicket, 7.4, 4.2]],
    [[stone, 3.4, 2], [stones, 5, 1.6], [meadow, 7, 1.3], [thicket, 3.6, 2.3], [thicket, 4.6, 2.8]],
    [[stones, 3, 1], [thistle, 1.1, 1.3], [meadow, 4, 0.9], [bush, 2.2, 1.4]],
    [[pebbles, 1.9, 0.4], [meadow, 2, 0.6], [tuft, 0.8, 0.8]],
    [[pebbles, 0.9, 0.2], [tuft, 0.4, 0.4]],
  ],
  wood: [
    [[trunk, 8, 1.6], [thicket, 8, 4.6]],
    [[trunk, 5.5, 1.1], [stump, 2.4, 1.3], [mushrooms, 2.2, 1.3], [fern, 3, 1.5], [sapling, 1.6, 3.4], [thicket, 4.6, 3]],
    [[leaves, 3, 0.8], [mushrooms, 1.5, 0.9], [fern, 2, 1], [sapling, 1, 2], [meadow, 3.6, 0.8], [bush, 2.2, 1.5]],
    [[leaves, 1.7, 0.5], [mushrooms, 0.9, 0.6], [fern, 1.1, 0.6], [tuft, 0.8, 0.8]],
    [[leaves, 0.9, 0.3], [tuft, 0.4, 0.4]],
  ],
  field: [
    [[rick, 4, 3.3], [thicket, 6, 3.6], [thicket, 8, 4.6]],
    [[rick, 3, 2.6], [stook, 2.4, 1.8], [molehills, 3.4, 0.7], [meadow, 8, 1.4], [meadow, 7, 1.2], [thicket, 4.6, 2.8]],
    [[molehills, 1.8, 0.5], [meadow, 4, 0.9], [meadow, 4, 1], [bush, 2.2, 1.4]],
    [[meadow, 2, 0.6], [tuft, 0.8, 0.8]],
    [[tuft, 0.4, 0.4]],
  ],
  moor: [
    [[pool, 10, 3], [stones, 8, 2.6]],
    [[pool, 5.4, 1.7], [reeds, 3, 2.1], [cotton, 3.4, 1.4], [meadow, 7, 1.3], [heather, 3.4, 1.2]],
    [[reeds, 1.6, 1.4], [cotton, 2, 1], [meadow, 4, 1], [heather, 2, 0.8], [stones, 2.6, 0.9]],
    [[tuft, 0.9, 0.9], [meadow, 2, 0.6], [heather, 1, 0.5]],
    [[tuft, 0.4, 0.45]],
  ],
  waste: [
    [[cracks, 13, 4.6], [ripples, 12, 3.8], [ripples, 10, 3.2], [stones, 9, 2.8], [spires, 5.4, 5]],
    [[cracks, 7, 2.6], [ripples, 7, 2.6], [ripples, 6, 2.2], [tracks, 9, 1.3], [shrub, 2.4, 1.8], [aloe, 2.2, 1.6], [stone, 4, 2.2], [stones, 5, 1.6], [spires, 3, 2.9]],
    [[cracks, 3.6, 1.4], [ripples, 4.4, 1.6], [ripples, 3.6, 1.3], [grains, 4, 1.4], [gourds, 2, 0.6], [shrub, 1.4, 1], [aloe, 1.3, 1], [stones, 2.6, 0.9]],
    [[ripples, 2.4, 0.9], [ripples, 2, 0.8], [grains, 2, 0.7], [shrub, 0.7, 0.5], [pebbles, 1.9, 0.3]],
    [[grains, 1, 0.4], [pebbles, 0.9, 0.2]],
  ],
  shore: [
    [[driftwood, 7, 2.2], [marram, 5, 2], [stones, 8, 2.4]],
    [[driftwood, 4, 1.4], [grains, 8, 2.2], [marram, 3.4, 1.4], [stones, 4.4, 1.4]],
    [[shells, 2.4, 0.8], [grains, 4.4, 1.4], [marram, 1.8, 0.8], [stones, 2.4, 0.8]],
    [[shells, 1.3, 0.5], [grains, 2.2, 0.8], [pebbles, 1.9, 0.3]],
    [[grains, 1, 0.4], [pebbles, 0.9, 0.2]],
  ],
};
// Rarer things and animals: the drawing, how wide and how tall, and in how many
// of the squares there is one.
const GUESTS = {
  rock: [[finch, 0.6, 0.42, 0.02], [crow, 0.8, 0.55, 0.01], [lizard, 1.1, 0.3, 0.015], [sword, 1.8, 1.7, 0.0008]],
  hill: [[rabbit, 0.7, 0.55, 0.03], [finch, 0.6, 0.42, 0.03], [butterflies, 2.4, 1.6, 0.02], [fox, 1.8, 0.8, 0.006], [wheel, 1.3, 1.3, 0.004], [sword, 1.8, 1.7, 0.0008]],
  wood: [[deer, 1.9, 2.5, 0.014], [squirrel, 0.7, 0.62, 0.02], [hedgehog, 0.9, 0.42, 0.016], [fox, 1.8, 0.8, 0.007], [finch, 0.6, 0.42, 0.02], [ring, 3.4, 1.3, 0.008]],
  field: [[rabbit, 0.7, 0.55, 0.03], [finch, 0.6, 0.42, 0.04], [butterflies, 2.4, 1.6, 0.03], [crow, 0.8, 0.55, 0.015], [scarecrow, 2, 2.3, 0.016], [skeps, 2.6, 1.5, 0.01], [hedgehog, 0.9, 0.42, 0.01], [wheel, 1.3, 1.3, 0.004]],
  moor: [[wader, 1, 0.95, 0.03], [frog, 0.5, 0.36, 0.03], [butterflies, 2.4, 1.6, 0.02]],
  waste: [[lizard, 1.1, 0.3, 0.03], [snake, 2, 0.4, 0.016], [bones, 4.4, 1.9, 0.01], [crow, 0.8, 0.55, 0.008], [fennec, 1, 0.62, 0.02], [scarab, 0.6, 0.34, 0.02]],
  shore: [[wader, 0.9, 0.8, 0.04], [crab, 0.9, 0.42, 0.03], [boat, 4.4, 1.3, 0.008]],
};
const OPEN = new Set([meadow, pebbles, leaves, grains, shells, tuft]); // smaller things may stand among these

const FIRM = new Set([thicket, bush, rick, stook, sapling]); // faint ones would look unfinished

// What stands nearest decides what kind of ground a place is. With how far it
// is from the shore this is worked out once for each world.
const surveys = new WeakMap();

function survey(world) {
  if (surveys.has(world)) return surveys.get(world);
  const n = COLS * ROWS;
  const kind = new Uint8Array(n);
  const near = new Float32Array(n).fill(1e6);
  const shore = new Float32Array(n).fill(1e6);
  const mark = (f, x, y) => {
    const i = node(x, y);
    near[i] = 0;
    kind[i] = KINDS.indexOf(GROUND[f.type]);
  };
  for (const f of world.features) {
    mark(f, f.x, f.y);
    if (f.type === 'peak') for (const s of [-0.35, 0.35]) mark(f, f.x + s * f.w, f.y);
  }
  for (const line of world.coast) {
    for (let i = 0; i < line.length; i += 2) {
      const [c, r] = [line[i] / CELL, line[i + 1] / CELL];
      for (let k = 0; k < 4; k++) {
        const [a, b] = [Math.floor(c) + (k & 1), Math.floor(r) + (k >> 1)];
        shore[b * COLS + a] = Math.min(shore[b * COLS + a], Math.hypot(c - a, r - b) * CELL);
      }
    }
  }
  widen(near, kind);
  widen(shore);
  // People have made fields and meadows around their houses.
  for (const { x, y, size = 1.4 } of [...world.hamlets, ...world.towns]) {
    const far = size * 3.5 + 11;
    for (let b = y - far; b <= y + far; b += CELL) {
      for (let a = x - far; a <= x + far; a += CELL) {
        const i = node(a, b);
        if (kind[i] !== WASTE && Math.hypot(a - x, b - y) < far) kind[i] = FIELD;
      }
    }
  }
  for (let i = 0; i < n; i++) if (world.high[i] <= 0) shore[i] = -shore[i];
  const out = { kind, shore };
  surveys.set(world, out);
  return out;
}

// Works out how far every point is from the marked ones, in one sweep down and
// one back up. What is known about the nearest one goes along.
function widen(far, what = new Uint8Array(far.length)) {
  const n = far.length;
  const aslant = CELL * 1.41;
  for (const s of [1, -1]) {
    const up = -s * COLS;
    for (let i = s > 0 ? COLS + 1 : n - COLS - 2; i > COLS && i < n - COLS - 1; i += s) {
      let from = i;
      let d = far[i];
      if (far[i - s] + CELL < d) d = far[(from = i - s)] + CELL;
      if (far[i + up] + CELL < d) d = far[(from = i + up)] + CELL;
      if (far[i + up - 1] + aslant < d) d = far[(from = i + up - 1)] + aslant;
      if (far[i + up + 1] + aslant < d) d = far[(from = i + up + 1)] + aslant;
      if (from === i) continue;
      far[i] = d;
      what[i] = what[from];
    }
  }
}

// A value between the points of a grid.
function between(grid, x, y) {
  const [c, r] = [x / CELL, y / CELL];
  const [a, b] = [Math.floor(c), Math.floor(r)];
  if (a < 0 || b < 0 || a >= COLS - 1 || b >= ROWS - 1) return -1;
  const [u, v, i] = [c - a, r - b, b * COLS + a];
  return (grid[i] * (1 - u) + grid[i + 1] * u) * (1 - v) + (grid[i + COLS] * (1 - u) + grid[i + COLS + 1] * u) * v;
}

const SQUARE = 11;
const [THIN, FLAT, LATER, EARLIER] = [0, 1, 2, 3];

// Keeps things from standing in one another. What is near is found by squares.
class Room {
  squares = [];

  constructor({ left, top, right, low }, fixed = null) {
    [this.left, this.top, this.right, this.low] = [left, top, right, low].map((v) => Math.floor(v / SQUARE));
    this.fixed = fixed;
  }

  // Goes through all that is known near a thing, until `found` says yes.
  some({ x, y, half, h }, found, low = y) {
    const wide = this.right - this.left + 1;
    const [a, b] = [Math.max(this.left, Math.floor((x - half) / SQUARE)), Math.min(this.right, Math.floor((x + half) / SQUARE))];
    const [c, d] = [Math.max(this.top, Math.floor((y - h) / SQUARE)), Math.min(this.low, Math.floor(low / SQUARE))];
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (found((this.squares[(j - this.top) * wide + i - this.left] ??= []))) return true;
    return false;
  }

  put(o) {
    this.some(o, (list) => void list.push(o), o.y + (o.type <= FLAT ? o.h : o.front ?? 0));
  }

  // Keeps free what lies this near to a line.
  along(line, near, type = FLAT) {
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by, far] = [line[i - 2], line[i - 1], line[i], line[i + 1], near(i / 2)];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / far);
      for (let k = 0; k < n; k++) this.put({ x: ax + ((bx - ax) * k) / n, y: ay + ((by - ay) * k) / n, half: far, h: far, type });
    }
  }

  taken(m) {
    if (this.fixed?.taken(m)) return true;
    return this.some(m, (list) => {
      for (const o of list) if (!o.gone && clash(o, m)) return true;
    });
  }

  // Of two new things in each other's way the first one stays.
  late(m) {
    return this.some(m, (list) => {
      for (const o of list) if (o.level === m.level && (o.j < m.j || (o.j === m.j && o.i < m.i)) && clash(o, m)) return true;
    });
  }
}

// The room that is taken by what is drawn later, or by others.
function standing(world, ways) {
  const room = new Room({ left: 0, top: 0, right: WIDE, low: HIGH });
  for (const f of world.features) room.put(footprint(f));
  for (const { x, y } of world.hamlets) room.put({ x, y: y + 0.6, half: 6.4, h: 4.6, type: FLAT });
  for (const { x, y, size } of world.towns) room.put({ x, y: y - 0.5, half: size * 3.5 + 1.6, h: size * 1.75 + 2, type: FLAT });
  for (const { line, size } of world.rivers) room.along(line, (i) => 2.6 + 0.3 * Math.sqrt(size[i]));
  for (const { sea, line, worn } of ways.flatMap((r) => r.parts)) if (!sea) room.along(line, () => 1 + 0.65 * Math.min(1, worn));
  for (const line of [...world.bounds, ...world.frontiers]) room.along(line, () => 0.7, THIN);
  const { x, y } = world.capital;
  room.put({ x, y: y - 8, half: 25, h: 27, type: FLAT });
  return room;
}

function clash(o, { x, y, half, h, line }) {
  const dx = Math.max(0, Math.abs(x - o.x) - half);
  if (dx >= o.half) return false;
  if (o.type === THIN && !h) return false; // borders, which the lines of the land may cross
  if (o.type <= FLAT) {
    const dy = Math.max(0, o.y - y, y - h - o.y);
    return (dx / o.half) ** 2 + (dy / o.h) ** 2 < 1;
  }
  // A little overlap brings plants together.
  if (o.type === EARLIER) return dx + half * 0.3 < o.half && (y > o.y ? h > o.h * 0.5 && y - h < o.y : y > o.y - o.h);
  if (line && !o.built) return false; // hedges, fences and walls go on behind trees and hills
  if (y > o.y) return y - h < o.y + o.front;
  // Behind it, and out of sight.
  const up = (o.y - y) / o.h;
  return up > o.foot && up < 1 && Math.abs(x - o.x) + half * 0.6 < o.half * (1 - up * o.lean);
}

// How much of it a mountain, a tree or a field needs. Those that stand up hide
// what is behind them, so only the ground before them has to be free. That is
// where a mill has its yard and a pyramid its visitors.
function footprint({ type, x, y, w, h, kb = 4 }) {
  if (type === 'peak') return { x, y, half: w / 2, h, front: w * 0.08, lean: 1, foot: 0, type: LATER };
  if (type === 'pyramid') return { x, y, half: w / 2, h: w * 0.72, front: 4, lean: 1, foot: 0, built: true, type: LATER };
  if (type === 'hill') {
    const r = Math.min(9.5, w * 0.42) * (0.7 + 0.12 * Math.log2(1 + kb));
    return { x, y, half: r, h: r * 0.8, front: r * 0.3, lean: 0.6, foot: 0, type: LATER };
  }
  if (type === 'tree') {
    const r = Math.min(5.6, w * 0.36) * (0.78 + 0.1 * Math.log2(1 + kb));
    return { x, y, half: r, h: r * 2.8, front: 0, lean: 0.4, foot: 0.25, type: LATER };
  }
  if (type === 'mill' || type === 'ruin') return { x, y, half: w * 0.6, h: w, front: 3, lean: 0.5, foot: 0, built: true, type: LATER };
  // The reeds of a moor stand at a pool.
  if (type === 'tuft') return { x, y: y + 0.5, half: Math.min(6.4, w * 0.36), h: 2.8, type: FLAT };
  const r = type === 'field' ? Math.min(9, w * 0.44) : Math.min(10, w * 0.8);
  return { x, y: type === 'field' ? y : y - r * 0.3, half: r, h: r * (type === 'field' ? 0.7 : 0.5), type: FLAT };
}

const NONE = [];

// Animals and other rare things are added to `later`, if there is one, and drawn with that.
// It tells them what color the land has where they are.
export function cover(ctx, world, pal, eye, ways = NONE, later = null) {
  if (!eye.see(WIDEST, 26, 42)) return;
  const box = eye.box ?? { left: 0, top: 0, right: WIDE, low: HIGH };
  const land = survey(world);
  if (land.ways !== ways) Object.assign(land, { ways, room: standing(world, ways) });
  const pad = WIDEST * 5;
  const room = new Room({ left: box.left - pad, top: box.top - pad, right: box.right + pad, low: box.low + pad }, land.room);
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  for (let level = 0, size = WIDEST; ; level++, size /= 2) {
    const seen = level ? eye.see(size, 20, 40) : eye.see(size, 26, 42);
    if (!seen) break;
    // What has only just come into view is drawn with a finer pen, and it does
    // not all come at once: `share` is how much of it is there.
    const own = Object.assign(Object.create(Object.getPrototypeOf(eye)), eye, { pen: eye.pen * (0.5 + 0.5 * seen) });
    const strong = Math.min(1, seen * 3.5);
    const share = level ? 0.1 + 0.9 * seen : 1;
    ctx.globalAlpha = 0.92 * strong;
    if (level === 2) runs(ctx, { box, land, room, pal, eye: own });
    ctx.globalAlpha = strong * Math.max(0.28, 0.66 - 0.11 * Math.log2(Math.max(1, (size * eye.k) / 36)));
    lie(ctx, level, size, { box, land, room, eye: own, share });
    if (level === 0) beach(ctx, { box, land, eye });
    ctx.globalAlpha = 0.92 * strong;
    strew(ctx, level, size, { box, land, room, pal, eye: own, share, full: eye, seen });
    if (level === 2) {
      const draw = guests({ box, land, room, eye: own });
      if (!later) draw(ctx, () => pal);
      else later.push((paint) => {
        ctx.fillStyle = pal.soft;
        ctx.globalAlpha = 0.92 * strong;
        ctx.beginPath();
        draw(ctx, paint);
        ctx.globalAlpha = 1;
      });
    }
  }
  ctx.globalAlpha = 1;
}

// What stands in the squares of one size, from the back to the front.
function strew(ctx, level, size, { box, land, room, pal, eye, share, full, seen: come }) {
  const found = [];
  for (let j = Math.floor(box.top / size - MARGIN) - 1; j < box.low / size + MARGIN + 1; j++) {
    for (let i = Math.floor(box.left / size - MARGIN) - 2; i < box.right / size + MARGIN + 1; i++) {
      const m = sprout(level, size, i, j, { box, land, room });
      if (m) found.push(m);
    }
  }
  for (const m of found) if (!OPEN.has(m.draw)) room.put(m);
  for (const m of found) m.gone = room.late(m);
  // Each has its own time to come, and comes softly.
  const grown = (m) => Math.min(1, FIRM.has(m.draw) ? (1.25 * come - speck(m.seed, 11)) * 12 : (1.25 * share - speck(m.seed, 11)) * 4);
  const seen = found.filter((m) => !m.gone && grown(m) > 0 && eye.near(m.x, m.y - m.h / 2, Math.max(m.w, m.h)));
  seen.sort((a, b) => a.y - b.y);
  const strong = ctx.globalAlpha;
  for (const m of seen) {
    const firm = FIRM.has(m.draw);
    ctx.globalAlpha = (firm ? 0.92 : strong) * grown(m);
    m.draw(ctx, m, pal, firm ? full : eye);
    ink(ctx);
  }
  ctx.globalAlpha = strong;
}

// What grows in one square, if there is room for it.
function sprout(level, size, i, j, { box, land, room }) {
  const seed = scramble(i, j, level);
  // It is drawn to the middle of a group of four, more or less.
  const group = scramble(i >> 1, j >> 1, level + 20);
  const pull = 0.6 * speck(group, 1);
  let x = (i + (j & 1) * 0.5 + 0.1 + 0.8 * speck(seed, 1)) * size;
  let y = (j + 0.1 + 0.8 * speck(seed, 2)) * size;
  x += (((i >> 1) * 2 + 0.6 + 1.3 * speck(group, 2)) * size - x) * pull;
  y += (((j >> 1) * 2 + 0.6 + 0.8 * speck(group, 3)) * size - y) * pull;
  const far = size * MARGIN;
  if (x < box.left - far || x > box.right + far || y < box.top - far || y > box.low + far) return null;
  const shore = between(land.shore, x, y);
  if (shore < 1) return null;
  // Thick and thin patches, near and far, and paths where little grows.
  const thick = 0.5 - 0.05 * level + 0.9 * lush(x / 57, y / 57) + 1.5 * lush(x / (size * 4.2) + 9, y / (size * 4.2));
  const beach = shore < 4 + 12 * speck(seed, 4);
  const kind = beach ? 'shore' : KINDS[land.kind[node(x + (speck(seed, 5) - 0.5) * 14, y + (speck(seed, 6) - 0.5) * 14)]];
  // The wind leaves no sand as it was.
  if (speck(seed, 3) > Math.min(0.85, thick + (kind === 'waste' ? 0.16 : 0))) return null;
  if (speck(seed, 9) < 0.9 && Math.abs(lush(x / 52 + 90, y / 52)) < 0.04) return null;
  const list = GROWS[kind][Math.min(level, 4)];
  const drift = 0.5 + 1.1 * lush(x / (size * 5) + 40, y / (size * 5) + 3) + (speck(seed, 7) - 0.5) * 0.7;
  const [draw, wide, tall] = list[Math.floor(Math.max(0, Math.min(0.999, drift)) * list.length)];
  const k = 0.68 + 0.7 * speck(seed, 8) ** 1.5;
  const m = { draw, x, y, w: wide * k, h: tall * k, half: (wide * k) / 2, seed: seed % 1e6, level, i, j, type: EARLIER };
  return shore < m.half + 1 || room.taken(m) ? null : m;
}

const scramble = (i, j, level) => (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(level + 1, 1274126177)) >>> 1;

// Rare things, one to a square of the third size at most. The answer draws them, each with
// the palette for its spot.
function guests({ box, land, room, eye }) {
  const size = WIDEST / 4;
  const found = [];
  for (let j = Math.floor(box.top / size - MARGIN); j < box.low / size + MARGIN; j++) {
    for (let i = Math.floor(box.left / size - MARGIN); i < box.right / size + MARGIN; i++) {
      const seed = scramble(i, j, 40);
      let k = speck(seed, 1);
      if (k > 0.14) continue;
      const [x, y] = [(i + speck(seed, 2)) * size, (j + speck(seed, 3)) * size];
      const shore = between(land.shore, x, y);
      const kind = shore < 9 ? 'shore' : KINDS[land.kind[node(x, y)]];
      for (const [draw, w, h, often] of GUESTS[kind]) {
        k -= often;
        if (k > 0) continue;
        const m = { draw, x, y, w, h, half: w / 2, seed: seed % 1e6, type: EARLIER };
        if (shore > w / 2 + 1 && !room.taken(m)) found.push(m);
        break;
      }
    }
  }
  found.sort((a, b) => a.y - b.y);
  for (const m of found) room.put(m);
  return (ctx, paint) => {
    for (const m of found) if (eye.near(m.x, m.y - m.h / 2, m.w + m.h)) m.draw(ctx, m, paint(m), eye);
    ink(ctx);
  };
}

// Heights by chance, looked up as that is quicker than working them out. Rows
// lie so far apart in it that nothing comes again nearby.
const LOTS = Float32Array.from({ length: 1 << 14 }, (_, i) => speck(i, 0.7) * 2 - 1);
const ROW = 4825;

// Low rises of one size, read off along one row of the land after the other.
class Rises {
  constructor(size, left, right) {
    this.wide = size * 3.1;
    this.tall = size / 2;
    this.first = Math.floor(left / this.wide);
    this.row = new Float32Array(Math.floor(right / this.wide) - this.first + 2);
    this.tilt = new Float32Array(this.row.length); // how much higher it gets from there to the next row
  }

  // Goes to a row, and says how low and how high it runs there.
  go(y) {
    const v = (y * 1.7) / this.wide;
    const j = Math.floor(v);
    const t = v - j;
    const part = ease(t);
    const steep = (30 * (t * (1 - t)) ** 2 * 1.7 * this.tall) / this.wide;
    const from = this.first + j * ROW + Math.round(this.wide * 512);
    let [low, high] = [this.tall, -this.tall];
    for (let i = 0; i < this.row.length; i++) {
      const lot = LOTS[(from + i) & (LOTS.length - 1)];
      const more = LOTS[(from + i + ROW) & (LOTS.length - 1)] - lot;
      const up = (lot + more * part) * this.tall;
      this.row[i] = up;
      this.tilt[i] = more * steep;
      low = Math.min(low, up);
      high = Math.max(high, up);
    }
    return [low, high];
  }

  at(x, what = this.row) {
    const u = x / this.wide - this.first;
    const i = Math.floor(u);
    return what[i] + (what[i + 1] - what[i]) * ease(u - i);
  }

  // How steeply it falls to the right, as a part of its own height.
  falls(x) {
    const u = x / this.wide - this.first;
    const i = Math.floor(u);
    const t = u - i;
    return ((this.row[i] - this.row[i + 1]) * 30 * (t * (1 - t)) ** 2) / (this.wide * this.tall);
  }
}

const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// A fine line from left to right, thin at both ends, whose height `at` tells.
// It is made of bends that halve as one comes closer, so it stays in its place.
function waver(ctx, x, long, at, width, eye) {
  const n = 2 * 2 ** Math.max(0, Math.round(Math.log2((long * eye.k) / 12)));
  const [high, half] = [[], []];
  for (let i = 0; i <= n; i++) {
    high.push(at(x + (long * i) / n));
    half.push((width / 2) * Math.sin((Math.PI * i) / n));
  }
  // Where to pull each bend so that its middle is right, with no corner between two of them.
  for (const list of [high, half]) {
    for (let i = 1; i < n; i += 2) list[i] = 2 * list[i] - (list[i - 1] + list[i + 1]) / 2;
    for (let i = 2; i < n; i += 2) list[i] = (list[i - 1] + list[i + 1]) / 2;
  }
  ctx.moveTo(x, high[0]);
  for (const s of [-1, 1]) {
    for (let k = 1; k < n; k += 2) {
      const i = s < 0 ? k : n - k;
      ctx.quadraticCurveTo(x + (long * i) / n, high[i] + s * half[i], x + (long * (i - s)) / n, high[i - s] + s * half[i - s]);
    }
  }
}

// The lie of the land: fine lines across it, as if every one ran level over
// slight rises, and only drawn where these fall away from the light. On sand
// they are rows of dots, among rocks strokes down the slope. The smaller rises
// lie on the larger ones, and all lines go over all of them, so none of them
// cross.
function lie(ctx, level, size, { box, land, room, eye, share }) {
  const [across, deep] = [size * 0.6, size * 0.25];
  const rises = [];
  for (let s = WIDEST * 2; s * eye.k > 2.5; s /= 2) rises.push(new Rises(s, box.left - size * 2, box.right + size * 2));
  const [large, small] = [rises[level], rises[level + 1]];
  const least = 0.085 - 0.165 * Math.log(share); // the steepest places get their lines first
  // The height as it is drawn, for which the smallest rises grow in slowly.
  const grown = rises.map((r) => eye.see(r.tall, 1.25, 2.5));
  const up = (x) => {
    let sum = 0;
    for (let i = 0; i < rises.length; i++) sum += rises[i].at(x) * grown[i];
    return sum;
  };
  // About the same height, but the same from near and far.
  const about = (x) => {
    let sum = 0;
    for (let i = 0; i < level + 5; i++) sum += rises[i].at(x);
    return sum;
  };
  // How far apart the lines are, as 1 is on level ground. Behind a rise they
  // run together, and beyond that they are out of sight.
  const open = (x) => {
    let sum = 1;
    for (let i = 0; i < level + 2; i++) sum -= rises[i].at(x, rises[i].tilt);
    return sum;
  };
  // Goes to a row, if any of it can be seen. The largest rises tell most of it.
  const go = (y) => {
    let [top, end, rest] = [y, y, WIDEST * 2];
    for (const r of rises) {
      const [low, high] = r.go(y);
      [top, end, rest] = [top - high, end - low, rest - r.tall];
      if (end + rest < box.top - size * 0.6 || top - rest > box.low + eye.px) return false;
    }
    return true;
  };
  for (let j = Math.floor((box.top - WIDEST * 2) / deep); j * deep < box.low + WIDEST * 2; j++) {
    const y = j * deep;
    if (!go(y)) continue;
    for (let i = Math.floor(box.left / across) - 2; i * across < box.right + eye.px; i++) {
      const x = (i + (j % 3) * 0.33 + 0.3 * speck(i, j)) * across;
      const steep = small.falls(x + across * 0.6) + large.falls(x + across * 0.6);
      if (steep * across * 1.6 < least) continue;
      const long = across * (0.9 + 0.7 * speck(j, i));
      const falls = steep * long;
      if (falls < least + 0.1 * speck(i + 0.5, j)) continue;
      const clear = Math.min(1, 1.7 * open(x + long / 2) - 0.4);
      if (clear < 0.1) continue;
      const spots = [0.5, 0.17, 0.83].map((t) => [x + long * t, y - about(x + long * t)]);
      if (spots.every(([, v]) => v < box.top - size) || spots.every(([, v]) => v > box.low + size)) continue;
      const [[mid, spot]] = spots;
      const shore = between(land.shore, mid, spot);
      if (shore < 2 || spots.some(([a, b]) => room.taken({ x: a, y: b, half: long / 6, h: 0 }))) continue;
      const k = speck(i, j + 0.5);
      const kind = shore < 4 + 6 * k ? 'shore' : KINDS[land.kind[node(x + 14 * lush(x / 8, y / 8 + 20), spot + 14 * lush(x / 8 + 20, y / 8))]];
      const wide = eye.px * Math.min(0.75, 0.3 + falls * 1.4) * clear;
      if (kind === 'waste' || kind === 'shore') {
        rungs(long, 3.6, eye, (t, seen) => {
          const r = wide * 0.8 * seen;
          ctx.rect(x + long * t - r, y - up(x + long * t) - r, 2 * r, 2 * r);
        });
      } else if (kind === 'rock') {
        for (let n = 0; n < 4; n++) {
          const luck = speck(x + n, y);
          const [t, far] = [(n + 0.7 * k) / 4, Math.min(deep * (0.7 + 2 * luck ** 2), (8 + 14 * luck) * eye.px)];
          const [p, q] = [x + long * t, y - up(x + long * t)];
          flick(ctx, p, q, p + far * 0.55, q + far, wide, 0.08);
        }
      } else waver(ctx, x, long, (x) => y - up(x), wide, eye);
    }
    ink(ctx);
  }
}

// Sand along the shore, thick by the water and along the line where the last
// tide has left its weeds.
function beach(ctx, { box, land, eye }) {
  const gap = (3 + 1.6 * eye.see(1, 9, 26)) * eye.px * eye.dim;
  const many = Math.ceil((CELL * CELL) / (gap * gap));
  const [left, top, right, low] = [box.left - eye.px, box.top - eye.px, box.right + eye.px, box.low + eye.px];
  for (let j = Math.floor(top / CELL); j * CELL < low; j++) {
    for (let i = Math.floor(left / CELL); i * CELL < right; i++) {
      const near = between(land.shore, (i + 0.5) * CELL, (j + 0.5) * CELL);
      if (near < -3.5 || near > 11.8) continue;
      const seed = i * 1000 + j;
      const [p, q] = [speck(seed, 0.5), speck(0.5, seed)];
      for (let n = 0; n < many; n++) {
        const [x, y] = [(i + ((n * 0.7549 + p + 0.1 * speck(seed, n)) % 1)) * CELL, (j + ((n * 0.5698 + q + 0.1 * speck(n, seed)) % 1)) * CELL];
        if (x < left || x > right || y < top || y > low) continue;
        const shore = between(land.shore, x, y);
        if (shore < 0.4 || shore > 8) continue;
        const bare = speck(n + 0.5, seed) - 0.75 * (1 - shore / 8) ** 2;
        if (bare > 0 && (bare > 0.6 || Math.abs(shore - 3.4 - 1.6 * lush(x / 9, y / 9 + 60)) > 0.28)) continue;
        const r = eye.px * (0.3 + 0.3 * speck(seed, n + 0.5));
        ctx.rect(x - r, y - r, r * 2, r * 2);
      }
    }
    ink(ctx);
  }
}

// Hedges and fences run through the farmland, and walls of loose stone over the
// hills. They follow the lines on which a slow noise is zero, from square to
// square, so that every piece starts where the last one ends.
function runs(ctx, { box, land, room, pal, eye }) {
  const size = WIDEST / 4;
  const [left, top] = [Math.floor(box.left / size - MARGIN) - 1, Math.floor(box.top / size - MARGIN) - 1];
  const [right, low] = [Math.ceil(box.right / size + MARGIN) + 1, Math.ceil(box.low / size + MARGIN) + 1];
  // Mostly from side to side, as they look best that way.
  const row = (j) => Array.from({ length: right - left + 1 }, (_, i) => lush(((left + i + j * 0.5) * size) / 74 + 300, ((j - (left + i) * 0.16) * size) / 31));
  const all = [];
  const ways = new Map(); // how many pieces come together at the side of a square
  let above = row(top);
  for (let j = top; j < low; j++) {
    const below = row(j + 1);
    for (let i = 0; i < right - left; i++) {
      const at = [[above[i], 0, 0], [above[i + 1], 1, 0], [below[i + 1], 1, 1], [below[i], 0, 1]];
      const ends = [];
      at.forEach(([a, ax, ay], n) => {
        const [b, bx, by] = at[(n + 1) % 4];
        const t = a / (a - b);
        if (a > 0 !== b > 0) ends.push([(left + i + ax + (bx - ax) * t) * size, (j + ay + (by - ay) * t) * size, `${n % 2} ${i + (n === 1)} ${j + (n === 2)}`]);
      });
      if (ends.length !== 2) continue;
      const [[ax, ay], [bx, by]] = ends.sort((a, b) => a[0] - b[0]);
      const [x, y] = [(ax + bx) / 2, Math.max(ay, by)];
      const [what, where] = [lush(x / 130 + 500, y / 130), lush(x / 83 + 700, y / 83)];
      if (where < -0.16 || between(land.shore, x, y) < 9) continue;
      const kind = KINDS[land.kind[node(x, y)]];
      const steep = Math.abs(by - ay) / (bx - ax);
      // Straight up the page a wall would look like a ladder.
      const draw = kind === 'hill' ? steep < 2 && wall : kind === 'field' && (what > 0 ? hedge : steep < 1.3 && fence);
      const m = { draw, x, y, half: (bx - ax) / 2 + 0.7, h: Math.abs(by - ay) + 1.2, line: [ax, ay, bx, by], type: EARLIER, front: 0.3 };
      if (!draw || room.taken(m)) continue;
      m.sides = ends.map((e) => e[2]);
      for (const s of m.sides) ways.set(s, (ways.get(s) ?? 0) + 1);
      all.push(m);
    }
    above = below;
  }
  const found = all.filter((m) => m.sides.some((s) => ways.get(s) > 1)); // none stands alone
  found.sort((a, b) => a.y - b.y);
  for (const m of found) room.put(m);
  for (const m of found) {
    if (eye.near(m.x, m.y - m.h / 2, m.half + m.h)) m.draw(ctx, m.line, pal, eye);
    ink(ctx);
  }
}

// Bushes in a row.
function hedge(ctx, [ax, ay, bx, by], pal, eye) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 1.5));
  const order = by > ay ? (i) => i : (i) => n - 1 - i;
  for (let i = 0; i < n; i++) {
    const t = order(i) / n;
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
    const k = speck(x, y);
    if (k > 0.1) bush(ctx, { x, y, w: 2 + 0.8 * k, h: 1.2 + 0.7 * k, seed: Math.floor(k * 1e6) }, pal, eye);
  }
}

// Posts with two rails, and here and there one that has come down.
function fence(ctx, [ax, ay, bx, by], pal, eye) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 1.7));
  const near = eye.see(0.2, 2.4, 4.4);
  const at = (i) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    const [p, q] = at(i + 1);
    const k = speck(x, y);
    for (const v of [0.42, 0.8]) {
      const drop = k > 0.86 && v > 0.5 ? 0.72 : 0;
      const [u, w] = [y - v + 0.08 * (k - 0.5), q - v + drop + 0.08 * (speck(y, x) - 0.5)];
      if (near) solid(ctx, pal, pal.land, [x, u - 0.07, p, w - 0.07, p, w + 0.07, x, u + 0.07]);
      lash(ctx, x, u - 0.07 * near, p, w - 0.07 * near, 0.52 * eye.pen, 0.02);
      if (near) lash(ctx, x, u + 0.07, p, w + 0.07, 0.7 * eye.pen * near, 0.02);
    }
    const lean = (k - 0.5) * 0.12;
    const post = [x - 0.1, y, x - 0.09 + lean, y - 1.02, x + 0.02 + lean, y - 1.1, x + 0.1 + lean, y - 1, x + 0.1, y];
    solid(ctx, pal, pal.land, post);
    swell(ctx, post.slice(0, 6), 0.44 * eye.pen, { taper: 0.3 });
    swell(ctx, post.slice(4), 0.84 * eye.pen, { taper: 0.3 });
    lash(ctx, x, y + 0.02, x + 0.9, y + 0.1, 0.4 * eye.pen);
    if (near) for (const u of [-0.04, 0.03]) lash(ctx, x + u, y - 0.1 - 0.2 * k, x + u + lean, y - 0.92, 0.32 * eye.pen * near);
    blades(ctx, x + 0.16, y + 0.06, 0.42 + 0.3 * k, 4, Math.floor(k * 1e6), eye, { wide: 0.5 });
  }
}

// Stones laid upon each other without mortar. Here and there they have come down.
function wall(ctx, [ax, ay, bx, by], pal, eye) {
  const long = Math.hypot(bx - ax, by - ay) || 1;
  const [tx, ty] = [(bx - ax) / long, (by - ay) / long];
  const [nx, ny] = [-ty * 0.34, tx * 0.2]; // half of how thick it is
  const luck = speck(ax + by, ay + bx);
  if (luck < 0.1 && long > 3) {
    const [cx, cy, w] = [(ax + bx) / 2, (ay + by) / 2, 1.5];
    const at = (s) => [cx + tx * s, cy + ty * s];
    for (const s of [-1, 1]) {
      const end = s < 0 ? [ax, ay, ...at(-w)] : [...at(w), bx, by];
      wall(ctx, end, pal, eye);
    }
    for (let i = 0; i < 7; i++) {
      const k = speck(ax + i, by);
      const [p, q] = at((spread(i) - 0.5) * 2.4 * w);
      stone(ctx, { x: p, y: q + 0.5 * speck(i, ay), w: 0.4 + 0.5 * k, h: 0.24 + 0.24 * k, seed: 3 * Math.floor(1e5 * k) }, pal, eye, false);
    }
    return;
  }
  const h = 0.85;
  const at = (s, v, side = 1) => [ax + tx * s + nx * side, ay + ty * s + ny * side - v];
  solid(ctx, pal, pal.land, [...at(0, 0), ...at(long, 0), ...at(long, h), ...at(long, h, -1), ...at(0, h, -1), ...at(0, h)]);
  const fine = 0.5 + 0.5 * eye.see(h, 7, 14);
  // Every row has stones of its own sizes.
  const row = (r, step, stone) => {
    const n = Math.max(1, Math.round(long / step));
    const joint = (i) => (i && i < n ? i + (speck(ax + i, by + r) - 0.5) * 0.7 : i) * (long / n);
    for (let i = 0; i < n; i++) stone(joint(i), joint(i + 1), speck(bx + i, ay + r));
  };
  row(0, 0.55, (s, e, k) => {
    const v = h + 0.16 * k;
    lash(ctx, ...at(s, v, -1), ...at(e, v, -1), 0.6 * eye.pen, 0.22);
    lash(ctx, ...at(e, v, -1), ...at(e - 0.04, h - 0.05), 0.62 * eye.pen * fine, 0.2);
    lash(ctx, ...at(s + 0.05, h - 0.04 * k), ...at(e - 0.04, h - 0.04 * k), 0.66 * eye.pen * fine, -0.1);
  });
  if (eye.see(h, 5, 8)) {
    for (let r = 1; r < 4; r++) {
      row(r, 0.42 + 0.14 * r, (s, e, k) => {
        const [v, up] = [h * (1.02 - r / 3) + 0.05 * k, h * (0.2 + 0.1 * k)];
        lash(ctx, ...at(s + 0.05, v), ...at(e, v + 0.03), 0.62 * eye.pen * fine, -0.12);
        lash(ctx, ...at(e, v + 0.02), ...at(e - 0.03, v + up), 0.6 * eye.pen * fine, -0.24);
        if (k > 0.5) for (let i = 0; i < 3; i++) lash(ctx, ...at(e - 0.07 - 0.06 * i, v + 0.04), ...at(e - 0.05 - 0.06 * i, v + up * 0.8), 0.32 * eye.pen * eye.see(h, 12, 20));
      });
    }
  }
  lash(ctx, ...at(0, 0), ...at(long, 0), 0.6 * eye.pen, 0.01);
  if (speck(bx, by) < 0.6) blades(ctx, ...at(long * speck(by, bx), -0.1), 0.6, 5, Math.floor(ax * 97), eye, { wide: 0.5 });
}
