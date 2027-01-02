// Whoever stands on the land and never moves, from close up. From afar they are a few strokes of
// the drawing they belong to. As one comes closer they turn into the same people who walk
// around on the map: here is how they are dressed, what they have with them and how they stand.

import { BARROW, BLADES, between, fire, gleam, parts, round, shade, shadow, sight, stick, tone, wield } from './figures.js';
import { man } from './people.js';
import { speck } from './pen.js';

// How many units of `people.js` go into one of the land, where somebody is about one tall.
export const FIGURE = 6.96;

// What stands somewhere does not come out of a mist: each thing has its own moment, and is
// soon there in full.
export const arrive = (eye, size, from, x, y) => {
  const own = from * (0.85 + 0.3 * speck(x, y));
  return eye.see(size, own, own * 1.2);
};

// Draws somebody in full, if one is close enough for that, and says so. `wide` is how far the
// shadow reaches, in units of `people.js` like everything here. On a hill the land is a
// picture, which cannot be mixed with other colors, so they get a plain one.
export function stand(ctx, full, x, y, pal, eye, { size = 1, turn = 1, seed = 1 + Math.floor(1e4 * speck(x, y)), wide = 3 } = {}) {
  if (!full || arrive(eye, Math.max(1, size), 17, x, y) <= 0.5) return false;
  const k = (eye.k * size) / FIGURE;
  const [own, plain] = [sight(k, k / eye.dim), { ...pal, land: pal.turf }];
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.translate(x, y);
  ctx.scale(size / FIGURE, size / FIGURE);
  shadow(ctx, 0.2, 0.1, wide, plain, own, wide ? 1 : 0);
  ctx.scale(turn, 1);
  full(ctx, seed, plain, own);
  ctx.restore();
  return true;
}

// What something is made of shows as one comes closer, as if each thing had been painted.
// `flat` is the color that it has in the drawing.
export const warmth = (eye, size = 1) => eye.see(Math.max(1, size), 20, 34);
export const dyed = (flat, made, seen, pal) => (seen ? between(flat, tone(made, pal), seen) : flat);

// How the light falls on a thing that has just been filled: the edge towards it is bright, and
// what is away from it is darker. `line` tells how thick it is, and `draw` puts it in the path,
// so far to the right and so far down.
export function sunlit(ctx, x, y, size, line, seen, pal, draw) {
  const [w, h] = [0, 1].map((n) => line.filter((_, i) => i % 2 === n)).map((l) => Math.max(...l) - Math.min(...l));
  const deep = Math.min(0.17 * w, 0.17 * h, 0.09) * size;
  ctx.save();
  ctx.clip();
  for (const [wash, right, low] of [[gleam(pal, 0.24 * seen), 0.6, 0.45], [shade(pal, 0.26 * seen), -1, -0.45]]) {
    ctx.beginPath();
    ctx.rect(x - 5 * size, y - 5 * size, 10 * size, 10 * size);
    draw(right * deep, low * deep);
    ctx.fillStyle = wash;
    ctx.fill('evenodd');
  }
  ctx.restore();
  ctx.beginPath();
  draw(0, 0);
}

// ---- What they have with them

