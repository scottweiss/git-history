// Whoever swims in the open sea, and whatever floats there. One has to look for them.

import { dyed, warmth } from './folk.js';
import { HIGH, WIDE } from './grid.js';
import { TAU, clamp, mix } from './numbers.js';
import { back, black, down, flick, lash, speck, swell, trace, white } from './pen.js';
import { along, bend, boat, collar, contour, gull, ink, offshore, put, room, sailor, soft, solid, spar } from './seas.js';

// They are strewn in squares of water, and rarely. Each square has its size, how often
// there is something in it, and how large that may be.
const SQUARES = [
  [92, 0.42, 9, (luck) => [whales, smack, whales, arms][Math.floor(luck * 4)]],
  [31, 0.2, 3, (luck) => [dolphins, flock, turtle, raft, dolphins][Math.floor(luck * 5)]],
  [11.5, 0.12, 0.8, (luck) => [fish, barrel, fish, bottle, afloat][Math.floor(luck * 5)]],
];

export function swimmers(ctx, world, labels, pal, eye) {
  if (!eye.box || !eye.see(12, 13, 26)) return;
  const { left, top, right, low } = eye.box;
  const free = room(labels, eye);
  const names = labels.list.filter((l) => l.type === 'sea').map(({ x, y, text, size, w = 0.42 * size * text.length }) => [x, y, w / 2, size / 2]);
  SQUARES.forEach(([size, often, r, kind], n) => {
    if (!eye.see(r, 4, 5)) return;
    // Nobody swims behind a name. The smaller they are, the later one sees them, and
    // the less of the sea it covers by then.
    const part = 1.35 * Math.max(2, 7 / r) ** -0.74;
    const named = (x, y) => names.some(([a, b, w, h]) => Math.abs(x - a) < w * part + 1.7 * r && Math.abs(y - b) < h * part + 1.2 * r);
    for (let j = Math.floor(top / size) - 1; j * size < low + size; j++) {
      for (let i = Math.floor(left / size) - 1; i * size < right + size; i++) {
        const luck = speck(i * 3.1 + n, j * 5.3 + n * 7);
        const [x, y] = [(i + 0.2 + 0.6 * speck(j, i + n)) * size, (j + 0.2 + 0.6 * speck(i + n, j)) * size];
        if (luck > often || !eye.near(x, y, r * 2.4 + 2) || free(x, y, r * 2) < 1 || named(x, y) || x < 60 || y < 60 || x > WIDE - 60 || y > HIGH - 60 || offshore(world, x, y) < 12 + r * 2) continue;
        kind(luck / often)(ctx, x, y, luck * 9000, speck(j, i) < 0.5 ? -1 : 1, pal, eye);
      }
    }
  });
}

// No two whales do the same: most swim, and some leap, dive or have a young one with them.
function whales(ctx, x, y, seed, turn, pal, eye) {
  const s = mix(5.4, 8, speck(seed, 1));
  const luck = speck(seed, 26);
  if (luck < 0.22) whale(ctx, x, y, s, seed, turn, pal, eye);
  else if (luck < 0.44) leap(ctx, x, y, s, seed, turn, pal, eye);
  else if (luck < 0.62) dive(ctx, x, y, s, seed, turn, pal, eye);
  else if (luck < 0.78) {
    whale(ctx, x - turn * 0.1 * s, y - 0.06 * s, s, seed, turn, pal, eye, speck(seed, 3) < 0.5);
    whale(ctx, x + turn * 0.42 * s, y + 0.34 * s, 0.4 * s, seed + 5, turn, pal, eye, false);
  } else narwhals(ctx, x, y, seed, turn, luck < 0.9, pal, eye);
}

