// The desert, where what is generated lies: dunes, no two of them alike, and whoever
// and whatever there is in the sand.

import { arc, dash, drift, grass, ink, palm, put, rungs, scallops, scratch, thorns, water } from './country.js';
import { campfire, stand } from './folk.js';
import { dice } from './noise.js';
import { TAU, mix } from './numbers.js';
import { back, black, down, hatch, lash, rough, smooth, speck, spread, swell, tinted, trace } from './pen.js';
import { found } from './standing.js';

// The form of a dune, in parts of its size. The wind has come from the left. A
// sharp ridge winds down from the top of it towards us, and beyond the ridge
// the sand falls off steeply. `west` and `east` are spots on the two sides: how
// far down from the sky, and how far along, with the ridge at 1 and at 0.
// From afar they all have one outline. As one comes `near` each gets its own: some
// are high, some are low and have several tops, and some the wind has hollowed out.
function form({ x, y, r, seed }, near) {
  const luck = (i) => speck(seed, 40 + i);
  const sort = luck(6);
  const [hollow, high, low] = [sort < 0.24, sort > 0.4 && sort < 0.58, sort > 0.74];
  const long = (high ? 0.84 : low ? 1.02 : 0.86) + 0.16 * luck(7);
  const tall = high ? 0.5 + 0.18 * luck(8) : low ? 0.17 + 0.08 * luck(8) : 0.28 + 0.15 * luck(8);
  const top = hollow ? 0.28 + 0.1 * luck(9) : 0.33 + 0.23 * luck(9);
  const sharp = 0.25 + 0.75 * luck(13);
  // Where there is a second top, and how high.
  const [also, more] = [top + (luck(10) < (low ? 0.5 : 0.2) ? -0.21 : 0.27 + 0.08 * luck(11)), low ? 0.45 + 0.4 * luck(12) : luck(12) < 0.45 ? 0.26 + 0.3 * luck(17) : 0];
  const rise = (t) => {
    const v = Math.max(0, (t - top) / (1 - top));
    const up = t < top ? (Math.sin((1.35 * t) / top) / Math.sin(1.35)) ** 1.2 : mix((1 + Math.cos(Math.PI * v ** 0.75)) / 2, (1 - v) ** (2.3 + luck(14)), sharp);
    return up + more * Math.exp(-(((t - also) / 0.075) ** 2));
  };
  const own = (t) => [mix(-long, long, t), -tall * rise(t) - (0.01 + 0.06 * luck(15)) * Math.max(0, t / 0.3 - 2.33) ** 2];
  const same = (t) => (t < 0.7 ? [arc(-1, -0.1, 0.35, t / 0.7), arc(0, -0.62, -0.12, t / 0.7)] : [arc(0.35, 0.6, 1, (t - 0.7) / 0.3), arc(-0.12, 0.1, -0.05, (t - 0.7) / 0.3)]);
  const sky = (t) => own(t).map((v, i) => mix(same(t)[i], v, near));
  const wide = mix(1, long, near);
  const deep = (0.18 + 0.07 * luck(3)) * (low ? 0.85 : high ? 1.2 : 1);
  const foot = (a) => [a, deep * Math.sqrt(Math.max(0, 1 - (a / wide) ** 2)) - 0.025 * (1 + a)];
  const crest = mix(0.3875, top, near);
  const [tx, ty] = sky(crest);
  const end = hollow ? 0.5 + 0.3 * luck(1) : high ? -0.16 + 0.36 * luck(1) : low ? -0.1 + 0.6 * luck(1) : -0.42 + 0.5 * luck(1);
  const [ex, ey] = foot(end);
  const swing = (0.1 + 0.2 * luck(2)) * (luck(16) < 0.25 ? -0.5 : 1);
  // How far the ridge is off the straight way down. It leaves the top to the right, and
  // comes back in a long bend. Around a hollow it drops, and runs out to the right.
  const off = (q) => (hollow
    ? [(ex - tx) * (q ** 2.6 - q) - 0.07 * Math.sin(Math.PI * q), (ey - ty) * (1 - (1 - q) ** 1.5 - q)]
    : [swing * Math.sin(Math.PI * q ** 0.8) * (1 - 0.5 * q) + (ex - tx) * (q * q - q) * 0.6, 0]);
  const spot = ([a, b], [c, d], q, much) => {
    const [u, v] = off(q);
    return [x + (mix(a, c, q) + u * much) * r, y + (mix(b, d, q) + v * much) * r];
  };
  return {
    hollow, high, low,
    sky: (t) => spot(sky(t), [0, 0], 0, 0),
    ridge: (q) => spot([tx, ty], [ex, ey], q, 1),
    west: (q, t) => spot(sky(crest * t), foot(mix(-wide, end, t)), q, t * t),
    east: (q, t) => spot(sky(mix(crest, 1, t)), foot(mix(end, wide, t)), q, (1 - t) ** 2),
  };
}

// Small ones that lean on a dune, behind it and in front of it.
function leaning({ x, y, r, seed }) {
  const luck = (i) => speck(seed, 20 + i);
  const out = [];
  const add = (u, v, size) => out.push({ x: x + u * r, y: y + v * r, r: size * r, seed: seed + 101 * (out.length + 1) });
  if (luck(0) < 0.5) add((luck(1) < 0.5 ? -1 : 1) * (0.36 + 0.2 * luck(2)), -0.13 - 0.09 * luck(3), 0.46 + 0.14 * luck(4));
  if (luck(5) < 0.34) add((luck(6) < 0.6 ? 1 : -1) * (0.58 + 0.12 * luck(7)), 0.06 + 0.04 * luck(8), 0.3 + 0.13 * luck(9));
  return out;
}

// A dune.
export function dune(ctx, { x, y, w, seed, bare }, pal, eye) {
  const { pen } = eye;
  const roll = dice(seed);
  const r = Math.min(10, w * 0.8) * (0.7 + 0.6 * roll());
  const near = eye.see(r, 10, 18);
  const small = near ? leaning({ x, y, r, seed }) : [];
  for (const o of small) if (o.y < y) heap(ctx, o, near, near, pal, eye);
  const land = near && heap(ctx, { x, y, r, seed }, near, 1, pal, eye);
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.46 * pen;
  ctx.beginPath();
  if (!near) {
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.62, x + r * 0.35, y - r * 0.12);
    ctx.quadraticCurveTo(x + r * 0.6, y + r * 0.1, x + r, y - r * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = pal.soft;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [x + (roll() - 0.2) * r * 1.2, y + roll() * r * 0.5];
    ctx.fillRect(a, b, 0.6 * pen, 0.6 * pen);
  }
  if (!near) return;
  for (const o of small) if (o.y > y) heap(ctx, o, near, near, pal, eye);
  const what = found({ seed, bare });
  if (what) FINDS[what[2]](ctx, { land, x, y, r, seed, near }, pal, eye);
}

// One heap of sand. Its outline is as strong as `bold` says.
function heap(ctx, f, near, bold, pal, eye) {
  const land = form(f, near);
  const line = [];
  for (let i = 0; i <= 44; i++) line.push(...land.sky(i / 44));
  // It hides the feet of those behind it.
  ink(ctx, pal.land, near, () => {
    const all = [...line];
    for (let i = 10; i >= 0; i--) all.push(...land.east(1, i / 10));
    for (let i = 10; i >= 0; i--) all.push(...land.west(1, i / 10));
    trace(ctx, all);
  });
  ink(ctx, pal.soft, bold, () => swell(ctx, line, mix(0.46, 0.66, near) * eye.pen, { taper: 0.8 * near, from: 0.05 }));
  slopes(ctx, land, { ...f, near }, pal, eye);
  return land;
}