// Where their hands are, and what is drawn behind the arm that holds it. Tools are turned in
// both hands.
const upright = (top, blade) => ({ hands: [[-0.86, -3.1], [1.72, -4.3]], hold(c, [x, y], pal, eye) {
  const at = (v) => x + 0.02 * (y - v);
  stick(c, [at(top), top, at(0), 0.05], 0.24, pal, eye, tone('pale', pal));
  if (!blade) return;
  c.save();
  c.translate(at(top), top);
  parts(c, [['steel', ...BLADES[blade]]], '', pal, eye, { size: 3, width: 0.42 });
  c.restore();
} });
export const loaded = (hands, list, more) => ({ hands, ...more, hold: (c, hand, pal, eye) => parts(c, list, '', pal, eye, { size: 4, width: 0.42 }) });
const tool = (name, [x, y], turn, more) => ({ hands: [[x, y], [x + 1.5 * Math.cos(turn), y + 1.5 * Math.sin(turn)]], turn, tool: name, ...more });
const RING = Array.from({ length: 37 }, (_, i) => [3.5 + 2.05 * Math.cos(i * 0.1745), -2.05 + 2.05 * Math.sin(i * 0.1745)]).flat();
const ASTRIDE = [[-1.1, 0.05], [1.0, -0.08]]; // their feet, when they are at work
export const WITH = {
  '': { hands: [[-0.86, -3.1], [1.4, -3.5]] },
  tells: { hands: [[-0.86, -3.1], [1.9, -4.8]] },
  waits: { hands: [[0.86, -3.7], [1.1, -3.8]] },
  // A hand over the eyes, to see far.
  looks: { hands: [[-0.86, -3.1], [0.94, -6.1]], nod: -0.2 },
  staff: upright(-6.9), spear: upright(-7.9, 'spear'), fork: upright(-6.9, 'fork'),
  crook: { hands: [[-0.86, -3.1], [1.6, -4.2]], hold: (c, hand, pal, eye) => wield(c, { hands: [hand], turn: -Math.PI / 2 }, 'crook', pal, eye) },
  basket: loaded([[1.0, -3.2], [1.6, -3.9]], [
    ['', [[0.74, -2.7, 0.86, -3.6, 1.5, -3.96, 2.14, -3.6, 2.26, -2.7]]],
    ...[[1.1, 'madder'], [1.9, 'madder'], [1.5, 'weld']].map(([x, tint], i) => [tint, round(x, -2.84 - 0.1 * (i >> 1), 0.3)]),
    ['pale', [0.6, -2.8, 0.6, -2.8, 2.4, -2.8, 2.4, -2.8, 2.2, -1.9, 2.0, -1.66, 1.0, -1.66, 0.8, -1.9], [[0.66, -2.5, 1.5, -2.4, 2.34, -2.5], [0.72, -2.16, 1.5, -2.06, 2.28, -2.16], [1.0, -2.76, 1.1, -1.7], [1.5, -2.76, 1.5, -1.7], [2.0, -2.76, 1.9, -1.7]]],
  ]),
  sack: loaded([[-0.4, -5.1], [0.6, -4.8]], [['flax', [-0.1, -5.5, -0.7, -5.5, -1.5, -6.0, -2.6, -5.7, -3.2, -4.6, -2.9, -3.4, -1.9, -2.9, -1.0, -3.6, -0.5, -4.6], [[-0.5, -5.3, -1.2, -5.0, -1.9, -5.2], [-0.5, -5.1, -1.1, -4.5, -1.7, -4.3], [-2.9, -4.2, -2.5, -3.5, -1.9, -3.3], [-2.6, -5.1, -2.9, -4.6]]]], { tilt: 0.16 }),
  barrow: loaded([[0.9, -2.9], [1.4, -2.9]], BARROW('moss'), { tilt: 0.12 }),
  hoop: { hands: [[-0.86, -3.1], [1.4, -3.5]], hold(c, [x, y], pal, eye) {
    stick(c, RING, 0.24, pal, eye, tone('pale', pal));
    stick(c, [x - 0.4, y + 0.1, x + 1.1, y - 0.3], 0.16, pal, eye, tone('cut', pal));
  } },
  hammer: tool('hammer', [0.9, -4.6], -0.95), axe: tool('axe', [0.5, -3.3], -0.85),
  hoe: tool('hoe', [0.9, -4.5], 0.98, { hip: [0, -2.85], tilt: 0.14, nod: 0.06, feet: ASTRIDE }),
  scythe: tool('scythe', [1.7, -3.7], 0.62, { hip: [0.6, -2.6], tilt: 0.32, nod: 0.02, feet: ASTRIDE }),
  broom: tool('broom', [0.5, -4.3], 0.96, { tilt: 0.12, nod: 0.1 }),
  // The handles of a plow, which is drawn on its own.
  plow: { hip: [-0.1, -2.85], tilt: 0.26, feet: [[-1.3, 0.05], [1.1, -0.1]], hands: [[1.5, -3.4], [1.9, -3.6]] },
};

// How somebody is dressed, in which color, and how they stand: a drawing in full.
export function clad(who, cloth, { tool, hold, ...pose }) {
  return (ctx, seed, pal, eye) => man(ctx, { ...who, hold: hold ?? who.hold, front: tool ? (c) => wield(c, pose, tool, pal, eye) : who.front }, { ...pose, nod: pose.nod ?? 0.12 * (speck(seed, 3) - 0.5) }, tone(cloth, pal), pal, eye);
}
// One of several, by a number of their own.
export const among = (...all) => (ctx, seed, pal, eye) => all[Math.floor(speck(seed, 11) * all.length)](ctx, seed, pal, eye);

// ---- Sailors

// Somebody on deck, with a hand where the drawing wants it. It is `arm` away from the
// shoulder, in parts of a whole sailor. Some have a spyglass.
const reached = ([a, b]) => {
  const [x, y] = [a * FIGURE - 0.1, b * FIGURE - 0.3];
  const k = Math.min(1, 1.76 / Math.hypot(x, y));
  return [0.52 + x * k, -4.69 + y * k];
};
const SPYGLASS = [['copper', [0.72, -6.12, 0.72, -6.12, 2.3, -6.4, 2.3, -6.4, 2.38, -5.9, 2.38, -5.9, 0.76, -5.76, 0.76, -5.76]], ['copper', [2.3, -6.5, 2.3, -6.5, 3.9, -6.82, 3.9, -6.82, 4.0, -6.14, 4.0, -6.14, 2.38, -5.8, 2.38, -5.8], [[3.6, -6.74, 3.7, -6.1]]]];
export const sailor = (arm, { cap, glass, tall = 1 } = {}) => (ctx, seed, pal, eye) => {
  const luck = (i, many) => Math.floor(speck(seed, i) * many);
  clad({
    skin: luck(1, 5), sleeves: ['card', 'linen'][luck(2, 2)], hose: [undefined, 'card'][luck(3, 2)], beard: tall < 1 ? undefined : [undefined, 'soft', 'soft', 'grey'][luck(4, 4)], young: tall < 0.8,
    ...(cap ? { hat: 'cap', cloth: 'madder' } : [{ hat: 'bare' }, { hat: 'bare', over: 'wrap' }, { hat: 'bare' }][luck(5, 3)]),
  }, cap ? ['woad', 'walnut'][luck(6, 2)] : ['linen', 'weld', 'madder', 'flax'][luck(6, 4)], glass ? loaded([[1.2, -5.6], [2.4, -5.9]], SPYGLASS, { nod: -0.04 }) : { hands: [[-0.86, -3.2], reached(arm)] })(ctx, seed, pal, eye);
};

