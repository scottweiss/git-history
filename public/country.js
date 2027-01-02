// Open country: farmland for texts, moors for settings, and pyramids for what is
// generated. The deserts around these are in desert.js.

import { AFIELD, YARD } from './beasts.js';
import { parts, round as disc, tone } from './figures.js';
import { WITH, among, clad, dyed, loaded, scarecrow, stand, sunlit, warmth } from './folk.js';
import { dice } from './noise.js';
import { TAU, clamp, mix } from './numbers.js';
import { back, black, down, flick, lash, rough, smooth, speck, spread, swell, tinted, trace } from './pen.js';
import { PLOW } from './works.js';

export const arc = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

// Fills what `draw` puts in the path.
export function ink(ctx, color, alpha, draw) {
  if (alpha < 0.02) return;
  ctx.beginPath();
  draw(ctx);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Follows it with the finest pen there is. Lines this thin are drawn many times
// as fast as wider ones, so all texture is made of them.
export function scratch(ctx, color, alpha, eye, draw) {
  if (alpha < 0.02) return;
  ctx.beginPath();
  draw(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = eye.px * 0.49;
  ctx.globalAlpha = alpha;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Fills one shape, and goes around it with that pen.
function solid(ctx, color, line, alpha, eye, draw) {
  ink(ctx, color, alpha, draw);
  if (alpha < 0.02) return;
  ctx.closePath();
  ctx.strokeStyle = line;
  ctx.lineWidth = eye.px * 0.49;
  ctx.globalAlpha = alpha;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export const dash = (ctx, ax, ay, bx, by) => {
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
};

// A bow from `a` past `b` to `c`, as far as it has grown.
function bow(ctx, [ax, ay], [bx, by], [cx, cy], much = 1) {
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mix(ax, bx, much), mix(ay, by, much), arc(ax, bx, cx, much), arc(ay, by, cy, much));
}

// Small things and people, a unit tall or so. Each is a list of parts: how it
// is drawn, its color, how many pixels a unit needs before the part is seen,
// and the points it runs through, with y going up.
const round = (x, y, w, h = w) => Array.from({ length: 16 }, (_, i) => (i % 2 ? y + Math.sin(((i - 1) * Math.PI) / 8) * h * 1.08 : x + Math.cos((i * Math.PI) / 8) * w * 1.08));
const THINGS = {
  // Somebody on a journey, with a staff.
  traveler: [
    ['line', 'limb', 5, [[-0.05, 0.36, -0.08, 0], [0.06, 0.36, 0.1, 0]]],
    ['soft', 'soft', 4, [-0.06, 0.82, 0.08, 0.82, 0.14, 0.66, 0.13, 0.4, 0.17, 0.16, 0, 0.18, -0.18, 0.14, -0.13, 0.42, -0.13, 0.68]],
    ['line', 'hair', 7, [[0.06, 0.7, 0.17, 0.58, 0.25, 0.64], [0.26, 0.96, 0.25, 0], [-0.04, 0.6, -0.08, 0.2], [0.03, 0.5, 0.05, 0.2]]],
    ['soft', 'card', 5, round(0.02, 0.9, 0.08)],
    ['soft', 'red', 5, [-0.19, 0.92, -0.08, 0.96, -0.05, 1.08, 0.07, 1.08, 0.1, 0.96, 0.2, 0.94, 0.01, 0.91]],
  ],
  // Somebody in a long robe who shades the eyes and looks up.
  gazer: [
    ['soft', 'card', 4, [-0.07, 0.8, 0.07, 0.8, 0.13, 0.62, 0.12, 0.3, 0.17, 0, 0, -0.02, -0.18, 0, -0.13, 0.32, -0.13, 0.64]],
    ['line', 'hair', 9, [[0.06, 0.72, 0.19, 0.78, 0.09, 0.93], [-0.05, 0.56, -0.08, 0.04], [0.04, 0.52, 0.06, 0.05], [-0.12, 0.44, 0.1, 0.47]]],
    ['soft', 'card', 5, round(0, 0.88, 0.08)],
    ['soft', 'soft', 5, [0.07, 0.94, 0, 1, -0.1, 0.95, -0.12, 0.78, -0.05, 0.76, -0.03, 0.88]],
  ],
  camel: [
    ['line', 'limb', 4, [[0.36, 0.7, 0.4, 0.36, 0.37, 0], [-0.42, 0.7, -0.34, 0.38, -0.4, 0]]],
    ['line', 'hair', 7, [[-0.54, 0.9, -0.62, 0.7, -0.6, 0.56]]],
    ['soft', 'card', 3.4, [0.4, 0.62, 0.52, 0.72, 0.62, 0.68, 0.78, 0.84, 0.8, 1.08, 0.92, 1.12, 1.04, 1.12, 1.04, 1.22, 0.9, 1.3, 0.8, 1.32, 0.72, 1.2, 0.68, 1, 0.58, 0.9, 0.46, 1, 0.28, 1.1, 0.12, 1.32, -0.02, 1.34, -0.16, 1.16, -0.3, 1.04, -0.46, 1, -0.56, 0.84, -0.5, 0.64, -0.3, 0.6, 0, 0.56, 0.28, 0.56]],
    ['line', 'limb', 4, [[0.26, 0.62, 0.25, 0.34, 0.28, 0], [-0.34, 0.64, -0.27, 0.36, -0.28, 0]]],
    ['flat', 'red', 4, [-0.2, 1.12, 0, 1.38, 0.14, 1.34, 0.26, 1.1, 0.24, 0.74, -0.16, 0.72]],
    ['line', 'hair', 11, [[-0.17, 0.84, 0.25, 0.86], [-0.16, 0.72, -0.17, 0.62], [-0.02, 0.73, -0.03, 0.62], [0.12, 0.73, 0.12, 0.62], [0.23, 0.74, 0.24, 0.63], [0.82, 1.2, 0.86, 1.2], [0.9, 1.14, 0.62, 0.86, 0.2, 1.06]]],
  ],
  // Someone who cuts corn with a scythe, in long swings.
  reaper: [
    ['line', 'limb', 4, [[-0.08, 0.42, -0.26, 0.22, -0.3, 0], [0.04, 0.42, 0.14, 0.2, 0.08, 0]]],
    ['soft', 'card', 5, [0.66, 0.08, 0.4, -0.02, 0.06, -0.06, -0.22, 0.04, 0.06, 0.01, 0.36, 0.05, 0.6, 0.14]],
    ['line', 'hair', 5, [[0.02, 0.86, 0.3, 0.56, 0.5, 0.34, 0.64, 0.08], [0.05, 0.87, 0.33, 0.57, 0.53, 0.35, 0.67, 0.09]]],
    ['soft', 'soft', 4, [-0.2, 0.36, -0.17, 0.66, -0.08, 0.84, 0.1, 0.86, 0.17, 0.72, 0.13, 0.52, 0.17, 0.36, 0, 0.34]],
    ['line', 'hair', 7, [[0.08, 0.78, 0.26, 0.7, 0.3, 0.58], [-0.02, 0.74, 0.12, 0.54, 0.46, 0.42], [-0.18, 0.5, 0.14, 0.5], [-0.06, 0.48, -0.1, 0.37]]],
    ['soft', 'card', 5, round(0.13, 0.93, 0.08)],
    ['soft', 'card', 5, [-0.09, 0.95, 0.03, 0.99, 0.08, 1.1, 0.2, 1.09, 0.23, 0.98, 0.36, 0.93, 0.13, 0.94]],
  ],
  // Someone with a hoe.
  digger: [
    ['line', 'limb', 4, [[-0.06, 0.4, -0.16, 0], [0.06, 0.4, 0.1, 0]]],
    ['soft', 'red', 4, [-0.18, 0.34, -0.17, 0.62, -0.1, 0.82, 0.08, 0.84, 0.15, 0.68, 0.13, 0.5, 0.18, 0.34, 0, 0.32]],
    ['line', 'hair', 5, [[0.08, 0.98, 0.52, 0.04], [0.11, 0.99, 0.55, 0.05]]],
    ['flat', 'soft', 6, [0.5, 0.08, 0.36, -0.03, 0.4, -0.07, 0.56, 0.03]],
    ['line', 'hair', 7, [[0.06, 0.76, 0.24, 0.74, 0.2, 0.8], [-0.02, 0.72, 0.1, 0.52, 0.32, 0.52], [-0.17, 0.48, 0.13, 0.48]]],
    ['soft', 'card', 5, round(0.06, 0.92, 0.08)],
    ['soft', 'card', 5, [-0.16, 0.94, -0.04, 0.98, 0, 1.09, 0.13, 1.08, 0.16, 0.97, 0.28, 0.92, 0.06, 0.93]],
  ],
  // A woman with a basket on her arm.
  picker: [
    ['soft', 'soft', 4, [-0.09, 0.56, 0.1, 0.56, 0.18, 0.26, 0.23, 0, 0, -0.02, -0.24, 0, -0.17, 0.28]],
    ['soft', 'card', 5, [-0.12, 0.5, -0.12, 0.74, -0.04, 0.83, 0.08, 0.82, 0.13, 0.7, 0.12, 0.5, 0, 0.48]],
    ['soft', 'card', 6, [0.04, 0.5, 0.06, 0.02, 0.19, 0.04, 0.13, 0.5]],
    ['soft', 'card', 5, round(0.03, 0.9, 0.08)],
    ['soft', 'red', 5, [0.1, 0.97, 0.02, 1.02, -0.08, 0.96, -0.12, 0.78, -0.02, 0.8, 0.01, 0.92]],
    ['soft', 'card', 6, [0.18, 0.5, 0.2, 0.34, 0.4, 0.34, 0.42, 0.5, 0.3, 0.52]],
    ['line', 'hair', 7, [[0.08, 0.72, 0.24, 0.62, 0.22, 0.52], [0.2, 0.5, 0.24, 0.66, 0.36, 0.66, 0.4, 0.5], [0.2, 0.42, 0.41, 0.42]]],
  ],
  // A coat on a stick that fools nobody.
  scarecrow: [
    ['line', 'limb', 4, [[0, -0.02, 0.01, 0.96], [-0.44, 0.72, 0.44, 0.77]]],
    ['flat', 'soft', 4, [-0.36, 0.8, -0.08, 0.84, 0.1, 0.84, 0.38, 0.84, 0.37, 0.67, 0.15, 0.66, 0.18, 0.28, 0.1, 0.34, 0.05, 0.24, -0.03, 0.34, -0.11, 0.25, -0.17, 0.31, -0.13, 0.64, -0.34, 0.62]],
    ['line', 'hair', 8, [[-0.36, 0.74, -0.5, 0.8], [-0.36, 0.7, -0.52, 0.7], [-0.36, 0.66, -0.48, 0.6], [0.37, 0.8, 0.52, 0.84], [0.37, 0.76, 0.54, 0.75], [0.37, 0.7, 0.5, 0.64], [0.01, 0.8, 0.02, 0.36], [-0.09, 0.58, -0.02, 0.58, -0.02, 0.48, -0.1, 0.49, -0.09, 0.58], [0.06, 0.4, 0.12, 0.46], [-0.13, 0.5, 0.16, 0.5]]],
    ['soft', 'card', 5, round(0.01, 0.94, 0.1, 0.11)],
    ['line', 'hair', 10, [[-0.04, 0.98, 0, 0.94], [0, 0.98, -0.04, 0.94], [0.04, 0.98, 0.08, 0.94], [0.08, 0.98, 0.04, 0.94], [-0.03, 0.88, 0.06, 0.89]]],
    ['soft', 'red', 5, [-0.2, 1.01, -0.08, 1.03, -0.03, 1.22, 0.05, 1.24, 0.09, 1.06, 0.24, 1.04, 0.02, 1]],
  ],
  // A plow without anybody.
  plow: [
    ['line', 'limb', 4, [[-0.9, 0.62, -0.5, 0.34, -0.12, 0.12], [-0.84, 0.7, -0.44, 0.44, 0.02, 0.26], [-0.12, 0.24, 0.4, 0.3, 0.86, 0.27]]],
    ['flat', 'card', 4, [-0.28, 0.14, 0.26, 0.02, 0.1, 0.24, -0.16, 0.26]],
    ['line', 'hair', 7, [[-0.2, 0.18, 0.18, 0.07], [0.18, 0.3, 0.2, 0.02], [0.23, 0.3, 0.26, 0.04], [-0.64, 0.43, -0.6, 0.55]]],
    ['soft', 'card', 4, round(0.68, 0.14, 0.15)],
    ['line', 'hair', 7, [[0.68, 0, 0.68, 0.28], [0.54, 0.14, 0.82, 0.14], [0.68, 0.14, 0.66, 0.28]]],
  ],
  // A horse in a collar, that leans into its work.
  horse: [
    ['line', 'limb', 4, [[0.5, 0.62, 0.66, 0.36, 0.56, 0], [-0.44, 0.66, -0.3, 0.36, -0.4, 0]]],
    ['line', 'hair', 6, [[-0.72, 0.96, -0.86, 0.72, -0.82, 0.4], [-0.7, 0.92, -0.8, 0.7, -0.76, 0.42], [-0.73, 0.98, -0.9, 0.76, -0.88, 0.48]]],
    ['soft', 'card', 3.4, [0.5, 0.56, 0.68, 0.66, 0.74, 0.88, 0.88, 1.02, 1.02, 0.86, 1.14, 0.88, 1.12, 1.02, 0.98, 1.24, 0.9, 1.38, 0.84, 1.28, 0.62, 1.2, 0.46, 1.06, 0.24, 1, -0.1, 0.99, -0.42, 1.06, -0.66, 1, -0.76, 0.82, -0.64, 0.6, -0.4, 0.58, 0, 0.5, 0.3, 0.5]],
    ['line', 'limb', 4, [[0.36, 0.58, 0.3, 0.32, 0.36, 0], [-0.56, 0.62, -0.6, 0.36, -0.66, 0]]],
    ['soft', 'red', 5, [0.42, 1.08, 0.56, 1.12, 0.66, 0.84, 0.58, 0.62, 0.48, 0.66, 0.5, 0.86]],
    ['line', 'hair', 9, [[0.92, 1.16, 0.96, 1.15], [1.04, 1.02, 1.1, 0.9], [0.88, 1.3, 0.72, 1.14, 0.58, 1.12], [0.82, 1.24, 0.68, 1.08], [0.78, 1.2, 0.62, 1.04], [0.5, 0.78, -0.2, 0.74, -0.76, 0.66], [-0.2, 1, -0.22, 0.56], [-0.5, 0.96, -0.42, 0.72]]],
  ],
  // A small beast with long ears, under two sacks.
  donkey: [
    ['line', 'limb', 4, [[0.34, 0.5, 0.36, 0.26, 0.32, 0], [-0.36, 0.5, -0.28, 0.26, -0.34, 0]]],
    ['line', 'hair', 6, [[-0.56, 0.74, -0.64, 0.5, -0.62, 0.36], [-0.64, 0.4, -0.6, 0.3]]],
    ['soft', 'soft', 3.6, [0.38, 0.44, 0.5, 0.54, 0.6, 0.72, 0.74, 0.76, 0.88, 0.7, 0.92, 0.8, 0.8, 0.94, 0.74, 1, 0.7, 1.22, 0.64, 1.2, 0.64, 1.02, 0.56, 1.2, 0.5, 1.16, 0.55, 0.98, 0.4, 0.82, 0.1, 0.78, -0.3, 0.8, -0.54, 0.76, -0.58, 0.58, -0.44, 0.44, 0, 0.4]],
    ['line', 'limb', 4, [[0.24, 0.48, 0.2, 0.26, 0.22, 0], [-0.44, 0.48, -0.46, 0.26, -0.5, 0]]],
    ['soft', 'card', 5, [-0.28, 0.42, -0.34, 0.62, -0.24, 0.94, 0.02, 0.96, 0.1, 0.64, 0.04, 0.42, -0.12, 0.38]],
    ['line', 'hair', 9, [[-0.24, 0.86, -0.1, 0.82, 0.04, 0.86], [-0.02, 0.76, 0.02, 0.5], [-0.06, 0.72, -0.05, 0.46], [0.74, 0.9, 0.78, 0.89], [0.16, 0.8, 0.16, 0.42]]],
  ],
  // A goose that looks for grain. Where there is one there are more.
  goose: [
    ['line', 'hair', 5, [[-0.02, 0.2, -0.02, 0], [0.08, 0.2, 0.1, 0]]],
    ['soft', 'card', 4, [-0.46, 0.44, -0.2, 0.46, 0.04, 0.5, 0.2, 0.62, 0.22, 0.82, 0.3, 0.94, 0.42, 0.88, 0.56, 0.84, 0.42, 0.8, 0.34, 0.72, 0.34, 0.46, 0.22, 0.26, 0, 0.16, -0.26, 0.24]],
    ['line', 'hair', 9, [[-0.36, 0.42, -0.12, 0.28, 0.12, 0.34], [-0.28, 0.44, -0.06, 0.36], [-0.3, 0.35, -0.16, 0.26], [0.34, 0.87, 0.36, 0.86]]],
  ],
  crow: [
    ['line', 'hair', 5, [[0, 0.16, -0.02, 0], [0.1, 0.16, 0.12, 0]]],
    ['soft', 'ink', 4, [-0.52, 0.2, -0.2, 0.34, 0.04, 0.52, 0.24, 0.62, 0.36, 0.58, 0.58, 0.5, 0.36, 0.48, 0.3, 0.3, 0.12, 0.14, -0.14, 0.16]],
  ],
  basket: [
    ['line', 'hair', 5, [[-0.36, 0.42, -0.3, 0.86, 0.3, 0.86, 0.36, 0.42]]],
    ['soft', 'red', 5, [-0.4, 0.4, -0.24, 0.6, 0, 0.64, 0.24, 0.6, 0.4, 0.4, 0, 0.32]],
    ['flat', 'card', 4, [-0.44, 0.44, 0.44, 0.44, 0.32, 0, -0.32, 0]],
    ['line', 'hair', 9, [[-0.42, 0.32, 0.42, 0.32], [-0.39, 0.2, 0.39, 0.2], [-0.35, 0.1, 0.35, 0.1], [-0.2, 0.44, -0.14, 0], [0, 0.44, 0, 0], [0.2, 0.44, 0.14, 0], [0.3, 0.44, 0.22, 0]]],
  ],
  // A cart with two wheels and nobody to pull it.
  cart: [
    ['line', 'limb', 4, [[0.7, 0.46, 1.5, 0.12]]],
    ['flat', 'card', 3.4, [-0.86, 0.84, 0.8, 0.8, 0.72, 0.44, -0.78, 0.46]],
    ['line', 'hair', 7, [[-0.84, 0.72, 0.77, 0.68], [-0.81, 0.58, 0.74, 0.56], [-0.5, 0.83, -0.46, 0.46], [-0.1, 0.82, -0.08, 0.45], [0.36, 0.81, 0.34, 0.45]]],
    ['soft', 'card', 3.4, round(-0.02, 0.36, 0.36)],
    ['line', 'hair', 5, [round(-0.02, 0.36, 0.27).concat(round(-0.02, 0.36, 0.27).slice(0, 2)), [-0.02, 0.02, -0.02, 0.7], [-0.36, 0.36, 0.32, 0.36], [-0.26, 0.12, 0.22, 0.6], [-0.26, 0.6, 0.22, 0.12]]],
    ['soft', 'ink', 6, round(-0.02, 0.36, 0.06)],
  ],
  finch: [
    ['line', 'hair', 5, [[-0.02, 0.22, 0, 0], [0.08, 0.22, 0.09, 0]]],
    ['soft', 'card', 4, [-0.56, 0.12, -0.24, 0.36, 0, 0.62, 0.14, 0.78, 0.3, 0.74, 0.46, 0.64, 0.34, 0.58, 0.3, 0.34, 0.12, 0.18, -0.12, 0.2, -0.3, 0.2]],
    ['soft', 'red', 6, [0.14, 0.44, 0.3, 0.54, 0.29, 0.34, 0.14, 0.2, 0.02, 0.22]],
    ['line', 'hair', 7, [[-0.4, 0.22, -0.14, 0.32, 0.06, 0.44], [-0.3, 0.2, -0.04, 0.3], [0.24, 0.66, 0.26, 0.67]]],
  ],
  hen: [
    ['line', 'hair', 5, [[-0.06, 0.24, -0.08, 0], [0.1, 0.24, 0.12, 0]]],
    ['soft', 'card', 4, [-0.56, 0.78, -0.42, 0.5, -0.1, 0.52, 0.14, 0.64, 0.2, 0.86, 0.32, 0.92, 0.42, 0.82, 0.52, 0.74, 0.4, 0.7, 0.38, 0.44, 0.22, 0.22, -0.1, 0.18, -0.38, 0.32, -0.52, 0.56]],
    ['soft', 'red', 6, [0.2, 0.92, 0.24, 1.04, 0.32, 0.98, 0.4, 1, 0.38, 0.86, 0.28, 0.88]],
    ['line', 'hair', 9, [[-0.3, 0.42, -0.08, 0.3, 0.1, 0.42], [-0.24, 0.46, -0.04, 0.38], [0.34, 0.8, 0.36, 0.8]]],
  ],
  // Somebody who was only going to sit down for a moment.
  sleeper: [
    ['line', 'limb', 4, [[0.36, 0.14, 0.66, 0.3, 0.92, 0.05], [0.36, 0.1, 0.7, 0.12, 1, 0.06]]],
    ['soft', 'soft', 4, [-0.2, 0.5, 0.02, 0.44, 0.24, 0.3, 0.44, 0.2, 0.42, 0.04, 0.1, 0.02, -0.16, 0.06, -0.28, 0.3]],
    ['line', 'hair', 7, [[-0.1, 0.36, 0.1, 0.18, 0.28, 0.24], [0.1, 0.36, 0.06, 0.1]]],
    ['soft', 'card', 5, round(-0.26, 0.54, 0.09)],
    ['soft', 'red', 5, [-0.44, 0.5, -0.32, 0.56, -0.26, 0.7, -0.12, 0.66, -0.12, 0.54, -0.02, 0.44, -0.24, 0.48]],
  ],
  // The miller, white with flour, under a sack.
  miller: [
    ['line', 'limb', 4, [[-0.05, 0.4, -0.14, 0.2, -0.12, 0], [0.06, 0.4, 0.12, 0.2, 0.16, 0]]],
    ['soft', 'card', 4, [-0.16, 0.32, -0.17, 0.6, -0.1, 0.8, 0.08, 0.82, 0.16, 0.64, 0.14, 0.32, 0, 0.3]],
    ['line', 'hair', 7, [[-0.15, 0.5, 0.14, 0.5], [0.06, 0.7, 0.2, 0.86, 0.08, 1], [-0.08, 0.46, -0.1, 0.34]]],
    ['soft', 'card', 5, round(0.1, 0.86, 0.08)],
    ['soft', 'soft', 4, [-0.4, 0.78, -0.42, 1, -0.24, 1.12, 0.04, 1.08, 0.12, 0.96, -0.02, 0.86, -0.18, 0.74]],
    ['line', 'hair', 10, [[-0.3, 0.98, -0.1, 0.94], [-0.28, 0.88, -0.14, 0.84]]],
  ],
  // Left where the work stopped.
  fork: [
    ['line', 'limb', 4, [[-0.16, 0, 0.12, 0.98]]],
    ['line', 'hair', 5, [[0.1, 0.94, -0.02, 1.02, -0.02, 1.4], [0.13, 0.94, 0.01, 1.03, 0, 1.38], [0.12, 0.96, 0.2, 1.42], [0.12, 0.94, 0.27, 0.98, 0.38, 1.34]]],
  ],
  sacks: [
    ['soft', 'card', 4, [0.28, 0, 0.2, 0.3, 0.32, 0.62, 0.42, 0.7, 0.6, 0.7, 0.72, 0.58, 0.8, 0.26, 0.74, 0]],
    ['soft', 'card', 4, [-0.46, 0, -0.54, 0.34, -0.42, 0.66, -0.3, 0.76, -0.12, 0.76, 0.04, 0.62, 0.12, 0.28, 0.06, 0]],
    ['soft', 'card', 4, [0.02, 0.1, -0.06, 0.32, 0.1, 0.5, 0.42, 0.52, 0.56, 0.34, 0.46, 0.06, 0.2, 0]],
    ['line', 'hair', 8, [[-0.36, 0.66, -0.08, 0.66], [-0.3, 0.76, -0.36, 0.88, -0.2, 0.8, -0.08, 0.88, -0.12, 0.76], [0.38, 0.62, 0.64, 0.62], [0.42, 0.7, 0.38, 0.8, 0.52, 0.74, 0.64, 0.8, 0.6, 0.7], [-0.02, 0.5, -0.02, 0.12], [-0.08, 0.54, -0.1, 0.1], [0.4, 0.44, 0.42, 0.12], [0.34, 0.46, 0.34, 0.08], [0.68, 0.5, 0.7, 0.12]]],
  ],
  // A worn stone that has ground its last corn.
  stone: [
    ['soft', 'card', 4, round(0, 0.52, 0.52)],
    ['line', 'hair', 6, [round(0, 0.52, 0.1).concat(round(0, 0.52, 0.1).slice(0, 2)), [0.1, 0.56, 0.44, 0.78], [0.04, 0.62, 0.2, 0.98], [-0.08, 0.6, -0.22, 0.98], [-0.1, 0.54, -0.5, 0.66], [-0.1, 0.46, -0.44, 0.24], [-0.02, 0.42, -0.14, 0.04], [0.06, 0.42, 0.22, 0.06], [0.1, 0.48, 0.5, 0.36]]],
    ['line', 'hair', 9, [[0.3, 0.12, 0.44, 0.3], [0.22, 0.1, 0.46, 0.44], [0.16, 0.08, 0.34, 0.36], [0.56, 0.4, 0.6, 0.56, 0.54, 0.76]]],
  ],
  // A stork in its nest.
  stork: [
    ['soft', 'soft', 3, [-0.62, 0.02, -0.7, 0.2, -0.3, 0.3, 0.3, 0.3, 0.7, 0.22, 0.62, 0.02, 0, -0.06]],
    ['line', 'hair', 5, [[-0.76, 0.24, 0.5, 0.04], [-0.6, 0.06, 0.74, 0.28], [-0.5, 0.32, 0.6, 0.16], [-0.7, 0.12, -0.2, 0.34], [0.2, 0.34, 0.78, 0.12]]],
    ['line', 'hair', 4, [[-0.02, 0.62, -0.04, 0.26], [0.08, 0.62, 0.08, 0.26]]],
    ['soft', 'card', 3.4, [-0.4, 0.62, -0.1, 0.84, 0.12, 0.86, 0.16, 1.08, 0.14, 1.26, 0.24, 1.34, 0.34, 1.26, 0.26, 1.16, 0.28, 0.96, 0.28, 0.72, 0.1, 0.58, -0.16, 0.58]],
    ['soft', 'ink', 6, [-0.46, 0.6, -0.14, 0.72, 0.02, 0.64, -0.14, 0.58]],
    ['flat', 'red', 4, [0.31, 1.29, 0.66, 1.18, 0.31, 1.21]],
  ],
  // It stands so still that the fish forget about it.
  heron: [
    ['line', 'hair', 3, [[-0.04, 0.5, -0.06, 0.26, -0.04, 0], [0.08, 0.5, 0.1, 0.26, 0.2, 0.3, 0.14, 0.12]]],
    ['soft', 'soft', 3, [-0.5, 0.42, -0.2, 0.62, 0.04, 0.76, 0.2, 0.74, 0.24, 0.6, 0.14, 0.48, -0.1, 0.44]],
    ['soft', 'card', 3, [0.08, 0.7, 0.2, 0.84, 0.08, 1, 0.1, 1.16, 0.24, 1.24, 0.34, 1.2, 0.66, 1.1, 0.34, 1.12, 0.22, 1.1, 0.19, 1.02, 0.3, 0.86, 0.26, 0.64, 0.16, 0.58]],
    ['line', 'hair', 6, [[0.2, 1.19, 0.02, 1.2, -0.1, 1.12], [-0.4, 0.48, -0.08, 0.6, 0.06, 0.7], [-0.32, 0.46, 0, 0.54], [0.18, 0.62, 0.22, 0.46], [0.22, 0.62, 0.27, 0.48], [0.28, 1.17, 0.3, 1.17]]],
  ],
  frog: [
    ['soft', 'soft', 5, [-0.44, 0.02, -0.4, 0.3, -0.1, 0.46, 0.14, 0.56, 0.3, 0.62, 0.46, 0.48, 0.42, 0.3, 0.3, 0.04]],
    ['line', 'hair', 8, [[-0.46, 0, -0.18, 0.02, -0.34, 0.24, -0.08, 0.22, -0.04, 0], [0.24, 0.28, 0.22, 0.06, 0.4, 0], [0.24, 0.56, 0.28, 0.55], [0.26, 0.38, 0.44, 0.42]]],
  ],
  dragonfly: [
    ['line', 'hair', 5, [[-0.5, 0.42, 0.3, 0.6], [-0.5, 0.4, 0.3, 0.57]]],
    ['soft', 'card', 5, [0.12, 0.58, 0.02, 0.9, -0.1, 1.1, -0.2, 1, -0.08, 0.74]],
    ['soft', 'card', 5, [0.16, 0.6, 0.24, 0.94, 0.2, 1.14, 0.08, 1.1, 0.06, 0.8]],
    ['soft', 'card', 5, [0.12, 0.52, 0.04, 0.24, -0.06, 0.04, -0.16, 0.12, -0.04, 0.36]],
    ['soft', 'ink', 6, round(0.32, 0.6, 0.07)],
  ],
  skull: [
    ['soft', 'card', 5, [-0.36, 0.3, -0.42, 0.6, -0.2, 0.8, 0.06, 0.76, 0.3, 0.52, 0.6, 0.34, 0.76, 0.2, 0.74, 0.08, 0.5, 0.06, 0.24, 0.16, 0, 0.12, -0.2, 0.16]],
    ['soft', 'dark', 8, round(0.02, 0.54, 0.09, 0.07)],
    ['line', 'hair', 9, [[0.56, 0.24, 0.68, 0.22], [0.24, 0.17, 0.46, 0.13], [-0.18, 0.62, -0.08, 0.34, 0.1, 0.3], [0.2, 0.52, 0.4, 0.38]]],
    ['soft', 'card', 5, [-0.2, 0.76, -0.4, 0.96, -0.44, 1.24, -0.3, 1.44, -0.32, 1.2, -0.2, 1, 0, 0.8]],
  ],
  // A face as tall as two men, with a cloth over its hair.
  head: [
    ['soft', 'card', 3, [-0.62, 0, -0.62, 0, -0.68, 0.36, -0.54, 0.8, -0.28, 1.06, 0, 1.12, 0.28, 1.06, 0.54, 0.8, 0.68, 0.36, 0.62, 0, 0.62, 0]],
    ['soft', 'shade', 3, [0.34, 0, 0.36, 0.5, 0.26, 0.84, 0.1, 1.1, 0.28, 1.06, 0.54, 0.8, 0.68, 0.36, 0.62, 0]],
    ['line', 'hair', 4, [[-0.3, 0, -0.36, 0.3, -0.37, 0.56, -0.32, 0.72, -0.24, 0.8, -0.12, 0.84, 0.12, 0.84, 0.24, 0.8, 0.32, 0.72, 0.37, 0.56, 0.36, 0.3, 0.3, 0]]],
    ['line', 'hair', 5, [[-0.36, 0.16, -0.64, 0.12], [-0.36, 0.28, -0.66, 0.26], [-0.36, 0.4, -0.66, 0.4], [-0.36, 0.52, -0.64, 0.54], [-0.33, 0.62, -0.58, 0.68], [-0.3, 0.72, -0.48, 0.84], [0.36, 0.16, 0.64, 0.12], [0.36, 0.28, 0.66, 0.26], [0.36, 0.4, 0.66, 0.4], [0.36, 0.52, 0.64, 0.54], [0.33, 0.62, 0.58, 0.68], [0.3, 0.72, 0.48, 0.84], [-0.12, 0.88, -0.2, 1.04], [0, 0.89, 0, 1.08], [0.12, 0.88, 0.2, 1.04]]],
    ['soft', 'land', 6, [-0.28, 0.5, -0.17, 0.56, -0.07, 0.5, -0.17, 0.45]],
    ['soft', 'land', 6, [0.28, 0.5, 0.17, 0.56, 0.07, 0.5, 0.17, 0.45]],
    ['line', 'hair', 5, [[-0.3, 0.6, -0.16, 0.65, -0.05, 0.6, -0.04, 0.34, -0.09, 0.26, 0.02, 0.23, 0.1, 0.27], [0.05, 0.6, 0.16, 0.65, 0.3, 0.6], [-0.14, 0.12, -0.05, 0.14, 0, 0.12, 0.05, 0.14, 0.14, 0.12], [-0.09, 0.07, 0.09, 0.07]]],
    ['line', 'hair', 8, [[0.2, 0.86, 0.14, 0.66, 0.22, 0.4, 0.17, 0.2], [0.14, 0.66, 0.05, 0.56], [0.28, 0.34, 0.33, 0.34], [0.27, 0.28, 0.33, 0.28], [0.26, 0.22, 0.32, 0.22], [0.25, 0.16, 0.32, 0.16], [0.24, 0.1, 0.32, 0.1]]],
  ],
  // Somebody has lost this, or hidden it.
  jar: [
    ['soft', 'red', 5, [-0.05, 0, -0.18, 0.14, -0.31, 0.38, -0.33, 0.56, -0.25, 0.72, -0.1, 0.8, -0.08, 0.86, -0.09, 0.98, -0.09, 0.98, 0.09, 0.98, 0.09, 0.98, 0.08, 0.86, 0.1, 0.8, 0.25, 0.72, 0.33, 0.56, 0.31, 0.38, 0.18, 0.14, 0.05, 0]],
    ['flat', 'card', 6, [-0.15, 0.96, 0.15, 0.96, 0.16, 1.03, -0.16, 1.03]],
    ['line', 'hair', 7, [[-0.09, 0.9, -0.22, 0.92, -0.3, 0.84, -0.26, 0.7], [0.09, 0.9, 0.22, 0.92, 0.3, 0.84, 0.26, 0.7], [-0.32, 0.6, -0.16, 0.56, 0, 0.55, 0.16, 0.56, 0.32, 0.6], [-0.32, 0.48, -0.16, 0.44, 0, 0.43, 0.16, 0.44, 0.32, 0.48]]],
    ['line', 'hair', 11, [[0.26, 0.42, 0.18, 0.2], [0.21, 0.4, 0.13, 0.14], [0.16, 0.39, 0.09, 0.1], [0.11, 0.38, 0.05, 0.08], [0.24, 0.68, 0.14, 0.76], [0.18, 0.66, 0.1, 0.73], [-0.32, 0.54, -0.24, 0.47, -0.16, 0.54, -0.08, 0.45, 0, 0.53, 0.08, 0.45, 0.16, 0.54, 0.24, 0.47, 0.32, 0.54]]],
  ],
  // It fell, and nobody has picked up the pieces.
  shards: [
    ['flat', 'soft', 5, [-0.31, 0.44, -0.24, 0.6, -0.1, 0.66, 0.12, 0.64, 0.28, 0.57, 0.31, 0.44]],
    ['flat', 'red', 4, [-0.05, 0, -0.18, 0.14, -0.31, 0.38, -0.33, 0.57, -0.26, 0.45, -0.18, 0.56, -0.08, 0.38, 0.03, 0.48, 0.12, 0.34, 0.2, 0.47, 0.33, 0.52, 0.31, 0.38, 0.18, 0.14, 0.05, 0]],
    ['soft', 'red', 5, [0.56, 0, 0.55, 0.15, 0.62, 0.24, 0.76, 0.2, 0.92, 0.26, 0.92, 0.26, 0.96, 0, 0.96, 0, 0.78, 0.03]],
    ['flat', 'red', 6, [-0.7, -0.02, -0.64, 0.13, -0.48, 0.09, -0.44, -0.02]],
    ['flat', 'red', 6, [0.36, -0.1, 0.42, 0.02, 0.5, -0.1]],
    ['line', 'hair', 8, [[-0.3, 0.34, -0.14, 0.3, 0.14, 0.3, 0.3, 0.34], [0.24, 0.3, 0.13, 0.08], [0.19, 0.28, 0.08, 0.06], [0.14, 0.28, 0.05, 0.08], [0.86, 0.23, 0.89, 0.02], [0.62, 0.22, 0.7, 0.12, 0.64, 0.03], [-0.6, 0.1, -0.54, 0]]],
  ],
  // Open, and not quite empty.
  chest: [
    ['soft', 'card', 4, [-0.58, 0.54, -0.58, 0.54, -0.74, 0.8, -0.56, 1.06, -0.1, 1.12, 0.36, 1.1, 0.62, 0.9, 0.58, 0.6, 0.58, 0.6]],
    ['flat', 'dark', 4, [-0.6, 0.5, -0.57, 0.62, 0.57, 0.67, 0.6, 0.5]],
    ['soft', 'card', 7, [-0.5, 0.48, -0.36, 0.58, -0.16, 0.56, 0, 0.63, 0.2, 0.58, 0.38, 0.6, 0.52, 0.48]],
    ['flat', 'card', 4, [-0.6, 0.5, 0.6, 0.5, 0.57, 0, -0.57, 0]],
    ['flat', 'soft', 5, [-0.45, 0.5, -0.33, 0.5, -0.32, 0, -0.43, 0]],
    ['flat', 'soft', 5, [0.33, 0.5, 0.45, 0.5, 0.43, 0, 0.32, 0]],
    ['flat', 'dark', 6, [-0.07, 0.43, 0.07, 0.43, 0.06, 0.25, -0.06, 0.25]],
    ['line', 'hair', 8, [[-0.59, 0.33, -0.44, 0.33], [-0.33, 0.33, -0.07, 0.33], [0.07, 0.33, 0.33, 0.33], [0.45, 0.33, 0.58, 0.33], [-0.58, 0.16, -0.43, 0.16], [-0.32, 0.16, 0.32, 0.16], [0.44, 0.16, 0.57, 0.16], [-0.5, 0.68, -0.58, 0.84, -0.44, 1.07], [-0.38, 0.69, -0.46, 0.86, -0.32, 1.09], [0.34, 0.72, 0.36, 0.9, 0.24, 1.1], [0.46, 0.72, 0.48, 0.88, 0.36, 1.09], [-0.34, 0.9, 0.32, 0.93]]],
    ['line', 'hair', 12, [[0.18, 0.56, 0.24, 0.4, 0.2, 0.24, 0.25, 0.14], [-0.3, 0.55, -0.24, 0.5], [-0.12, 0.57, -0.04, 0.52], [0.1, 0.6, 0.16, 0.54], [0.3, 0.59, 0.38, 0.54], [0.56, 0.44, 0.48, 0.38], [0.57, 0.3, 0.47, 0.22], [0.56, 0.14, 0.46, 0.06]]],
    ['soft', 'card', 9, round(0.82, 0.03, 0.07, 0.045)],
    ['soft', 'card', 9, round(0.98, -0.05, 0.07, 0.045)],
  ],
  sword: [
    ['flat', 'card', 4, [-0.06, 0, -0.065, 0.9, 0.065, 0.9, 0.06, 0]],
    ['line', 'hair', 8, [[0, 0.04, 0, 0.84], [0.03, 0.06, 0.035, 0.7]]],
    ['soft', 'soft', 4, [-0.3, 0.84, -0.32, 0.92, 0, 0.94, 0.32, 0.92, 0.3, 0.84, 0, 0.88]],
    ['flat', 'red', 5, [-0.035, 0.93, -0.04, 1.2, 0.04, 1.2, 0.035, 0.93]],
    ['soft', 'soft', 5, round(0, 1.25, 0.065)],
    ['line', 'hair', 11, [[-0.04, 0.98, 0.04, 1.02], [-0.04, 1.05, 0.04, 1.09], [-0.04, 1.12, 0.04, 1.16]]],
  ],
  helmet: [
    ['soft', 'red', 5, [-0.08, 0.5, -0.3, 0.72, -0.56, 0.66, -0.68, 0.42, -0.46, 0.5, -0.3, 0.44]],
    ['soft', 'card', 4, [-0.34, 0, -0.34, 0, -0.36, 0.26, -0.22, 0.5, 0.02, 0.57, 0.24, 0.48, 0.36, 0.24, 0.35, 0, 0.35, 0]],
    ['flat', 'dark', 5, [-0.02, 0.28, 0.32, 0.25, 0.33, 0.17, -0.02, 0.19]],
    ['line', 'hair', 7, [[0.02, 0.57, 0.15, 0.3, 0.16, 0.17, 0.14, 0], [-0.36, 0.3, -0.04, 0.33, 0.35, 0.29], [-0.36, 0.14, -0.04, 0.14]]],
    ['line', 'hair', 11, [[0.22, 0.12, 0.22, 0.04], [0.28, 0.12, 0.28, 0.04], [-0.3, 0.1, -0.28, 0.02], [-0.24, 0.11, -0.22, 0.02], [-0.18, 0.12, -0.16, 0.02], [-0.24, 0.46, -0.32, 0.34], [-0.16, 0.5, -0.27, 0.34], [-0.08, 0.53, -0.2, 0.35]]],
  ],
  // The ship is long gone, and so is the sea.
  anchor: [
    ['soft', 'soft', 3, round(0, 1.3, 0.14)],
    ['soft', 'land', 3, round(0, 1.3, 0.085)],
    ['flat', 'soft', 3, [-0.05, 0, -0.035, 1.2, 0.035, 1.2, 0.05, 0]],
    ['flat', 'card', 3, [-0.4, 1.01, -0.38, 1.1, 0.38, 1.13, 0.4, 1.04]],
    ['flat', 'soft', 3, [-0.56, 0.42, -0.47, 0.18, -0.26, 0.02, 0, -0.06, 0.26, 0.02, 0.47, 0.18, 0.56, 0.42, 0.33, 0.32, 0.4, 0.24, 0.22, 0.12, 0, 0.07, -0.22, 0.12, -0.4, 0.24, -0.33, 0.32]],
    ['line', 'hair', 7, [[0.012, 0.1, 0.01, 1], [0.03, 0.1, 0.022, 0.98], [-0.36, 1.05, 0.36, 1.08], [-0.2, 1.08, -0.16, 1.04], [0.14, 1.1, 0.2, 1.06], [0.5, 0.3, 0.42, 0.28], [0.44, 0.2, 0.38, 0.22], [0.34, 0.1, 0.3, 0.15]]],
    ['line', 'hair', 6, [[-0.07, 0.92, 0.08, 0.97], [-0.08, 0.86, 0.08, 0.92], [-0.07, 0.81, 0.09, 0.86], [-0.08, 0.75, 0.08, 0.81], [-0.07, 0.76, -0.13, 0.66, -0.1, 0.54, -0.16, 0.44, -0.13, 0.34]]],
  ],
  // The one who rides it, seen from the saddle up.
  rider: [
    ['soft', 'soft', 4, [-0.08, 0.62, 0.08, 0.62, 0.16, 0.4, 0.2, 0.06, 0.1, -0.2, -0.04, -0.12, -0.16, 0.04, -0.13, 0.4]],
    ['line', 'hair', 9, [[0.06, 0.5, 0.2, 0.34, 0.34, 0.34], [-0.02, 0.4, -0.04, 0]]],
    ['soft', 'card', 5, round(0.01, 0.7, 0.08)],
    ['soft', 'card', 5, [0.1, 0.76, 0.02, 0.86, -0.1, 0.78, -0.13, 0.58, -0.05, 0.58, -0.02, 0.72]],
  ],
};

// Some who look the same from afar.
Object.assign(THINGS, { nomad: THINGS.traveler, herder: THINGS.traveler, plowman: THINGS.digger.filter((_, i) => i !== 2 && i !== 3), mount: THINGS.camel });

// Somebody who sits or lies there.
const DOZES = loaded([[1.0, -1.62], [0.5, -1.5]], [['flax', [-3.5, 0.1, -3.7, -0.9, -3.0, -1.9, -1.9, -2.1, -0.8, -1.5, -0.3, 0.1], [[-3.1, -1.6, -2.6, -0.8], [-2.2, -1.9, -2.0, -1.2], [-3.3, -0.4, -2.8, -0.2]]], ['flax', [-3.3, -1.5, -4.0, -2.0, -3.9, -2.5, -3.2, -2.3, -2.6, -2.6, -2.6, -1.9]]], { hip: [0.9, -0.62], tilt: -1.0, nod: 0.52, feet: [[2.6, 0.02], [3.9, -0.04]] });
const RIDES = { hip: [-0.3, 1.5], tilt: 0.06, feet: [[1.7, 3.6], [2.2, 3.5]], hands: [[1.6, 0.5], [1.8, 0.2]] };
// Everybody in full, for when one is close: the drawing, how wide the shadow is, and how large
// the small animals are then, beside people.
const FULL = {
  traveler: [among(
    clad({ hat: 'bare', over: 'broad', felt: 'madder', beard: 'soft', sleeves: 'linen' }, 'walnut', WITH.staff),
    clad({ hat: 'hood', skin: 1, beard: 'grey', sleeves: 'linen', hose: 'card' }, 'woad', WITH.staff),
    clad({ hat: 'bare', gown: true, over: 'straw', skin: 2, sleeves: 'linen' }, 'moss', WITH.staff),
  )],
  // Whoever knows the way through the desert.
  nomad: [among(
    clad({ hat: 'bare', over: 'turban', felt: 'linen', skin: 3, beard: 'soft', sleeves: 'linen', hose: 'card' }, 'flax', WITH.staff),
    clad({ hat: 'bare', over: 'wrap', skin: 1, beard: 'soft', sleeves: 'linen', hose: 'card' }, 'woad', WITH.staff),
    clad({ hat: 'bare', over: 'turban', felt: 'madder', skin: 4, beard: 'grey', sleeves: 'linen' }, 'walnut', WITH.staff),
  )],
  gazer: [among(
    clad({ hat: 'bare', over: 'wrap', gown: 'plain', skin: 1, sleeves: 'flax' }, 'flax', WITH.looks),
    clad({ hat: 'bare', over: 'turban', felt: 'linen', gown: 'plain', skin: 3, beard: 'soft', sleeves: 'woad' }, 'woad', WITH.looks),
    clad({ hat: 'hood', gown: 'plain', sleeves: 'walnut' }, 'walnut', WITH.looks),
  )],
  herder: [among(
    clad({ hat: 'hood', beard: 'grey', sleeves: 'linen' }, 'woad', WITH.crook),
    clad({ hat: 'bare', gown: true, over: 'straw', skin: 2, sleeves: 'linen' }, 'madder', WITH.crook),
    clad({ hat: 'bare', over: 'straw', skin: 1, beard: 'soft', sleeves: 'card' }, 'walnut', WITH.crook),
  )],
  reaper: [among(
    clad({ hat: 'bare', over: 'straw', skin: 1, sleeves: 'card', hose: 'card' }, 'woad', WITH.scythe),
    clad({ hat: 'bare', over: 'straw', beard: 'soft', sleeves: 'card' }, 'moss', WITH.scythe),
  )],
  digger: [among(
    clad({ hat: 'bare', over: 'straw', beard: 'soft', sleeves: 'card', hose: 'card' }, 'madder', WITH.hoe),
    clad({ hat: 'bare', gown: true, over: 'scarf', skin: 1, sleeves: 'card' }, 'woad', WITH.hoe),
    clad({ hat: 'bare', over: 'straw', skin: 4, sleeves: 'card' }, 'weld', WITH.hoe),
  )],
  plowman: [clad({ hat: 'bare', over: 'straw', beard: 'soft', sleeves: 'card', hose: 'card' }, 'madder', WITH.plow)],
  picker: [among(
    clad({ hat: 'bare', gown: true, over: 'scarf', sleeves: 'linen' }, 'woad', WITH.basket),
    clad({ hat: 'bare', gown: true, over: 'straw', skin: 1, sleeves: 'card' }, 'madder', WITH.basket),
    clad({ hat: 'bare', gown: true, skin: 4, sleeves: 'linen' }, 'weld', WITH.basket),
  )],
  sleeper: [among(
    clad({ hat: 'bare', over: 'straw', sleeves: 'card', hose: 'card' }, 'moss', DOZES),
    clad({ hat: 'bare', over: 'broad', felt: 'madder', skin: 1, beard: 'soft', sleeves: 'linen' }, 'woad', DOZES),
  ), 5],
  miller: [clad({ hat: 'cap', cloth: 'linen', beard: 'grey', sleeves: 'linen', hose: 'card' }, 'linen', WITH.sack)],
  rider: [among(
    clad({ hat: 'bare', over: 'turban', felt: 'linen', skin: 3, beard: 'soft', sleeves: 'linen', hose: 'card' }, 'madder', RIDES),
    clad({ hat: 'bare', over: 'wrap', skin: 1, sleeves: 'linen', hose: 'card' }, 'linen', RIDES),
  ), 0],
  scarecrow: [scarecrow, 2.4, 1.15],
  plow: [(ctx, seed, pal, eye) => {
    ctx.translate(-6.9, 0);
    parts(ctx, [...PLOW, ['cut', disc(7.3, -0.9, 0.9), [[6.4, -0.9, 8.2, -0.9], [7.3, -1.8, 7.3, 0], [6.7, -1.5, 7.9, -0.3], [6.7, -0.3, 7.9, -1.5]]]], '', pal, eye, { size: 5 });
  }, 5],
  camel: [AFIELD.camel, 5.6], mount: [AFIELD.mount, 5.6], horse: [AFIELD.horse, 5.4], pulls: [AFIELD.pulls, 5.4], donkey: [AFIELD.donkey, 3.8],
  goose: [YARD.goose, 2, 1.1], hen: [YARD.hen, 1.6, 1.1], crow: [AFIELD.crow, 1.6, 1.1], stork: [AFIELD.stork, 0, 1.1], heron: [AFIELD.heron, 1.6, 1.1], finch: [AFIELD.finch, 0, 1.1],
};
THINGS.pulls = THINGS.horse;

// What the rest is made of, and what has such a color then: the numbers of its parts.
const MADE = {
  basket: { 1: 'madder', 2: 'cut' }, cart: { 1: 'pale', 3: 'cut' }, sacks: { 0: 'flax', 1: 'flax', 2: 'flax' }, stone: { 0: 'stone' }, frog: { 0: 'moss' },
  skull: { 0: 'linen', 3: 'linen' }, head: { 0: 'stone' }, jar: { 0: 'copper', 1: 'copper' }, shards: { 0: 'copper', 1: 'copper', 2: 'copper', 3: 'copper', 4: 'copper' },
  chest: { 0: 'pale', 2: 'corn', 3: 'pale', 4: 'steel', 5: 'steel', 9: 'corn', 10: 'corn' }, sword: { 0: 'steel', 2: 'corn', 3: 'leather', 4: 'corn' }, helmet: { 0: 'madder', 1: 'steel' }, anchor: { 0: 'walnut', 2: 'walnut', 3: 'pale', 4: 'walnut' },
};

export function put(ctx, name, x, y, pal, eye, { size = 1, turn = 1, lean = 0, shadow = true, near = 1 } = {}) {
  if (!eye.near(x, y - size * 0.6, 1.6 * size) || !eye.see(size, 4)) return;
  const [full, wide, real = size] = FULL[name] ?? [];
  if (near > 0.5 && stand(ctx, full, x, y, pal, eye, { size: real, turn, wide: shadow ? wide : 0 })) return;
  const [c, s] = [Math.cos(lean) * size, Math.sin(lean) * size];
  let [right, low] = [x, y];
  const at = (line, i) => [right + (line[i] * c + line[i + 1] * s) * turn, low - line[i + 1] * c + line[i] * s];
  if (shadow) {
    scratch(ctx, pal.ink, 0.7 * near * eye.see(size, 7, 12), eye, () => {
      for (let i = 0; i < 4; i++) dash(ctx, x - (0.06 - 0.05 * i) * size, y + (0.02 + 0.045 * i) * size, x + (0.42 + 0.3 * speck(i, 3)) * size, y + (0.02 + 0.045 * i) * size);
    });
  }
  const run = (how, line) => {
    if (how === 'line') {
      for (const l of line) for (let i = 0; i < l.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](...at(l, i));
    } else if (how === 'soft') {
      // Runs halfway between the points, so it has no corners.
      const n = line.length;
      for (let i = 0; i <= n; i += 2) {
        const [[a, b], [c, d]] = [at(line, i % n), at(line, (i + 2) % n)];
        if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
        else ctx.moveTo((a + c) / 2, (b + d) / 2);
      }
    } else for (let i = 0; i < line.length + 2; i += 2) ctx[i ? 'lineTo' : 'moveTo'](...at(line, i % line.length));
  };
  const warm = near * warmth(eye, size);
  THINGS[name].forEach(([how, color, from, line], i) => {
    const alpha = near * eye.see(size, from, from * 1.6);
    if (!alpha) return;
    ctx.beginPath();
    run(how, line);
    ctx.globalAlpha = alpha;
    if (how !== 'line') {
      const flat = { card: pal.card, land: pal.land, shade: pal.shade, ink: pal.ink, dark: black(pal) }[color] ?? tinted(pal[color], pal.card, color === 'soft' ? 0.6 : 0.75);
      const made = warm && MADE[name]?.[i];
      ctx.fillStyle = made ? dyed(flat, made, warm, pal) : flat;
      ctx.fill();
      if (made) sunlit(ctx, x, y, size, line, warm, pal, (a, b) => {
        [right, low] = [x + a, y + b];
        run(how, line);
      });
    }
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = color === 'limb' ? Math.max(0.066 * size, eye.px * 0.49) : eye.px * (how !== 'line' && MADE[name] ? 0.49 + 0.7 * warm : 0.49);
    if (color !== 'shade') ctx.stroke();
    if (color !== 'limb' || !warm) return;
    // Shafts and poles are of wood.
    ctx.lineWidth = Math.max(0, 0.066 * size - 1.1 * eye.px);
    ctx.strokeStyle = tone('pale', pal);
    ctx.globalAlpha = alpha * warm;
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

// Blades of grass from one root, bent by the same wind, for a path that is
// filled later.
function blades(ctx, x, y, h, many, seed, eye, { fan = 0.7, root = 0.22, wind = 0.12, wide = 0.55 } = {}) {
  for (let i = 0; i < many; i++) {
    const side = spread(i) * 2 - 1;
    const k = speck(seed, i);
    const long = h * (1 - 0.45 * Math.abs(side)) * (0.62 + 0.5 * k) * Math.min(1, many - i);
    const a = side * fan + wind + (k - 0.5) * 0.3;
    const foot = x + side * h * root;
    flick(ctx, foot, y + (speck(i, seed) - 0.5) * h * 0.08, foot + Math.sin(a) * long, y - Math.cos(a) * long, Math.min(wide * eye.pen, h * 0.09), side * 0.2 + 0.06);
  }
}

// Grass too short for that: a few lines of the finest pen.
function sprig(ctx, x, y, h, many, seed, grown = 1) {
  for (let i = 0; i < many; i++) {
    const side = spread(i) * 2 - 1;
    const long = h * grown * (1 - 0.4 * Math.abs(side)) * (0.62 + 0.5 * speck(seed, i)) * Math.min(1, many - i);
    const foot = x + side * h * 0.3;
    ctx.moveTo(foot, y);
    ctx.quadraticCurveTo(foot + side * long * 0.1, y - long * 0.6, foot + (0.12 + 0.7 * side) * long, y - long);
  }
}

// A tuft of grass by itself.
export function grass(ctx, x, y, h, seed, pal, eye, color = pal.soft) {
  const seen = eye.see(h, 2.4, 5);
  if (seen && eye.near(x, y, h * 1.5)) ink(ctx, color, seen, () => blades(ctx, x, y, h, 4 + 5 * eye.see(h, 8, 24), seed, eye));
}

// A thorn bush without leaves.
export function thorns(ctx, x, y, h, seed, pal, eye) {
  const seen = eye.see(h, 4, 8);
  if (!seen || !eye.near(x, y, h * 1.5)) return;
  const deep = 2 + eye.see(h, 10, 20) + eye.see(h, 24, 40);
  const grow = (ax, ay, a, long, wide, step, id) => {
    const k = speck(seed, id);
    const much = Math.min(1, deep - step);
    if (much <= 0) return;
    const [bx, by] = [ax + Math.sin(a) * long * much, ay - Math.cos(a) * long * much];
    flick(ctx, ax, ay, bx, by, wide, (k - 0.5) * 0.4);
    for (const s of [-1, 1]) {
      const t = 0.4 + 0.4 * speck(id, seed + s);
      grow(ax + (bx - ax) * t, ay + (by - ay) * t, a + s * (0.36 + 0.5 * speck(seed + s, id)), long * (0.5 + 0.2 * k), wide * 0.72, step + 1, id * 2 + (s > 0 ? 1 : 0));
    }
  };
  ink(ctx, pal.soft, seen, () => {
    for (let i = 0; i < 6; i++) {
      const side = spread(i) * 2 - 1;
      grow(x + side * h * 0.08, y, side * 1.2 + 0.08, h * (0.8 + 0.3 * speck(seed, i)) * (1 - 0.2 * Math.abs(side)), 0.75 * eye.pen, 0, 100 + 40 * i);
    }
  });
  scratch(ctx, pal.soft, 0.8 * seen, eye, () => rungs(h * 0.22, 2.4, eye, (t, much, v) => dash(ctx, x - h * 0.1 + h * 0.3 * t, y + v - 0.03, x + h * (0.3 + 0.7 * speck(v, seed)) * much, y + v - 0.03)));
}

// A palm. Its leaves hang from a crooked trunk that is ringed all the way up.
export function palm(ctx, x, y, tall, seed, pal, eye) {
  const seen = eye.see(tall, 16, 30);
  if (!seen || !eye.near(x, y - tall * 0.6, tall)) return;
  const lean = (speck(seed, 1) - 0.4) * 0.5;
  const at = (t, side = 0) => [x + tall * lean * t * t + side * tall * (0.045 - 0.02 * t + 0.03 * (1 - t) ** 6), y - tall * t * 0.86];
  const [left, right] = [[], []];
  for (let i = 0; i <= 10; i++) {
    left.push(...at(i / 10, -1));
    right.push(...at(i / 10, 1));
  }
  scratch(ctx, pal.soft, 0.8 * seen, eye, () => rungs(tall * 0.09, 2.4, eye, (t, much, v) => dash(ctx, x + tall * 0.04 * t, y + v - 0.05, x + tall * (0.24 + 0.3 * speck(v, seed)) * much, y + v - 0.05)));
  ink(ctx, pal.card, seen, () => trace(ctx, [...left, ...back(right)]));
  scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    rungs(tall * 0.86, 3.4, eye, (t, much) => {
      const [[a, b], [c, d]] = [at(t, 1), at(t, 1 - 2 * much)];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo((a + c) / 2, (b + d) / 2 + tall * 0.02, c, d - tall * 0.006);
    });
    trace(ctx, left);
  });
  ink(ctx, pal.ink, seen, () => swell(ctx, right, 0.7 * eye.pen, { taper: 0.5 }));
  const [cx, cy] = at(1);
  const full = eye.see(tall, 60, 120);
  const leaf = (a, long, own) => {
    const [ex, ey] = [cx + Math.cos(a) * long, cy - Math.sin(a) * long * 0.62 + long * 0.34];
    const [mx, my] = [cx + Math.cos(a) * long * 0.62, cy - Math.sin(a) * long * 0.62 - long * 0.24];
    const spot = (t) => [arc(cx, mx, ex, t), arc(cy, my, ey, t)];
    ink(ctx, pal.land, seen, () => {
      const line = [];
      for (let i = 0; i <= 6; i++) line.push(...spot(i / 6));
      for (let i = 6; i >= 0; i--) line.push(spot(i / 6)[0], spot(i / 6)[1] + long * 0.2 * Math.sin((Math.PI * i) / 6.6));
      trace(ctx, line);
    });
    ink(ctx, pal.ink, seen, () => {
      const line = [];
      for (let i = 0; i <= 8; i++) line.push(...spot(i / 8));
      swell(ctx, line, 0.6 * eye.pen, { taper: 0.8 });
      for (let i = 1; i <= 12; i++) {
        const t = i / 12.5;
        const [p, q] = spot(t);
        const [n, m] = spot(Math.min(1, t + 0.1));
        const much = long * (0.32 - 0.16 * t) * (0.8 + 0.4 * speck(own, i)) * (i % 2 ? 1 : full);
        if (!much) continue;
        const [dx, dy] = [(n - p) / long, (m - q) / long];
        flick(ctx, p, q, p + (dx * 5 + 0.05) * much, q + (dy * 3 + 0.95) * much, 0.42 * eye.pen, 0.12);
        flick(ctx, p, q, p + dx * 8 * much, q + (dy * 8 - 0.35) * much * 0.8, 0.36 * eye.pen, -0.1);
      }
    });
  };
  // The leaves at the back first.
  for (const [i, a] of [1.2, 1.95, 0.75, 2.4, 0.3, 2.85, -0.25, 3.4, 1.57].entries()) leaf(a + 0.24 * (speck(seed, 10 + i) - 0.5), tall * (0.42 + 0.1 * speck(i, seed)), seed + i);
  scratch(ctx, pal.ink, full, eye, () => {
    for (let i = 0; i < 5; i++) {
      const [a, b] = [cx + (i % 3 - 0.8) * tall * 0.03, cy + tall * (0.03 + 0.028 * Math.floor(i / 2))];
      ctx.moveTo(a + tall * 0.018, b);
      ctx.arc(a, b, tall * 0.018, 0, TAU);
    }
  });
}

// Still water, with a dark bank behind it and light on it.
export function water(ctx, x, y, w, h, seed, near, pal, eye) {
  const seen = near * eye.see(w, 8, 16);
  if (!seen || !eye.near(x, y, w)) return;
  const rim = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    const far = 1 + 0.09 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 5 + seed * 2);
    rim.push(x + (Math.cos(a) * w * far) / 2, y + (Math.sin(a) * h * far) / 2);
  }
  const [far, close] = [smooth(rim.slice(28), 2), smooth(rim.slice(0, 30), 2)];
  ink(ctx, pal.land, seen, () => trace(ctx, [...close, ...far]));
  ink(ctx, pal.river, 0.36 * seen, () => trace(ctx, [...close, ...far]));
  ink(ctx, pal.soft, seen, () => {
    swell(ctx, far, 0.85 * eye.pen, { taper: 0.7 });
    swell(ctx, close, 0.45 * eye.pen, { taper: 0.7 });
  });
  scratch(ctx, pal.water, 0.9 * seen, eye, () => {
    rungs(w, 2.6, eye, (t, much) => {
      // What the bank throws on it.
      const n = 28 - Math.round(t * 14);
      const [a, b] = [rim[2 * n], rim[2 * n + 1]];
      const long = h * 0.2 * Math.sin(Math.PI * t) * (0.4 + 0.7 * speck(seed, t)) * much;
      if (n > 14 && n < 28) dash(ctx, a, b, a, b + long);
    });
    rungs(h, 3.4, eye, (t, much) => {
      const half = (w / 2) * Math.sqrt(1 - (2 * t - 1) ** 2);
      const k = speck(seed, t);
      if (t < 0.2) return;
      const from = x + half * (0.9 - 0.5 * k);
      dash(ctx, from - half * 0.7 * much, y + (t - 0.5) * h, from, y + (t - 0.5) * h);
      if (k > 0.5) dash(ctx, x - half * (0.3 + 0.5 * k), y + (t - 0.5) * h, x - half * (0.3 + 0.5 * k) + half * 0.3 * much, y + (t - 0.5) * h);
    });
  });
}

// Sand that the wind has laid against something: its crest is a soft line, and
// the grains are thickest where it turns from the light.
export function drift(ctx, ax, ay, bx, by, high, seed, pal, eye, { peak = 0.4, low = 0.5, near = 1 } = {}) {
  const long = Math.hypot(bx - ax, by - ay);
  const grown = near * eye.see(high, 2, 5);
  if (!grown || !eye.near((ax + bx) / 2, (ay + by) / 2, long * 0.6 + high)) return;
  const up = (t) => high * grown * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(peak))) ** 1.4 * (1 + 0.22 * Math.sin(t * 9 + seed));
  const at = (t, v) => [mix(ax, bx, t), mix(ay, by, t) - up(t) * v + (1 - v) * low * Math.sin(Math.PI * t)];
  const crest = [];
  const foot = [];
  for (let i = 0; i <= 24; i++) {
    crest.push(...at(i / 24, 1));
    foot.push(...at(1 - i / 24, 0));
  }
  ink(ctx, pal.land, grown, () => trace(ctx, [...crest, ...foot]));
  ink(ctx, pal.soft, grown, () => {
    swell(ctx, crest, 0.4 * eye.pen, { taper: 1, from: 0.05 });
    const many = Math.min(900, (long * high * eye.k * eye.k) / 16);
    for (let i = 0; i < many; i++) {
      const [t, v] = [spread(i), speck(seed, i)];
      const slope = up(t) - up(t + 0.03);
      if (speck(i, seed) > 0.24 + (slope > 0 ? 0.6 : 0) * v + 0.25 * v * v || up(t) < high * 0.12) continue;
      const [a, b] = at(t, 0.97 * v);
      ctx.rect(a, b, eye.px * 0.7, eye.px * 0.7);
    }
  });
}

// A hewn stone that lies about, with its top, its front and its dark side.
function hewn(ctx, x, y, w, h, seed, pal, eye) {
  const seen = eye.see(w, 3, 6);
  if (!seen || !eye.near(x, y - h, w * 2)) return;
  const lean = (speck(seed, 1) - 0.5) * 0.5;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const at = (u, v, deep = 0) => [x + u * c * w - v * s * h + deep * w * 0.36, y - u * s * w - v * h - deep * w * 0.18];
  const [a, b, d, e, f, g, i] = [at(-0.5, 0), at(0.5, 0), at(0.5, 0.96), at(-0.5, 1), at(-0.46, 1, 1), at(0.5, 0.97, 1), at(0.5, 0.08, 1)];
  ink(ctx, pal.land, seen, () => trace(ctx, [...a, ...b, ...i, ...g, ...f, ...e]));
  ink(ctx, pal.shade, seen, () => trace(ctx, [...b, ...i, ...g, ...d]));
  scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    trace(ctx, [...a, ...b, ...i, ...g, ...f, ...e, ...a]);
    trace(ctx, [...e, ...d, ...b]);
    trace(ctx, [...d, ...g]);
    rungs(w * 0.36, 2.2, eye, (t, much) => {
      const [p, q] = [at(0.5, 0.95, t), at(0.5, 0.05 + 0.4 * (1 - much), t)];
      dash(ctx, ...p, ...q);
    });
    const split = eye.see(w, 14);
    if (split) {
      const [p, q] = at(-0.3 + 0.3 * speck(seed, 2), 0.95);
      trace(ctx, rough([p, q, p + 0.1 * w * split, q + 0.55 * h * split], 3 * eye.px, 0.2));
    }
    for (let n = 0; n < 4; n++) dash(ctx, x + w * 0.1, y + (0.02 + 0.05 * n) * h, x + w * (0.75 + 0.3 * speck(seed, n + 3)), y + (0.02 + 0.05 * n) * h);
  });
}

// Calls for lines side by side, at least so many pixels apart over a length of
// `long`: where each is, from 0 to 1, and how far it has grown. As one comes
// closer the lines stay, and new ones come up in between.
export function rungs(long, gap, eye, draw) {
  const step = eye.gap(gap);
  const young = Math.min(1, ((step * eye.k) / (gap * eye.dim) - 1) * 1.6);
  for (let i = 1; i * step < long; i++) if (i % 2 === 0 || young > 0.02) draw((i * step) / long, i % 2 ? young : 1, i * step);
}

// What may grow on a plot: how often, how it is drawn, how many rows it has for
// each furrow, and how it is drawn from afar.
const CROPS = [[0.2, wheat, 2, ears], [0.32, cabbages, 1, heads], [0.43, vines, 1, garlands], [0.57, plowed, 2, furrows], [0.66, orchard, 1, crowns], [0.75, stubble, 1, sheaves], [0.81, pumpkins, 1, gourds], [0.92, pasture, 1, fleeces], [1, hops, 1, bines]];

// A plot of farmland, or grass that nobody has plowed yet.
export function field(ctx, { x, y, w, seed }, pal, eye) {
  const roll = dice(seed);
  const r = Math.min(9, w * 0.44);
  const lean = (roll() - 0.5) * 0.9;
  if (roll() < 0.24) return wild(ctx, { x, y, r, seed, near: eye.see(r * 1.7, 17, 30) }, pal, eye);
  // On a large plot there is more of everything, but nothing is any larger.
  const near = eye.see(Math.min(r, 4.4) * 1.7, 17, 30);
  const at = (u, v) => [x + u * r * 0.85 + v * r * 0.6 * lean, y + v * r * 0.55 + u * r * lean * 0.14];
  const plot = laidOut({ x, y, r, seed, near, at, kind: roll() });
  farm(ctx, plot, pal, eye);
  if (plot.kind > 0.88) {
    // Haystacks. The one in front hides the other, as soon as one can tell
    // which is which. From up close one sees that no two are of one size.
    const real = eye.see(3.4, 7, 15);
    const size = (least, i) => mix(1, least + 0.4 * speck(seed, 90 + i), real);
    const [front, behind] = [[at(-0.4, 0.2), size(0.78, 0), size(0.72, 1)], [at(0.35, -0.2), size(0.66, 2), size(0.56, 3)]];
    rick(ctx, front, 1, pal, eye);
    rick(ctx, behind, 1, pal, eye);
    hay(ctx, behind, seed + 1, pal, eye, 0.7);
    rick(ctx, front, eye.see(3.4, 11.6, 13), pal, eye);
    hay(ctx, front, seed, pal, eye);
  }
}

// What grows on a plot and what is around it, which is the same from afar and up
// close.
function laidOut(plot) {
  const { r, seed, at, kind } = plot;
  const luck = speck(seed, 11);
  const [, crop, dense, sketch] = kind > 0.88 ? [1, stubble, 1, straws] : CROPS.find(([upTo]) => luck < upTo);
  // The furrows stay as they are, and a large plot has more of them in between.
  const large = r > 5.6 ? 2 : 1;
  // Sheep would not stay where there is nothing but grass around them.
  const bare = kind > 0.6 && crop !== pasture;
  const alone = kind < 0.88 && speck(seed, 13) < (crop === pasture ? 0.6 : 0.1);
  return Object.assign(plot, {
    crop,
    sketch,
    dense,
    large,
    // Somebody has left a tree in a corner, for the shade.
    oak: alone && [...at(speck(seed, 14) < 0.5 ? -0.86 : 0.86, -0.9), 2.9 + 0.7 * speck(seed, 15), seed + 15],
    last: 4 * large * dense,
    long: 1.64 * 0.85 * r,
    gap: (0.206 * r) / large,
    row: (v, t) => at(1.64 * t - 0.82, v - 0.28 * t * (1 - t)),
    luck: (i) => speck(seed, 200 + i),
    edge: kind < 0.3 ? hedge : bare ? verge : speck(seed, 12) < 0.62 ? fence : wall,
  });
}

function rick(ctx, [[a, b], wide, high], alpha, pal, eye) {
  if (!alpha) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pal.land;
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.5 * eye.pen;
  ctx.beginPath();
  const top = b + 1 - 3.9 * high;
  ctx.moveTo(a - 1.7 * wide, b + 1);
  ctx.quadraticCurveTo(a - 1.4 * wide, top + 0.3 * high, a, top);
  ctx.quadraticCurveTo(a + 1.4 * wide, top + 0.3 * high, a + 1.7 * wide, b + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hay hangs down on the dark side, until one can see all of it.
  const far = alpha * (1 - eye.see(3.4, 11, 18));
  ink(ctx, pal.soft, far, () => {
    for (let i = 0; i < 5; i++) {
      const [s, grown] = [0.1 + 0.16 * (4 - i), room(i, 0.28 * wide, 1.3, eye)];
      const [c, d] = [a + 1.62 * s * wide, b + 0.9 - 0.2 * s];
      if (grown > 0.05) lash(ctx, a + 1.02 * s * wide, top + (0.55 + 1.3 * s * s) * high, mix(a + 1.02 * s * wide, c, grown), mix(top + (0.55 + 1.3 * s * s) * high, d, (0.5 + 0.5 * s) * grown), 0.3 * eye.pen, -0.08);
    }
    flick(ctx, a, top + 0.2, a + 0.06, top - 0.5, 0.4 * eye.pen);
    lash(ctx, a - 0.6 * wide, b + 1.06, a + 2.5 * wide, b + 1.12, 0.36 * eye.pen);
  });
  ctx.globalAlpha = 1;
}

// The four sides of a plot, by the corners they run between.
const [NORTH, WEST, EAST, SOUTH] = [[[-1, -1], [1, -1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]], [[-1, 1], [1, 1]]];

// How much there still is of the few strokes that stand for a drawing from afar,
// while what they stand for comes up.
const few = (near) => Math.min(1, 2 * (1 - near));

// How much of mark `i` of many there is, if they stand `gap` apart. From afar
// there is room for only every second, fourth or eighth of them.
const room = (i, gap, pixels, eye) => (i ? eye.see(gap * (i & -i), pixels * 0.75, pixels * 1.25) : 1);

// A plot, drawn from the back to the front. From afar all of it is a few strokes, each
// where a plant, a post or a bush will be. Two faint pictures over each other would be
// hard to read, so the rows and the sides turn into real ones one by one, each of them
// in its own time and soon.
function farm(ctx, plot, pal, eye) {
  const { x, y, r, seed, near, large, dense, gap, sketch, crop, row, last, edge, oak } = plot;
  const border = BORDERS.get(edge);
  const here = eye.near(x, y, r * 1.6);
  // Marks that only just have room are faint. All that are equally faint are drawn at
  // once, so there are never more than a few sets of them.
  const sets = [];
  let alpha = few(near);
  const pick = (much) => {
    const n = Math.round(much * alpha * 20);
    return n ? (sets[n] ??= { line: new Path2D(), dark: new Path2D(), cover: new Path2D() }) : null;
  };
  const draw = () => {
    sets.forEach(({ line, dark, cover }, n) => {
      ctx.globalAlpha = n / 20;
      ctx.fillStyle = pal.land;
      ctx.fill(cover);
      ctx.strokeStyle = ctx.fillStyle = pal.soft;
      ctx.lineWidth = 0.4 * eye.pen;
      ctx.stroke(line);
      ctx.fill(dark);
    });
    sets.length = 0;
    ctx.globalAlpha = 1;
  };
  const part = (i, afar, close) => {
    const own = clamp(3 * near - 2 * speck(seed, 70 + i));
    alpha = few(own);
    if (alpha > 0.03) afar();
    if (!own || !here) return;
    draw();
    close({ ...plot, near: own });
  };
  const side = (i, ends) => part(i, () => border(pick, plot, ...ends, eye), (own) => edge(ctx, own, ...ends, pal, eye));

  // Bare earth is dark.
  if (sketch === furrows) ink(ctx, pal.shade, alpha, () => trace(ctx, [...row(-0.84, 0), ...row(-0.84, 0.5), ...row(-0.84, 1), ...row(0.84, 1), ...row(0.84, 0.5), ...row(0.84, 0)]));
  if (here && crop !== pasture) scratch(ctx, pal.soft, near, eye, () => {
    for (let i = 0; i < 5; i++) {
      const v = (i / 4) * 1.5 - 0.75;
      const [[a, b], [c, d], [e, f]] = [row(v, 0), row(v, 0.5), row(v, 1)];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(2 * c - (a + e) / 2, 2 * d - (b + f) / 2, e, f);
    }
  });
  side(0, NORTH);
  if (oak) part(1, () => crown(pick(1), oak, eye), (own) => fruitTrees(ctx, [oak], own.near, pal, eye));
  const across = (i) => (1.5 * i) / last - 0.75;
  for (let i = 0; i <= last; i += dense) part(5 + i, () => {
    const grown = room(i / dense, gap, 1.5, eye);
    if (grown) sketch(pick, plot, across(i), i, grown, eye);
  }, (own) => {
    for (let j = i; j < i + dense && j <= last; j++) crop(ctx, own, across(j), j, pal, eye);
  });
  alpha = few(near);
  const scare = alpha > 0.03 && guarded(plot);
  if (scare) {
    const [[a, b], { dark }] = [scare, pick(1)];
    flick(dark, a, b, a, b - 1.5, 0.6 * eye.pen);
    lash(dark, a - 0.62, b - 0.98, a + 0.62, b - 1.04, 0.16 + 0.3 * eye.pen);
    lash(dark, a, b - 1.05, a, b - 1.62, 0.22);
  }
  // The near side hides what is behind it, as soon as that can be seen at all.
  if (eye.see(r, 5)) draw();
  [WEST, EAST, SOUTH].forEach((ends, i) => side(2 + i, ends));
  draw();
}

// Ears of wheat, all bent by one wind.
function ears(pick, plot, v, i, grown, eye) {
  const { long, row, seed } = plot;
  const n = Math.round(long / 0.42);
  const cut = reaped(plot, i);
  for (let j = 0; j < n; j++) {
    const pens = pick(grown * room(j, 0.42, 1.4, eye));
    if (!pens) continue;
    const k = speck(seed + i, j);
    const t = (j + 0.25 * (i % 4) + 0.3 * k) / n;
    const [a, b] = row(v, t);
    const much = t < cut ? 1 : 0.4;
    flick(pens.dark, a + 0.24, b - (0.5 + 0.24 * k) * much, a, b + 0.05, 0.55 * eye.pen * much, 0.12);
  }
  for (const o of bound(plot, v, i)) sheaf(pick(grown)?.dark, o, eye);
}

// Cabbages: rings in a line, dark below.
function heads(pick, { long, row, seed }, v, i, grown, eye) {
  const n = Math.round(long / 0.8);
  for (let j = 0; j < n; j++) {
    const k = speck(seed + i, j);
    const pens = pick(grown * room(j, 0.8, 1.9, eye));
    if (k < 0.06 || !pens) continue;
    const [a, b] = row(v, (j + 0.5 + 0.2 * (k - 0.5)) / n);
    pens.line.moveTo(a + 0.3, b - 0.14);
    pens.line.ellipse(a, b - 0.14, 0.3, 0.23, 0, 0, TAU);
    lash(pens.dark, a - 0.12, b + 0.12, a + 0.57, b + 0.08, 0.3 * eye.pen);
  }
}

// Vines: a garland on stakes, on every other row.
function garlands(pick, { long, row, seed }, v, i, grown, eye) {
  const pens = i % 2 === 0 && pick(grown);
  if (!pens) return;
  const n = Math.round(long / 1.05);
  for (let j = 0; j <= n; j++) {
    const [a, b] = row(v, 0.02 + (0.96 * j) / n);
    const stake = pick(grown * room(j, 1.05, 2, eye));
    if (stake) flick(stake.dark, a, b + 0.06, a + 0.06 * (speck(seed + i, j) - 0.5), b - 1.3, 0.4 * eye.pen);
    if (j === n) continue;
    const [c, d] = row(v, 0.02 + (0.96 * (j + 1)) / n);
    const h = 0.9 + 0.3 * speck(j, seed + i);
    pens.line.moveTo(a, b - 0.5);
    pens.line.quadraticCurveTo(mix(a, c, 0.25), b - h * 1.15, mix(a, c, 0.5), b - 0.62);
    pens.line.quadraticCurveTo(mix(a, c, 0.75), d - h, c, d - 0.5);
    lash(pens.dark, a + 0.2, b - 0.2, c, d - 0.24, 0.5 * eye.pen, -0.1);
  }
}

// Furrows, with short strokes where the earth falls off towards us.
function furrows(pick, plot, v, i, grown, eye) {
  const { long, row, seed } = plot;
  const end = turned(plot, i);
  if (!end) return straws(pick, plot, v, i, grown, eye);
  const pens = pick(grown);
  if (!pens) return;
  const [from, to] = [0.05 * speck(seed, i), end - 0.05 * speck(i, seed)];
  const all = [];
  for (let j = 0; j <= 6; j++) {
    const [a, b] = row(v, mix(from, to, j / 6));
    all.push(a, b + 0.05 * Math.sin(j * 2.1 + i + seed));
  }
  swell(pens.dark, all, 0.72 * eye.pen, { taper: 0.6 });
  rungs(long, 1.9, eye, (t, much, u) => {
    const k = speck(seed + i, u);
    const young = pick(grown * much);
    if (!young || t < from || t > to || k < 0.2) return;
    const [a, b] = row(v, t);
    dash(young.line, a, b, a - 0.16, b + 0.24 + 0.24 * k);
  });
}

// Fruit trees in a square.
function crowns(pick, plot, v, i, grown, eye) {
  const pens = i % (2 * plot.large) === 0 && pick(grown);
  if (pens) for (const tree of planted(plot, v, i)) crown(pens, tree, eye);
}

function crown({ line, dark, cover }, [x, y, h, own], eye) {
  const [wide, high, cy] = [h * 0.37, h * 0.35, y - h * 0.62];
  cover.moveTo(x + wide, cy);
  cover.ellipse(x, cy, wide, high, 0, 0, TAU);
  flick(dark, x, y + 0.05, x, cy, 0.5 * eye.pen);
  // Its edge goes in and out, if only a little.
  scallops(line, around(x, cy, wide * 0.88, high * 0.86, 8, own, 0.5), 0.6);
  lash(dark, x + wide * 0.62, cy - high * 0.6, x - wide * 0.1, cy + high * 0.86, 0.6 * eye.pen, 0.34);
  const near = eye.see(h, 4, 7);
  if (near) for (let i = 0; i < 6; i++) {
    const [u, v] = [1.5 * speck(own, 30 + i) - 0.6, 1.4 * speck(30 + i, own) - 0.6];
    if (u * u + v * v < 0.8) lash(dark, x + (u - 0.18) * wide, cy + v * high, x + (u + 0.2) * wide, cy + (v + 0.04) * high, 0.34 * eye.pen * near, -0.4);
  }
  lash(dark, x - 0.1, y + 0.08, x + wide * 2.2, y + 0.04, 0.32 * eye.pen);
}

// Sheaves that lean together, and the stalks that are left.
function sheaves(pick, plot, v, i, grown, eye) {
  if (i % 2) return straws(pick, plot, v, i, grown, eye);
  for (const o of stooks(plot, v, i)) sheaf(pick(grown)?.dark, o, eye);
}

function sheaf(dark, [x, y, h], eye) {
  if (!dark) return;
  for (const s of [-1, 1]) lash(dark, x + s * h * 0.42, y, x - s * h * 0.34, y - h, 0.55 * eye.pen, s * 0.1);
  flick(dark, x, y, x, y - h * 1.04, 0.5 * eye.pen);
  lash(dark, x, y + 0.08, x + h * 1.05, y + 0.04, 0.3 * eye.pen);
}

function straws(pick, { long, row, seed }, v, i, grown, eye) {
  rungs(long, 2.4, eye, (t, much, u) => {
    const k = speck(seed + i, u);
    const pens = pick(grown * much);
    if (k < 0.3 || !pens) return;
    const [a, b] = row(v, t);
    flick(pens.dark, a, b, a + 0.1 * (k - 0.5), b - 0.16 - 0.2 * k, 0.4 * eye.pen);
  });
}

// Pumpkins, large and small, on a line that winds.
function gourds(pick, { long, row, seed }, v, i, grown, eye) {
  const pens = pick(grown);
  if (!pens) return;
  const { line, dark } = pens;
  const n = Math.round(long / 0.8);
  line.moveTo(...row(v, 0));
  for (let j = 0; j < n; j++) {
    const [[a, b], [c, d]] = [row(v, j / n), row(v, (j + 1) / n)];
    const k = speck(seed + i, j);
    line.bezierCurveTo(a + 0.25, b - 0.5 * k, c - 0.3, d + 0.4 * (1 - k), c, d);
  }
  for (let j = 0; j < 2 * n; j++) {
    const own = seed + i * 23 + j;
    if (speck(own, 2) >= 0.34) continue;
    const [a, b] = row(v, (j + 0.5 + 0.4 * (speck(own, 1) - 0.5)) / (2 * n));
    const s = 0.2 + 0.17 * speck(own, 3);
    line.moveTo(a + s, b - 0.1);
    line.ellipse(a, b - 0.1, s, s * 0.8, 0, 0, TAU);
    lash(dark, a + s * 0.5, b - 0.1 - s * 0.6, a - s * 0.1, b - 0.1 + s * 0.8, 0.6 * eye.pen, 0.34);
  }
}

// Sheep: a white back, a dark face, and a little shade below.
function fleeces(pick, plot, v, i, grown, eye) {
  const pens = pick(1);
  for (const [x, y, h, way, own] of flock(plot, v, i)) {
    const [cy, wide, high] = [y - h * 0.52, h * 0.52, h * 0.36];
    for (const path of [pens.cover, pens.line]) scallops(path, around(x, cy, wide, high, 7, own, 0.1), 0.3);
    lash(pens.dark, x + way * wide * 0.8, cy - high * 0.5, x + way * wide * 1.5, cy + high * 0.7, h * 0.26 + 0.1 * eye.pen);
    for (const s of [-0.55, 0.5]) flick(pens.dark, x + s * wide, cy + high * 0.8, x + s * wide, y, 0.5 * eye.pen);
    lash(pens.dark, x - wide * 0.6, y + 0.02, x + wide * 2, y + 0.02, 0.36 * eye.pen);
  }
  straws(pick, plot, v, i + 50, grown, eye);
}

// Hops: tall poles, green up to the top.
function bines(pick, plot, v, i, grown, eye) {
  for (const [j, [x, y, h, own]] of poles(plot, v, i).entries()) {
    const pens = pick(grown * room(j, 1.25, 2.9, eye));
    if (!pens) continue;
    const { line, dark, cover } = pens;
    const wide = 0.34;
    for (const path of [cover, line]) {
      path.moveTo(x - wide * 0.7, y - 0.1);
      path.bezierCurveTo(x - wide * 1.5, y - h * 0.4, x - wide * 0.8, y - h * (0.96 + 0.08 * speck(own, 1)), x, y - h);
      path.bezierCurveTo(x + wide * 0.9, y - h * 0.94, x + wide * 1.5, y - h * 0.34, x + wide * 0.7, y - 0.1);
    }
    flick(dark, x, y - h * 0.9, x + 0.04, y - h * 1.14, 0.4 * eye.pen);
    lash(dark, x + wide * 0.62, y - h * 0.75, x + wide * 0.5, y - 0.1, 0.34 * eye.pen, -0.06);
    if (eye.see(h, 7, 7.1)) for (const t of [0.3, 0.52]) lash(dark, x - wide * 0.2, y - h * (t + 0.05), x + wide * 0.7, y - h * t, 0.3 * eye.pen, -0.2);
    lash(dark, x, y + 0.08, x + 1.2, y + 0.05, 0.3 * eye.pen);
  }
}

// What is around a plot, from afar. The lower and the right side are the dark ones.
function bushes(pick, plot, [u, v], [s, t], eye) {
  const [low, trees] = planned(plot, [u, v], [s, t]);
  const heavy = v === 1 || u === 1 ? 1 : 0.5;
  low.forEach(({ x, y, half: w, high: h }, i) => {
    const pens = pick(room(i, 1.2, 1.6, eye));
    if (!pens) return;
    for (const path of [pens.cover, pens.line]) {
      path.moveTo(x - w, y);
      path.bezierCurveTo(x - w * 1.2, y - h * 1.2, x + w * 0.9, y - h * 1.35, x + w, y);
    }
    lash(pens.dark, x + w * 0.5, y - h * 0.85, x + w * 0.4, y + 0.04, 0.6 * eye.pen * heavy, -0.3);
    lash(pens.dark, x - w, y + 0.03, x + w * 1.3, y + 0.05, 0.5 * eye.pen * heavy);
  });
  for (const tree of trees) crown(pick(1), tree, eye);
}

function pales(pick, plot, [u, v], [s, t], eye) {
  const { posts, open } = staked(plot, [u, v], [s, t]);
  const heavy = v === 1 || u === 1 ? 1 : 0.7;
  const both = eye.see(0.3, 0.9, 1.5);
  posts.forEach(({ x, y, h, lean }, i) => {
    const post = pick(room(i, 1.1, 2.2, eye));
    if (post) flick(post.dark, x, y + 0.05, x + lean, y - h * 1.3, 0.66 * eye.pen * heavy);
    if (!i || i === open + 1) return;
    const q = posts[i - 1];
    for (const [up, much] of [[0.7, 1], [0.34, both]]) {
      const rail = pick(much)?.line;
      rail?.moveTo(q.x, q.y - up * q.h);
      rail?.quadraticCurveTo((q.x + x) / 2, (q.y + y) / 2 - up * h + 0.08, x, y - up * h);
    }
  });
}

function stoneRow(pick, { seed, at }, [u, v], [s, t], eye) {
  const [[ax, ay], [bx, by]] = [at(u, v), at(s, t)];
  const long = Math.hypot(bx - ax, by - ay);
  const heavy = v === 1 || u === 1 ? 1 : 0.6;
  const own = seed + 31 * v + 77 * u + 5 * t;
  const top = [];
  for (let i = 0; i <= 8; i++) top.push(mix(ax, bx, i / 8) + (u === s ? 0.16 : 0), mix(ay, by, i / 8) - (u === s ? 0.5 : 0.58) - 0.06 * Math.sin(i * 1.9 + own));
  swell(pick(1).dark, top, 0.62 * eye.pen * heavy, { taper: 0.5 });
  if (u !== s) dash(pick(1).line, ax, ay, bx, by);
  rungs(long, u === s ? 1.6 : 2, eye, (k, much, w) => {
    const line = pick(much)?.line;
    if (!line) return;
    const [a, b, luck] = [mix(ax, bx, k), mix(ay, by, k), speck(own, w)];
    if (u === s) dash(line, a - 0.17, b - 0.45, a + 0.17, b - 0.48 + 0.06 * luck);
    else dash(line, a, b - (luck < 0.5 ? 0 : 0.28), a, b - (luck < 0.5 ? 0.3 : 0.58));
  });
}

function blooms(pick, plot, from, to, eye) {
  const { dark } = pick(1);
  for (const { x, y, own, what } of wayward(plot, from, to)) {
    if (what > 0.68) continue;
    const h = 0.34 + 0.3 * speck(own, 1);
    for (const s of [-1, 1]) flick(dark, x + 0.08 * s, y, x + s * 0.3 * h + 0.06, y - h, 0.5 * eye.pen);
  }
}

// Hides what stands behind a row of plants, up to so high.
function hideBehind(ctx, { near, row }, v, high, end, pal) {
  ink(ctx, pal.land, near, () => {
    const line = [];
    for (let i = 0; i <= 12; i++) line.push(...row(v, (end * i) / 12));
    for (let i = 12; i >= 0; i--) {
      const [a, b] = row(v, (end * i) / 12);
      line.push(a, b - high((end * i) / 12));
    }
    trace(ctx, line);
  });
}

// Here and there somebody has begun to cut the wheat: how much of a row still stands.
const reaped = ({ last, luck }, i) => (luck(1) < 0.45 && i > last * (0.2 + 0.5 * luck(4)) ? 0.5 + 0.4 * luck(5) - 0.2 * (i / last) : 1);

// Behind those who cut it the wheat is bound, and stands in sheaves to dry.
function bound(plot, v, i) {
  const { seed, long, row } = plot;
  const from = reaped(plot, i) + 0.3;
  if (i % 3 || from > 0.95) return [];
  const n = Math.max(1, Math.round(((0.97 - from) * long) / 1.5));
  return Array.from({ length: n }, (_, j) => {
    const own = seed + i * 29 + j;
    const [a, b] = row(v, mix(from, 0.97, (j + 0.25 + 0.5 * speck(own, 4)) / n));
    return [a, b + 0.05, 1.05 + 0.2 * speck(own, 5), own];
  });
}

// Wheat, so thick that of most rows one sees only the ears.
function wheat(ctx, plot, v, i, pal, eye) {
  const { seed, long, near, row, last, luck } = plot;
  const cut = reaped(plot, i);
  // It has to look thick long before one can tell an ear from the next.
  const large = eye.see(0.3, 2.2, 4.4);
  if (cut < 1) straw(ctx, plot, v, i, cut + 0.03, pal, eye);
  const gust = (t) => Math.sin(t * long * 0.8 - i * 0.35 + seed);
  const spot = (t, up, k) => {
    const [a, b] = row(v, t);
    return [a + (0.1 + 0.1 * gust(t + 0.1)) * up * up + 0.07 * (k - 0.5), b - (0.9 + 0.08 * gust(t)) * up * (0.92 + 0.16 * k)];
  };
  hideBehind(ctx, plot, v, (t) => 0.72 + 0.08 * gust(t), cut, pal);
  // Each row begins somewhere else, or they would stand like soldiers.
  const ears = [];
  const first = 0.4 * speck(seed + 3, i);
  rungs(long * cut, mix(1.2, 2.2, large), eye, (t, much, u) => {
    if (u + first < long * cut) ears.push([(u + first) / long, much, speck(u, seed + i)]);
  });
  // Only of the last row does one see the stalks down to the ground.
  const from = i < last ? 0.42 : 0.02;
  scratch(ctx, pal.soft, near * (i < last ? 0.7 * eye.see(0.3, 2.6, 6) : 0.7), eye, () => {
    for (const [t, much, k] of ears) {
      if (k > 0.75 && i < last) continue;
      const [[a, b], [c, d]] = [spot(t, from, k), spot(t, 0.75, k)];
      dash(ctx, c + (a - c) * much, d + (b - d) * much, c, d);
    }
  });
  // From afar each of them is one touch of the pen.
  ink(ctx, pal.soft, near * (1 - large), () => {
    for (const [t, much, k] of ears) if (much > 0.05) flick(ctx, ...spot(t, 1, k), ...spot(t, mix(1, 0.3, much), k), 1.1 * eye.px * much);
  });
  // An ear is as wide as three lines of the finest pen, or two from afar.
  const wide = Math.min(0.03, eye.px * 0.42);
  const thick = eye.see(0.03, 0.33, 0.6);
  const ear = (t, much, k, e) => {
    const [[a, b], [c, d]] = [spot(t, 0.72, k), spot(t, 1, k)];
    bow(ctx, [a, b], [(a + c) / 2 + 0.055 + e * wide * 2, (b + d) / 2], [c + 0.05, d], much);
  };
  scratch(ctx, pal.soft, near, eye, () => {
    for (const [t, much, k] of ears) {
      for (const e of [-1, 1]) ear(t, much, k, e * (0.5 + 0.5 * thick));
    }
  });
  scratch(ctx, pal.soft, near * thick, eye, () => {
    for (const [t, much, k] of ears) ear(t, much, k, 0);
  });
  const awns = eye.see(0.1, 1, 2);
  scratch(ctx, pal.soft, 0.8 * near * awns, eye, () => {
    for (const [t, much, k] of ears) {
      const [c, d] = spot(t, 0.72 + 0.28 * much, k);
      for (const n of [0.02, 0.16]) dash(ctx, c + 0.02 * much, d + 0.06 * much, c + n * much, d - 0.14 * much);
    }
  });
  if (luck(2) < 0.4) ink(ctx, pal.red, near * eye.see(0.09, 0.9), () => {
    // Poppies.
    const [a, b] = spot(cut * speck(seed, i + 9), 0.95, 0.5);
    ctx.moveTo(a + 0.07, b);
    ctx.ellipse(a, b, 0.075, 0.05, 0, 0, TAU);
  });
  for (const [a, b, h, own] of bound(plot, v, i)) stook(ctx, a, b, h, own, near, pal, eye);
  if (cut === 1 || i !== Math.round(last * (0.72 + 0.2 * luck(6)))) return;
  // At noon they sleep in the shade, and some have gone home.
  const [who, much, stoop] = [['reaper', 1.1, -1], ['picker', 1.05, -1], ['sleeper', 1.1, 1], ['basket', 0.5, 1], ['fork', 1.2, 1]][Math.floor(7 * luck(3))] ?? [];
  if (who) put(ctx, who, ...row(v, cut + 0.13 + 0.12 * luck(7)), pal, eye, { size: much, turn: stoop });
}

// Short stalks, from some way along a row to its end.
function straw(ctx, { seed, long, near, row }, v, i, from, pal, eye) {
  const large = eye.see(0.3, 2.2, 4.4);
  scratch(ctx, pal.soft, 0.9 * near, eye, () => rungs(long * (1 - from), mix(1.7, 2.6, large), eye, (t, much, u) => {
    const k = speck(seed + i, u);
    const [a, b] = row(v, from + t * (1 - from));
    if (k > 0.15) dash(ctx, a, b + 0.02, a + 0.08 * (k - 0.4), b + 0.02 - (0.1 + 0.14 * k) * mix(1.7, 1, large) * much);
  }));
}

// Heads of cabbage in a line.
function cabbages(ctx, plot, v, i, pal, eye) {
  const { seed, long, near, row, luck, last } = plot;
  const n = Math.round(long / 0.8);
  for (let j = 0; j < n; j++) {
    const k = speck(seed + i, j);
    // Somebody has had one for supper.
    if (k < 0.06) continue;
    const [a, b] = row(v, (j + 0.5 + 0.2 * (k - 0.5)) / n);
    if (eye.near(a, b, 1)) cabbage(ctx, a, b + 0.08, 0.29 + 0.07 * speck(j, seed + i), seed + j * 7 + i, near, pal, eye);
  }
  if (i !== Math.round(last * 0.5)) return;
  if (luck(1) < 0.25) put(ctx, 'digger', ...row(v, 0.3 + 0.4 * luck(2)), pal, eye, { size: 1.1, turn: luck(3) < 0.5 ? 1 : -1 });
  const scare = guarded(plot);
  if (scare) crowed(ctx, ...scare, seed, pal, eye);
}

function cabbage(ctx, x, y, r, seed, near, pal, eye) {
  const fine = eye.see(r, 3.4, 6);
  const [cx, cy] = [x, y - r * 0.66];
  const rim = around(cx, cy + r * 0.12, r * 1.3, r * 0.82, 7, seed, 0.3);
  ink(ctx, pal.land, near, () => scallops(ctx, rim, 0.4));
  ink(ctx, pal.shade, near, () => {
    ctx.moveTo(cx + r * 0.62, cy - r * 0.55);
    ctx.bezierCurveTo(cx + r * 0.8, cy + r * 0.3, cx + r * 0.1, cy + r * 0.6, cx - r * 0.7, cy + r * 0.6);
    ctx.bezierCurveTo(cx, cy + r * 1.15, cx + r * 1.5, cy + r * 0.95, cx + r * 1.4, cy);
    ctx.quadraticCurveTo(cx + r * 1.2, cy - r * 0.5, cx + r * 0.62, cy - r * 0.55);
  });
  scratch(ctx, pal.soft, near, eye, () => {
    for (let n = 0; n < 3; n++) dash(ctx, x - r * 0.2, y + 0.03 + 0.04 * n, x + r * (1.4 + 0.6 * speck(seed, n)), y + 0.03 + 0.04 * n);
    scallops(ctx, rim, 0.4);
    // The heart, with one leaf round the other.
    ctx.moveTo(cx + r * 0.72, cy - r * 0.05);
    ctx.ellipse(cx, cy - r * 0.05, r * 0.72, r * 0.62, 0, 0, TAU);
    // Its lower edge is drawn twice.
    for (const n of [2, 3, 4]) {
      const [[p, q], [u, w]] = [rim[n], rim[(n + 1) % 7]];
      ctx.moveTo(p, q);
      ctx.quadraticCurveTo((p + u) / 2 + (w - q) * 0.4 - 0.4 * eye.px, (q + w) / 2 - (u - p) * 0.4 - 0.4 * eye.px, u, w);
    }
    if (!fine) return;
    bow(ctx, [cx - r * 0.34, cy - r * 0.58], [cx + r * 0.42, cy - r * 0.5], [cx + r * 0.2, cy + r * 0.52], fine);
    bow(ctx, [cx - r * 0.66, cy - r * 0.2], [cx - r * 0.1, cy - r * 0.55], [cx + r * 0.3, cy], fine);
    for (const [p, q] of rim) {
      const [dx, dy] = [p - cx, q - cy];
      dash(ctx, cx + dx * 0.62, cy + dy * 0.66, cx + dx * mix(0.62, 1.04, fine), cy + dy * mix(0.66, 1.04, fine));
    }
    for (let n = 0; n < 4; n++) dash(ctx, cx + r * (0.36 + 0.08 * n), cy - r * (0.3 - 0.13 * n), cx + r * (0.36 + 0.08 * n + (0.26 - 0.06 * n) * fine), cy - r * (0.3 - 0.13 * n - (0.1 + 0.02 * n) * fine));
  });
}

// Vines on stakes, with a rope from one to the next.
function vines(ctx, plot, v, i, pal, eye) {
  const { seed, long, near, row, luck, last } = plot;
  if (i % 2) return;
  const n = Math.round(long / 1.05);
  const stakes = Array.from({ length: n + 1 }, (_, j) => row(v, 0.02 + (0.96 * j) / n));
  scratch(ctx, pal.soft, near, eye, () => stakes.forEach(([a, b], j) => {
    if (j) ctx.quadraticCurveTo((stakes[j - 1][0] + a) / 2, (stakes[j - 1][1] + b) / 2 - 0.86, a, b - 0.98);
    else ctx.moveTo(a, b - 0.98);
    for (let m = 0; m < 3; m++) {
      ctx.moveTo(a + 0.02, b + 0.03 + 0.05 * m);
      ctx.lineTo(a + 0.3 + 0.4 * speck(j, m + i), b + 0.03 + 0.05 * m);
      ctx.moveTo(a, b - 0.98);
    }
  }));
  ink(ctx, pal.ink, near, () => stakes.forEach(([a, b], j) => {
    const k = speck(seed + i, j);
    flick(ctx, a, b + 0.04, a + 0.06 * (k - 0.5), b - 1.16 - 0.1 * k, 0.07);
    swell(ctx, [a - 0.12, b + 0.02, a - 0.02, b - 0.2, a - 0.13, b - 0.42, a + 0.06, b - 0.64], Math.max(0.075, eye.px * 0.6), { taper: 0.4 });
  }));
  const many = Math.round(1.5 * n);
  const leaves = Array.from({ length: many }, (_, j) => {
    const own = seed + i * 31 + j;
    const k = speck(own, 1);
    const [x, b] = row(v, 0.02 + (0.96 * (j + 0.5 + 0.3 * (k - 0.5))) / many);
    return { x, y: b - 0.4 - 0.12 * speck(own, 2), half: 0.4 + 0.12 * k, high: 0.44 + 0.18 * speck(own, 3), seed: own };
  });
  thicket(ctx, leaves, near, pal, eye);
  grapes(ctx, leaves.filter((o) => speck(o.seed, 4) < 0.4), near, pal, eye);
  if (i === last / 2 && luck(1) < 0.35) put(ctx, 'picker', ...row(v + 0.14, 0.25 + 0.5 * luck(2)), pal, eye, { size: 1.1 });
}

function grapes(ctx, all, near, pal, eye) {
  ink(ctx, pal.ink, eye.see(0.3, 4, 7) * near, () => all.forEach(({ x, y }) => {
    for (let n = 0; n < 8; n++) {
      const [line, k] = n < 3 ? [0, n - 1] : n < 6 ? [1, n - 4.5] : [2, n - 6.5];
      const [a, b] = [x + 0.08 + k * 0.07, y + 0.02 + line * 0.07];
      ctx.moveTo(a + 0.034, b);
      ctx.arc(a, b, 0.034, 0, TAU);
    }
  }));
}

// On some fields a team is still at work, and in front of it there is stubble: the
// row it is in, and how far a row has been turned over.
const teamAt = ({ last, luck }) => (luck(1) < 0.34 ? Math.round(last * 0.6) : Infinity);
const turned = (plot, i) => (i < teamAt(plot) ? 1 : i === teamAt(plot) ? 0.42 : 0);

// Earth that has been turned over in long ridges.
function plowed(ctx, plot, v, i, pal, eye) {
  const { seed, long, row, last, luck } = plot;
  const [team, end] = [teamAt(plot), turned(plot, i)];
  if (end < 1) straw(ctx, plot, v, i, end, pal, eye);
  if (end) ridge(ctx, plot, v, i, end, pal, eye);
  if (i === team) {
    // The plow is in his hands, and close behind the horse.
    for (const [name, off, size] of [['plowman', -1.05, 1.1], ['pulls', 1.9, 1.15], ['plow', 0, 1.1]]) put(ctx, name, ...row(v, 0.42 + off / long), pal, eye, { size });
  } else if (i === last - 2 && team > last && luck(2) < 0.3) put(ctx, 'plow', ...row(v, 0.3 + 0.4 * luck(3)), pal, eye, { size: 1.05 });
  if (i < team && luck(4) < 0.6 && speck(seed + i, 77) < 0.36) put(ctx, 'crow', ...row(v, 0.1 + 0.8 * speck(i, seed + 5)), pal, eye, { size: 0.55, turn: i % 2 ? 1 : -1, shadow: false });
}

function ridge(ctx, { seed, long, near, row, gap }, v, i, end, pal, eye) {
  // They run out at both ends, where the plow was lifted.
  const high = (t) => 0.3 * gap * Math.min(1, 14 * (t - 0.03 * speck(seed, i)), 14 * (end - t - 0.03 * speck(i, seed)));
  const lump = (u) => 0.03 * Math.sin(u * 5 + i * 3 + seed) + 0.03 * Math.sin(u * 11 + i);
  const crest = [];
  const low = [];
  for (let n = 0; n <= 36; n++) {
    const t = (end * n) / 36;
    const [a, b] = row(v, t);
    crest.push(a, b + lump(t * long));
    low.push(a, b + Math.max(0, high(t)) * (0.9 + 0.5 * Math.sin(t * long * 3.1 + i + seed) * Math.sin(t * long * 1.3)));
  }
  // Each ridge is bright on top, and dark where it falls off towards us.
  ink(ctx, pal.shade, near, () => trace(ctx, [...crest, ...back(low)]));
  scratch(ctx, pal.soft, near, eye, () => {
    rungs(long * end, 1.9, eye, (t, much, u) => {
      const k = speck(seed + i, u);
      const [a, b] = row(v, t * end);
      const deep = high(t * end) * (0.5 + 0.6 * k + 0.35 * Math.sin(u * 2.3 + i * 2 + seed)) * much;
      if (deep > 0.03) dash(ctx, a, b + lump(u), a - 0.4 * deep, b + lump(u) + deep * 1.25);
    });
    // Where the plow has cut deep, the edge is drawn twice.
    for (let j = 0; j < 7; j++) {
      const t = (end * (j + 0.6 * speck(j, seed + i))) / 7;
      const s = Math.min(end, t + 0.08 + 0.1 * speck(seed + i, j));
      const [[a, b], [c, d]] = [row(v, t), row(v, s)];
      for (const e of [0, 0.4]) dash(ctx, a, b + lump(t * long) + e * eye.px, c, d + lump(s * long) + e * eye.px);
    }
    // Clods.
    for (let j = 0; j < 6; j++) {
      const [t, k] = [spread(j + i * 6), speck(seed + j, i)];
      const s = (0.05 + 0.08 * k) * eye.see(0.05 + 0.08 * k, 0.9);
      if (t > end || !s) continue;
      const [a, b] = row(v, t);
      const c = b - 0.24 * gap + 0.16 * gap * speck(j, i + seed);
      trace(ctx, [a - s, c, a - s * 0.7, c - s * 0.9, a + s * 0.1, c - s * 1.2, a + s, c - s * 0.5, a + s * 0.9, c + s * 0.1, a + s * 0.2, c - s * 0.4, a + s * 0.1, c - s * 1.2]);
      dash(ctx, a - s, c, a + s * 0.9, c + s * 0.1);
      dash(ctx, a + s * 0.5, c - s * 0.7, a + s * 0.6, c);
    }
  });
}

// The trees in one row: where each stands, how tall it is, and its own number.
function planted({ seed, long, row, large }, v, i) {
  const n = Math.max(3, Math.round(long / 1.7));
  return Array.from({ length: n }, (_, j) => {
    const own = seed + i * 13 + j;
    return [...row(v, (j + (i % (4 * large) ? 0.72 : 0.32) + 0.2 * (speck(seed + i, j) - 0.5)) / n), 1.75 + 0.4 * speck(own, 2), own];
  });
}

// Fruit trees on every other row, and grass between them.
function orchard(ctx, plot, v, i, pal, eye) {
  const { seed, near, row, large, luck, last } = plot;
  scratch(ctx, pal.soft, near, eye, () => {
    for (let j = 0; j < 7; j++) sprig(ctx, ...row(v, speck(seed + i, j + 40)), 0.2 + 0.16 * speck(j, seed + i), 5, seed + i * 9 + j);
  });
  if (i % (2 * large)) return;
  const trees = planted(plot, v, i);
  fruitTrees(ctx, trees, near, pal, eye);
  if (i !== last / 2) return;
  const [a, b] = trees[Math.floor(trees.length * luck(2))];
  if (luck(1) < 0.4) {
    ladder(ctx, a - 0.85, b + 0.15, a - 0.2, b - 1.25, near, pal, eye);
    put(ctx, 'basket', a + 0.55, b + 0.2, pal, eye, { size: 0.5 });
  }
  if (luck(1) < 0.25) put(ctx, 'picker', a + 1.05, b + 0.2, pal, eye, { size: 1.1, turn: -1 });
}

function ladder(ctx, ax, ay, bx, by, near, pal, eye) {
  const half = 0.13;
  ink(ctx, pal.ink, near, () => {
    for (const s of [-half, half]) lash(ctx, ax + s, ay, bx + s * 0.7, by, 0.06, 0);
  });
  scratch(ctx, pal.ink, near, eye, () => {
    for (let i = 1; i < 8; i++) {
      const [x, y] = [mix(ax, bx, i / 8), mix(ay, by, i / 8)];
      dash(ctx, x - half, y, x + half * 0.9, y - 0.02);
    }
  });
}

function fruitTrees(ctx, all, near, pal, eye) {
  all = all.filter(([x, y]) => eye.near(x, y - 1, 2));
  if (!all.length) return;
  scratch(ctx, pal.soft, near, eye, () => all.forEach(([x, y, , own]) => {
    for (let n = 0; n < 6; n++) dash(ctx, x - 0.1 + 0.08 * n, y + 0.02 + 0.055 * n, x + 0.55 + 0.6 * speck(own, n), y + 0.02 + 0.055 * n);
  }));
  ink(ctx, pal.ink, near, () => all.forEach(([x, y, h, own]) => {
    const bend = 0.12 * (speck(own, 8) - 0.5);
    swell(ctx, [x, y + 0.05, x + bend, y - h * 0.2, x, y - h * 0.45], 0.15, { taper: 0.4, from: 0.5 });
    flick(ctx, x + bend, y - h * 0.24, x - 0.26, y - h * 0.44, 0.08, 0.1);
    flick(ctx, x + bend, y - h * 0.28, x + 0.28, y - h * 0.46, 0.08, -0.1);
  }));
  thicket(ctx, all.map(([x, y, h, own]) => ({ x, y: y - h * 0.34, half: h * 0.36, high: h * 0.66, seed: own, fruit: speck(own, 7) < 0.8 ? 9 : 0 })), near, pal, eye);
}

// Where the sheaves stand in one row, how high they are, and their own numbers.
function stooks({ seed, long, row }, v, i) {
  const n = Math.max(2, Math.round(long / 1.7));
  return Array.from({ length: n }, (_, j) => {
    const own = seed + i * 17 + j;
    const [a, b] = row(v, (j + 0.3 + 0.4 * speck(own, 4)) / n);
    return [a, b + 0.08, 0.95 + 0.2 * speck(own, 5), own];
  }).filter(([, , , own]) => speck(own, 3) >= 0.2);
}

// Cut corn: short stalks, and sheaves that lean together in heaps.
function stubble(ctx, plot, v, i, pal, eye) {
  const { seed, near, row, kind, large, luck, last } = plot;
  straw(ctx, plot, v, i, 0, pal, eye);
  const hay = kind > 0.88;
  if (!hay && i % 2 === 0) for (const [a, b, h, own] of stooks(plot, v, i)) if (eye.near(a, b, 1.5)) stook(ctx, a, b, h, own, near, pal, eye);
  if (hay || i !== last - large) return;
  if (luck(1) < 0.25) {
    // Geese, and the one who minds them.
    for (let j = 0; j < 4; j++) put(ctx, 'goose', ...row(v + 0.1 * speck(j, seed), 0.3 + 0.13 * j), pal, eye, { size: 0.55, turn: speck(seed, j) < 0.3 ? -1 : 1 });
    put(ctx, 'picker', ...row(v, 0.12), pal, eye, { size: 1.05 });
  } else if (luck(1) < 0.45) put(ctx, 'cart', ...row(v + 0.1, 0.45), pal, eye, { size: 1.05, turn: luck(2) < 0.5 ? 1 : -1 });
}

function stook(ctx, x, y, h, seed, near, pal, eye) {
  const lean = 0.05 * (speck(seed, 1) - 0.5);
  const waist = [x + lean, y - h * 0.62];
  ink(ctx, pal.land, near, () => {
    ctx.moveTo(x - h * 0.44, y);
    ctx.quadraticCurveTo(x - h * 0.16, y - h * 0.5, x - h * 0.34, y - h * 0.98);
    ctx.quadraticCurveTo(x, y - h * 1.16, x + h * 0.36, y - h * 0.96);
    ctx.quadraticCurveTo(x + h * 0.16, y - h * 0.5, x + h * 0.46, y);
  });
  ink(ctx, pal.shade, near, () => {
    ctx.moveTo(x + h * 0.04, y);
    ctx.quadraticCurveTo(x + h * 0.06, y - h * 0.5, x + h * 0.1, y - h * 1.02);
    ctx.lineTo(x + h * 0.36, y - h * 0.96);
    ctx.quadraticCurveTo(x + h * 0.16, y - h * 0.5, x + h * 0.46, y);
  });
  // The few bold strokes of it stay until there is room for all the thin ones.
  const fine = eye.see(h, 9, 15);
  ink(ctx, pal.soft, near * (1 - fine), () => sheaf(ctx, [x, y, h], eye));
  scratch(ctx, pal.soft, near * fine, eye, () => {
    for (let n = 0; n < 5; n++) dash(ctx, x + h * 0.1, y + 0.05 * n, x + h * (0.6 + 0.35 * speck(seed, n)), y + 0.05 * n);
  });
  scratch(ctx, pal.soft, near, eye, () => {
    // Stalks, through the rope and out into the ears.
    rungs(h * 0.9, 1.6, eye, (t, much, u) => {
      const k = speck(seed, u);
      const s = 2 * t - 1;
      const [c, d] = [waist[0] + s * h * 0.13, waist[1]];
      const [a, b] = [mix(c, x + s * h * 0.46, much), mix(d, y - 0.04 * k, much)];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(mix(a, c, 0.6), mix(b, d, 0.5), c, d);
      ctx.quadraticCurveTo(c + s * h * 0.05 * much, d - h * 0.14 * much, c + (s * h * 0.2 + 0.03) * much, d - h * (0.36 - 0.1 * s * s + 0.06 * k) * much);
    });
    rungs(h * 0.42, 1.8, eye, (t, much) => dash(ctx, x + h * (0.05 + 0.4 * t), y - 0.02, x + h * (0.05 + 0.4 * t - (0.03 + 0.2 * t) * much), y - 0.02 - h * (0.48 - 0.3 * t) * much));
  });
  ink(ctx, pal.soft, near, () => {
    rungs(h * 0.7, 2.2, eye, (t, much, u) => {
      const s = 2 * t - 1;
      const [a, b] = [waist[0] + s * h * 0.29, waist[1] - h * (0.32 - 0.1 * s * s + 0.05 * speck(u, seed))];
      lash(ctx, a, b, a + (s * 0.1 + 0.03) * much, b - 0.19 * much, 0.05 * much, 0.1 * s);
    });
    swell(ctx, [waist[0] - h * 0.14, waist[1] + 0.02, waist[0], waist[1] + 0.06, waist[0] + h * 0.15, waist[1] + 0.01], 0.07, { taper: 0.3 });
  });
}

// Pumpkins among their large leaves.
function pumpkins(ctx, plot, v, i, pal, eye) {
  const { seed, long, near, row, last } = plot;
  const n = Math.round(long / 0.8);
  scratch(ctx, pal.soft, near, eye, () => {
    for (let j = 0; j < n; j++) {
      const [[a, b], [c, d]] = [row(v, j / n), row(v, (j + 1) / n)];
      const k = speck(seed + i, j);
      ctx.moveTo(a, b);
      ctx.bezierCurveTo(a + 0.25, b - 0.3 * k, c - 0.3, d + 0.2 * (1 - k), c, d);
      if (k < 0.4) continue;
      // The shoots curl.
      ctx.moveTo(a + 0.3, b - 0.1);
      ctx.bezierCurveTo(a + 0.3, b - 0.42, a + 0.54, b - 0.44, a + 0.52, b - 0.28);
      ctx.bezierCurveTo(a + 0.5, b - 0.2, a + 0.41, b - 0.24, a + 0.44, b - 0.31);
    }
  });
  for (let j = 0; j < 2 * n; j++) {
    const own = seed + i * 23 + j;
    const [a, b] = row(v, (j + 0.5 + 0.4 * (speck(own, 1) - 0.5)) / (2 * n));
    const [k, r] = [speck(own, 2), 0.2 + 0.17 * speck(own, 3)];
    if (k > 0.86 || !eye.near(a, b, 1)) continue;
    if (k < 0.34) pumpkin(ctx, a, b + 0.1, r, own, near, pal, eye);
    else broadLeaf(ctx, a, b - 0.02 - 0.24 * speck(own, 5), r, own, near, pal, eye);
  }
  const scare = i === last / 2 && guarded(plot);
  if (scare) crowed(ctx, ...scare, seed, pal, eye);
}

// Where the scarecrow stands, if there is one among what grows here.
function guarded({ crop, kind, row, luck }) {
  const [from, to] = crop === cabbages ? [0.25, 0.45] : crop === pumpkins ? [0, 0.4] : [0, 0];
  return kind < 0.88 && luck(1) >= from && luck(1) < to && row(0, 0.3 + 0.4 * luck(2));
}

// The sheep that graze in one row: where each is, how large, which way it looks,
// and its own number.
function flock({ seed, row, large }, v, i) {
  const all = [];
  for (let j = 0; j < 2 * large; j++) {
    const own = seed + i * 19 + j;
    if (speck(own, 1) < 0.3) continue;
    const [a, b] = row(v, (j + 0.12 + 0.76 * speck(own, 2)) / (2 * large));
    all.push([a, b + 0.3 * (speck(own, 3) - 0.5), speck(own, 4) < 0.2 ? 0.5 : 0.84 + 0.1 * speck(own, 5), speck(own, 6) < 0.5 ? 1 : -1, own]);
  }
  return all;
}

// A meadow that the sheep keep short, with whoever minds them.
function pasture(ctx, plot, v, i, pal, eye) {
  const { seed, near, row, luck, last } = plot;
  scratch(ctx, pal.soft, 0.9 * near, eye, () => {
    for (let j = 0; j < 7; j++) sprig(ctx, ...row(v + 0.3 * (speck(j, seed + i) - 0.5), speck(seed + i, j + 40)), 0.18 + 0.2 * speck(j, seed + i), 5, seed + i * 9 + j);
  });
  for (const [x, y, h, way, own] of flock(plot, v, i)) if (eye.near(x, y, 1.5)) ewe(ctx, x, y, h, way, own, near, pal, eye);
  if (i !== last - 1) return;
  if (luck(1) < 0.34) put(ctx, 'herder', ...row(v, 0.2 + 0.6 * luck(2)), pal, eye, { size: 1.1, turn: luck(3) < 0.5 ? 1 : -1 });
  else if (luck(1) < 0.5) put(ctx, 'sleeper', ...row(v, 0.3 + 0.4 * luck(2)), pal, eye, { size: 1.1 });
}

// A sheep, all wool, with its nose in the grass more often than not.
function ewe(ctx, x, y, h, way, seed, near, pal, eye) {
  const low = speck(seed, 30) < 0.64;
  if (near > 0.5 && stand(ctx, AFIELD[low ? 'grazing' : 'sheep'], x, y, pal, eye, { size: 1.2 * h, turn: way, seed, wide: 2.8 })) return;
  const at = (u, v) => [x + way * u * h, y - v * h];
  const [cx, cy] = at(-0.04, 0.54);
  const rim = around(cx, cy, 0.44 * h, 0.27 * h, 11, seed, 0.16);
  const [hx, hy] = low ? [0.5, 0.26] : [0.52, 0.74];
  const leg = Math.max(0.06 * h, 0.8 * eye.px);
  scratch(ctx, pal.soft, near, eye, () => {
    for (let n = 0; n < 4; n++) dash(ctx, x - 0.3 * h, y + 0.035 * n, x + h * (0.5 + 0.4 * speck(seed, n)), y + 0.035 * n);
  });
  ink(ctx, pal.ink, near, () => {
    for (const [a, b] of [[-0.32, -0.34], [-0.2, -0.18], [0.16, 0.18], [0.27, 0.25]]) swell(ctx, [...at(a, 0.34), ...at(b, 0)], leg, { taper: 0.3 });
  });
  ink(ctx, pal.card, near, () => scallops(ctx, rim, 0.5));
  ink(ctx, pal.shade, near, () => {
    ctx.moveTo(cx + 0.28 * h, cy - 0.2 * h);
    ctx.quadraticCurveTo(cx + 0.2 * h, cy + 0.14 * h, cx - 0.36 * h, cy + 0.12 * h);
    ctx.quadraticCurveTo(cx, cy + 0.4 * h, cx + 0.34 * h, cy + 0.2 * h);
    ctx.quadraticCurveTo(cx + 0.52 * h, cy, cx + 0.28 * h, cy - 0.2 * h);
  });
  scratch(ctx, pal.ink, near, eye, () => {
    scallops(ctx, rim, 0.5);
    // Curls, more of them where the wool is dark.
    const curls = Math.round(4 + 12 * eye.see(h, 9, 26));
    for (let j = 0; j < curls; j++) {
      const [a, far] = [TAU * spread(j), 0.86 * Math.sqrt(speck(seed, 50 + j))];
      const [u, w] = [Math.cos(a) * far, Math.sin(a) * far];
      if (speck(50 + j, seed) > 0.5 + 0.4 * (u + w)) continue;
      const [p, q, k] = [cx + u * 0.4 * h, cy + w * 0.24 * h, 0.06 * h];
      ctx.moveTo(p - k, q);
      ctx.quadraticCurveTo(p, q + 1.6 * k, p + k, q);
    }
  });
  const head = [...at(hx - 0.14, hy + 0.13), ...at(hx - 0.02, hy + 0.15), ...at(hx + 0.13, hy - 0.06), ...at(hx + 0.1, hy - 0.15), ...at(hx, hy - 0.12), ...at(hx - 0.15, hy - 0.02)];
  const face = smooth([...head, head[0], head[1]], 2);
  ink(ctx, tinted(pal.ink, pal.card, 0.8), near, () => {
    trace(ctx, face);
    flick(ctx, ...at(hx - 0.1, hy + 0.1), ...at(hx - 0.24, hy + 0.02), 0.08 * h);
  });
}

// Where the poles of a hop garden stand in one row, how high they are, and their
// own numbers.
function poles({ seed, long, row }, v, i) {
  if (i % 2) return [];
  const n = Math.round(long / 1.25);
  return Array.from({ length: n }, (_, j) => {
    const own = seed + i * 37 + j;
    return [...row(v, (j + 0.5 + 0.16 * (speck(own, 3) - 0.5)) / n), 2.2 + 0.4 * speck(own, 4), own];
  });
}

// Hops climb up their poles, and along the strings from one to the next.
function hops(ctx, plot, v, i, pal, eye) {
  const { near, row, last, luck } = plot;
  // Where somebody picks them, those in front are down already.
  const [a, b] = luck(1) < 0.5 ? row(0.16, 0.24 + 0.5 * luck(2)) : [];
  const all = poles(plot, v, i).filter(([x, y, h]) => !(i > last / 2 && Math.abs(x - a) < 0.68 && y - h < b));
  if (!all.length) return;
  scratch(ctx, pal.soft, near, eye, () => all.forEach(([x, y, h, own], j) => {
    for (let n = 0; n < 4; n++) dash(ctx, x, y + 0.02 + 0.05 * n, x + 0.7 + 0.5 * speck(own, n), y + 0.02 + 0.05 * n);
    if (!j) return;
    const [a, b, g] = all[j - 1];
    for (const sag of [0.12, 0.3]) {
      ctx.moveTo(a, b - g);
      ctx.quadraticCurveTo((a + x) / 2, (b + y - g - h) / 2 + 2 * sag, x, y - h);
    }
  }));
  ink(ctx, pal.ink, near, () => all.forEach(([x, y, h, own]) => flick(ctx, x, y + 0.06, x + 0.05 * (speck(own, 5) - 0.5), y - h * 1.12, 0.1)));
  // A plant goes up each of them, thick below and thin above, and no two sides of it
  // are the same.
  const side = ([x, y, h, own], s, t) => [x + s * (0.15 + 0.3 * (1 - t) ** 0.8 * (1 - 0.5 * Math.max(0, 0.2 - t) / 0.2)) * (0.78 + 0.5 * speck(own + 50 * s, Math.round(t * 20))), y - 0.06 - t * h * 0.98];
  for (const pole of all) {
    const own = pole[3];
    const rim = [];
    for (let j = 0; j <= 8; j++) rim.push(side(pole, -1, j / 8));
    for (let j = 8; j >= 0; j--) rim.push(side(pole, 1, j / 8));
    ink(ctx, pal.land, near, () => trace(ctx, rim.flat()));
    ink(ctx, pal.shade, near, () => {
      const dark = [];
      for (let j = 0; j <= 8; j++) dark.push(...side(pole, 1, j / 8));
      for (let j = 8; j >= 0; j--) dark.push(...side(pole, 0.1 + 0.3 * speck(own, j), j / 8));
      trace(ctx, dark);
    });
    scratch(ctx, pal.soft, near, eye, () => {
      scallops(ctx, rim, 0.62);
      // The dark edge is drawn twice.
      for (let j = 10; j < 17; j++) {
        const [[p, q], [u, w]] = [rim[j], rim[j + 1]];
        ctx.moveTo(p, q);
        ctx.quadraticCurveTo((p + u) / 2 + (w - q) * 0.62 - 0.5 * eye.px, (q + w) / 2 - (u - p) * 0.62, u, w);
      }
      nibs(ctx, Math.min(60, (pole[2] * eye.k * eye.k) / 20), own, (j) => {
        const [t, k] = [spread(j), 1.7 * speck(own, 60 + j) - 0.85];
        return speck(60 + j, own) > 0.4 + 0.5 * k ? null : side(pole, k, t);
      });
    });
  }
  // The hops hang between the leaves like small lanterns.
  const ripe = eye.see(0.16, 1.3, 2.4);
  solid(ctx, pal.card, pal.soft, near * ripe, eye, () => all.forEach(([x, y, h, own]) => {
    for (let j = 0; j < 8; j++) {
      const t = 0.14 + 0.1 * j;
      const [a, b] = [x + (j % 2 ? 1 : -1) * (0.36 - 0.22 * t) * (0.5 + 0.6 * speck(own, 10 + j)), y - h * t];
      ctx.moveTo(a, b - 0.09);
      ctx.bezierCurveTo(a + 0.11, b - 0.07, a + 0.08, b + 0.06, a, b + 0.11);
      ctx.bezierCurveTo(a - 0.08, b + 0.06, a - 0.11, b - 0.07, a, b - 0.09);
    }
  }));
  if (i === last / 2 && luck(1) < 0.5) {
    put(ctx, 'picker', a, b, pal, eye, { size: 1.1, turn: luck(3) < 0.5 ? 1 : -1 });
    if (luck(4) < 0.6) put(ctx, 'basket', a + 0.7, b + 0.12, pal, eye, { size: 0.55 });
  }
}

// A scarecrow, and a crow that is not scared.
function crowed(ctx, x, y, seed, pal, eye) {
  put(ctx, 'scarecrow', x, y, pal, eye, { size: 1.35 });
  put(ctx, 'crow', x + (speck(seed, 31) < 0.5 ? 0.42 : -0.42), y - 1.08, pal, eye, { size: 0.42, shadow: false });
}

function pumpkin(ctx, x, y, r, seed, near, pal, eye) {
  const cy = y - r * 0.68;
  ink(ctx, tinted(pal.red, pal.land, 0.36), near, () => {
    ctx.moveTo(x + r, cy);
    ctx.ellipse(x, cy, r * 1.08, r * 0.74, 0, 0, TAU);
  });
  ink(ctx, pal.shade, near, () => {
    ctx.moveTo(x + r * 0.3, cy - r * 0.7);
    ctx.quadraticCurveTo(x + r * 0.8, cy + r * 0.2, x - r * 0.5, cy + r * 0.66);
    ctx.quadraticCurveTo(x + r * 1.1, cy + r * 1.1, x + r * 1.08, cy);
    ctx.quadraticCurveTo(x + r * 0.95, cy - r * 0.62, x + r * 0.3, cy - r * 0.7);
  });
  scratch(ctx, pal.soft, near, eye, () => {
    for (let n = 0; n < 4; n++) dash(ctx, x, y + 0.03 * n + 0.02, x + r * (1.2 + 0.5 * speck(seed, n)), y + 0.03 * n + 0.02);
    for (const s of [1, 0.66, 0.24]) {
      ctx.moveTo(x + r * 1.08 * s, cy);
      ctx.ellipse(x, cy, r * 1.08 * s, r * 0.74, 0, 0, TAU);
    }
    rungs(r * 0.6, 1.8, eye, (t, much) => dash(ctx, x + r * (0.45 + 0.55 * t), y - r * (0.9 - 0.45 * t), x + r * (0.45 + 0.55 * t - (0.1 + 0.13 * t) * much), y - r * (0.9 - 0.45 * t - 0.7 * (1 - 0.5 * t) * much)));
  });
  ink(ctx, pal.soft, near, () => trace(ctx, [x - r * 0.12, cy - r * 0.6, x, cy - r * 0.95, x + r * 0.24, cy - r * 1.18, x + r * 0.3, cy - r * 1.04, x + r * 0.14, cy - r * 0.9, x + r * 0.12, cy - r * 0.58]));
}

// A leaf as wide as a hat. Its veins come from where the stalk holds it.
function broadLeaf(ctx, x, y, r, seed, near, pal, eye) {
  const rim = around(x, y, r, r * 0.6, 5, seed, 0.5);
  const [sx, sy] = [x + r * 0.3 * (speck(seed, 9) - 0.5), y + r * 0.42];
  ink(ctx, pal.land, near, () => scallops(ctx, rim, 0.46));
  scratch(ctx, pal.soft, near, eye, () => {
    scallops(ctx, rim, 0.46);
    dash(ctx, sx, sy, sx + 0.04, sy + 0.2);
    const veins = eye.see(r, 3, 6);
    if (veins) for (const n of [0, 1, 4]) dash(ctx, sx, sy, mix(sx, rim[n][0], 0.8 * veins), mix(sy, rim[n][1], 0.8 * veins));
  });
}

// So many points on an uneven ring.
const around = (x, y, wide, high, n, seed, uneven = 0.2) => Array.from({ length: n }, (_, i) => {
  const a = ((i + 0.5 * (speck(seed, 21 + i) - 0.5)) / n) * TAU - Math.PI / 2;
  const far = 1 + uneven * (speck(21 + i, seed) - 0.5);
  return [x + Math.cos(a) * wide * far, y + Math.sin(a) * high * far];
});

// Goes round them in arcs, as leaves do at the edge of a bush.
export function scallops(ctx, rim, bulge) {
  rim.forEach(([a, b], i) => {
    const [c, d] = rim[(i + 1) % rim.length];
    if (!i) ctx.moveTo(a, b);
    ctx.quadraticCurveTo((a + c) / 2 + (d - b) * bulge, (b + d) / 2 - (c - a) * bulge, c, d);
  });
}

// Bushes that grow into each other, from the back to the front. Each is a heap
// with a scalloped edge, darker on the side that is turned from the light.
// `fruit` is how many there are.
function thicket(ctx, all, near, pal, eye) {
  const ripe = eye.see(0.1, 0.9, 1.6);
  for (const { x, y, half, high, seed, fruit = 0 } of all) {
    const cy = y - high / 2;
    if (!eye.near(x, cy, half + high)) continue;
    const n = 8 + Math.round((half + high) * 2 + 2 * speck(seed, 20));
    const rim = around(x, cy, half * 0.92, high * 0.46, n, seed, 0.26);
    ink(ctx, pal.land, near, () => trace(ctx, rim.flatMap(([a, b]) => [x + (a - x) * 1.1, cy + (b - cy) * 1.1])));
    ink(ctx, pal.shade, near, () => {
      ctx.moveTo(x + half * 0.36, cy - high * 0.46);
      ctx.bezierCurveTo(x + half * 0.7, cy + high * 0.1, x + half * 0.1, cy + high * 0.4, x - half * 0.7, cy + high * 0.36);
      ctx.bezierCurveTo(x, cy + high * 0.6, x + half * 1.05, cy + high * 0.5, x + half, cy);
      ctx.quadraticCurveTo(x + half * 0.95, cy - high * 0.36, x + half * 0.36, cy - high * 0.46);
    });
    scratch(ctx, pal.soft, near, eye, () => {
      scallops(ctx, rim, 0.6);
      // Where it is dark the pen has gone over the edge again.
      for (let i = 1; i < n * 0.62; i++) {
        const [[a, b], [c, d]] = [rim[i], rim[(i + 1) % n]];
        const [u, v] = [(x - a) / half, (cy - b) / high];
        for (const far of i < n * 0.24 ? [0.35] : [0.35, 0.7]) {
          ctx.moveTo(a, b);
          ctx.quadraticCurveTo((a + c) / 2 + (d - b) * 0.6 + u * far * eye.px, (b + d) / 2 - (c - a) * 0.6 + 1.4 * v * far * eye.px, c, d);
        }
      }
      // Leaves inside, few in the light and many in the shade.
      nibs(ctx, Math.min(120, (half * 2 * high * eye.k * eye.k) / 11), seed, (i) => {
        const [a, far] = [TAU * spread(i), Math.sqrt(speck(seed, 60 + i))];
        const [u, v] = [Math.cos(a) * far, Math.sin(a) * far];
        return speck(60 + i, seed) > 0.26 + 0.55 * (u + v) ? null : [x + u * half * 0.84, cy + v * high * 0.43];
      });
    });
    if (fruit) ink(ctx, pal.red, near * ripe * 0.85, () => {
      for (let i = 0; i < fruit; i++) {
        const [a, far] = [TAU * speck(seed, 80 + i), 0.8 * Math.sqrt(speck(80 + i, seed))];
        const [p, q] = [x + Math.cos(a) * far * half, cy + Math.sin(a) * far * high * 0.46];
        ctx.moveTo(p + 0.05, q);
        ctx.arc(p, q, 0.05, 0, TAU);
      }
    });
  }
}

// Many small leaves, each two bows of the pen. `at` tells where one goes, or
// that there is none.
function nibs(ctx, many, seed, at) {
  for (let i = 0; i < many; i++) {
    const spot = at(i);
    if (!spot) continue;
    const [p, q, s] = [...spot, 0.07 * (0.8 + 0.6 * speck(i, 60 + seed))];
    ctx.moveTo(p - s, q);
    ctx.quadraticCurveTo(p - s * 0.5, q + s * 1.5, p + s * 0.5, q + s * 0.3);
    ctx.quadraticCurveTo(p + s * 1.1, q + s * 1.2, p + s * 1.6, q - s * 0.2);
  }
}

// The bushes of a hedge along one side of a plot, the trees among them, and the
// two ends of a gap for the gate.
function planned({ seed, at }, [u, v], [s, t]) {
  const [[ax, ay], [bx, by]] = [at(u, v), at(s, t)];
  // Bushes are wider than tall, so there are more of them down the sides.
  const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / (u === s ? 0.86 : 1.25)));
  const spot = (i) => [mix(ax, bx, i / n), mix(ay, by, i / n)];
  const open = v === 1 ? Math.floor(n * 0.62) : -1;
  const [low, trees] = [[], []];
  for (let i = 0; i < n; i++) {
    if (i === open) continue;
    const own = seed + 101 * (2 * u + v) + 57 * (s + 2 * t) + i;
    const [x, y] = spot(i + 0.5 + 0.3 * (speck(own, 4) - 0.5));
    const k = speck(own, 1);
    if (speck(own, 5) < 0.07) trees.push([x, y + 0.1, 2, own]);
    else low.push({ x, y: y + 0.12, half: 0.66 + 0.3 * k, high: 0.74 + 0.3 * k + 0.26 * speck(own, 2), seed: own, fruit: speck(own, 3) < 0.16 ? 7 : 0 });
  }
  return [low, trees, open > 0 && [spot(open), spot(open + 1)]];
}

// A hedge of bushes, and a gate in it.
function hedge(ctx, plot, from, to, pal, eye) {
  const { near } = plot;
  const [low, trees, open] = planned(plot, from, to);
  if (open) gate(ctx, ...open, near, pal, eye);
  scratch(ctx, pal.soft, near, eye, () => low.forEach(({ x, y, seed: own }) => {
    for (let j = 0; j < 4; j++) dash(ctx, x - 0.3, y - 0.06 + 0.05 * j, x + 0.5 + 0.35 * speck(own, j), y - 0.06 + 0.05 * j);
  }));
  thicket(ctx, low, near, pal, eye);
  fruitTrees(ctx, trees, near, pal, eye);
}

// Two posts, and between them five bars with one across.
function gate(ctx, [ax, ay], [bx, by], near, pal, eye) {
  if (!eye.near(ax, ay, 2.5)) return;
  const at = (t, up) => [mix(ax, bx, t), mix(ay, by, t) - up];
  const fine = eye.see(0.13, 1.6, 2.6);
  scratch(ctx, pal.ink, near, eye, () => {
    for (const up of [0.14, 0.68]) dash(ctx, ...at(0.1, up), ...at(0.9, up));
    dash(ctx, ...at(0.1, 0.14), ...at(0.9, 0.7));
    for (const t of [0.1, 0.9]) dash(ctx, ...at(t, 0.08), ...at(t, 0.78));
  });
  scratch(ctx, pal.ink, near * fine, eye, () => {
    for (const up of [0.27, 0.4, 0.53]) dash(ctx, ...at(0.1, up), ...at(0.9, up));
    for (const up of [0.14, 0.27, 0.4, 0.53, 0.68]) dash(ctx, ...at(0.1, up + 0.055), ...at(0.9, up + 0.055));
    dash(ctx, ...at(0.14, 0.14), ...at(0.92, 0.68));
    for (const t of [0.14, 0.86]) dash(ctx, ...at(t, 0.08), ...at(t, 0.78));
  });
  for (const t of [0.04, 0.96]) {
    const [a, b] = at(t, 0);
    const line = [a - 0.07, b + 0.03, a - 0.07, b - 0.9, a, b - 0.98, a + 0.07, b - 0.9, a + 0.07, b + 0.03];
    ink(ctx, pal.land, near, () => trace(ctx, line));
    scratch(ctx, pal.ink, near, eye, () => {
      trace(ctx, line);
      dash(ctx, a + 0.07 - 0.4 * eye.px, b + 0.03, a + 0.07 - 0.4 * eye.px, b - 0.9);
    });
  }
}

// Where the posts of a fence are along one side of a plot, and which of them has
// the gate after it.
function staked({ seed, at }, [u, v], [s, t]) {
  const [[ax, ay], [bx, by]] = [at(u, v), at(s, t)];
  const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 1.1));
  const open = v === 1 ? Math.floor(n * 0.62) : -1;
  const posts = Array.from({ length: n + 1 }, (_, i) => {
    const k = speck(seed + 7 * u + 3 * t, i + 5 * v);
    return { x: mix(ax, bx, i / n), y: mix(ay, by, i / n), h: 0.66 + 0.14 * k, lean: 0.1 * (k - 0.5) };
  });
  return { posts, open };
}

// Posts, and two rails that sag between them.
function fence(ctx, plot, [u, v], [s, t], pal, eye) {
  const { seed, near, at } = plot;
  const [[ax, ay], [bx, by]] = [at(u, v), at(s, t)];
  if (!eye.near((ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2 + 2)) return;
  const { posts, open } = staked(plot, [u, v], [s, t]);
  const wide = 0.085;
  const rails = posts.slice(1).flatMap((q, i) => i === open ? [] : [0.32, 0.72].map((up, j) => {
    const p = posts[i];
    // Here and there one has come down.
    const fall = speck(seed + i + 9 * v, j + 4 * u) < 0.08 ? up * q.h * 0.9 : 0;
    return [p.x + p.lean * up, p.y - up * p.h, (p.x + q.x) / 2, (p.y + q.y) / 2 - up * (p.h + q.h) * 0.5 + 0.05 + fall * 0.5, q.x + q.lean * up, q.y - up * q.h + fall];
  }));
  if (open > 0) gate(ctx, [posts[open].x, posts[open].y], [posts[open + 1].x, posts[open + 1].y], near, pal, eye);
  ink(ctx, pal.land, near, () => rails.forEach((rail) => swell(ctx, rail, wide + eye.px, { taper: 0 })));
  for (const e of [0.5, -0.5]) scratch(ctx, pal.ink, near * (e > 0 ? 1 : eye.see(wide, 1, 1.8)), eye, () => rails.forEach((rail) => trace(ctx, rail.map((p, q) => (q % 2 ? p + e * wide : p)))));
  const half = wide * 0.7;
  const close = eye.see(wide, 1, 1.6);
  const outline = ({ x, y, h, lean }) => trace(ctx, [x - half, y, x - half + lean, y - h, x + lean, y - h - 0.05, x + half + lean, y - h, x + half, y]);
  ink(ctx, pal.land, near, () => posts.forEach(outline));
  scratch(ctx, pal.ink, near, eye, () => posts.forEach(outline));
  // Dark on the right, and grass where nobody can mow.
  scratch(ctx, pal.ink, near * close, eye, () => posts.forEach(({ x, y, h, lean }, i) => {
    for (const e of [0.4, 0.8]) dash(ctx, x + half - e * eye.px, y, x + half + lean - e * eye.px, y - h);
    for (let j = 0; j < 3; j++) dash(ctx, x - 0.03, y + 0.03 + 0.04 * j, x + 0.22 + 0.2 * speck(i, j), y + 0.03 + 0.04 * j);
    sprig(ctx, x - 0.05, y + 0.05, 0.26, 5, seed + i + 11 * v + 17 * u);
  }));
}

// A wall of stones without mortar.
function wall(ctx, { seed, near, at }, [u, v], [s, t], pal, eye) {
  const [[ax, ay], [bx, by]] = [at(u, v), at(s, t)];
  const long = Math.hypot(bx - ax, by - ay);
  const fine = near * eye.see(0.3, 2.4, 4.5);
  if (!eye.near((ax + bx) / 2, (ay + by) / 2, long / 2 + 1)) return;
  if (u === s) {
    // Seen along its length: of each stone one sees what the next one leaves.
    const n = Math.round(long / 0.27);
    const caps = Array.from({ length: n + 1 }, (_, i) => ({ x: mix(ax, bx, i / n), y: mix(ay, by, i / n), half: 0.17 + 0.05 * speck(seed + i, u), high: 0.52 + 0.1 * speck(i, seed + u) }));
    const [first, end] = [caps[0], caps[n]];
    const side = (e) => caps.flatMap(({ x, y, half, high }) => [x + e * half, y - high + 0.04]);
    ink(ctx, pal.land, near, () => trace(ctx, [...side(-1), end.x - end.half, end.y, end.x + end.half, end.y, ...back(side(1)), first.x, first.y - first.high]));
    ink(ctx, pal.shade, near, () => trace(ctx, [...side(0.4), end.x + end.half * 0.4, end.y, end.x + end.half, end.y, ...back(side(1))]));
    for (const odd of [0, 1]) scratch(ctx, pal.ink, odd ? fine : near, eye, () => caps.forEach(({ x, y, half, high }, i) => {
      if (i % 2 !== odd) return;
      const next = caps[i + 1];
      const low = next ? next.y - next.high + 0.05 : y;
      trace(ctx, [x - half, low, x - half, y - high + 0.06, x - half * 0.6, y - high, x + half * 0.6, y - high + 0.01, x + half, y - high + 0.08, x + half, low]);
    }));
    return;
  }
  const spot = (k) => [mix(ax, bx, k), mix(ay, by, k)];
  const own = seed + 31 * v + 77 * u + 5 * t;
  if (v < 0) return dryStone(ctx, spot(0), spot(1), own, near, pal, eye);
  gate(ctx, spot(0.58), spot(0.58 + 1.1 / long), near, pal, eye);
  dryStone(ctx, spot(0), spot(0.58), own, near, pal, eye);
  dryStone(ctx, spot(0.58 + 1.1 / long), spot(1), own + 1, near, pal, eye);
}

// A piece of it from the front, in four courses.
function dryStone(ctx, [ax, ay], [bx, by], seed, near, pal, eye) {
  const long = Math.hypot(bx - ax, by - ay);
  const fine = near * eye.see(0.3, 2.4, 4.5);
  const high = (k) => 0.56 + 0.05 * Math.sin(k * long * 1.4 + seed);
  const spot = (k, up) => [mix(ax, bx, k), mix(ay, by, k) - high(k) * up];
  const n = Math.round(long * 4);
  const line = [];
  for (let i = 0; i <= n; i++) line.push(...spot(i / n, 1));
  ink(ctx, pal.land, near, () => trace(ctx, [...line, ...spot(1, 0), ...spot(0, 0)]));
  scratch(ctx, pal.ink, 0.95 * fine, eye, () => {
    for (let c = 0; c < 4; c++) {
      let k = 0;
      const roll = dice(seed + c * 7);
      while (k < 1) {
        const next = Math.min(1, k + (0.22 + 0.24 * roll()) / long);
        const [[a, b], [p, q]] = [spot(k, (c + 0.05) / 4), spot(next, (c + 0.95) / 4)];
        const e = Math.min(0.05, (p - a) * 0.3);
        // Each stone is round at its corners.
        ctx.moveTo(a + e * 0.4, b - 0.02);
        ctx.quadraticCurveTo(a, (b + q) / 2, a + e, q + 0.01);
        ctx.quadraticCurveTo((a + p) / 2, q - 0.015, p - e * 0.5, q + 0.02);
        if (roll() < 0.6) ctx.quadraticCurveTo(p, (b + q) / 2, p - e * 0.5, b - 0.02);
        k = next;
      }
    }
    trace(ctx, [...spot(0, 0), ...spot(0, 1)]);
    trace(ctx, [...spot(1, 0), ...spot(1, 1)]);
    rungs(long, 3, eye, (k, much) => {
      if (speck(k * 9, seed) < 0.6) dash(ctx, ...spot(k, -0.03), spot(k, 0)[0] + 0.3 * much, spot(k, -0.03)[1]);
    });
  });
  ink(ctx, pal.ink, near, () => swell(ctx, line, 0.42 * eye.pen, { taper: 0.5 }));
}

function wayward({ seed, at }, [u, v], [s, t]) {
  const own = seed + 101 * (2 * u + v) + 57 * (s + 2 * t);
  return Array.from({ length: 8 }, (_, i) => {
    const k = (i + speck(own, i)) / 8;
    const [x, y] = at(mix(u, s, k) * 0.97, mix(v, t, k) * (v < t ? 0.8 : 1));
    return { x, y: y + 0.06 * speck(i, own), own: own + i, what: speck(own, 20 + i) };
  });
}

// Where there is none of these, grass, stones and poppies show how far the plow
// has come.
function verge(ctx, plot, from, to, pal, eye) {
  const { near } = plot;
  const all = wayward(plot, from, to).filter(({ x, y }) => eye.near(x, y, 1));
  const stones = all.filter(({ what }) => what > 0.5 && what < 0.68);
  const shape = ({ x, y, own: n }) => {
    const [a, b] = [0.1 + 0.09 * speck(n, 2), 0.08 + 0.09 * speck(n, 3)];
    trace(ctx, [x + 0.16 - a, y, x + 0.16 - a * 0.8, y - b * 0.8, x + 0.16 - a * 0.1, y - b, x + 0.16 + a * 0.7, y - b * 0.7, x + 0.16 + a, y]);
  };
  ink(ctx, pal.land, near, () => stones.forEach(shape));
  scratch(ctx, pal.soft, near, eye, () => all.forEach((o) => {
    if (o.what < 0.62) sprig(ctx, o.x, o.y, 0.24 + 0.24 * speck(o.own, 1), 3 + 4 * eye.see(0.36, 4, 8), o.own);
    if (!stones.includes(o)) return;
    shape(o);
    for (let n = 0; n < 3; n++) dash(ctx, o.x + 0.2 + 0.03 * n, o.y - 0.09 + 0.03 * n, o.x + 0.18 + 0.03 * n, o.y);
  }));
  ink(ctx, pal.red, near * eye.see(0.1, 0.9, 1.6), () => all.forEach(({ x, y, own: n, what }) => {
    if (what > 0.24) return;
    const h = 0.3 + 0.14 * speck(n, 4);
    flick(ctx, x + 0.03, y, x + 0.08, y - h, 0.025);
    ctx.moveTo(x + 0.15, y - h);
    ctx.ellipse(x + 0.08, y - h, 0.07, 0.05, 0, 0, TAU);
  }));
}

// How each of them is drawn from afar.
const BORDERS = new Map([[hedge, bushes], [fence, pales], [wall, stoneRow], [verge, blooms]]);

// What grows where nobody has plowed: always tall and of one kind, with grass
// around its feet.
const WILD = [[oats, nodding], [parsley, umbels], [thistles, burs], [foxgloves, bells], [sunflowers, suns], [hazel, twigs]];
function wild(ctx, { x, y, r, seed, near }, pal, eye) {
  if (!eye.near(x, y - r * 0.3, r)) return;
  const [kind, sketch] = WILD[Math.floor(WILD.length * speck(seed, 11))];
  // The three large ones have been there all along.
  const stems = [[-0.3, -0.35, 1], [0, -0.55, 1], [0.3, -0.35, 1], [-0.17, -0.43, 0.8], [0.14, -0.4, 0.8], [-0.42, -0.21, 0.66], [0.43, -0.24, 0.66]].map(([a, b, size], i) => {
    const [dx, dy] = i < 3 ? [0, 0] : [0.05 * (speck(seed, 40 + i) - 0.5), 0.08 * (speck(seed, 50 + i) - 0.5)];
    return { size, own: seed + 13 * i, at: (t) => [arc(x + r * a * 0.4, x + r * a * 0.5, x + r * (a + dx), t), arc(y, y + r * (b + dy) * 0.6, y + r * (b + dy), t)] };
  });
  ink(ctx, pal.soft, few(near), () => {
    // From afar: their stems, what they bear, and the ground they stand on.
    const young = eye.see(r, 7, 12);
    stems.forEach(({ at, size }, i) => {
      const grown = i < 3 ? 1 : young;
      if (!grown) return;
      flick(ctx, ...at(0), ...at(mix(0.2, 1, grown)), 0.62 * size * eye.pen * grown, 0.06 * Math.sign(at(1)[0] - x));
      if (grown > 0.5) sketch(ctx, at, size * (2 * grown - 1), eye);
    });
    lash(ctx, x - r * 0.24, y + 0.05, x + r * 0.5, y + 0.1, 0.4 * eye.pen);
  });
  if (!near) return;
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = eye.px * 0.49;
  ctx.globalAlpha = near;
  ctx.beginPath();
  for (const { at } of stems.slice(0, 3)) {
    const [[a, b], [c, d], [e, f]] = [at(0), at(0.5), at(1)];
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo(2 * c - (a + e) / 2, 2 * d - (b + f) / 2, e, f);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  scratch(ctx, pal.soft, near, eye, () => rungs(0.45, 2, eye, (t, much, v) => dash(ctx, x - r * 0.12 + 1.8 * v, y + v, x + r * (0.25 + 0.3 * speck(seed, v)) * much, y + v)));
  ink(ctx, pal.soft, near, () => {
    for (const { at } of stems.slice(3)) swell(ctx, [...at(0), ...at(0.35), ...at(0.7), ...at(1)], 0.36 * eye.pen, { taper: 0.4 });
  });
  kind(ctx, stems, near, pal, eye);
  ink(ctx, pal.soft, near, () => {
    blades(ctx, x, y + 0.1, r * 0.2, 9 + 8 * eye.see(r, 60, 100), seed, eye, { root: 1.5 });
  });
  scratch(ctx, pal.soft, near, eye, () => {
    for (let i = 0; i < 4; i++) sprig(ctx, x + r * (speck(seed, 60 + i) - 0.5), y + 0.1 + 0.4 * speck(i, seed), r * 0.09, 6, seed + i);
  });
  const [luck, top] = [speck(seed, 12), stems[1].at(1)];
  if (luck < 0.22) put(ctx, 'finch', top[0] - 0.02, top[1] + 0.04, pal, eye, { size: 0.5, turn: luck < 0.11 ? 1 : -1, shadow: false });
  else if (luck < 0.36) web(ctx, stems[1].at(0.62), stems[2].at(0.86), stems[2].at(0.3), near, pal, eye);
}

// What a stem bears, from afar: grain that hangs down, flat white flowers, burs,
// bells on both sides, heads as round as the sun, or leaves.
function nodding(ctx, at, size, eye) {
  for (let i = 0; i < 4; i++) {
    const [a, b] = at(0.58 + 0.13 * i);
    const s = i % 2 ? 1 : -1;
    flick(ctx, a + s * 0.3 * size, b + 0.2 * size, a, b - 0.06, 0.16 * size + 0.3 * eye.pen, 0.2 * s);
  }
}
function umbels(ctx, at, size, eye) {
  const [[a, b], [c, d]] = [at(1), at(0.78)];
  for (const s of [-1, 0, 1]) flick(ctx, c, d, a + 0.3 * s * size, b + 0.04 * s * s, 0.3 * eye.pen, 0.1 * s);
  lash(ctx, a - 0.44 * size, b + 0.1, a + 0.46 * size, b + 0.08, 0.12 * size + 0.3 * eye.pen, 0.16);
}
function burs(ctx, at, size) {
  const [a, b] = at(1);
  ctx.moveTo(a + 0.17 * size, b);
  ctx.ellipse(a, b, 0.17 * size, 0.18 * size, 0, 0, TAU);
  for (const s of [-1, 0, 1]) flick(ctx, a + 0.05 * s, b - 0.1 * size, a + 0.24 * s * size, b - 0.42 * size, 0.12 * size);
  for (const [t, s] of [[0.3, -1], [0.45, 1], [0.6, -1]]) {
    const [c, d] = at(t);
    flick(ctx, c, d, c + s * 0.42 * size, d - 0.22 * size, 0.14 * size, 0.16 * s);
  }
}
function bells(ctx, at, size) {
  for (let i = 0; i < 6; i++) {
    const [a, b] = at(0.42 + 0.11 * i);
    const s = i % 2 ? 1 : -1;
    flick(ctx, a + s * size * (0.28 - 0.035 * i), b + 0.12 * size, a, b, size * (0.2 - 0.02 * i));
  }
}
function suns(ctx, at, size) {
  const [a, b] = at(1);
  ctx.moveTo(a + 0.18 * size, b);
  ctx.arc(a, b, 0.18 * size, 0, TAU);
  for (let i = 0; i < 9; i++) {
    const [c, s] = [Math.cos((i * TAU) / 9), Math.sin((i * TAU) / 9)];
    flick(ctx, a + c * 0.2 * size, b + s * 0.2 * size, a + c * 0.42 * size, b + s * 0.4 * size, 0.1 * size);
  }
  const [c, d] = at(0.45);
  lash(ctx, c, d, c + 0.4 * size, d - 0.08, 0.14 * size, 0.2);
}
function twigs(ctx, at, size) {
  for (let i = 0; i < 6; i++) {
    const [a, b] = at(0.34 + 0.13 * i);
    const s = i % 2 ? 1 : -1;
    lash(ctx, a, b, a + s * 0.36 * size, b - 0.2 * size, 0.13 * size, 0.14 * s);
  }
}

// Which way a stem points at some height.
const aim = (at, t) => {
  const [[a, b], [c, d]] = [at(t - 0.05), at(t + 0.05)];
  return Math.atan2(d - b, c - a);
};

function oats(ctx, stems, near, pal, eye) {
  scratch(ctx, pal.soft, near, eye, () => stems.forEach(({ at, size, own }) => {
    for (let i = 0; i < 9; i++) {
      const [a, b] = at(0.5 + 0.055 * i);
      const s = (i % 2 ? 1 : -1) * size * (0.34 - 0.03 * i) * (0.8 + 0.4 * speck(own, i));
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a + s * 0.7, b - 0.2 * size, a + s, b + 0.06);
    }
  }));
  ink(ctx, pal.soft, near, () => stems.forEach(({ at, size, own }) => {
    for (let i = 0; i < 9; i++) {
      const [a, b] = at(0.5 + 0.055 * i);
      const s = (i % 2 ? 1 : -1) * size * (0.34 - 0.03 * i) * (0.8 + 0.4 * speck(own, i));
      lash(ctx, a + s, b + 0.04, a + s * 1.06, b + 0.04 + 0.2 * size, 0.075 * size, 0);
    }
    // Long leaves that fold over.
    const [a, b] = at(0.06);
    for (const s of [-1, 1]) swell(ctx, smooth([a, b, a + s * 0.22 * size, b - 0.7 * size, a + s * 0.6 * size, b - 0.85 * size, a + s * 0.8 * size, b - 0.5 * size]), 0.075 * size, { taper: 1, from: 0.3 });
  }));
}

function parsley(ctx, stems, near, pal, eye) {
  const rays = 7;
  const umbel = (x, y, a, size, own, dots) => {
    for (let i = 0; i < rays; i++) {
      const s = (i / (rays - 1)) * 2 - 1;
      const [c, d] = [x + Math.cos(a + s * 1.25) * size * (1 + 0.1 * s * s), y + Math.sin(a + s * 1.25) * size * 0.8];
      if (!dots) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(mix(x, c, 0.5) - 0.04 * s, mix(y, d, 0.6), c, d);
      } else for (let j = 0; j < 4; j++) {
        const [p, q, k] = [c + size * 0.2 * (speck(own + i, j) - 0.5), d - size * 0.2 * speck(j, own + i), 0.045 * size + 0.02];
        ctx.moveTo(p + k, q);
        ctx.lineTo(p, q + k);
        ctx.lineTo(p - k, q);
        ctx.lineTo(p, q - k);
        ctx.lineTo(p + k, q);
      }
    }
  };
  const all = [];
  stems.forEach(({ at, size, own }) => {
    all.push([...at(1), aim(at, 1), 0.36 * size, own]);
    const [[a, b], s] = [at(0.6), own % 2 ? 1 : -1];
    all.push([a + s * 0.36 * size, b - 0.36 * size, -Math.PI / 2 + s * 0.3, 0.2 * size, own + 5, a, b]);
  });
  scratch(ctx, pal.soft, near, eye, () => {
    for (const [x, y, a, size, own, c, d] of all) {
      umbel(x, y, a, size, own, false);
      if (c === undefined) continue;
      ctx.moveTo(c, d);
      ctx.quadraticCurveTo(mix(c, x, 0.8), mix(d, y, 0.3), x, y);
    }
  });
  solid(ctx, pal.card, pal.soft, near, eye, () => all.forEach(([x, y, a, size, own]) => umbel(x, y, a, size * 1.02, own, true)));
}

function thistles(ctx, stems, near, pal, eye) {
  const thorns = [];
  ink(ctx, pal.soft, near, () => stems.forEach(({ at, size, own }) => {
    for (let i = 0; i < 6; i++) {
      const [a, b] = at(0.1 + 0.13 * i);
      const s = i % 2 ? 1 : -1;
      const long = size * (0.52 - 0.06 * i);
      const [c, d] = [a + s * long, b - long * (0.45 + 0.3 * speck(own, i))];
      flick(ctx, a, b, c, d, 0.1 * size, s * 0.16);
      for (const t of [0.3, 0.55, 0.78]) {
        const [p, q] = [mix(a, c, t), mix(b, d, t) - 0.04];
        thorns.push([p, q, p + s * 0.05, q - 0.16 * size * (1.1 - t)], [p, q, p + s * 0.13 * size, q + 0.12 * size * (1.1 - t)]);
      }
    }
  }));
  scratch(ctx, pal.soft, near, eye, () => thorns.forEach((line) => dash(ctx, ...line)));
  for (const { at, size, own } of stems) {
    const [x, y] = at(1);
    const a = 0.15 * size;
    ink(ctx, tinted(pal.red, pal.card, 0.5), near, () => {
      ctx.moveTo(x - a * 0.6, y - a * 0.6);
      ctx.quadraticCurveTo(x - a * 1.5, y - a * 1.7, x - a * 1.3, y - a * 2.5);
      ctx.quadraticCurveTo(x, y - a * 2.1, x + a * 1.3, y - a * 2.5);
      ctx.quadraticCurveTo(x + a * 1.5, y - a * 1.7, x + a * 0.6, y - a * 0.6);
    });
    ink(ctx, pal.land, near, () => {
      ctx.moveTo(x + a, y);
      ctx.ellipse(x, y, a, a * 1.05, 0, 0, TAU);
    });
    scratch(ctx, pal.soft, near, eye, () => {
      ctx.moveTo(x + a, y);
      ctx.ellipse(x, y, a, a * 1.05, 0, 0, TAU);
      for (let i = 0; i < 7; i++) {
        const s = i / 3 - 1;
        dash(ctx, x + s * a * 0.6, y - a * 0.75, x + s * a * 1.4, y - a * (2.3 + 0.4 * speck(own, i)));
      }
      for (const s of [-0.5, 0, 0.5]) {
        dash(ctx, x + s * a - a * 0.42, y - a * 0.6, x + s * a + a * 0.42, y + a * 0.55);
        dash(ctx, x + s * a + a * 0.42, y - a * 0.6, x + s * a - a * 0.42, y + a * 0.55);
      }
    });
  }
}

function foxgloves(ctx, stems, near, pal, eye) {
  const bells = stems.flatMap(({ at, size, own }) => Array.from({ length: 11 }, (_, i) => {
    const t = 0.36 + 0.06 * i;
    const [s, k] = [i % 2 ? 1 : -1, size * (0.27 - 0.02 * i)];
    const [x, y] = at(Math.min(1, t));
    return { x, y, k, a: 0.25 + 0.05 * i + 0.2 * speck(own, i), s };
  }));
  // A bell hangs from its narrow end.
  const bell = ({ x, y, k, a, s }) => {
    const at = (u, v) => [x + s * (u * Math.cos(a) - v * Math.sin(a)) * k, y + (u * Math.sin(a) + v * Math.cos(a)) * k];
    ctx.moveTo(...at(0, -0.12));
    ctx.quadraticCurveTo(...at(0.5, -0.42), ...at(0.95, -0.34));
    ctx.quadraticCurveTo(...at(1.12, -0.2), ...at(1.02, 0.02));
    ctx.quadraticCurveTo(...at(1.16, 0.2), ...at(0.95, 0.34));
    ctx.quadraticCurveTo(...at(0.5, 0.36), ...at(0, 0.12));
    ctx.lineTo(...at(0, -0.12));
  };
  solid(ctx, tinted(pal.red, pal.card, 0.34), pal.soft, near, eye, () => bells.forEach(bell));
  for (const { at, size, own } of stems) for (let i = 0; i < 3; i++) {
    const [x, y] = at(0.04 + 0.08 * i);
    leaf(ctx, x, y, -Math.PI / 2 + (i % 2 ? 1 : -1) * (1 - 0.2 * i), 0.62 * size * (0.8 + 0.4 * speck(own, i)), 0.24 * size, near, pal, eye);
  }
}

function sunflowers(ctx, stems, near, pal, eye) {
  for (const { at, size, own } of stems) {
    for (let i = size < 1 ? 1 : 0; i < 3; i++) {
      const [x, y] = at(0.2 + 0.22 * i);
      const s = (i + own) % 2 ? 1 : -1;
      leaf(ctx, x, y, -Math.PI / 2 + s * (1.15 + 0.4 * speck(own, i)), 0.5 * size, 0.3 * size, near, pal, eye);
    }
    const [x, y] = at(1);
    const [a, turn] = [0.17 * size, aim(at, 1) + Math.PI / 2];
    const petal = (i, wide) => {
      const b = turn + (i / 14) * TAU;
      const [c, s, far] = [Math.cos(b), Math.sin(b), a * (2.1 + 0.3 * speck(own, i))];
      ctx.moveTo(x + c * a * 0.8 - s * a * 0.1, y + s * a * 0.8 + c * a * 0.1);
      ctx.quadraticCurveTo(x + c * a * 1.4 - s * a * wide, y + s * a * 1.4 + c * a * wide, x + c * far, y + s * far * 0.94);
      ctx.quadraticCurveTo(x + c * a * 1.4 + s * a * wide, y + s * a * 1.4 - c * a * wide, x + c * a * 0.8 + s * a * 0.1, y + s * a * 0.8 - c * a * 0.1);
    };
    solid(ctx, pal.card, pal.soft, near, eye, () => {
      for (let i = 0; i < 14; i++) petal(i, 0.4);
    });
    ink(ctx, tinted(pal.soft, pal.card, 0.75), near, () => {
      ctx.moveTo(x + a, y);
      ctx.arc(x, y, a, 0, TAU);
    });
    scratch(ctx, pal.ink, near, eye, () => {
      ctx.moveTo(x + a, y);
      ctx.arc(x, y, a, 0, TAU);
      for (let i = 0; i < 12; i++) {
        const [b, far] = [i * 2.4, a * 0.82 * Math.sqrt(i / 12)];
        dash(ctx, x + Math.cos(b) * far, y + Math.sin(b) * far, x + Math.cos(b) * far + 0.03, y + Math.sin(b) * far + 0.02);
      }
    });
  }
}

function hazel(ctx, stems, near, pal, eye) {
  for (const { at, size, own } of stems) for (let i = 0; i < 9; i++) {
    const [x, y] = at(0.24 + 0.095 * i);
    const s = i === 8 ? 0 : i % 2 ? 1 : -1;
    leaf(ctx, x, y, aim(at, 0.9) + s * (1 + 0.4 * speck(own, i)), size * (0.36 + 0.12 * speck(i, own)), size * 0.21, near, pal, eye);
  }
}

// One leaf, with a rib and a dark half.
function leaf(ctx, x, y, a, long, wide, near, pal, eye) {
  const [c, s] = [Math.cos(a) * long, Math.sin(a) * long];
  const [p, q] = [-Math.sin(a) * wide, Math.cos(a) * wide];
  const [tx, ty] = [x + c, y + s + 0.12 * long];
  const half = (n) => {
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + c * 0.25 + n * p, y + s * 0.25 + n * q, x + c * 0.7 + n * p * 0.8, y + s * 0.7 + n * q * 0.8, tx, ty);
  };
  ink(ctx, pal.land, near, () => {
    half(1);
    ctx.bezierCurveTo(x + c * 0.7 - p * 0.8, y + s * 0.7 - q * 0.8, x + c * 0.25 - p, y + s * 0.25 - q, x, y);
  });
  const fine = eye.see(wide, 3, 6);
  scratch(ctx, pal.soft, near, eye, () => {
    half(1);
    half(-1);
    dash(ctx, x, y, mix(x, tx, 0.85), mix(y, ty, 0.85));
    if (fine) for (let i = 1; i < 5; i++) {
      const [u, v] = [mix(x, tx, 0.18 * i), mix(y, ty, 0.18 * i)];
      const n = q > 0 ? 1 : -1;
      dash(ctx, u, v, u + c * 0.12 + n * p * 0.52 * fine, v + s * 0.12 + n * q * 0.52 * fine);
    }
  });
}

// A web from one stem to the next.
function web(ctx, [ax, ay], [bx, by], [cx, cy], near, pal, eye) {
  const seen = near * eye.see(0.5, 7, 12);
  if (!seen) return;
  const [x, y] = [(ax + bx + cx) / 3, (ay + by + cy) / 3];
  const rays = [[ax, ay], [(ax + bx) / 2, (ay + by) / 2 + 0.04], [bx, by], [(bx + cx) / 2 + 0.05, (by + cy) / 2], [cx, cy], [(ax + cx) / 2, (ay + cy) / 2]];
  scratch(ctx, pal.soft, 0.75 * seen, eye, () => {
    for (const [a, b] of rays) dash(ctx, x, y, a, b);
    for (const t of [0.25, 0.42, 0.6, 0.78]) rays.forEach(([a, b], i) => {
      const [c, d] = rays[(i + 1) % rays.length];
      ctx.moveTo(mix(x, a, t), mix(y, b, t));
      ctx.quadraticCurveTo(mix(x, (a + c) / 2, t * 0.82), mix(y, (b + d) / 2, t * 0.82), mix(x, c, t), mix(y, d, t));
    });
  });
}

// A haystack from up close: hay in layers around a pole. Who sleeps at one that stands
// behind another lies to the right, or the other would hide them: that is what `aside` tells.
function hay(ctx, [[x, y], wide, high], seed, pal, eye, aside = 0) {
  const near = eye.see(3.4, 11, 18);
  if (!near || !eye.near(x, y - 1, 3)) return;
  // How far to the side from -1 to 1, and how far up from 0 to 1.
  const at = (s, t) => [x + s * wide * (1 - t) * (1.7 + 1.1 * t), y + 1 - high * (1 - (1 - t) * (1 - t) + 5.2 * t * (1 - t) + 2.9 * t * t)];
  const luck = (i) => speck(seed, i);
  const [, top] = at(0, 1);
  scratch(ctx, pal.soft, near, eye, () => rungs(0.8, 2.4, eye, (t, much, v) => dash(ctx, x + 0.6 - 2 * t, y + 1.1 + v * 0.8, x + 1.7 * wide + (1.1 - 0.5 * t) * (0.6 + 0.5 * speck(v, seed)) * much, y + 1.04 + v * 0.8)));
  ink(ctx, pal.shade, near, () => {
    const line = [];
    for (let i = 0; i <= 10; i++) line.push(...at(1, i / 10));
    for (let i = 10; i >= 0; i--) line.push(...at(0.36 + 0.1 * Math.sin(i * 1.7 + seed), i / 10));
    trace(ctx, line);
  });
  // The hay hangs down from layer to layer.
  const layers = 6;
  const many = 34 + 60 * eye.see(3.4, 60, 100);
  scratch(ctx, pal.soft, 0.95 * near, eye, () => {
    for (let l = 0; l < layers; l++) for (let i = 0; i < many; i++) {
      const [s, k] = [2 * spread(i) - 1, speck(seed + l, i)];
      const dark = 0.3 + 0.55 * s + 0.14 * Math.sin(s * 9 + l * 2 + seed);
      if (k > dark + 0.24) continue;
      const top = (l + 1 + 0.25 * Math.sin(s * 5 + l + seed)) / layers;
      const [a, b] = at(s, Math.min(1, top * 0.98));
      const [c, d] = at(s * 1.01, Math.max(0, top - (0.09 + 0.13 * speck(i, seed + l)) * Math.min(1, many - i)));
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo((a + c) / 2 + 0.03 * s, (b + d) / 2, c, d);
    }
  });
  strewn(ctx, x, y + 1, wide, seed, near, pal, eye);
  ink(ctx, pal.soft, near, () => {
    // Wisps that stick out.
    for (let i = 0; i < 26; i++) {
      const [s, t] = [i % 2 ? 1 : -1, spread(i >> 1) * 0.94];
      const [a, b] = at(s, t);
      flick(ctx, a - s * 0.03, b - 0.05, a + s * (0.07 + 0.1 * speck(seed, i)), b + 0.16 + 0.12 * speck(i, seed), 0.045, s * 0.1);
    }
    swell(ctx, [x - 0.02, top + 0.2, x + 0.03, top - 0.45], 0.1, { taper: 0.2 });
  });
  // Some are roped, some have a hat, and on some there is only who likes the view.
  if (luck(3) < 0.33) ropes(ctx, at, seed, near, pal, eye);
  else if (luck(3) < 0.72) thatch(ctx, at, seed, near, pal, eye);
  else if (luck(4) < 0.7) put(ctx, luck(4) < 0.5 ? 'crow' : 'stork', x + 0.02, top - 0.44, pal, eye, { size: luck(4) < 0.5 ? 0.55 : 1, turn: luck(5) < 0.5 ? 1 : -1, shadow: false });
  if (luck(1) < 0.24) ladder(ctx, x - 1.7 * wide - 0.35, y + 1.15, at(-1, 0.42)[0] - 0.12, at(-1, 0.48)[1], near, pal, eye);
  else if (luck(1) < 0.34) put(ctx, 'sleeper', x - 0.5 + aside + (1.1 - aside) * luck(4), y + 1.2, pal, eye, { size: 1.1, shadow: false });
  else if (luck(1) < 0.56) put(ctx, 'fork', x + (luck(4) < 0.5 ? -1.05 : 0.95), y + 1.24, pal, eye, { size: 1.25, turn: luck(4) < 0.5 ? 1 : -1, shadow: false });
  if (luck(2) < 0.26) for (let i = 0; i < 3; i++) put(ctx, 'hen', x - 1.5 + 0.75 * i + 0.3 * luck(5 + i), y + 1.4 + 0.2 * luck(8 + i), pal, eye, { size: 0.4, turn: luck(11 + i) < 0.5 ? 1 : -1 });
}

// What has slid down lies around its foot, and no edge of that is straight.
function strewn(ctx, x, y, wide, seed, near, pal, eye) {
  const at = (u) => x + u * wide;
  const heap = Array.from({ length: 10 }, (_, i) => [at(-1.86 + (3.8 * i) / 9 + 0.12 * (speck(seed, i + 30) - 0.5)), y + 0.06 + 0.13 * speck(i + 30, seed)]);
  ink(ctx, pal.land, near, () => trace(ctx, [at(-1.66), y - 0.12, at(-1.9), y, ...heap.flat(), at(1.94), y, at(1.68), y - 0.12]));
  ink(ctx, pal.shade, near, () => trace(ctx, [at(0.7), y - 0.12, ...heap.slice(6).flat(), at(1.94), y, at(1.68), y - 0.12]));
  scratch(ctx, pal.soft, near, eye, () => rungs(3.7, 2, eye, (t, much, v) => {
    const k = speck(seed + 9, v);
    if (k > 0.35 + 0.6 * t) return;
    const a = at(v - 1.85);
    dash(ctx, a, y - 0.1, a + 0.05 * (k - 0.3), y - 0.1 + (0.1 + 0.14 * k) * much);
  }));
  ink(ctx, pal.soft, near, () => {
    for (let i = 1; i < 10; i++) lash(ctx, ...heap[i - 1], ...heap[i], 0.4 * eye.pen, -0.16);
    for (let i = 0; i < 16; i++) {
      const [a, b] = [x + (speck(seed, i + 70) - 0.5) * 4.6, y + 0.12 + 0.36 * speck(i + 70, seed)];
      flick(ctx, a, b, a + 0.2 * (speck(i, seed + 3) - 0.3), b + 0.1 * (speck(i, seed + 4) - 0.6), 0.035);
    }
  });
}

// Ropes over the top with a stone at each end, so that no storm takes it.
function ropes(ctx, at, seed, near, pal, eye) {
  const all = [-0.7, -0.24, 0.26, 0.72].map((s, n) => {
    const line = [];
    const end = 0.3 + 0.16 * speck(seed, 40 + n);
    for (let i = 0; i <= 8; i++) line.push(...at(s, mix(end, 0.96, i / 8)));
    return line;
  });
  const twist = eye.see(0.085, 1.2, 2.2);
  ink(ctx, pal.card, near, () => all.forEach((line) => swell(ctx, line, 0.085, { taper: 0 })));
  scratch(ctx, pal.ink, near, eye, () => all.forEach((line) => {
    for (const e of [-0.042, 0.042]) trace(ctx, line.map((v, i) => (i % 2 ? v : v + e)));
    if (twist) for (let i = 0; i < 24; i++) {
      const [a, b] = down(line, (i + 0.5) / 24);
      dash(ctx, a - 0.04 * twist, b + 0.03 * twist, a + 0.04 * twist, b - 0.03 * twist);
    }
  }));
  const stone = ([a, b], n) => trace(ctx, [a - 0.15, b + 0.06, a - 0.1, b - 0.06, a + 0.03, b - 0.09, a + 0.14, b - 0.02, a + 0.16, b + 0.12, a + 0.06 + 0.04 * speck(seed, n), b + 0.22, a - 0.1, b + 0.19, a - 0.15, b + 0.06]);
  ink(ctx, pal.card, near, () => all.forEach(stone));
  scratch(ctx, pal.ink, near, eye, () => all.forEach((line, n) => {
    const [a, b] = line;
    stone(line, n);
    dash(ctx, a - 0.03, b - 0.08, a - 0.01, b + 0.2);
    for (let i = 0; i < 4; i++) dash(ctx, a + 0.02 + 0.035 * i, b + 0.19 - 0.015 * i, a + 0.06 + 0.025 * i, b + 0.05);
  }));
}

// A hat of straw, that the rain runs off.
function thatch(ctx, at, seed, near, pal, eye) {
  const n = 9;
  const edge = Array.from({ length: n + 1 }, (_, i) => at((2 * i) / n - 1 + (i ? 0.05 : -0.05), 0.6 - 0.05 * speck(seed, 50 + i) - 0.03 * (i % 2)));
  const top = at(0, 1);
  const rim = [];
  for (let i = 1; i < 7; i++) rim.push(at(1.04, mix(0.6, 1, i / 7)));
  const hat = [...edge.flat(), ...rim.flat(), ...top, ...rim.slice().reverse().flatMap(([a, b]) => [2 * top[0] - a, b])];
  ink(ctx, pal.land, near, () => trace(ctx, hat));
  ink(ctx, pal.shade, near, () => trace(ctx, [...edge.slice(6).flat(), ...rim.flat(), ...top, ...at(0.4, 0.8)]));
  scratch(ctx, pal.soft, near, eye, () => rungs(3.4, 2, eye, (t, much, v) => {
    // Straws, all of them from the pole to the edge.
    const [s, k] = [2 * t - 1, speck(seed + 5, v)];
    const from = 0.6 + (0.34 - 0.24 * k) * (k < 0.4 + 0.6 * t ? 1 : 0.24);
    const [a, b] = at(s, from);
    const [c, d] = at(s * 1.02, 0.55 + 0.05 * k);
    dash(ctx, mix(c, a, much), mix(d, b, much), c, d);
  }));
  ink(ctx, pal.soft, near, () => {
    for (let i = 1; i <= n; i++) lash(ctx, ...edge[i - 1], ...edge[i], 0.62 * eye.pen, -0.1);
    // Tied where it meets the pole.
    swell(ctx, [...at(-1, 0.93), top[0], top[1] + 0.24, ...at(1, 0.93)], 0.07, { taper: 0.4 });
  });
}

// A windmill, of stone or of wood, or a small one that turns on a post as a whole.
// Its sails stand still.
export function mill(ctx, { x, y, w, seed }, pal, eye) {
  const near = eye.see(w, 30, 50);
  const m = { x, y, r: w / 2, seed, near, far: few(near), wooden: speck(seed, 1) < 0.5, luck: (i) => speck(seed, i) };
  (m.luck(2) < 0.3 ? postMill : towerMill)(ctx, m, pal, eye);
  const turn = (seed % 90) * (Math.PI / 180);
  sails(ctx, m, turn, pal, eye);
  if (!near) return;
  sailBeams(ctx, m, turn, pal, eye);
  millYard(ctx, m, pal, eye);
}

// The shade on the ground, as it is from afar.
function cast(ctx, { x, y, r, far }, from, pal, eye) {
  ink(ctx, pal.soft, far, () => {
    for (let i = 0; i < 3; i++) lash(ctx, x - r * (0.5 - 0.2 * i), y + 0.1 + 0.34 * i, x + r * (from + 0.5 - 0.14 * i), y + 0.04 + 0.34 * i, (0.6 - 0.12 * i) * eye.pen);
  });
}

function towerMill(ctx, m, pal, eye) {
  const { x, y, r, near, far, luck } = m;
  const { pen } = eye;
  const at = (s, t) => onTower(m, s, t);
  cast(ctx, m, 0.6, pal, eye);
  ink(ctx, pal.ink, far * eye.see(r, 6, 10), () => lash(ctx, x + r * 0.2, y - r * 1.24, x + r * 0.78, y - r * 0.02, 0.4 * pen, 0.03));
  if (near) behindMill(ctx, m, pal, eye);
  const wall = [x - r * 0.42, y, x - r * 0.26, y - r * 1.2, x + r * 0.26, y - r * 1.2, x + r * 0.42, y];
  ink(ctx, pal.card, 1, () => trace(ctx, wall));
  if (far) {
    // The round wall turns from the light, in strokes that follow it.
    ink(ctx, pal.shade, far, () => trace(ctx, [...at(0.3, 0), ...at(1, 0), ...at(1, 1), ...at(0.3, 1)]));
    ink(ctx, pal.ink, far, () => {
      rungs(r * 1.2, 1.7, eye, (t, much) => {
        const from = 1 - (0.45 + 0.6 * luck(t * 100)) * much;
        lash(ctx, ...at(from, t), ...at(1, t), 0.34 * pen * much, -0.06);
      });
      // A door and two windows, where they will be.
      const open = (s, t, wide, high) => {
        const [a, b] = at(s, t);
        trace(ctx, [a - wide / 2, b, a - wide / 2, b - high * 0.8, a, b - high, a + wide / 2, b - high * 0.8, a + wide / 2, b]);
      };
      open(-0.22, 0.055, 0.86, 1.36);
      const seen = eye.see(0.68, 0.8, 1.5);
      if (seen) for (const [s, t] of m.wooden ? [[0.02, 0.44], [0, 0.7]] : [[0.16, 0.36], [-0.3, 0.6]]) open(s, t, 0.46 * seen, 0.68 * seen);
      swell(ctx, [...at(1, 0), ...at(1, 0.5), ...at(1, 1)], 0.9 * pen, { taper: 0.5 });
    });
  }
  ctx.lineWidth = mix(0.42, 0.6, near) * pen;
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  trace(ctx, wall);
  ctx.closePath();
  ctx.stroke();
  if (near) millTower(ctx, m, pal, eye);
  ctx.lineWidth = mix(0.42, 0.6, near) * pen;
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.34, y - r * 1.2);
  ctx.quadraticCurveTo(x, y - r * 1.85, x + r * 0.34, y - r * 1.2);
  ctx.closePath();
  ctx.fillStyle = roofed(near, pal);
  ctx.fill();
  ctx.stroke();
  ink(ctx, pal.ink, far, () => {
    for (let i = 0; i < 3; i++) lash(ctx, x + r * (0.06 + 0.07 * i), y - r * (1.49 - 0.06 * i), x + r * (0.12 + 0.08 * i), y - r * 1.21, 0.4 * pen, 0.1);
    flick(ctx, x, y - r * 1.5, x, y - r * 1.68, 0.5 * pen);
  });
  if (near) millCap(ctx, m, pal, eye);
}

// Roofs are brighter up close, where they are more than a spot of color.
const roofed = (near, pal) => (near ? tinted(pal.red, pal.land, Math.round((1 - 0.42 * near) * 20) / 20) : pal.red);

// The frames of the sails, with a few of their bars.
function sails(ctx, m, turn, pal, eye) {
  const { x, y, r, near, far } = m;
  const arms = [0, 1, 2, 3].map((i) => turn + (i * Math.PI) / 2);
  const long = 0.9 * r;
  arms.forEach((a, i) => {
    const at = onSail(m, a);
    const frame = [...at(r * 1.15, 0), ...at(r * 1.15, r * 0.26), ...at(r * 0.25, r * 0.26)];
    ink(ctx, pal.card, 0.8 * far, () => trace(ctx, [...at(r * 0.25, 0), ...frame]));
    if (near) cloth(ctx, m, a, i, pal, eye);
    ctx.lineWidth = mix(0.36, 0.6, near) * eye.pen;
    ctx.strokeStyle = pal.ink;
    ctx.beginPath();
    trace(ctx, [x, y - r * 1.25, ...frame]);
    ctx.stroke();
  });
  ink(ctx, pal.ink, far, () => {
    for (const a of arms) {
      const at = onSail(m, a);
      swell(ctx, [...at(0, 0), ...at(r * 0.6, 0), ...at(r * 1.18, 0)], 0.8 * eye.pen, { taper: 0.5, from: 0.5 });
      for (let i = 1; i < 13; i++) {
        const much = room(i, long / 13, 1.7, eye);
        if (much > 0.05) lash(ctx, ...at(r * 0.25 + (i * long) / 13, -0.1), ...at(r * 0.25 + (i * long) / 13, r * 0.26 * much), 0.3 * eye.pen * much);
      }
      const seen = eye.see(r * 0.13, 1.6, 2.4);
      if (seen) lash(ctx, ...at(r * 0.25, r * 0.13), ...at(r * (0.25 + 0.9 * seen), r * 0.13), 0.26 * eye.pen);
    }
    ctx.moveTo(x + 0.36, y - r * 1.25);
    ctx.arc(x, y - r * 1.25, 0.36, 0, TAU);
  });
}

// A wooden house on a post, with the stairs by which it is turned into the wind.
function postMill(ctx, m, pal, eye) {
  const { x, y, r, seed, near, luck } = m;
  const { pen } = eye;
  const at = (u, v) => [x + u * r, y - v * r];
  const fine = eye.see(r * 0.06, 1.2, 2.4);
  cast(ctx, m, 0.75, pal, eye);
  scratch(ctx, pal.soft, near, eye, () => rungs(1.3, 2.3, eye, (t, much, v) => {
    const [k, l] = [luck(v + 60), luck(v + 80)];
    const [from, to] = [x - r * 0.34 * k, x + r * (1 - 0.34 * t - 0.3 * l)];
    const gap = mix(from, to, 0.3 + 0.5 * k);
    dash(ctx, from, y + v - 0.2, gap, y + v - 0.2);
    dash(ctx, gap + 0.4, y + v - 0.2, mix(gap + 0.4, to, much), y + v - 0.2);
  }));
  const beam = (a, b, wide) => {
    ink(ctx, pal.ink, 1, () => swell(ctx, [...a, ...b], wide + 0.5 * pen, { taper: 0 }));
    ink(ctx, pal.card, 1, () => swell(ctx, [...a, ...b], Math.max(0, wide - 0.1 * pen), { taper: 0 }));
  };
  // The stairs hang from the back of the house and trail on the ground.
  const step = (t, s) => at(mix(0.4, 0.98, t) + 0.05 * s, mix(0.58, 0.01, t) + 0.05 * s);
  for (const s of [1, -1]) beam(step(0, s), step(1, s), 0.11);
  scratch(ctx, pal.ink, 1, eye, () => {
    for (let i = 1; i < 12; i++) {
      const much = room(i, r * 0.07, 1.6, eye);
      if (much < 0.05) continue;
      dash(ctx, ...step(i / 12, -1), ...step(i / 12, mix(-1, 1, much)));
      if (fine) dash(ctx, ...step(i / 12 + 0.016 * fine, -1), ...step(i / 12 + 0.016 * fine, 1));
    }
  });
  // Four legs hold the post, each on a heap of stones.
  for (const [u, v] of [[-0.3, 0.1], [0.3, 0.1]]) beam(at(u, v), at(u * 0.2, 0.44), 0.26);
  beam(at(0, 0.04), at(0, 0.56), 0.5);
  for (const u of [-0.46, 0.46]) beam(at(u, 0.05), at(u * 0.16, 0.42), 0.3);
  beam(at(-0.52, 0.06), at(0.52, 0.06), 0.24);
  for (const u of [-0.48, 0.48]) {
    const pier = [...at(u - 0.09, 0), ...at(u - 0.075, 0.055), ...at(u + 0.07, 0.06), ...at(u + 0.09, 0)];
    ink(ctx, pal.card, 1, () => trace(ctx, pier));
    ink(ctx, pal.ink, 1, () => swell(ctx, [...pier, pier[0], pier[1]], 0.4 * pen, { taper: 0.3 }));
    scratch(ctx, pal.ink, fine, eye, () => {
      for (const [a, b, c, d] of [[-0.08, 0.028, 0.08, 0.03], [-0.03, 0.028, -0.03, 0], [0.04, 0.03, 0.04, 0], [0, 0.03, 0.005, 0.057], [0.055, 0.028, 0.07, 0.002]]) dash(ctx, ...at(u + a, b), ...at(u + c, d));
    });
  }
  // The post is round.
  scratch(ctx, pal.ink, 0.8 * near, eye, () => rungs(0.34 * r, 2, eye, (t, much, v) => dash(ctx, x + 0.25, y - r * 0.1 - v, x + 0.25 - (0.12 + 0.2 * speck(seed, v)) * much, y - r * 0.1 - v - 0.02)));
  ink(ctx, pal.ink, 1, () => {
    // Under the house it is dark.
    swell(ctx, [...at(0.05, 0.05), ...at(0.05, 0.5)], 0.5 * pen, { taper: 0.3 });
    for (const [u, v] of [[0.46, 0.05], [-0.46, 0.05]]) lash(ctx, ...at(u + 0.03, v), ...at(u * 0.16 + 0.03, 0.42), 0.5 * pen);
  });

  const [front, side] = [[...at(-0.3, 0.5), ...at(-0.3, 1.42), ...at(-0.03, 1.72), ...at(0.24, 1.42), ...at(0.24, 0.46)], [...at(0.24, 0.46), ...at(0.24, 1.42), ...at(0.5, 1.46), ...at(0.5, 0.53)]];
  const roof = [...at(-0.03, 1.76), ...at(0.23, 1.79), ...at(0.55, 1.42), ...at(0.28, 1.37)];
  for (const face of [front, side]) ink(ctx, pal.card, 1, () => trace(ctx, face));
  ink(ctx, pal.shade, 1, () => trace(ctx, side));
  ink(ctx, pal.shade, 1, () => trace(ctx, side));
  // Upright boards in front, and level ones on the dark side, one over the other.
  const gable = (u) => (u < -0.03 ? 1.42 + (u + 0.3) * 1.11 : 1.42 + (0.24 - u) * 1.11);
  scratch(ctx, pal.ink, 0.8, eye, () => {
    rungs(0.54 * r, 2.4, eye, (t, much, v) => {
      const [u, k, l] = [-0.3 + 0.54 * t, speck(seed, v), speck(v, seed)];
      const [low, high] = [0.5 - 0.04 * t, gable(-0.3 + 0.54 * t)];
      if (k < 0.8) dash(ctx, ...at(u, low), ...at(u, mix(low, high, (0.14 + 0.44 * l) * much)));
      if (k > 0.2) dash(ctx, ...at(u, high), ...at(u, mix(high, low, (0.12 + 0.36 * k) * much)));
      if (t > 0.8) dash(ctx, ...at(u, low), ...at(u, mix(low, high, 0.9 * much)));
      if (fine && l > 0.4) dash(ctx, ...at(u - 0.018, mix(low, high, 0.56)), ...at(u, mix(low, high, 0.56)));
    });
    rungs(0.92 * r, 1.7, eye, (t, much, v) => {
      const k = speck(seed + 2, v);
      const [a, b] = [mix(0.46, 1.42, t), mix(0.53, 1.46, t)];
      const from = 0.34 * k * (1 - near);
      dash(ctx, ...at(mix(0.24, 0.5, from), mix(a, b, from)), ...at(mix(0.24, 0.5, mix(from, 1, much)), mix(a, b, mix(from, 1, much))));
      if (fine && k > 0.5) dash(ctx, ...at(0.24 + 0.24 * k, mix(a, b, 0.9 * k)), ...at(0.24 + 0.24 * k, mix(a, b, 0.9 * k) + 0.03));
    });
  });
  const shut = luck(4) < 0.5;
  hatchway(ctx, ...at(-0.17, 0.72), 0.6, 0.8, 1, pal, eye, shut);
  hatchway(ctx, ...at(0.1, 0.94), 0.5, 0.64, 1, pal, eye, false);
  // The door at the head of the stairs.
  const door = [...at(0.34, 0.5), ...at(0.34, 0.8), ...at(0.45, 0.82), ...at(0.45, 0.53)];
  ink(ctx, black(pal), 0.82, () => trace(ctx, door));
  ink(ctx, roofed(near, pal), 1, () => trace(ctx, roof));
  ink(ctx, pal.shade, near, () => trace(ctx, roof));
  scratch(ctx, pal.ink, 0.85, eye, () => rungs(0.5 * r, 2, eye, (t, much, v) => {
    // Shingles, row under row.
    const k = speck(seed + 4, v);
    const row = (s) => at(mix(-0.03, 0.28, t) + s * mix(0.26, 0.27, t), mix(1.76, 1.37, t) + s * mix(0.03, 0.05, t));
    dash(ctx, ...row(0.1 * k), ...row(mix(0.1 * k, 1, much)));
    if (!fine) return;
    for (let i = 0; i < 7; i++) {
      const s = (i + k) / 7;
      const [[a, b], [c, d]] = [row(s), at(mix(-0.03, 0.28, t + 0.06) + s * 0.27, mix(1.76, 1.37, t + 0.06) + s * 0.05)];
      if (t < 0.93) dash(ctx, a, b, mix(a, c, fine), mix(b, d, fine));
    }
  }));
  ink(ctx, pal.ink, 1, () => {
    swell(ctx, [...front, ...at(-0.3, 0.5)], 0.5 * pen, { taper: 0.3 });
    swell(ctx, [...at(0.24, 0.46), ...at(0.5, 0.53)], 0.66 * pen, { taper: 0.3 });
    swell(ctx, [...at(0.5, 0.53), ...at(0.5, 1), ...at(0.5, 1.44)], 0.8 * pen, { taper: 0.4 });
    // The roof stands over on all sides.
    swell(ctx, [...at(-0.35, 1.37), ...at(-0.03, 1.76), ...at(0.28, 1.37)], 0.72 * pen, { taper: 0.4 });
    swell(ctx, [...at(-0.03, 1.76), ...at(0.23, 1.79), ...at(0.55, 1.42), ...at(0.28, 1.37)], 0.6 * pen, { taper: 0.4 });
    flick(ctx, ...at(-0.03, 1.74), ...at(-0.03, 1.9), 0.5 * pen);
  });
  if (luck(5) < 0.5 && near) put(ctx, luck(6) < 0.5 ? 'crow' : 'stork', ...at(0.15, 1.78), pal, eye, { size: luck(6) < 0.5 ? 0.5 : 1, turn: -1, shadow: false });
}

// A spot on the round wall: from the left edge to the right one, and up. The
// courses hang a little lower in the middle, as the wall comes towards us.
const onTower = ({ x, y, r }, s, t) => [x + s * r * mix(0.42, 0.26, t), y - r * 1.2 * t + 0.2 * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - 0.3 * t)];

// The shade it throws, and the long pole with which the cap is turned into the
// wind.
function behindMill(ctx, m, pal, eye) {
  const { x, y, r, near, luck } = m;
  scratch(ctx, pal.soft, near, eye, () => rungs(1.3, 2.3, eye, (t, much, v) => {
    const [from, to] = [x + r * 0.1, x + r * (0.5 + 0.62 * (1 - t) * (0.55 + 0.45 * luck(v + 60)))];
    const gap = mix(from, to, 0.5 + 0.35 * luck(v + 80));
    dash(ctx, from, y + v - 0.35, gap, y + v - 0.35);
    dash(ctx, gap + 0.3, y + v - 0.35, mix(gap + 0.3, to + 0.5, much), y + v - 0.35);
  }));
  const [ax, ay, bx, by] = [x + r * 0.2, y - r * 1.24, x + r * 0.78, y - r * 0.14];
  const beam = (a, b, c, d, wide) => {
    const line = [a, b, c, d];
    ink(ctx, pal.ink, near, () => swell(ctx, line, wide + eye.px * 1.5, { taper: 0 }));
    ink(ctx, pal.card, near, () => swell(ctx, line, wide, { taper: 0 }));
  };
  beam(x + r * 0.3, y - r * 1.2, mix(ax, bx, 0.8), mix(ay, by, 0.8), 0.1);
  beam(x + r * 0.05, y - r * 1.1, mix(ax, bx, 0.72), mix(ay, by, 0.72), 0.1);
  beam(ax, ay, bx, by, 0.24);
  // A post to tie it to, and the winch.
  beam(bx + 0.1, y + 0.3, bx + 0.1, by - 0.35, 0.2);
  scratch(ctx, pal.ink, near, eye, () => {
    ctx.moveTo(bx + 0.55, by + 0.3);
    ctx.arc(bx + 0.1, by + 0.3, 0.45, 0, TAU);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      dash(ctx, bx + 0.1 - Math.cos(a) * 0.6, by + 0.3 - Math.sin(a) * 0.6, bx + 0.1 + Math.cos(a) * 0.6, by + 0.3 + Math.sin(a) * 0.6);
    }
  });
}

function millTower(ctx, m, pal, eye) {
  const { r, near, wooden, luck } = m;
  const at = (s, t) => onTower(m, s, t);
  const strip = (from, to, low = 0, high = 1) => {
    const line = [];
    for (let i = 0; i <= 8; i++) line.push(...at(mix(from, to, i / 8), low));
    for (let i = 8; i >= 0; i--) line.push(...at(mix(from, to, i / 8), high));
    trace(ctx, line);
  };
  const base = wooden ? 0.2 : 1;
  if (wooden) {
    // Eight sides under boards, of which one sees three.
    ink(ctx, pal.shade, near, () => strip(0.45, 1, base));
    ink(ctx, pal.shade, near * 0.7, () => strip(0.45, 1, base));
    boards(ctx, m, at, base, pal, eye);
  }
  masonry(ctx, m, at, base, pal, eye);
  if (!wooden) for (const edge of [0.3, 0.64]) ink(ctx, pal.shade, near, () => {
    // It goes from stone to stone, as they do not all stand out as far.
    const line = [];
    for (let j = 0; j < 22; j++) for (const t of [j / 22, (j + 1) / 22]) line.push(...at(edge + 0.13 * (speck(j, m.seed + edge) - 0.5), t));
    trace(ctx, [...line, ...at(1, 1), ...at(1, 0.5), ...at(1, 0)]);
  });
  scratch(ctx, pal.ink, 0.85 * near, eye, () => rungs(r * 1.2, 2.3, eye, (t, much) => {
    // Strokes around the side that is turned from the light.
    const k = luck(t * 100);
    if (wooden && t > base) return;
    const from = 1 - (0.2 + 0.34 * k) * much;
    ctx.moveTo(...at(from, t));
    ctx.quadraticCurveTo(...at((1 + from) / 2, t), ...at(0.99, t));
  }));
  const [door, open] = [-0.22, luck(3) < 0.3];
  for (const [s, t] of wooden ? [[0.02, 0.44], [0, 0.7], [-0.72, 0.56]] : [[0.16, 0.36], [-0.3, 0.6], [0.2, 0.84]]) hatchway(ctx, ...at(s, t), 0.5, 0.68, near, pal, eye, luck(s + t) < 0.6);
  doorway(ctx, ...at(door, 0.055), 0.86, 1.36, near, pal, eye, open);
  if (wooden) gallery(ctx, m, 0.34, pal, eye);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, [...at(1, 0), ...at(1, 0.5), ...at(1, 1)], 0.9 * eye.pen, { taper: 0.5 });
    const foot = [];
    for (let i = 0; i <= 10; i++) foot.push(...at(i / 5 - 1, 0));
    swell(ctx, foot, 0.6 * eye.pen, { taper: 0.6 });
  });
}

// Courses of stone, up to some height. Where the light falls one sees few of
// them.
function masonry(ctx, { r, seed, near }, at, upTo, pal, eye) {
  const step = 0.36 / (r * 1.2);
  const fine = eye.see(0.36, 2, 4);
  scratch(ctx, pal.ink, 0.9 * near, eye, () => {
    for (let j = 0; j * step < upTo; j++) {
      const show = j % 2 ? fine : eye.see(0.72, 2, 4);
      if (!show) continue;
      const [low, high] = [j * step, Math.min(upTo, (j + 1) * step)];
      const roll = dice(seed + j * 71);
      let a = -Math.PI / 2;
      while (a < Math.PI / 2) {
        const b = Math.min(Math.PI / 2, a + 0.2 + 0.2 * roll());
        const [s, e, k] = [Math.sin(a), Math.sin(b), roll()];
        const lit = 0.34 + 0.75 * s + 0.4 * Math.sin(j * 0.7 + a * 2.3 + seed);
        a = b;
        if (k > lit + 0.3) continue;
        ctx.moveTo(...at(s, high));
        ctx.quadraticCurveTo(...at((s + e) / 2, high), ...at(mix(s, e, show), high));
        if (fine) dash(ctx, ...at(e, high), ...at(e - 0.01, mix(high, low, 0.92 * fine)));
      }
    }
  });
}

// Boards, each lying over the one below.
function boards(ctx, { r, seed, near }, at, from, pal, eye) {
  const line = (t, a, b) => {
    dash(ctx, ...at(a, t), ...at(b, t));
  };
  scratch(ctx, pal.ink, 0.85 * near, eye, () => rungs(r * 1.2 * (1 - from), 2.6, eye, (v, much, u) => {
    const t = from + v * (1 - from);
    const [k, l] = [speck(seed, u), speck(u, seed)];
    // The light side is nearly empty, the dark one is full.
    if (k < 0.55) line(t, -1 + 0.4 * l, -1 + (0.4 * l + 0.2) * much);
    if (k > 0.3) line(t, -0.42 + 0.3 * l, -0.42 + 0.3 * l + (0.2 + 0.36 * k) * much);
    line(t, 0.45, 0.45 + 0.55 * much);
    if (l > 0.5) dash(ctx, ...at(-0.3 + 0.7 * k, t), ...at(-0.3 + 0.7 * k, t + 0.02));
  }));
  // The corner posts.
  scratch(ctx, pal.ink, near, eye, () => {
    for (const s of [-0.45, -0.41, 0.41, 0.45]) dash(ctx, ...at(s, from), ...at(s, 1));
  });
  ink(ctx, pal.ink, near, () => swell(ctx, [...at(0.45, from), ...at(0.45, 0.6), ...at(0.45, 1)], 0.5 * eye.pen, { taper: 0.5 }));
}

// A window without light, in a frame, now and then with shutters.
function hatchway(ctx, x, y, wide, high, near, pal, eye, shutters) {
  const seen = near * eye.see(high, 2.4, 4.5);
  if (!seen || !eye.near(x, y, 1)) return;
  const box = (a, b, c, d) => trace(ctx, [x + a, y - b, x + c, y - b, x + c, y - d, x + a, y - d, x + a, y - b]);
  const h = wide / 2;
  ink(ctx, pal.card, seen, () => box(-h - 0.08, -0.06, h + 0.08, high + 0.1));
  ink(ctx, black(pal), 0.82 * seen, () => box(-h, 0, h, high));
  scratch(ctx, pal.ink, seen, eye, () => {
    box(-h - 0.08, -0.06, h + 0.08, high + 0.1);
    dash(ctx, x - h - 0.14, y + 0.12, x + h + 0.18, y + 0.12);
    if (shutters) for (const s of [-1, 1]) {
      const [a, b] = [s * (h + 0.1), s * (h + 0.34)];
      box(a, 0, b, high + 0.04);
      for (let i = 1; i < 5; i++) dash(ctx, x + a, y - (high * i) / 5, x + b, y - (high * i) / 5);
    }
  });
  scratch(ctx, pal.card, seen, eye, () => {
    dash(ctx, x, y, x, y - high);
    dash(ctx, x - h, y - high * 0.52, x + h, y - high * 0.52);
  });
}

// A door under a round arch, with steps up to it.
function doorway(ctx, x, y, wide, high, near, pal, eye, open) {
  const h = wide / 2;
  const arch = (k) => {
    const line = [x - h * k, y];
    for (let i = 0; i <= 8; i++) line.push(x - Math.cos((i * Math.PI) / 8) * h * k, y - high + h - Math.sin((i * Math.PI) / 8) * h * k);
    return [...line, x + h * k, y];
  };
  const fine = eye.see(wide, 5, 9);
  ink(ctx, pal.card, near, () => trace(ctx, arch(1.36)));
  ink(ctx, open ? black(pal) : tinted(pal.soft, pal.card, 0.5), (open ? 0.85 : 1) * near, () => trace(ctx, arch(1)));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, arch(1));
    trace(ctx, arch(1.36));
  });
  scratch(ctx, pal.ink, near * fine, eye, () => {
    for (let i = 0; i <= 8; i++) {
      const [c, s] = [Math.cos((i * Math.PI) / 8) * h, Math.sin((i * Math.PI) / 8) * h];
      dash(ctx, x - c, y - high + h - s, x - c * 1.36, y - high + h - s * 1.36);
    }
    for (const s of [-1, 1]) for (const up of [0.25, 0.55]) dash(ctx, x + s * h, y - up, x + s * h * 1.36, y - up);
    if (open) return;
    for (const u of [-0.5, 0, 0.5]) dash(ctx, x + u * h, y, x + u * h, y - high + h * (0.16 + 0.5 * u * u));
    for (const up of [0.3, 0.85]) dash(ctx, x - h, y - up, x + h * 0.5, y - up);
    dash(ctx, x + h * 0.7, y - 0.62, x + h * 0.7, y - 0.5);
  });
  ink(ctx, pal.card, near, () => ctx.rect(x - h * 2.1, y, h * 4.2, 0.51));
  scratch(ctx, pal.ink, near, eye, () => {
    for (let i = 0; i < 3; i++) {
      const [half, up] = [h * (1.5 + 0.3 * i), y + 0.17 * i];
      ctx.rect(x - half, up, half * 2, 0.17);
      if (fine) rungs(half * 0.6, 2.4, eye, (t, much, v) => dash(ctx, x + half - v, up + 0.02, x + half - v, up + 0.02 + 0.13 * (1 - t) * much));
    }
  });
}

// A walk around the mill, from where the sails can be reached.
function gallery(ctx, m, t, pal, eye) {
  const { x, near } = m;
  const [, y] = onTower(m, 0, t);
  const half = 3.5;
  const at = (s, up = 0) => [x + s * half, y - 0.1 + 0.34 * Math.sqrt(Math.max(0, 1 - s * s)) - up];
  const wall = (s, up) => onTower(m, s, t + up);
  // Props under it.
  for (const s of [-0.8, -0.28, 0.28, 0.8]) {
    const line = [...at(s), ...wall(s * 1.1, -0.14)];
    ink(ctx, pal.ink, near, () => swell(ctx, line, 0.13 + eye.px, { taper: 0 }));
    ink(ctx, pal.card, near, () => swell(ctx, line, 0.13, { taper: 0 }));
  }
  const rim = (up) => {
    const line = [];
    for (let i = 0; i <= 12; i++) line.push(...at(i / 6 - 1, up));
    return line;
  };
  ink(ctx, pal.card, near, () => trace(ctx, [...rim(0.02), ...back(rim(-0.18))]));
  ink(ctx, pal.shade, near, () => {
    const line = [];
    for (let i = 0; i <= 8; i++) line.push(...wall(i / 4 - 1, 0));
    trace(ctx, [...line, ...back(line.map((v, i) => (i % 2 ? v + 0.75 : v)))]);
  });
  scratch(ctx, pal.ink, near, eye, () => {
    for (const up of [0.02, -0.18, 0.4, 0.75, 0.82]) trace(ctx, rim(up));
    for (let i = 0; i <= 14; i++) {
      const s = Math.sin(((i / 14) * 2 - 1) * (Math.PI / 2));
      dash(ctx, ...at(s), ...at(s, 0.82));
    }
    for (let i = 1; i < 24; i++) dash(ctx, ...at(i / 12 - 1, 0.02), ...at(i / 12 - 1, -0.18));
  });
}

// The cap: rows of shingles, a rim, and a knob on top.
function millCap(ctx, m, pal, eye) {
  const { x, y, r, seed, near, luck } = m;
  const [wide, high] = [r * 0.34, r * 0.325];
  const at = (s, h) => [x + s * wide * Math.sqrt(Math.max(0, 1 - h)), y - r * 1.2 - h * high];
  const rows = 7;
  const ribs = eye.see(high / rows, 3, 6);
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    for (let j = 0; j < rows; j++) {
      const show = eye.see(high / rows, j % 2 ? 1.8 : 0.9, j % 2 ? 3.4 : 1.8);
      if (!show) continue;
      const h = (j + 0.9) / (rows + 0.6);
      const n = Math.max(3, Math.round(15 * Math.sqrt(1 - h)));
      for (let i = 0; i < n; i++) {
        const [s, e, k] = [(2 * i) / n - 1, (2 * (i + 1)) / n - 1, speck(seed + j, i)];
        if (k > 0.55 + 0.6 * s) continue;
        const [[a, b], [c, d]] = [at(s, h), at(e, h)];
        const low = (high / rows) * 0.9 * show;
        // Every shingle is round at its lower end.
        ctx.moveTo(a, b);
        ctx.quadraticCurveTo((a + c) / 2, b + low * 1.5, c, d);
        if (ribs && k < 0.4) dash(ctx, (a + c) / 2, b + low * 0.7, (a + c) / 2, b + low * (0.7 - 0.5 * ribs));
      }
    }
    rungs(high, 2.2, eye, (t, much) => {
      const from = 1 - (0.3 + 0.3 * luck(t * 90 + 7)) * much;
      dash(ctx, ...at(from, t), ...at(0.98, t));
    });
  });
  ink(ctx, pal.shade, near, () => {
    const line = [];
    for (let i = 0; i <= 8; i++) line.push(...at(1, i / 8));
    for (let i = 8; i >= 0; i--) line.push(...at(0.4, i / 8));
    trace(ctx, line);
  });
  const rim = [x - wide - 0.14, y - r * 1.2 + 0.2, x - wide - 0.14, y - r * 1.2 - 0.06, x + wide + 0.14, y - r * 1.2 - 0.06, x + wide + 0.14, y - r * 1.2 + 0.2];
  ink(ctx, pal.card, near, () => trace(ctx, rim));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, [...rim, rim[0], rim[1]]);
    const teeth = eye.see(0.14, 0.7, 1.4);
    if (teeth) for (let i = 0; i < 15; i++) dash(ctx, x - wide + (i / 7) * wide, y - r * 1.2 + 0.2, x - wide + (i / 7) * wide, y - r * 1.2 + 0.2 + 0.14 * teeth);
  });
  ink(ctx, pal.ink, near, () => swell(ctx, [rim[0], rim[1], x, rim[1], rim[6], rim[7]], 0.6 * eye.pen, { taper: 0.4 }));
  const peak = y - r * 1.525;
  if (luck(5) < 0.3) return put(ctx, 'stork', x + 0.1, peak + 0.12, pal, eye, { size: 1, turn: luck(6) < 0.5 ? 1 : -1, shadow: false });
  // A vane that shows where the wind comes from.
  ink(ctx, pal.ink, near, () => {
    ctx.rect(x - 0.04, peak - 1, 0.08, 1.1);
    ctx.moveTo(x + 0.13, peak - 0.1);
    ctx.arc(x, peak - 0.1, 0.13, 0, TAU);
    trace(ctx, [x - 0.64, peak - 0.72, x - 0.4, peak - 0.86, x - 0.4, peak - 0.77, x + 0.2, peak - 0.77, x + 0.42, peak - 0.93, x + 0.62, peak - 0.93, x + 0.48, peak - 0.72, x + 0.62, peak - 0.52, x + 0.42, peak - 0.52, x + 0.2, peak - 0.68, x - 0.4, peak - 0.68, x - 0.4, peak - 0.59]);
  });
}

// One sail in its own terms: how far out along the arm, and how far across it.
const onSail = ({ x, y, r }, a) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return (out, over) => [x + c * out - s * over, y - r * 1.25 + s * out + c * over];
};

// The cloth on a sail. The miller sets as much of it as the wind allows.
function cloth(ctx, m, a, i, pal, eye) {
  const { r, seed, near, luck } = m;
  const at = onSail(m, a);
  const set = [1, 0.62, 0.12][Math.floor(3 * luck(2))];
  const [from, to, wide] = [r * 0.26, r * mix(0.3, 1.13, set), r * 0.255];
  const edge = [];
  const lead = [];
  for (let j = 0; j <= 10; j++) {
    const t = j / 10;
    // It is held to the frame at the bars, and hangs loose in between.
    edge.push(...at(mix(from, to, t), wide * (set < 1 ? 1 - 0.55 * t * t : 1) - 0.09 * Math.abs(Math.sin(t * 5 * Math.PI))));
    lead.push(...at(mix(from, to, t), 0.12));
  }
  ink(ctx, pal.card, near, () => trace(ctx, [...edge, ...back(lead)]));
  if (Math.sin(a) > -0.2) ink(ctx, pal.shade, near, () => trace(ctx, [...edge, ...back(lead)]));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, edge);
    dash(ctx, ...edge.slice(-2), ...lead.slice(-2));
    // Folds, and ropes along them.
    rungs(to - from, 3.4, eye, (t, much, u) => {
      const [k, o] = [speck(seed + i, u), mix(from, to, t)];
      const over = wide * (set < 1 ? 1 - 0.55 * t * t : 1);
      const s = over * (0.25 + 0.5 * k);
      ctx.moveTo(...at(o, 0.14));
      ctx.quadraticCurveTo(...at(o + 0.14, s * 0.5), ...at(o + 0.02, s * much));
      if (k > 0.6) dash(ctx, ...at(o, over * 0.95), ...at(o + 0.1, over * (0.95 - 0.3 * much)));
    });
  });
}

// The beams that carry the sails, with their bars and laths, and the iron hub.
function sailBeams(ctx, m, turn, pal, eye) {
  const { x, y, r, seed, near } = m;
  const [from, to, wide] = [r * 0.25, r * 1.15, r * 0.26];
  const arms = [0, 1, 2, 3].map((i) => onSail(m, turn + (i * Math.PI) / 2));
  const bars = 13;
  const thick = eye.see(0.08, 1.2, 2);
  scratch(ctx, pal.ink, near, eye, () => arms.forEach((at, n) => {
    for (let i = 0; i <= bars; i++) {
      const show = i % 2 ? eye.see((to - from) / bars, 1.6, 3) : 1;
      // One or two have broken off.
      const end = speck(seed + n, i) < 0.05 ? 0.4 : 1;
      const o = mix(from, to, i / bars);
      if (show) dash(ctx, ...at(o, -0.3 * show), ...at(o, wide * end * show));
      if (show && thick) dash(ctx, ...at(o + 0.08, -0.3 * thick), ...at(o + 0.08, wide * end * thick));
    }
    for (const over of [wide / 3, (wide * 2) / 3, -0.3]) dash(ctx, ...at(from, over), ...at(to, over));
    if (thick) dash(ctx, ...at(from, wide - 0.08), ...at(to, wide - 0.08));
  }));
  for (const at of arms) {
    const beam = [...at(0, -0.17), ...at(r * 1.18, -0.08), ...at(r * 1.18, 0.08), ...at(0, 0.17)];
    ink(ctx, pal.card, near, () => trace(ctx, beam));
    scratch(ctx, pal.ink, near, eye, () => {
      trace(ctx, [...beam, beam[0], beam[1]]);
      rungs(r, 7, eye, (t, much, u) => {
        if (speck(seed, u) < 0.5) dash(ctx, ...at(u, 0.03), ...at(u + 0.4 * much, 0.03));
      });
    });
    // Whichever side of the beam is lower is dark.
    const down = at(1, 0.1)[1] + at(1, 0.1)[0] * 0.5 > at(1, -0.1)[1] + at(1, -0.1)[0] * 0.5 ? 1 : -1;
    ink(ctx, pal.ink, near, () => swell(ctx, [...at(0.2, 0.15 * down), ...at(r * 0.6, 0.12 * down), ...at(r * 1.18, 0.08 * down)], 0.62 * eye.pen, { taper: 0.4 }));
  }
  const hub = y - r * 1.25;
  ink(ctx, pal.card, near, () => {
    ctx.moveTo(x + 0.42, hub);
    ctx.arc(x, hub, 0.42, 0, TAU);
  });
  scratch(ctx, pal.ink, near, eye, () => {
    for (const k of [0.42, 0.3]) {
      ctx.moveTo(x + k, hub);
      ctx.arc(x, hub, k, 0, TAU);
    }
    for (let i = 0; i < 5; i++) dash(ctx, x + 0.1 + 0.05 * i, hub + 0.38 - 0.06 * i, x + 0.22 + 0.04 * i, hub + 0.16 - 0.06 * i);
  });
  ink(ctx, pal.ink, near, () => {
    ctx.moveTo(x + 0.12, hub);
    ctx.arc(x, hub, 0.12, 0, TAU);
  });
}

// What stands about in front of it.
function millYard(ctx, m, pal, eye) {
  const { x, y, r, seed, near, luck } = m;
  const door = onTower(m, -0.22, 0)[0];
  // The way to the door.
  scratch(ctx, pal.soft, 0.9 * near, eye, () => {
    for (const s of [-1, 1]) rungs(4.4, 5, eye, (t, much) => {
      const [k, l] = [luck(t * 50 + s), luck(s - t * 70)];
      const [a, b] = [door - 2.6 * t * t + s * (0.42 + 0.3 * t), y + 0.75 + 2 * t];
      if (k > 0.3) dash(ctx, a, b, a - (0.2 + 0.24 * l) * much, b + 0.16 * much);
    });
  });
  ink(ctx, pal.soft, near, () => {
    for (let i = 0; i < 13; i++) {
      const s = 2 * spread(i) - 1;
      const [a, b] = [x + s * r * 0.52, y + 0.16 * Math.sqrt(1 - s * s) + 0.12 + 0.2 * luck(i + 20)];
      if (Math.abs(a - door) > 0.9) blades(ctx, a, b, 0.3 + 0.26 * luck(i + 40), 5, seed + i, eye);
    }
  });
  // No two millers keep the same yard.
  const what = (i, often) => luck(50 + i) < often;
  if (what(0, 0.55)) put(ctx, 'stone', x - r * (0.42 + 0.14 * luck(51)), y + 0.3, pal, eye, { size: 1.05, lean: 0.1 });
  else put(ctx, 'sacks', x - r * 0.4, y + 0.36, pal, eye, { size: 0.95 });
  if (what(2, 0.6)) put(ctx, 'sacks', door + 1.6 + 0.4 * luck(53), y + 0.42, pal, eye, { size: 1 });
  const who = luck(7);
  if (who < 0.45) put(ctx, 'miller', door - 0.75, y + 1.35, pal, eye, { size: 1.1, turn: luck(10) < 0.5 ? 1 : -1 });
  else if (who < 0.75) {
    put(ctx, 'picker', door + 0.95, y + 1.2, pal, eye, { size: 1.05, turn: -1 });
    put(ctx, 'miller', door - 0.3, y + 1.3, pal, eye, { size: 1.1 });
  }
  if (luck(8) < 0.55) {
    // It has come for flour, or it brings corn.
    put(ctx, 'cart', x + r * 0.62, y + 1.2, pal, eye, { size: 1.15 });
    if (what(4, 0.6)) put(ctx, 'sacks', x + r * 0.6, y + 0.36, pal, eye, { size: 0.72, shadow: false });
    if (what(5, 0.5)) put(ctx, 'horse', x + r * 0.62 + 2.3, y + 1.2, pal, eye, { size: 1.15 });
  }
  if (luck(9) < 0.4) put(ctx, 'donkey', x - r * 0.56, y + 1.9, pal, eye, { size: 1.15, turn: luck(10) < 0.5 ? 1 : -1 });
  for (let i = 0; i < 4; i++) if (luck(30 + i) < 0.6) put(ctx, 'hen', x + 0.6 + 0.8 * i + 0.4 * luck(34 + i), y + 1.7 + 0.6 * luck(38 + i), pal, eye, { size: 0.42, turn: luck(42 + i) < 0.5 ? 1 : -1 });
}

// Reeds on the moor, by a pool that one sees from up close.
export function tuft(ctx, { x, y, w, seed }, pal, eye) {
  const roll = dice(seed);
  const r = Math.min(5, w * 0.3);
  const near = eye.see(r * 2.1, 17, 30);
  const luck = (i) => speck(seed, i);
  const scene = near && eye.near(x, y - r * 0.3, r * 1.9);
  if (scene) moor(ctx, { x, y, r, seed, near, luck }, pal, eye);
  const reeds = [];
  for (let i = -2; i <= 2; i++) {
    const high = r * (1.15 - 0.18 * Math.abs(i)) * (0.8 + 0.4 * roll());
    reeds.push([x + i * r * 0.18, y, x + i * r * 0.2, y - r * 0.6, x + i * r * 0.46, y - high]);
  }
  if (near < 1) bogAfar(ctx, { x, y, r, seed, near, luck, reeds }, pal, eye);
  if (!near) return;
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.5 * eye.pen;
  ctx.globalAlpha = near;
  ctx.beginPath();
  for (const [a, b, c, d, e, f] of reeds) {
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo(c, d, e, f);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (scene) rushes(ctx, { x, y, r, seed, near, luck, reeds }, pal, eye);
}

// The same reeds in a few strokes, some with brown heads, and still water at their
// feet.
function bogAfar(ctx, { x, y, r, seed, near, luck, reeds }, pal, eye) {
  const headed = luck(141) < 0.72;
  ink(ctx, pal.soft, few(near), () => {
    reeds.forEach(([a, b, c, d, e, f], i) => {
      flick(ctx, a, b, e, f, 0.95 * eye.pen, 0.07 * (i - 2));
      if (headed && i !== 2) lash(ctx, e, f - 0.1 * r, mix(e, c, 0.3), mix(f, d, 0.55), 0.09 * r + 0.3 * eye.pen);
    });
    blades(ctx, x, y + 0.06 * r, r * 0.62, 4 + 6 * eye.see(r, 4, 9), seed, eye, { root: 0.8, fan: 0.8 });
    for (let i = 0; i < 3; i++) {
      const [k, v] = [luck(150 + i), y + r * (0.14 + 0.15 * i)];
      lash(ctx, x - r * (1.05 - 0.34 * i - 0.2 * k), v, x + r * (1.25 - 0.3 * i - 0.3 * k), v, (0.55 - 0.1 * i) * eye.pen);
    }
  });
}

// What stands behind the reeds.
function moor(ctx, { x, y, r, seed, near, luck }, pal, eye) {
  for (const s of [-1, 1]) {
    const grows = [[0.4, heath], [0.6, cotton]].find(([upTo]) => luck(10 + s) < upTo)?.[1];
    grows?.(ctx, x + s * r * (0.7 + 0.7 * luck(12 + s)), y + r * (0.02 + 0.12 * luck(18 + s)), r * (0.2 + 0.36 * luck(14 + s)), r * (0.2 + 0.2 * luck(16 + s)), seed + s, near, pal, eye);
  }
  if (luck(1) > 0.2) return;
  // Stones that somebody has put up, long before there were maps.
  const s = luck(2) < 0.5 ? 1 : -1;
  const [a, b] = [x + s * r * (0.74 + 0.36 * luck(5)), y - r * 0.02];
  if (luck(3) < 0.35) {
    menhir(ctx, a - 1.05, b, 0.7, 2, seed + 3, near, pal, eye);
    menhir(ctx, a + 1, b + 0.05, 0.75, 1.95, seed + 4, near, pal, eye);
    slab(ctx, a, b - 1.95, 1.75, 0.55, seed, near, pal, eye);
  } else {
    menhir(ctx, a - s * 0.4, b - 0.15, 0.95, 2.9 + 0.5 * luck(4), seed + 3, near, pal, eye);
    menhir(ctx, a + s * 0.95, b + 0.1, 0.8, 1.7 + 0.6 * luck(5), seed + 4, near, pal, eye);
    if (luck(6) < 0.6) menhir(ctx, a - s * 1.6, b + 0.2, 0.7, 1.1 + 0.6 * luck(7), seed + 5, near, pal, eye);
  }
}

// A stone as tall as two men, bright on the left, with moss at its foot.
function menhir(ctx, x, y, wide, high, seed, near, pal, eye) {
  if (!eye.near(x, y - high / 2, high)) return;
  const k = (i) => speck(seed, i) - 0.5;
  const h = wide / 2;
  const tilt = 0.24 * k(1);
  const at = (u, v) => [x + u * h * (1 - 0.35 * v * v) + tilt * v * v, y - v * high];
  const top = 0.3 * k(2);
  const line = rough([...at(-1, 0), ...at(-1.06 + 0.2 * k(3), 0.4), ...at(-0.9, 0.82), ...at(-0.35 + top, 1), ...at(0.45 + top, 0.95), ...at(1, 0.74), ...at(1.05 + 0.2 * k(4), 0.35), ...at(1.08, 0)], 6 * eye.px, 0.09);
  scratch(ctx, pal.soft, near, eye, () => rungs(0.7, 2.3, eye, (t, much, v) => dash(ctx, x, y + v - 0.12, x + h + high * (0.5 - 0.3 * t) * (0.6 + 0.5 * speck(v, seed)) * much, y + v - 0.12)));
  ink(ctx, pal.land, near, () => trace(ctx, line));
  // The edge between its bright face and the dark one.
  const fold = (v) => at(0.22 + 0.24 * Math.sin(v * 5 + seed) * (1 - v), v);
  const dark = [];
  for (let i = 0; i <= 8; i++) dark.push(...fold((0.96 * i) / 8));
  ink(ctx, pal.shade, near, () => trace(ctx, [...dark, ...at(0.45 + top, 0.95), ...at(1, 0.74), ...at(1.05 + 0.2 * k(4), 0.35), ...at(1.08, 0)]));
  scratch(ctx, pal.ink, 0.9 * near, eye, () => {
    rungs(high, 2.1, eye, (t, much) => {
      const [a, b] = fold(0.88 * t);
      const [c] = at(1 - 0.3 * t * t, 0.88 * t);
      const own = speck(seed, t * 90);
      const from = a + (c - a) * (0.12 + 0.4 * own * own);
      if (c > from) dash(ctx, c, b, mix(c, from, much), b + 0.08 * much);
    });
    trace(ctx, rough([...at(-0.3, 0.86), ...at(-0.45, 0.6), ...at(-0.2, 0.42)], 4 * eye.px, 0.2));
    trace(ctx, rough([...at(0, 0.3), ...at(-0.35, 0.18)], 4 * eye.px, 0.2));
    for (let i = 0; i < 14; i++) {
      const [a, b] = at(-0.9 + 0.9 * speck(i, seed), 0.08 + 0.8 * speck(seed, i + 20));
      dash(ctx, a, b, a + 0.05, b + 0.01);
    }
  });
  const carved = eye.see(0.5, 7, 12);
  if (carved && speck(seed, 9) < 0.4) scratch(ctx, pal.ink, near * carved, eye, () => {
    // A sign that goes round and round.
    const [a, b] = at(-0.32, 0.66);
    for (let i = 0; i <= 26; i++) {
      const [turn, far] = [i * 0.55, 0.012 * i];
      ctx[i ? 'lineTo' : 'moveTo'](a + Math.cos(turn) * far * 0.8, b + Math.sin(turn) * far);
    }
  });
  ink(ctx, pal.ink, near, () => {
    swell(ctx, line, 0.55 * eye.pen, { taper: 0.6, from: 0.1 });
  });
  ink(ctx, pal.soft, near, () => {
    for (let i = 0; i < 4; i++) blades(ctx, x + h * (0.6 * i - 0.9), y + 0.1, 0.3 + 0.2 * speck(seed, i + 40), 5, seed + i, eye);
  });
}

// The stone that lies across two others.
function slab(ctx, x, y, half, high, seed, near, pal, eye) {
  const line = rough([x - half, y + 0.05, x - half * 0.94, y - high * 0.8, x - half * 0.3, y - high * 1.05, x + half * 0.6, y - high * 0.95, x + half, y - high * 0.45, x + half * 0.94, y + 0.08], 6 * eye.px, 0.08);
  ink(ctx, pal.land, near, () => trace(ctx, line));
  ink(ctx, pal.shade, near, () => trace(ctx, [x - half, y + 0.05, x - half * 0.2, y - high * 0.3, x + half * 0.98, y - high * 0.5, x + half * 0.94, y + 0.08]));
  scratch(ctx, pal.ink, 0.9 * near, eye, () => rungs(2 * half, 2.2, eye, (t, much, v) => {
    const k = speck(seed, v);
    if (k < 0.3 + 0.6 * t) dash(ctx, x - half + v, y + 0.04, x - half + v + 0.08, y + 0.04 - high * (0.2 + 0.4 * k) * much);
  }));
  ink(ctx, pal.ink, near, () => swell(ctx, [...line, line[0], line[1]], 0.6 * eye.pen, { taper: 0.4 }));
}

// Cotton grass: white tufts on thin stalks, and all of them lean with the wind.
function cotton(ctx, x, y, half, high, seed, near, pal, eye) {
  const all = Array.from({ length: 9 }, (_, i) => {
    const [s, k] = [2 * spread(i) - 1, speck(seed, i)];
    return [x + s * half * 0.8, y + 0.16 * speck(i, seed), x + s * half * (0.9 + 0.3 * k) + 0.24, y - high * (0.7 + 0.8 * k)];
  });
  scratch(ctx, pal.soft, 0.9 * near, eye, () => all.forEach(([a, b, c, d], i) => {
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo(a + 0.02, mix(b, d, 0.7), c, d);
    dash(ctx, a - 0.06, b - 0.2 - 0.3 * speck(seed, i + 20), a, b);
  }));
  const ball = ([, , a, b], i) => {
    ctx.moveTo(a + 0.19, b - 0.04);
    ctx.ellipse(a + 0.03, b - 0.04, 0.16, 0.12, 0.3 + 0.4 * speck(i, seed), 0, TAU);
  };
  ink(ctx, pal.card, near, () => all.forEach(ball));
  scratch(ctx, pal.soft, near, eye, () => {
    all.forEach(ball);
    for (const [, , a, b] of all) for (let j = 0; j < 4; j++) dash(ctx, a + 0.06 * j, b - 0.02 - 0.03 * j, a + 0.1 + 0.07 * j, b + 0.08 - 0.03 * j);
  });
}

// Heather: low, and full of small bells.
function heath(ctx, x, y, half, high, seed, near, pal, eye) {
  const n = 9 + 8 * eye.see(high, 14, 26);
  const twig = (i) => {
    const s = 2 * spread(i) - 1;
    const k = speck(seed, i);
    const much = Math.min(1, n - i);
    const long = high * (1 - 0.4 * s * s) * (0.7 + 0.45 * k) * much;
    return [x + s * half * 0.6, y + 0.08 * speck(i, seed), x + s * half * mix(0.6, 1 + 0.2 * k, much), y - long, much * (0.8 + 0.2 * k)];
  };
  scratch(ctx, pal.soft, 0.9 * near, eye, () => {
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, much] = twig(i);
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a, mix(b, d, 0.6), c, d);
      dash(ctx, mix(a, c, 0.3), mix(b, d, 0.42), mix(a, c, 0.3) + 0.16 * much, mix(b, d, 0.42) - 0.18 * much);
    }
    for (let i = 0; i < 4; i++) dash(ctx, x + half * (0.5 * speck(i, seed + 1) - 0.4), y + 0.07 + 0.075 * i, x + half * (0.5 + 0.7 * speck(seed, i + 30)), y + 0.07 + 0.075 * i);
  });
  const bells = eye.see(0.08, 0.6, 1);
  ink(ctx, tinted(pal.red, pal.land, 0.62), near * bells, () => {
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, much] = twig(i);
      for (let j = 0; j < 7; j++) {
        const t = 0.45 + 0.09 * j;
        const u = 0.05 * (j % 2 ? 1 : -1);
        ctx.rect(arc(a, a, c, t) + u, arc(b, mix(b, d, 0.6), d, t), 0.06 * much, 0.105 * much);
      }
    }
  });
}

// The pool, what stands at its edge, and who lives there. Some pools are wide and
// some are two small ones, and here and there only the ground is wet.
function rushes(ctx, { x, y, r, seed, near, luck, reeds }, pal, eye) {
  const wet = luck(130);
  const side = luck(133) < 0.5 ? 1 : -1;
  const [wide, deep] = [r * (1.1 + 1.4 * luck(131)), r * (0.26 + 0.42 * luck(132) ** 1.5)];
  const [px, py] = [x + side * r * 0.32 * luck(134), y + r * 0.17 + deep / 2];
  if (wet > 0.8) water(ctx, x - side * r * 0.86, y + r * 0.42, r * (0.5 + 0.3 * luck(135)), r * (0.14 + 0.1 * luck(136)), seed + 2, near, pal, eye);
  if (wet > 0.2) water(ctx, px, py, wide, deep, seed, near, pal, eye);
  else scratch(ctx, pal.water, near, eye, () => rungs(0.5 * r, 3, eye, (t, much, v) => {
    const k = speck(seed, v);
    dash(ctx, x + r * (1.3 * k - 0.8), y + 0.2 + v, x + r * (1.3 * k - 0.8 + 0.4 * (1 - t) * much), y + 0.2 + v);
  }));
  const all = [...reeds];
  const [broad, tall, wind] = [0.34 + 0.36 * luck(137), 0.66 + 0.5 * luck(138), 0.5 * (luck(139) - 0.4)];
  for (let i = 0; i < 2 + 8 * luck(140); i++) {
    const s = 2 * spread(i) - 0.92;
    const h = r * (0.5 + 0.45 * luck(20 + i)) * tall;
    all.push([x + s * r * broad, y + r * 0.03, x + s * r * (broad + 0.05), y - h * 0.6, x + s * r * (broad + 0.2 + 0.2 * luck(30 + i)) + wind * h, y - h]);
  }
  const at = ([a, b, c, d, e, f], t) => [arc(a, c, e, t), arc(b, d, f, t)];
  // They stand on their heads in the water.
  if (wet > 0.2) scratch(ctx, pal.water, 0.7 * near, eye, () => all.forEach(([a], i) => {
    for (let j = 0; j < 4; j++) {
      const b = y + r * (0.22 + 0.055 * j);
      if (luck(50 + i * 4 + j) < 0.7 && Math.hypot((a - px) / wide, (b - py) / deep) < 0.44) dash(ctx, a - 0.1 * luck(j), b, a + 0.12 + 0.1 * luck(j + 9), b);
    }
  }));
  ink(ctx, pal.soft, near, () => {
    all.forEach((reed, i) => {
      if (i > 4) swell(ctx, [...at(reed, 0), ...at(reed, 0.4), ...at(reed, 0.75), ...at(reed, 1)], 0.36 * eye.pen, { taper: 0.5 });
      // Long leaves, of which some are broken.
      const s = i % 2 ? 1 : -1;
      const [[a, b], [c, d]] = [at(reed, 0.02), at(reed, 0.5 + 0.2 * luck(i + 70))];
      const far = r * (0.16 + 0.16 * luck(i + 90));
      const [p, q] = [c + s * far, d - r * 0.2];
      flick(ctx, a, b, p, q, 0.11, -s * 0.12);
      if (luck(i + 80) < 0.4) flick(ctx, p - s * 0.03, q + 0.03, p + s * far * (0.3 + 0.7 * luck(i + 60)), q + r * (0.14 + 0.16 * luck(i + 40)), 0.075, s * 0.08);
    });
    blades(ctx, x, y + r * 0.1, r * 0.3, 12, seed, eye, { root: 1.6 });
  });
  const plant = luck(141) < 0.42 ? bulrush : luck(141) < 0.72 ? plumes : flags;
  plant(ctx, all.filter((_, i) => (i < 5 ? i % 2 === 0 || luck(i) < 0.5 : luck(i) < 0.4)), at, seed, near, pal, eye);
  if (wet < 0.2) return;
  // Leaves that float, and what goes on around them.
  const pad = (a, b, k) => {
    ctx.moveTo(a + k, b);
    ctx.ellipse(a, b, k, k * 0.36, 0, 0, TAU * 0.9);
    ctx.lineTo(a, b);
  };
  const pads = [0, 1, 2].filter((i) => luck(i + 100) < 0.5).map((i) => [px + wide * (0.32 - 0.13 * i) * (luck(110) < 0.5 ? 1 : -1), py + deep * (0.08 + 0.12 * (i % 2)), 0.26 + 0.1 * luck(i + 120)]);
  ink(ctx, pal.land, near, () => pads.forEach((p) => pad(...p)));
  scratch(ctx, pal.soft, near, eye, () => pads.forEach((p) => pad(...p)));
  const [who, s] = [luck(8), luck(9) < 0.5 ? 1 : -1];
  if (who < 0.16) put(ctx, 'heron', px - s * wide * 0.36, py + deep * 0.16, pal, eye, { size: 1.5, turn: s, shadow: false, near });
  else if (who < 0.23) wisp(ctx, px + s * wide * 0.3, py - r * 0.42, seed, near, pal, eye);
  else if (who < 0.35 && pads.length) put(ctx, 'frog', pads[0][0], pads[0][1], pal, eye, { size: 0.36, turn: s, shadow: false });
  else if (who < 0.46) put(ctx, 'dragonfly', px + s * wide * 0.34, py - r * 0.5, pal, eye, { size: 0.5, turn: s, shadow: false });
  else if (who < 0.58) snag(ctx, px + s * wide * 0.3, py, s, seed, near, pal, eye);
  else if (who < 0.68) causeway(ctx, px + s * wide * 0.24, py, s, deep, seed, near, pal, eye);
  else if (who < 0.76 && wide > 1.6 * r) punt(ctx, px + s * wide * 0.16, py + deep * 0.12, s, near, pal, eye);
}

// Brown heads, as thick as a thumb.
function bulrush(ctx, heads, at, seed, near, pal, eye) {
  const thick = 0.17;
  const stem = (reed, from, to) => [...at(reed, from), ...at(reed, (from + to) / 2), ...at(reed, to)];
  ink(ctx, pal.ink, near, () => heads.forEach((reed) => swell(ctx, stem(reed, 0.8, 0.95), thick + eye.px, { taper: 0.25 })));
  ink(ctx, tinted(pal.soft, pal.card, 0.8), near, () => heads.forEach((reed) => swell(ctx, stem(reed, 0.8, 0.95), thick, { taper: 0.25 })));
  scratch(ctx, pal.ink, near * eye.see(thick, 2, 4), eye, () => heads.forEach((reed) => {
    const [[a, b], [c, d]] = [at(reed, 0.81), at(reed, 0.94)];
    for (const u of [0.02, 0.05]) dash(ctx, a + u, b, c + u, d);
  }));
}

// Reeds with feathers that all hang to the side away from the wind.
function plumes(ctx, heads, at, seed, near, pal) {
  ink(ctx, pal.soft, near, () => heads.forEach((reed, i) => {
    for (let j = 0; j < 11; j++) {
      const [a, b] = at(reed, 0.74 + 0.03 * j);
      const long = (0.62 - 0.045 * j) * (0.7 + 0.5 * speck(seed + i, j));
      flick(ctx, a, b, a + long * (j % 3 ? 0.8 : -0.4), b - long * (j % 3 ? 0.35 : 0.5), 0.06, j % 3 ? 0.3 : -0.2);
    }
  }));
}

// Blue flags: broad leaves like swords, and a flower or two to each.
function flags(ctx, heads, at, seed, near, pal, eye) {
  const edge = (i) => [-0.5 + 0.34 * i + 0.1 * speck(seed, i), 0.5 + 0.6 * speck(i, seed)];
  const [[x, y]] = [at(heads[0], 0)];
  ink(ctx, pal.soft, near, () => {
    for (let i = 0; i < 6; i++) flick(ctx, x + edge(i)[0], y + 0.1, x + 1.9 * edge(i)[0], y - 1.9 * edge(i)[1], 0.16, 0.1 * (i - 2.5) * 0.4);
  });
  const petals = (reed) => {
    const [a, b] = at(reed, 1);
    for (const [u, v, turn] of [[-0.13, 0.06, 0.7], [0.14, 0.07, -0.7], [0, -0.12, 1.57]]) {
      ctx.moveTo(a + u + 0.15 * Math.cos(turn), b + v + 0.15 * Math.sin(turn));
      ctx.ellipse(a + u, b + v, 0.15, 0.085, turn, 0, TAU);
    }
  };
  ink(ctx, tinted(pal.river, pal.card, 0.75), near, () => heads.forEach(petals));
  scratch(ctx, pal.ink, near, eye, () => heads.forEach(petals));
}

// A tree that the water has killed. It is white by now, and still a good place to
// look around from.
function snag(ctx, x, y, way, seed, near, pal, eye) {
  const tall = 0.85 + 0.5 * speck(seed, 143);
  const at = (line) => line.map((v, i) => (i % 2 ? y - v * tall : x + v * way));
  const limbs = [[0.05, 0.86, 0.38, 1.24, 0.86, 1.5, 1.16, 1.92], [0.66, 1.4, 1, 1.5, 1.32, 1.46], [-0.06, 1.28, -0.4, 1.66, -0.78, 1.82, -1, 2.2], [-0.56, 1.74, -0.84, 1.7, -1.1, 1.78], [0.02, 1.76, 0.24, 2.1, 0.3, 2.56], [0.4, 1.28, 0.5, 1.62, 0.46, 1.86]];
  const wide = [0.19, 0.11, 0.17, 0.1, 0.13, 0.09];
  const limb = (grow) => () => limbs.forEach((line, i) => swell(ctx, smooth(at(line), 1), wide[i] + grow, { taper: 0.9, from: 0.1 }));
  const trunk = rough(at([-0.3, -0.12, -0.19, 0.2, -0.17, 0.74, -0.2, 1.3, -0.1, 1.78, -0.14, 2.24, -0.02, 2.06, 0.06, 2.38, 0.1, 1.74, 0.07, 1.24, 0.15, 0.72, 0.17, 0.2, 0.3, -0.12]), 5 * eye.px, 0.06);
  ink(ctx, pal.ink, near, limb(1.1 * eye.px));
  ink(ctx, pal.card, near, limb(-0.4 * eye.px));
  ink(ctx, pal.card, near, () => trace(ctx, trunk));
  scratch(ctx, pal.ink, near, eye, () => {
    rungs(2 * tall, 3, eye, (t, much, v) => {
      const k = speck(seed + 3, v);
      dash(ctx, x + 0.13 - 0.06 * t, y - v, x + 0.13 - 0.06 * t - (0.05 + 0.12 * k) * much, y - v - 0.05);
    });
    for (const line of [[-0.08, 0.3, -0.05, 0.74, -0.09, 1.1], [0.02, 0.9, 0, 1.5], [-0.04, 1.5, -0.05, 1.9]]) trace(ctx, at(line));
  });
  ink(ctx, pal.ink, near, () => swell(ctx, trunk, 0.34 * eye.pen, { taper: 0.3 }));
  scratch(ctx, pal.water, near, eye, () => {
    for (let i = 0; i < 4; i++) dash(ctx, x - 0.34 - 0.1 * i, y + 0.14 + 0.07 * i, x + 0.34 + 0.06 * i, y + 0.14 + 0.07 * i);
  });
  if (speck(seed, 142) < 0.5) put(ctx, 'crow', ...at([0.9, 1.5]), pal, eye, { size: 0.5, turn: way, shadow: false });
}

// Long boards on posts, for those who know where they lead.
function causeway(ctx, x, y, way, deep, seed, near, pal, eye) {
  const far = deep + 0.9;
  const knee = [x + way * 0.5 * (speck(seed, 150) - 0.3), y - far * 0.04];
  const ways = [[knee, [x + way * 0.66, y - far * 0.5]], [[x - way * 0.7, y + far * 0.5], [knee[0] - 0.05 * way, knee[1] + 0.06]]];
  const deck = ([[a, b], [c, d]]) => [a - 0.34, b, a + 0.34, b + 0.03, c + 0.28, d + 0.02, c - 0.28, d];
  ink(ctx, pal.ink, near, () => {
    for (const [[a, b], [c, d]] of ways) for (const [u, v] of [[a, b], [mix(a, c, 0.55), mix(b, d, 0.55)]]) for (const s of [-0.28, 0.28]) swell(ctx, [u + s, v - 0.05, u + s, v + 0.42], 0.1, { taper: 0.1 });
  });
  for (const line of ways) {
    const [[a, b], [c, d]] = line;
    ink(ctx, pal.card, near, () => trace(ctx, [...deck(line).slice(0, 2), a - 0.34, b + 0.12, a + 0.34, b + 0.15, ...deck(line).slice(2)]));
    scratch(ctx, pal.ink, near, eye, () => {
      const top = deck(line);
      trace(ctx, [...top, top[0], top[1]]);
      trace(ctx, [a - 0.34, b, a - 0.34, b + 0.12, a + 0.34, b + 0.15, a + 0.34, b + 0.03]);
      for (const u of [-0.11, 0.12]) dash(ctx, a + u, b + 0.02, c + u * 0.82, d + 0.01);
      for (let i = 0; i < 6; i++) {
        const [t, u] = [speck(i, seed + 151), 0.5 * speck(i, seed + 152) - 0.25];
        dash(ctx, mix(a, c, t) + u, mix(b, d, t), mix(a, c, t + 0.14) + u, mix(b, d, t + 0.14));
      }
    });
  }
}

// A flat boat on a rope. Its owner is not far.
function punt(ctx, x, y, way, near, pal, eye) {
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + v * way));
  const hull = at([-1.2, 0.34, -0.98, 0, 0.94, 0, 1.3, 0.38, 1.12, 0.24, -1.04, 0.22]);
  ink(ctx, black(pal), near, () => trace(ctx, at([-1.2, 0.34, -0.9, 0.42, 1, 0.44, 1.3, 0.38, 1.1, 0.22, -1.04, 0.2])));
  ink(ctx, pal.card, near, () => trace(ctx, hull));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, [...hull, hull[0], hull[1]]);
    trace(ctx, at([-1.2, 0.34, -0.9, 0.42, 1, 0.44, 1.3, 0.38]));
    for (const u of [-0.5, 0.35]) trace(ctx, at([u, 0.22, u + 0.04, 0.43, u + 0.2, 0.43, u + 0.18, 0.22]));
    dash(ctx, ...at([-1, 0.1, 1.06, 0.1]));
    ctx.moveTo(...at([1.28, 0.36]));
    ctx.quadraticCurveTo(...at([1.6, 0.1]), ...at([1.86, 0.56]));
  });
  ink(ctx, pal.ink, near, () => {
    swell(ctx, at([1.88, 0, 1.86, 0.74]), 0.13, { taper: 0.1 });
    flick(ctx, ...at([-0.9, 0.5, 0.9, 0.34]), 0.05);
  });
  scratch(ctx, pal.water, near, eye, () => {
    for (let i = 0; i < 3; i++) dash(ctx, ...at([-0.9 + 0.2 * i, -0.08 - 0.07 * i, 0.9 - 0.1 * i, -0.08 - 0.07 * i]));
  });
}

// A light that leads people astray: a few fine strokes, and nothing when one
// gets there.
function wisp(ctx, x, y, seed, near, pal, eye) {
  scratch(ctx, pal.ink, near, eye, () => {
    for (const [k, bend] of [[1, 0.1], [0.62, -0.05], [0.3, 0.04]]) {
      ctx.moveTo(x + 0.1 * k + bend, y - 0.62 * k);
      ctx.bezierCurveTo(x + bend - 0.05 * k, y - 0.3 * k, x - 0.34 * k, y - 0.1 * k, x - 0.2 * k, y + 0.16 * k);
      ctx.bezierCurveTo(x - 0.1 * k, y + 0.32 * k, x + 0.24 * k, y + 0.3 * k, x + 0.26 * k, y + 0.06 * k);
      ctx.bezierCurveTo(x + 0.28 * k, y - 0.16 * k, x + 0.04 * k, y - 0.26 * k, x + 0.1 * k + bend, y - 0.62 * k);
    }
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + 0.2;
      const [far, long] = [0.52 + 0.1 * speck(seed, i), 0.1 + 0.14 * speck(i, seed)];
      dash(ctx, x + Math.cos(a) * far, y - 0.08 + Math.sin(a) * far, x + Math.cos(a) * (far + long), y - 0.08 + Math.sin(a) * (far + long));
    }
    for (let i = 0; i < 4; i++) dash(ctx, x - 0.16 + 0.05 * i, y + 0.98 + 0.07 * i, x + 0.2 - 0.04 * i, y + 0.98 + 0.07 * i);
  });
}

// How many courses of stone a pyramid has. From further away one sees every
// second or every fourth of them.
const COURSES = 36;

// A pyramid, with a bright side and a dark one.
export function pyramid(ctx, { x, y, w, seed }, pal, eye) {
  const roll = dice(seed);
  const [h, foot] = [w * 0.72, x + w * (0.12 + 0.1 * roll())];
  const near = eye.see(w, 30, 46);
  const p = { x, y, w, h, seed, near, top: y - h, sides: [[x - w / 2, y, foot, y + w * 0.05], [foot, y + w * 0.05, x + w / 2, y - w * 0.05]], rows: courses(seed) };
  if (near < 1) hewnAfar(ctx, p, pal, eye);
  if (near) oldStones(ctx, p, pal, eye);
  deepShade(ctx, p, pal, eye);
}

// From afar every fourth course or so is enough, and no edge is quite straight.
function hewnAfar(ctx, p, pal, eye) {
  const { x, w, seed, near, top, sides: [[lx, ly, fx, fy], [, , rx, ry]] } = p;
  const { pen } = eye;
  const alpha = few(near);
  ink(ctx, pal.soft, alpha, () => {
    // Its shade, and sand that lies against it.
    for (let i = 0; i < 4; i++) lash(ctx, mix(rx, fx, i / 4), mix(ry, fy, i / 4) + 0.3, rx + w * (0.2 - 0.05 * i), mix(ry, fy, i / 4) + 0.5, 0.5 * pen);
  });
  ink(ctx, pal.land, alpha, () => trace(ctx, [lx, ly, x, top, rx, ry, fx, fy]));
  ink(ctx, pal.shade, alpha, () => trace(ctx, [x, top, fx, fy, rx, ry]));
  const edge = (line) => rough(line, 3.4 * eye.px, 0.02);
  ink(ctx, pal.ink, alpha, () => {
    swell(ctx, edge([lx, ly, x, top]), 0.62 * pen, { taper: 0.4 });
    swell(ctx, edge([x, top, fx, fy]), 0.7 * pen, { taper: 0.5 });
    swell(ctx, edge([x, top, rx, ry]), 1.1 * pen, { taper: 0.4 });
    swell(ctx, [lx, ly, fx, fy, rx, ry], 0.7 * pen, { taper: 0.3 });
    for (let i = 1; i < 9; i++) {
      const much = room(i, p.h / 9, 1.9, eye);
      if (much < 0.05) continue;
      const t = p.rows[4 * i];
      const [k, l] = [speck(seed, 40 + i), speck(40 + i, seed)];
      // Where the sun is brightest the line is broken.
      const gap = 0.12 + 0.5 * k;
      for (const [from, to] of [[0.02, gap], [gap + 0.1 + 0.16 * l, 1]]) lash(ctx, ...on(p, 0, from, t), ...on(p, 0, mix(from, to, much), t), 0.4 * pen * much);
      lash(ctx, ...on(p, 1, 0, t), ...on(p, 1, much, t), 0.4 * pen * much);
    }
    for (const [from, to, far] of [[-0.12, 0.3, 0.25], [0.5, 0.8, 0.5]]) lash(ctx, ...on(p, 0, from, 1 + 0.012 * far), ...on(p, 0, to, 1.02), 0.5 * pen, 0.03);
  });
}

// Strokes up the dark side, close together at its foot and ever fewer towards the
// top. They go when one can see the stones.
function deepShade(ctx, p, pal, eye) {
  const alpha = 0.85 * (1 - eye.see(p.w, 66, 120));
  const wide = p.w * 0.36;
  ink(ctx, pal.ink, alpha, () => {
    for (let i = 1; i < 32; i++) {
      const apart = ((i & -i) * wide) / 32;
      const from = (1.7 * eye.dim * eye.px) / apart;
      const k = speck(p.seed, i);
      const to = 1 - 0.3 * (i / 32) * k;
      if (from + 0.1 * k < to) lash(ctx, ...on(p, 1, i / 32, from + 0.1 * k), ...on(p, 1, i / 32, to), 0.42 * eye.pen);
    }
  });
}

// The same from up close: every course of it, and what lies at its foot.
function oldStones(ctx, p, pal, eye) {
  const { x, y, w, h, seed, near, top, sides: [, [fx, fy]] } = p;
  const { pen } = eye;
  p.walls = [0, 1, 2].map((n) => walls(p, n, eye.see(h / COURSES, 1.6, 6)));
  p.cased = speck(seed, 90) < 0.5 ? 0.2 + 0.14 * speck(seed, 91) : 0;
  p.taken = speck(seed, 92) < 0.45 ? 0.2 + 0.1 * speck(seed, 93) : 0;
  const [west, middle, east] = p.walls.map((all) => [...all.flatMap((o) => o.line), x, top]);
  shadeBeside(ctx, p, pal, eye);
  ink(ctx, pal.land, near, () => trace(ctx, [...west, ...back(east), fx, fy]));
  ink(ctx, pal.shade, near, () => trace(ctx, [...middle, ...back(east)]));
  darkSide(ctx, p, pal, eye);
  brightSide(ctx, p, pal, eye);
  const even = { taper: 0.6, from: 0.3 };
  ink(ctx, pal.ink, near, () => {
    swell(ctx, west, 0.62 * pen, even);
    swell(ctx, middle, 0.55 * pen, even);
    swell(ctx, east, 0.9 * pen, even);
    swell(ctx, [x - w / 2, y, fx, fy], 0.5 * pen, even);
    swell(ctx, [fx, fy, x + w / 2, y - w * 0.05], 0.6 * pen, even);
  });
  before(ctx, p, pal, eye);
}

// How far down from the top each course ends. No two are as high, and the
// largest stones are at the foot.
function courses(seed) {
  const out = [0];
  for (let j = 1; j <= COURSES; j++) out.push(out[j - 1] + (0.75 + 0.6 * speck(seed, j)) * (1 + (0.7 * j) / COURSES));
  return out.map((v) => v / out[COURSES]);
}

// A spot on one side: how far along, and how far down from the top.
function on({ x, top, sides }, side, s, t) {
  const [ax, ay, bx, by] = sides[side];
  return [x + t * (ax + (bx - ax) * s - x), top + t * (ay + (by - ay) * s - top)];
}

// The edges, from the foot up to the top: two against the sky and the one
// between the sides. Up close they are steps, and the steps are worn. For each
// course: its line, and where its last stone ends.
function walls(p, n, grown) {
  const [side, s] = [[0, 0], [0, 1], [1, 1]][n];
  const out = [];
  let gone = 0;
  // The last three are too small to have steps.
  for (let j = COURSES; j > 3; j--) {
    const [ax, ay] = on(p, side, s, p.rows[j]);
    const [bx, by] = on(p, side, s, p.rows[j - 1]);
    const [luck, own] = [speck(p.seed + n, j), speck(j, p.seed + n)];
    // How far this step stands back. Here and there some stones have gone.
    gone = luck < 0.1 ? 1 + own : gone > 1 ? gone * 0.6 : 0;
    const wall = mix(ax, bx, 0.05 + 0.7 * own + (n === 1 ? 0 : gone)) + (n === 1 ? 0.3 * (luck - 0.5) : 0);
    const [high, lead] = [ay - by, (bx - ax) * (0.2 + 0.5 * luck)];
    const worn = 0.15 + 0.5 * luck * own;
    out.push({
      end: mix(ax, wall, grown),
      line: [mix(ax, wall - 0.12 * lead, grown), ay, mix(mix(ax, bx, 0.5 - 0.5 * worn), wall + 0.1 * lead, grown), ay - high * (1 - worn), mix(mix(ax, bx, 0.94), wall + lead * (0.3 + worn), grown), by + high * 0.12 * own * grown],
    });
  }
  return out;
}

// How well one can see a course: every fourth from the start, those halfway
// between them later, and the rest last.
const rank = (j) => (j % 4 === 0 ? 1 : j % 2 ? 4 : 2);
const shown = ({ h }, which, eye) => (which === 1 ? 1 : eye.see((4 * h) / COURSES / which, 2.3, 4.4));
const seen = (p, j, eye) => shown(p, rank(j), eye);

// Calls for every stone on one side that is on this piece of the map, with its
// corners, its course and a number of its own.
function stones(p, side, eye, draw, only = 0) {
  const [left, , right] = p.sides[side];
  for (let j = 1; j <= COURSES; j++) {
    if (only && rank(j) !== only) continue;
    const [low, high] = [p.rows[j], p.rows[j - 1]];
    if (!seen(p, j, eye) || !eye.near(p.x, p.top + p.h * low, p.w * 0.6)) continue;
    const long = (right - left) * low;
    const roll = dice(p.seed + 7919 * j + 31 * side);
    const ends = p.walls.map((all) => all[COURSES - j]?.end);
    let s = 0;
    for (let i = 0; s < long; i++) {
      let next = s + 0.7 + 1.3 * roll();
      if (long - next < 0.7) next = long;
      const [ax, ay] = on(p, side, s / long, low);
      const [bx, by] = on(p, side, next / long, low);
      const it = { j, s: (s + next) / 2 / long, ax, ay, bx, by, tall: p.h * (low - high), k: speck(p.seed + j * 3 + side, i), last: next === long };
      // The first and the last one end where the wall does.
      if (ends[0] !== undefined && !i) it.ax = ends[side];
      if (ends[0] !== undefined && it.last) it.bx = ends[side + 1];
      s = next;
      if (it.bx > it.ax && eye.near((ax + bx) / 2, ay, bx - ax + 1)) draw(it);
    }
  }
}

// Draws around them with the finest pen, fainter where a course has only just
// come up.
function blocks(ctx, p, side, pal, alpha, eye, draw) {
  for (const which of [1, 2, 4]) scratch(ctx, pal.ink, alpha * shown(p, which, eye), eye, () => stones(p, side, eye, draw, which));
}

function brightSide(ctx, p, pal, eye) {
  const { seed, near } = p;
  const fine = eye.see(1.2, 5, 9);
  const close = eye.see(0.14, 1.4, 2.6);
  // Where the sun is so bright that the pen is lifted, and what is left of the
  // smooth stones that once covered it all.
  const sunny = (s, j) => Math.sin(s * 5 + seed) + Math.sin(j * 0.33 + s * 3 + seed * 1.3) > 0.5;
  const cased = (s, j) => p.rows[j] < p.cased * (1 + 0.24 * Math.sin(s * 11 + seed) + 0.16 * Math.sin(s * 29 + seed * 2));
  // Some stones have been carried off to build stables, most of them from one
  // spot if there was a way up.
  const lost = ({ j, s, k }) => j > 7 && j < COURSES - 1 && !cased(s, j) && speck(seed + j, k * 97) < (p.taken && Math.hypot((s - p.taken) * 6, (j - 25) / 5) < 1 ? 0.3 : 0.012);
  blocks(ctx, p, 0, pal, 0.92 * near, eye, ({ j, s, ax, ay, bx, by, k, tall }) => {
    if (j === COURSES || (cased(s, j) ? k < 0.86 && cased(s, j + 1) : sunny(s, j) && k < 0.6)) return;
    dash(ctx, ax, ay + (k - 0.5) * tall * 0.1, bx, by + (k - 0.5) * tall * 0.1);
  });
  // The pen presses where a stone stands in a deep crack, and under the edge of
  // the smooth ones.
  ink(ctx, pal.ink, near * eye.see(p.h / COURSES, 2.6, 5), () => stones(p, 0, eye, ({ j, s, ax, ay, bx, by, k, tall }) => {
    if (j === COURSES || cased(s, j + 1)) return;
    const rim = cased(s, j);
    if (rim || k > 0.8) lash(ctx, ax, ay, rim ? bx : mix(ax, bx, 0.4 + 2 * (1 - k)), by - 0.1 * tall, (rim ? 0.62 : 0.42) * eye.pen, 0.01);
  }));
  if (!fine) return;
  blocks(ctx, p, 0, pal, 0.85 * near * fine, eye, (it) => {
    const { j, s, ax, ay, bx, by, k, tall, last } = it;
    if (cased(s, j) || lost(it) || (sunny(s, j) && k < 0.45)) return;
    // The joints, which are upright, and the worn edges of the stones.
    const [lip, worn, own] = [tall * 0.8 * (0.88 + 0.14 * k), 0.05 + 0.14 * k, speck(k, j)];
    if (!last) dash(ctx, bx + (k - 0.5) * 0.08, by - lip + worn, bx, by - tall * 0.06);
    if (close) {
      bow(ctx, [bx - worn, by - lip + 0.02], [(ax + bx) / 2, (ay + by) / 2 - lip - 0.05 * (k - 0.4)], [ax, ay - lip], close);
      bow(ctx, [bx, by - lip + worn], [bx, by - lip], [bx - worn, by - lip + 0.02], close);
    }
    if (own < 0.34) {
      // Some are round on the side that is turned from the light.
      rungs(Math.min(0.55, (bx - ax) * 0.4), 2.5, eye, (t, much, v) => dash(ctx, bx - v, by - tall * 0.1, bx - v + 0.02, by - tall * (0.1 + 0.62 * (1 - t) * (0.6 + 0.5 * speck(v, k)) * much)));
    } else if (own < 0.42) {
      // Some are cracked.
      const c = mix(ax, bx, 0.25 + 0.4 * k);
      trace(ctx, rough([c, ay - lip, c + 0.06, ay - lip * 0.62, c - 0.03, ay - lip * 0.3], 3 * eye.px, 0.14));
      dash(ctx, c + 0.06, ay - lip * 0.62, c + 0.16, ay - lip * 0.42);
    } else if (own < 0.7 && close) {
      for (let i = 0; i < 5; i++) {
        const [u, v] = [mix(ax, bx, 0.12 + 0.76 * speck(k, i)), ay - tall * (0.12 + 0.55 * speck(i, k))];
        dash(ctx, u, v, u + eye.px * 0.8 * close, v);
      }
    }
  });
  // Where one is gone the light falls on the floor of the hole, but not into it.
  const holes = [];
  stones(p, 0, eye, (it) => {
    if (lost(it)) holes.push(it);
  });
  ink(ctx, pal.shade, near * fine, () => {
    for (const { ax, ay, bx, by, tall } of holes) trace(ctx, [ax, ay - tall, bx, by - tall, bx, by, ax, ay]);
  });
  ink(ctx, black(pal), 0.78 * near * fine, () => {
    for (const { ax, ay, bx, by, tall, k } of holes) {
      const w = bx - ax;
      trace(ctx, [ax, ay - tall, bx, by - tall, bx - 0.1 * w, by - tall * (0.5 + 0.2 * k), ax + 0.3 * w, ay - tall * (0.3 + 0.2 * k), ax + 0.18 * w, ay, ax, ay]);
    }
  });
  scratch(ctx, pal.ink, near * fine, eye, () => {
    for (const { ax, ay, bx, by, tall } of holes) trace(ctx, [ax, ay, ax, ay - tall, bx, by - tall, bx, by, ax, ay]);
  });
}

function darkSide(ctx, p, pal, eye) {
  const { seed, near } = p;
  const [left, , right] = p.sides[1];
  const fine = eye.see(1.2, 5, 9);
  const ledge = eye.see(p.h / COURSES, 3.5, 6);
  // The ledges face the sky, and are bright here too.
  ink(ctx, pal.land, near * ledge * 0.85, () => stones(p, 1, eye, ({ ax, ay, bx, by, tall, k }) => {
    const high = tall * (0.76 + 0.12 * k);
    trace(ctx, [ax, ay - high, bx, by - high, bx, by - tall * 0.98, ax, ay - tall * 0.98]);
  }));
  // Strokes down the walls, thickest where the dark side begins.
  const ends = p.walls[2].map((o) => (p.walls[2].length > 1 ? o.end : Infinity));
  const gap = eye.gap(2.3);
  const young = Math.min(1, ((gap * eye.k) / (2.3 * eye.dim) - 1) * 1.6);
  scratch(ctx, pal.ink, near * 0.8, eye, () => {
    for (let j = 4; j <= COURSES; j++) {
      const long = (right - left) * p.rows[j];
      const tall = p.h * (p.rows[j] - p.rows[j - 1]);
      if (!eye.near(left, p.top + p.h * p.rows[j], p.w)) continue;
      const most = Math.min(1, (long * eye.k) / 14);
      for (let i = 1; i * gap < long; i++) {
        if (i % 2 && young < 0.02) continue;
        const u = i * gap;
        const s = u / long;
        const luck = speck(seed + u, j);
        const stone = speck(Math.floor(u / 1.1 + j * 0.37), seed + j);
        const dark = (1.12 - 0.5 * s - 0.2 * p.rows[j] ** 2 - 0.3 * stone) * most;
        if (luck > dark + 0.2) continue;
        const [a, b] = on(p, 1, s, p.rows[j]);
        if (a > ends[COURSES - j] - 0.1) break;
        const from = mix(1, 0.76, ledge) * tall;
        const to = from * (1 - Math.min(1, dark + 0.25 - 0.4 * luck) * (i % 2 ? young : 1));
        dash(ctx, a + 0.14 * from, b - from, a + 0.14 * to, b - to);
      }
    }
  });
  blocks(ctx, p, 1, pal, 0.95 * near, eye, ({ j, ax, ay, bx, by, tall, k, last }) => {
    if (j < 4) return;
    if (j < COURSES) dash(ctx, ax, ay, bx, by);
    if (!last && k > 0.3) dash(ctx, bx, by - tall * 0.8 * fine, bx, by);
  });
}

// The shade it throws on the sand.
function shadeBeside(ctx, { w, seed, near, sides: [, [fx, fy, rx, ry]] }, pal, eye) {
  scratch(ctx, pal.soft, 0.8 * near, eye, () => rungs(fy - ry, 2.6, eye, (t, much, v) => {
    const k = speck(seed, v);
    const from = mix(rx, fx, t);
    dash(ctx, from, ry + v, from + w * (0.2 - 0.12 * t) * (0.6 + 0.6 * k) * much, ry + v + 0.1 * k);
  }));
}

// What there is at its foot: sand, stones that have come down, the way in, and
// whoever has come to see it.
function before(ctx, p, pal, eye) {
  const { w, seed, sides: [[lx, ly, fx, fy], [, , rx, ry]] } = p;
  const luck = (i) => speck(seed, 100 + i);
  const s = 0.44 + 0.16 * luck(0);
  const at = (t) => [mix(lx, fx, t), mix(ly, fy, t)];
  const way = [gable, breakIn, porch][Math.floor(3 * luck(6))];
  // It takes up so much room to each side.
  const room = way === porch ? 5.3 : 2.9;
  way(ctx, p, s, pal, eye);
  drift(ctx, lx - w * (0.06 + 0.1 * luck(7)), ly + 0.5, at(0.16 + 0.2 * luck(8))[0], at(0.24)[1] + 0.7, 0.8 + 1.5 * luck(1), seed, pal, eye, { peak: 0.34 + 0.2 * luck(9) });
  drift(ctx, at(0.72)[0], at(0.72)[1] + 0.5, mix(fx, rx, 0.4), mix(fy, ry, 0.4) + 0.5, 0.6 + 0.9 * luck(2), seed + 1, pal, eye, { peak: 0.45 });
  drift(ctx, mix(fx, rx, 0.35 + 0.2 * luck(11)), mix(fy, ry, 0.45) + 0.4, rx + w * (0.08 + 0.08 * luck(12)), ry + 0.6, 1 + 1.3 * luck(3), seed + 2, pal, eye, { peak: 0.4 + 0.2 * luck(13) });
  const [a, b] = at(s);
  // Some of the stones that were taken never got any further.
  for (let i = 0; i < (p.taken ? 11 : 6); i++) {
    const [c, d] = at(i < 5 ? 0.03 + 0.94 * spread(i) : p.taken + 0.2 * (spread(i) - 0.5));
    if (Math.abs(c - a) > room - 0.4) hewn(ctx, c, d + 0.3 + 0.5 * luck(10 + i), 0.5 + 0.7 * luck(20 + i), 0.35 + 0.35 * luck(30 + i), seed + i, pal, eye);
  }
  const scene = Math.floor(4 * luck(4));
  if (scene === 0) {
    put(ctx, 'camel', a - room - 2.1, b + 2.2, pal, eye, { size: 1.25 });
    put(ctx, 'gazer', a - room - 0.2, b + 2.4, pal, eye, { size: 1.1 });
    put(ctx, 'traveler', a + 1.9, b + 1.7, pal, eye, { size: 1.1, turn: -1 });
  } else if (scene === 1) {
    for (let i = 0; i < 3; i++) {
      const [c, d] = [a - room - 0.7 - 2.9 * i, b + 2.9 + 0.25 * speck(i, seed)];
      put(ctx, 'mount', c, d, pal, eye, { size: 1.25 });
      put(ctx, 'rider', c + 0.05, d - 1.62, pal, eye, { size: 0.95, shadow: false });
    }
    put(ctx, 'nomad', a - room + 1.6, b + 2.9, pal, eye, { size: 1.1 });
  } else if (scene === 2) {
    const side = luck(5) < 0.5 ? -1 : 1;
    sphinx(ctx, a - side * (room + 2.5), b + 2.2, side, seed, pal, eye);
  } else for (const u of [-room, room]) obelisk(ctx, a + u, b + 1.6, seed + u, pal, eye);
}

// A hole that thieves have made, with the rope by which they came down.
function breakIn(ctx, p, s, pal, eye) {
  const { seed } = p;
  const near = eye.see(1.3, 3.4, 6) * p.near;
  const [x, y] = on(p, 0, s, p.rows[COURSES - 7]);
  if (!near || !eye.near(x, y, 6)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + v));
  const rim = at([-1.5, -0.1, -1.7, 0.5, -1.3, 0.62, -1.42, 1.1, -0.9, 1.24, -0.8, 1.75, -0.1, 1.86, 0.1, 2.1, 0.7, 2, 0.8, 1.5, 1.3, 1.34, 1.2, 0.8, 1.6, 0.66, 1.5, 0.1, 1.1, -0.16, 0.2, -0.05, -0.7, -0.22]);
  ink(ctx, tinted(pal.shade, pal.land), near, () => trace(ctx, rim));
  ink(ctx, black(pal), 0.86 * near, () => trace(ctx, at([-1, 0.1, -1.1, 0.5, -0.8, 0.66, -0.7, 1.2, -0.2, 1.3, 0.2, 1.5, 0.6, 1.35, 0.7, 0.9, 1.05, 0.7, 1, 0.2, 0.2, 0.06])));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, [...rim, rim[0], rim[1]]);
    // Edges of the stones that one looks at from the side.
    for (const l of [[-1.42, 1.1, -0.72, 1.1], [-1.3, 0.62, -0.84, 0.6], [0.8, 1.5, 0.58, 1.34], [1.2, 0.8, 0.86, 0.78], [-0.8, 1.75, -0.5, 1.26], [1.5, 0.1, 1.02, 0.2]]) dash(ctx, ...at(l));
    rungs(3.2, 2.3, eye, (t, much, v) => {
      const k = speck(seed, v);
      const u = v - 1.6;
      const roof = 1.95 - 0.85 * Math.abs(u) - 0.1;
      dash(ctx, x + u, y - roof, x + u - 0.05, y - roof + (0.2 + 0.4 * k) * much);
    });
  });
  ink(ctx, pal.ink, near, () => {
    swell(ctx, rim.slice(0, 20), 0.75 * eye.pen, { taper: 0.4 });
    // The rope is tied to a stone, and hangs down.
    swell(ctx, smooth(at([0.5, 0.2, 0.62, -0.5, 0.5, -1.4, 0.66, -2.6, 0.4, -3.4, 0.9, -3.7]), 2), 0.06, { taper: 0.1 });
  });
  for (const [u, v, k] of [[-1.9, -0.55, 0.62], [-0.9, -0.5, 0.42], [1.7, -0.5, 0.55]]) hewn(ctx, x + u, y - v, k, k * 0.7, seed + u, pal, eye);
  put(ctx, 'traveler', x - 0.55, y - 0.02, pal, eye, { size: 1.05, shadow: false });
}

// A small temple that leans against the foot of it.
function porch(ctx, p, s, pal, eye) {
  const { seed } = p;
  const near = eye.see(1.3, 3.4, 6) * p.near;
  const [x, y] = [on(p, 0, s, 1)[0], on(p, 0, s, 1)[1] + 0.8];
  if (!near || !eye.near(x, y - 2, 6)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + v));
  const part = (line, color = pal.card) => {
    solid(ctx, color, pal.ink, near, eye, () => trace(ctx, at(line)));
  };
  const dark = tinted(pal.shade, pal.land);
  // Its side, its hall, the roof and the steps.
  part([2.9, 0, 3.9, 0.55, 3.9, 3.3, 2.9, 2.95], dark);
  part([-2.9, 0.3, 2.9, 0.3, 2.9, 2.9, -2.9, 2.9], dark);
  ink(ctx, black(pal), 0.88 * near, () => trace(ctx, at([-0.55, 0.3, 0.55, 0.3, 0.5, 2, -0.5, 2])));
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    rungs(5.8, 2.2, eye, (t, much, v) => {
      const k = speck(seed, v);
      if (Math.abs(v - 2.9) > 0.6) dash(ctx, x - 2.9 + v, y - 2.4, x - 2.9 + v, y - 2.4 + (0.6 + 1.2 * k) * much);
    });
    rungs(1, 2.2, eye, (t, much, v) => dash(ctx, x + 2.9 + v, y - 0.55 * v, x + 2.9 + v, y - 0.55 * v - (1.4 + speck(v, seed)) * much));
  });
  for (const u of [-2.45, -1.15, 1.15, 2.45]) {
    // Columns like bundles of reed, tied below the top.
    part([u - 0.3, 0.3, u + 0.3, 0.3, u + 0.25, 1.9, u + 0.42, 2.25, u + 0.28, 2.42, u - 0.28, 2.42, u - 0.42, 2.25, u - 0.25, 1.9]);
    ink(ctx, pal.shade, near, () => trace(ctx, at([u + 0.04, 0.3, u + 0.3, 0.3, u + 0.25, 1.9, u + 0.42, 2.25, u + 0.28, 2.42, u + 0.04, 2.42])));
    scratch(ctx, pal.ink, 0.8 * near, eye, () => {
      for (const v of [-0.14, 0, 0.12, 0.2]) dash(ctx, ...at([u + v, 0.36, u + v, 0.36 + 1.84 * eye.see(0.13, 0.7, 1.4)]));
      for (const v of [1.75, 1.85, 1.95]) dash(ctx, ...at([u - 0.27, v, u + 0.27, v]));
    });
  }
  part([-3.1, 2.42, 3.1, 2.42, 3.2, 3.05, -3.2, 3.05]);
  part([3.1, 2.42, 4.05, 2.95, 4.15, 3.5, 3.2, 3.05], dark);
  part([-3.2, 3.05, 3.2, 3.05, 4.15, 3.5, -2.3, 3.5], pal.land);
  part([-3.3, 0, 3.2, 0, 3.2, 0.3, -3.3, 0.3]);
  part([-3.7, -0.3, 3.5, -0.3, 3.5, 0, -3.7, 0]);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, at([-3.1, 2.42, 3.1, 2.42, 4.05, 2.95]), 0.6 * eye.pen, { taper: 0.4 });
    swell(ctx, at([-3.7, -0.3, 3.5, -0.3, 3.5, 0]), 0.6 * eye.pen, { taper: 0.4 });
  });
  scratch(ctx, pal.ink, near * eye.see(0.3, 4, 7), eye, () => {
    ctx.moveTo(x + 0.17, y - 2.74);
    ctx.arc(x, y - 2.74, 0.17, 0, TAU);
    for (const u of [-1, 1]) for (let i = 0; i < 6; i++) dash(ctx, x + u * (0.25 + 0.02 * i), y - 2.82 + 0.035 * i, x + u * (1.3 - 0.12 * i), y - 2.86 + 0.05 * i);
    for (let i = 0; i < 9; i++) dash(ctx, ...at([-2.8 + 0.32 * i, 0.02, -2.8 + 0.32 * i + 0.02, 0.02 + 0.2 * speck(seed, i)]));
  });
  put(ctx, 'gazer', x - 1.8, y + 0.9, pal, eye, { size: 1.1 });
}

// Slabs that lean together over a door, deep in the broken wall, and steps up
// to it.
function gable(ctx, p, s, pal, eye) {
  const { seed } = p;
  const near = eye.see(1.3, 3.4, 6) * p.near;
  if (!near) return;
  const [x, y] = on(p, 0, s, p.rows[COURSES - 4]);
  const low = on(p, 0, s, 1)[1] + 0.9;
  if (!eye.near(x, y, 7)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + v));
  const bold = eye.see(1.3, 5, 14);
  const stone = (line, color = pal.card) => {
    solid(ctx, color, pal.ink, near, eye, () => trace(ctx, at(line)));
    return at(line);
  };
  // The niche, and the shade that its left side throws into it.
  const niche = [-2.7, 0, -2.66, 0.8, -2.3, 0.84, -2.35, 1.7, -2.6, 1.75, -2.5, 2.5, -1.9, 2.55, -1.95, 3.3, -1.1, 3.36, -1, 4, 0.9, 4.05, 1, 3.4, 1.8, 3.3, 1.75, 2.6, 2.4, 2.5, 2.3, 1.7, 2.7, 1.62, 2.6, 0.8, 2.9, 0.75, 2.8, 0];
  stone(niche, tinted(pal.shade, pal.land));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => rungs(5.3, 2.3, eye, (t, much, v) => {
    const u = v - 2.6;
    const top = 3.9 - 0.62 * Math.abs(u);
    const long = (u < -1 ? 1.5 : 0.75) * (0.6 + 0.6 * speck(v, seed)) * much;
    dash(ctx, x + u, y - top, x + u - 0.12 * long, y - top + long);
    if (u < -1.5) dash(ctx, x + u, y - 1.2, x + u - 0.08, y - 1.2 + 1.1 * much * speck(seed, v));
  }));
  ink(ctx, pal.ink, near, () => swell(ctx, at(niche.slice(0, 26)), 0.7 * eye.pen, { taper: 0.5 }));
  const beams = [
    [-2.25, 1.25, -2.3, 1.95, -0.02, 3.6, 0, 2.75], [2.25, 1.2, 2.32, 1.9, 0, 3.6, 0, 2.75],
    [-1.75, 1.1, -1.78, 1.6, 0, 2.75, 0, 2.05], [1.75, 1.1, 1.8, 1.58, 0, 2.75, 0, 2.05],
  ];
  ink(ctx, black(pal), 0.85 * near, () => trace(ctx, at([-1.4, 1.35, 0, 2.2, 1.4, 1.35])));
  for (const b of beams) stone(b);
  stone([-1.55, 1.12, -1.5, 1.62, 1.52, 1.6, 1.55, 1.1]);
  stone([-1.3, 0, -0.5, 0, -0.5, 1.12, -1.26, 1.12]);
  const right = stone([0.5, 0, 1.3, 0, 1.28, 1.12, 0.5, 1.12]);
  ink(ctx, pal.shade, near, () => {
    trace(ctx, right);
    trace(ctx, at(beams[1]));
    trace(ctx, at(beams[3]));
  });
  ink(ctx, black(pal), 0.92 * near, () => trace(ctx, at([-0.5, 0, 0.4, 0, 0.42, 1, 0.5, 1.12, -0.5, 1.12])));
  ink(ctx, pal.ink, near * bold, () => {
    for (const b of [[-2.25, 1.25, 0, 2.75, 2.25, 1.2], [-1.75, 1.1, 0, 2.05, 1.75, 1.1], [-1.55, 1.12, 1.55, 1.1], [1.3, 0, 1.28, 1.12]]) swell(ctx, at(b), 0.6 * eye.pen, { taper: 0.3 });
  });
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    rungs(2.1, 2.5, eye, (t, much, v) => {
      // Across the two slabs that lean to the left, which are in the shade.
      const [k, side] = [speck(v, seed), (b) => at([mix(b[6], b[0], t), mix(b[7], b[1], t) + 0.04])];
      dash(ctx, ...side(beams[1]), side(beams[1])[0] + 0.05, side(beams[1])[1] - (0.25 + 0.4 * k) * much);
      dash(ctx, ...side(beams[3]), side(beams[3])[0] + 0.04, side(beams[3])[1] - (0.15 + 0.3 * k) * much);
    });
    for (const c of [-1.4, -0.7, 0.8]) trace(ctx, rough(at([c, 2.7 - 0.55 * Math.abs(c), c + 0.12, 2.35 - 0.55 * Math.abs(c), c, 2.05 - 0.45 * Math.abs(c)]), 3 * eye.px, 0.12));
    // A sun with wings over the door.
    const disk = eye.see(0.3, 4, 7);
    if (disk) {
      ctx.moveTo(x + 0.13, y - 1.36);
      ctx.arc(x, y - 1.36, 0.13, 0, TAU);
      for (const u of [-1, 1]) for (let i = 0; i < 6; i++) dash(ctx, x + u * (0.2 + 0.02 * i), y - 1.42 + 0.03 * i, x + u * (1.05 - 0.1 * i) * disk, y - 1.44 + 0.045 * i);
    }
  });
  stairs(ctx, x, y, low, [0.8, 1.15], seed, near, pal, eye);
  put(ctx, 'traveler', x + 0.2, mix(y, low, 0.35 + 0.4 * speck(seed, 105)), pal, eye, { size: 1.05, shadow: false });
}

// Steps that come down towards us between two low walls.
function stairs(ctx, x, y, low, [narrow, wide], seed, near, pal, eye) {
  const spot = (u, t) => [x + u * mix(narrow, wide, t), mix(y, low, t)];
  ink(ctx, pal.card, near, () => trace(ctx, [...spot(-1, 0), ...spot(1, 0), ...spot(1, 1), ...spot(-1, 1)]));
  const n = Math.round((low - y) / 0.3);
  const tread = eye.see(0.3, 4, 7);
  scratch(ctx, pal.ink, near * eye.see(0.3, 1.6, 3), eye, () => {
    for (let i = 0; i <= n; i++) {
      const k = speck(seed, i);
      ctx.moveTo(...spot(-1, i / n));
      ctx.quadraticCurveTo(...spot(0.3 * (k - 0.5), (i + 0.1 * k) / n), ...spot(1, i / n));
      if (i === n || !tread) continue;
      // Every step is worn, and dark under its edge.
      dash(ctx, ...spot(-0.98, (i + 0.26) / n), ...spot(-0.98 + 1.9 * tread * (0.5 + 0.5 * k), (i + 0.28) / n));
      rungs(0.9, 2.4, eye, (t, much, v) => dash(ctx, x + spot(1, i / n)[0] - x - v, spot(0, (i + 0.28) / n)[1], x + spot(1, i / n)[0] - x - v, spot(0, (i + 0.28 + 0.6 * (1 - t) * much) / n)[1]));
    }
  });
  for (const u of [-1, 1]) {
    const cheek = [...spot(u - 0.18, -0.03), ...spot(u + 0.18, -0.03), ...spot(u + 0.18, 1.04), ...spot(u - 0.18, 1.04)];
    ink(ctx, pal.card, near, () => trace(ctx, cheek));
    if (u > 0) ink(ctx, pal.shade, near, () => trace(ctx, cheek));
    scratch(ctx, pal.ink, near, eye, () => {
      trace(ctx, [...cheek, cheek[0], cheek[1]]);
      for (let i = 1; i < 6; i++) dash(ctx, ...spot(u - 0.18, i / 6 + 0.02 * u), ...spot(u + 0.18, i / 6));
    });
  }
  ink(ctx, pal.ink, near, () => swell(ctx, [...spot(1.18, 0), ...spot(1.18, 1.04), ...spot(0.82, 1.04)], 0.6 * eye.pen, { taper: 0.4 }));
}

// A lion with the head of a king, half as old as time. It looks to the right,
// or to the left if `side` is -1.
function sphinx(ctx, x, y, side, seed, pal, eye) {
  const near = eye.see(2.4, 7, 14);
  if (!near || !eye.near(x, y, 5)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + side * v));
  const parts = [
    at([-2.6, 0, 2.3, 0, 2.3, 0.45, -2.6, 0.45]),
    smooth(at([-2.2, 0.45, -2.45, 0.9, -2.2, 1.45, -1.6, 1.62, -0.6, 1.5, 0.3, 1.6, 0.8, 1.5, 0.95, 0.95, 1, 0.45]), 1),
    smooth(at([0.4, 0.45, 0.45, 0.8, 1.4, 0.82, 2.05, 0.78, 2.15, 0.45]), 1),
    smooth(at([-2.2, 0.45, -1.95, 0.85, -1.2, 0.95, -0.75, 0.62, -0.7, 0.45]), 1),
    at([0.05, 1.42, 0.12, 2.05, 0.38, 2.42, 0.78, 2.5, 1.08, 2.34, 1.12, 2.05, 1.14, 1.4, 0.88, 1.36, 0.8, 1.72, 0.42, 1.36]),
  ];
  put(ctx, 'gazer', x + side * 3.4, y + 0.4, pal, eye, { turn: -side });
  for (const line of parts) solid(ctx, pal.card, pal.ink, near, eye, () => trace(ctx, line));
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    // Its cloth, its face, its ribs and the stones it lies on.
    for (let i = 0; i < 6; i++) dash(ctx, ...at([0.1 + 0.02 * i, 1.55 + 0.13 * i, 0.55, 1.62 + 0.13 * i]));
    trace(ctx, at([0.74, 2.3, 0.72, 1.8, 0.92, 1.72, 1.02, 1.82, 1.04, 2.3]));
    dash(ctx, ...at([0.8, 2.12, 0.87, 2.12]));
    dash(ctx, ...at([0.95, 2.12, 1.02, 2.12]));
    dash(ctx, ...at([0.84, 1.88, 0.98, 1.88]));
    for (let i = 0; i < 4; i++) dash(ctx, ...at([-1 + 0.32 * i, 1.35, -1.08 + 0.32 * i, 0.9]));
    for (let i = 0; i < 3; i++) dash(ctx, ...at([1.85 + 0.1 * i, 0.62, 1.88 + 0.1 * i, 0.47]));
    for (const u of [-1.7, -0.8, 0.2, 1.3]) dash(ctx, ...at([u, 0.44, u, 0.02]));
    rungs(3.2, 2.6, eye, (t, much, v) => dash(ctx, ...at([-2.2 + v, 0.48, -2.15 + v, 0.5 + 0.35 * much * speck(v, seed)])));
  });
  ink(ctx, pal.ink, near, () => swell(ctx, at([-2.6, 0, 2.3, 0, 2.3, 0.45]), 0.7 * eye.pen, { taper: 0.3 }));
  drift(ctx, x - side * 2.1 - 1.5, y + 0.3, x - side * 2.1 + 1.5, y + 0.3, 0.75, seed + 5, pal, eye);
}

// A needle of one stone.
function obelisk(ctx, x, y, seed, pal, eye) {
  const near = eye.see(1.4, 4, 8);
  if (!near || !eye.near(x, y - 3, 4)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v : x + v));
  const [front, side] = [at([-0.42, 0.5, 0.18, 0.5, 0.08, 5.2, -0.3, 5.2]), at([0.18, 0.5, 0.44, 0.58, 0.28, 5.25, 0.08, 5.2])];
  const cap = at([-0.3, 5.2, -0.06, 5.75, 0.08, 5.2]);
  const foot = at([-0.66, 0, 0.36, 0, 0.36, 0.5, -0.66, 0.5]);
  const rest = at([0.36, 0, 0.68, 0.1, 0.68, 0.58, 0.36, 0.5]);
  for (const line of [front, cap, foot]) solid(ctx, pal.card, pal.ink, near, eye, () => trace(ctx, line));
  for (const line of [side, rest, at([0.08, 5.2, -0.06, 5.75, 0.28, 5.25])]) solid(ctx, tinted(pal.shade, pal.land), pal.ink, near, eye, () => trace(ctx, line));
  scratch(ctx, pal.ink, near, eye, () => {
    rungs(4.6, 2.4, eye, (t, much, v) => dash(ctx, ...at([0.17 - 0.09 * t, 0.55 + v, 0.17 - 0.09 * t + 0.22 * much, 0.6 + v])));
  });
  // Signs that nobody can read any more.
  scratch(ctx, pal.ink, near * eye.see(0.3, 4, 7), eye, () => {
    for (let i = 0; i < 9; i++) {
      const [v, k] = [1 + i * 0.44, speck(seed, i)];
      const c = -0.12 - 0.006 * i;
      if (k < 0.35) ctx.rect(x + c - 0.09, y - v, 0.18, 0.12);
      else if (k < 0.65) {
        ctx.moveTo(x + c + 0.08, y - v);
        ctx.arc(x + c, y - v, 0.08, 0, TAU);
      } else trace(ctx, at([c - 0.1, v, c - 0.04, v + 0.08, c + 0.03, v, c + 0.1, v + 0.08]));
    }
  });
  ink(ctx, pal.ink, near, () => swell(ctx, at([0.68, 0.1, 0.36, 0, -0.66, 0]), 0.6 * eye.pen, { taper: 0.4 }));
}

// Broken walls, where a folder used to be.
export function ruin(ctx, { x, y, w }, pal, eye) {
  const near = eye.see(w, 35, 47);
  const piers = [[-0.45, 0.5], [-0.15, 0.8], [0.2, 0.35], [0.45, 0.65]];
  // What is gone has no name any more, but it has a place.
  const r = { x, y, w, near, seed: Math.floor(speck(x, y) * 1e6), piers };
  if (near < 1) wrecked(ctx, r, pal, eye);
  if (near) abbey(ctx, r, pal, eye);
}

// From afar: what is left of the piers, one arch, and the low walls beside them.
function wrecked(ctx, { x, y, w, seed, near, piers }, pal, eye) {
  const { pen } = eye;
  const alpha = few(near);
  const at = (u, v) => [x + u * w, y - v * w];
  const luck = (i) => speck(seed, i);
  ink(ctx, pal.soft, alpha, () => {
    for (let i = 0; i < 3; i++) lash(ctx, ...at(-0.5 + 0.2 * i, -0.02 - 0.03 * i), ...at(0.95 - 0.14 * i, -0.02 - 0.03 * i), 0.5 * pen);
  });
  const walls = [[-0.7, 0.03, -0.45, 0.16], [0.56, 0.2, 0.8, 0.02], [0.31, 0.19, 0.46, 0.25]].map(([a, h, b, g], i) => {
    const line = [...at(a, 0)];
    for (let j = 0; j < 4; j++) for (const u of [j / 4, (j + 1) / 4]) line.push(...at(mix(a, b, u), Math.max(0.03, mix(h, g, (j + 0.5) / 4) + 0.04 * (luck(10 * i + j) - 0.5))));
    return [...line, ...at(b, 0)];
  });
  const towers = piers.map(([u, h], i) => {
    const k = 0.04 + 0.05 * luck(40 + i);
    return [...at(u, 0), ...at(u, h - k), ...at(u + 0.035, h - k * 0.9), ...at(u + 0.04, h), ...at(u + 0.08, h - 0.01), ...at(u + 0.085, h - 0.05), ...at(u + 0.12, h - 0.06), ...at(u + 0.12, 0)];
  });
  // Of some arches only one half has stayed up.
  const arch = (k) => smooth([...at(-0.33, 0.25), ...at(-0.325, 0.34 + k), ...at(-0.24, 0.41 + k), ...at(-0.155, 0.34 + k), ...at(-0.15, 0.25)], 2);
  const line = luck(1) < 0.62 ? arch(0) : arch(0).slice(0, 18);
  const upper = luck(1) < 0.62 ? arch(0.045) : arch(0.045).slice(0, 18);
  for (const shape of [...walls, [...line, ...back(upper)], ...towers]) {
    ink(ctx, pal.land, alpha, () => trace(ctx, shape));
    ink(ctx, pal.ink, alpha, () => swell(ctx, shape, 0.6 * pen, { taper: 0.4 }));
  }
  const fine = eye.see(w * 0.04, 0.7, 1.4);
  ink(ctx, pal.shade, alpha, () => piers.forEach(([u, h]) => trace(ctx, [...at(u + 0.07, 0), ...at(u + 0.07, h - 0.03), ...at(u + 0.12, h - 0.06), ...at(u + 0.12, 0)])));
  ink(ctx, pal.ink, alpha, () => piers.forEach(([u, h], i) => {
    lash(ctx, ...at(u + 0.12, h - 0.06), ...at(u + 0.12, 0), 0.7 * pen);
    rungs(h * w * 0.86, 1.7, eye, (t, much) => lash(ctx, ...at(u + 0.12 - (0.03 + 0.05 * speck(seed + i, t * 90)) * much, 0.86 * h * t), ...at(u + 0.12, 0.86 * h * t), 0.34 * pen * much));
    // A few stones on the bright side.
    if (fine) for (let j = 0; j < 4; j++) lash(ctx, ...at(u + 0.05 * luck(j + 9 * i), h * (0.16 + 0.2 * j)), ...at(u + 0.05 * luck(j + 9 * i) + 0.035 * fine, h * (0.16 + 0.2 * j)), 0.34 * pen);
  }));
}

// From up close it was a great house: piers, the arches between them, and all
// that has come down from above.
function abbey(ctx, { x, y, w, seed, near, piers }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const wide = 0.12 * w;
  const [one, two, three, four] = piers.map(([u, h], i) => brokenWall(x + u * w, x + u * w + wide, y, (t, k) => h * w - COURSE * (k === Math.floor(3 * luck(i)) ? 0 : Math.round(1 + 2.4 * luck(9 * i + k + 5))), seed + 10 * i));
  scratch(ctx, pal.soft, near, eye, () => rungs(2, 2.4, eye, (t, much, v) => {
    for (const { left, right, high } of [one, two, three, four]) dash(ctx, left + 0.4, y + v - 0.5, mix(left + 0.4, right + high * (0.3 - 0.12 * t) * (0.4 + 0.6 * speck(v, left)), much), y + v - 0.5);
  }));
  // Low walls run out to both sides.
  const slope = (from, to, own) => (t, k) => Math.max(0.3, mix(from, to, t) - COURSE * Math.round(1.8 * luck(own + k)));
  low(ctx, brokenWall(x - w * 0.7, one.left + 0.2, y, slope(0.4, 3.6, 100), seed + 1), near, pal, eye);
  low(ctx, brokenWall(four.right - 0.2, x + w * 0.8, y, slope(4.6, 0.3, 140), seed + 3), near, pal, eye);
  const between = brokenWall(three.right - 0.2, four.left + 0.2, y, slope(4.2, 5.4, 180), seed + 2);
  low(ctx, between, near, pal, eye);
  // A window is only where the wall around it still stands.
  const window = (wall, u, up, wide, high) => {
    const room = Math.min(...[-0.67, 0, 0.67].map((k) => wall.top(u + k * wide))) - 0.45;
    const tall = Math.min(high, room - 0.9);
    if (tall > 1.6 * wide && wall.right - wall.left > 1.7 * wide) lancet(ctx, u, y - Math.min(up, room - tall), wide, tall, near, pal, eye);
  };
  window(between, (between.left + between.right) / 2, 0.9, 1.05, 2.2);
  const whole = luck(1) < 0.62;
  const spring = (a, b, up) => y - Math.min(up, a.high - 0.6, b.high - 0.6);
  span(ctx, one.right, two.left, spring(one, two, 5.6), whole ? 1 : 0.8, whole ? 1 : 0.2, seed + 4, near, pal, eye);
  span(ctx, two.right, three.left, spring(two, three, 3.4), 0.74, whole ? 0.22 : 1, seed + 5, near, pal, eye);
  for (const [i, p] of [one, two, three, four].entries()) pier(ctx, p, seed + 10 * i, near, pal, eye);
  window(two, two.left + wide * 0.4, 10.9, 0.95, 3.4);
  window(four, four.left + wide * 0.4, 8.9, 0.95, 2.6);
  // On the lowest one something has settled.
  const [perch, up] = [three.left + wide * 0.45, y - three.top(three.left + wide * 0.45)];
  if (luck(8) < 0.5) put(ctx, 'stork', perch, up - 0.05, pal, eye, { size: 1.05, shadow: false });
  else sapling(ctx, perch, up + 0.1, 2.3, seed + 8, near, pal, eye);
  plinth(ctx, one.left - 0.5, four.right + 0.5, y, seed, near, pal, eye);
  // Ivy goes up where nobody stops it.
  if (luck(10) < 0.6) ivy(ctx, one.left + 0.35, y + 0.3, one.high * 0.74, 1, seed + 6, near, pal, eye);
  if (luck(10) > 0.4) ivy(ctx, three.left + 0.7, y + 0.3, 3.4, 0.9, seed + 9, near, pal, eye);
  ivy(ctx, four.right - 0.5, y + 0.3, four.high * (0.45 + 0.3 * luck(2)), 1.25, seed + 7, near, pal, eye);
  const west = luck(9) < 0.4;
  const lies = x + w * ((west ? -0.5 : 0.04) + 0.05 * luck(3));
  const guest = x + w * (west ? 0.24 : -0.27);
  for (let i = 0; i < 15; i++) {
    const a = x + w * (0.03 + 1.25 * (spread(i) - 0.5));
    const b = y + 0.75 + 1.3 * luck(40 + i);
    // Not where the column lies, and not where somebody stands.
    if ((a > lies - 1.4 && a < lies + 7) || Math.abs(a - guest) < 1.6) continue;
    hewn(ctx, a, b, 0.45 + 0.75 * luck(20 + i), 0.32 + 0.4 * luck(60 + i), seed + i, pal, eye);
  }
  fallen(ctx, lies, y + 1.75, seed, near, pal, eye);
  ink(ctx, pal.soft, near, () => {
    for (let i = 0; i < 34; i++) {
      const h = 0.35 + 0.5 * luck(80 + i);
      if (eye.see(h, 2)) blades(ctx, x + (1.5 * spread(i) - 0.7) * w, y + 0.7 + 0.9 * luck(120 + i) * (i % 3), h * eye.see(h, 2), 5, seed + i, eye);
    }
  });
  put(ctx, 'crow', two.left + wide * 0.3, y - two.top(two.left + wide * 0.3), pal, eye, { size: 0.7, shadow: false });
  if (luck(4) < 0.7) put(ctx, 'crow', four.left + wide * 0.6, y - four.top(four.left + wide * 0.6), pal, eye, { size: 0.66, turn: -1, shadow: false });
  put(ctx, luck(5) < 0.5 ? 'traveler' : 'gazer', guest, y + 1.55, pal, eye, { size: 1.1 });
}

// How high one course of its stones is.
const COURSE = 0.52;

// A wall that has lost stones at its upper edge and at its ends. `height` tells
// how high it still is, for each stone along the edge.
function brokenWall(left, right, y, height, seed) {
  const edge = [];
  for (let a = left, i = 0; a < right; i++) {
    const b = right - a < 1.1 ? right : a + 0.5 + 0.45 * speck(seed, i);
    edge.push([a, b, height(((a + b) / 2 - left) / (right - left), i)]);
    a = b;
  }
  const chip = (j, s) => (speck(seed + s, j) < 0.13 ? 0.16 + 0.2 * speck(j, seed) : 0.09 * speck(j, seed + s));
  const west = (v) => left + chip(Math.floor(v / COURSE), 1);
  const east = (v) => right - chip(Math.floor(v / COURSE), 2);
  const side = (at, high) => {
    const line = [];
    for (let v = 0; v < high; v += COURSE) line.push(at(v + 0.01), y - v, at(v + 0.01), y - Math.min(high, v + COURSE));
    return line;
  };
  const top = (u) => (edge.find(([, b]) => u <= b) ?? edge[edge.length - 1])[2];
  const rim = edge.flatMap(([a, b, h], i) => [Math.max(a, west(h - 0.1)), y - h, Math.min(b, east(h - 0.1)), y - h + 0.09 * speck(i, seed)]);
  return { left, right, y, high: Math.max(...edge.map((e) => e[2])), top, west, east, rim, from: side(west, edge[0][2]), to: side(east, edge[edge.length - 1][2]) };
}

// Its stones. `lit` tells how likely one is to be drawn, by where it is.
function ashlar(ctx, { left, right, y, high, top, west, east }, seed, near, pal, eye, lit) {
  const [fine, pits] = [eye.see(COURSE, 1.8, 3.6), eye.see(0.05, 0.5, 1)];
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    for (let j = 0; j * COURSE < high; j++) {
      const show = j % 2 ? fine : eye.see(COURSE * 2, 1.8, 3.6);
      const v = (j + 1) * COURSE;
      if (!show || !eye.near((left + right) / 2, y - v, (right - left) / 2 + 1)) continue;
      const roll = dice(seed + j * 57);
      for (let a = left - 0.7 * roll(), b; a < right; a = b) {
        b = a + 0.55 + 0.75 * roll();
        const [p, q, k, own] = [Math.max(west(v - 0.1), a), Math.min(east(v - 0.1), b), roll(), roll()];
        const mid = (p + q) / 2;
        if (v > top(mid) - 0.1 || k > lit((mid - left) / (right - left), v)) continue;
        dash(ctx, p, y - v, mix(p, q, show), y - v + 0.03 * (own - 0.5));
        if (!fine) continue;
        if (b < right) dash(ctx, q, y - v, q - 0.01, y - v + COURSE * fine);
        if (own < 0.12) trace(ctx, rough([mid, y - v, mid + 0.12, y - v + COURSE * 0.5 * fine, mid - 0.04, y - v + COURSE * fine], 3 * eye.px, 0.2));
        else if (own < 0.3) {
          if (pits) for (let i = 0; i < 4; i++) dash(ctx, mix(p, q, 0.2 + 0.18 * i), y - v + COURSE * (0.3 + 0.4 * speck(i, own)), mix(p, q, 0.2 + 0.18 * i) + 0.05 * pits, y - v + COURSE * (0.3 + 0.4 * speck(i, own)));
        }
        else if (own > 0.8) rungs(Math.min(0.5, q - p), 2.3, eye, (t, much, u) => dash(ctx, q - u, y - v + COURSE * 0.95, q - u, y - v + COURSE * (0.95 - 0.7 * (1 - t) * much)));
      }
    }
  });
}

function pier(ctx, wall, seed, near, pal, eye) {
  const { left, right, y, high, top, rim, from, to } = wall;
  if (!eye.near((left + right) / 2, y - high / 2, high * 0.7)) return;
  const wide = right - left;
  const turn = left + wide * 0.72;
  ink(ctx, pal.land, near, () => trace(ctx, [...from, ...rim, ...back(to)]));
  ink(ctx, pal.shade, near, () => {
    const rest = [];
    for (let i = 0; i < rim.length; i += 2) if (rim[i] > turn) rest.push(rim[i], rim[i + 1]);
    trace(ctx, [turn, y, turn, y - top(turn), ...rest, ...back(to)]);
  });
  ashlar(ctx, wall, seed, near, pal, eye, (t, v) => (t > 0.72 ? 0 : 0.36 + 0.3 * Math.sin(v * 0.9 + seed) + 0.4 * t));
  scratch(ctx, pal.ink, 0.9 * near, eye, () => {
    dash(ctx, turn, y, turn, y - top(turn));
    // Its dark side.
    rungs(high, 2, eye, (t, much, v) => {
      const k = speck(seed, v);
      if (v < top(right - 0.1) - 0.1) dash(ctx, wall.east(v), y - v, wall.east(v) - wide * 0.27 * (0.3 + 0.7 * k) * much, y - v - 0.04);
    });
    // Slim shafts run up the face, where the vaults used to rest on them.
    for (const u of [0.26, 0.36, 0.46]) dash(ctx, left + wide * u, y - 0.9, left + wide * u, y - Math.min(top(left + wide * u) - 0.3, high * 0.5));
  });
  band(ctx, wall, turn, high * 0.5, near, pal, eye);
  if (high > 9) band(ctx, wall, turn, high * 0.86, near, pal, eye, 0.6);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, from, 0.42 * eye.pen, { taper: 0.4 });
    swell(ctx, rim, 0.55 * eye.pen, { taper: 0.3 });
    swell(ctx, to, 0.85 * eye.pen, { taper: 0.3 });
  });
}

// Carved leaves around a pier, where the arches begin.
function band(ctx, { left, right, y, top }, turn, up, near, pal, eye, high = 1) {
  if (up + 0.5 > Math.min(top(left + 0.2), top(right - 0.1))) return;
  const [a, b, c, d] = [left - 0.14, right + 0.14, y - up, 0.42 * high];
  ink(ctx, pal.land, near, () => trace(ctx, [a + 0.1, c, a, c - d * 0.7, a, c - d, b, c - d, b, c - d * 0.7, b - 0.1, c]));
  ink(ctx, pal.shade, near, () => trace(ctx, [turn, c, turn, c - d, b, c - d, b, c - d * 0.7, b - 0.1, c]));
  scratch(ctx, pal.ink, near, eye, () => {
    trace(ctx, [a + 0.1, c, a, c - d * 0.7, a, c - d, b, c - d, b, c - d * 0.7, b - 0.1, c, a + 0.1, c]);
    dash(ctx, a, c - d * 0.7, b, c - d * 0.7);
  });
  scratch(ctx, pal.ink, near * eye.see(0.4, 2, 4), eye, () => {
    for (let i = 0; i < 8; i++) {
      const [p, q] = [mix(a + 0.1, b - 0.1, i / 8), mix(a + 0.1, b - 0.1, (i + 1) / 8)];
      ctx.moveTo(p, c);
      ctx.quadraticCurveTo(p, c - d * 0.5, (p + q) / 2, c - d * 0.66);
      ctx.quadraticCurveTo(q, c - d * 0.5, q, c);
    }
  });
  ink(ctx, pal.ink, near, () => swell(ctx, [a, c - d, b, c - d], 0.45 * eye.pen, { taper: 0.4 }));
}

// A wall one can climb over.
function low(ctx, wall, near, pal, eye) {
  const { left, right, y, top, rim, from, to } = wall;
  if (!eye.near((left + right) / 2, y - 2, (right - left) * 0.7 + 2)) return;
  ink(ctx, pal.land, near, () => trace(ctx, [...from, ...rim, ...back(to)]));
  ashlar(ctx, wall, left, near, pal, eye, (t, v) => 0.55 + 0.3 * Math.sin(t * 7 + v + left));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => rungs(right - left, 2.4, eye, (t, much, v) => {
    const k = speck(left, v);
    const h = top(left + v);
    if (k < 0.5) dash(ctx, left + v, y - h, left + v - 0.05, y - h + (0.12 + 0.3 * k) * much);
  }));
  ink(ctx, pal.ink, near, () => swell(ctx, rim, 0.55 * eye.pen, { taper: 0.4 }));
}

// A narrow window with a pointed top. One sees the sky through it.
function lancet(ctx, x, y, wide, high, near, pal, eye) {
  const seen = near * eye.see(wide, 3, 6);
  if (!seen || !eye.near(x, y - high / 2, high)) return;
  const arch = (k, dx = 0) => {
    const h = (wide / 2) * k;
    const line = [x - h + dx, y];
    for (let i = 0; i <= 5; i++) line.push(x + h - 2 * h * Math.cos((i / 5) * (Math.PI / 3)) + dx, y - high + 1.73 * h - 2 * h * Math.sin((i / 5) * (Math.PI / 3)));
    for (let i = 4; i >= 0; i--) line.push(x - h + 2 * h * Math.cos((i / 5) * (Math.PI / 3)) + dx, y - high + 1.73 * h - 2 * h * Math.sin((i / 5) * (Math.PI / 3)));
    return [...line, x + h + dx, y];
  };
  ink(ctx, pal.card, seen, () => trace(ctx, arch(1.34)));
  ink(ctx, tinted(pal.soft, pal.land, 0.5), seen, () => trace(ctx, arch(1)));
  ink(ctx, pal.land, seen, () => trace(ctx, arch(0.78, wide * 0.1)));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [...arch(1.34), x - wide * 0.67, y]);
    trace(ctx, arch(1));
    trace(ctx, arch(0.78, wide * 0.1));
    for (const s of [-1, 1]) for (let v = 0.5; v < high - wide; v += 0.5) dash(ctx, x + s * wide * 0.5, y - v, x + s * wide * 0.67, y - v);
  });
}

// An arch from one pier to the next, of which some may be missing: `one` and
// `two` tell how much of each half is still up.
function span(ctx, left, right, y, one, two, seed, near, pal, eye) {
  const long = right - left;
  if (!eye.near((left + right) / 2, y - long * 0.4, long)) return;
  const [thick, n] = [0.78, 9];
  for (const [cx, from, dir, much] of [[left, 0, -1, two], [right, Math.PI, 1, one]]) {
    const at = (t, k) => {
      const a = from + dir * t * (Math.PI / 3);
      return [cx + Math.cos(a) * (long + thick * k), y + Math.sin(a) * (long + thick * k)];
    };
    const last = Math.max(1, Math.round(n * much));
    const [inner, outer] = [[], []];
    for (let i = 0; i <= last; i++) {
      inner.push(...at(i / n, 0));
      // The last stone holds on by a corner.
      outer.push(...at((much < 1 && i === last ? i - 0.6 : i) / n, 1));
    }
    ink(ctx, pal.land, near, () => trace(ctx, [...inner, ...back(outer)]));
    if (dir < 0) ink(ctx, pal.shade, near, () => trace(ctx, [...inner, ...back(outer)]));
    scratch(ctx, pal.ink, near, eye, () => {
      const middle = [];
      for (let i = 0; i <= last; i++) {
        if (i < last || much === 1) dash(ctx, ...at(i / n, 0), ...at(i / n, 1));
        middle.push(...at(i / n, 0.22));
      }
      trace(ctx, middle);
      // The side that looks down is dark.
      const dark = eye.see(0.17, 0.6, 1.2);
      if (dark) for (let i = 0; i < last * 7; i++) {
        const [t, k] = [(i + 0.5) / (7 * n), speck(seed + dir, i)];
        if (k < (dir > 0 ? 0.3 : 0.8)) dash(ctx, ...at(t, 0.22), ...at(t, 0.22 + 0.5 * k * dark));
        dash(ctx, ...at(t, 0), ...at(t, 0.22 * dark));
      }
    });
    ink(ctx, pal.ink, near, () => {
      swell(ctx, outer, 0.5 * eye.pen, { taper: 0.4 });
      swell(ctx, inner, 0.7 * eye.pen, { taper: 0.4 });
      if (much < 1) swell(ctx, [...at(last / n, 0), ...at((last - 0.35) / n, 0.5), ...at((last - 0.6) / n, 1)], 0.5 * eye.pen, { taper: 0.4 });
    });
  }
}

// Two worn steps on which it all stands.
function plinth(ctx, left, right, y, seed, near, pal, eye) {
  for (const i of [0, 1]) {
    const [a, b, c] = [left - 0.5 * i, right + 0.5 * i, y + 0.32 * i];
    ink(ctx, pal.land, near, () => ctx.rect(a, c, b - a, 0.32));
    scratch(ctx, pal.ink, 0.9 * near, eye, () => {
      dash(ctx, a, c + 0.32, b, c + 0.32);
      for (let u = a, n = 0; u < b; n++) {
        u += 1 + 1.6 * speck(seed + i, n);
        if (u < b) dash(ctx, u, c, u, c + 0.32);
      }
      rungs(b - a, 2.6, eye, (t, much, v) => {
        const k = speck(seed + i, v);
        if (k < 0.25 + 0.4 * t) dash(ctx, a + v, c + 0.03, a + v - 0.02, c + 0.03 + 0.26 * k * 1.6 * much);
      });
    });
    ink(ctx, pal.ink, near, () => swell(ctx, rough([a, c, b, c], 10 * eye.px, 0.003), 0.5 * eye.pen, { taper: 0.4 }));
  }
}

// Ivy climbs a wall as far as it likes, in one mass that gets thinner on top.
function ivy(ctx, x, y, high, wide, seed, near, pal, eye) {
  if (!eye.near(x, y - high / 2, high * 0.6 + wide)) return;
  const n = Math.round(high * 1.9);
  const middle = (t) => x + 0.35 * wide * Math.sin(t * high * 0.9 + seed);
  const half = (t, s, i) => wide * (0.95 * (1 - t) ** 0.8 + 0.1) * (0.55 + 0.9 * speck(seed + s, i));
  const rim = [[middle(1), y - high]];
  for (let i = n - 1; i >= 0; i--) rim.push([middle(i / n) + half(i / n, 1, i), y - (high * i) / n]);
  for (let i = 0; i < n; i++) rim.push([middle((i + 0.5) / n) - half((i + 0.5) / n, 2, i), y - (high * (i + 0.5)) / n]);
  ink(ctx, pal.land, near, () => scallops(ctx, rim, 0.5));
  ink(ctx, pal.shade, near, () => {
    const line = [];
    for (let i = 0; i <= n; i++) line.push(...rim[i]);
    for (let i = 0; i <= n; i++) line.push(middle(i / n) + 0.1 * wide * Math.sin(i * 2.1), y - (high * i) / n);
    trace(ctx, line);
  });
  const many = Math.min(420, (high * wide * eye.k * eye.k) / 12);
  scratch(ctx, pal.soft, near, eye, () => nibs(ctx, many, seed, (i) => {
    const [t, s] = [spread(i) ** 1.3, 2 * speck(seed, 60 + i) - 1];
    if (speck(60 + i, seed) > 0.5 + 0.45 * s) return null;
    const far = 0.82 * wide * (0.95 * (1 - t) ** 0.8 + 0.1);
    return [middle(t) + s * far, y - high * t];
  }));
  ink(ctx, pal.soft, near, () => rim.forEach(([a, b], i) => {
    lash(ctx, a, b, ...rim[(i + 1) % rim.length], eye.pen * (i <= n ? 0.5 : 0.28), 0.5);
  }));
}

// A small tree that has found some earth on top of a wall.
function sapling(ctx, x, y, h, seed, near, pal, eye) {
  if (!eye.near(x, y - h / 2, h)) return;
  ink(ctx, pal.ink, near, () => {
    swell(ctx, [x - 0.1, y + 0.1, x + 0.12, y - h * 0.25, x + 0.02, y - h * 0.5, x + 0.2, y - h * 0.7], 0.15, { taper: 0.6, from: 0.5 });
    flick(ctx, x + 0.1, y - h * 0.3, x - 0.55, y - h * 0.62, 0.09, 0.1);
    for (const s of [-0.3, 0.05, 0.35]) flick(ctx, x, y - 0.02, x + s, y + 0.5 + 0.3 * speck(seed, s), 0.07, 0.2 * s);
  });
  thicket(ctx, [[-0.5, 0.44, 0.52, 0.66], [0.5, 0.46, 0.5, 0.6], [0.08, 0.6, 0.66, 0.86]].map(([a, up, half, high], i) => ({ x: x + a, y: y - h * up, half, high, seed: seed + i })), near, pal, eye);
}

// A column that lies where it fell, in the drums it was made of.
function fallen(ctx, x, y, seed, near, pal, eye) {
  if (!eye.near(x + 3, y, 5)) return;
  const [r, lean] = [0.52, 0.12];
  for (let i = 4; i >= 0; i--) {
    const k = speck(seed, i + 200);
    const [a, b] = [x + 1.25 * i + 0.2 * k, y - lean * 1.25 * i + 0.24 * (speck(i, seed) - 0.5)];
    const long = 0.95;
    ink(ctx, pal.land, near, () => {
      ctx.moveTo(a, b - r);
      ctx.lineTo(a + long, b - r - lean);
      ctx.ellipse(a + long, b - lean, r * 0.42, r, 0, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(a, b + r);
      ctx.ellipse(a, b, r * 0.42, r, 0, Math.PI / 2, Math.PI * 1.5);
    });
    ink(ctx, pal.shade, near, () => {
      ctx.moveTo(a, b + r * 0.1);
      ctx.lineTo(a + long, b - lean + r * 0.1);
      ctx.ellipse(a + long, b - lean, r * 0.42, r, 0, 0.1, Math.PI / 2);
      ctx.lineTo(a, b + r);
    });
    scratch(ctx, pal.ink, near, eye, () => {
      dash(ctx, a, b - r, a + long, b - r - lean);
      dash(ctx, a, b + r, a + long, b + r - lean);
      ctx.moveTo(a + r * 0.42, b);
      ctx.ellipse(a, b, r * 0.42, r, 0, 0, TAU);
      ctx.moveTo(a + long, b - lean - r);
      ctx.ellipse(a + long, b - lean, r * 0.42, r, 0, -Math.PI / 2, Math.PI / 2);
      // Grooves along it.
      const deep = eye.see(0.17, 0.6, 1.2);
      if (deep) for (const v of [-0.7, -0.3, 0.1, 0.4, 0.62, 0.82]) {
        const out = r * 0.42 * Math.sqrt(1 - v * v);
        dash(ctx, a + out, b + v * r, a + long * deep + out, b - lean * deep + v * r);
      }
      for (let n = 0; n < 4; n++) dash(ctx, a + 0.2, b + r + 0.04 + 0.06 * n, a + long + 0.5 * speck(n, k), b + r + 0.04 + 0.06 * n);
    });
    ink(ctx, pal.ink, near, () => swell(ctx, [a, b + r, a + long * 0.5, b + r - lean * 0.5, a + long, b + r - lean], 0.6 * eye.pen, { taper: 0.4 }));
  }
}
