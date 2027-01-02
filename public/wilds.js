// What there is on a mountain and under it, for those who come close: goats, huts and
// waterfalls, and the gates of its mines.

import { AFIELD, YARD } from './beasts.js';
import { wield } from './figures.js';
import { WITH, clad, stand } from './folk.js';
import { encloses } from './grid.js';
import { clamp, mix, TAU } from './numbers.js';
import { back, black, down, flick, lash, moonlit, smooth, speck, swell, tinted, white } from './pen.js';
import { block, boulder, comb, crag, drift, edge, evenly, figure, hatch, level, menhir, on, opening, outline, part, place, shade, show, side, sorted, spans, stones, turf } from './stone.js';

// Small things are a bit larger than life at first, and mere dark shapes. They open up
// as soon as there is room for lines in them.
const grown = (eye) => mix(1.5, 1, eye.see(1, 5, 13));
const filled = (pal, eye) => tinted(pal.ink, pal.turf, 1 - Math.round(20 * eye.see(1, 5.5, 9)) / 20);

// Keeps the lines of the rock away from what stands before it.
function halo(ctx, line, pal, eye) {
  ctx.beginPath();
  outline(ctx, line);
  ctx.closePath();
  ctx.strokeStyle = pal.land;
  ctx.lineWidth = 2.6 * eye.px;
  ctx.stroke();
}

// Draws a small thing from so many pixels on. It is there almost at once.
export function arrive(ctx, size, from, eye, draw) {
  ctx.globalAlpha = eye.see(size, from, from * 1.15);
  if (ctx.globalAlpha) draw();
  ctx.globalAlpha = 1;
}

function goat(ctx, x, y, way, pal, eye) {
  if (stand(ctx, AFIELD.goat, x, y, pal, eye, { size: 1.05, turn: way, wide: 2.6 })) return;
  const at = place(x, y, way, grown(eye));
  const body = at([-0.36, 0.56, -0.1, 0.57, 0.16, 0.64, 0.28, 0.8, 0.36, 0.88, 0.47, 0.81, 0.58, 0.69, 0.51, 0.64, 0.38, 0.64, 0.34, 0.42, 0.18, 0.31, -0.1, 0.33, -0.28, 0.32, -0.4, 0.44]);
  halo(ctx, body, pal, eye);
  const thin = 0.3 * eye.pen;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const leg of [[0.25, 0.4, 0.31, 0], [0.15, 0.36, 0.13, 0.03], [-0.32, 0.45, -0.24, 0.2, -0.33, 0], [-0.24, 0.4, -0.15, 0.2, -0.19, 0.02]]) swell(ctx, at(leg), 0.075, { taper: 0.4 });
  ctx.fill();
  figure(ctx, body, thin, pal, filled(pal, eye));
  // Horns, a beard, a tail, and shade under the belly.
  for (const [a, b, c, d, wide, bend] of [[0.36, 0.87, 0.1, 1, 0.06, 0.25], [0.51, 0.64, 0.47, 0.5, 0.05, 0], [-0.36, 0.55, -0.46, 0.63, 0.06, 0], [-0.2, 0.44, -0.24, 0.34, 0.03, 0], [-0.08, 0.42, -0.12, 0.34, 0.03, 0], [0.04, 0.42, 0, 0.33, 0.03, 0], [0.16, 0.44, 0.12, 0.33, 0.03, 0]]) flick(ctx, ...at([a, b, c, d]), wide, bend * way);
  ctx.fill();
}

// A heap of flat stones that shows the way.
function cairn(ctx, x, y, seed, pal, eye) {
  const size = grown(eye);
  halo(ctx, place(x, y, 1, size)([-0.5, 0, -0.34, 0.6, -0.16, 1.15, 0.16, 1.15, 0.34, 0.6, 0.5, 0]), pal, eye);
  let high = 0;
  for (let i = 0; i < 6; i++) {
    const luck = speck(i, seed);
    const [r, tall] = [0.5 - 0.07 * i, 0.16 + 0.08 * luck];
    const at = place(x + (luck - 0.5) * 0.14 * size, y - high, 1, size);
    figure(ctx, at([-r, 0.03, -r * 0.9, tall * 0.8, -r * 0.2, tall * 1.05, r * 0.7, tall, r, tall * 0.45, r * 0.8, 0]), 0.28 * eye.pen, pal);
    for (let j = 0; j < 4; j++) flick(ctx, ...at([r * (0.9 - 0.2 * j), tall * 0.7, r * (0.8 - 0.2 * j), 0.02]), 0.03);
    ctx.fill();
    high += tall * 0.93 * size;
  }
}

// A pine that the west wind has bent for a hundred years.
function pine(ctx, x, y, seed, pal, eye) {
  const at = place(x, y, 1, (0.9 + 0.35 * speck(seed, 1)) * mix(1.25, 1, eye.see(1, 5, 13)));
  const trunk = at([-0.05, -0.1, 0.05, 0.5, 0.3, 1.1, 0.42, 1.7, 0.8, 2.3]);
  const bare = new Path2D();
  swell(bare, smooth(trunk), 0.2, { taper: 0.75, from: 0.45 });
  for (const [a, b, c, d] of [[0.28, 1.05, 1, 1.35], [0.36, 1.4, -0.25, 1.62], [0.45, 1.75, 1.35, 2.05], [-0.05, 0, -0.4, -0.12], [0, 0, 0.35, -0.1]]) flick(bare, ...at([a, b, c, d]), 0.08, 0.1);
  // The needles lie in flat clouds, dark below.
  const thick = mix(1.3, 1, eye.see(1, 5, 13));
  const clouds = [[1.15, 1.35, 0.45], [-0.3, 1.66, 0.4], [1.4, 2.05, 0.5], [0.85, 2.42, 0.6]].map(([a, b, r], i) => {
    const cloud = [];
    for (let j = 0; j < 12; j++) {
      const angle = (j / 12) * Math.PI * 2;
      const k = r * thick * (0.85 + 0.35 * speck(i * 12 + j, seed));
      cloud.push(a + Math.cos(angle) * k, b + Math.max(-0.12, Math.sin(angle) * k * 0.45));
    }
    return [a, b, r, at(smooth([...cloud, cloud[0], cloud[1]]))];
  });
  for (const [, , , line] of clouds) halo(ctx, line, pal, eye);
  ctx.fillStyle = pal.ink;
  ctx.fill(bare);
  for (const [i, [a, b, r, line]] of clouds.entries()) {
    figure(ctx, line, 0.26 * eye.pen, pal, filled(pal, eye));
    for (let j = 0; j < 13; j++) {
      const [c, luck] = [a - r * 0.8 + (r * 1.7 * j) / 12, speck(i * 20 + j, seed + 1)];
      flick(ctx, ...at([c, b - 0.1, c + 0.06, b - 0.08 + r * (0.12 + 0.35 * luck) * (0.6 + (0.8 * j) / 12)]), 0.055);
    }
    ctx.fill();
  }
}

