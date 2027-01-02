// What lies under and over the ink: the parchment, the water, and the color of
// recent work.

import { CELL, COLS, HIGH, ROWS, WIDE } from './grid.js';
import { dice, noise } from './noise.js';
import { clamp, mix } from './numbers.js';
import { channels, moonlit } from './pen.js';

function sheet(wide, high, paint) {
  const canvas = new OffscreenCanvas(wide, high);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const image = ctx.createImageData(wide, high);
  paint(image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Noise over the whole sheet, worked out once.
const swells = new Map();
function swell(seed, wide, high, layers = 1) {
  const key = `${seed} ${wide}`;
  if (!swells.has(key)) {
    const n = noise(seed);
    swells.set(key, Float32Array.from({ length: COLS * ROWS }, (_, i) => n((i % COLS) / wide, Math.floor(i / COLS) / high, layers)));
  }
  return swells.get(key);
}

// ---- The parchment ----

const papers = {};
export const paper = (look) => (papers[look] ??= parchment(look === 'moon'));

// Stains and fibers, the same for every map.
function parchment(moon) {
  const [w, h] = [640, 400];
  const n = noise('parchment');
  return sheet(w, h, (data) => {
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        const big = n(x / 150, y / 150, 4);
        const blot = Math.max(0, n(x / 62 + 30, y / 62, 3) - 0.16);
        const fiber = n(x / 34, y / 2.6 + 60, 2) * 0.5 + n(x / 2.2, y / 2.2) * 0.5;
        const v = 0.085 * big + 0.2 * blot + 0.045 * fiber;
        const dark = v > 0;
        const [r, g, b] = moon ? (dark ? [60, 90, 120] : [0, 0, 0]) : dark ? [122, 80, 34] : [255, 246, 218];
        data.set([r, g, b, Math.min(255, Math.abs(v) * 255 * (moon ? 0.9 : 1.5))], i);
      }
    }
  });
}

