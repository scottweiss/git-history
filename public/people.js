// People from close up, in ink and wash, with the light from the upper left. Somebody is
// 6.75 units tall. From afar their heads are large, so that one can make them out. The closer
// one comes, the more they are built as people are.

import { bend, between, fine, gleam, joint, looked, path, shade, soft, tone, within } from './figures.js';
import { TAU, mix } from './numbers.js';
import { black, lash, moonlit, speck, white } from './pen.js';

// ---- Paint and ink

export const SKINS = ['fair', 'tan', 'fair', 'brown', 'umber'];
const HAIRS = ['hazel', 'black', 'copper', 'black', 'black', 'straw'];

const moved = (line, x, y) => line.map((v, i) => v + (i % 2 ? y : x));
// All but a shape that has been moved by so much. Within the shape that is its edge on the
// other side.
const beyond = (line, x, y) => path((p) => {
  p.rect(-40, -40, 80, 80);
  soft(p, moved(line, x, y));
});

// One piece of somebody, a closed line of soft points: ink around it that leans to the lower
// right, a wash of color, a darker one with hatching on the side away from the light, and a
// bright edge across from it. `deep` is how far the shade reaches in.
function piece(ctx, line, color, pal, eye, { width = 1, deep = 0.16, dark = 1, bright = 1, more } = {}) {
  const { close, keen } = looked(eye);
  const shape = path(soft, line);
  const w = width * eye.pen * mix(0.48, 0.3, keen);
  // The ink comes first. What is left of it is outside.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2 * w;
  ctx.stroke(shape);
  ctx.save();
  ctx.translate(0.55 * w, 0.55 * w);
  ctx.stroke(shape);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fill(shape);
  if (!close) return;
  within(ctx, shape, () => {
    ctx.fillStyle = gleam(pal, 0.26 * close * bright);
    ctx.fill(beyond(line, deep * 0.7, deep * 0.5), 'evenodd');
    const away = beyond(line, -deep, -deep * 0.45);
    ctx.fillStyle = shade(pal, 0.3 * close * dark);
    ctx.fill(away, 'evenodd');
    more?.(ctx);
    if (!keen || !dark) return;
    const [xs, ys] = [0, 1].map((n) => line.filter((_, i) => i % 2 === n));
    const [left, right, top, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    ctx.clip(away, 'evenodd');
    fine(ctx, 0.75 * keen * dark, pal, eye, () => {
      const [gap, wide] = [Math.max(0.13, 1.6 * eye.px), right - left];
      for (let v = top - wide * 0.6; v < low; v += gap) {
        ctx.moveTo(left, v);
        ctx.lineTo(right, v + wide * 0.6);
      }
    });
  });
}

// Creases, each thin at both ends, with some shade to the right of the deeper ones: from
// where to where, how wide, and how far it bends.
function creases(ctx, list, seen, pal) {
  if (!seen) return;
  for (const [color, more, over] of [[shade(pal, 0.22 * seen), 3.2, 1], [pal.ink, 1, 0]]) {
    ctx.globalAlpha = over ? 1 : 0.85 * seen;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [a, b, c, d, w = 0.05, k = 0] of list) if (!over || w > 0.05) lash(ctx, a + over * w, b, c + over * w, d, w * more, k);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// A closed line around a row of points: each of them, how far it is to the one side and how
// far to the other. Its ends are cut off straight.
function tube(row) {
  const [one, other] = [[], []];
  row.forEach(([[x, y], p, q = p], i) => {
    const [[ax, ay], [bx, by]] = [row[Math.max(0, i - 1)][0], row[Math.min(row.length - 1, i + 1)][0]];
    const far = Math.hypot(bx - ax, by - ay) || 1;
    const [u, v] = [-(by - ay) / far, (bx - ax) / far];
    const end = i === 0 || i === row.length - 1;
    for (let n = 0; n <= end; n++) {
      one.push(x + u * p, y + v * p);
      other.unshift(x - u * q, y - v * q);
    }
  });
  return [...one, ...other];
}
const along = ([ax, ay], [bx, by], t) => [mix(ax, bx, t), mix(ay, by, t)];
// A short line across somebody's arm or leg, `t` of the way from one point to another.
function across(a, b, t, wide, bow = 0.07) {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [[x, y], u, v] = [along(a, b, t), (b[0] - a[0]) / far, (b[1] - a[1]) / far];
  return [x + v * wide, y - u * wide, x + u * bow, y + v * bow, x - v * wide, y + u * wide];
}

// Small rings, as mail is made of.
function rings(ctx, x, y, wide, high, eye) {
  const gap = Math.max(0.15, 1.5 * eye.px);
  for (let j = 0; j * gap < high; j++) {
    for (let i = 0; i * gap < wide; i++) {
      const [a, b] = [x + (i + (j % 2) / 2) * gap, y + j * gap];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a + gap * 0.5, b + gap * 0.7, a + gap, b);
    }
  }
}

// ---- Heads, which are 1.7 tall in units of their own

const HEAD = [-0.48, -0.5, -0.12, -0.86, 0.34, -0.8, 0.53, -0.44, 0.5, -0.16, 0.55, -0.02, 0.75, 0.2, 0.75, 0.2, 0.55, 0.28, 0.57, 0.42, 0.52, 0.56, 0.46, 0.78, 0.2, 0.84, -0.08, 0.66, -0.36, 0.38, -0.55, 0];
const BEARD = [0.62, 0.3, 0.6, 0.62, 0.42, 1.08, 0.14, 1.04, -0.18, 0.7, -0.38, 0.34, -0.34, 0, -0.2, -0.04, -0.1, 0.3, 0.2, 0.4, 0.34, 0.3, 0.5, 0.3];
// Hair that ends at the chin, and the short hair under a hat.
const LOCKS = [0.46, -0.6, 0.34, -0.94, -0.16, -1.02, -0.64, -0.7, -0.78, -0.1, -0.72, 0.5, -0.62, 0.72, -0.34, 0.62, -0.26, 0.3, -0.24, 0, -0.06, -0.34, 0.2, -0.5];
const SHORT = [0.02, -0.5, -0.56, -0.62, -0.72, -0.1, -0.6, 0.4, -0.4, 0.44, -0.28, 0.12, -0.14, 0, -0.06, -0.3];
const BRAID = [[[-0.56, 0.3], 0.16, 0.14], [[-0.82, 0.9], 0.17], [[-0.9, 1.6], 0.15], [[-0.84, 2.2], 0.11], [[-0.8, 2.6], 0.05]];

// What is on their heads, looking to the right: the paint, the shape, and creases on it.
const HATS = {
  kettle: [
    ['steel', [-0.66, -0.34, -0.62, -0.9, -0.3, -1.24, 0.04, -1.36, 0.36, -1.22, 0.62, -0.9, 0.66, -0.34], [[0.04, -1.3, 0.06, -0.56, 0.05]]],
    ['steel', [-1.2, -0.2, -0.64, -0.52, 0, -0.6, 0.62, -0.52, 1.22, -0.14, 0.62, -0.2, 0, -0.14, -0.62, -0.2], [[-0.9, -0.3, 0.9, -0.28, 0.03, 0.1]]],
  ],
  nasal: [
    ['steel', [-0.68, -0.1, -0.68, -0.1, -0.68, -0.72, -0.12, -1.5, -0.12, -1.5, 0.5, -0.88, 0.64, -0.2, 0.64, -0.2], [[-0.1, -1.4, 0.2, -0.3, 0.05, -0.12]]],
    ['steel', [-0.7, -0.06, -0.7, -0.3, 0, -0.42, 0.66, -0.36, 0.68, -0.14, 0, -0.18], []],
    ['steel', [0.42, -0.34, 0.42, -0.34, 0.6, -0.34, 0.74, 0.16, 0.58, 0.2], []],
  ],
  mail: [
    ['steel', [-0.6, -0.5, -0.84, 0.3, -1.02, 1.1, -1.1, 1.5, -0.5, 1.72, 0.3, 1.74, 1.0, 1.46, 0.78, 0.96, 0.5, 0.8, 0.14, 0.7, -0.04, 0.1, 0.06, -0.5], 'mail'],
    ['steel', [-0.72, -0.06, -0.72, -0.06, -0.72, -0.72, -0.16, -1.44, -0.16, -1.44, 0.5, -0.88, 0.62, -0.3, 0.62, -0.3, 0, -0.3], [[-0.14, -1.34, -0.1, -0.3, 0.05, -0.06]]],
  ],
  hood: [
    ['cloth', [0.5, -0.66, 0.24, -1.06, -0.32, -1.12, -0.86, -0.74, -1.34, -0.3, -1.66, 0.3, -1.44, 0.36, -1.14, 0, -0.86, -0.02, -0.76, 0.56, -1.04, 1.1, -1.24, 1.56, -1.24, 1.56, -0.7, 1.82, 0, 1.92, 0.68, 1.84, 1.14, 1.5, 1.14, 1.5, 0.9, 1.04, 0.56, 0.86, 0.22, 0.76, -0.02, 0.44, -0.08, 0, 0.12, -0.42],
      [[-0.5, -0.94, -1.3, 0.14, 0.05, 0.1], [-0.66, 0.62, -0.2, 0.9, 0.06, -0.2], [-0.72, 0.9, -0.84, 1.6, 0.07, 0.06], [-0.2, 1, -0.24, 1.82, 0.08, 0.04], [0.34, 1, 0.44, 1.78, 0.07, -0.06], [0.72, 1.06, 0.9, 1.5, 0.05], [-0.2, -0.9, -0.3, 0.3, 0.05, -0.16]]],
  ],
  helm: [
    ['steel', [-0.62, 0.86, -0.62, 0.86, -0.72, -0.56, -0.5, -1.0, -0.5, -1.0, 0.36, -1.04, 0.36, -1.04, 0.72, -0.56, 0.84, 0.54, 0.84, 0.54, 0.3, 1.06, -0.2, 1.02], [[-0.68, -0.44, 0.74, -0.46, 0.04, 0.03], [0.34, -1.0, 0.36, 0.96, 0.05, -0.03]]],
    ['ink', [-0.06, -0.26, -0.06, -0.26, 0.78, -0.28, 0.78, -0.28, 0.78, -0.12, 0.78, -0.12, -0.04, -0.1, -0.04, -0.1], []],
  ],
  cap: [
    ['cloth', [0.62, -0.5, 0.52, -0.86, 0.18, -1.12, -0.26, -1.28, -0.74, -1.3, -1.06, -1.06, -1.04, -0.78, -0.82, -0.62, -0.7, -0.4], [[-0.96, -1.0, -0.4, -0.74, 0.07, -0.16], [-0.56, -1.24, 0, -0.74, 0.06, -0.16], [0.1, -1.08, 0.38, -0.7, 0.05, -0.1]]],
    ['cloth', [-0.74, -0.24, -0.78, -0.56, -0.1, -0.76, 0.62, -0.64, 0.7, -0.34, 0, -0.44], [[-0.64, -0.36, 0.56, -0.44, 0.04, 0.12]]],
  ],
  bare: [],
};

// What goes over the hair. Felt has a color of its own.
const OVER = {
  straw: [
    ['straw', [-0.62, -0.36, -0.6, -1.0, -0.36, -1.36, 0.06, -1.44, 0.46, -1.3, 0.6, -0.9, 0.6, -0.36], [[-0.58, -0.96, 0.58, -0.94, 0.035, 0.1], [-0.5, -1.2, 0.5, -1.16, 0.03, 0.12]]],
    ['strap', [-0.64, -0.36, -0.64, -0.62, 0, -0.74, 0.62, -0.6, 0.62, -0.36, 0, -0.5], []],
    ['straw', [-1.62, -0.02, -1.5, -0.26, -0.72, -0.5, 0.04, -0.54, 0.78, -0.48, 1.52, -0.18, 1.66, 0.06, 0.8, -0.16, 0, -0.18, -0.76, -0.14], [[-1.5, -0.12, 1.5, -0.06, 0.03, 0.1], [-1.2, -0.28, 1.2, -0.24, 0.03, 0.09]]],
  ],
  scarf: [
    ['flax', [0.5, -0.66, 0.2, -1.0, -0.3, -1.04, -0.74, -0.72, -0.86, -0.1, -0.84, 0.5, -1.1, 1.1, -1.14, 1.5, -0.5, 1.4, 0, 1.28, 0.34, 1.0, 0.1, 0.8, -0.12, 0.4, -0.14, -0.04, 0.1, -0.44], [[0.24, -0.94, -0.56, -0.1, 0.06, -0.2], [-0.56, 0, -0.7, 1.3, 0.07, 0.1], [-0.2, 0.5, -0.3, 1.26, 0.06, 0.1]]],
  ],
  wrap: [
    ['flax', [-0.44, -0.5, -0.9, -0.2, -1.06, 0.6, -1.4, 1.3, -0.84, 1.2, -0.44, 0.3], [[-0.66, -0.1, -1.0, 1.1, 0.06, 0.1]]],
    ['flax', [-0.74, -0.24, -0.92, -0.8, -0.5, -1.3, 0.16, -1.38, 0.7, -0.96, 0.7, -0.36, 0.1, -0.5], [[-0.76, -0.5, 0.4, -1.2, 0.06, 0.12], [-0.6, -0.34, 0.66, -0.86, 0.06, 0.1], [-0.6, -1, 0, -1.32, 0.05, 0.1]]],
  ],
  broad: [
    ['felt', [-0.74, -0.3, -0.7, -0.9, -0.4, -1.36, 0.06, -1.44, 0.5, -1.24, 0.68, -0.84, 0.7, -0.3], [[0.1, -1.36, -0.3, -0.7, 0.06, 0.14]]],
    ['strap', [-0.76, -0.32, -0.74, -0.58, 0, -0.72, 0.72, -0.54, 0.72, -0.3, 0, -0.46], []],
    ['felt', [-1.84, -0.02, -1.5, -0.34, -0.8, -0.5, 0, -0.54, 0.8, -0.46, 1.6, -0.22, 1.9, 0.12, 0.9, -0.1, 0, -0.14, -0.9, -0.08], [[-1.5, -0.2, 1.4, -0.1, 0.04, 0.1]]],
  ],
  turban: [
    ['felt', [-0.34, -0.6, -0.86, -0.3, -1.16, 0.6, -1.3, 1.3, -0.84, 1.2, -0.5, 0.2], [[-0.66, -0.1, -0.98, 1.1, 0.06, 0.08]]],
    ['felt', [-0.84, -0.26, -1.02, -0.84, -0.6, -1.4, 0.1, -1.56, 0.74, -1.22, 0.86, -0.6, 0.72, -0.28, 0, -0.34], [[-0.9, -0.44, 0.3, -1.44, 0.07, 0.16], [-0.66, -0.3, 0.74, -1.0, 0.07, 0.12], [-0.06, -0.34, 0.8, -0.6, 0.05, 0.1], [-0.84, -0.9, -0.1, -1.5, 0.05, 0.12]]],
  ],
  // An old hat with a point that has given way.
  point: [
    ['felt', [-0.66, -0.34, -0.64, -0.9, -0.52, -1.6, -0.66, -2.2, -1.2, -2.6, -1.2, -2.6, -0.4, -2.66, 0.08, -2.1, 0.4, -1.3, 0.62, -0.8, 0.64, -0.34], [[-0.5, -1.6, 0.12, -1.76, 0.06, -0.14], [-0.6, -1.0, 0.3, -1.2, 0.05, -0.12], [-0.5, -2.3, -0.1, -2.0, 0.05, 0.1]]],
    ['strap', [-0.7, -0.34, -0.7, -0.6, 0, -0.74, 0.68, -0.56, 0.68, -0.32, 0, -0.46], []],
    ['felt', [-1.66, 0.06, -1.34, -0.28, -0.72, -0.5, 0, -0.54, 0.74, -0.46, 1.44, -0.22, 1.76, 0.14, 0.84, -0.12, 0, -0.16, -0.84, -0.08], [[-1.4, -0.14, 1.4, -0.08, 0.04, 0.1]]],
  ],
  crown: [
    ['weld', [-0.66, -0.4, -0.66, -0.4, -0.8, -1.3, -0.8, -1.3, -0.44, -0.96, -0.44, -0.96, -0.36, -1.44, -0.36, -1.44, -0.02, -1.04, -0.02, -1.04, 0.16, -1.48, 0.16, -1.48, 0.4, -0.98, 0.4, -0.98, 0.72, -1.3, 0.72, -1.3, 0.62, -0.38, 0.62, -0.38, 0, -0.52], [[-0.68, -0.62, 0.64, -0.6, 0.04, 0.12]]],
    ['madder', [-0.1, -0.74, 0.04, -0.86, 0.18, -0.74, 0.04, -0.6], []],
  ],
  tall: [
    ['felt', [-0.64, -0.36, -0.64, -0.36, -0.74, -1.86, -0.74, -1.86, 0, -2.04, 0.72, -1.86, 0.72, -1.86, 0.62, -0.36, 0.62, -0.36], [[0.02, -1.96, 0, -0.7, 0.04, 0.03]]],
    ['strap', [-0.68, -0.4, -0.68, -0.4, -0.68, -0.68, 0, -0.8, 0.66, -0.68, 0.64, -0.4, 0.64, -0.4, 0, -0.54], []],
    ['felt', [-1.26, -0.34, -0.66, -0.56, 0, -0.6, 0.66, -0.54, 1.34, -0.22, 0.66, -0.22, 0, -0.26, -0.66, -0.26], []],
  ],
};

// The same seen from the front, for whoever looks at us. What hangs around the face comes first.
const FRONT = {
  head: [0, -0.86, 0.46, -0.72, 0.62, -0.18, 0.54, 0.34, 0.26, 0.78, 0, 0.86, -0.26, 0.78, -0.54, 0.34, -0.62, -0.18, -0.46, -0.72],
  locks: [-0.74, 0.5, -0.84, -0.2, -0.6, -0.9, 0, -1.08, 0.6, -0.9, 0.84, -0.2, 0.74, 0.5, 0.56, 0.5, 0.52, -0.1, 0.34, -0.44, 0, -0.56, -0.34, -0.42, -0.52, -0.1, -0.56, 0.5],
  short: [-0.66, 0.14, -0.72, -0.6, 0, -0.94, 0.72, -0.6, 0.66, 0.14, 0.52, 0, 0.44, -0.46, 0, -0.56, -0.44, -0.46, -0.52, 0],
  beard: [-0.6, 0.04, -0.56, 0.6, -0.26, 1.06, 0, 1.14, 0.26, 1.06, 0.56, 0.6, 0.6, 0.04, 0.42, 0.24, 0.18, 0.32, 0, 0.28, -0.18, 0.32, -0.42, 0.24],
  around: {
    hood: ['cloth', [0.66, 0.5, 1.06, 1.1, 1.22, 1.54, 1.22, 1.54, 0.6, 1.84, 0, 1.92, -0.6, 1.84, -1.22, 1.54, -1.22, 1.54, -1.06, 1.1, -0.66, 0.5], [[-0.5, 0.94, -0.7, 1.7, 0.07], [0, 1.1, 0.04, 1.84, 0.07], [0.5, 0.94, 0.7, 1.7, 0.07]]],
    mail: ['steel', [0.6, 0.3, 1.0, 1.1, 1.06, 1.5, 0.5, 1.74, -0.5, 1.74, -1.06, 1.5, -1.0, 1.1, -0.6, 0.3], 'mail'],
  },
  // And what lies over its edges.
  within: {
    hood: ['cloth', [-0.5, 0.96, -0.84, 0.5, -0.92, -0.3, -0.66, -1.04, 0, -1.34, 0.66, -1.04, 0.92, -0.3, 0.84, 0.5, 0.5, 0.96, 0.5, 0.96, 0.6, 0.3, 0.56, -0.2, 0.36, -0.58, 0, -0.68, -0.36, -0.58, -0.56, -0.2, -0.6, 0.3, -0.5, 0.96], [[-0.7, -0.6, -0.72, 0.5, 0.05, 0.12], [0.74, -0.5, 0.7, 0.5, 0.05, -0.1]]],
    mail: ['steel', [-0.5, 0.96, -0.8, 0.5, -0.86, -0.3, -0.6, -1, 0, -1.1, 0.6, -1, 0.86, -0.3, 0.8, 0.5, 0.5, 0.96, 0.5, 0.96, 0.58, 0.3, 0.54, -0.2, 0.36, -0.5, 0, -0.6, -0.36, -0.5, -0.54, -0.2, -0.58, 0.3, -0.5, 0.96], 'mail'],
  },
  scarf: [['flax', [-0.9, 1.3, -0.84, 0.5, -0.86, -0.4, -0.56, -1.0, 0, -1.12, 0.56, -1.0, 0.86, -0.4, 0.84, 0.5, 0.9, 1.3, 0.5, 1.1, 0.58, 0.4, 0.52, -0.24, 0.3, -0.56, 0, -0.64, -0.3, -0.56, -0.52, -0.24, -0.58, 0.4, -0.5, 1.1], [[-0.66, -0.5, -0.72, 1.0, 0.05, 0.08], [0.7, -0.5, 0.74, 1.0, 0.05, -0.08]]]],
  hats: {
    kettle: HATS.kettle,
    cap: HATS.cap,
    nasal: [
      ['steel', [-0.68, -0.2, -0.68, -0.2, -0.64, -0.84, 0, -1.52, 0, -1.52, 0.64, -0.84, 0.68, -0.2, 0.68, -0.2, 0, -0.42], [[0, -1.4, 0.02, -0.5, 0.05]]],
      ['steel', [-0.1, -0.44, -0.1, -0.44, 0.1, -0.44, 0.1, -0.44, 0.12, 0.2, -0.12, 0.2], []],
    ],
    mail: [['steel', [-0.66, -0.26, -0.66, -0.26, -0.64, -0.8, 0, -1.48, 0, -1.48, 0.64, -0.8, 0.66, -0.26, 0.66, -0.26, 0, -0.44], [[0, -1.36, 0.02, -0.5, 0.05]]]],
    helm: [
      ['steel', [-0.66, 0.88, -0.66, 0.88, -0.76, -0.56, -0.5, -1.04, -0.5, -1.04, 0.5, -1.04, 0.5, -1.04, 0.76, -0.56, 0.66, 0.88, 0.66, 0.88, 0, 1.1], [[0, -1, 0.02, -0.34, 0.05], [0, 0.1, 0, 1.0, 0.05]]],
      ['ink', [-0.58, -0.34, -0.58, -0.34, 0.58, -0.34, 0.58, -0.34, 0.58, 0, 0.58, 0, -0.58, 0, -0.58, 0], []],
    ],
  },
};

// The hats of the captains carry feathers.
const PLUME = [-0.12, -1.3, -0.5, -1.96, -1.2, -2.3, -2.0, -2.06, -2.5, -1.3, -2.56, -0.96, -2.2, -1.2, -1.9, -1.36, -1.5, -1.3, -1.2, -1.1, -0.8, -1.3, -0.4, -1.1];
const plumed = (ctx, color, pal, eye) => piece(ctx, PLUME, color, pal, eye, { deep: 0.14, more: () => creases(ctx, [[-0.2, -1.3, -2.3, -1.3, 0.05, -0.36], ...[0.24, 0.38, 0.52, 0.66, 0.8].flatMap((t) => [[-0.2 - 2 * t, -1.3 - 0.9 * Math.sin(t * 2.9), -0.5 - 2.1 * t, -1.06 - 0.5 * Math.sin(t * 2.9), 0.035]])], looked(eye).keen, pal) });

// Strands of hair, dark ones and a few that catch the light.
function strands(ctx, shape, lines, seen, pal, eye) {
  if (!seen) return;
  within(ctx, path(soft, shape), () => {
    fine(ctx, 0.8 * seen, pal, eye, () => lines.forEach((l, i) => i % 3 && bend(ctx, l)), 1.2);
    ctx.strokeStyle = gleam(pal, 0.2 * seen);
    ctx.lineWidth = 1.4 * eye.hair;
    ctx.beginPath();
    lines.forEach((l, i) => i % 3 || bend(ctx, l));
    ctx.stroke();
  });
}
const combed = (many, line) => Array.from({ length: many }, (_, i) => line((i + 0.5) / many, speck(i, many)));
const STRANDS = {
  locks: combed(13, (t, r) => [0.4 - t * 0.5, -0.98 + t * 0.06, -0.3 - t * 0.36, -0.9 + t * 0.5, -0.74 + (1 - t) * 0.44, 0.7 - r * 0.2]),
  short: combed(8, (t, r) => [0 - t * 0.4, -0.66, -0.3 - t * 0.3, -0.3, -0.62 + (1 - t) * 0.4, 0.46 - r * 0.1]),
  beard: combed(12, (t, r) => [-0.34 + t * 0.94, 0.1 + 0.2 * Math.sin(t * 3), -0.2 + t * 0.74, 0.6, 0.06 + t * 0.4, 1.06 - r * 0.16]),
  frontLocks: combed(17, (t) => [0.02, -1.06, (t - 0.5) * 1.3, -0.86, (t - 0.5) * 1.66, -0.3 + Math.abs(t - 0.5) * 1.8]),
  frontShort: combed(13, (t) => [0.02, -0.92, (t - 0.5) * 1.3, -0.8, (t - 0.5) * 1.5, -0.3 + Math.abs(t - 0.5) * 0.9]),
  frontBeard: combed(13, (t, r) => [(t - 0.5) * 1.16, 0.2, (t - 0.5) * 0.96, 0.62, (t - 0.5) * 0.36, 1.12 - r * 0.2]),
};
// Somebody's hair or beard.
function mane(ctx, line, lines, color, pal, eye, width = 0.7) {
  piece(ctx, line, color, pal, eye, { width, deep: 0.12, dark: 0.8, bright: 0.5 });
  strands(ctx, line, STRANDS[lines], looked(eye).keen, pal, eye);
}

// What somebody's head is painted with: skin, hair, beard, and whatever is on it.
function paints({ skin = 0, hair, beard, cloth, felt = 'leather' }, color, pal) {
  const own = tone(beard === 'grey' ? 'grey' : hair ?? HAIRS[skin % HAIRS.length], pal);
  return {
    skin: tone(SKINS[skin % SKINS.length], pal), hair: own, cloth: tone(cloth ?? color, pal), felt: tone(felt, pal), ink: pal.ink, iris: moonlit(pal) || skin % 2 === 0 ? pal.water : tone('hazel', pal),
    ...Object.fromEntries(['steel', 'straw', 'strap', 'flax', 'weld', 'madder'].map((name) => [name, tone(name, pal)])),
  };
}
function wear(ctx, list, tint, pal, eye) {
  const { close, keen } = looked(eye);
  for (const [name, line, marks] of list) piece(ctx, line, tint[name], pal, eye, { width: 0.9, deep: 0.17, dark: name === 'ink' ? 0 : 1, bright: name === 'ink' ? 0 : 1, more: () => {
    if (marks === 'mail') fine(ctx, close, pal, eye, () => rings(ctx, -1.2, -0.6, 2.4, 2.4, eye));
    else creases(ctx, marks, keen, pal);
  } });
}

// An eye, which looks at us or `aside`. Of the whole ring of color one sees everything when
// somebody is wide awake.
function gaze(ctx, x, y, wide, high, aside, iris, seen, pal, eye) {
  if (!seen) return;
  const ball = path(soft, [x - wide, y + 0.02, x - wide, y + 0.02, x - wide * 0.5, y - high * 0.9, x + wide * 0.5, y - high * 0.9, x + wide, y + 0.02, x + wide, y + 0.02, x + wide * 0.5, y + high * 0.8, x - wide * 0.5, y + high * 0.8]);
  const r = high * 0.72;
  const at = x + aside * (wide - r * 0.8);
  const dot = (color, u, v, size) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(u, v, size, 0, TAU);
    ctx.fill();
  };
  ctx.save();
  ctx.globalAlpha = seen;
  ctx.fillStyle = white(pal);
  ctx.fill(ball);
  ctx.save();
  ctx.clip(ball);
  dot(iris, at, y - r * 0.1, r);
  dot(black(pal), at, y - r * 0.1, r * 0.58);
  dot(white(pal), at - r * 0.34, y - r * 0.46, r * 0.24);
  ctx.restore();
  // The upper lid is a heavy line, and of the lower one there is only a trace.
  ctx.strokeStyle = black(pal);
  ctx.lineWidth = eye.hair;
  ctx.globalAlpha = 0.3 * seen;
  ctx.stroke(ball);
  ctx.globalAlpha = seen;
  ctx.lineWidth = 2.2 * eye.hair;
  ctx.beginPath();
  bend(ctx, [x - wide * 1.04, y + 0.02, x - wide * 0.5, y - high * 0.86, x + wide * 0.5, y - high * 0.86, x + wide * 1.04, y + 0.02]);
  ctx.stroke();
  ctx.restore();
}
// Shade in a face, and a little color in the cheeks.
function tint(ctx, color, much, draw) {
  if (!much) return;
  ctx.globalAlpha = much;
  ctx.fillStyle = color;
  ctx.beginPath();
  draw(ctx);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// What one wears over hair that is tied up.
const HIDES = new Set(['scarf', 'wrap', 'turban']);

function profile(ctx, who, color, pal, eye) {
  const { hat = 'kettle', beard, plume, gown, over } = who;
  const [near, close, keen] = [eye.see(1.5, 3, 5), eye.see(1.5, 5, 7.6), looked(eye).keen];
  const paint = paints(who, color, pal);
  const wears = [...HATS[hat], ...(OVER[over] ?? [])];
  if (plume) plumed(ctx, color, pal, eye);
  if (hat === 'bare' && gown && !HIDES.has(over)) mane(ctx, tube(BRAID), 'locks', paint.hair, pal, eye);
  if (hat !== 'helm') {
    piece(ctx, HEAD, paint.skin, pal, eye, { width: 0.8, deep: 0.1, dark: 0.5, bright: 0.6 });
    within(ctx, path(soft, HEAD), () => {
      tint(ctx, pal.red, 0.2 * keen, (c) => c.ellipse(0.24, 0.24, 0.2, 0.14, 0, 0, TAU));
      // Below the hat, under the cheekbone and along the jaw.
      tint(ctx, shade(pal, 1), 0.2 * keen, (c) => soft(c, [-0.5, 0, -0.16, 0.18, 0, 0.5, 0.3, 0.72, 0.5, 0.66, 0.4, 1, -0.2, 0.9, -0.6, 0.4]));
      if (wears.length) tint(ctx, shade(pal, 1), 0.24 * keen, (c) => soft(c, [-0.7, -0.5, 0.7, -0.5, 0.7, -0.24, 0, -0.2, -0.7, -0.14]));
    });
    if (hat === 'bare' && !HIDES.has(over)) mane(ctx, LOCKS, 'locks', paint.hair, pal, eye);
    else if (hat !== 'hood' && hat !== 'mail') mane(ctx, SHORT, 'short', paint.hair, pal, eye, 0.6);
    if (beard) mane(ctx, BEARD, 'beard', paint.hair, pal, eye, 0.6);
    fine(ctx, near * (1 - keen), pal, eye, () => {
      for (const x of [0.16, 0.46]) {
        ctx.moveTo(x, -0.14);
        ctx.lineTo(x + 0.02, 0);
      }
    }, 1.9);
    gaze(ctx, 0.17, -0.06, 0.14, 0.1, 0.7, paint.iris, keen, pal, eye);
    gaze(ctx, 0.47, -0.06, 0.07, 0.1, 0.5, paint.iris, keen, pal, eye);
    fine(ctx, close, pal, eye, () => {
      // Brows, the wing of the nose, and the mouth.
      bend(ctx, [0, -0.26, 0.14, -0.33, 0.3, -0.25]);
      bend(ctx, [0.42, -0.28, 0.48, -0.31, 0.55, -0.27]);
      bend(ctx, [0.5, 0.1, 0.46, 0.22, 0.58, 0.24]);
      if (!beard) bend(ctx, [0.28, 0.47, 0.42, 0.49, 0.55, 0.45]);
    }, 1.5);
    fine(ctx, keen, pal, eye, () => {
      if (!beard) bend(ctx, [0.36, 0.58, 0.44, 0.6, 0.5, 0.57]);
      if (beard === 'grey') for (const k of [0, 0.07]) bend(ctx, [0.06, 0.08 + k, 0.18, 0.12 + k, 0.3, 0.08 + k]);
      // An ear.
      if (wears.length && hat !== 'hood' && hat !== 'mail' && !HIDES.has(over)) bend(ctx, [-0.2, -0.06, -0.06, -0.1, -0.06, 0.1, -0.18, 0.2]);
    });
  }
  wear(ctx, wears, paint, pal, eye);
}

function stare(ctx, who, color, pal, eye) {
  const { hat = 'kettle', beard, plume, gown, over } = who;
  const [close, keen] = [eye.see(1.5, 5, 7.6), looked(eye).keen];
  const paint = paints(who, color, pal);
  if (plume) plumed(ctx, color, pal, eye);
  if (hat === 'bare' && gown && !HIDES.has(over)) mane(ctx, tube(BRAID), 'locks', paint.hair, pal, eye);
  const about = FRONT.around[hat];
  if (about) wear(ctx, [about], paint, pal, eye);
  if (hat !== 'helm') {
    piece(ctx, FRONT.head, paint.skin, pal, eye, { width: 0.8, deep: 0.12, dark: 0.6, bright: 0.6 });
    within(ctx, path(soft, FRONT.head), () => {
      for (const s of [-1, 1]) tint(ctx, pal.red, 0.2 * keen, (c) => c.ellipse(s * 0.34, 0.22, 0.16, 0.12, 0, 0, TAU));
      if (hat !== 'bare' || over) tint(ctx, shade(pal, 1), 0.22 * keen, (c) => soft(c, [-0.7, -0.9, 0.7, -0.9, 0.7, -0.3, 0, -0.3, -0.7, -0.3]));
    });
    if (hat === 'bare' && !HIDES.has(over)) mane(ctx, FRONT.locks, 'frontLocks', paint.hair, pal, eye);
    else if (!about) mane(ctx, FRONT.short, 'frontShort', paint.hair, pal, eye, 0.6);
    if (beard) mane(ctx, FRONT.beard, 'frontBeard', paint.hair, pal, eye, 0.6);
    fine(ctx, keen, pal, eye, () => {
      // The lower lip, and what the years have left under the eyes.
      if (!beard) bend(ctx, [-0.07, 0.6, 0, 0.62, 0.08, 0.6]);
      if (beard === 'grey') for (const s of [-1, 1]) for (const k of [0, 0.06]) bend(ctx, [s * 0.14, 0.1 + k, s * 0.26, 0.14 + k, s * 0.38, 0.1 + k]);
    });
    fine(ctx, close, pal, eye, () => {
      for (const s of [-1, 1]) bend(ctx, [s * 0.1, -0.29, s * 0.26, -0.38, s * 0.45, -0.28]);
      bend(ctx, [0.06, -0.1, 0.07, 0.16, 0.12, 0.24, 0, 0.3, -0.08, 0.25]);
      if (!beard) bend(ctx, [-0.15, 0.49, 0, 0.47, 0.16, 0.49]);
    }, 1.5);
  }
  if (about) wear(ctx, [FRONT.within[hat]], paint, pal, eye);
  wear(ctx, [...(FRONT.hats[hat] ?? []), ...(over === 'scarf' ? FRONT.scarf : OVER[over] ?? [])], paint, pal, eye);
  // The eyes are wide open, and can be seen from farther off than the rest.
  if (keen < 1) tint(ctx, hat === 'helm' ? pal.card : pal.ink, 1 - keen, (c) => {
    for (const s of [-1, 1]) c.ellipse(s * 0.26, -0.08, 0.12, 0.15, 0, 0, TAU);
  });
  for (const s of [-1, 1]) gaze(ctx, s * 0.26, -0.07, 0.19, 0.16, 0, hat === 'helm' ? paint.steel : paint.iris, keen, pal, eye);
}

// A head that looks to the right, with whatever is on it.
// Somebody who has been looked at for too long glances back over the shoulder, or right at us.
export function face(ctx, who, color, pal, eye) {
  if (who.look === 'us') return stare(ctx, who, color, pal, eye);
  if (who.look !== 'back') return profile(ctx, who, color, pal, eye);
  ctx.save();
  ctx.scale(-1, 1);
  profile(ctx, who, color, pal, eye);
  ctx.restore();
}

// Draws something where the head of somebody is who stands like this.
function atHead(ctx, { hip: [x, y] = [0, -2.95], tilt = 0, nod = 0 }, eye, draw, large = 1) {
  const { keen } = looked(eye);
  const [u, v] = [0.03, mix(-2.76, -2.9, keen)];
  const size = mix(1, 0.78, keen) * large;
  ctx.save();
  ctx.translate(x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt));
  ctx.rotate(tilt * 0.5 + nod);
  ctx.scale(size, size);
  draw(ctx);
  ctx.restore();
}