// An old man in a cloak, on his way over the mountains.
const PILGRIM = clad({ hat: 'bare', over: 'point', felt: 'slate', beard: 'grey', gown: 'plain', sleeves: 'slate' }, 'slate', WITH.staff);
function wanderer(ctx, x, y, way, pal, eye) {
  if (stand(ctx, PILGRIM, x, y, pal, eye, { size: 1.1, turn: way })) return;
  const at = place(x, y, way, grown(eye));
  halo(ctx, at([-0.24, 0, -0.2, 0.9, -0.1, 1.22, 0.2, 0.9, 0.18, 0]), pal, eye);
  figure(ctx, at([-0.24, 0, -0.2, 0.4, -0.12, 0.74, 0, 0.84, 0.1, 0.74, 0.12, 0.5, 0.16, 0.2, 0.18, 0]), 0.28 * eye.pen, pal, filled(pal, eye));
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
  halo(ctx, at([-1, 0, -1.2, 0.88, -0.78, 1.72, 0.7, 1.76, 1.16, 0.86, 0.95, 0.02]), pal, eye);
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
    const room = i % 4 ? eye.see(r, ...(i % 2 ? [13, 18] : [6, 9])) : 1;
    if (!room) continue;
    const t = 0.06 + (0.88 * (i + 0.6 * speck(i, seed + 2))) / 26;
    const [a, b] = on(brow, t);
    const [c, d] = on(mouth, t);
    const k = (0.3 + 0.6 * speck(Math.floor(i / 4), seed + 7)) * (0.7 + 0.4 * speck(i, seed + 8)) * (0.6 + 0.5 * t);
    flick(ctx, a, b, mix(a, c, k), mix(b, d, k), eye.px * 0.85 * room);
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

// A beam from its left or lower end to the other, dark along its lower or right side.
function beam(ctx, [ax, ay, bx, by], thick, seed, pal, eye) {
  const long = Math.hypot(bx - ax, by - ay);
  const [dx, dy] = [(bx - ax) / long, (by - ay) / long];
  const luck = (i, id) => speck(i, seed + id);
  const bow = 0.5 * (luck(0, 7) - 0.5);
  const spot = (s, o) => {
    const off = (o + bow * Math.sin(Math.PI * s)) * thick;
    return [mix(ax, bx, s) - dy * off, mix(ay, by, s) + dx * off];
  };
  const hewn = (o, id) => [0, 0.06, 0.28, 0.5, 0.74, 0.95, 1].map((s, i) => spot(s, o * (i % 6 ? 1 : 0.84) + 0.16 * (luck(i, id) - 0.5)));
  figure(ctx, [...hewn(-0.5, 0), ...hewn(0.5, 1).reverse()].flat(), 0.34 * eye.pen, pal, pal.card);
  const thin = Math.min(0.03, eye.px * 0.8);
  for (let i = 0; i < 5; i++) {
    const [o, from] = [-0.34 + 0.15 * i + 0.1 * (luck(i, 2) - 0.5), i % 2 ? 0.62 * luck(i, 3) : 0];
    lash(ctx, ...spot(from, o), ...spot(from + 0.12 + 0.26 * luck(i, 5), o + 0.05), thin);
  }
  const knot = 0.3 + 0.45 * luck(1, 6);
  for (const o of [-0.2, 0.04]) lash(ctx, ...spot(knot - 0.13 / long, -0.08), ...spot(knot + 0.13 / long, -0.08), thin, o * 2);
  for (const [t, id, w] of comb(long, 2.4, eye)) hatch(ctx, ...spot(t, 0.5), ...spot(t - 0.05 / long, 0.44 - 0.4 * luck(id, 4)), eye.px * 0.9 * w);
  ctx.fill();
}

// A frame of three timbers holds the rock, and there are more of them further in.
function timbers(ctx, at, wide, tall, low, seed, pal, eye) {
  const thick = 0.46;
  const post = wide + thick * 0.45;
  const lean = 0.24 * (speck(seed, 1) - 0.5);
  const much = ctx.globalAlpha;
  ctx.globalAlpha = much * 0.45;
  ctx.fillStyle = pal.road;
  ctx.beginPath();
  for (const [k, w] of [[0.7, 0.2], [0.47, 0.11]]) {
    const [a, b, foot] = [wide * k, tall * (0.46 + 0.54 * k), 1.25 - k];
    for (const s of [-1, 1]) outline(ctx, at([s * a, foot, s * a * 0.97, b, s * (a * 0.97 - w), b, s * (a - w), foot]));
    outline(ctx, at([-a - w * 0.5, b + w * 0.2, a + w * 0.5, b + w * 0.2, a + w * 0.5, b + w * 1.2, -a - w * 0.5, b + w * 1.2]));
  }
  ctx.fill();
  ctx.globalAlpha = much;
  beam(ctx, at([-post + 0.1, tall * 0.62, -post + 0.95, tall + 0.05]), thick * 0.46, seed + 9, pal, eye);
  beam(ctx, at([post - 0.95, tall + 0.05, post - 0.1, tall * 0.62]), thick * 0.46, seed + 11, pal, eye);
  for (const s of [-1, 1]) beam(ctx, at([s * (post + 0.06), low, s * (post - 0.1), tall]), thick, seed + 3 + s, pal, eye);
  beam(ctx, at([-post - 0.62, tall + 0.2 + lean, post + 0.56, tall + 0.2 - lean]), thick * 1.12, seed + 5, pal, eye);
  // Rope, where post and beam meet.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lash(ctx, ...at([s * (post - 0.1) - 0.27, tall - 0.14 - 0.07 * i, s * (post - 0.1) + 0.27, tall - 0.09 - 0.07 * i]), 0.024);
  ctx.fill();
}

// An arch of long stones on two pillars. The one that holds them all has a sun in it.
const POINTED = 0.16;
const sharp = Math.acos(POINTED / (1 + POINTED));
const bent = ({ wide, spring, over }, side, t, r = 0) => {
  const reach = wide * (1 + POINTED);
  return [side * ((reach + r) * Math.cos(t * sharp) - wide * POINTED), spring + (over * Math.sin(t * sharp)) / Math.sin(sharp) + r * Math.sin(t * sharp)];
};
function arch(ctx, at, low, form, seed, pal, eye) {
  const { wide, spring } = form;
  const many = Math.round(wide * 1.6) + 1;
  const last = Math.acos((0.25 / wide + POINTED) / (1 + POINTED)) / sharp;
  for (const side of [-1, 1]) {
    const stone = (corners, i) => block(ctx, at(side < 0 ? corners.flat() : [...corners].reverse().flat()), side < 0 ? 0.2 + 0.05 * i : 0.75 - 0.05 * i, seed + 20 * side + i, pal, eye);
    const course = (i) => mix(low, spring, (i + (i % 3 ? 0.3 * (speck(i, seed + side) - 0.5) : 0)) / 3);
    for (let i = 0; i < 3; i++) {
      const out = wide + (i % 2 ? 0.56 : 0.82) + 0.16 * speck(i, seed + 2 + side);
      stone([[side * out, course(i)], [side * out, course(i + 1)], [side * wide, course(i + 1)], [side * wide, course(i)]], i);
    }
    const joint = (i) => (last * (i + (i % many ? 0.3 * (speck(i, seed + 5 + side) - 0.5) : 0))) / many;
    for (let i = 0; i < many; i++) {
      const long = 0.6 + 0.26 * speck(i, seed + 8 + side);
      stone([bent(form, side, joint(i), long), bent(form, side, joint(i + 1), long), bent(form, side, joint(i + 1)), bent(form, side, joint(i))], 3 + i);
    }
  }
  const [a, b] = [bent(form, 1, last - 0.01, -0.14), bent(form, 1, last - 0.01, 0.96)];
  block(ctx, at([-a[0], a[1], -b[0], b[1], b[0], b[1], a[0], a[1]]), 0.3, seed + 60, pal, eye);
  const [u, v] = at([0, mix(a[1], b[1], 0.56)]);
  for (let i = 0; i < 16; i++) {
    const angle = (TAU * i) / 16;
    const [c, d] = i % 2 ? [0.1, 0.15] : [0.1, 0.2];
    lash(ctx, u + Math.cos(angle) * c, v + Math.sin(angle) * c, u + Math.cos(angle) * d, v + Math.sin(angle) * d, 0.012);
    const next = angle + TAU / 16;
    lash(ctx, u + Math.cos(angle) * 0.07, v + Math.sin(angle) * 0.07, u + Math.cos(next) * 0.07, v + Math.sin(next) * 0.07, 0.012);
  }
  ctx.fill();
}

// Ivy hangs down from a spot, in strings of different length.
function ivy(ctx, x, y, seed, pal, eye) {
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const long = 0.7 + 1.5 * speck(i, seed);
    const from = x + 0.32 * (i - 2);
    const at = (t) => [from + 0.14 * Math.sin(t * 5 + 6 * speck(i, seed + 1)) + 0.2 * (speck(i, seed + 2) - 0.5) * t, y + 0.18 * Math.abs(i - 2) + long * t];
    for (let j = 0; j < 6; j++) lash(ctx, ...at(j / 6), ...at((j + 1) / 6), Math.min(0.016, eye.px * 0.6));
    for (let s = 0.05; s < long; s += 0.11) {
      const [a, b] = at(s / long);
      const way = Math.round(s / 0.11) % 2 ? 1 : -1;
      lash(ctx, a, b, a + way * (0.1 + 0.07 * speck(s * 9, seed + i)), b + 0.03 + 0.09 * speck(s * 9, seed + 9 + i), 0.05);
    }
  }
  ctx.fill();
}

// A lantern. It hangs on an arm of iron, or from a beam.
function lantern(ctx, x, y, arm, pal, eye) {
  const at = place(x, y, arm || 1, 1);
  figure(ctx, at([-0.1, -0.26, -0.13, -0.56, 0.13, -0.56, 0.1, -0.26]), 0.24 * eye.pen, pal, pal.red);
  lash(ctx, ...at([0, 0.02, 0, -0.16]), 0.016);
  for (const a of [-0.04, 0.04]) lash(ctx, ...at([a, -0.27, a * 1.3, -0.55]), 0.012);
  outline(ctx, at([-0.17, -0.27, -0.05, -0.16, 0.05, -0.16, 0.17, -0.27]));
  outline(ctx, at([-0.16, -0.55, 0.16, -0.55, 0.13, -0.62, -0.13, -0.62]));
  if (arm) {
    swell(ctx, at([-0.5, 0, -0.1, 0.05, 0.06, 0.02, 0.1, 0.1]), 0.05, { taper: 0.4 });
    lash(ctx, ...at([-0.5, -0.3, -0.12, 0.02]), 0.018, 0.2);
  }
  ctx.fill();
}