function slopes(ctx, land, { r, seed, near }, pal, eye) {
  const wave = (v, own) => 0.5 * Math.sin(v * 6 + seed + own) + 0.5 * Math.sin(v * 15 + seed * 1.7 + own * 2);
  // The side that is turned from the light, and strokes down it as the sand
  // would run.
  const run = (q, t, far) => {
    for (let i = 0; i <= 6; i++) {
      const go = (far * i) / 6;
      ctx[i ? 'lineTo' : 'moveTo'](...land.east(Math.min(1, q + go * (1 - q) * 1.1), t + go * (0.62 + 0.25 * q)));
    }
  };
  ink(ctx, pal.shade, near * 0.9, () => {
    const line = [];
    for (let i = 0; i <= 14; i++) line.push(...land.ridge(i / 14));
    const far = (q) => 0.5 - 0.3 * q + 0.07 * wave(q, 0);
    for (let i = 14; i >= 0; i--) line.push(...land.east(i / 14, far(i / 14)));
    for (let i = 14; i > 0; i--) line.push(...land.east(0, (far(0) * i) / 14));
    trace(ctx, line);
  });
  scratch(ctx, pal.soft, near, eye, () => {
    rungs(r * 0.62, 2.6, eye, (q, much) => run(q, 0.004, (0.5 + 0.22 * wave(q * 1.4, 1) + 0.3 * speck(seed, q)) * (1 - 0.3 * q) * much));
    rungs(r * 0.75, 2.6, eye, (t, much, v) => run(0.01, t * 0.62, (0.32 + 0.12 * wave(t, 4) + 0.2 * speck(v, seed + 1)) * (1 - 0.8 * t) * much));
  });
  // The ridge itself, and grains on the bright side: many by the ridge, and few
  // further off.
  const line = [];
  for (let i = 0; i <= 18; i++) line.push(...land.ridge(i / 18));
  ink(ctx, pal.soft, near, () => {
    swell(ctx, line, 0.5 * eye.pen, { taper: 0.95, from: 0.42 });
    const many = Math.min(800, (r * r * eye.k * eye.k) / 22);
    for (let i = 0; i < many; i++) {
      const [q, k] = [spread(i), speck(seed, i)];
      const t = 1 - k * k * k * 0.8 - 0.012;
      if (speck(i, seed) > 1 - 0.75 * k + 0.2 * wave(q, 2)) continue;
      const [a, b] = land.west(q, t);
      ctx.rect(a, b, eye.px * 0.7, eye.px * 0.6);
    }
  });
  if (land.high) arm(ctx, land, { r, seed, near }, pal, eye);
  if (r > 3.6 && speck(seed, 44) < 0.4) {
    // The wind blows sand off the top.
    const [a, b] = line;
    ink(ctx, pal.soft, 0.9 * near, () => {
      const grains = Math.min(170, (r * r * eye.k * eye.k) / 50);
      for (let i = 0; i < grains; i++) {
        const [t, k] = [speck(seed + 7, i) ** 1.5, speck(i, seed + 7) - 0.5];
        ctx.rect(a + r * (0.75 * t - 0.03), b - r * (0.03 + 0.1 * t - 0.12 * t * t) + r * 0.17 * t * k, eye.px * 0.7, eye.px * 0.6);
      }
    });
  }
  // Ripples on the bright side: on some they run all over it, and others are smooth but
  // for a few.
  const combed = speck(seed, 45);
  scratch(ctx, pal.soft, 0.7 * near, eye, () => {
    rungs(r * 0.5, mix(5.5, 3.4, combed), eye, (q, much) => {
      if (q > 0.97) return;
      const n = 10;
      for (let i = 1; i < n; i++) {
        if (wave(q * 2.3 + (i / n) * 1.2, 3) + 0.5 * speck(seed + i, q) < mix(0.28, -0.35, combed)) continue;
        const from = (i + 0.5 * speck(q, i)) / n;
        const long = (0.6 + 0.5 * speck(i, q)) / n;
        for (let j = 0; j <= 4; j++) {
          const t = Math.min(1, from + (long * j * much) / 4);
          const [a, b] = land.west(q, t);
          ctx[j ? 'lineTo' : 'moveTo'](a, b + 0.05 * Math.sin(t * r * 5 + q * 9));
        }
      }
    });
  });
}

// A high dune has a second ridge, on the side from which the wind has come.
function arm(ctx, land, { r, seed, near }, pal, eye) {
  const low = 0.3 + 0.3 * speck(seed, 46);
  const at = (q) => land.west(q, mix(1, low, Math.min(1, q * 1.15) ** 0.7));
  const line = [];
  for (let i = 0; i <= 16; i++) line.push(...at((0.96 * i) / 16));
  ink(ctx, pal.soft, near, () => swell(ctx, line, 0.42 * eye.pen, { taper: 0.95, from: 0.45 }));
  scratch(ctx, pal.soft, 0.9 * near, eye, () => rungs(r * 0.6, 3, eye, (q, much, v) => {
    if (q < 0.06 || q > 0.94) return;
    const [a, b] = at(q);
    const long = r * (0.05 + 0.14 * q) * (0.6 + 0.8 * speck(v, seed)) * much;
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo(a + long * 0.4, b + long * 0.1, a + long, b + long * 0.42);
  }));
}

// Palms at a hole with water in it, on either side of it.
function oasis(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(64) < 0.5 ? 1 : -1;
  const [wide, high] = [2.6 + 2 * luck(65), 0.8 + 0.5 * luck(66)];
  const [a, b] = [x + r * (0.3 + 0.2 * luck(61)), y + r * 0.16 + 0.5];
  const at = (u, v) => [a + turn * u * wide, b + v];
  const many = 1 + Math.floor(3.4 * luck(63));
  const trees = Array.from({ length: many }, (_, i) => [0.42 + 0.17 * i + 0.14 * luck(70 + i), -0.45 + 0.34 * i + 0.3 * luck(75 + i), (4.4 + luck(62)) * (1 - 0.17 * i - 0.14 * luck(80 + i))]);
  for (const [i, [u, v, tall]] of trees.entries()) if (v < 0) palm(ctx, ...at(-u, v), tall, seed + 9 * i, pal, eye);
  water(ctx, a, b, wide, high, seed, near, pal, eye);
  if (luck(67) < 0.3) put(ctx, 'camel', ...at(0.72, 0.1), pal, eye, { size: 1.15, turn: -turn });
  for (const [i, [u, v, tall]] of trees.entries()) if (v >= 0) palm(ctx, ...at(-u, v), tall, seed + 9 * i, pal, eye);
  for (const [i, [u, v, h]] of [[-0.55, 0.12, 0.8], [-0.36, 0.62, 0.6], [0.42, -0.25, 0.8], [0.52, 0.1, 0.6]].entries()) grass(ctx, ...at(u + 0.16 * (luck(85 + i) - 0.5), v), h, seed + i, pal, eye);
}