function whale(ctx, x, y, s, seed, turn, pal, eye, blows = true) {
  const near = eye.see(2 * s, 14, 30);
  if (!near) return;
  const outline = [-1.02, 0.06, -0.72, -0.07, -0.42, -0.18, -0.34, -0.205, -0.385, -0.3, -0.26, -0.235, -0.1, -0.265, 0.2, -0.3, 0.48, -0.31, 0.6, -0.325, 0.68, -0.29, 0.86, -0.17, 0.96, 0.03];
  const top = soft(eye, outline, x, y, s, turn);
  const tail = soft(eye, [-1.36, 0.05, -1.4, -0.12, -1.41, -0.26, -1.55, -0.38, -1.74, -0.36, -1.62, -0.44, -1.46, -0.43, -1.375, -0.35, -1.27, -0.46, -1.13, -0.5, -1.05, -0.42, -1.22, -0.36, -1.32, -0.25, -1.28, -0.1, -1.2, 0.05], x, y, s, turn);
  const high = (u) => y - s * (0.31 * Math.sin(Math.PI * clamp(0.08 + 0.86 * u ** 1.15)) ** 0.8 - 0.02);
  const spot = (u, v) => [x + turn * s * mix(-0.98, 0.95, u), mix(high(u), y + 0.05 * s, v)];
  for (const shape of [top, tail]) solid(ctx, pal.sheet, shape, near);
  solid(ctx, pal.shade, [...along(16, (t) => spot(t, 0.6)), ...along(4, (t) => spot(1 - t, 1))], near);
  solid(ctx, pal.shade, tail.slice(Math.round(tail.length / 4) * 2), near);
  ink(ctx, pal.ink, 0.85 * near, () => {
    for (const line of [top, tail]) contour(ctx, turn < 0 ? back(line) : line, 0.95 * eye.pen);
    // Shade in long lines from head to tail, more of them near the water.
    const gap = eye.gap(3.2) / (0.34 * s);
    for (let v = Math.ceil(0.3 / gap) * gap; v < 0.98; v += gap) {
      for (let k = 0; k < 5; k++) {
        const luck = speck(v * 64 + k, seed);
        if (luck > 0.15 + 0.85 * v) continue;
        const from = (k + 0.5 * luck) / 5;
        const to = Math.min(0.98, from + (0.08 + 0.2 * speck(seed, v * 64 + k)) * (0.4 + v));
        swell(ctx, along(8, (t) => spot(mix(from, to, t), v)), 0.6 * eye.px, { taper: 0.9 });
      }
    }
    const fine = eye.see(0.3 * s, 14, 28);
    if (!fine) return;
    // The eye, the mouth, and what has settled on its head.
    const at = (a, b) => [x + turn * a * s, y + b * s];
    swell(ctx, soft(eye, [0.96, -0.03, 0.8, -0.075, 0.62, -0.03, 0.55, 0.03], x, y, s, turn), 0.7 * eye.pen * fine, { taper: 0.8 });
    lash(ctx, ...at(0.52, -0.045), ...at(0.565, -0.05), 0.016 * s * fine, 0.3);
    lash(ctx, ...at(0.505, -0.066), ...at(0.58, -0.075), 0.5 * eye.pen * fine, turn * 0.25);
    for (let k = 0; k < 9; k++) {
      const [a, b] = at(0.62 + 0.24 * speck(k, seed), -0.13 - 0.1 * speck(seed, k));
      const w = (0.008 + 0.008 * speck(k, 3)) * s;
      swell(ctx, along(8, (t) => [a + Math.cos(t * TAU) * w, b + Math.sin(t * TAU) * w]), 0.5 * eye.px * fine, { taper: 0 });
    }
    for (let k = 0; k < 7; k++) swell(ctx, soft(eye, [mix(-1.35, -1.28, k / 6), -0.3 + 0.02 * k, mix(-1.5, -1.24, k / 6), -0.37, mix(-1.62, -1.12, k / 6), -0.39 - 0.04 * speck(k, 4)], x, y, s, turn), 0.5 * eye.px * fine, { taper: 0.9 });
  });
  if (blows) blow(ctx, x + turn * 0.6 * s, y - 0.32 * s, 0.6 * s, seed, near, pal, eye);
  collar(ctx, x - turn * 0.02 * s, y, 0.82 * s, seed, pal, eye, { deep: 0.05 });
  collar(ctx, x - turn * 1.29 * s, y, 0.1 * s, seed + 1, pal, eye);
}

// Its breath: water that shoots up and falls to both sides.
// The color of water that is in the air, and how much of it there is.
const foam = (pal, near) => (pal.paint === 'screen' ? [pal.water, 0.36 * near] : [white(pal), 0.78 * near]);

function blow(ctx, x, y, h, seed, near, pal, eye) {
  const jets = [];
  for (let k = 0; k < 9; k++) {
    const [way, up, out] = [k % 2 ? 1 : -1, h * (0.7 + 0.5 * speck(k, seed)), h * (0.08 + 0.42 * speck(seed, k))];
    jets.push([x, y, x + way * out * 0.35, y - up * 0.8, x + way * out * 0.8, y - up, x + way * out * 1.2, y - up * (0.86 - 0.3 * speck(k, 5))]);
  }
  ink(ctx, ...foam(pal, near), () => { for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.09 * h, { taper: 0.6 }); });
  ink(ctx, pal.ink, 0.7 * near, () => {
    for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.6 * eye.pen, { taper: 0.9 });
    for (let k = 0; k < 12; k++) {
      const [a, b] = [x + (speck(k, seed + 3) - 0.5) * 1.3 * h, y - (0.45 + 0.75 * speck(seed + 3, k)) * h];
      lash(ctx, a, b, a + 0.01 * h, b + 0.06 * h, 0.014 * h);
    }
  });
}

