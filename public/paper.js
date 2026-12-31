// What lies under and over the ink: the parchment, the water and the color of
// recent work.

import { noise } from './noise.js';
import { CELL, COLS, ROWS } from './world.js';

function sheet(wide, high, paint) {
  const canvas = new OffscreenCanvas(wide, high);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(wide, high);
  paint(image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Noise over the whole sheet, worked out once.
const grains = new Map();
function grain(seed, wide, high, layers = 1) {
  const key = `${seed} ${wide}`;
  if (!grains.has(key)) {
    const n = noise(seed);
    grains.set(key, Float32Array.from({ length: COLS * ROWS }, (_, i) => n((i % COLS) / wide, Math.floor(i / COLS) / high, layers)));
  }
  return grains.get(key);
}

// Stains and fibers, the same for every map.
export function parchment(moon) {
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

// Where work was done lately, as watercolor in the colors of the houses.
export function wash(world, heat, find, colorOf, pal) {
  const colors = new Map();
  const fields = new Map();
  for (const [path, much, house] of heat) {
    const [x, y] = find(path);
    const color = colorOf(house);
    if (!fields.has(color)) {
      fields.set(color, new Float32Array(COLS * ROWS));
      colors.set(color, [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
    }
    const field = fields.get(color);
    const [cx, cy] = [x / CELL, y / CELL];
    for (let j = Math.max(0, Math.floor(cy - 6)); j <= Math.min(ROWS - 1, cy + 6); j++) {
      for (let i = Math.max(0, Math.floor(cx - 6)); i <= Math.min(COLS - 1, cx + 6); i++) {
        field[j * COLS + i] += much * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / 5.5);
      }
    }
  }
  const [blots, specks] = [grain('wash', 11, 11, 3), grain('wash', 2.3, 2.3)];
  const list = [...fields].map(([c, f]) => [colors.get(c), f]);
  return sheet(COLS, ROWS, (data) => {
    for (let n = 0, i = 0; n < COLS * ROWS; n++, i += 4) {
      if (world.high[n] <= -1) continue;
      let [all, best, r, g, b, k] = [0, 0, 0, 0, 0, 0];
      for (const [c, f] of list) {
        const v = f[n];
        if (!v) continue;
        all += v;
        best = Math.max(best, v);
        const w = v * v * v;
        r += c[0] * w;
        g += c[1] * w;
        b += c[2] * w;
        k += w;
      }
      if (all < 0.02) continue;
      const wet = all * (1 + 0.45 * blots[n]);
      // Pigment gathers at the edge of a wash as it dries.
      const body = Math.min(1, Math.max(0, (wet - 0.1) / 0.22));
      const rim = Math.exp(-(((wet - 0.3) / 0.16) ** 2)) * 0.2;
      const deep = 0.34 + 0.5 * (1 - Math.exp(-wet * 0.55));
      const alpha = Math.min(1, body * deep + rim * body) * pal.wash * (1 + 0.16 * specks[n]);
      data.set([r / k, g / k, b / k, 255 * Math.min(0.92, alpha)], i);
    }
  });
}

// The shallows, darker toward the shore.
export function shallows(world, pal) {
  const swell = grain('sea', 14, 7, 2);
  return sheet(COLS, ROWS, (data) => {
    for (let n = 0, i = 0; n < COLS * ROWS; n++, i += 4) {
      const d = world.offshore[n];
      const a = 0.5 * Math.exp(-d / 26) + 0.13 * Math.exp(-d / 120) + 0.035 * swell[n];
      data.set([...pal.sea, 255 * Math.max(0, a)], i);
    }
  });
}