// What is left of some beast of burden. The sand has taken more or less of it.
function skeleton(ctx, { x, y, r, seed }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const s = (seed % 2 ? 1 : -1) * (0.72 + 0.4 * luck(64));
  const big = Math.abs(s);
  const sunk = 0.3 * luck(65);
  const [a, b] = [x + r * (luck(61) - 0.4), y + r * 0.14 + 0.7];
  const seen = eye.see(2.6 * big, 14, 26);
  if (!seen || !eye.near(a, b, 4)) return;
  const at = (u, v) => [a + s * u, b - big * (v - sunk)];
  const bone = (line, wide) => {
    ink(ctx, pal.ink, seen, () => swell(ctx, line, wide * big + eye.px * 1.3, { taper: 0.35 }));
    ink(ctx, pal.card, seen, () => swell(ctx, line, wide * big, { taper: 0.35 }));
  };
  scratch(ctx, pal.soft, 0.8 * seen, eye, () => rungs(0.5, 2.6, eye, (t, much, v) => dash(ctx, a - 1.3 * big + t, b + v - 0.1, a + (0.9 + 1.2 * speck(v, seed)) * big * much, b + v - 0.1)));
  // The ribs of the far side, the spine, the ribs of the near side. Some are broken.
  const ribs = 5 + Math.floor(3 * luck(66));
  const rib = (i, back) => {
    const k = (i * 6) / ribs;
    const [u, tall] = [-0.95 + 0.36 * k, (0.72 + 0.36 * Math.sin(0.5 + k * 0.52)) * (back ? 0.85 : 1)];
    const whole = luck(90 + i + (back ? 10 : 0)) < 0.2 ? 0.55 : 1;
    const line = [];
    for (let n = 0; n <= 6; n++) line.push(...at(u + 0.34 * Math.sin((n / 6) * whole * 2.6) * (back ? -0.7 : 1), tall * Math.cos((n / 6) * whole * 1.57)));
    bone(line, 0.055);
  };
  for (let i = 0; i < ribs; i++) rib(i, true);
  const spine = [];
  for (let n = 0; n <= 12; n++) spine.push(...at(-1.7 + 0.26 * n, 0.12 + 1.02 * Math.sin(0.35 + n * 0.2) - 0.02 * n));
  bone(spine, 0.12);
  scratch(ctx, pal.ink, seen, eye, () => {
    for (let n = 1; n < 24; n++) {
      const [p, q] = down(spine, n / 24);
      dash(ctx, p, q - 0.05, p + 0.02, q + 0.05);
    }
  });
  for (let i = 0; i < ribs; i++) rib(i, false);
  drift(ctx, a - 1.9 * big, b + 0.16, a + 1.6 * big, b + 0.2, 0.3 + 0.2 * luck(67), seed + 3, pal, eye, { peak: 0.25 + 0.5 * luck(68), low: 0.3, near: seen });
  put(ctx, 'skull', ...at(1.75 + 0.3 * luck(69), sunk - 0.12), pal, eye, { size: 0.95 * big, turn: Math.sign(s), lean: 0.5 * (luck(70) - 0.3), shadow: false });
  if (luck(71) < 0.5) put(ctx, 'crow', ...at(0.2, 1.08), pal, eye, { size: 0.5, turn: -Math.sign(s), shadow: false });
}

function bushes(ctx, { land, r, seed }, pal, eye) {
  const [a, b] = land.west(0.98, 0.3 + 0.4 * speck(seed, 61));
  thorns(ctx, a, b + 0.3, 1.2 + 0.5 * speck(seed, 62), seed, pal, eye);
  const [c, d] = land.east(0.9, 0.5 + 0.3 * speck(seed, 63));
  if (r > 4.5) thorns(ctx, c, d + 0.4, 0.8, seed + 3, pal, eye);
}

// A snake, and the track it has left in the sand.
function slither(ctx, { land, r, seed }, pal, eye) {
  const seen = eye.see(1.3, 8, 14);
  if (!seen) return;
  const at = (t) => {
    const go = 0.06 + 0.86 * t;
    return land.west(0.82 - 0.5 * go + (0.5 / r) * 0.5 * Math.sin(t * r * 2.1 + seed), go);
  };
  const n = Math.round(r * 9);
  // It is a little longer than a man.
  const tail = 1 - 1.9 / r;
  scratch(ctx, pal.soft, 0.9 * seen, eye, () => {
    for (let i = 0; i < n * tail; i++) {
      const [[a, b], [c, d]] = [at(i / n), at((i + 0.72) / n)];
      ctx.moveTo(a - 0.05, b + 0.09);
      ctx.quadraticCurveTo((a + c) / 2, (b + d) / 2 + 0.02, c + 0.05, d - 0.07);
    }
  });
  const body = [];
  for (let i = 0; i <= 30; i++) {
    const [a, b] = at(mix(tail, 1, i / 30));
    body.push(a, b + 0.12 * Math.sin(i * 0.52 + seed) * Math.min(1, i / 5, (30 - i) / 6));
  }
  ink(ctx, pal.ink, seen, () => swell(ctx, body, 0.11 + eye.px, { taper: 0.92, from: 0.04 }));
  const [a, b] = body.slice(-2);
  const face = (k) => {
    ctx.moveTo(a + 0.11 + k, b);
    ctx.ellipse(a, b, 0.11 + k, 0.06 + k, 0, 0, TAU);
  };
  ink(ctx, pal.ink, seen, () => face(eye.px / 2));
  const skin = seen * eye.see(0.11, 1.4, 2.6);
  ink(ctx, pal.card, skin, () => swell(ctx, body, 0.11, { taper: 0.92, from: 0.04 }));
  ink(ctx, pal.card, skin, () => face(0));
  scratch(ctx, pal.ink, skin, eye, () => {
    for (let i = 4; i < 27; i++) {
      // Rings, across the way it lies.
      const [p, q] = [body[2 * i], body[2 * i + 1]];
      const [dx, dy] = [body[2 * i + 2] - body[2 * i - 2], body[2 * i + 3] - body[2 * i - 1]];
      const half = (0.05 * Math.sin((Math.PI * i) / 30)) / Math.hypot(dx, dy);
      dash(ctx, p - dy * half, q + dx * half, p + dy * half, q - dx * half);
    }
    dash(ctx, a + 0.03, b - 0.02, a + 0.06, b - 0.02);
    dash(ctx, a + 0.11, b, a + 0.22, b - 0.03);
  });
}

// Somebody on the ridge, and the way that led there.
function wanderer(ctx, { land, r, seed }, pal, eye) {
  const seen = eye.see(1.1, 6, 11);
  if (!seen) return;
  const n = Math.round(r * 7);
  const at = (t) => (t < 0.55 ? land.west(1 - 0.72 * (t / 0.55) ** 1.2, mix(0.34, 1, (t / 0.55) ** 0.8)) : land.ridge(mix(0.28, 0.02, (t - 0.55) / 0.45)));
  ink(ctx, pal.soft, seen, () => {
    for (let i = 0; i < n; i++) {
      const [[a, b], [c, d]] = [at(i / n), at((i + 0.5) / n)];
      const long = Math.hypot(c - a, d - b) || 1;
      const off = (i % 2 ? 0.05 : -0.05) / long;
      const [p, q] = [a - (d - b) * off, b + (c - a) * off];
      lash(ctx, p - 0.04, q + 0.02, p + 0.06, q - 0.02, 0.05);
    }
  });
  if (r > 6 && speck(seed, 61) < 0.6) put(ctx, 'camel', ...land.sky(0.27), pal, eye, { size: 1.15, shadow: false });
  put(ctx, 'nomad', ...at(1), pal, eye, { shadow: false });
}

// The head of a king whose name nobody knows.
function colossus(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(64) < 0.5 ? 1 : -1;
  const size = 2 + 0.6 * luck(65);
  const [a, b] = [x + r * 0.32, y + r * 0.2];
  put(ctx, 'head', a, b + 0.4 * luck(66), pal, eye, { size, lean: turn * (0.12 + 0.18 * luck(62)), near });
  drift(ctx, a - 1.1 * size, b + 0.35, a + 0.85 * size, b + 0.25, 0.55 + 0.45 * luck(66), seed + 5, pal, eye, { peak: 0.25 + 0.4 * luck(67), near });
  put(ctx, luck(68) < 0.5 ? 'gazer' : 'nomad', a + turn * (2 + 1.2 * luck(69)), b + 0.6, pal, eye, { turn: -turn });
}