// One leaps out of the water for the joy of it, or to see who sails there.
function leap(ctx, x, y, s, seed, turn, pal, eye) {
  const near = eye.see(2 * s, 14, 30);
  if (!near) return;
  const draw = (list) => soft(eye, list, x, y, s, turn);
  // Its belly is to the right, and its throat is wider than its back.
  const wide = (t, way) => (0.25 + (way < 0 ? 0.07 * Math.sin(Math.PI * t) ** 2 : 0)) * (1 - 0.22 * t) * Math.sqrt(Math.max(0, 1 - t ** 4.4));
  const { all, spot } = limb(bend([-0.5, 0.16, -0.38, -0.2, -0.2, -0.56, 0.02, -0.9, 0.3, -1.2, 0.56, -1.4, 0.6, -1.428, 0.625, -1.445, 0.635, -1.452], (5 * eye.px) / s), wide);
  const at = (t, v) => { const [a, b] = spot(t, v); return [x + turn * a * s, y + b * s]; };
  const fin = (list, much) => {
    const line = draw(list);
    solid(ctx, pal.sheet, line, near);
    if (much) solid(ctx, pal.shade, line, much * near);
    ink(ctx, pal.ink, 0.85 * near, () => contour(ctx, line, 0.85 * eye.pen));
  };
  fin([-0.32, -0.78, -0.55, -0.98, -0.82, -1.06, -1.06, -0.98, -1.1, -0.9, -0.86, -0.9, -0.62, -0.8, -0.38, -0.6, -0.32, -0.78], 0.8);
  spray(ctx, x - turn * 0.46 * s, y, 0.5 * s, 0.72 * s, seed, near, pal, eye);
  const shape = put(all, x, y, s, turn);
  solid(ctx, pal.sheet, shape, near);
  solid(ctx, pal.card, [...along(20, (t) => at(mix(0.12, 0.985, t), 0.03)), ...along(20, (t) => at(mix(0.985, 0.12, t), 0.42 + 0.05 * Math.sin(t * 9)))], 0.75 * near);
  solid(ctx, pal.shade, [...along(20, (t) => at(mix(0.02, 0.96, t), 0)), ...along(20, (t) => at(mix(0.96, 0.02, t), 0.12 + 0.1 * (t - 0.5) ** 2))], near);
  ink(ctx, pal.ink, 0.85 * near, () => {
    contour(ctx, [...shape, shape[0], shape[1]], 0.95 * eye.pen);
    // Its throat is in pleats.
    const gap = eye.gap(3.1) / (0.5 * s);
    for (let v = gap; v < 0.46; v += gap) swell(ctx, along(14, (t) => at(mix(0.2 + 0.24 * speck(v * 64, seed), 0.95 - 0.1 * v, t), v)), 0.55 * eye.px, { taper: 0.7 });
    swell(ctx, along(14, (t) => at(mix(0.1, 0.7, t), 0.46 + 0.05 * Math.sin(t * 7))), 0.5 * eye.pen, { taper: 0.9 });
    // Water runs off its back.
    for (let k = 0; k < 16; k++) {
      const [t, v] = [0.08 + 0.7 * speck(seed, k), 0.62 + 0.3 * speck(k, seed)];
      swell(ctx, along(5, (q) => at(t - 0.13 * q * (0.5 + speck(k, 3)), v + 0.02 * q)), 0.55 * eye.px, { taper: 0.9 });
    }
    const fine = eye.see(0.3 * s, 14, 28);
    swell(ctx, [...at(0.985, 0.5), ...at(0.9, 0.52), ...at(0.82, 0.57), ...at(0.755, 0.56), ...at(0.73, 0.5)], 0.7 * eye.pen, { taper: 0.6 });
    if (!fine) return;
    lash(ctx, ...at(0.745, 0.66), ...at(0.705, 0.66), 0.018 * s * fine, 0.3);
    lash(ctx, ...at(0.755, 0.7), ...at(0.695, 0.7), 0.5 * eye.pen * fine, -turn * 0.25);
    for (let k = 0; k < 12; k++) {
      const [a, b] = at(0.8 + 0.17 * speck(k, seed), 0.2 + 0.7 * speck(seed, k));
      const w = (0.007 + 0.008 * speck(k, 3)) * s;
      swell(ctx, along(8, (t) => [a + Math.cos(t * TAU) * w, b + Math.sin(t * TAU) * w]), 0.5 * eye.px * fine, { taper: 0 });
    }
  });
  fin([-0.03, -0.77, 0.06, -0.69, 0.3, -0.61, 0.6, -0.66, 0.86, -0.84, 0.93, -0.94, 0.82, -0.94, 0.58, -0.81, 0.32, -0.77, 0.12, -0.83, 0.02, -0.84, -0.03, -0.77]);
  ink(ctx, pal.ink, 0.8 * near, () => {
    for (let k = 0; k < 9; k++) {
      const [u, v] = [0.1 + 0.075 * k, 0.03 * (speck(seed, k + 40) - 0.5)];
      const at = (p) => -0.71 + v - 0.34 * Math.max(0, p - 0.42) ** 1.5 * 1.5 + 0.03 * Math.cos(5 * p);
      swell(ctx, draw([u, at(u), u + 0.06, at(u + 0.06), u + 0.12, at(u + 0.12)]), 0.5 * eye.px, { taper: 0.9 });
    }
  });
  collar(ctx, x - turn * 0.42 * s, y + 0.06 * s, 0.5 * s, seed, pal, eye, { deep: 0.22 });
}

// What falls back into the sea on both sides of something large.
function spray(ctx, x, y, half, high, seed, near, pal, eye) {
  const jets = Array.from({ length: 22 }, (_, k) => {
    const way = k % 2 ? 1 : -1;
    const [out, up] = [half * (0.7 + 0.8 * speck(k, seed)), high * (0.3 + 0.7 * speck(seed, k))];
    return [x + way * half * (0.5 + 0.3 * speck(k, 7)), y, x + way * (half * 0.5 + out * 0.45), y - up * 0.75, x + way * (half * 0.5 + out * 0.8), y - up, x + way * (half * 0.5 + out * 1.1), y - up * (0.8 - 0.3 * speck(k, 5))];
  });
  ink(ctx, ...foam(pal, near), () => { for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.1 * high, { taper: 0.6 }); });
  ink(ctx, pal.ink, 0.7 * near, () => {
    for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.5 * eye.pen, { taper: 0.9 });
    for (let k = 0; k < 30; k++) {
      const [a, b] = [x + (speck(k, seed + 3) - 0.5) * 4.4 * half, y - (0.1 + 0.95 * speck(seed + 3, k)) * high];
      lash(ctx, a, b, a + 0.01 * half, b + 0.06 * high, 0.016 * high);
    }
  });
}