// A cat sits there and watches who comes.
export function cat(ctx, x, y, way, pal, eye) {
  if (stand(ctx, YARD.cat, x, y, pal, eye, { size: 1.1, turn: way, wide: 0 })) return;
  const at = place(x, y, way, 0.48);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  outline(ctx, smooth(at([0.2, 0, -0.26, 0, -0.38, 0.22, -0.24, 0.52, -0.02, 0.7, 0.14, 0.64, 0.17, 0.4, 0.2, 0]), 2));
  outline(ctx, at([-0.06, 0.74, -0.05, 1.04, 0.07, 0.92, 0.19, 0.92, 0.31, 1.04, 0.32, 0.74, 0.24, 0.6, 0.02, 0.6]));
  swell(ctx, smooth(at([-0.2, 0.05, -0.52, 0.02, -0.7, 0.14, -0.62, 0.34]), 2), 0.05, { taper: 0.3 });
  ctx.fill();
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  for (const a of [0.03, 0.18]) lash(ctx, ...at([a, 0.79, a + 0.09, 0.79]), 0.02);
  ctx.fill();
}

// A board on a post, and on it a drawing of what is ahead: a mountain with a hole.
function signboard(ctx, x, y, way, seed, pal, eye) {
  const at = place(x, y, way, 1);
  beam(ctx, at([0, -0.05, 0.04, 1.8]), 0.14, seed, pal, eye);
  swell(ctx, at([-0.16, 1.62, 0.98, 1.66]), 0.07, { taper: 0.2 });
  for (const a of [0.24, 0.8]) lash(ctx, ...at([a, 1.64, a, 1.44]), 0.018);
  lash(ctx, ...at([0.04, 1.3, 0.34, 1.62]), 0.03);
  ctx.fill();
  figure(ctx, at([0.11, 1.46, 0.5, 1.44, 0.93, 1.48, 0.95, 1.2, 0.92, 0.91, 0.5, 0.93, 0.1, 0.9]), 0.3 * eye.pen, pal, pal.card);
  swell(ctx, at([0.18, 1, 0.33, 1.2, 0.38, 1.17, 0.52, 1.39, 0.62, 1.22, 0.67, 1.25, 0.86, 1]), 0.028, { taper: 0.3 });
  outline(ctx, smooth(at([0.45, 1, 0.45, 1.1, 0.53, 1.18, 0.61, 1.1, 0.61, 1]), 1));
  for (let i = 0; i < 4; i++) lash(ctx, ...at([0.56 + 0.05 * i, 1.31 - 0.06 * i, 0.6 + 0.055 * i, 1.17 - 0.045 * i]), 0.008);
  ctx.fill();
}

// Somebody has left a pick and a shovel here.
const LEFT = (ctx, seed, pal, eye) => {
  wield(ctx, { hands: [[4.5, -3.3]], turn: 1.88 }, 'spade', pal, eye);
  wield(ctx, { hands: [[0.3, -0.7]], turn: -1.32 }, 'pick', pal, eye);
};
function tools(ctx, x, y, pal, eye) {
  if (stand(ctx, LEFT, x, y, pal, eye, { size: 1.1, wide: 2.4 })) return;
  const at = place(x, y, 1, 1);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  swell(ctx, at([0, 0, 0.26, 1.02]), 0.06, { taper: 0.1 });
  swell(ctx, smooth(at([-0.04, 0.84, 0.14, 1.04, 0.32, 1.04, 0.6, 0.8]), 2), 0.11, { taper: 0.9 });
  swell(ctx, at([0.66, 0.24, 0.42, 1.12]), 0.05, { taper: 0.1 });
  outline(ctx, smooth(at([0.57, 0.3, 0.55, 0.1, 0.68, -0.03, 0.81, 0.13, 0.74, 0.34]), 2));
  ctx.fill();
}

// The rock that stands out of the slope around a gate. Its right side is dark and
// throws a shadow on the mountain.
function bluff(ctx, { bed, rock, gap }, { at, wide, tall, seed, luck }, pal, eye) {
  const room = 1.65 - 0.25 * wide;
  const [l, r, top] = [wide + 0.15 + room + 0.4 * luck(1), wide + 0.3 + room + 0.5 * luck(2), tall + 1.4 + 0.5 * luck(3)];
  const rough = (shape, id, options) => crag(at(shape.flatMap(([a, b], i) => [a + 0.3 * (luck(id + i) - 0.5), b + 0.34 * (luck(id + 10 + i) - 0.5)])), seed + id, eye, { much: 0.42, least: 5, ...options });
  const wall = rough([[-l, -0.25], [-l * 0.92, top * 0.34], [-l * 0.76, top * 0.58], [-l * 0.56, top * 0.66], [-wide * 0.5, top * 0.94], [wide * 0.12, top], [wide * 0.55, top * 0.9], [r * 0.66, top * 0.78], [r * 0.84, top * 0.4], [r, -0.2]], 10, { lean: bed });
  const corner = rough([[wide * 0.3, top * 0.96], [wide * 0.62, top * 0.72], [wide + 0.6, tall * 0.9], [wide + 0.9, tall * 0.4], [wide + 0.95, -0.2]], 40);
  const lee = part(wall, 0.6, 1);
  const dark = [...corner.line, ...back(lee)];
  const thrown = side({ line: lee, at: evenly(lee) }, 1.1, 0.5, seed + 2, eye, { from: 0.1, to: 1, uneven: 0.8 });
  ctx.beginPath();
  outline(ctx, wall.line);
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.beginPath();
  outline(ctx, dark);
  outline(ctx, thrown);
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const shape of [dark, thrown]) shade(ctx, rock, sorted(spans(shape, rock, gap)), gap, { wide: 0.9, tone: 0.8, cracks: 0.4 }, eye);
  shade(ctx, rock, sorted(spans(wall.line, rock, gap)), gap, { wide: 0.7, tone: 0.06, first: 0, cracks: 0.75 }, eye);
  edge(ctx, corner, 0.45 * eye.pen, { taper: 0.8, weigh: 0.4 });
  edge(ctx, wall, 0.85 * eye.pen, { taper: 0.5, weigh: 0.5 });
  ctx.fill();
  return wall;
}

// One sees the road go in for a few steps. Then it sinks into the dark, line by line.
function dusk(ctx, { at, half, low, hole, luck }, pal) {
  opening(ctx, at(hole), pal);
  const deep = 0.9;
  const much = ctx.globalAlpha;
  for (const [color, k] of [[pal.land, 1], [pal.road, 0.25]]) {
    ctx.globalAlpha = much * k;
    ctx.fillStyle = color;
    ctx.beginPath();
    outline(ctx, at([-half - 0.1, low, -half * 0.7, deep, half * 0.7, deep, half + 0.1, low]));
    ctx.fill();
  }
  ctx.globalAlpha = much;
  ctx.fillStyle = black(pal);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const v = deep - 0.075 * i;
    // Outside it is only a shadow, and uneven.
    const [reach, off] = v > low ? [mix(1, 0.72, clamp(v / deep)), 0] : [0.55 + 0.45 * luck(200 + i), 0.5 * (luck(240 + i) - 0.35)];
    const line = [[off - reach, v], [off - reach * 0.3, v + 0.02], [off + reach * 0.4, v - 0.01], [off + reach, v]];
    swell(ctx, at(line.flatMap(([a, b]) => [a * (half + 0.1), b])), 0.094 * (1 - i / 24) ** 0.8, { taper: v > low ? 0.1 : 0.9 });
  }
  ctx.fill();
}

// Rubble at both sides of a gate, and grass there and on the rock.
function litter(ctx, { at, wide, low, seed, luck }, wall, pal, eye) {
  const beside = (i, room) => (i % 2 ? 1 : -1) * (wide + room);
  stones(ctx, Array.from({ length: 24 }, (_, i) => [...at([beside(i, 0.3 + 2 * luck(70 + i)), low - 0.5 * luck(100 + i)]), 0.08 + 0.16 * luck(130 + i) ** 2, seed + i]), pal, eye);
  for (const [i, [a, b, k]] of [[-wide - 0.95, 0.1, 0.46], [wide + 1.5, 0.1, 0.6], [wide + 0.7, 0.25, 0.34]].entries()) boulder(ctx, ...at([a, low - b]), k * (0.85 + 0.4 * luck(60 + i)), seed + 60 + i, pal, eye);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) turf(ctx, ...at([beside(i, 0.5 + 2.2 * luck(160 + i)), low - 0.15 - 0.4 * luck(170 + i)]), 0.35 + 0.35 * luck(180 + i), seed + 7 * i, eye);
  for (const t of [0.34, 0.43, 0.55]) turf(ctx, ...on(wall, t + 0.03 * luck(190)), 0.4, seed + 100 * t, eye);
  ctx.fill();
}