// Somebody has lost this, or hidden it, or there was a battle here, or a sea.
function lost(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(65) < 0.5 ? 1 : -1;
  const big = 0.85 + 0.35 * luck(66);
  const [a, b] = [x + r * (luck(61) - 0.3), y + r * 0.2];
  const lay = (name, u, v, size, lean) => put(ctx, name, a + turn * u * big, b + v * big, pal, eye, { size: size * big, turn, lean: lean + 0.3 * (luck(67) - 0.5), near });
  // The thing, and how far the sand has come over it.
  const [high, wide] = [
    () => (lay('jar', 0, 0, 1.35, 0.7), [0.42, 1.1]),
    () => (lay('shards', 0, 0, 1.35, 0), [0.2, 1.3]),
    () => (lay('jar', -0.55, -0.15, 1.35, -0.15), lay('jar', 0.5, 0.1, 1.15, 1), [0.36, 1.5]),
    () => (lay('chest', 0, 0.12, 1.5, -0.16), [0.55, 1.6]),
    () => (lay('sword', -0.2, 0.05, 1.35, -0.2), lay('helmet', 0.65, 0.12, 0.95, 0.3), [0.3, 1.4]),
    () => (lay('anchor', 0, 0.25, 2.2, 0.34), [0.75, 1.7]),
  ][Math.floor(6 * luck(63))]();
  drift(ctx, a - wide * big * 1.05, b + 0.24, a + wide * big * 0.95, b + 0.22, high * big, seed + 5, pal, eye, { peak: 0.5 - 0.25 * turn, low: 0.2, near });
}

// A tree as flat as a table, in whose shade whoever comes this way sits down.
function shade(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(64) < 0.5 ? 1 : -1;
  const [a, b] = [x + turn * r * (0.3 + 0.4 * luck(61)), y + r * 0.2 + 0.5];
  const tall = 4.2 + 1.5 * luck(62);
  acacia(ctx, a, b, tall, seed, pal, eye);
  if (luck(65) < 0.3) put(ctx, 'sleeper', a + 0.5, b + 0.34, pal, eye, { near });
  else if (luck(65) < 0.5) put(ctx, 'camel', a - 1.9, b + 0.5, pal, eye, { size: 1.2, turn: -1, near });
  if (luck(66) < 0.3) acacia(ctx, a - turn * r * (0.7 + 0.3 * luck(67)), b + 0.4, tall * 0.62, seed + 5, pal, eye);
}

// Its limbs leave the trunk low down, and carry the leaves in flat heaps.
function acacia(ctx, x, y, tall, seed, pal, eye) {
  const seen = eye.see(tall, 14, 27);
  if (!seen || !eye.near(x, y - tall * 0.5, tall)) return;
  const luck = (i) => speck(seed, i);
  const turn = luck(1) < 0.5 ? 1 : -1;
  const at = (u, v) => [x + turn * u * tall, y - v * tall];
  // The heaps: where they are, half as wide and half as high.
  const heaps = [[-0.5, 0.79, 0.25, 0.055], [0.52, 0.74, 0.24, 0.05], [0.3, 0.87, 0.34, 0.07], [-0.24, 0.94, 0.36, 0.075], [0.06, 0.78, 0.2, 0.045]].map(([u, v, half, high], i) => [u + 0.1 * (luck(10 + i) - 0.5), v + 0.06 * (luck(20 + i) - 0.5), half * (0.85 + 0.3 * luck(30 + i)), high * (0.85 + 0.4 * luck(40 + i))]);
  // Its shade, with spots of light in it.
  scratch(ctx, pal.soft, 0.8 * seen, eye, () => rungs(tall * 0.24, 2.4, eye, (t, much, v) => {
    const half = tall * 0.66 * Math.sqrt(1 - (2 * t - 1) ** 2);
    for (let i = 0; i < 7; i++) {
      const [from, k] = [(i + 0.7 * speck(seed + i, v)) / 7, speck(v, seed + i)];
      if (k < 0.3) continue;
      const to = Math.min(1, from + (0.06 + 0.1 * k) * much);
      dash(ctx, x + tall * 0.1 + half * (2 * from - 1), y + v - tall * 0.08, x + tall * 0.1 + half * (2 * to - 1), y + v - tall * 0.08);
    }
  }));
  const limb = (line, wide, taper = 0.66) => {
    const all = smooth(line.flatMap(([u, v]) => at(u, v)), 2);
    ink(ctx, pal.ink, seen, () => swell(ctx, all, wide * tall + 1.1 * eye.px, { taper, from: 0.5 }));
    ink(ctx, tinted(pal.soft, pal.card, 0.62), seen * eye.see(wide * tall, 1.6, 3.4), () => swell(ctx, all, wide * tall - 0.5 * eye.px, { taper, from: 0.5 }));
  };
  const fork = [0.03, 0.27 + 0.08 * luck(2)];
  for (const [i, [u, v, , high]] of heaps.entries()) {
    const knee = [mix(fork[0], u, 0.36 + 0.2 * luck(50 + i)), mix(fork[1], v, 0.56)];
    limb([[i % 2 ? 0.02 : 0, 0.1], fork, knee, [u - 0.03, v - high * 0.4]], 0.034 - 0.003 * i);
    for (const s of [-1, 1]) limb([knee, [mix(knee[0], u, 0.5) + 0.05 * s, mix(knee[1], v, 0.5)], [u + s * heaps[i][2] * 0.55, v - high * 0.1]], 0.012, 0.95);
  }
  limb([[-0.02, -0.01], [0.03, 0.14], [fork[0], fork[1] + 0.06]], 0.07);
  scratch(ctx, pal.ink, 0.9 * seen * eye.see(0.07 * tall, 3, 6), eye, () => rungs(tall * 0.3, 2.4, eye, (t, much) => {
    const [a, b] = at(0.045 - 0.01 * t, 0.3 * t);
    dash(ctx, a, b, a - turn * 0.035 * tall * much * (0.5 + speck(seed, t)), b - 0.012 * tall);
  }));
  for (const [i, [u, v, half, high]] of heaps.entries()) crown(ctx, ...at(u, v), half * tall, high * tall, seed + 7 * i, seen, pal, eye);
}

// Leaves too small to tell one from the other, in a heap that is flat from below.
function crown(ctx, x, y, half, high, seed, near, pal, eye) {
  const n = 15;
  const rim = Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.6 * (speck(seed, i) - 0.5)) / n) * TAU - Math.PI;
    const up = Math.sin(a) < 0 ? 1.25 : 0.62;
    return [x + Math.cos(a) * half * (0.94 + 0.12 * speck(i, seed)), y + Math.sin(a) * high * up * (0.85 + 0.4 * speck(seed + 3, i))];
  });
  ink(ctx, pal.card, near, () => scallops(ctx, rim, 0.34));
  ink(ctx, pal.shade, 0.9 * near, () => {
    ctx.moveTo(x - half * 0.8, y + high * 0.1);
    ctx.quadraticCurveTo(x, y + high * 0.16, x + half * 0.95, y - high * 0.24);
    ctx.quadraticCurveTo(x + half * 0.8, y + high * 0.7, x, y + high * 0.72);
    ctx.quadraticCurveTo(x - half * 0.6, y + high * 0.66, x - half * 0.8, y + high * 0.1);
  });
  ctx.beginPath();
  scallops(ctx, rim, 0.34);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.34 * eye.pen;
  ctx.globalAlpha = near;
  ctx.stroke();
  ctx.globalAlpha = 1;
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    // Small bows for the leaves, thickest below.
    const size = Math.max(0.11, 3.4 * eye.px);
    const many = Math.min(240, (1.5 * half * high) / (size * size));
    for (let i = 0; i < many; i++) {
      const [a, far] = [i * 2.39996, Math.sqrt((i + 0.5) / many) * 0.9];
      const [p, q] = [Math.cos(a) * far, Math.sin(a) * far];
      if (speck(seed, i) > 0.46 + 0.5 * q + 0.2 * p) continue;
      const [u, v] = [x + p * half, y + q * high * (q < 0 ? 1.15 : 0.6)];
      ctx.moveTo(u - size * 0.5, v + size * 0.12);
      ctx.quadraticCurveTo(u - size * 0.1, v - size * 0.5, u + size * 0.45, v + size * 0.16);
    }
  });
}