// Of one that goes down one sees the tail last.
function dive(ctx, x, y, s, seed, turn, pal, eye) {
  const near = eye.see(2 * s, 14, 30);
  if (!near) return;
  const lean = 0.34 * (speck(seed, 4) - 0.5);
  const half = [0.17, 0.05, 0.11, -0.28, 0.085, -0.56, 0.22, -0.73, 0.52, -0.86, 0.86, -0.87, 1.12, -0.74, 1.14, -0.79, 0.94, -0.98, 0.6, -1.07, 0.26, -1.03, 0.07, -0.95, 0, -0.87];
  const other = [];
  for (let i = half.length - 4; i >= 0; i -= 2) other.push(-0.86 * half[i], half[i + 1] * (i > 6 ? 1.04 : 1));
  // Its foot stays in the water when it leans.
  const draw = (list) => soft(eye, list.map((v, i) => (i % 2 ? v : v - lean * list[i + 1] * 1.4)), x, y, s, turn);
  const shape = draw([...half, ...other]);
  solid(ctx, pal.sheet, shape, near);
  solid(ctx, pal.shade, draw([0.03, 0.05, 0.02, -0.5, 0.1, -0.72, 0.5, -0.9, 0.94, -0.92, 1.13, -0.77, 0.86, -0.87, 0.52, -0.86, 0.22, -0.73, 0.085, -0.56, 0.11, -0.28, 0.17, 0.05]), near);
  ink(ctx, pal.ink, 0.85 * near, () => {
    contour(ctx, [...shape, shape[0], shape[1]], 0.95 * eye.pen);
    swell(ctx, draw([0, -0.87, -0.01, -0.74, 0.01, -0.5, 0.02, -0.2, 0.03, 0.03]), 0.6 * eye.pen, { taper: 0.9 });
    // Long lines from the root of the tail to its edge.
    const many = Math.round(5 + 7 * eye.see(0.4 * s, 12, 36));
    for (const side of [1, -0.86]) for (let k = 0; k < many; k++) {
      const t = (k + 0.5) / many;
      const from = 0.16 + 0.5 * speck(seed + k, side + 2);
      const [a, b] = [mix(0.16, 1.02, t), mix(-0.98, -0.8, t ** 1.6) - 0.06 * Math.sin(Math.PI * t)];
      if (side < 0 && k % 2) continue;
      swell(ctx, draw(along(5, (q) => { const u = mix(from, 1, q); return [side * mix(0.05, a, u), mix(-0.66, b, u) - 0.2 * t * Math.sin(Math.PI * u)]; })), 0.55 * eye.px, { taper: 0.9 });
    }
    const gap = eye.gap(3.2) / (0.6 * s);
    for (let v = gap; v < 0.94; v += gap) swell(ctx, draw([0.02, -0.56 * v, 0.07, -0.56 * v + 0.012, mix(0.15, 0.09, v), -0.56 * v]), 0.55 * eye.px, { taper: 0.8, from: 0.8 });
  });
  // Water runs off it.
  ink(ctx, pal.ink, 0.7 * near, () => {
    for (let k = 0; k < 24; k++) {
      const t = speck(seed, k + 9);
      const side = k % 2 ? 1 : -0.86;
      const fall = speck(k, seed) ** 2.4;
      const [a, b] = draw([side * mix(0.2, 1.1, t), mix(-0.7, -0.76, t) - 0.12 * Math.sin(Math.PI * t) + 0.04 + 0.62 * fall]);
      lash(ctx, a, b, a, b + s * mix(0.1, 0.025, fall) * (0.6 + 0.8 * speck(k, 4)), Math.max(0.5 * eye.px, 0.007 * s));
    }
  });
  collar(ctx, x, y, 0.34 * s, seed, pal, eye, { deep: 0.24, rings: 5 });
}