// Where a road goes into the mountain. Rock stands out of the slope there and holds the
// way open, with timber, or with an arch of stone where many come by.
export function gate(ctx, m, { x, half, worn }, pal, eye) {
  const seed = m.seed + Math.round(x * 3);
  const luck = (i) => speck(seed, i);
  // Its foot follows that of the mountain, and covers where the road ends.
  const at = (list) => list.map((v, i) => (i % 2 ? m.ground(x + list[i - 1]) - v : x + v));
  const low = -0.14 - 3 * eye.px;
  const wide = Math.min(half + 0.3, 2.7);
  const form = { wide, spring: 1.1, over: wide * 0.98 };
  const stony = worn > 0.6;
  const tall = stony ? form.spring + form.over : 2 + wide * 0.3;
  const arc = (s) => Array.from({ length: 9 }, (_, i) => bent(form, s, (s < 0 ? i : 8 - i) / 8)).flat();
  const hole = [-wide - 0.1, low, ...(stony ? [...arc(-1), ...arc(1)] : [-wide - 0.1, tall, wide + 0.1, tall]), wide + 0.1, low];
  const it = { at, wide, half, tall, low, hole, seed, luck };

  ctx.globalAlpha = eye.see(5, 13, 16);
  const wall = bluff(ctx, m, it, pal, eye);
  dusk(ctx, it, pal);
  if (stony) arch(ctx, at, low, form, seed, pal, eye);
  else timbers(ctx, at, wide, tall, low - 0.05, seed, pal, eye);
  if (stony && luck(4) < 0.6) ivy(ctx, ...on(wall, 0.3), seed + 8, pal, eye);
  litter(ctx, it, wall, pal, eye);

  show(ctx, 0.75, eye, () => {
    for (const s of [-1, 1]) lantern(ctx, ...at(stony ? [s * (wide + 1.15), form.spring + 0.55] : [s * (wide + 0.56), tall]), stony ? s : 0, pal, eye);
  });
  // A stone marks the border, and there is a sign, or somebody has been digging.
  const way = luck(200) < 0.5 ? 1 : -1;
  const [sx, sy] = at([way * (wide + 1.35), low - 0.6]);
  show(ctx, 0.9, eye, () => menhir(ctx, sx, sy, 0.5, 0.95, seed + 5, pal, eye));
  if (luck(201) < 0.6) show(ctx, 1.2, eye, () => signboard(ctx, ...at([-way * (wide + 1.2), low - 0.75]), -way, seed + 6, pal, eye));
  else show(ctx, 0.9, eye, () => tools(ctx, ...at([-way * (wide + 1.5), low - 0.2]), pal, eye));
  const perch = [[sx + 0.02, sy - 0.93], stony ? on(wall, 0.34) : at([-way * wide * 0.5, tall + 0.44])];
  if (luck(202) < 0.75) show(ctx, 0.6, eye, () => cat(ctx, ...perch[luck(203) < 0.5 ? 0 : 1], -way, pal, eye));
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

// A rivulet comes down from higher up, falls from ledge to ledge into a pool, and goes on
// as a brook until it is lost between the stones. All of it is measured in tenths of the
// height of its falls: how far down, where its middle is, and how far it is to the sides.
const RIVULET = [[-4, 0.75, 0.02], [-3.3, 0.35, 0.05], [-2.5, 0.5, 0.08], [-1.7, 0.1, 0.1], [-0.9, 0.22, 0.14], [0, 0, 0.2]];
const FALLS = [[[0, 0, 0.2], [0.5, 0.06, 0.3], [2.9, 0.18, 0.42]], [[3, 0.78, 0.36], [3.4, 0.84, 0.46], [4.5, 0.92, 0.54]], [[4.7, 0.12, 0.6], [5.4, 0.02, 0.82], [7.2, 0.26, 0.96], [8.7, 0.48, 1.3]]];
function waterfall(ctx, { rock, gap, bed }, x, y, long, seed, pal, eye) {
  const size = long / 10;
  const luck = (i) => speck(seed, i);
  const way = luck(1) < 0.5 ? 1 : -1;
  const at = (list) => list.map((v, i) => (i % 2 ? y + v * size : x + way * v * size));
  const much = ctx.globalAlpha;
  const fill = (color, draw, k = 1) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = much * k;
    ctx.beginPath();
    draw();
    ctx.fill();
    ctx.globalAlpha = much;
  };
  const inside = (rows, t, a) => {
    const v = mix(rows[0][0], rows[rows.length - 1][0], t);
    const i = Math.max(1, rows.findIndex((r) => r[0] >= v - 1e-9));
    const [[p, c, h], [q, d, g]] = [rows[i - 1], rows[i]];
    const k = clamp((v - p) / (q - p));
    return [mix(c, d, k) + a * mix(h, g, k), v];
  };
  const bank = (rows, s, id) => crag(at(rows.flatMap(([v, c, h], i) => [c + s * h * (1 + 0.3 * (luck(id + i) - 0.5)), v])), seed + id, eye, { much: 0.34, least: 4, lean: bed, steep: 1.5 });
  // From afar it is a few white strokes between dark rock. What is small in it comes
  // when it can be made out.
  const falls = FALLS.map((rows) => rows.map(([v, c, h]) => [v, c, Math.max(h, (0.9 * eye.px) / size)]));
  const seen = (r, from) => eye.see(r, from, from * 1.3);
  const edges = falls.map((rows, i) => [bank(rows, -1, 20 + 9 * i), bank(rows, 1, 60 + 9 * i)]);

  // The rock on both sides of it is wet and dark, and darkest close to the water.
  for (const [far, tone] of [[1.25, 0.72], [0.5, 0.95]]) {
    const wet = edges.flatMap((two, i) => two.map((line, s) => side(line, (s ? 1 : -1) * way * size * far * (0.75 + 0.5 * luck(100 + i + 3 * s)), 0.3 * size, seed + 110 + i + 3 * s, eye, { from: i ? 0.25 : 0.05, to: i < 2 ? 0.75 : 0.9, uneven: 0.9 })));
    fill(pal.shade, () => wet.forEach((shape) => outline(ctx, shape)), 0.8);
    fill(pal.ink, () => {
      for (const shape of wet) shade(ctx, rock, sorted(spans(shape, rock, gap)), gap, { wide: 0.95, tone, cracks: 0.3 }, eye);
    });
  }

  // White water by day. By night it only shimmers.
  const [pale, lines] = moonlit(pal) ? [tinted(pal.water, pal.turf, 0.32), pal.ink] : [tinted(pal.river, pal.card, 0.16), pal.water];
  fill(pal.ink, () => swell(ctx, smooth(at(RIVULET.flatMap(([v, c]) => [c, v])), 2), 0.34 * size + 1.5 * eye.px, { taper: 0.96, from: 0 }), 0.85);
  fill(pale, () => swell(ctx, smooth(at(RIVULET.flatMap(([v, c]) => [c, v])), 2), 0.34 * size, { taper: 0.96, from: 0 }));

  // Its pool, and the brook.
  const brook = smooth(at([-0.5, 9.25, -1.3, 9.75, -1.05, 10.5, -1.75, 11.2, -1.6, 11.9, -2.35, 12.7, -2.3, 13.5]), 2);
  const pool = smooth(at(Array.from({ length: 23 }, (_, i) => {
    const a = (i / 22) * TAU;
    const far = 1 + 0.5 * (speck(i % 22, seed + 3) - 0.5);
    return [0.25 + 1.95 * far * Math.cos(a), 8.95 + 0.5 * far * Math.sin(a)];
  }).flat()), 2);
  fill(pal.river, () => swell(ctx, brook, 0.55 * size, { taper: 0.9, from: 0.5 }));
  fill(pal.river, () => outline(ctx, pool));
  fill(pal.ink, () => swell(ctx, pool.slice(0, pool.length / 2 + 4), 0.45 * eye.pen, { taper: 0.6 }));
  fill(pal.water, () => {
    for (const [t, id, w] of comb(0.62 * size, 3, eye)) {
      const from = Math.PI * (0.05 + 0.4 * speck(id, seed + 4));
      const [cx, cy] = at([0.25, 8.95]);
      const line = Array.from({ length: 7 }, (_, k) => from + Math.PI * (0.2 + 0.3 * speck(id, seed + 5)) * (k / 6)).flatMap((a) => [cx + (1.1 + 0.8 * t) * size * Math.cos(a), cy + (0.12 + 0.36 * t) * size * Math.sin(a)]);
      swell(ctx, line, eye.px * 0.75 * w, { taper: 0.8 });
    }
    const ripples = eye.see(0.4 * size, 4, 8);
    for (let i = 0; ripples && i < 10; i++) {
      const [a, b] = [0.08 + 0.085 * i, 0.13 + 0.085 * i + 0.05 * luck(150 + i)].map((t) => down(brook, t));
      lash(ctx, a[0] + 0.12 * size * (luck(160 + i) - 0.5), a[1], ...b, eye.px * 0.7 * ripples, 0.1);
    }
  });

  // Lines hang from every ledge, and thin out below.
  for (const [a, b, v] of [[-0.24, 1.14, 2.95], [-0.48, 1.46, 4.6]]) fill(pale, () => swell(ctx, at([a, v, mix(a, b, 0.4), v + 0.05, b, v]), 0.3 * size, { taper: 0.5 }));
  for (const [i, rows] of falls.entries()) {
    const [left, right] = edges[i];
    fill(pale, () => outline(ctx, [...left.line, ...back(right.line)]));
    const [last, tall] = [rows[rows.length - 1], rows[rows.length - 1][0] - rows[0][0]];
    fill(lines, () => {
      for (const [t, id, w] of comb(2 * last[2] * size, 2.5, eye)) {
        const a = 0.94 * (2 * t - 1);
        for (let n = 0, p = 0.05 * speck(id, seed + 6); n < 3; n++) {
          const q = p + (n ? 0.1 + 0.25 * speck(id + n, seed + 7) : 0.12 + 0.5 * speck(id, seed + 7) ** 1.5 + 0.25 * Math.abs(a) ** 3);
          const line = Array.from({ length: 5 }, (_, k) => inside(rows, clamp(mix(p, Math.min(q, 1), k / 4)), a + 0.05 * (speck(id * 31 + k, seed + 8 + n) - 0.5))).flat();
          swell(ctx, at(line), eye.px * (n ? 0.5 : 0.8) * w, { taper: 0.9, from: 0.45 });
          p = q + 0.15 + 0.35 * speck(id + n, seed + 9);
          if (p > 0.95 || tall * size * eye.k < 24) break;
        }
      }
    });
    fill(pal.ink, () => {
      for (const [s, line] of [left, right].entries()) edge(ctx, line, (s ? 0.34 : 0.26) * eye.pen, { taper: 0.5, weigh: 0.4 });
    });
  }
  // Rocks lie on the ledges, part the lowest fall, and lie around the pool.
  const rocks = [[0.62, 0.4, 0.34], [-0.62, 3.12, 0.46], [1.95, 4.95, 0.58], [1.3, 5.15, 0.3], [0.45 - 0.5 * luck(5), 6.5 + 0.5 * luck(6), 0.36], [-0.3 + 0.9 * luck(7), 7.7, 0.22], [-1.35, 8.75, 0.5], [2.45, 8.95, 0.74], [1.75, 9.5, 0.4], [0.3, 9.6, 0.3], [3.3, 9.4, 0.32]];
  for (const [i, [u, v, k]] of rocks.entries()) {
    ctx.globalAlpha = much * seen(k * size, 1.4);
    if (ctx.globalAlpha) boulder(ctx, ...at([u, v]), k * size * (0.85 + 0.35 * luck(300 + i)), seed + 310 + i, pal, eye);
  }
  ctx.globalAlpha = much;
  // Mist and foam where it strikes, and drops that fly off.
  for (const [u, v, wide, n] of [[0.3, 2.95, 0.55, 3], [0.75, 4.6, 0.75, 4], [0.45, 8.82, 1.3, 9]]) {
    const puffs = Array.from({ length: n }, (_, i) => [...at([u + wide * ((2 * (i + 0.3 + 0.4 * luck(200 + i + n))) / n - 1), v + 0.16 * (luck(210 + i + n) - 0.5)]), size * (0.1 + 0.17 * luck(220 + i + n)) * (n > 5 ? 1.5 : 1)]);
    fill(pale, () => puffs.forEach(([a, b, r]) => {
      ctx.moveTo(a + r, b);
      ctx.arc(a, b, r, 0, TAU);
    }));
    const drawn = eye.see(0.26 * size, 3, 6);
    if (drawn) fill(lines, () => puffs.forEach(([a, b, r], i) => {
      const from = Math.PI * (1.02 + 0.3 * luck(240 + i));
      swell(ctx, Array.from({ length: 7 }, (_, k) => from + Math.PI * 0.65 * (k / 6)).flatMap((q) => [a + r * Math.cos(q), b + r * Math.sin(q)]), eye.px * 0.7 * drawn, { taper: 0.7 });
    }));
    const drops = seen(size, 4);
    if (drops) fill(lines, () => {
      for (let i = 0; i < 2 * n; i++) {
        const [a, b] = at([u + wide * 1.5 * (2 * luck(260 + i + n) - 1), v - 0.2 - 0.9 * luck(280 + i + n) ** 2]);
        const r = Math.max(eye.px * 0.4, 0.025 * size);
        ctx.moveTo(a + r, b);
        ctx.arc(a, b, r, 0, TAU);
      }
    }, drops);
  }
  const small = seen(size, 3.6);
  ctx.globalAlpha = much * small;
  if (small) stones(ctx, Array.from({ length: 24 }, (_, i) => {
    const [a, b] = down(brook, 0.06 + 0.94 * luck(320 + i));
    return [a + (i % 2 ? 1 : -1) * size * (0.32 + 0.8 * luck(350 + i) ** 2), b + 0.3 * size * (luck(380 + i) - 0.3), size * (0.06 + 0.15 * luck(410 + i) ** 2), seed + i];
  }), pal, eye);
  ctx.globalAlpha = much;
  if (small) fill(pal.ink, () => {
    for (const [i, [u, v]] of [[-2.05, 8.95], [3.8, 9.55], [0.95, 9.8], [1.05, 0.35], [-1.25, 3.1], [2.6, 4.95], [-2.2, 10.4], [-1.1, 12.1]].entries()) turf(ctx, ...at([u, v]), size * (0.45 + 0.4 * luck(440 + i)), seed + 450 + i, eye);
  }, small);
  // An old pine leans over it, and now and then somebody comes to drink.
  if (luck(8) < 0.7) pine(ctx, x - 1.75 * size, y + 0.5 * size, seed + 470, pal, eye);
  if (luck(9) < 0.5) goat(ctx, ...at([3.1, 9.05]), -way, pal, eye);
}