// One camel behind the other, tied together, and somebody in front who knows the way.
function caravan(ctx, { land, x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const seen = near * eye.see(1.2, 4.5, 8);
  if (!seen || !eye.near(x, y, r * 1.6)) return;
  const turn = luck(61) < 0.5 ? 1 : -1;
  const many = Math.max(2, Math.min(5, Math.floor((1.7 * r) / 2.7)));
  const over = land.low && luck(62) < 0.6;
  // Over the top of a low one, or along its foot.
  const at = (u) => {
    if (!over) return [x + u, y + 0.3 * r + 0.55 + 0.16 * Math.sin(u * 0.8 + seed)];
    return land.sky(Math.max(0.02, Math.min(0.98, 0.45 + u / (2.1 * r))));
  };
  const spots = Array.from({ length: many + 1 }, (_, i) => at(turn * (many / 2 - i) * 2.6));
  const size = (i) => 1.1 + 0.16 * luck(70 + i);
  // The prints they have left.
  scratch(ctx, pal.soft, 0.9 * seen, eye, () => {
    for (let i = 0; i < 30; i++) {
      const [a, b] = at(turn * (-many / 2 - 0.25 * i) * 1 - turn * 1.6);
      if (Math.abs(a - x) > 1.5 * r) break;
      ctx.moveTo(a, b + (i % 2 ? 0.1 : -0.02));
      ctx.ellipse(a - 0.06, b + (i % 2 ? 0.1 : -0.02), 0.06, 0.03, 0, 0, TAU);
    }
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (let i = 1; i < spots.length; i++) {
      const [[a, b], [c, d]] = [spots[i - 1], spots[i]];
      const from = i > 1 ? [a - turn * 0.5 * size(i - 1), b - 0.9 * size(i - 1)] : [a - turn * 0.15, b - 0.55];
      const to = [c + turn * 1.02 * size(i), d - 1.14 * size(i)];
      ctx.moveTo(...from);
      ctx.quadraticCurveTo((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 0.22, ...to);
    }
  });
  put(ctx, 'nomad', ...spots[0], pal, eye, { turn, near, size: 1.05, shadow: !over });
  for (let i = 1; i < spots.length; i++) {
    const s = size(i);
    const ridden = luck(80 + i) < 0.4;
    put(ctx, ridden ? 'mount' : 'camel', ...spots[i], pal, eye, { turn, near, size: s, shadow: !over });
    if (ridden) put(ctx, 'rider', spots[i][0] + turn * 0.05 * s, spots[i][1] - 1.3 * s, pal, eye, { turn, near, size: 0.92, shadow: false });
  }
}

// Tents of black cloth, and a fire.
function nomads(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(61) < 0.5 ? 1 : -1;
  const [a, b] = [x + r * 0.3 * (luck(62) - 0.5), y + r * 0.26 + 0.9];
  tent(ctx, a - turn * 2.1, b - 0.55, 3.5 + 0.5 * luck(63), 1.5, seed, near, pal, eye);
  if (luck(64) < 0.75) tent(ctx, a + turn * 2, b - 0.1, 2.7, 1.25, seed + 1, near, pal, eye);
  const [u, v] = [a - turn * 0.1, b + 0.6];
  const seen = near * eye.see(0.6, 4, 8);
  scratch(ctx, pal.soft, 0.8 * seen, eye, () => {
    for (let i = 0; i < 2; i++) {
      ctx.moveTo(u + 0.04 * i, v - 0.5);
      ctx.bezierCurveTo(u - 0.3 + 0.1 * i, v - 1.1, u + 0.5, v - 1.5, u + 0.2 + 0.1 * i, v - 2.3 - 0.3 * i);
    }
  });
  if (!stand(ctx, campfire, u, v + 0.06, pal, eye, { seed, wide: 0 })) {
    const flame = [u - 0.17, v, u - 0.2, v - 0.18, u - 0.08, v - 0.3, u - 0.04, v - 0.52, u + 0.08, v - 0.34, u + 0.14, v - 0.4, u + 0.2, v - 0.16, u + 0.15, v];
    ink(ctx, tinted(pal.red, pal.card, 0.75), seen, () => trace(ctx, smooth(flame, 1)));
    scratch(ctx, pal.ink, seen, eye, () => {
      trace(ctx, smooth(flame, 1));
      for (const s of [-1, 1]) {
        dash(ctx, u - 0.32 * s, v + 0.08, u + 0.26 * s, v - 0.06);
        dash(ctx, u - 0.3 * s, v + 0.13, u + 0.28 * s, v - 0.01);
      }
    });
  }
  put(ctx, luck(65) < 0.5 ? 'gazer' : 'nomad', u + turn * 0.9, v + 0.08, pal, eye, { turn: -turn, near });
  if (luck(66) < 0.7) put(ctx, 'camel', a + turn * (luck(64) < 0.75 ? 4.4 : 2.4), b + 0.5, pal, eye, { size: 1.2, turn, near });
  if (luck(67) < 0.5) put(ctx, 'jar', u - turn * 0.9, v, pal, eye, { size: 0.5, near });
}

// Long and low, so that the wind goes over it. In front it is open.
function tent(ctx, x, y, wide, high, seed, near, pal, eye) {
  const seen = near * eye.see(wide, 11, 20);
  if (!seen || !eye.near(x, y, wide)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - v * high : x + v * wide));
  const sag = 0.04 * speck(seed, 3);
  const top = [-0.5, 0.42, -0.25, 1, 0, 0.84 - sag, 0.25, 0.97, 0.5, 0.4];
  const edge = [-0.5, 0.42, -0.25, 0.64, 0, 0.55 - sag, 0.25, 0.63, 0.5, 0.4];
  const line = (t) => smooth(at(top.map((v, i) => mix(edge[i], v, t))), 2);
  ink(ctx, black(pal), 0.8 * seen, () => trace(ctx, [...line(0), ...at([0.4, 0, -0.4, 0])]));
  for (const [s, k] of [[-1, 0.3], [1, 0.33]]) {
    const wall = at([s * 0.5, 0.42, s * 0.56, 0, s * k, 0, s * (k - 0.04), 0.58]);
    ink(ctx, tinted(pal.soft, pal.card, 0.42), seen, () => trace(ctx, wall));
    scratch(ctx, pal.ink, seen, eye, () => {
      trace(ctx, [...wall, wall[0], wall[1]]);
      rungs(wide * 0.2, 2.4, eye, (t, much) => dash(ctx, ...at([s * mix(k, 0.54, t), 0.02, s * mix(k - 0.02, 0.5, t), mix(0.02, 0.44, much * (0.4 + 0.6 * speck(seed, t)))])));
    });
  }
  ink(ctx, tinted(pal.soft, pal.card, 0.66), seen, () => trace(ctx, [...line(1), ...back(line(0))]));
  ink(ctx, tinted(pal.red, pal.card, 0.7), seen, () => trace(ctx, [...line(0.5), ...back(line(0.26))]));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const t of [0, 0.26, 0.5, 0.64, 1]) trace(ctx, line(t));
    const [low, mid] = [line(0.27), line(0.49)];
    const many = 4 + 20 * eye.see(wide, 40, 90);
    for (let i = 0; i < many; i++) {
      const t = (i + 0.5) / many;
      const [[a, b], [c, d]] = [down(low, t), down(mid, t + 0.02)];
      dash(ctx, a, b, c, d);
    }
    // Ropes, and the pegs that hold them.
    for (const [a, b, c, d] of [[-0.25, 0.64, -0.36, -0.22], [0.25, 0.63, 0.36, -0.2], [-0.5, 0.42, -0.74, -0.04], [0.5, 0.4, 0.74, -0.02], [0, 0.55, 0.02, -0.26]]) {
      trace(ctx, at([a, b, c, d]));
      trace(ctx, at([c - 0.012, d + 0.09, c + 0.006, d - 0.04]));
    }
    for (let i = 0; i < 5; i++) dash(ctx, ...at([-0.5 + 0.06 * i, -0.06 - 0.06 * i, 0.6 - 0.05 * i, -0.06 - 0.06 * i]));
  });
  ink(ctx, pal.ink, seen, () => {
    for (const [u, v] of [[-0.25, 1], [0.25, 0.97]]) swell(ctx, at([u - 0.012, v + 0.1, u + 0.006, v - 0.12]), 0.5 * eye.pen, { taper: 0.1 });
    swell(ctx, line(1), 0.5 * eye.pen, { taper: 0.5 });
  });
}