// Small whales with a tooth as long as a lance. Two of them `cross` theirs, or three swim
// one behind the other.
function narwhals(ctx, x, y, seed, turn, cross, pal, eye) {
  const near = eye.see(6, 12, 26);
  if (!near) return;
  const tooth = (from, to, s) => {
    ink(ctx, pal.ink, 0.9 * near, () => flick(ctx, ...from, ...to, 0.055 * s + 1.5 * eye.px));
    ink(ctx, pal.card, near, () => flick(ctx, ...from, ...to, 0.055 * s));
    const fine = eye.see(0.05 * s, 1.6, 3.4);
    ink(ctx, pal.ink, 0.8 * near * fine, () => {
      // It is wound like a rope.
      const many = Math.round((Math.hypot(to[0] - from[0], to[1] - from[1]) * eye.k) / 5);
      for (let i = 1; i < many; i++) {
        const t = i / many;
        const [a, b, w] = [mix(from[0], to[0], t), mix(from[1], to[1], t), 0.024 * s * (1 - 0.8 * t)];
        lash(ctx, a - w, b + w, a + w, b - w * 0.2, 0.5 * eye.px);
      }
    });
  };
  const skin = (shape, spots) => {
    solid(ctx, pal.sheet, shape, near);
    ink(ctx, pal.ink, 0.85 * near, () => {
      for (const [a, b, w] of spots) {
        ctx.moveTo(a + w, b);
        ctx.ellipse(a, b, w, w * 0.6, 0, 0, TAU);
      }
    });
  };
  if (cross) {
    for (const side of [-1, 1]) {
      // The one on the right looks to the left.
      const s = 3.9 + 0.6 * speck(seed, side + 2);
      const [a, b] = [x + side * 2.2, y + 0.25 * side];
      const at = (u, v) => [a - side * u * s, b + v * s];
      const draw = (list) => soft(eye, list, a, b, s, -side);
      tooth(at(0.17, -0.55), at(0.98, -1.14 - 0.12 * speck(seed, side + 9)), s);
      const shape = draw([-0.7, 0.08, -0.55, -0.15, -0.36, -0.36, -0.15, -0.54, 0.03, -0.63, 0.15, -0.63, 0.205, -0.56, 0.175, -0.485, 0.195, -0.45, 0.12, -0.38, -0.01, -0.25, -0.11, -0.09, -0.15, 0.08]);
      skin(shape, Array.from({ length: 46 }, (_, k) => {
        const [t, v] = [speck(k, seed), 0.03 + 0.2 * speck(seed, k) ** 1.4];
        return [...at(mix(-0.58, 0.02, t) + v * 0.7, mix(-0.06, -0.58, t) + v * 0.72), s * (0.005 + 0.011 * speck(k, 5))];
      }));
      ink(ctx, pal.ink, 0.85 * near, () => {
        contour(ctx, side > 0 ? back(shape) : shape, 0.85 * eye.pen);
        const fine = eye.see(0.2 * s, 6, 12);
        lash(ctx, ...at(0.07, -0.47), ...at(0.105, -0.495), 0.022 * s * fine, 0.3);
        swell(ctx, draw([0.18, -0.475, 0.13, -0.455, 0.1, -0.425]), 0.5 * eye.pen * fine, { taper: 0.8 });
        for (let k = 0; k < 7; k++) swell(ctx, draw([mix(-0.18, 0.06, k / 6), mix(0, -0.33, k / 6), mix(-0.22, 0.02, k / 6), mix(-0.02, -0.34, k / 6) - 0.03, mix(-0.28, -0.03, k / 6), mix(-0.07, -0.37, k / 6) - 0.05]), 0.55 * eye.px, { taper: 0.9 });
      });
      const fin = draw([-0.14, -0.2, 0, -0.17, 0.1, -0.06, 0.12, 0.02, 0.02, -0.02, -0.12, -0.1, -0.14, -0.2]);
      solid(ctx, pal.sheet, fin, near);
      ink(ctx, pal.ink, 0.85 * near, () => contour(ctx, fin, 0.7 * eye.pen));
      collar(ctx, a + side * 0.42 * s, b, 0.34 * s, seed + side, pal, eye, { deep: 0.2 });
    }
    return;
  }
  for (let i = 0; i < 3; i++) {
    const s = 2.5 + 0.7 * speck(seed, i + 6);
    const [a, b] = [x + turn * ((i - 1) * 4.4 + speck(seed, i + 20)), y + (i % 2 ? 1.5 : -0.5) * (speck(seed, 8) < 0.5 ? 1 : -1)];
    const at = (u, v) => [a + turn * u * s, b + v * s];
    tooth(at(0.64, -0.16), at(1.55, -0.36 - 0.16 * speck(seed, i + 30)), s);
    const shape = soft(eye, [-0.98, 0.07, -0.72, -0.08, -0.36, -0.21, 0, -0.27, 0.34, -0.27, 0.56, -0.25, 0.68, -0.16, 0.66, -0.05, 0.69, 0, 0.62, 0.07], a, b, s, turn);
    skin(shape, Array.from({ length: 34 }, (_, k) => { const u = mix(-0.7, 0.44, speck(k, seed + i)); return [...at(u, -0.03 - 0.19 * speck(seed + i, k) * Math.cos(u * 1.2)), s * (0.006 + 0.012 * speck(k, 5))]; }));
    ink(ctx, pal.ink, 0.85 * near, () => {
      contour(ctx, turn < 0 ? back(shape) : shape, 0.85 * eye.pen);
      const fine = eye.see(0.2 * s, 6, 12);
      lash(ctx, ...at(0.49, -0.08), ...at(0.53, -0.08), 0.022 * s * fine, 0.3);
      swell(ctx, soft(eye, [0.66, -0.04, 0.6, -0.03, 0.55, 0], a, b, s, turn), 0.5 * eye.pen * fine, { taper: 0.8 });
    });
    collar(ctx, a - turn * 0.14 * s, b, 0.68 * s, seed + i, pal, eye, { deep: 0.08 });
  }
}

// Something round and bent: what is at the left and at the right of the line down its middle,
// as far away as `wide` says from its foot to its end, and where a spot on it is.
function limb(line, wide) {
  const n = line.length / 2 - 1;
  const edge = (way) => along(n, (t) => {
    const i = Math.round(t * n);
    const [a, b] = [Math.max(0, i - 1), Math.min(n, i + 1)];
    const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
    const w = (way * wide(t, way)) / (Math.hypot(dx, dy) || 1);
    return [line[2 * i] + dy * w, line[2 * i + 1] - dx * w];
  });
  const [left, right] = [edge(-1), edge(1)];
  const spot = (t, v) => { const [[ax, ay], [bx, by]] = [down(left, t), down(right, t)]; return [mix(ax, bx, v), mix(ay, by, v)]; };
  return { left, right, all: [...left, ...back(right)], spot };
}