// A rope bridge over a gully, with a board missing.
function bridge(ctx, ax, ay, bx, by, seed, pal, eye) {
  const sag = (bx - ax) * 0.13;
  const rope = (up, t) => [mix(ax, bx, t), mix(ay, by, t) + sag * 4 * t * (1 - t) - up * (0.75 + 0.25 * Math.abs(2 * t - 1))];
  const line = (up) => Array.from({ length: 13 }, (_, i) => rope(up, i / 12)).flat();
  ctx.beginPath();
  outline(ctx, [...line(0.75), ...back(line(-0.12))]);
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const [up, least] of [[0.72, 0.75], [0.04, 1.3]]) swell(ctx, line(up), Math.max(0.07, least * eye.px), { taper: 0.2 });
  const boards = Math.round((bx - ax) / 0.3);
  const gone = 2 + Math.floor(speck(seed, 4) * (boards - 4));
  for (let i = 0; i <= boards; i++) {
    const t = i / boards;
    const [a, b] = rope(0, t);
    if (i !== gone) flick(ctx, a - 0.09, b + 0.02, a + 0.13, b + 0.1, 0.12);
    const hangs = i % 2 ? 0 : i % 4 ? eye.see(0.6, 3, 4.5) : 1;
    if (hangs) lash(ctx, a, b, ...rope(0.72, t), Math.max(0.03, 0.55 * eye.px) * hangs);
  }
  for (const [a, b] of [[ax, ay], [bx, by]]) for (const k of [-0.05, 0.13]) swell(ctx, [a + k, b + 0.2 + k, a + k * 0.9, b - 0.4 + k, a + k * 0.7, b - 0.98 + k], Math.max(0.11, eye.px), { taper: 0.25 });
  ctx.fill();
}

// What only those find who come close, and how many in a hundred there are of
// each. Most mountains have nothing but stone.
const FINDS = { goat: 20, pine: 14, cairn: 10, wanderer: 8, hut: 6, cave: 13, door: 6, eagles: 11, waterfall: 7, bridge: 5 };
export function find(seed) {
  if (speck(seed, 700) > 0.42) return null;
  let left = speck(seed, 702) * 100;
  return Object.keys(FINDS).find((what) => (left -= FINDS[what]) < 0);
}