// The pillars of a hall that nobody remembers, and what has come down of it.
function hall(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(61) < 0.5 ? 1 : -1;
  const [a, b] = [x + r * 0.2 * (luck(62) - 0.5), y + r * 0.24 + 0.4];
  const many = 3 + Math.floor(2.4 * luck(63));
  const roof = Math.floor(luck(64) * (many - 1));
  const place = (i) => [a + turn * (i - (many - 1) / 2) * 1.75, b + 0.34 - 0.1 * i];
  const tall = (i) => (i === roof || i === roof + 1 ? 3.7 : 1.3 + 2.4 * luck(70 + i));
  for (let i = 0; i < many; i++) pillar(ctx, ...place(i), 0.62, tall(i), i === roof || i === roof + 1 || luck(80 + i) < 0.3, seed + i, near, pal, eye);
  const [[c, d], [e]] = [place(roof), place(roof + 1)];
  const [left, right] = [Math.min(c, e) - 0.52, Math.max(c, e) + 0.4 + 0.9 * luck(65)];
  const seen = near * eye.see(0.5, 3, 6);
  if (seen && eye.near(a, b - 2, 5)) {
    // The beam they still carry, broken at one end.
    const [low, high] = [d - 3.72, d - 4.3];
    const beam = [left, low, left, high, right - 0.3, high, right - 0.1, mix(high, low, 0.4), right - 0.2, mix(high, low, 0.55), right, low];
    ink(ctx, pal.card, seen, () => trace(ctx, beam));
    scratch(ctx, pal.ink, seen, eye, () => {
      trace(ctx, [...beam, beam[0], beam[1]]);
      dash(ctx, left, mix(low, high, 0.3), right - 0.14, mix(low, high, 0.3));
      const all = 4 + 9 * eye.see(0.3, 4, 8);
      for (let i = 0; i < all; i++) {
        const t = mix(left + 0.16, right - 0.5, (i + 0.5) / all);
        trace(ctx, [t - 0.07, mix(low, high, 0.42), t - 0.07, mix(low, high, 0.8), t + 0.07, mix(low, high, 0.8), t + 0.07, mix(low, high, 0.42)]);
      }
    });
    ink(ctx, pal.ink, seen, () => swell(ctx, [left, low, right, low], 0.6 * eye.pen, { taper: 0.3 }));
  }
  drift(ctx, a - many - 0.9, b + 0.42, a + many + 1, b + 0.46, 0.6 + 0.6 * luck(67), seed + 5, pal, eye, { peak: 0.3 + 0.4 * luck(68), low: 0.34, near });
  drum(ctx, a - turn * (many * 0.9 + 0.7), b + 0.8, 0.58, seed, near, pal, eye);
  if (luck(66) < 0.6) drum(ctx, a + turn * (0.4 + 0.6 * luck(69)), b + 1.35, 0.5, seed + 3, near, pal, eye);
  if (luck(69) < 0.4) put(ctx, 'gazer', a + turn * (many + 0.4), b + 0.9, pal, eye, { turn: -turn, near });
}

// A pillar of round stones, one on the other. If it is `whole` it ends in a flower.
function pillar(ctx, x, y, wide, tall, whole, seed, near, pal, eye) {
  const seen = near * eye.see(wide, 3, 6);
  if (!seen || !eye.near(x, y - tall / 2, tall)) return;
  scratch(ctx, pal.soft, 0.9 * seen, eye, () => rungs(0.5, 2.3, eye, (t, much, v) => dash(ctx, x - wide * 0.4, y + v - 0.16, x + wide * (0.8 + (1.4 - t) * speck(seed, v)) * much, y + v - 0.16)));
  const half = (v) => (wide / 2) * (1 - 0.16 * (v / 3.7));
  const head = whole ? 0.55 : 0;
  const up = tall - head;
  const [left, right] = [[], []];
  for (let i = 0; i <= 8; i++) {
    const v = (up * i) / 8;
    left.push(x - half(v) + 0.02 * (speck(seed, i) - 0.5), y - v);
    right.push(x + half(v) + 0.02 * (speck(i, seed) - 0.5), y - v);
  }
  const broken = whole ? [] : rough([x - half(up), y - up, x - 0.1 * wide, y - up - 0.3 * speck(seed, 20), x + 0.16 * wide, y - up + 0.14, x + half(up), y - up - 0.05], 3 * eye.px, 0.2);
  const shaft = [...left, ...broken, ...back(right)];
  ink(ctx, pal.card, seen, () => trace(ctx, shaft));
  ink(ctx, pal.shade, seen, () => trace(ctx, [x + 0.08 * wide, y, x + 0.06 * wide, y - up + 0.1, ...back(right)]));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [...shaft, shaft[0], shaft[1]]);
    for (let v = 0.5 + 0.3 * speck(seed, 30); v < up - 0.15; v += 0.66) {
      ctx.moveTo(x - half(v), y - v);
      ctx.quadraticCurveTo(x, y - v + 0.07, x + half(v), y - v);
    }
    // Flutes, close together where the light does not fall.
    rungs(wide, 2.3, eye, (t, much) => {
      const s = 1 - 2 * t;
      if (t > 0.62 && t < 0.9 && much < 1) return;
      const from = up * (t < 0.5 ? 0.02 : 0.1 + 0.5 * speck(seed, t));
      dash(ctx, x + half(from) * s * 0.96, y - from, x + half(up) * s * 0.94, y - mix(from, up - 0.06, much * (t < 0.5 ? 1 : 0.3 + 0.6 * speck(t, seed))));
    });
  });
  if (!whole) return;
  const at = (line) => line.map((v, i) => (i % 2 ? y - up - v * head : x + v * wide));
  const cup = smooth(at([-0.42, 0, -0.46, 0.3, -0.66, 0.66, -0.74, 0.74]), 1);
  const other = smooth(at([0.42, 0, 0.46, 0.3, 0.66, 0.66, 0.74, 0.74]), 1);
  const flower = [...cup, ...back(other)];
  const slab = at([-0.78, 0.74, -0.78, 1, 0.78, 1, 0.78, 0.74]);
  ink(ctx, pal.card, seen, () => {
    trace(ctx, flower);
    ctx.closePath();
    trace(ctx, slab);
  });
  ink(ctx, pal.shade, seen, () => trace(ctx, [...at([0.1, 0, 0.16, 0.74]), ...back(other)]));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [...flower, flower[0], flower[1]]);
    trace(ctx, [...slab, slab[0], slab[1]]);
    for (const u of [-0.3, -0.14, 0, 0.14, 0.24, 0.34]) bow2(ctx, at([u * 0.9, 0.02, u, 0.36, u * 1.6, 0.72]));
    trace(ctx, at([-0.44, 0.08, 0.44, 0.08]));
  });
}
const bow2 = (ctx, [a, b, c, d, e, f]) => {
  ctx.moveTo(a, b);
  ctx.quadraticCurveTo(c, d, e, f);
};