// Arms, and nobody knows what they belong to. They are never raised the same way.
function arms(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(9, 14, 30);
  if (!near) return;
  const all = [
    [[-3.4, 0.2, -3.7, -2.2, -2.6, -4.6, -2.9, -6.6, -4.4, -7, -4.9, -5.9, -4.2, -5.3, -3.7, -5.8], 0.85],
    [[3, 0.2, 3.7, -1.9, 2.8, -3.8, 3.6, -5.6, 5.1, -5.7, 5.3, -4.6, 4.5, -4.4], 0.75],
    [[0, 0.2, -0.5, -3.2, 0.9, -5.6, 0.4, -8.4, 1.4, -9.8, 2.6, -9.2, 2.3, -8.2, 1.7, -8.6], 1.05],
    [[5.8, 0.2, 6.2, -1.1, 7.2, -1.7, 7.8, -1, 7.3, -0.5], 0.45],
  ];
  for (const [i, [list, thick]] of all.entries()) {
    const [tall, sway] = [0.68 + 0.36 * speck(seed, i + 1), 0.5 * (speck(i + 1, seed) - 0.5)];
    const line = soft(eye, list.map((v, j) => (j % 2 ? v * tall : v + sway * Math.min(0, list[j + 1]))), x, y, 1, turn);
    const { left, right, all: shape, spot } = limb(line, (t) => thick * (1 - 0.97 * t ** 0.9));
    solid(ctx, pal.sheet, shape, near);
    ink(ctx, pal.ink, 0.85 * near, () => {
      contour(ctx, left, 0.8 * eye.pen);
      contour(ctx, back(right), 0.8 * eye.pen);
      const long = 1.15 * thick * 11;
      const gap = eye.gap(3.4) / long;
      for (let t = gap; t < 0.93; t += gap) swell(ctx, along(4, (q) => spot(t + 0.01 * Math.sin(Math.PI * q), mix(0.98, 0.5 + 0.25 * speck(t * 64, seed), q))), 0.55 * eye.px, { taper: 0.8, from: 0.4 });
      const cups = eye.see(0.5 * thick, 5, 10);
      for (let k = 0; k < 16 && cups; k++) {
        const t = 0.12 + (0.8 * k) / 16;
        const [a, b] = spot(t, 0.2 + 0.06 * (k % 2));
        const w = 0.2 * thick * (1 - 0.8 * t) * cups;
        for (const o of [1, 0.45]) swell(ctx, along(9, (q) => [a + Math.cos(q * TAU) * w * o, b + Math.sin(q * TAU) * w * o]), 0.6 * eye.px, { taper: 0 });
      }
    });
    collar(ctx, x + turn * list[0], y, thick * 1.1, seed + thick, pal, eye);
  }
}

// A fishing boat with a patched sail and a net over its side.
function smack(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(5, 12, 24);
  if (!near) return;
  const at = (list) => put(list, x, y, 1, turn);
  const canvas = soft(eye, [0.1, -5, 0.9, -3.6, 1.5, -2.2, 1.75, -0.9, 0.6, -0.75, -0.9, -0.95, -1.75, -1.35, -0.9, -2.9, 0.1, -5], x, y, 1, turn);
  spar(ctx, at([0.25, 0]), at([0.05, -4.6]), 0.24, 0.14, 0.8 * eye.pen, pal, eye);
  solid(ctx, pal.card, canvas, near);
  solid(ctx, pal.shade, soft(eye, [0.1, -5, 0.9, -3.6, 1.5, -2.2, 1.75, -0.9, 1, -0.8, 0.9, -2.2, 0.1, -5], x, y, 1, turn), near);
  ink(ctx, pal.ink, 0.9 * near, () => {
    contour(ctx, canvas, 0.8 * eye.pen);
    swell(ctx, at([0.4, -5.4, -2, -0.95]), 0.16, { taper: 0.4 });
    for (const t of [0.2, 0.4, 0.6, 0.8]) swell(ctx, soft(eye, [mix(0.1, -1.75, t), mix(-5, -1.35, t), mix(0.9, 0.2, t), mix(-3.4, -1.5, t), mix(1.7, 0.6, t), mix(-1.2, -0.78, t)], x, y, 1, turn), 0.5 * eye.px * eye.see(1, 5, 10), { taper: 0.4 });
  });
  sailor(ctx, x - turn * 1.45, y + 0.12, 1.1, { arm: [0.38, 0.16], turn, cap: true }, pal, eye);
  sailor(ctx, x + turn * 1.3, y + 0.12, 1.1, { arm: [0.45, 0.3], turn }, pal, eye);
  boat(ctx, x, y, 2.35, turn, near, pal, eye);
  // The net, held up by corks.
  const net = eye.see(2, 16, 30);
  if (!net) return;
  ink(ctx, pal.ink, 0.7 * net, () => {
    for (let k = 0; k < 5; k++) lash(ctx, ...at([1.6 + 0.12 * k, -0.45]), ...at([2.1 + 0.5 * k, 0.5]), 0.45 * eye.px, 0.12);
    for (let k = 1; k < 5; k++) swell(ctx, soft(eye, [1.62 + 0.08 * k, -0.45 + 0.18 * k, 2 + 0.16 * k, -0.4 + 0.2 * k, 2.3 + 0.36 * k, -0.2 + 0.18 * k], x, y, 1, turn), 0.4 * eye.px);
    for (let k = 0; k < 9; k++) {
      const [a, b] = at([2 + 0.42 * k, 0.55 + 0.35 * Math.sin(k * 0.5)]);
      ctx.moveTo(a + 0.11, b);
      ctx.ellipse(a, b, 0.11, 0.08, 0, 0, TAU);
    }
  });
}

const turned = (list, a) => list.map((v, i) => (i % 2 ? list[i - 1] * Math.sin(a) + v * Math.cos(a) : v * Math.cos(a) - list[i + 1] * Math.sin(a)));

