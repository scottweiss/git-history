// The pen: lines that swell and taper like ink, and the eye that decides how
// much of a drawing can be made out. Everything is drawn in map units.

import { mix, speck } from './numbers.js';

export { speck };

// Ink on parchment, or silver on black, as moon letters are. The `turf` is the land where
// somebody stands: of the same color, unless there was work lately. For a hill the land is
// not a color but a picture of the ground, so only the turf can be mixed with others.
export const PALETTES = {
  day: {
    road: '#7c4a26', river: '#7f9aa0', water: '#3f6470', sheet: '#e6d5b0', sea: [126, 142, 134], land: '#efe2c3', turf: '#efe2c3', ink: '#3a2a1c', soft: '#6d5439', red: '#8c2f1e', blood: '#b3231a', dragon: '#8c3322',
    glow: [255, 146, 42], paint: 'multiply', wash: 0.74, card: '#f4e8cb', shade: 'rgba(84, 56, 26, 0.16)',
    houses: ['#2c5f94', '#c07a12', '#4c7a3a', '#86407f', '#1f7f7d', '#a8502a', '#5c5f8a', '#7d6a2d'], plain: '#8a7a64',
  },
  moon: {
    road: '#a98a63', river: '#3b617f', water: '#86b4d6', sheet: '#05070a', sea: [46, 72, 98], land: '#0a0f15', turf: '#0a0f15', ink: '#a9bccd', soft: '#6b8093', red: '#d8a878', blood: '#ff5a47', dragon: '#b04330',
    glow: [255, 150, 60], paint: 'screen', wash: 0.6, card: '#0e151d', shade: 'rgba(150, 185, 215, 0.10)',
    houses: ['#5aa0e6', '#e8a53a', '#7fbf62', '#c47bd0', '#4cc3bd', '#e2835a', '#969ae0', '#c9b45f'], plain: '#8b95a0',
  },
};

// The darkest and the lightest ink there is, by day and by moonlight.
export const moonlit = (pal) => pal.paint === 'screen';
export const black = (pal) => (moonlit(pal) ? pal.sheet : pal.ink);
export const white = (pal) => (moonlit(pal) ? pal.ink : pal.card);

// How red, green and blue a color is.
export const channels = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number));
const mixed = new Map();

// One color thinly over another, so that nothing shows through.
export function tinted(over, under, much = 1) {
  const key = `${over} ${under} ${much}`;
  if (!mixed.has(key)) {
    const [r, g, b, a = 1] = channels(over);
    const base = channels(under);
    mixed.set(key, `rgb(${[r, g, b].map((v, i) => Math.round(mix(base[i], v, a * much))).join(', ')})`);
  }
  return mixed.get(key);
}

// How closely one looks. Every drawing asks the eye how much of itself can be
// made out, so there is as much to see from up close as from afar.
export class Eye {
  // A map unit is `k` pixels here, and `fit` pixels when the whole map is in
  // the window. A `dim` eye sees less, for pictures that have to be quick.
  constructor(k, fit = k, { dim = 1, box = null } = {}) {
    Object.assign(this, { k, box, dim });
    this.zoom = k / fit;
    this.px = 1 / k; // how large a pixel is on the map
    // Lines grow a little as one comes closer, though far less than the land.
    this.pen = (1 + 0.55 * Math.log(Math.max(0.6, this.zoom))) / this.zoom;
  }

  // How well something this large can be seen, from 0 to 1: not at all up to
  // `from` pixels, and in full from `to` pixels on.
  see(size, from, to = from * 1.6) {
    return Math.max(0, Math.min(1, ((size * this.k) / this.dim - from) / (to - from)));
  }

  // The least distance of at least so many pixels, out of 1, 2, 4, 8... parts
  // of a unit. Lines this far apart stay where they are as one comes closer,
  // and new ones appear in between.
  gap(pixels) {
    return 2 ** Math.ceil(Math.log2(pixels * this.dim * this.px));
  }

  // Whether any of a circle is on the part of the map that is being drawn.
  near(x, y, r) {
    const { box } = this;
    return !box || (x + r > box.left && x - r < box.right && y + r > box.top && y - r < box.low);
  }
}

// A stroke through some points, thickest in the middle.
export function stroke(ctx, line, width, { taper = 0.75, from = 0.25 } = {}) {
  ctx.beginPath();
  swell(ctx, line, width, { taper, from });
  ctx.fill();
}

// The same as part of a larger path, as one fill for many strokes is quicker.
export function swell(ctx, line, width, { taper = 0.75, from = 0.25 } = {}) {
  const n = line.length / 2;
  if (n < 2) return;
  const right = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    const dx = line[2 * b] - line[2 * a];
    const dy = line[2 * b + 1] - line[2 * a + 1];
    const long = Math.hypot(dx, dy) || 1;
    const w = (width / 2) * (1 - taper + taper * Math.sin(Math.PI * (from + (1 - from) * (i / (n - 1)))));
    const [px, py] = [(dy / long) * w, (dx / long) * w];
    ctx[i ? 'lineTo' : 'moveTo'](line[2 * i] - px, line[2 * i + 1] + py);
    right.push(line[2 * i] + px, line[2 * i + 1] - py);
  }
  for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
  ctx.closePath();
}