// One of its stones, on its side.
function drum(ctx, x, y, r, seed, near, pal, eye) {
  const seen = near * eye.see(r, 3, 6);
  if (!seen || !eye.near(x, y, 2 * r)) return;
  const long = r * (1 + 0.5 * speck(seed, 1));
  const lean = 0.25 * (speck(seed, 2) - 0.5);
  const ring = (u, much = 1) => Array.from({ length: 21 }, (_, i) => {
    const a = (i / 20) * TAU - Math.PI / 2;
    return [x + u * long + Math.cos(a) * r * 0.4 * much, y - r * 0.9 - u * long * lean + Math.sin(a) * r * 0.95 * much];
  });
  const [near1, far] = [ring(-0.5), ring(0.5)];
  ink(ctx, pal.card, seen, () => trace(ctx, [...near1[0], ...far.slice(0, 11).flat(), ...near1[10], ...near1.slice(10).flat()]));
  ink(ctx, pal.shade, seen, () => trace(ctx, [...near1[6], ...far[5], ...far.slice(5, 11).flat(), ...near1[10], ...near1.slice(6, 11).reverse().flat()]));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, near1.flat());
    trace(ctx, ring(-0.5, 0.24).flat());
    trace(ctx, [...near1[0], ...far.slice(0, 11).flat(), ...near1[10]]);
    for (let i = 1; i < 10; i++) if (i > 4 || i % 2) dash(ctx, ...near1[i], ...far[i].map((v, j) => mix(near1[i][j], v, i > 5 ? 1 : 0.5 + 0.5 * speck(seed, i))));
    for (let i = 0; i < 5; i++) dash(ctx, x - long * (0.5 - 0.06 * i), y + 0.05 + 0.07 * i, x + long * (1 + 0.3 * speck(i, seed)), y + 0.05 + 0.07 * i);
  });
}

// The wind has had a long time for this.
function arch(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(61) < 0.5 ? 1 : -1;
  const size = 0.9 + 0.4 * luck(62);
  const [a, b] = [x + r * 0.3 * (luck(63) - 0.5), y + r * 0.2 + 0.5];
  const seen = near * eye.see(4 * size, 14, 26);
  if (!seen || !eye.near(a, b - 2 * size, 4 * size)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? b - v * size : a + turn * v * size));
  const least = 4 * eye.px;
  const jot = (i) => 0.24 * (luck(70 + i) - 0.5);
  const outer = rough(at([-2.7, -0.1, -2.5 + jot(1), 0.9, -2.62, 1.7 + jot(2), -2.1 + jot(3), 2.7, -1.2, 3.5 + jot(4), 0.1, 3.8 + jot(5), 1.3 + jot(6), 3.3, 2.1, 2.5 + jot(7), 2.05 + jot(8), 1.4, 2.5, 0.6, 2.7, -0.1]), least, 0.09);
  const inner = rough(at([1.3, -0.1, 1.22 + jot(9), 0.8, 1.02, 1.7 + jot(10), 0.5, 2.36, -0.2, 2.5 + jot(11), -0.86, 2.14, -1.16 + jot(12), 1.3, -1.06, 0.6, -1.2, -0.1]), least, 0.09);
  ink(ctx, pal.land, seen, () => trace(ctx, [...outer, ...inner]));
  // The sides that are turned from the light: of each leg, and under the bow.
  const dark = turn > 0
    ? [[2.7, -0.1, 2.5, 0.6, 2.05 + jot(8), 1.4, 2.1, 2.5 + jot(7), 1.3 + jot(6), 3.3, 1.5, 2.3, 1.66, 1.3, 1.9, -0.1], [-1.2, -0.1, -1.06, 0.6, -1.16 + jot(12), 1.3, -0.86, 2.14, -1.24, 2, -1.56, 1.2, -1.6, -0.1]]
    : [[-2.7, -0.1, -2.5 + jot(1), 0.9, -2.62, 1.7 + jot(2), -2.1 + jot(3), 2.7, -1.9, 1.8, -1.9, 0.9, -1.8, -0.1], [1.3, -0.1, 1.22 + jot(9), 0.8, 1.02, 1.7 + jot(10), 0.5, 2.36, 1.1, 2.3, 1.56, 1.5, 1.7, -0.1]];
  for (const line of dark) ink(ctx, pal.shade, seen, () => trace(ctx, smooth(at(line), 1)));
  const gap = eye.gap(2.5);
  const young = Math.min(1, ((gap * eye.k) / (2.5 * eye.dim) - 1) * 1.6);
  scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    for (const line of dark) hatch(ctx, smooth(at(line), 1), 0.35, gap * (young < 0.5 ? 2 : 1), { cut: 0.5, x: a, y: b });
    // Layers of stone, each a little harder or softer than the next.
    rungs(3.7 * size, 5.5, eye, (t, much, v) => {
      const spots = cuts([...outer, ...inner], b - v);
      for (let i = 1; i < spots.length; i += 2) {
        const [from, to] = [spots[i - 1], spots[i]];
        const k = speck(seed + i, v);
        const [c, d] = [mix(from, to, 0.5 * k * k), mix(from, to, 1 - 0.5 * speck(v, seed + i) * (2 - much))];
        if (d - c < 0.15) continue;
        trace(ctx, rough([c, b - v, (c + d) / 2, b - v + 0.05 * (k - 0.5), d, b - v], least, 0.06));
      }
    });
    for (const [u, v, w, h] of [[-2, 2.1, 0.1, 0.8], [0.2, 3.5, -0.1, 0.7], [1.7, 2.7, 0.14, 0.7], [-1.9, 0.9, 0.2, 0.6]]) trace(ctx, rough(at([u + jot(20), v, u + w, v - h * 0.5, u + w * 0.3, v - h]), least, 0.16));
  });
  ink(ctx, pal.ink, seen, () => {
    swell(ctx, outer, 0.72 * eye.pen, { taper: 0.35 });
    swell(ctx, inner, 0.6 * eye.pen, { taper: 0.35 });
    // Holes that the sand has worn into it, in rows.
    const many = 90 * eye.see(size, 9, 26);
    for (let i = 0; i < many; i++) {
      const v = (0.3 + 3.2 * spread(i)) * size;
      const spots = cuts([...outer, ...inner], b - v);
      if (!spots.length) continue;
      const n = 2 * Math.floor((speck(seed, i) * spots.length) / 2);
      const c = mix(spots[n], spots[n + 1], 0.06 + 0.88 * speck(i, seed));
      if (Math.sin(v * 4 + seed) + Math.sin(c * 1.7 + seed) < -0.2) continue;
      lash(ctx, c, b - v, c + (0.05 + 0.1 * speck(i, 5)) * size, b - v + 0.02, 0.03 * size + 0.2 * eye.px, 0.2);
    }
  });
  for (const [u, v, w] of [[-3, -0.3, 0.8], [2.6, -0.45, 1], [0.1, -0.4, 0.6], [1.9, -0.6, 0.5]]) boulder(ctx, ...at([u + 2 * jot(w * 20), v]), w * size, seed + 11 * w, seen, pal, eye);
  drift(ctx, a - 3 * size, b + 0.4, a + 2.9 * size, b + 0.42, 0.5, seed + 5, pal, eye, { peak: 0.3 + 0.4 * luck(64), low: 0.4, near });
  if (luck(65) < 0.35) put(ctx, 'gazer', ...at([0.2, -0.7]), pal, eye, { turn, near });
  else if (luck(65) < 0.55) put(ctx, 'crow', ...at([0.1, 3.78 + jot(5)]), pal, eye, { size: 0.5, turn, shadow: false, near });
}