// Where on a mountain there is something to find, and how much room that takes.
function seat(m) {
  const { x, y, w, h, seed, west, ridge } = m;
  const luck = (i) => speck(seed, 700 + i);
  const what = find(seed);
  const [up, across, wide] = {
    goat: [0.24 + 0.34 * luck(3), luck(4), 2.6], pine: [0.2 + 0.4 * luck(3), luck(4), 1.9], cairn: [0.2 + 0.4 * luck(3), luck(4), 1.7],
    wanderer: [0.18 + 0.25 * luck(3), luck(4), 2.2], hut: [0.17 + 0.18 * luck(3), luck(4), 3.4],
  }[what] ?? [];
  if (wide) {
    const sy = y - h * up;
    const a = level(west, sy) + wide * 0.8;
    return { what, x: mix(a, Math.max(a, level(ridge, sy) - wide), across), y: sy, r: wide * 0.8, wide };
  }
  if (what === 'cave' || what === 'door') {
    const size = what === 'cave' ? 2.2 : 2.4;
    return { what, x: mix(x - w * 0.36, x - w * 0.02, luck(3)), y: y - h * 0.035 - size * 0.2, r: size * 1.5, size };
  }
  if (what === 'waterfall') {
    const sy = y - h * (0.42 + 0.12 * luck(3));
    const long = h * (0.2 + 0.08 * luck(4));
    return { what, x: level(ridge, sy) - w * 0.05, y: sy, r: long * 1.5, tall: 1, long };
  }
  if (what !== 'bridge') return null;
  const sy = y - h * (0.4 + 0.1 * luck(3));
  const [a, b] = [level(m.spurs[0], sy), level(ridge, sy)];
  return { what, x: (a + b) / 2, y: sy, r: Math.max(0, b - a) / 2 + 2, from: a, to: b };
}

export function finds(ctx, m, pal, eye) {
  const home = seat(m);
  if (!home) return;
  const { h, seed, rock, gap } = m;
  const { what, x: a, y: b } = home;
  const luck = (i) => speck(seed, 700 + i);
  const way = luck(1) < 0.5 ? 1 : -1;
  if (home.wide) {
    // A ledge on the bright side, wide enough to stand on.
    const { wide } = home;
    if (eye.near(a, b, wide * 2 + 4)) arrive(ctx, what === 'pine' ? 1.3 : 1, 3.3, eye, () => {
      const lip = crag([a - wide / 2, b - 0.05, a + wide * 0.1, b + 0.08, a + wide / 2, b], seed + 600, eye, { much: 0.4 });
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      edge(ctx, lip, 0.5 * eye.pen, { taper: 0.7, weigh: 0.4 });
      shade(ctx, rock, sorted(spans(side(lip, wide * 0.12, wide * 0.5, seed + 601, eye), rock, gap)), gap, { wide: 0.95, tone: 0.9, cracks: 0.4 }, eye);
      ctx.fill();
      if (what === 'goat') {
        goat(ctx, a - 0.35, b, way, pal, eye);
        if (luck(5) < 0.4) goat(ctx, a + 0.75, b + 0.04, -way, pal, eye);
      } else if (what === 'pine') pine(ctx, a, b, seed + 610, pal, eye);
      else if (what === 'cairn') cairn(ctx, a, b, seed + 611, pal, eye);
      else if (what === 'wanderer') wanderer(ctx, a, b, way, pal, eye);
      else hut(ctx, a, b, seed + 612, pal, eye);
    });
  } else if (home.size) {
    const { size } = home;
    if (eye.near(a, b, size * 3) && !gated(m, a, 2 + size)) arrive(ctx, size, 8, eye, () => {
      if (what === 'cave') cave(ctx, a, b, seed + 613, pal, eye);
      else door(ctx, a, b, pal, eye);
    });
  } else if (what === 'waterfall') {
    if (eye.near(a, b + h * 0.18, h * 0.32)) arrive(ctx, home.long, 17, eye, () => waterfall(ctx, m, a, b, home.long, seed + 614, pal, eye));
  } else {
    const { from, to } = home;
    if (to - from > 3 && to - from < 12 && eye.near(from, b, 12)) arrive(ctx, to - from, 11, eye, () => bridge(ctx, from, b + 0.2, to + 0.1, b, seed + 615, pal, eye));
  }
}

// What weather and time have done to the bright side, for those who stand right before
// it: how many in a hundred there are of each, and how large it is.
const WEAR = {
  shelf: [33, 1.9], seam: [25, 1.5], lichen: [15, 0.8], cushion: [9, 0.75], bloom: [7, 0.8], slide: [5, 1.4],
  nook: [2, 0.9], crystal: [1.5, 0.8], shell: [1.3, 0.7], nest: [1.2, 0.8],
};

// A shelf of rock with shade under it, and what has found room there.
function shelf(ctx, { rock, gap, bed }, x, y, wide, seed, pal, eye) {
  const [luck, more] = [speck(seed, 1), speck(seed, 2)];
  const dip = Math.tan(bed) * wide * 0.5 + (luck - 0.5) * 0.16;
  const lip = crag([x - wide / 2, y - dip, x - wide * 0.1, y - dip * 0.3 + 0.1 * more, x + wide / 2, y + dip], seed, eye, { much: 0.45, lean: bed, steep: 1.3, least: 5 });
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, lip, 0.44 * eye.pen, { taper: 0.75, weigh: 0.4 });
  const deep = wide * (0.16 + 0.2 * luck);
  shade(ctx, rock, sorted(spans(side(lip, rock.c * deep, rock.s * deep, seed + 1, eye), rock, gap)), gap, { wide: 0.85, tone: 0.55, cracks: 0.3 }, eye);
  for (let i = 0; i < 3; i++) if (speck(seed, 10 + i) < 0.55) turf(ctx, ...on(lip, 0.1 + 0.28 * (i + speck(seed, 13 + i))), 0.22 + 0.2 * speck(seed, 16 + i), seed + i, eye);
  ctx.fill();
  if (more > 0.45) return;
  const list = [];
  for (let i = 0; i < 2 + 8 * more; i++) {
    const [a, b] = on(lip, speck(seed, 20 + i));
    list.push([a, b - 0.05, 0.05 + 0.12 * speck(seed, 30 + i) ** 2, seed + i]);
  }
  stones(ctx, list, pal, eye);
}

// Three cracks that meet, and shade on one of the faces between them.
function seam(ctx, { rock, gap, bed, fall }, x, y, r, seed, pal, eye) {
  const ends = [bed + (speck(seed, 1) - 0.5) * 0.7, bed + Math.PI + (speck(seed, 2) - 0.5) * 0.8, fall + 0.5 + speck(seed, 3) * 0.5].map((turn, i) => {
    const long = r * (0.45 + 0.75 * speck(seed, 4 + i));
    return [x + Math.cos(turn) * long, y + Math.sin(turn) * long];
  });
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  const arms = ends.map(([a, b], i) => crag([x, y, mix(x, a, 0.5) + (speck(seed, 8 + i) - 0.5) * 0.2, mix(y, b, 0.5) + (speck(seed, 11 + i) - 0.5) * 0.2, a, b], seed + i, eye, { much: 0.5, lean: bed, steep: 1.4, least: 5 }));
  arms.forEach((arm, i) => edge(ctx, arm, (i < 2 ? 0.34 : 0.4) * eye.pen, { taper: 0.9, from: 0.5, weigh: 0.3 }));
  const face = side(arms[2], -rock.s * r * -0.32, rock.c * r * -0.1, seed + 5, eye, { from: 0.1, to: 0.9 });
  shade(ctx, rock, sorted(spans(face, rock, gap)), gap, { wide: 0.7, tone: 0.42, cracks: 0 }, eye);
  ctx.fill();
}

// Lichen, all in dots: crusts with ragged edges that grow into each other. The oldest
// have died off in the middle.
function lichen(ctx, x, y, r, seed, pal, eye) {
  const { px } = eye;
  const spots = Array.from({ length: 2 + Math.floor(speck(seed, 1) * 4) }, (_, i) => {
    const [turn, off] = [speck(seed, 2 + i) * TAU, i ? r * (0.35 + 0.6 * speck(seed, 8 + i)) : 0];
    return { a: x + Math.cos(turn) * off, b: y + Math.sin(turn) * off * 0.7, q: r * (i ? 0.12 + 0.24 * speck(seed, 14 + i) ** 2 : 0.38), id: seed + i * 7 };
  });
  // How far out a crust has grown, all around it.
  const reach = ({ q, id }, t) => q * (0.82 + 0.5 * (drift((t / TAU) * 5 % 5, id) - 0.5) * Math.min(1, 4 - 4 * Math.abs((t / TAU) * 2 - 1)) + 0.16 * Math.abs(Math.sin(t * 6.5 + id)));
  const at = (s, t, k) => [s.a + Math.cos(t) * reach(s, t) * k, s.b + Math.sin(t) * reach(s, t) * k * 0.8];
  ctx.fillStyle = pal.shade;
  ctx.beginPath();
  for (const s of spots) {
    outline(ctx, Array.from({ length: 40 }, (_, j) => at(s, (j / 40) * TAU, 1)).flat());
    if (s.q > r * 0.3) outline(ctx, Array.from({ length: 24 }, (_, j) => at(s, (-j / 24) * TAU, 0.45)).flat());
  }
  ctx.globalAlpha *= 0.7;
  ctx.fill();
  ctx.globalAlpha /= 0.7;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const s of spots) {
    const n = Math.round((TAU * s.q) / (2.7 * px));
    for (let j = 0; j < n * 2.4; j++) {
      // Most of them sit near the edge, and there is none where it has worn thin.
      const t = (j < n ? j / n : speck(j, s.id)) * TAU;
      if (j < n && drift((t / TAU) * 9, s.id + 1) < 0.34) continue;
      const k = j < n ? 1 - 0.07 * speck(j, s.id) : 1 - (s.q > r * 0.3 ? 0.55 : 0.95) * speck(s.id, j) ** 1.5;
      const [a, b] = at(s, t, k);
      hatch(ctx, a, b, a + px * 1.3, b + px * 0.5, px * (j < n ? 1 : 0.75));
    }
  }
  ctx.fill();
}