// ---- The rest of them

// A hand that holds something, and points where the arm does.
const FIST = [-0.2, -0.13, -0.02, -0.2, 0.18, -0.18, 0.28, -0.02, 0.23, 0.15, 0.03, 0.2, -0.18, 0.13];
const THUMB = [-0.12, -0.1, 0.02, -0.21, 0.17, -0.17, 0.19, -0.06, 0.04, -0.06];
function fist(ctx, [x, y], [a, b], skin, pal, eye) {
  const { keen } = looked(eye);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(y - b, x - a));
  piece(ctx, FIST, skin, pal, eye, { width: 0.8, deep: 0.07, dark: 0.6 });
  fine(ctx, keen, pal, eye, () => {
    for (let i = 0; i < 3; i++) bend(ctx, [0.26 - i * 0.03, -0.02 + i * 0.065, 0.16, 0.01 + i * 0.065, 0.07, 0.02 + i * 0.06]);
  }, 1.3);
  piece(ctx, THUMB, skin, pal, eye, { width: 0.6, deep: 0.05, dark: 0.5 });
  ctx.restore();
}

// A long skirt with an apron. It is as wide as the feet are apart, and falls to them in folds.
function gown(ctx, { hip: [hx, hy], feet: [[a], [b]] }, color, pal, eye, apron) {
  const { close, keen } = looked(eye);
  const [low, high] = [Math.min(a, b, hx - 0.66) - 0.42, Math.max(a, b, hx + 0.7) + 0.56];
  const at = (t, v = 0) => [mix(low, high, t), v];
  const folds = [0.13, 0.27, 0.42, 0.66, 0.86];
  const hem = [...folds, 1].flatMap((t, i) => [...at(mix(i ? folds[i - 1] : 0, t, 0.5), -0.04 + 0.05 * (i % 2)), ...at(t, -0.16)]);
  const waist = (t) => [hx + (t - 0.5) * 1.3, hy - 0.34];
  piece(ctx, [...waist(0), ...waist(0), hx - 0.86, hy + 0.5, ...at(0.02, -1.2), ...at(0, -0.14), ...at(0, -0.14), ...hem, ...at(1, -0.14), ...at(0.98, -1.2), hx + 0.9, hy + 0.5, ...waist(1), ...waist(1)], color, pal, eye, { deep: 0.3, width: 1.1, more: () => {
    creases(ctx, folds.map((t, i) => [...at(t, -0.1), waist(t)[0], hy + 0.1 + 0.3 * (i % 2), 0.12, (0.5 - t) * 0.12]), close, pal);
    fine(ctx, keen, pal, eye, () => [-0.42, -0.5].forEach((v) => bend(ctx, [low, v, mix(low, high, 0.5), v + 0.12, high, v])), 1.2);
  } });
  // The apron is tied at the back and has a pocket.
  if (!apron) return;
  const [from, to] = [0.4, 0.82];
  piece(ctx, [...waist(0.44), ...waist(0.44), hx - 0.06, hy + 0.9, ...at(from, -0.86), ...at(from, -0.86), ...at(mix(from, to, 0.3), -0.72), ...at(mix(from, to, 0.7), -0.8), ...at(to, -0.84), ...at(to, -0.84), hx + 0.74, hy + 0.9, ...waist(0.98), ...waist(0.98)], tone('linen', pal), pal, eye, { width: 0.8, deep: 0.16, more: () => {
    creases(ctx, [[...at(mix(from, to, 0.3), -0.8), ...waist(0.62), 0.06, 0.03], [...at(mix(from, to, 0.68), -0.8), ...waist(0.82), 0.06, -0.03]], keen, pal);
    fine(ctx, keen, pal, eye, () => {
      bend(ctx, [...at(from, -0.96), ...at(mix(from, to, 0.5), -0.84), ...at(to, -0.94)]);
      bend(ctx, [hx + 0.16, hy + 0.5, hx + 0.16, hy + 0.84, hx + 0.34, hy + 0.9, hx + 0.52, hy + 0.84, hx + 0.52, hy + 0.5]);
      bend(ctx, [hx + 0.16, hy + 0.5, hx + 0.52, hy + 0.5]);
    }, 1.2);
  } });
}