// Where a level line crosses an outline, from left to right.
function cuts(line, y) {
  const out = [];
  for (let i = 0; i < line.length; i += 2) {
    const [ax, ay, bx, by] = [line[i], line[i + 1], line[(i + 2) % line.length], line[(i + 3) % line.length]];
    if (ay > y !== by > y) out.push(ax + ((bx - ax) * (y - ay)) / (by - ay));
  }
  return out.sort((a, b) => a - b);
}

function boulder(ctx, x, y, wide, seed, near, pal, eye) {
  const seen = near * eye.see(wide, 3, 6);
  if (!seen) return;
  const k = speck(seed, 1);
  const line = rough([x - wide / 2, y, x - wide * 0.42, y - wide * (0.3 + 0.1 * k), x - wide * 0.1, y - wide * (0.5 + 0.12 * k), x + wide * 0.26, y - wide * 0.42, x + wide / 2, y - wide * 0.1, x + wide * 0.44, y], 3 * eye.px, 0.12);
  ink(ctx, pal.land, seen, () => trace(ctx, line));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, line);
    rungs(wide * 0.46, 2.4, eye, (t, much, v) => dash(ctx, x + wide * (0.44 - 0.1 * t), y - v * 0.8, x + wide * (0.44 - 0.1 * t) - wide * 0.34 * much * (0.5 + 0.5 * speck(seed, v)), y - v * 0.8 - wide * 0.08));
    for (let i = 0; i < 3; i++) dash(ctx, x - wide * 0.3, y + 0.04 + 0.06 * i, x + wide * (0.6 + 0.3 * speck(i, seed)), y + 0.04 + 0.06 * i);
  });
}

// Water, for those whose rope is long enough.
function well(ctx, { x, y, r, seed, near }, pal, eye) {
  const luck = (i) => speck(seed, i);
  const turn = luck(61) < 0.5 ? 1 : -1;
  const [a, b] = [x + r * 0.4 * (luck(62) - 0.5), y + r * 0.24 + 0.6];
  const seen = near * eye.see(1.4, 8, 15);
  if (!seen || !eye.near(a, b, 5)) return;
  const at = (line) => line.map((v, i) => (i % 2 ? b - v : a + turn * v));
  const ring = (v, much = 1) => Array.from({ length: 25 }, (_, i) => [a + Math.cos((i / 24) * TAU) * 0.86 * much, b - v - Math.sin((i / 24) * TAU) * 0.27 * much]);
  const post = (line, wide) => {
    ink(ctx, pal.ink, seen, () => swell(ctx, at(line), wide + eye.px, { taper: 0.1 }));
    ink(ctx, tinted(pal.soft, pal.card, 0.5), seen, () => swell(ctx, at(line), wide - 0.4 * eye.px, { taper: 0.1 }));
  };
  const [top, low, hole] = [ring(0.55), ring(0), ring(0.55, 0.72)];
  post([-0.92, 0, -0.84, 1.9], 0.13);
  ink(ctx, pal.card, seen, () => trace(ctx, [...top.slice(0, 13).flat(), ...low.slice(12).flat()]));
  ink(ctx, pal.card, seen, () => trace(ctx, top.flat()));
  ink(ctx, black(pal), 0.82 * seen, () => trace(ctx, hole.flat()));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const line of [top, hole, low.slice(12)]) trace(ctx, line.flat());
    for (const i of [0, 12]) dash(ctx, ...top[i], ...low[i]);
    // Two courses of stones, and the edge of each.
    for (const [v, off] of [[0.27, 0], [0, 0.5]]) {
      const line = ring(v).slice(12);
      if (v) trace(ctx, line.flat());
      for (let i = 1; i < 7; i++) {
        const p = Math.cos(Math.PI * (1 + (i - off) / 6)) * 0.86;
        const q = b - v + 0.27 * Math.sqrt(Math.max(0, 1 - (p / 0.86) ** 2));
        dash(ctx, a + p, q, a + p, q - 0.27);
      }
    }
    rungs(0.5, 2.2, eye, (t, much) => dash(ctx, a + 0.86 - 0.4 * t, b - 0.5 + 0.1 * t, a + 0.86 - 0.4 * t, b - 0.5 + 0.1 * t + 0.5 * much));
    for (let i = 0; i < 6; i++) dash(ctx, a - 0.4 + 0.1 * i, b + 0.34 + 0.06 * i, a + 1.5 - 0.1 * i, b + 0.34 + 0.06 * i);
  });
  post([0.94, -0.04, 0.86, 1.94], 0.13);
  post([-1.1, 1.82, 1.14, 1.9], 0.11);
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, at([0.1, 1.86, 0.12, 0.98]));
    for (let i = 0; i < 5; i++) trace(ctx, at([0.04 + 0.035 * i, 1.94, 0.06 + 0.035 * i, 1.78]));
  });
  const pail = at([-0.06, 1, 0.3, 1, 0.24, 0.66, 0, 0.66]);
  ink(ctx, tinted(pal.red, pal.card, 0.6), seen, () => trace(ctx, pail));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [...pail, pail[0], pail[1]]);
    trace(ctx, at([-0.03, 0.88, 0.27, 0.88]));
  });
  // A trough for the beasts.
  const trough = at([1.5, 0.34, 3, 0.3, 2.9, -0.08, 1.56, -0.06]);
  ink(ctx, pal.card, seen, () => trace(ctx, trough));
  ink(ctx, pal.river, 0.6 * seen, () => trace(ctx, at([1.56, 0.34, 2.94, 0.3, 2.84, 0.18, 1.64, 0.21])));
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [...trough, trough[0], trough[1]]);
    trace(ctx, at([1.56, 0.2, 2.94, 0.17]));
    for (let i = 0; i < 8; i++) trace(ctx, at([1.7 + 0.16 * i, 0.1 - 0.02 * i, 1.78 + 0.16 * i, 0.02]));
  });
  if (luck(63) < 0.65) put(ctx, 'camel', ...at([4.1, -0.1]), pal, eye, { size: 1.2, turn: -turn, near });
  if (luck(64) < 0.7) put(ctx, 'picker', ...at([-1.5, -0.36]), pal, eye, { turn, near });
  else put(ctx, 'jar', ...at([-1.3, -0.3]), pal, eye, { size: 0.55, near });
  for (const [i, [u, v, h]] of [[-0.7, -0.26, 0.5], [1.2, -0.2, 0.6], [3.1, -0.14, 0.5]].entries()) grass(ctx, ...at([u, v]), h, seed + i, pal, eye);
}

const FINDS = { oasis, skeleton, bushes, slither, wanderer, colossus, lost, shade, caravan, nomads, hall, arch, well };