// A plant that lies in the rock like a cushion, full of small white flowers.
function cushion(ctx, x, y, r, seed, pal, eye) {
  const at = place(x, y, speck(seed, 1) < 0.5 ? 1 : -1, r);
  const hill = (t, k = 1) => [Math.cos(Math.PI * (1 - t)) * 0.72 * k, (Math.sin(Math.PI * t) ** 0.8 * 0.5 + 0.05 * Math.abs(Math.sin(t * 20 + seed))) * k];
  const dome = Array.from({ length: 25 }, (_, i) => hill(i / 24)).flat();
  figure(ctx, at([...dome, 0.3, -0.08, -0.35, -0.07]), 0.3 * eye.pen, pal);
  for (let i = 0; i < 34; i++) {
    const [t, k] = [speck(i, seed), Math.sqrt(speck(seed, i + 2)) * 0.95];
    const [a, b] = hill(t, k);
    hatch(ctx, ...at([a - 0.05, b, a + 0.05, b - 0.01]), eye.px * (0.55 + 0.4 * t), 0.5);
  }
  ctx.fill();
  const petal = Math.max(0.05, 1.5 * eye.px / r);
  const night = moonlit(pal);
  const buds = Array.from({ length: 6 + Math.floor(speck(seed, 3) * 6) }, (_, i) => at(hill(speck(i, seed + 4), 0.25 + 0.72 * speck(seed + 4, i))));
  // By moonlight white petals would run together, so there they are mere dots.
  for (const [color, more] of night ? [[pal.ink, -petal * r * 0.25]] : [[pal.ink, 0.55 * eye.px], [white(pal), 0]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [a, b] of buds) for (let j = 0; j < 5; j++) {
      const t = (j / 5) * TAU + a * 7;
      const [c, d] = [a + Math.cos(t) * petal * r * 0.8, b + Math.sin(t) * petal * r * 0.7];
      ctx.moveTo(c + petal * r * 0.6 + more, d);
      ctx.arc(c, d, petal * r * 0.6 + more, 0, TAU);
    }
    ctx.fill();
  }
}

// Edelweiss, or bells that hang over the edge, in a crack with some grass.
function bloom(ctx, { bed }, x, y, r, seed, pal, eye) {
  const bells = speck(seed, 1) < 0.45;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, crag([x - r * 0.9, y + 0.06, x + r * 0.9, y + 0.03], seed, eye, { much: 0.5, lean: bed, least: 5 }), 0.36 * eye.pen, { taper: 0.9 });
  turf(ctx, x - r * 0.25, y, r * 0.5, seed, eye);
  turf(ctx, x + r * 0.35, y, r * 0.42, seed + 1, eye);
  const heads = Array.from({ length: 2 + Math.floor(speck(seed, 2) * 3) }, (_, i) => {
    const [a, high] = [(i - 1.2) * r * 0.36 + (speck(seed, 5 + i) - 0.5) * 0.16, r * (0.62 + 0.5 * speck(seed, 9 + i))];
    const lean = (a / r) * 0.5 + (speck(seed, 13 + i) - 0.5) * 0.3;
    lash(ctx, x + a * 0.5, y, x + a + lean * high * 0.5, y - high, 0.7 * eye.px, -lean * 0.35);
    hatch(ctx, x + a * 0.6, y - high * 0.3, x + a * 0.6 + r * 0.2, y - high * 0.46, eye.px * 1.5, 0.2);
    return [x + a + lean * high * 0.5, y - high, lean < 0 ? -1 : 1];
  });
  ctx.fill();
  const size = Math.max(r * 0.17, 2 * eye.px);
  for (const [a, b, way] of heads) {
    if (bells) {
      const bell = place(a + way * size * 0.5, b + size * 0.2, way, size)([-0.5, 0.2, -0.2, 0.3, 0.16, 0.24, 0.5, -0.2, 0.62, -0.72, 0.38, -0.62, 0.2, -0.86, 0, -0.66, -0.3, -0.84, -0.44, -0.3]);
      figure(ctx, bell, 0.3 * eye.pen, pal, pal.houses[0]);
      ctx.fill();
      continue;
    }
    const star = Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * (i % 2 ? 0.42 : 1.05), Math.sin((i / 14) * TAU) * (i % 2 ? 0.3 : 0.72)]).flat();
    figure(ctx, place(a, b, 1, size)(star), 0.26 * eye.pen, pal, white(pal));
    for (let i = 0; i < 4; i++) {
      const [c, d] = place(a, b, 1, size)([Math.cos(i * 1.57) * 0.16, Math.sin(i * 1.57) * 0.12]);
      ctx.moveTo(c + size * 0.1, d);
      ctx.arc(c, d, size * 0.1, 0, TAU);
    }
    ctx.fill();
  }
}

// Where a piece broke away, clean and hollow, and lies below in bits.
function slide(ctx, { rock, gap, bed, fall }, x, y, r, seed, pal, eye) {
  const scar = crag([x - r * 0.42, y + r * 0.1, x - r * 0.3, y - r * 0.28, x + r * 0.16, y - r * 0.36, x + r * 0.44, y - r * 0.04, x + r * 0.26, y + r * 0.24], seed, eye, { much: 0.4, lean: bed, steep: 1.3, least: 5 });
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, scar, 0.46 * eye.pen, { taper: 0.7, weigh: 0.4 });
  shade(ctx, rock, sorted(spans(side(scar, -r * 0.12, r * 0.26, seed + 1, eye, { from: 0.15, to: 0.9 }), rock, gap)), gap, { wide: 0.85, tone: 0.6, cracks: 0 }, eye);
  ctx.fill();
  const list = Array.from({ length: 12 }, (_, i) => {
    const t = speck(i, seed);
    return [x + Math.cos(fall) * 0 + (speck(seed, i) - 0.5) * r * (0.5 + 0.5 * t) + r * 0.05, y + r * (0.34 + 0.5 * t), 0.04 + 0.13 * speck(i, seed + 2) ** 3, seed + i];
  });
  stones(ctx, list, pal, eye);
}

// A hole with somebody in it, who looks out.
function nook(ctx, { bed }, x, y, r, seed, pal, eye) {
  const rim = crag([x - r * 0.55, y + r * 0.1, x - r * 0.3, y - r * 0.24, x + r * 0.12, y - r * 0.34, x + r * 0.5, y - r * 0.06, x + r * 0.36, y + r * 0.2, x - r * 0.2, y + r * 0.24, x - r * 0.55, y + r * 0.1], seed, eye, { much: 0.35, lean: bed, least: 5 });
  opening(ctx, rim.line, pal);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, rim, 0.44 * eye.pen, { taper: 0.3 });
  for (let i = 0; i < 5; i++) lash(ctx, x - r * (0.66 - 0.05 * i), y + r * (0.16 + 0.06 * i), x - r * (0.3 - 0.16 * i), y + r * (0.3 + 0.04 * i), 0.5 * eye.px, 0.06);
  ctx.fill();
  const [a, b] = [x + r * (speck(seed, 2) - 0.5) * 0.24, y - r * 0.02];
  ctx.fillStyle = moonlit(pal) ? pal.houses[1] : white(pal);
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(a + s * r * 0.1 + r * 0.062, b);
    ctx.ellipse(a + s * r * 0.1, b, r * 0.062, r * 0.07, 0, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = black(pal);
  ctx.beginPath();
  for (const s of [-1, 1]) ctx.rect(a + s * r * 0.1 - r * 0.014, b - r * 0.045, r * 0.028, r * 0.09);
  ctx.fill();
}