// Three of them in a row: one comes up, one flies, one goes down.
function dolphins(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(2.5, 9, 18);
  if (!near) return;
  const outline = [
    0.52, 0.1, 0.45, 0.02, 0.36, -0.075, 0.2, -0.17, 0.06, -0.21, -0.03, -0.28, -0.1, -0.33, -0.085, -0.2, -0.25, -0.14, -0.41, 0,
    -0.58, -0.02, -0.5, 0.07, -0.51, 0.2, -0.4, 0.075, -0.2, -0.02, 0, -0.055, 0.09, -0.045, 0.05, 0.09, 0.17, -0.03, 0.3, 0.02,
    0.42, 0.09, 0.52, 0.1,
  ];
  for (let i = 0; i < 3; i++) {
    const s = 2.3 + 0.5 * speck(seed, i);
    const [a, b, lean] = [x + turn * (i - 1) * 2.5, y + (i - 1) * 0.7 - 0.9, [-0.55, 0.05, 0.6][i]];
    collar(ctx, a - turn * [0.2, 0.9, -0.8][i], b + 1.15, [0.5, 0.3, 0.42][i], seed + i, pal, eye);
    const shape = soft(eye, turned(outline, lean), a, b, s, turn);
    solid(ctx, pal.sheet, shape, near);
    ink(ctx, pal.ink, 0.9 * near, () => {
      contour(ctx, shape, Math.min(0.9 * eye.pen, 0.05 * s));
      const fine = eye.see(0.2 * s, 6, 12);
      if (!fine) return;
      for (let k = 0; k < 14; k++) {
        const t = k / 13;
        lash(ctx, ...put(turned([mix(0.34, -0.36, t), -0.02 - 0.09 * Math.sin(Math.PI * (0.15 + 0.7 * t)), mix(0.28, -0.4, t), 0.02 - 0.075 * Math.sin(Math.PI * (0.15 + 0.7 * t))], lean), a, b, s, turn), 0.5 * eye.px * fine);
      }
      const [ex, ey] = put(turned([0.33, -0.015], lean), a, b, s, turn);
      ctx.moveTo(ex + 0.013 * s, ey);
      ctx.arc(ex, ey, 0.013 * s, 0, TAU);
      swell(ctx, soft(eye, turned([0.52, 0.09, 0.44, 0.055, 0.37, 0.05], lean), a, b, s, turn), 0.5 * eye.px * fine);
    });
  }
}

function flock(ctx, x, y, seed, turn, pal, eye) {
  for (let i = 0; i < 6; i++) {
    const a = x + turn * (1.5 * i - 3) + 1.4 * speck(seed, i);
    if (i % 3 === 2) afloat(ctx, a, y + 1.2 + speck(i, seed), seed + i, turn, pal, eye);
    else gull(ctx, a, y - 1 - 1.6 * Math.abs(i - 2) + 1.2 * speck(i, seed), 0.55 + 0.15 * speck(i, 7), seed + i, pal, eye);
  }
}

// A gull that rests on the water.
function afloat(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.8, 6, 11);
  if (!near) return;
  const bird = soft(eye, [0.5, -0.5, 0.36, -0.6, 0.2, -0.55, 0.17, -0.38, 0.02, -0.26, -0.3, -0.24, -0.72, -0.34, -0.5, -0.08, -0.2, 0.04, 0.2, 0.04, 0.42, -0.1, 0.4, -0.34, 0.5, -0.44, 0.5, -0.5], x, y, 0.62, turn);
  solid(ctx, white(pal), bird, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, bird, Math.min(0.8 * eye.px, 0.06));
    flick(ctx, x + turn * 0.29, y - 0.3, x + turn * 0.42, y - 0.26, 0.05);
  });
  ink(ctx, black(pal), near, () => {
    trace(ctx, soft(eye, [0.08, -0.2, -0.3, -0.2, -0.76, -0.33, -0.35, -0.07, 0.08, -0.2], x, y, 0.62, turn));
    ctx.closePath();
    ctx.rect(x + turn * 0.2, y - 0.33, 0.03, 0.03);
  });
  collar(ctx, x - turn * 0.05, y + 0.02, 0.3, seed, pal, eye);
}

function turtle(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(1.6, 9, 17);
  if (!near) return;
  const shell = soft(eye, [-0.92, 0.08, -0.72, -0.24, -0.3, -0.46, 0.16, -0.46, 0.56, -0.22, 0.7, 0.08], x, y, 1, turn);
  const skin = [[0.62, -0.02, 0.78, -0.26, 1.04, -0.34, 1.16, -0.2, 1.02, -0.06, 0.7, 0.1], [0.36, 0.02, 0.62, 0.22, 0.5, 0.42, 0.24, 0.34, 0.1, 0.08], [-0.74, 0.02, -0.98, 0.14, -0.94, 0.26, -0.66, 0.14]];
  for (const part of skin) solid(ctx, pal.card, soft(eye, part, x, y, 1, turn), near);
  ink(ctx, pal.ink, near, () => { for (const part of skin) contour(ctx, soft(eye, part, x, y, 1, turn), 0.7 * eye.pen); });
  solid(ctx, pal.sheet, shell, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shell, 0.85 * eye.pen);
    const fine = eye.see(0.4, 6, 12);
    for (const part of [[-0.8, 0.02, -0.3, -0.1, 0.2, -0.1, 0.62, 0], [-0.36, -0.44, -0.42, -0.24, -0.34, -0.1], [0.14, -0.46, 0.16, -0.26, 0.1, -0.1], [-0.42, -0.24, -0.7, -0.22], [0.16, -0.26, 0.5, -0.24], [-0.34, -0.1, -0.4, 0.06], [0.1, -0.1, 0.14, 0.06]]) swell(ctx, soft(eye, part, x, y, 1, turn), 0.55 * eye.pen * fine, { taper: 0.6 });
    if (fine) ctx.rect(x + turn * 0.98, y - 0.23, 0.045, 0.045);
  });
  collar(ctx, x - turn * 0.1, y + 0.06, 0.7, seed, pal, eye, { deep: 0.1 });
}