// Lays it over a part of the map, as strongly as `much` says. Past its edges it
// goes on in the mirror.
export function lay(ctx, paper, { left, top, right, low }, much = 1) {
  if (much <= 0) return;
  ctx.globalAlpha = much;
  const [w, h] = [WIDE * 1.5, HIGH * 1.5];
  for (let j = Math.floor(top / h + 1 / 6); (j - 1 / 6) * h < low; j++) {
    for (let i = Math.floor(left / w + 1 / 6); (i - 1 / 6) * w < right; i++) {
      ctx.save();
      ctx.translate((i + 1 / 3) * w, (j + 1 / 3) * h);
      ctx.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
      ctx.drawImage(paper, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// The grain of the paper, which one sees from close up: hairs, flecks and
// small clouds. The piece fits against itself on all sides.
export function grain(moon, size = 1024) {
  const roll = dice('grain');
  const ground = Float32Array.from({ length: 64 * 64 }, () => roll() * 2 - 1);
  const at = (x, y, wide) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
    const g = (a, b) => ground[(((b % wide) + wide) % wide) * 64 + (((a % wide) + wide) % wide)];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  const [dark, light] = moon ? [[0, 0, 0], [126, 158, 190]] : [[98, 62, 26], [255, 250, 234]];
  const canvas = sheet(size, size, (data) => {
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i += 4) {
        const v = 0.3 * at((x / size) * 16, (y / size) * 16, 16) + 0.3 * at((x / size) * 32 + 0.5, (y / size) * 64, 64 / 2) + 0.55 * (roll() - 0.5);
        data.set([...(v > 0 ? dark : light), Math.abs(v) * (moon ? 26 : 30)], i);
      }
    }
  });
  const ctx = canvas.getContext('2d');
  ctx.lineCap = 'round';
  const everywhere = (x, y, reach, draw) => {
    for (const a of [-size, 0, size]) for (const b of [-size, 0, size]) if (x + a > -reach && x + a < size + reach && y + b > -reach && y + b < size + reach) draw(x + a, y + b);
  };
  for (let n = 0; n < 1100; n++) {
    const [x, y, turn, long] = [roll() * size, roll() * size, (roll() - 0.5) * 1.3 + (roll() < 0.25 ? 1.5 : 0), 9 + 40 * roll() ** 2];
    const [bend, tone, much] = [(roll() - 0.5) * 1.4, roll() < 0.55 ? dark : light, 0.05 + 0.12 * roll()];
    ctx.strokeStyle = `rgba(${tone}, ${moon ? much * 0.6 : much})`;
    ctx.lineWidth = 0.7 + 0.9 * roll();
    everywhere(x, y, long, (a, b) => {
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a + (Math.cos(turn + bend) * long) / 2, b + (Math.sin(turn + bend) * long) / 2, a + Math.cos(turn) * long, b + Math.sin(turn) * long);
      ctx.stroke();
    });
  }
  for (let n = 0; n < 240; n++) {
    const [x, y, r] = [roll() * size, roll() * size, 0.6 + 1.3 * roll() ** 3];
    ctx.fillStyle = `rgba(${dark}, ${(moon ? 0.1 : 0.14) + 0.2 * roll()})`;
    everywhere(x, y, 3, (a, b) => {
      ctx.beginPath();
      ctx.ellipse(a, b, r * 1.4, r, roll() * 3, 0, 7);
      ctx.fill();
    });
  }
  return canvas;
}

// ---- The water ----

// The sea, darker toward the shore, all over what is being drawn.
export function sea(ctx, world, eye, pal) {
  const { box, k } = eye;
  const [step, c0, r0, w, h] = lattice(box, 5 / k);
  const waves = swell('sea', 14, 7, 2);
  const { x, y, w: wide, gap, grids: [far, swells] } = finer([world.offshore, waves], widened(box, 2 * step), CELL * k > 14 ? 4 : 1);
  const paint = blotter('sea', w, h);
  const { data } = paint.image;
  const [r, g, b] = pal.sea;
  const [sr, sg, sb] = channels(pal.sheet);
  for (let j = 0, n = 0; j < h; j++) {
    const gy = Math.max(0, ((r0 + j) * step - y) / gap);
    const [at, v] = [(gy | 0) * wide, gy - (gy | 0)];
    for (let i = 0; i < w; i++, n += 4) {
      const gx = Math.max(0, ((c0 + i) * step - x) / gap);
      const [o, u] = [at + (gx | 0), gx - (gx | 0)];
      const d = (far[o] * (1 - u) + far[o + 1] * u) * (1 - v) + (far[o + wide] * (1 - u) + far[o + wide + 1] * u) * v;
      const s = (swells[o] * (1 - u) + swells[o + 1] * u) * (1 - v) + (swells[o + wide] * (1 - u) + swells[o + wide + 1] * u) * v;
      const a = Math.max(0, 0.5 * Math.exp(-d / 26) + 0.13 * Math.exp(-d / 120) + 0.035 * s);
      data[n] = sr + (r - sr) * a;
      data[n + 1] = sg + (g - sg) * a;
      data[n + 2] = sb + (b - sb) * a;
      data[n + 3] = 255;
    }
  }
  paint.ctx.putImageData(paint.image, 0, 0);
  ctx.drawImage(paint.canvas, (c0 - 0.5) * step, (r0 - 0.5) * step, w * step, h * step);
}

// ---- The color of recent work ----

// How much was done around each point of the grid, for each color. `spots` is a
// list of [x, y, how much, color]. What changed too little to be seen since `before`
// is left as it was, so that nothing has to be drawn again for it.
export function soak(spots, before = null) {
  const fields = new Map();
  for (const [x, y, much, color] of spots) {
    if (!fields.has(color)) fields.set(color, new Float32Array(COLS * ROWS));
    const field = fields.get(color);
    const [cx, cy] = [x / CELL, y / CELL];
    for (let j = Math.max(0, Math.floor(cy - 6)); j <= Math.min(ROWS - 1, cy + 6); j++) {
      for (let i = Math.max(0, Math.floor(cx - 6)); i <= Math.min(COLS - 1, cx + 6); i++) {
        field[j * COLS + i] += much * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / 5.5);
      }
    }
  }
  if (before) {
    for (const [color, old] of before) {
      if (!fields.has(color)) fields.set(color, new Float32Array(COLS * ROWS));
      const field = fields.get(color);
      for (let n = 0; n < field.length; n++) if (Math.abs(field[n] - old[n]) < 0.012 + 0.07 * old[n]) field[n] = old[n];
    }
  }
  return fields;
}