// A quick mark that starts thick and ends in a point, for a path that is
// filled later. It bends to its left by a part of its length.
export function flick(ctx, ax, ay, bx, by, width, bend = 0) {
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [px, py] = [(-dy / long) * width * 0.5, (dx / long) * width * 0.5];
  const [mx, my] = [(ax + bx) / 2 + dy * bend, (ay + by) / 2 - dx * bend];
  ctx.moveTo(ax + px, ay + py);
  ctx.quadraticCurveTo(mx + px * 0.7, my + py * 0.7, bx, by);
  ctx.quadraticCurveTo(mx - px * 0.7, my - py * 0.7, ax - px, ay - py);
  ctx.closePath();
}

// The same, but thin at both ends.
export function lash(ctx, ax, ay, bx, by, width, bend = 0) {
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  const [px, py] = [(-dy / long) * width, (dx / long) * width];
  const [mx, my] = [(ax + bx) / 2 + dy * bend, (ay + by) / 2 - dx * bend];
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx + px, my + py, bx, by);
  ctx.quadraticCurveTo(mx - px, my - py, ax, ay);
  ctx.closePath();
}

export function trace(ctx, line, go = false) {
  ctx[go ? 'lineTo' : 'moveTo'](line[0], line[1]);
  for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
}

// A line between two points with small shakes in it.
export function shaky(ax, ay, bx, by, steps, much, roll) {
  const out = [ax, ay];
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < steps; i++) {
    const t = i / steps + (roll() - 0.5) * (0.4 / steps);
    const k = (roll() - 0.5) * 2 * much;
    out.push(ax + dx * t - (dy / long) * k, ay + dy * t + (dx / long) * k);
  }
  out.push(bx, by);
  return out;
}

// Where a point some way down a line of points is.
export function down(line, t) {
  const n = line.length / 2 - 1;
  const k = Math.max(0, Math.min(n - 1, Math.floor(t * n)));
  const f = t * n - k;
  return [line[2 * k] + (line[2 * k + 2] - line[2 * k]) * f, line[2 * k + 1] + (line[2 * k + 3] - line[2 * k + 1]) * f];
}

// Breaks a line into uneven steps no longer than `least`. The same line always
// breaks the same way, so a closer look only adds to what was there.
export function rough(line, least, much = 0.12) {
  const out = [line[0], line[1]];
  const split = (ax, ay, bx, by, deep) => {
    const [dx, dy] = [bx - ax, by - ay];
    if (deep && dx * dx + dy * dy > least * least) {
      const k = (speck(ax + bx, ay + by) - 0.5) * 2 * much;
      const [mx, my] = [(ax + bx) / 2 - dy * k, (ay + by) / 2 + dx * k];
      split(ax, ay, mx, my, deep - 1);
      split(mx, my, bx, by, deep - 1);
    } else out.push(bx, by);
  };
  for (let i = 2; i < line.length; i += 2) split(line[i - 2], line[i - 1], line[i], line[i + 1], 9);
  return out;
}

// The same line from its end to its start.
export function back(line) {
  const out = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i], line[i + 1]);
  return out;
}

// Rounds the corners of a line.
export function smooth(line, times = 1) {
  for (let t = 0; t < times; t++) {
    const out = [line[0], line[1]];
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
      out.push(ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25, ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75);
    }
    out.push(line[line.length - 2], line[line.length - 1]);
    line = out;
  }
  return line;
}

// Adds parallel lines across a closed shape to the path, for shade. With a gap
// from `eye.gap` they stay in place as one comes closer. `cut` leaves up to
// that part of each line out, as a hand would.
export function hatch(ctx, shape, angle, gap, { cut = 0, x = 0, y = 0 } = {}) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const n = shape.length;
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < n; i += 2) {
    const v = (shape[i + 1] - y) * c - (shape[i] - x) * s;
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  for (let j = Math.ceil(low / gap); j * gap < high; j++) {
    const v = j * gap;
    const at = [];
    for (let i = 0; i < n; i += 2) {
      const [ax, ay, bx, by] = [shape[i] - x, shape[i + 1] - y, shape[(i + 2) % n] - x, shape[(i + 3) % n] - y];
      const [p, q] = [ay * c - ax * s - v, by * c - bx * s - v];
      if (p > 0 === q > 0) continue;
      const t = p / (p - q);
      at.push((ax + (bx - ax) * t) * c + (ay + (by - ay) * t) * s);
    }
    at.sort((a, b) => a - b);
    for (let i = 1; i < at.length; i += 2) {
      let [a, b] = [at[i - 1], at[i]];
      if (cut) {
        const k = speck(v * 7.3 + a, v);
        [a, b] = [a + (b - a) * cut * k * 0.5, b - (b - a) * cut * (1 - k) * 0.8];
      }
      ctx.moveTo(x + a * c - v * s, y + a * s + v * c);
      ctx.lineTo(x + b * c - v * s, y + b * s + v * c);
    }
  }
}

// Spreads marks from 0 to 1 so that any number of them is even, and more of
// them only fill the gaps: a half, a quarter, three quarters, an eighth...
export function spread(i) {
  let [v, part] = [0, 0.5];
  for (let n = i + 1; n; n >>= 1, part /= 2) if (n & 1) v += part;
  return v;
}