// Someone who will be found. Or so he hopes.
function raft(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(2.6, 11, 20);
  if (!near) return;
  const at = (list) => put(list, x, y, 1, turn);
  collar(ctx, x, y + 0.2, 1.4, seed, pal, eye, { deep: 0.12 });
  for (let k = 0; k < 5; k++) {
    const log = at([-1.3 + 0.13 * k, -0.34 + 0.12 * k, 1.12 + 0.13 * k + 0.1 * speck(k, seed), -0.36 + 0.12 * k, 1.14 + 0.13 * k, -0.22 + 0.12 * k, -1.32 + 0.13 * k, -0.2 + 0.12 * k, -1.3 + 0.13 * k, -0.34 + 0.12 * k]);
    solid(ctx, dyed(pal.card, k % 2 ? 'cut' : 'pale', warmth(eye), pal), log, near);
    ink(ctx, pal.ink, near, () => contour(ctx, log, 0.7 * eye.pen));
  }
  const shirt = soft(eye, [-0.72, -2.5, -0.3, -2.62, 0.12, -2.44, 0.42, -2.52, 0.36, -1.98, 0.02, -1.92, -0.36, -2.06, -0.72, -1.96, -0.72, -2.5], x, y, 1, turn);
  solid(ctx, pal.card, shirt, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shirt, 0.7 * eye.pen);
    swell(ctx, at([-0.72, -0.1, -0.74, -2.62]), 0.11, { taper: 0.2 });
    for (const a of [-0.9, 0.9]) swell(ctx, at([a - 0.12, -0.36, a + 0.42, 0.26]), 0.09, { taper: 0.2 });
  });
  sailor(ctx, x + turn * 0.35, y - 0.02, 1.1, { arm: [0.2, -0.42], turn }, pal, eye);
}

function fish(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.9, 8, 15);
  if (!near) return;
  const lean = mix(-0.6, 0.6, speck(seed, 3));
  const outline = [0.5, 0.02, 0.36, -0.1, 0.14, -0.17, 0.02, -0.26, -0.1, -0.15, -0.34, -0.05, -0.54, -0.18, -0.47, 0, -0.54, 0.16, -0.34, 0.05, -0.08, 0.1, 0.02, 0.18, 0.1, 0.1, 0.34, 0.08, 0.5, 0.02];
  const shape = soft(eye, turned(outline, lean), x, y - 0.65, 0.9, turn);
  solid(ctx, pal.card, shape, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shape, Math.min(0.8 * eye.pen, 0.05));
    for (const [a, b, c, d] of [[0.28, -0.1, 0.27, 0.06], [0.1, -0.1, 0.04, 0.04], [-0.05, -0.08, -0.1, 0.03], [-0.2, -0.05, -0.24, 0.02]]) lash(ctx, ...put(turned([a, b, c, d], lean), x, y - 0.65, 0.9, turn), 0.5 * eye.px, 0.2);
    const [ex, ey] = put(turned([0.37, -0.02], lean), x, y - 0.65, 0.9, turn);
    ctx.moveTo(ex + 0.025, ey);
    ctx.arc(ex, ey, 0.025, 0, TAU);
  });
  collar(ctx, x - turn * 0.5, y, 0.26, seed, pal, eye);
}

function barrel(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(1.1, 8, 15);
  if (!near) return;
  const lean = 0.35 * (speck(seed, 4) - 0.3);
  const at = (list) => soft(eye, turned(list, lean), x, y - 0.1, 1, turn);
  const body = at([-0.55, 0.12, -0.6, -0.14, -0.5, -0.4, -0.2, -0.5, 0.16, -0.5, 0.42, -0.4]).concat(at([0.42, -0.4, 0.54, -0.16, 0.44, 0.14]));
  solid(ctx, dyed(pal.card, 'pale', warmth(eye), pal), body, near);
  solid(ctx, pal.soft, body, 0.22 * near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, body, 0.85 * eye.pen);
    swell(ctx, at([0.42, -0.4, 0.32, -0.14, 0.4, 0.14]), 0.6 * eye.pen);
    for (const a of [-0.36, 0.14]) for (const o of [0, 0.1]) swell(ctx, at([a + o, -0.49 + 0.03 * o, a + o - 0.08, -0.16, a + o - 0.02, 0.14]), 0.6 * eye.pen, { taper: 0.2 });
    const fine = eye.see(0.2, 4, 8);
    for (const v of [-0.34, -0.2, -0.05]) swell(ctx, at([-0.56, v, -0.1, v - 0.03, 0.36, v]), 0.45 * eye.px * fine, { taper: 0.5 });
  });
  collar(ctx, x, y, 0.55, seed, pal, eye);
}

// With a letter in it.
function bottle(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.8, 9, 16);
  if (!near) return;
  const lean = -0.5;
  const at = (list) => soft(eye, turned(list, lean), x, y - 0.12, 0.85, turn);
  const glass = at([-0.4, 0.13, -0.42, -0.1, -0.3, -0.15, 0.02, -0.15, 0.14, -0.06, 0.4, -0.055, 0.4, 0.055, 0.14, 0.06, 0.02, 0.15, -0.3, 0.15, -0.4, 0.13]);
  solid(ctx, pal.water, glass, 0.25 * near);
  solid(ctx, pal.card, at([-0.32, -0.07, 0.02, -0.08, 0.02, 0.05, -0.32, 0.06]), near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, glass, 0.75 * eye.pen);
    trace(ctx, at([0.4, -0.05, 0.5, -0.045, 0.5, 0.045, 0.4, 0.05]));
    ctx.closePath();
    for (const v of [-0.045, 0, 0.035]) swell(ctx, at([-0.27, v, -0.04, v]), 0.4 * eye.px);
  });
  collar(ctx, x - turn * 0.08, y + 0.06, 0.34, seed, pal, eye);
}