// A number for each square of the map that changes when its colors do.
export const SQUARE = 25;
export const SQUARES = [WIDE / SQUARE + 1, HIGH / SQUARE + 1];
export function prints(stains) {
  const out = new Uint32Array(SQUARES[0] * SQUARES[1]);
  for (const [color, field] of [...stains].sort((a, b) => a[0] - b[0])) {
    for (let n = 0; n < field.length; n++) {
      if (field[n] < 0.01) continue;
      const at = Math.floor((Math.floor(n / COLS) * CELL) / SQUARE) * SQUARES[0] + Math.floor(((n % COLS) * CELL) / SQUARE);
      out[at] = Math.imul(out[at] ^ (Math.round(field[n] * 500) + color * 100003 + (n % 7)), 16777619);
    }
  }
  return out;
}

// How strong the color is where it is so wet: nothing, then quickly more, and
// darker at the edge, where pigment gathers as it dries.
const SHADES = Float32Array.from({ length: 1025 }, (_, i) => shade(i / 128));
function shade(wet) {
  const body = Math.min(1, Math.max(0, (wet - 0.1) / 0.22));
  const rim = Math.exp(-(((wet - 0.3) / 0.16) ** 2)) * 0.2;
  const deep = 0.34 + 0.5 * (1 - Math.exp(-wet * 0.55));
  return Math.min(1, body * deep + rim * body);
}
const tone = (wet) => {
  const at = Math.min(1023.99, Math.max(0, wet * 128));
  const i = at | 0;
  return SHADES[i] + (SHADES[i + 1] - SHADES[i]) * (at - i);
};

// Two grids of numbers from -1 to 1 that fit against themselves on all sides, to
// look noise up in: how far edges wander across and down.
const RIPPLES = (() => {
  const n = noise('ripple');
  // Faded into itself over the last quarter.
  const ease = (t) => Math.max(0, (t / 256 - 0.75) * 4);
  return Float32Array.from({ length: 2 * 65536 }, (_, i) => {
    const [x, y, z] = [i % 256, (i >> 8) % 256, (i >> 16) * 71];
    const part = (a, b) => n((x - a) / 16 + z, (y - b) / 16);
    const [u, v] = [ease(x), ease(y)];
    return (part(0, 0) * (1 - u) + (u && part(256, 0) * u)) * (1 - v) + (v && (part(0, 256) * (1 - u) + (u && part(256, 256) * u)) * v);
  });
})();

// The part of some grids around a box, drawn finer with smooth curves between
// their points.
function finer(grids, { left, top, right, low }, times) {
  const [i0, j0] = [Math.floor(left / CELL) - 1, Math.floor(top / CELL) - 1];
  const [w, h] = [(Math.ceil(right / CELL) + 2 - i0) * times + 1, (Math.ceil(low / CELL) + 2 - j0) * times + 1];
  const curve = (t) => [(((2 - t) * t - 1) * t) / 2, (((3 * t - 5) * t) * t + 2) / 2, (((4 - 3 * t) * t + 1) * t) / 2, ((t - 1) * t * t) / 2];
  const curves = Array.from({ length: times }, (_, t) => curve(t / times));
  const col = (i) => Math.min(COLS - 1, Math.max(0, i));
  const row = (j) => Math.min(ROWS - 1, Math.max(0, j)) * COLS;
  const lines = Math.ceil(h / times) + 4;
  return {
    x: i0 * CELL, y: j0 * CELL, w, h, gap: CELL / times,
    grids: grids.map((g) => {
      const out = new Float32Array(w * h);
      if (times === 1) {
        for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n++) out[n] = g[row(j0 + j) + col(i0 + i)];
        return out;
      }
      // First along the rows, then down the columns.
      const half = new Float32Array(w * lines);
      for (let j = 0, n = 0; j < lines; j++) {
        const from = row(j0 + j - 1);
        for (let i = 0; i < w; i++, n++) {
          const [a, k] = [i0 + Math.floor(i / times), curves[i % times]];
          half[n] = g[from + col(a - 1)] * k[0] + g[from + col(a)] * k[1] + g[from + col(a + 1)] * k[2] + g[from + col(a + 2)] * k[3];
        }
      }
      for (let j = 0, n = 0; j < h; j++) {
        const [a, k] = [Math.floor(j / times) * w, curves[j % times]];
        for (let i = 0; i < w; i++, n++) out[n] = half[a + i] * k[0] + half[a + w + i] * k[1] + half[a + 2 * w + i] * k[2] + half[a + 3 * w + i] * k[3];
      }
      return out;
    }),
  };
}