const upright = { hip: [0, -2.95], tilt: 0, nod: 0, feet: [[-0.62, 0.04], [0.6, -0.08]], hands: [[-0.86, -3.1], [1.9, -4.3]] };

// Somebody who looks to the right. The pose says where the hips, feet and hands
// are, and knees and elbows follow. The first hand and foot are the nearer ones.
export function man(ctx, who, pose, color, pal, eye) {
  const whole = { ...upright, ...pose };
  const { hip: [hx, hy], tilt, feet, hands } = whole;
  const { near, close, keen } = looked(eye);
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  // From the hips up, everything leans as the body does.
  const up = (x, y) => [hx + x * c - y * s, hy + x * s + y * c];
  const tops = [up(-0.58, -1.7), up(0.52, -1.74)];
  const coat = who.coat ? tone(who.coat, pal) : color;
  const [hose, leather, linen] = [who.hose === 'card' ? 'linen' : who.hose ?? 'hose', 'leather', 'linen'].map((name) => tone(name, pal));
  const { skin } = paints(who, color, pal);
  const [fights, bare] = [!who.sleeves, who.sleeves === 'card'];

  const leg = (i) => {
    const [x, y] = feet[i];
    const from = [hx + (i ? 0.26 : -0.26), hy - 0.1];
    const ankle = [x - 0.02, y - 0.34];
    const knee = joint(from, ankle, 1.39, 1);
    const at = (t) => along(knee, ankle, t);
    piece(ctx, tube([[from, 0.36], [along(from, knee, 0.6), 0.32], [knee, 0.23, 0.26], [at(0.34), 0.27, 0.19], [at(0.72), 0.17, 0.14], [ankle, 0.13]]), i ? between(hose, pal.ink, 0.16) : hose, pal, eye, { deep: 0.13, more: () => {
      // Bands are wound around the shins of some. Hose has wrinkles at the knee.
      const band = (t) => [...across(knee, ankle, t, 0.3).slice(4), ...across(knee, ankle, t + 0.14, 0.3).slice(0, 2), 0.045, -0.1];
      if (who.hose === 'card') return creases(ctx, [-0.06, 0.1, 0.26, 0.42, 0.58].map(band), keen, pal);
      creases(ctx, [[...along(knee, from, 0.07), knee[0] - 0.3, knee[1] - 0.1, 0.045, 0.1], [knee[0] + 0.1, knee[1] + 0.14, knee[0] - 0.26, knee[1] + 0.1, 0.045, -0.1]], keen, pal);
    } });
    // Boots come up over the ankle, and are turned down at the top.
    const top = along(ankle, knee, 0.4);
    const long = Math.hypot(knee[0] - ankle[0], knee[1] - ankle[1]) || 1;
    const [u, v] = [0, 1].map((n) => (knee[n] - ankle[n]) / long);
    const [back, front] = [[top[0] + v * 0.2, top[1] - u * 0.2], [top[0] - v * 0.2, top[1] + u * 0.2]];
    piece(ctx, [...back, ...back, x - 0.16, y - 0.42, x - 0.25, y - 0.17, x - 0.24, y + 0.01, x - 0.24, y + 0.01, x + 0.2, y + 0.04, x + 0.6, y + 0.03, x + 0.72, y - 0.05, x + 0.6, y - 0.18, x + 0.32, y - 0.27, x + 0.14, y - 0.48, ...front, ...front], i ? between(leather, pal.ink, 0.3) : leather, pal, eye, { deep: 0.1, more: () => {
      creases(ctx, [[x + 0.02, y - 0.36, x + 0.27, y - 0.21, 0.04, 0.16], [x - 0.02, y - 0.48, x + 0.17, y - 0.4, 0.035, 0.1]], keen, pal);
      fine(ctx, keen, pal, eye, () => bend(ctx, [x - 0.24, y - 0.05, x + 0.2, y - 0.02, x + 0.7, y - 0.06]), 1.2);
    } });
    if (near) piece(ctx, tube([[along(top, knee, 0.03), 0.22, 0.22], [along(top, ankle, 0.26), 0.23, 0.23]]), between(i ? between(leather, pal.ink, 0.2) : leather, pal.card, 0.24), pal, eye, { width: 0.7, deep: 0.1, dark: 0.7 });
    return knee;
  };

  const arm = (i) => {
    const [shoulder, hand] = [tops[i], hands[i]];
    const elbow = joint(shoulder, hand, 0.92, who.elbow?.[i] ?? -1);
    const wrist = along(elbow, hand, 0.84);
    const dim = (paint) => (i ? between(paint, pal.ink, 0.1) : paint);
    const [above, below] = [(t) => along(shoulder, elbow, t), (t) => along(elbow, wrist, t)];
    const fold = (a, b, t, to, wide, w) => [...across(a, b, t, wide).slice(0, 2), ...across(a, b, to, wide * 0.3).slice(4), w, 0.1];
    fist(ctx, hand, elbow, dim(skin), pal, eye);
    // Who works has the sleeves rolled up. Others wear long ones, or mail.
    if (bare) {
      piece(ctx, tube([[above(0.8), 0.19], [elbow, 0.18, 0.19], [below(0.34), 0.19], [below(0.74), 0.13], [along(elbow, hand, 0.92), 0.105]]), dim(skin), pal, eye, { width: 0.85, deep: 0.09, dark: 0.7 });
      piece(ctx, tube([[above(0.84), 0.24], [elbow, 0.25], [below(0.2), 0.25]]), dim(linen), pal, eye, { width: 0.7, deep: 0.1, more: () => creases(ctx, [[...across(elbow, wrist, 0.02, 0.26).slice(0, 2), ...across(elbow, wrist, 0.12, 0.26).slice(4), 0.05, 0.14], fold(elbow, wrist, 0.14, 0.22, 0.26, 0.04)], keen, pal) });
    } else {
      piece(ctx, tube([[above(0.5), 0.26], [elbow, 0.23, 0.25], [below(0.34), 0.22], [below(0.76), 0.17], [wrist, 0.15]]), dim(fights ? tone('steel', pal) : tone(who.sleeves, pal)), pal, eye, { deep: 0.12, more: () => {
        if (fights) return fine(ctx, close, pal, eye, () => rings(ctx, Math.min(elbow[0], hand[0], shoulder[0]) - 0.4, Math.min(shoulder[1], elbow[1], hand[1]) - 0.4, 3, 3, eye));
        creases(ctx, [fold(elbow, wrist, 0, 0.14, 0.24, 0.06), fold(elbow, wrist, 0.22, 0.36, 0.2, 0.055), fold(elbow, wrist, 0.46, 0.58, 0.16, 0.045)], keen, pal);
        fine(ctx, keen, pal, eye, () => [0.84, 0.9].forEach((t) => bend(ctx, across(elbow, wrist, t, 0.2))), 1.2);
      } });
    }
    const end = fights ? 0.66 : bare ? 0.94 : 0.8;
    const [px, py] = [elbow[0] - shoulder[0], elbow[1] - shoulder[1]];
    piece(ctx, tube([[[shoulder[0] - px * 0.16, shoulder[1] - py * 0.16], 0.18], [above(0.1), 0.29], [above(0.5), 0.27], [above(end), fights ? 0.32 : 0.29]]), dim(coat), pal, eye, { deep: 0.13, more: () => {
      creases(ctx, [fold(shoulder, elbow, 0.26, 0.5, 0.28, 0.06), fold(shoulder, elbow, 0.56, 0.74, 0.28, 0.06), [...across(shoulder, elbow, 0.5, 0.28).slice(4), ...above(0.62), 0.05, -0.1]], keen, pal);
      fine(ctx, keen, pal, eye, () => bend(ctx, across(shoulder, elbow, end - 0.1, 0.34)), 1.2);
    } });
  };

  const far = leg(1);
  who.hold?.(ctx, hands[1], pal, eye);
  arm(1);
  const knee = leg(0);

  // The coat: its skirt goes where the knees go, and lies over them when he sits.
  const sits = hy > -2.3;
  const [low, high] = [Math.min(hx - 0.84, knee[0] - 0.36, far[0] - 0.36), Math.max(hx + 0.86, far[0] + 0.36, knee[0] + 0.36)];
  const foot = hy + (sits ? 0.46 : 1.04);
  const at = (t) => mix(low, high, t);
  // It falls in folds, and is longer where each of them comes forward.
  const folds = [0.15, 0.37, 0.55, 0.8];
  const wave = [...folds, 1].flatMap((t, i) => {
    const from = i ? folds[i - 1] : 0;
    const more = [0.05, 0.1, 0.06, 0.11, 0.05][i];
    return [at(mix(from, t, 0.3)), foot + more, at(mix(from, t, 0.8)), foot + more, at(t), foot - (i < 4 ? 0.03 : 0)];
  });
  const thigh = (t, v) => [mix(hx, knee[0], t), mix(hy, knee[1], t) + v];
  const hem = who.gown ? [...up(-0.4, -0.1), ...up(0.4, -0.1)] : sits
    ? [hx - 0.72, foot - 0.3, hx - 0.66, foot, ...thigh(0.3, 0.5), ...thigh(0.84, 0.42), ...thigh(0.98, 0.34), ...thigh(0.98, 0.34), ...thigh(1.06, 0), ...thigh(0.94, -0.34), ...thigh(0.94, -0.34), ...thigh(0.5, -0.4)]
    : [low, foot, low, foot, ...wave, high, foot];
  const body = [
    ...up(-0.24, -2.1), ...up(-0.72, -1.94), ...up(-0.78, -1.3), ...up(-0.66, -0.66), ...up(-0.6, -0.42), ...up(-0.62, -0.3), ...hem,
    ...up(0.66, -0.3), ...up(0.62, -0.44), ...up(0.74, -0.7), ...up(0.8, -1.36), ...up(0.66, -1.96), ...up(0.3, -2.12),
  ];
  // Below the coat of those who fight one sees their mail.
  if (fights && near && !sits) piece(ctx, [low + 0.06, foot - 0.3, low, foot, low, foot + 0.24, low, foot + 0.24, at(0.5), foot + 0.36, high, foot + 0.24, high, foot + 0.24, high, foot, high - 0.06, foot - 0.3], tone('steel', pal), pal, eye, { width: 0.8, deep: 0.1, more: () => fine(ctx, close, pal, eye, () => rings(ctx, low - 0.1, foot, high - low + 0.2, 0.5, eye)) });
  const [bx, by] = up(0, -0.4);
  piece(ctx, body, coat, pal, eye, { deep: 0.24, width: 1.1, more: () => {
    if (who.gown) creases(ctx, [[...up(0.06, -1.6), ...up(0.06, -0.5), 0.05, 0.02]], keen, pal);
    else if (sits) creases(ctx, [[...thigh(0.1, -0.2), ...thigh(0.5, 0.3), 0.08, 0.12], [...thigh(0.16, -0.34), ...thigh(0.76, 0.1), 0.07, 0.1], [...thigh(0.9, -0.26), ...thigh(0.9, 0.3), 0.05, 0.06]], close, pal);
    else creases(ctx, folds.map((t, i) => [at(t), foot + 0.04, bx + (t - 0.46) * 1.1, by + 0.2 + 0.2 * (i % 2), 0.1, (0.5 - t) * 0.16]), close, pal);
    // It is drawn in by the belt, and pulled from the shoulder.
    creases(ctx, [
      ...[-0.44, -0.24, 0.06, 0.3, 0.5].map((u, i) => [...up(u, -0.44), ...up(u * 1.1, -0.8 - 0.14 * (i % 2)), 0.05, u * 0.1]),
      [...up(-0.66, -1.3), ...up(-0.1, -1.04), 0.06, 0.12], [...up(-0.62, -1.14), ...up(-0.24, -0.84), 0.05, 0.1], [...up(0.72, -1.5), ...up(0.34, -1.1), 0.06, -0.12],
    ], keen, pal);
    fine(ctx, keen, pal, eye, () => {
      if (!sits && !who.gown) bend(ctx, [low, foot - 0.12, ...wave.map((v, i) => (i % 2 ? v - 0.12 : v)), high, foot - 0.12]);
    }, 1.2);
  } });
  // The neck, and the shirt in the opening of the coat.
  if (near && who.hat !== 'hood' && who.hat !== 'mail') {
    piece(ctx, [...up(-0.24, -2.06), ...up(-0.24, -2.06), ...up(0.02, -1.66), ...up(0.34, -2.08), ...up(0.34, -2.08), ...up(0.2, -2.16), ...up(-0.1, -2.16)], linen, pal, eye, { width: 0.7, deep: 0.08, dark: 0.7 });
    piece(ctx, [...up(-0.2, -2.5), ...up(-0.2, -2.5), ...up(-0.17, -2.1), ...up(0.05, -1.86), ...up(0.27, -2.12), ...up(0.28, -2.5), ...up(0.28, -2.5)], between(skin, pal.ink, 0.16), pal, eye, { width: 0.6, deep: 0.08 });
  }
  // The belt, its buckle and its loose end, and a pouch with what one needs.
  if (near) {
    const strap = tone('strap', pal);
    ctx.globalAlpha = near;
    if (keen) {
      const [px, py] = up(-0.42, -0.34);
      piece(ctx, [px - 0.2, py, px - 0.2, py, px + 0.16, py, px + 0.16, py, px + 0.22, py + 0.3, px + 0.1, py + 0.46, px - 0.16, py + 0.46, px - 0.27, py + 0.28], leather, pal, eye, { width: 0.8, deep: 0.1, more: () => fine(ctx, keen, pal, eye, () => bend(ctx, [px - 0.25, py + 0.14, px, py + 0.34, px + 0.21, py + 0.14]), 1.4) });
    }
    piece(ctx, tube([[up(-0.63, -0.44), 0.085], [up(-0.3, -0.37), 0.085], [up(0.1, -0.35), 0.085], [up(0.65, -0.46), 0.085]]), strap, pal, eye, { width: 0.6, deep: 0.05, dark: 0.5 });
    piece(ctx, [bx + 0.16, by + 0.02, bx + 0.16, by + 0.02, bx + 0.32, by + 0.02, bx + 0.32, by + 0.02, bx + 0.36, by + 0.66, bx + 0.26, by + 0.78, bx + 0.2, by + 0.66], strap, pal, eye, { width: 0.5, deep: 0.04, dark: 0.5 });
    ctx.globalAlpha = near;
    ctx.lineWidth = Math.max(0.07, 1.1 * eye.px);
    ctx.strokeStyle = tone('straw', pal);
    ctx.strokeRect(bx + 0.02, by - 0.06, 0.2, 0.2);
    ctx.globalAlpha = 1;
  }
  if (who.gown) gown(ctx, whole, coat, pal, eye, who.gown !== 'plain');
  who.front?.(ctx);
  if (who.near !== false) {
    arm(0);
    who.carry?.(ctx, hands[0], pal, eye);
  }
  atHead(ctx, whole, eye, () => face(ctx, who, color, pal, eye), who.young ? 1.3 : 1);
}