// Crystals that stand in a crack, each with six sides and a point.
function crystal(ctx, { bed }, x, y, r, seed, pal, eye) {
  const many = 5 + Math.floor(speck(seed, 1) * 3);
  const list = Array.from({ length: many }, (_, i) => ({ turn: ((i + 0.5) / many - 0.5) * 1.9 + (speck(seed, 2 + i) - 0.5) * 0.24, long: r * (0.5 + 0.55 * speck(seed, 10 + i)) * (1 - 0.3 * Math.abs((i + 0.5) / many - 0.5)), wide: r * (0.1 + 0.07 * speck(seed, 20 + i)) }));
  for (const { turn, long, wide } of list.sort((a, b) => b.long - a.long)) {
    const [c, s] = [Math.sin(turn), -Math.cos(turn)];
    const at = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    figure(ctx, [...at(0, -wide * 0.8), ...at(long * 0.74, -wide), ...at(long, wide * 0.1), ...at(long * 0.8, wide), ...at(0, wide * 0.8)], 0.32 * eye.pen, pal, white(pal) === pal.ink ? pal.card : white(pal));
    lash(ctx, ...at(0, wide * 0.2), ...at(long * 0.72, wide * 0.3), 0.5 * eye.px);
    lash(ctx, ...at(long * 0.72, wide * 0.3), ...at(long, wide * 0.1), 0.5 * eye.px);
    for (let i = 1; i < 7; i++) hatch(ctx, ...at(long * 0.11 * i, wide * 0.94), ...at(long * 0.11 * i - wide * 0.2, wide * 0.4), 0.5 * eye.px);
    ctx.fill();
  }
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, crag([x - r * 0.8, y + 0.02, x, y + 0.08, x + r * 0.8, y], seed, eye, { much: 0.5, lean: bed, least: 5 }), 0.44 * eye.pen, { taper: 0.8 });
  ctx.fill();
}

// Long ago this was the bottom of a sea: a shell that has turned to stone.
function shell(ctx, x, y, r, seed, pal, eye) {
  const way = speck(seed, 1) < 0.5 ? 1 : -1;
  const [turns, size] = [3.1, r * 0.5];
  const out = (t) => size * Math.exp(-0.2 * t);
  const at = (t, k = 1) => [x + way * Math.cos(t + seed) * out(t) * k, y + Math.sin(t + seed) * out(t) * k];
  const whorl = Array.from({ length: 90 }, (_, i) => at((i / 89) * turns * TAU)).flat();
  ctx.fillStyle = pal.shade;
  ctx.beginPath();
  outline(ctx, whorl.slice(0, 60));
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  swell(ctx, whorl, 0.44 * eye.pen, { taper: 0.5, from: 0.5 });
  const inner = Math.exp(-0.2 * TAU);
  for (let i = 0; i < 52; i++) {
    const t = (i / 24) * TAU;
    if (out(t) * (1 - inner) < 2.4 * eye.px) break;
    lash(ctx, ...at(t, 0.98), ...at(t - 0.1, inner * 1.05), eye.px * 0.6, 0.14 * way);
  }
  // The stone around it has been worn away.
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU;
    const k = 1.16 + 0.16 * speck(i, seed);
    if (speck(seed, i) < 0.7) lash(ctx, x + Math.cos(t) * size * k, y + Math.sin(t) * size * k, x + Math.cos(t + 0.26) * size * k, y + Math.sin(t + 0.26) * size * k, 0.55 * eye.px, -0.06);
  }
  ctx.fill();
}

// A nest on a ledge, with what is in it.
function nest(ctx, m, x, y, r, seed, pal, eye) {
  shelf(ctx, m, x, y, r * 2.1, seed, pal, eye);
  const at = place(x, y - 0.03, 1, r);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  outline(ctx, at([-0.56, 0.3, 0.56, 0.3, 0.4, 0.16, -0.4, 0.16]));
  ctx.fill();
  for (const [i, a] of [-0.24, 0.24, 0.01].entries()) {
    const [c, d] = at([a, 0.3 + (i > 1 ? -0.02 : 0.02)]);
    ctx.fillStyle = white(pal) === pal.ink ? pal.soft : white(pal);
    ctx.beginPath();
    ctx.ellipse(c, d, r * 0.13, r * 0.17, (a || 0.2) * 0.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.3 * eye.pen;
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let j = 0; j < 7; j++) hatch(ctx, c + (speck(j, seed + i) - 0.5) * r * 0.16, d - r * 0.12 * speck(seed + i, j), c + (speck(j, seed + i) - 0.5) * r * 0.16 + eye.px, d - r * 0.12 * speck(seed + i, j) + eye.px * 0.6, eye.px * 0.9);
    ctx.fill();
  }
  const bowl = at([-0.62, 0.34, -0.5, 0.12, -0.3, 0, 0.3, 0, 0.5, 0.12, 0.62, 0.34, 0.34, 0.24, 0, 0.21, -0.34, 0.24]);
  figure(ctx, bowl, 0.3 * eye.pen, pal);
  for (let i = 0; i < 46; i++) {
    const [u, v] = [speck(i, seed) * 2 - 1, speck(seed, i)];
    const [a, b] = [u * (0.36 + 0.22 * v), 0.02 + 0.24 * v + 0.08 * u * u * v];
    lash(ctx, ...at([a - 0.14, b + 0.03 * (speck(i, 3) - 0.5), a + 0.14, b + 0.1 * (speck(i, 4) - 0.5)]), 0.55 * eye.px, 0.12);
  }
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1;
    hatch(ctx, ...at([s * (0.42 + 0.02 * i), 0.18 + 0.012 * i, s * (0.7 + 0.1 * speck(i, seed + 1)), 0.2 + 0.3 * speck(seed + 1, i)]), 0.7 * eye.px, 0.1);
  }
  ctx.fill();
}

// Sets all of it out over the bright side. It keeps to the open rock, and out of the way
// of whoever lives there.
export function wear(ctx, m, hollows, pal, eye) {
  const { x, y, h, seed, cap, crest: { west, ridge } } = m;
  const near = eye.see(1, 10.5, 17);
  if (!near || m.fire) return;
  const [step, home] = [2.3, seat(m)];
  const { top, low } = eye.box ?? { top: -Infinity, low: Infinity };
  for (let j = 0; (j + 0.5) * step < h * 0.9; j++) {
    const row = y - (j + 0.5) * step;
    if (row > low + 5 || row < top - 5) continue;
    const [from, to] = [level(west.line, row), level(ridge.line, row)];
    for (let i = Math.floor((from - x) / step); x + i * step < to; i++) {
      const id = seed % 9973 + i * 31 + j * 577;
      const luck = (n) => speck(id, 40 + n);
      if (luck(0) > 0.88) continue;
      let left = luck(1) * 100;
      const what = Object.keys(WEAR).find((k) => (left -= WEAR[k][0]) < 0) ?? 'seam';
      const size = WEAR[what][1] * (what === 'shelf' ? 0.6 + 1.1 * luck(2) ** 2 : 0.7 + 0.55 * luck(2));
      const [a, b] = [x + (i + 0.2 + 0.6 * luck(3)) * step, row + (luck(4) - 0.5) * step * 0.7];
      const r = size * 0.55;
      if (!eye.near(a, b, size * 1.3) || b > y - 0.6 || a - r < level(west.line, b) + 0.7 || a + r > level(ridge.line, b) - 0.7) continue;
      if (home && Math.hypot(a - home.x, (b - home.y) * (home.tall ?? 1)) < home.r + r) continue;
      if (gated(m, a, 2.4 + r) && b > y - 9) continue;
      if (cap && encloses(cap.light, a, b - r)) continue;
      if (hollows.some((shape) => encloses(shape, a, b) || encloses(shape, a + r * 0.8, b) || encloses(shape, a - r * 0.8, b))) continue;
      ctx.globalAlpha = near * eye.see(size, 8, 14);
      if (what === 'shelf') shelf(ctx, m, a, b, size, id, pal, eye);
      else if (what === 'seam') seam(ctx, m, a, b, size, id, pal, eye);
      else if (what === 'lichen') lichen(ctx, a, b, size, id, pal, eye);
      else if (what === 'cushion') cushion(ctx, a, b, size, id, pal, eye);
      else if (what === 'bloom') bloom(ctx, m, a, b, size, id, pal, eye);
      else if (what === 'slide') slide(ctx, m, a, b, size, id, pal, eye);
      else if (what === 'nook') nook(ctx, m, a, b, size, id, pal, eye);
      else if (what === 'crystal') crystal(ctx, m, a, b + size * 0.3, size, id, pal, eye);
      else if (what === 'shell') shell(ctx, a, b, size, id, pal, eye);
      else nest(ctx, m, a, b, size, id, pal, eye);
    }
  }
  ctx.globalAlpha = 1;
}

// Eagles that circle the summit.
export function eagles(ctx, { w, h, tip, top, seed }, pal, eye) {
  const luck = (i) => speck(seed, 700 + i);
  arrive(ctx, 1.6, 5, eye, () => {
    for (let i = 0; i < 1 + Math.round(luck(3)); i++) eagle(ctx, tip - w * (0.16 + 0.1 * luck(4 + i)) - i * 2.4, top + h * (0.04 + 0.12 * luck(6 + i)) + i * 1.6, 1.15 - 0.25 * i, (luck(8 + i) - 0.5) * 0.9, pal);
  });
}

// Whether a road goes into the mountain at some place along its foot.
export const gated = ({ gates = [] }, at, room) => gates.some((g) => Math.abs(at - g.x) < g.half + room);