// Adds to a spot how far a wave moves the edges there.
function wander({ often, much, off }, x, y, to, n) {
  const u = x * often + off;
  const v = y * often - off;
  const a = Math.floor(u);
  const b = Math.floor(v);
  const p = u - a;
  const q = v - b;
  const k0 = (1 - p) * (1 - q);
  const k1 = p * (1 - q);
  const k2 = (1 - p) * q;
  const k3 = p * q;
  const top = (b & 255) << 8;
  const low = ((b + 1) & 255) << 8;
  const l = a & 255;
  const r = (a + 1) & 255;
  to[n] += much * (RIPPLES[top + l] * k0 + RIPPLES[top + r] * k1 + RIPPLES[low + l] * k2 + RIPPLES[low + r] * k3);
  to[n + 1] += much * (RIPPLES[65536 + top + l] * k0 + RIPPLES[65536 + top + r] * k1 + RIPPLES[65536 + low + l] * k2 + RIPPLES[65536 + low + r] * k3);
}

// Watercolor where work was done lately. `stains` has a grid of how wet it is for each
// color. From afar it is soft. Up close one sees thin layers of it, one over the other,
// each with an uneven edge where it dried.
const LAYERS = [0.13, 0.27, 0.52, 0.95, 1.7, 3];
const TONES = LAYERS.map((t, i) => tone(i < LAYERS.length - 1 ? Math.sqrt(t * LAYERS[i + 1]) : t * 1.4));
const wave = (n, size = 30 / 2 ** n) => ({ size, often: 16 / size, much: size * 0.34, off: n * 37.7 });
export function wash(ctx, stains, eye, pal, { coarse = 2 } = {}) {
  const { k, zoom } = eye;
  const box = { left: Math.max(0, eye.box.left), top: Math.max(0, eye.box.top), right: Math.min(WIDE, eye.box.right), low: Math.min(HIGH, eye.box.low) };
  if (box.right <= box.left || box.low <= box.top) return;
  // Edges wander by a part of their own size, at every size that can be seen. They
  // begin to as one comes closer.
  const close = clamp((zoom - 1.6) / 6);
  const waves = [];
  for (let n = 0; close && wave(n).size * k > 8; n++) {
    const { much, ...w } = wave(n);
    waves.push({ ...w, much: much * clamp((w.size * k) / 8 - 1) * clamp((zoom - 1.6) / 2.4) });
  }
  const reach = waves.length ? 24 : 0;
  const [i0, i1] = [Math.max(0, Math.floor((box.left - reach) / CELL) - 1), Math.min(COLS - 1, Math.ceil((box.right + reach) / CELL) + 1)];
  const [j0, j1] = [Math.max(0, Math.floor((box.top - reach) / CELL) - 1), Math.min(ROWS - 1, Math.ceil((box.low + reach) / CELL) + 1)];
  const wet = [...stains].filter(([, field]) => {
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (field[j * COLS + i] > 0.02) return true;
    return false;
  });
  if (!wet.length) return;

  const [step, c0, r0, w, h] = lattice(box, coarse / k);
  const { x, y, w: wide, h: high, gap, grids } = finer(
    [swell('wash', 11, 11, 3), swell('wash', 2.3, 2.3), ...wet.map(([, field]) => field)],
    widened(box, reach + 2 * step),
    Math.min(16, 2 ** Math.max(0, Math.round(Math.log2((CELL * k) / 9)))),
  );
  const [blots, specks, ...fields] = grids;
  const inks = Float32Array.from(wet.flatMap(([color]) => channels(color)));
  const values = new Float32Array(wet.length);
  const above = new Float32Array(w);
  const [most, last] = [wide - 1.001, high - 1.001];

  // Broad waves hardly change from one point to the next: they are looked up at
  // every fourth point only. The points are counted from the corner of the sheet.
  const broad = waves.filter((v) => v.size * k >= 56);
  const fine = waves.filter((v) => v.size * k < 56);
  const [c4, r4] = [Math.floor(c0 / 4), Math.floor(r0 / 4)];
  const w4 = Math.floor((c0 + w) / 4) + 2 - c4;
  const h4 = Math.floor((r0 + h) / 4) + 2 - r4;
  const drift = new Float32Array(2 * w4 * h4);
  for (const wave of broad) {
    for (let j = 0, n = 0; j < h4; j++) for (let i = 0; i < w4; i++, n += 2) wander(wave, (c4 + i) * 4 * step, (r4 + j) * 4 * step, drift, n);
  }
  const many = fields.length;
  const stride = many + 2;
  // All grids in one, so that what is needed together lies together.
  const mixed = new Float32Array(wide * high * stride);
  [blots, specks, ...fields].forEach((g, f) => {
    for (let n = 0, m = f; n < g.length; n++, m += stride) mixed[m] = g[n];
  });
  const down = wide * stride;
  const paint = blotter('wash', w, h);
  const { data } = paint.image;
  const shift = new Float32Array(2);
  for (let j = 0, n = 0; j < h; j++) {
    const py = (r0 + j) * step;
    const row = ((r0 + j) >> 2) - r4;
    const v4 = ((r0 + j) & 3) / 4;
    let before = 0;
    for (let i = 0; i < w; i++, n += 4) {
      const px = (c0 + i) * step;
      const m = 2 * (row * w4 + ((c0 + i) >> 2) - c4);
      const u4 = ((c0 + i) & 3) / 4;
      const q0 = (1 - u4) * (1 - v4);
      const q1 = u4 * (1 - v4);
      const q2 = (1 - u4) * v4;
      const q3 = u4 * v4;
      const o = m + 2 * w4;
      shift[0] = drift[m] * q0 + drift[m + 2] * q1 + drift[o] * q2 + drift[o + 2] * q3;
      shift[1] = drift[m + 1] * q0 + drift[m + 3] * q1 + drift[o + 1] * q2 + drift[o + 3] * q3;
      for (let l = 0; l < fine.length; l++) wander(fine[l], px, py, shift, 0);
      const gx = Math.min(most, Math.max(0, (px + shift[0] - x) / gap));
      const gy = Math.min(last, Math.max(0, (py + shift[1] - y) / gap));
      const a = gx | 0;
      const b = gy | 0;
      const u = gx - a;
      const v = gy - b;
      const k0 = (1 - u) * (1 - v);
      const k1 = u * (1 - v);
      const k2 = (1 - u) * v;
      const k3 = u * v;
      const at = (b * wide + a) * stride;
      let all = 0;
      for (let f = 0, g = at + 2; f < many; f++, g++) {
        const much = mixed[g] * k0 + mixed[g + stride] * k1 + mixed[g + down] * k2 + mixed[g + down + stride] * k3;
        values[f] = much > 0 ? much : 0;
        all += values[f];
      }
      if (all < 0.02) {
        before = above[i] = all;
        data[n + 3] = 0;
        continue;
      }
      const much = all * (1 + 0.45 * (mixed[at] * k0 + mixed[at + stride] * k1 + mixed[at + down] * k2 + mixed[at + down + stride] * k3));
      let strong = tone(much);
      if (close) {
        // How quickly it gets wetter here tells how wide an edge has to be.
        const edge = 1 / Math.max(0.004, 1.1 * Math.max(Math.abs(much - before), Math.abs(much - above[i])));
        let flat = 0;
        let under = 0;
        for (let l = 0; l < LAYERS.length; l++) {
          const t = (much - LAYERS[l]) * edge;
          if (t <= 0) break;
          const full = t < 1 ? t : 1;
          flat += (TONES[l] - under) * full + (t < 5 ? 0.13 * full * (1 - t / 5) : 0);
          under = TONES[l];
        }
        strong += (flat - strong) * close * 0.85;
      }
      before = above[i] = much;
      let r = 0;
      let g = 0;
      let bl = 0;
      let sum = 0;
      for (let f = 0; f < many; f++) {
        const c = values[f] * values[f] * values[f];
        r += inks[3 * f] * c;
        g += inks[3 * f + 1] * c;
        bl += inks[3 * f + 2] * c;
        sum += c;
      }
      data[n] = r / sum;
      data[n + 1] = g / sum;
      data[n + 2] = bl / sum;
      const e = at + 1;
      const fleck = mixed[e] * k0 + mixed[e + stride] * k1 + mixed[e + down] * k2 + mixed[e + down + stride] * k3;
      data[n + 3] = 255 * Math.min(0.92, strong * pal.wash * (1 + 0.16 * fleck));
    }
  }
  paint.ctx.putImageData(paint.image, 0, 0);
  const [left, top] = [(c0 - 0.5) * step, (r0 - 0.5) * step];
  ctx.globalCompositeOperation = pal.paint;
  ctx.drawImage(paint.canvas, left, top, w * step, h * step);
  ctx.globalCompositeOperation = 'source-over';
  return { canvas: paint.canvas, left, top, step };
}