// ---- Who only looks like somebody

const STRAW = [[-3.3, -4.9, -4.2, -5.2], [-3.3, -4.8, -4.4, -4.8], [-3.2, -4.6, -4.2, -4.3], [-3.2, -4.5, -3.9, -3.9], [3.3, -5.2, 4.2, -5.6], [3.3, -5.1, 4.4, -5.1], [3.3, -4.9, 4.2, -4.6], [3.2, -4.8, 3.9, -4.1]];
const SCARES = [
  ['', STRAW],
  ['corn', [-2.8, -5.2, -3.4, -5.3, -3.7, -4.9, -3.5, -4.4, -2.8, -4.3]], ['corn', [2.8, -5.5, 3.4, -5.6, 3.7, -5.2, 3.5, -4.7, 2.8, -4.6]],
  ['woad', [-3.0, -5.3, -3.0, -5.3, -0.8, -5.8, 0.8, -5.9, 3.0, -5.6, 3.0, -5.6, 3.0, -4.4, 3.0, -4.4, 1.1, -4.3, 1.1, -3.4, 1.5, -1.7, 1.5, -1.7, 0.9, -2.1, 0.9, -2.1, 0.6, -1.4, 0.6, -1.4, 0, -2.0, 0, -2.0, -0.5, -1.5, -0.5, -1.5, -0.9, -2.0, -0.9, -2.0, -1.5, -1.6, -1.5, -1.6, -1.1, -3.4, -1.1, -4.2, -3.0, -4.1, -3.0, -4.1], [[0.1, -5.6, 0.04, -2.1], [-1.0, -5.5, -0.9, -4.4], [1.0, -5.6, 1.0, -4.5], [-0.7, -3.3, -0.9, -2.1], [0.6, -3.3, 0.8, -2.2], [-2.6, -4.9, -2.0, -4.7], [2.0, -5.0, 2.6, -5.2]]],
  ['madder', [-0.96, -4.0, -0.96, -4.0, -0.2, -4.1, -0.2, -4.1, -0.16, -3.3, -0.16, -3.3, -0.9, -3.2, -0.9, -3.2], [[-0.86, -3.9, -0.3, -3.96], [-0.84, -3.3, -0.26, -3.4]]],
  ['strap', [-1.14, -3.5, -1.14, -3.5, 1.14, -3.5, 1.14, -3.5, 1.16, -3.2, 1.16, -3.2, -1.16, -3.2, -1.16, -3.2]],
  ['flax', [-0.3, -5.7, -0.8, -6.3, -0.7, -7.2, 0, -7.6, 0.8, -7.2, 0.9, -6.3, 0.4, -5.7], [[-0.34, -5.84, 0.44, -5.84], [-0.3, -6.1, 0.1, -5.98, 0.56, -6.16], [-0.16, -6.16, -0.14, -5.96], [0.1, -6.1, 0.1, -5.9], [0.34, -6.16, 0.36, -5.96]]],
  ['', [[-0.42, -6.86, -0.12, -6.56], [-0.12, -6.86, -0.42, -6.56], [0.28, -6.86, 0.58, -6.56], [0.58, -6.86, 0.28, -6.56]]],
  ['walnut', [-0.76, -7.1, -0.7, -7.9, -0.3, -8.6, 0.2, -8.3, 0.6, -8.5, 0.84, -7.8, 0.86, -7.1], [[0.0, -8.2, 0.1, -7.5]]],
  ['walnut', [-1.7, -6.9, -0.9, -7.3, 0, -7.3, 0.9, -7.34, 1.9, -7.1, 0.9, -6.96, 0, -6.94, -0.8, -6.84]],
];
export const scarecrow = (ctx, seed, pal, eye) => {
  stick(ctx, [0, 0.1, 0.1, -6], 0.3, pal, eye, tone('pale', pal));
  stick(ctx, [-3.3, -4.7, 3.3, -5], 0.3, pal, eye, tone('pale', pal));
  parts(ctx, SCARES, '', pal, eye, { size: 4, width: 0.42 });
};

// A fire to sit by. It belongs to the land, so it is still.
export const campfire = (ctx, seed, pal, eye) => {
  for (const s of [-1, 1]) stick(ctx, [-1.9 * s, 0.35, 1.5 * s, -0.4], 0.36, pal, eye, tone('pale', pal));
  fire(ctx, 0, -0.15, 1.45, 0.37 * (seed % 89), pal, eye);
};