// The land as it has become there, to paint with. Hills and mountains are made of it.
export function soil(ctx, { canvas, left, top, step }, pal) {
  const { width, height } = canvas;
  const mixed = blotter('soil', width, height);
  const on = mixed.ctx;
  on.globalCompositeOperation = 'source-over';
  on.fillStyle = pal.land;
  on.fillRect(0, 0, width, height);
  on.globalCompositeOperation = pal.paint;
  on.drawImage(canvas, 0, 0);
  const pattern = ctx.createPattern(mixed.canvas, 'no-repeat');
  pattern.setTransform({ a: step, b: 0, c: 0, d: step, e: left, f: top });
  return pattern;
}

// One who stands on it is painted with a single brushful: the land in the color that it
// has at their feet.
const BROAD = [0, 1, 2, 3].map((n) => wave(n));
export function brushful(stains, x, y, pal) {
  const at = [x, y];
  for (const w of BROAD) wander(w, x, y, at, 0);
  const [c, r] = [clamp(at[0] / CELL, 0, COLS - 1.001), clamp(at[1] / CELL, 0, ROWS - 1.001)];
  const [u, v, i] = [c % 1, r % 1, Math.floor(r) * COLS + Math.floor(c)];
  const look = (grid) => mix(mix(grid[i], grid[i + 1], u), mix(grid[i + COLS], grid[i + COLS + 1], u), v);
  const wet = [...stains].map(([color, field]) => [channels(color), Math.max(0, look(field))]);
  const much = wet.reduce((sum, [, w]) => sum + w, 0) * (1 + 0.45 * look(swell('wash', 11, 11, 3)));
  const layer = LAYERS.filter((t) => t < much).length;
  if (!layer) return pal.land;
  const strong = Math.min(0.92, TONES[layer - 1] * pal.wash);
  const all = wet.reduce((sum, [, w]) => sum + w ** 3, 0);
  // There is no need to tell apart more colors than one can see.
  return `rgb(${channels(pal.land).map((land, n) => {
    const color = wet.reduce((sum, [ink, w]) => sum + ink[n] * w ** 3, 0) / all / 255;
    return 3 * Math.round((moonlit(pal) ? land + strong * color * (255 - land) : land * (1 - strong * (1 - color))) / 3);
  }).join(', ')})`;
}

// ---- Mixing ----

// Color is mixed on small canvases, which are used again for the next picture.
const mixing = {};
function blotter(what, w, h) {
  if (mixing[what]?.canvas.width !== w || mixing[what].canvas.height !== h) {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    mixing[what] = { canvas, ctx, image: ctx.createImageData(w, h) };
  }
  return mixing[what];
}

// Points so far apart that cover a box. They are counted from the corner of the
// sheet, so that pieces of it fit together.
function lattice({ left, top, right, low }, step) {
  const [c0, r0] = [Math.floor(left / step) - 1, Math.floor(top / step) - 1];
  return [step, c0, r0, Math.ceil(right / step) + 2 - c0, Math.ceil(low / step) + 2 - r0];
}
const widened = ({ left, top, right, low }, by) => ({ left: left - by, top: top - by, right: right + by, low: low + by });
