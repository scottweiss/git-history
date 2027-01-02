// The castle: the trunk. Five towers behind one wall, with water around it.
// A chapel and a tree look over it, and from up close there is a yard with people.

import { AFIELD, YARD } from './beasts.js';
import { SHIELD, parts } from './figures.js';
import { WITH, among, clad, dyed, stand, warmth } from './folk.js';
import { TAU, clamp, mix } from './numbers.js';
import { Eye, back, black, channels, flick, hatch, lash, rough, speck, spread, swell, trace } from './pen.js';

const QUARTER = Math.PI / 2;

// One color with some of another in it. A wash that is mixed first and painted
// once is much quicker than one that is laid over what is there.
function mixed(under, over, much) {
  const top = channels(over);
  return `#${channels(under).map((v, i) => Math.round(mix(v, top[i], clamp(much))).toString(16).padStart(2, '0')).join('')}`;
}

// Fills what `draw` puts in the path.
function ink(ctx, color, alpha, draw) {
  if (alpha < 0.02) return;
  ctx.beginPath();
  draw();
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Fills many small shapes, a few at a time, as a path with hundreds of them takes
// ten times as long.
function scatter(ctx, color, alpha, list, draw, each = 32) {
  for (let i = 0; i < list.length; i += each) ink(ctx, color, alpha, () => list.slice(i, i + each).forEach(draw));
}

// Follows it with the finest pen there is. Lines this thin are drawn ten times
// as fast as wider ones, so all texture is made of them.
function scratch(ctx, color, alpha, eye, draw) {
  if (alpha < 0.02) return;
  ctx.beginPath();
  draw();
  ctx.strokeStyle = color;
  ctx.lineWidth = eye.px * 0.49;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Fills a shape and goes around it.
function solid(ctx, color, pal, alpha, eye, draw) {
  ink(ctx, color, alpha, draw);
  scratch(ctx, pal.ink, alpha, eye, draw);
}

// Bars of wood or stone: a light line with a dark one on either side.
function bars(ctx, thick, pal, alpha, eye, draw) {
  ctx.globalAlpha = alpha;
  for (const [wide, color] of [[thick, pal.ink], [thick - 1.1 * eye.px, pal.card]]) {
    if (wide <= 0) continue;
    ctx.beginPath();
    draw();
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const close = (ctx, line) => {
  trace(ctx, line);
  ctx.closePath();
};
const go = (ctx, p) => ctx.moveTo(p[0], p[1]);
const on = (ctx, p) => ctx.lineTo(p[0], p[1]);
const bow = (ctx, by, p) => ctx.quadraticCurveTo(by[0], by[1], p[0], p[1]);
const dash = (ctx, a, b) => {
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
};
const ball = (ctx, x, y, r) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
};
const curve = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n)).flat();

// A closed shape without corners: it runs halfway between its points.
function round(ctx, line) {
  const n = line.length;
  for (let i = 0; i <= n; i += 2) {
    const [a, b, c, d] = [line[i % n], line[(i + 1) % n], line[(i + 2) % n], line[(i + 3) % n]];
    if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
    else ctx.moveTo((a + c) / 2, (b + d) / 2);
  }
  ctx.closePath();
}

// Lines side by side, at least so many pixels apart. As one comes closer new
// ones grow in between, and `draw` is told how far they have grown.
function comb(from, to, pixels, eye, draw) {
  const gap = eye.gap(pixels);
  const fresh = clamp((gap / (pixels * eye.dim * eye.px) - 1) * 1.5);
  for (let j = Math.ceil(from / gap); j * gap < to; j++) {
    const grown = j % 2 ? fresh : 1;
    if (grown > 0.05) draw(j * gap, grown);
  }
}

// Half the width of each tower, its height up to the eaves, that of its roof, and
// what flies on top. Those that stand farther back come first.
const [STAIRS, EAST, KEEP, DOVES, LAST] = [
  { x: -6, r: 2.5, h: 21, roof: 9, seed: 3, long: 3.4, slim: 1, cut: 0 },
  { x: 7, r: 2.5, h: 18, roof: 8, seed: 11, long: 1.9, cut: 0 },
  { x: 0, r: 3.5, h: 27, roof: 13, seed: 5, long: 3.4 },
  { x: -15, r: 2.5, h: 13, roof: 7, seed: 23, long: 2, vane: true },
  { x: 16, r: 2.5, h: 12, roof: 7, seed: 31, long: 2.1, slim: 0.6, cut: 0.35 },
];
// A stair of its own clings to the tower of the doves. Its roof is of wood.
const NOOK = { x: -18.3, r: 1.1, h: 9.5, roof: 3.9, seed: 17, color: 'soft' };
// The wall: half its width, and how high the gaps and the teeth on top are.
const [HALF, SILL, TOOTH] = [21, 5.4, 7.4];
const EDGE = 4.95; // the lower edge of the breastwork

// A tower is seen from a little above, so its rings hang down in the middle.
const SAG = 0.26;

// Where a spot on a round tower is on the sheet: how far around it from the
// middle, and how high up.
const skin = ({ x, r, sag }, out = 0) => (a, v) => [x + (r + out) * Math.sin(a), sag * (1 + out / r) * Math.cos(a) - v];
// The same with the way around it measured along the stone.
const flat = (t, out = 0) => (u, v) => skin(t, out)(u / t.r, v);
// A line around it from one side to the other.
const ring = (at, v, n = 16) => curve(n, (k) => at(mix(-QUARTER, QUARTER, k), v));
// A piece of its wall between two heights.
const patch = (at, a, b, low, high, n = 6) => [...curve(n, (k) => at(mix(a, b, k), high)), ...curve(n, (k) => at(mix(b, a, k), low))];

// The front of the wall. Its top is as high as our eyes, so that only the lower
// courses bend.
const HIGH = 11.45;
const foot = (u) => 6.5 - 2.5 * (u / HALF) ** 2;
const front = (u, v) => [u, mix(foot(u), -EDGE, v / HIGH)];

// Courses of stone. The sun washes most of them out: only where it is `dark`,
// and in patches elsewhere, can single stones be seen. From afar one can only
// tell every eighth course, then every fourth, and so on.
function masonry(ctx, at, { low, high, half, step = 0.46, each = 0.95, seed, dark }, pal, eye) {
  const rows = Math.max(1, Math.round((high - low) / step));
  const tall = (high - low) / rows;
  const near = eye.see(tall, 5, 11);
  const fine = eye.see(each, mix(4.4, 1.6, eye.small), mix(8, 4, eye.small));
  const gap = 0.07 * near;
  // A small wall needs more of them, or it looks empty.
  const more = 0.36 * Math.sqrt(eye.small) * eye.see(HALF * 2, 20, 90);
  const levels = [8, 4, 2, 1].map((every) => ({ every, seen: eye.see(every * tall, mix(2.6, 1.9, eye.small), mix(4.8, 3.2, eye.small)), lines: [] })).filter((l) => l.seen);
  const [sides, old, ticks, chips] = [[], [], [], []];
  for (let j = 0; j < rows; j++) {
    const level = levels.find(({ every }) => j % every === 0);
    if (!level) continue;
    const v = low + j * tall;
    for (let i = 0, u = -half - each * speck(seed, j), next; u < half; i++, u = next) {
      next = u + each * (0.7 + 0.6 * speck(j + seed, i));
      const [a, b] = [Math.max(u, -half), Math.min(next, half)];
      const m = (a + b) / 2;
      const there = at(m, v + tall / 2);
      if (!eye.near(there[0], there[1], each)) continue;
      const shade = dark(m, v);
      const wet = shade + 0.27 * Math.sin(m * 1.25 + v * 0.5 + seed) + 0.27 * Math.sin(v * 1.1 - m * 0.62 + seed * 2.3) - 0.5 + 0.09 * near + more;
      const luck = speck(i * 1.7 + seed, j);
      // Of the stones that the sun took, here and there one is left.
      if (wet < 0) {
        if (near && luck < 0.12) chips.push([...at(mix(a, b, 0.75 - 6 * luck), v), ...at(b, v), ...at(b, v + tall * (0.45 + 4 * luck))]);
        continue;
      }
      const grown = Math.min(1, wet * 9);
      const long = ((b - a) / 2 - gap) * grown;
      const off = v + (speck(seed + i, j) - 0.5) * tall * 0.14;
      level.lines.push(at(m - long, off), at(m + long, off));
      if (!fine) continue;
      if (next < half) sides.push(at(b, v + gap), at(b + (luck - 0.5) * 0.05, v + gap + (tall - 2 * gap) * grown));
      if (luck > 0.93) old.push([...at(a + gap, v), ...at(b, v), ...at(b, v + tall), ...at(a + gap, v + tall)]);
      else if (near && luck > 0.62 - 0.3 * shade) ticks.push([b, v, luck]);
    }
  }
  for (const { seen, lines } of levels) scratch(ctx, pal.ink, mix(0.8, 0.55, eye.small) * seen, eye, () => {
    for (let i = 0; i < lines.length; i += 2) dash(ctx, lines[i], lines[i + 1]);
  });
  scratch(ctx, pal.ink, 0.72 * fine, eye, () => {
    for (let i = 0; i < sides.length; i += 2) dash(ctx, sides[i], sides[i + 1]);
  });
  // A few stones are darker than the rest.
  ink(ctx, pal.shade, 0.9 * fine, () => old.forEach((l) => close(ctx, l)));
  if (!near) return;
  // A rough stone has a little shade of its own, at the corner away from the sun.
  scratch(ctx, pal.ink, 0.75 * near, eye, () => {
    for (const l of chips) trace(ctx, l);
    for (const [b, v, luck] of ticks) {
      const many = 2 + (Math.floor(luck * 47) % 4);
      for (let i = 0; i < many; i++) dash(ctx, at(b - 0.07 - i * 0.07, v + 0.03), at(b - 0.05 - i * 0.07, v + tall * (0.62 - i * 0.12)));
    }
  });
}

// The path of an opening with a pointed or a round top.
function arch(ctx, at, u, v, w, h, sharp = 0.6) {
  const low = v + h - w * (0.5 + 0.42 * sharp);
  go(ctx, at(u - w / 2, v));
  on(ctx, at(u - w / 2, low));
  bow(ctx, at(u - w * (0.5 - 0.04 * sharp), v + h - w * 0.1 * (1 - sharp)), at(u, v + h));
  bow(ctx, at(u + w * (0.5 - 0.04 * sharp), v + h - w * 0.1 * (1 - sharp)), at(u + w / 2, low));
  on(ctx, at(u + w / 2, v));
  ctx.closePath();
}

// A window in a frame of cut stone, with a sill. The wall is thick, so on the
// right one sees the side of it that the light falls on.
function light(ctx, at, u, v, wide, tall, pal, eye, { sharp = 0.6, panes = true, slant = 0 } = {}) {
  const seen = eye.see(wide, 0.3, 0.9);
  if (!seen) return;
  // From afar it is no more than a tick of the pen.
  const [w, h] = [Math.max(wide, 0.8 * eye.px), Math.max(tall, 1.7 * eye.px)];
  const lean = slant ? (p, q) => at(p, q + (p - u) * slant) : at;
  const near = eye.see(w, 5, 10);
  const edge = 0.14 + 0.08 * w;
  solid(ctx, pal.card, pal, near, eye, () => arch(ctx, lean, u, v - 0.04, w + 2 * edge, h + 1.4 * edge, sharp));
  // The blocks of the frame.
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    const n = Math.max(2, Math.round(h / 0.4));
    for (let i = 1; i < n; i++) for (const s of [-1, 1]) dash(ctx, lean(u + s * w * 0.5, v + (i * h * 0.72) / n), lean(u + s * (w * 0.5 + edge), v + (i * h * 0.72) / n));
    for (const k of [-0.3, 0.3]) dash(ctx, lean(u + k * w, v + h * 0.93), lean(u + k * (w + 2.4 * edge), v + h + edge * 0.8));
  });
  ink(ctx, black(pal), 0.88 * seen, () => arch(ctx, lean, u, v, w, h, sharp));
  if (!near) return;
  ink(ctx, pal.card, 0.8 * near, () => {
    go(ctx, lean(u + w * 0.5, v));
    on(ctx, lean(u + w * 0.34, v + 0.1));
    on(ctx, lean(u + w * 0.34, v + h - w * 0.75));
    on(ctx, lean(u + w * 0.5, v + h - w * 0.72));
    ctx.closePath();
  });
  if (panes) scratch(ctx, pal.card, 0.75 * near, eye, () => {
    dash(ctx, lean(u - w * 0.08, v), lean(u - w * 0.08, v + h * 0.96));
    for (let k = 0.24; k < 0.9; k += 0.24) dash(ctx, lean(u - w * 0.5, v + h * k), lean(u + w * 0.34, v + h * k));
  });
  scratch(ctx, pal.ink, near, eye, () => arch(ctx, lean, u, v, w, h, sharp));
  const sill = [u - w / 2 - edge * 1.3, u + w / 2 + edge * 1.3];
  solid(ctx, pal.card, pal, near, eye, () => close(ctx, [...lean(sill[0], v), ...lean(sill[1], v), ...lean(sill[1], v - 0.16), ...lean(sill[0], v - 0.16)]));
  weather(ctx, lean, sill[0], sill[1], v - 0.18, 0.7, pal, eye, near);
}

// Rain has left its marks on the wall under a ledge.
function weather(ctx, at, from, to, v, long, pal, eye, seen) {
  scratch(ctx, pal.ink, 0.55 * seen, eye, () => comb(from, to, 2.4, eye, (u, fresh) => {
    const k = speck(u, v);
    if (k > 0.3) dash(ctx, at(u, v), at(u, v - long * k * k * fresh));
  }));
}

// A slit to shoot through, with a crossbar for the crossbow.
function slit(ctx, at, u, v, h, pal, eye, cross = true) {
  const seen = eye.see(h, 0.9, 2.4);
  if (!seen) return;
  const w = Math.max(0.075, 0.3 * eye.px);
  const near = eye.see(h, 14, 24);
  solid(ctx, pal.card, pal, 0.9 * near, eye, () => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const [p, q] = [v - 0.12 + (i * (h + 0.24)) / 4, i % 2 ? 0.32 : 0.2];
      close(ctx, [...at(u, p), ...at(u + s * (w + q), p), ...at(u + s * (w + q), p + (h + 0.24) / 4), ...at(u, p + (h + 0.24) / 4)]);
    }
  });
  ink(ctx, black(pal), 0.92 * seen, () => {
    close(ctx, [...at(u - w, v), ...at(u + w, v), ...at(u + w, v + h), ...at(u - w, v + h)]);
    if (cross && eye.see(h, 4, 5)) close(ctx, [...at(u - 0.27, v + h * 0.56), ...at(u + 0.27, v + h * 0.56), ...at(u + 0.27, v + h * 0.56 + 0.13), ...at(u - 0.27, v + h * 0.56 + 0.13)]);
  });
}

// An edge that a mason made: straight, but not quite.
const straight = (line, eye) => rough(line, 36 * eye.px, 0.004);

// A shadow with a clear edge, that something throws on what is behind it.
function cast(ctx, line, pal, eye, seen) {
  ink(ctx, pal.ink, 0.13 * seen, () => close(ctx, line));
  scratch(ctx, pal.ink, 0.6 * seen, eye, () => hatch(ctx, line, 0.95, eye.gap(2.7), { cut: 0.2 }));
}

// The color of each part and the points it runs through. A person is 1.1 tall.
const LEGS = ['line', [-0.07, -0.36, -0.09, 0, -0.02, 0], [0.06, -0.36, 0.09, 0, 0.17, 0]];
const HEAD = ['card', [0.1, -0.9, 0.05, -0.8, -0.06, -0.8, -0.1, -0.9, -0.05, -0.99, 0.06, -0.99]];
const TUNIC = [-0.09, -0.8, 0.08, -0.8, 0.16, -0.64, 0.11, -0.5, 0.19, -0.26, -0.18, -0.26, -0.12, -0.5, -0.16, -0.64];
const HAT = ['soft', [-0.22, -0.9, -0.09, -0.95, -0.06, -1.1, 0.07, -1.1, 0.1, -0.95, 0.23, -0.9, 0, -0.87]];
const FIGURES = {
  guard: [
    LEGS, ['red', TUNIC], ['line', [0.27, -1.4, 0.27, 0], [0.06, -0.7, 0.18, -0.55, 0.27, -0.62]],
    ['card', [0.27, -1.66, 0.2, -1.42, 0.27, -1.34, 0.34, -1.42]],
    ['card', [-0.32, -0.64, -0.2, -0.68, -0.09, -0.62, -0.11, -0.4, -0.2, -0.26, -0.3, -0.42]], HEAD,
    ['card', [-0.13, -0.9, -0.11, -1.02, 0, -1.14, 0.11, -1.02, 0.15, -0.9, 0, -0.95]],
  ],
  carrier: [LEGS, ['soft', TUNIC], ['card', [0.02, -0.92, 0.22, -0.84, 0.28, -0.6, 0.12, -0.44, -0.1, -0.48, -0.16, -0.74]], ['line', [-0.3, -1, -0.31, 0]], HAT],
  mason: [LEGS, ['card', TUNIC], ['line', [0.06, -0.72, 0.2, -0.9, 0.2, -1.12], [-0.06, -0.72, -0.2, -0.56, -0.14, -0.44]], HEAD, HAT],
  maid: [
    ['card', [-0.07, -0.8, 0.07, -0.8, 0.14, -0.62, 0.06, -0.48, 0.18, -0.2, 0.24, 0.02, -0.24, 0.02, -0.17, -0.2, -0.08, -0.48, -0.14, -0.62]],
    ['soft', [0.12, -0.46, 0.38, -0.46, 0.33, -0.27, 0.17, -0.27]], ['line', [0.05, -0.7, 0.16, -0.56, 0.24, -0.46]], HEAD,
    ['red', [0.1, -0.96, 0, -1.05, -0.12, -0.96, -0.14, -0.8, -0.06, -0.78, -0.03, -0.92]],
  ],
  king: [
    ['red', [-0.1, -0.8, 0.1, -0.8, 0.22, -0.6, 0.24, 0, -0.24, 0, -0.22, -0.6]],
    ['card', [-0.15, -0.82, 0.15, -0.82, 0.19, -0.64, 0, -0.56, -0.19, -0.64]], HEAD,
    ['flat', [-0.11, -0.95, -0.14, -1.14, -0.06, -1.04, 0, -1.17, 0.06, -1.04, 0.14, -1.14, 0.11, -0.95]],
  ],
  dog: [
    ['line', [-0.24, -0.2, -0.26, 0], [-0.16, -0.2, -0.14, 0], [0.12, -0.2, 0.1, 0], [0.2, -0.22, 0.22, 0], [-0.26, -0.3, -0.4, -0.42]],
    ['soft', [-0.32, -0.34, 0.14, -0.34, 0.24, -0.5, 0.36, -0.48, 0.48, -0.38, 0.34, -0.32, 0.26, -0.16, -0.3, -0.16]],
  ],
  cat: [
    ['line', [-0.12, -0.03, -0.24, 0.02, -0.22, 0.26, -0.13, 0.33]],
    ['ink', [-0.17, 0.02, -0.19, -0.22, -0.06, -0.36, 0.02, -0.36, 0.15, -0.3, 0.1, -0.14, 0.16, 0.02]],
    ['ink', [0, -0.34, 0, -0.56, 0.08, -0.47, 0.16, -0.57, 0.2, -0.38, 0.1, -0.28]],
  ],
  swan: [
    ['card', [0.36, 0, 0.42, -0.2, 0.1, -0.28, -0.2, -0.3, -0.56, -0.52, -0.46, -0.12, -0.3, 0.05, 0.1, 0.07]],
    ['card', [0.24, -0.1, 0.18, -0.42, 0.28, -0.68, 0.46, -0.7, 0.54, -0.56, 0.44, -0.58, 0.32, -0.56, 0.3, -0.36, 0.4, -0.12]],
    ['red', [0.48, -0.64, 0.66, -0.52, 0.46, -0.53]],
  ],
  dove: [
    ['card', [-0.02, 0.02, 0.06, -0.14, 0.3, -0.3, 0.62, -0.32, 0.4, -0.16, 0.22, 0.04]],
    ['card', [0.34, 0.02, 0.26, -0.06, 0.1, -0.06, -0.12, 0.04, -0.36, 0.16, -0.28, 0.22, 0.06, 0.12, 0.24, 0.08]],
    ['card', [0.16, 0.02, 0.04, -0.16, -0.18, -0.34, -0.52, -0.4, -0.34, -0.2, -0.08, 0.06]],
  ],
};

FIGURES.sweeper = FIGURES.maid;

// And in full. The guards have the tree on their shields that is over the gate.
const ARMS = [
  ['madder', SHIELD.map((v, i) => 1.3 * v + (i % 2 ? -2.7 : -0.96)), [[-2.0, -3.84, -0.96, -3.98, 0.1, -3.84]]],
  ['linen', [-0.96, -3.8, -0.5, -3.7, -0.2, -3.3, -0.24, -2.9, -0.6, -2.66, -0.84, -2.56, -0.8, -2.1, -0.5, -1.72, -0.5, -1.72, -1.42, -1.72, -1.42, -1.72, -1.12, -2.1, -1.08, -2.56, -1.32, -2.66, -1.68, -2.9, -1.72, -3.3, -1.42, -3.7], [[-0.96, -3.4, -0.96, -2.4], [-0.96, -2.7, -0.6, -3.2], [-0.96, -2.8, -1.3, -3.2]]],
];
const STEP = { hip: [0.1, -2.8], tilt: 0.16, feet: [[-0.9, -0.16], [0.9, -0.5]], hands: [[1.4, -4.3], [1.9, -4.5]] };
const TREADS = among(clad({ hat: 'bare', beard: 'soft', sleeves: 'card', hose: 'card' }, 'moss', STEP), clad({ hat: 'cap', cloth: 'linen', skin: 1, sleeves: 'card' }, 'madder', STEP));
const FULL = {
  guard: clad({ hat: 'kettle', carry: (c, hand, pal, eye) => parts(c, ARMS, '', pal, eye, { size: 3, width: 0.45 }) }, 'madder', WITH.spear),
  maid: clad({ hat: 'bare', gown: true, over: 'scarf', sleeves: 'card' }, 'woad', WITH.basket),
  sweeper: clad({ hat: 'bare', gown: true, skin: 1, sleeves: 'card' }, 'weld', WITH.broom),
  carrier: clad({ hat: 'bare', over: 'straw', skin: 2, beard: 'soft', sleeves: 'card', hose: 'card' }, 'moss', WITH.sack),
  mason: clad({ hat: 'cap', cloth: 'linen', beard: 'soft', sleeves: 'card' }, 'walnut', WITH.hammer),
  king: clad({ hat: 'bare', over: 'crown', beard: 'grey', gown: 'plain', sleeves: 'linen' }, 'madder', WITH.tells),
  dog: YARD.dog, cat: YARD.cat, swan: AFIELD.swan,
};

function figure(ctx, name, x, y, pal, eye, { turn = 1, size = 1 } = {}) {
  const seen = eye.see(size, 5, 9);
  if (!seen || !eye.near(x, y - size / 2, 1.3 * size)) return;
  if (stand(ctx, FULL[name], x, y, pal, eye, { size: 1.1 * size, turn, wide: name === 'swan' || name === 'cat' ? 0 : 3 })) return;
  for (const [color, ...lines] of FIGURES[name]) {
    const placed = lines.map((l) => l.map((v, i) => (i % 2 ? y + v * size : x + v * size * turn)));
    if (color === 'line') scratch(ctx, pal.ink, seen, eye, () => placed.forEach((l) => trace(ctx, l)));
    else if (color === 'flat') solid(ctx, pal.card, pal, seen, eye, () => close(ctx, placed[0]));
    else solid(ctx, color === 'ink' ? black(pal) : pal[color], pal, seen, eye, () => round(ctx, placed[0]));
  }
}

// How much ink belongs on a round wall: none where it faces the sun, and most
// of it a little before the far edge.
const turned = (a) => clamp(0.98 - 1.02 * (0.8 * Math.cos(a) - 0.6 * Math.sin(a)));

// The wash on it gets darker the more it turns away. Every part of it reaches a
// little under the next one, or a line would be left between them.
const TURNS = [0.2, 0.38, 0.56, 0.74, 0.92, 1.1, QUARTER];
function washes(ctx, pal, eye, part) {
  for (let i = 1; i < TURNS.length; i++) ink(ctx, mixed(pal.card, pal.ink, 0.045 * i * (1 + 0.5 * eye.small)), 1, () => close(ctx, part(TURNS[i - 1], Math.min(QUARTER, TURNS[i] + 0.03))));
}

function tower(ctx, t, pal, eye) {
  const { x, r, h, seed } = t;
  if (!eye.near(x, -h / 2, h / 2 + r)) return;
  const at = skin(t);
  const low = 4.6;
  ink(ctx, pal.card, 1, () => close(ctx, patch(at, -QUARTER, QUARTER, 0, h, 12)));
  washes(ctx, pal, eye, (a, b) => patch(at, a, b, low, h, 3));
  // It is dim down in the yard, so that the wall before it stands out.
  ink(ctx, pal.ink, 0.1, () => close(ctx, patch(at, -QUARTER, QUARTER, low, 6.9, 12)));
  masonry(ctx, flat(t), { low, high: h - 0.4, half: 1.5 * r, seed, dark: (u) => 0.12 + 0.62 * turned(u / r) }, pal, eye);
  rounding(ctx, t, { low, high: h - 0.5 }, pal, eye);
  shadow(ctx, t, pal, eye);
  edges(ctx, t, { low, high: h }, pal, eye);
}

// Upright lines on the side that is turned from the light. The last of the wall
// stays open, as some light comes back from behind.
function rounding(ctx, t, { low, high }, pal, eye) {
  const { r, seed } = t;
  const at = skin(t);
  scratch(ctx, pal.ink, 0.62 + 0.3 * eye.small, eye, () => comb(0.42 * r, 1.27 * r, mix(2.4, 1.5, eye.small), eye, (u, fresh) => {
    const a = u / r;
    const dark = (a - 0.42) / 0.85;
    // Short strokes, one below the other, as the hand has to rest.
    const long = 2.2 + 1.6 * speck(u, seed);
    for (let v = high, i = 0; v > low; v -= long, i++) {
      const k = speck(u * 3.1 + i, seed);
      if (k > 0.35 + 0.75 * dark + 0.4 * eye.small) continue;
      dash(ctx, at(a, v - 0.2 * k), at(a, Math.max(low, v - long * mix(0.55 + 0.4 * k, 0.9, eye.small) * fresh)));
    }
  }));
}

// The eaves throw a shadow on the wall below them. The sun stands on the left,
// so it falls deeper on the right.
function shadow(ctx, t, pal, eye) {
  const { r, h, seed } = t;
  const at = skin(t);
  const deep = (a) => 0.5 + 0.12 * r + (0.42 + 0.1 * r) * (1 + Math.sin(a - 0.2));
  for (const k of [0.6, 1]) ink(ctx, pal.ink, 0.13, () => close(ctx, [...ring(at, h, 12), ...curve(12, (i) => at(mix(QUARTER, -QUARTER, i), h - k * deep(mix(QUARTER, -QUARTER, i))))]));
  scratch(ctx, pal.ink, 0.8, eye, () => comb(-1.45 * r, 1.5 * r, mix(1.9, 1.5, eye.small), eye, (u, fresh) => {
    const a = u / r;
    dash(ctx, at(a, h), at(a, h - deep(a) * (0.7 + 0.4 * speck(u, seed)) * fresh));
  }));
}

// The outline: thin where the light comes from, and heavy on the far side.
function edges(ctx, { x, r }, { low, high }, pal, eye) {
  ink(ctx, pal.ink, 1, () => {
    swell(ctx, straight([x - r, -high, x - r, -low], eye), 0.85 * eye.pen, { taper: 0.35 });
    swell(ctx, straight([x + r, -high, x + r, -low], eye), 1.5 * eye.pen, { taper: 0.4 });
  });
}

// A band of stone around a tower.
function string(ctx, t, v, pal, eye, { out = 0.14, high = 0.3 } = {}) {
  const seen = eye.see(high, 1, 2.4);
  if (!eye.near(t.x, -v, t.r + 1)) return;
  const at = skin(t, out);
  scratch(ctx, pal.ink, (1 - seen) * eye.see(high, 0.3, 0.8), eye, () => trace(ctx, ring(at, v)));
  if (!seen) return;
  ink(ctx, pal.shade, seen, () => close(ctx, [...ring(at, v), ...back(curve(16, (k) => at(mix(-QUARTER, QUARTER, k), v - 0.35 - 0.3 * k)))]));
  ink(ctx, pal.card, seen, () => close(ctx, patch(at, -QUARTER, QUARTER, v, v + high, 16)));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const w of [v + high, v, v - 0.05]) trace(ctx, ring(at, w));
    comb(0.3 * t.r, 1.5 * t.r, 2, eye, (u, fresh) => dash(ctx, at(u / t.r, v + high), at(u / t.r, v + high * (1 - 0.9 * fresh))));
    comb(-1.4 * t.r, 1.5 * t.r, 2.2, eye, (u, fresh) => dash(ctx, at(u / t.r, v), at(u / t.r, v - (0.22 + 0.2 * speck(u, v)) * fresh)));
  });
}

// Stones that stick out of a wall and carry what is above them, with a small arch
// from each to the next. `out` is the plane of what they carry, `inner` the wall.
function corbels(ctx, out, inner, { from, to, n, v, tall }, pal, eye) {
  const step = (to - from) / n;
  const wide = Math.abs(out(from + step, v)[0] - out(from, v)[0]);
  const seen = eye.see(Math.max(wide, tall * 0.6), 2, 4);
  if (!seen) return;
  const near = eye.see(tall, 9, 16);
  const [w, k] = [step * 0.33, step * 0.17];
  ink(ctx, black(pal), 0.62 * seen, () => {
    for (let i = 0; i < n; i++) {
      const u = from + step * (i + 0.5);
      go(ctx, out(u - w, v - tall * 0.62));
      bow(ctx, out(u - w, v - tall * 0.08), out(u, v - tall * 0.05));
      bow(ctx, out(u + w, v - tall * 0.08), out(u + w, v - tall * 0.62));
      ctx.closePath();
    }
  });
  // Each has three steps.
  solid(ctx, pal.card, pal, seen, eye, () => {
    for (let i = 0; i <= n; i++) {
      const u = from + step * i;
      go(ctx, out(u - k, v));
      on(ctx, out(u - k, v - tall * 0.36));
      bow(ctx, inner(u - k * 0.95, v - tall * 0.56), inner(u - k * 0.8, v - tall * 0.6));
      on(ctx, inner(u - k * 0.75, v - tall * 0.8));
      bow(ctx, inner(u - k * 0.6, v - tall * 0.98), inner(u, v - tall));
      bow(ctx, inner(u + k * 0.6, v - tall * 0.98), inner(u + k * 0.75, v - tall * 0.8));
      on(ctx, inner(u + k * 0.8, v - tall * 0.6));
      bow(ctx, inner(u + k * 0.95, v - tall * 0.56), out(u + k, v - tall * 0.36));
      on(ctx, out(u + k, v));
      ctx.closePath();
    }
  });
  scratch(ctx, pal.ink, 0.85 * near, eye, () => {
    for (let i = 0; i <= n; i++) {
      const u = from + step * i;
      dash(ctx, out(u - k, v - tall * 0.36), out(u + k, v - tall * 0.36));
      dash(ctx, inner(u - k * 0.8, v - tall * 0.6), inner(u + k * 0.8, v - tall * 0.6));
      for (const q of [0.35, 0.62, 0.86]) dash(ctx, out(u + k * q, v - tall * 0.04), inner(u + k * q * 0.8, v - tall * (1 - 0.18 * q)));
    }
  });
}

// A ring of them under the eaves.
function crown(ctx, t, v, pal, eye, { out = 0.3, n = 11, tall = 1 } = {}) {
  const seen = eye.see(0.5, 1, 2.4);
  if (!seen || !eye.near(t.x, -v, t.r + 1)) return;
  const at = skin(t, out);
  corbels(ctx, at, skin(t), { from: -1.5, to: 1.5, n, v: v - 0.32, tall }, pal, eye);
  ink(ctx, pal.card, seen, () => close(ctx, patch(at, -QUARTER, QUARTER, v - 0.36, v, 16)));
  ink(ctx, pal.ink, 0.2 * seen, () => close(ctx, patch(at, 0.45, QUARTER, v - 0.36, v)));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const w of [v, v - 0.36]) trace(ctx, ring(at, w));
    for (const s of [-1, 1]) dash(ctx, at(s * QUARTER, v), at(s * QUARTER, v - 0.36));
    comb(-1.5 * t.r, 1.5 * t.r, 9, eye, (u) => dash(ctx, at(u / t.r, v), at(u / t.r, v - 0.36)));
  });
}

// How much light or shade there is on a roof, by how far around it one is: below
// nothing it is lit, and above it is dark.
const sunlit = (a) => 0.5 * clamp((a - 0.3) / 1.1) - 0.28 * Math.exp(-(((a + 0.75) / 0.5) ** 2));
const tinted = (color, pal, much) => (much > 0 ? mixed(color, black(pal), much) : mixed(color, pal.card, -much));

// A roof like a hat, in courses of tiles that get shorter up to the tip.
function hat(ctx, t, pal, eye) {
  const { x, h, roof } = t;
  const color = pal[t.color ?? 'red'];
  const wide = 1.44 * t.r;
  if (!eye.near(x, -h - roof / 2, roof / 2 + wide)) return;
  const sag = SAG * wide;
  // How far around from the middle, and how far down from the tip.
  const at = (a, v) => [x + wide * v * Math.sin(a), sag * v * Math.cos(a) - h - roof * (1 - v)];
  const wedge = (from, to, n = 4) => close(ctx, [x, -h - roof, ...curve(n, (k) => at(mix(from, to, k), 1))]);
  ink(ctx, color, 1, () => wedge(QUARTER, -QUARTER, 18));
  // Every part of the wash reaches a little under the next.
  for (let i = 0; i < 14; i++) {
    const a = mix(-QUARTER, QUARTER, i / 14);
    ink(ctx, tinted(color, pal, sunlit(a + 0.11) * (1 + 0.4 * eye.small)), 1, () => wedge(a, Math.min(QUARTER, a + 0.27), 2));
  }
  tiles(ctx, at, t, pal, eye);
  slopes(ctx, at, t, pal, eye);
  ink(ctx, pal.ink, 1, () => {
    swell(ctx, straight([x, -h - roof, x - wide, -h], eye), 0.9 * eye.pen, { taper: 0.35 });
    swell(ctx, straight([x, -h - roof, x + wide, -h], eye), 1.6 * eye.pen, { taper: 0.4 });
    swell(ctx, curve(18, (k) => at(mix(-QUARTER, QUARTER, k), 1)), 1.5 * eye.pen, { taper: 0.5 });
  });
  // The cut ends of the lowest tiles.
  scratch(ctx, pal.ink, eye.see(0.3, 2, 4), eye, () => {
    trace(ctx, curve(18, (k) => at(mix(-QUARTER, QUARTER, k), 1 - 0.24 / roof)));
    comb(-1.5 * wide, 1.5 * wide, 3, eye, (u, fresh) => dash(ctx, at(u / wide, 1), at(u / wide, 1 - (0.24 * fresh) / roof)));
  });
}

// From afar a few strokes that run down from the tip say that a roof is round: dark
// ones on the far side, and light where the sun is. They go as the tiles come.
function slopes(ctx, at, { r, seed }, pal, eye) {
  const run = (from, to) => () => comb(from * r, to * r, 1.5, eye, (u, fresh) => {
    const k = speck(u, seed);
    dash(ctx, at(u / r, 0.2 + 0.25 * k), at(u / r, mix(0.3, 0.97 - 0.2 * speck(seed, u), fresh)));
  });
  scratch(ctx, black(pal), 0.85 * eye.small, eye, run(0.2, 1.45));
  scratch(ctx, pal.card, 0.5 * eye.small, eye, run(-1.1, -0.35));
}

function tiles(ctx, at, { r, roof, seed }, pal, eye) {
  const size = 0.55;
  const near = eye.see(size, 5, 10);
  const rows = Math.round(roof / size);
  const hang = 0.34 * eye.see(size, 4, 7);
  const levels = [8, 4, 2, 1].map((every) => ({ every, seen: eye.see(every * size, 2.4, 4.4), lines: [] })).filter((l) => l.seen);
  const tones = [[], [], [], []];
  const ribs = [];
  for (let j = 1; j < rows; j++) {
    const level = levels.find(({ every }) => j % every === 0);
    if (!level) continue;
    const [v, w] = [(j + 1) / rows, j / rows];
    const n = Math.max(3, Math.round((Math.PI * 1.44 * r * v) / size));
    const spot = at(0, v);
    if (!eye.near(spot[0], spot[1], 1.44 * r * v + 1)) continue;
    for (let i = -1; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => clamp(-QUARTER + (Math.PI * (k + (j % 2) / 2)) / n, -QUARTER, QUARTER));
      if (a === b) continue;
      const m = (a + b) / 2;
      const luck = speck(seed + i, j);
      const dark = turned(m);
      const [p, q] = [at(a, v), at(b, v)];
      const low = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + hang];
      // Some tiles are lighter than those around them, and some are darker.
      const kind = luck < 0.05 ? 0 : luck < 0.17 ? 1 : luck > 0.96 ? 3 : luck > 0.86 ? 2 : -1;
      if (near && kind >= 0) tones[kind].push([...at(a, w), ...at(b, w), ...q, low[0], (p[1] + q[1] + 2 * low[1]) / 4, ...p]);
      const drawn = 0.2 + 0.7 * dark + 0.27 * Math.sin(m * 2.6 + v * 9 + seed) + 0.27 * Math.sin(v * 15 - m * 1.4 + seed * 1.7) - 0.5 + 0.3 * near + 0.38 * Math.sqrt(eye.small);
      if (drawn < 0) continue;
      level.lines.push([p, low, q]);
      if (near && luck > 0.7 - 0.3 * dark) ribs.push([at(m, mix(w, v, 0.35)), at(m, mix(w, v, 0.95))]);
    }
  }
  tones.forEach((list, i) => scatter(ctx, i < 2 ? pal.card : black(pal), [0.24, 0.12, 0.14, 0.28][i] * near, list, (tile) => close(ctx, tile)));
  for (const { seen, lines } of levels) scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    for (const [p, low, q] of lines) {
      go(ctx, p);
      bow(ctx, low, q);
    }
  });
  scratch(ctx, pal.ink, 0.6 * near, eye, () => ribs.forEach(([a, b]) => dash(ctx, a, b)));
}

// What stands on the tip of a roof: a cap of lead, a ball, and a pennon that
// flies with the wind. It gets narrower by `slim`, and is cut in at its end by `cut`.
function finial(ctx, { x, h, roof, long, slim = 0, cut = 0.2, vane }, pal, eye) {
  const seen = eye.see(long, 1, 2.6);
  const top = -h - roof;
  if (!seen || !eye.near(x + long / 2, top - long / 2, long)) return;
  const k = Math.min(1.13, long / 3);
  const pole = Math.max(0.09 * k, 0.45 * eye.px);
  ink(ctx, pal.ink, seen, () => ctx.rect(x - pole / 2, top - 3.1 * k, pole, 3.1 * k));
  const near = eye.see(0.5, 3, 6);
  solid(ctx, pal.card, pal, near, eye, () => {
    close(ctx, [x, top - 0.25 * k, x - 0.34 * k, top + 0.8 * k, x, top + 0.9 * k, x + 0.34 * k, top + 0.8 * k]);
    ball(ctx, x, top - 0.42 * k, 0.27 * k);
    ball(ctx, x, top - 0.86 * k, 0.13 * k);
  });
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (const q of [0.35, 0.6, 0.8]) dash(ctx, [x + 0.3 * q * k, top + 0.75 * k], [x + 0.12 * q * k, top + 0.1 * k]);
    for (const q of [0.1, 0.16, 0.22]) {
      ctx.moveTo(x + q * k * 0.5, top - 0.64 * k);
      ctx.quadraticCurveTo(x + q * k * 1.6, top - 0.42 * k, x + q * k * 0.5, top - 0.2 * k);
    }
  });
  if (vane) {
    weathercock(ctx, x, top - 2.6 * k, pal, eye, seen);
    return;
  }
  // The cloth, with folds that run along it.
  const at = (u, v) => [x + long * u, top - 3 * k + 1.6 * k * (0.55 * mix(v, 0.5, slim * u) * (1 - 0.35 * u) + 0.16 * Math.sin(u * 6.6) * Math.min(1, 3 * u) + 0.32 * u)];
  solid(ctx, pal.red, pal, seen, eye, () => {
    trace(ctx, curve(12, (u) => at(u, 0)));
    on(ctx, at(1 - cut, 0.5));
    trace(ctx, curve(12, (u) => at(1 - u, 1)), true);
    ctx.closePath();
  });
  ink(ctx, black(pal), 0.2 * near, () => {
    for (const u of [0.22, 0.62]) close(ctx, [...at(u, 0), ...at(u + 0.13, 0), ...at(u + 0.17, 1), ...at(u + 0.06, 1)]);
  });
  scratch(ctx, pal.card, 0.7 * near, eye, () => {
    for (const v of [0.36, 0.64]) trace(ctx, curve(10, (u) => at(0.72 * u, v)));
  });
}

// A cock that turns with the wind, on an arrow.
function weathercock(ctx, x, y, pal, eye, seen) {
  const thick = Math.max(0.07, 0.4 * eye.px);
  ink(ctx, pal.ink, seen, () => {
    ctx.rect(x - 0.95, y - thick / 2, 1.9, thick);
    close(ctx, [x - 1.35, y, x - 0.8, y - 0.24, x - 0.8, y + 0.24]);
    close(ctx, [x + 0.75, y, x + 1.15, y - 0.28, x + 1.15, y + 0.28]);
  });
  solid(ctx, pal.red, pal, seen, eye, () => round(ctx, [-0.84, -1.16, -0.58, -1.42, -0.42, -1.16, -0.3, -0.74, 0.1, -0.56, 0.46, -0.78, 0.9, -0.98, 1.24, -0.62, 0.9, -0.62, 0.5, -0.3, 0.06, -0.08, -0.4, -0.3, -0.58, -0.9].map((v, i) => (i % 2 ? y + v : x + v))));
}

// A small window in a roof, under a pointed roof of its own. One that looks to
// the side shows its flank as well.
function dormer(ctx, t, a, v, w, pal, eye) {
  const seen = eye.see(w, 1, 3.2);
  const wide = 1.44 * t.r;
  const [x, y] = [t.x + wide * v * Math.sin(a), t.sag * 1.44 * v * Math.cos(a) - t.h - t.roof * (1 - v)];
  if (!seen || !eye.near(x, y - 1.4 * w, 2 * w)) return;
  const near = eye.see(w, 10, 18);
  const [face, flank] = [w * (0.35 + 0.65 * Math.cos(a)), w * 0.8 * Math.abs(Math.sin(a))];
  const s = a < 0 ? 1 : -1; // the side the flank is on
  const at = (p, q) => [x - (s * flank) / 2 + p * face, y - q * w];
  const edge = at(s * 0.5, 0)[0];
  const [tipx, tipy] = [x + s * flank * 0.12, y - 2.8 * w];
  const far = x + (face + flank) / 2;
  // Its shadow on the tiles.
  if (a < 0.8) ink(ctx, black(pal), 0.3 * seen, () => close(ctx, [far, y, far, y - w, far + 0.35 * w, y - 0.5 * w, far + 0.35 * w, y + 0.12 * w]));
  const wing = () => close(ctx, [edge, y, edge, y - 1.1 * w, edge + s * flank, y - 1.1 * w, edge + s * flank, y - 0.4 * w]);
  const wall = () => close(ctx, [...at(-0.5, 0), ...at(-0.5, 1.1), ...at(0.5, 1.1), ...at(0.5, 0)]);
  if (flank > 0.1) solid(ctx, pal.card, pal, seen, eye, wing);
  solid(ctx, pal.card, pal, seen, eye, wall);
  ink(ctx, pal.ink, 0.22 * seen, s > 0 ? wing : wall);
  ink(ctx, black(pal), 0.9 * seen, () => arch(ctx, at, 0, 0.14, 0.58, 0.9, 0.7));
  scratch(ctx, pal.card, 0.8 * near, eye, () => {
    dash(ctx, at(0, 0.14), at(0, 1));
    dash(ctx, at(-0.28, 0.5), at(0.28, 0.5));
  });
  const [left, right] = [Math.min(at(-0.5, 0)[0], edge + s * flank) - 0.2 * w, Math.max(at(0.5, 0)[0], edge + s * flank) + 0.2 * w];
  const eaves = y - 0.98 * w;
  solid(ctx, pal.red, pal, seen, eye, () => close(ctx, [left, eaves, tipx, tipy, right, eaves, edge, eaves + 0.08 * w]));
  ink(ctx, pal.card, 0.16 * seen, () => close(ctx, [left, eaves, tipx, tipy, mix(left, edge, 0.8), eaves + 0.05 * w]));
  ink(ctx, black(pal), 0.3 * seen, () => close(ctx, [right, eaves, tipx, tipy, mix(right, edge, s > 0 ? 1 : 0.6), eaves + 0.06 * w]));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (let q = 0.12; q < 0.9; q += 0.13) dash(ctx, [mix(left, tipx, q), mix(eaves, tipy, q)], [mix(right, tipx, q), mix(eaves, tipy, q)]);
    dash(ctx, [edge, eaves + 0.08 * w], [tipx, tipy]);
  });
  ink(ctx, pal.ink, seen, () => {
    ball(ctx, tipx, tipy - 0.1 * w, 0.1 * w);
    swell(ctx, [right, eaves, tipx, tipy], 0.7 * eye.pen);
    swell(ctx, [left, eaves, right, eaves], 0.7 * eye.pen);
  });
}

// Tall glass, parted by thin ribs of stone.
function tracery(ctx, at, u, v, w, h, pal, eye) {
  const seen = eye.see(w, 0.6, 1.8);
  const spot = at(u, v + h / 2);
  if (!seen || !eye.near(spot[0], spot[1], h)) return;
  const near = eye.see(w, 12, 22);
  solid(ctx, pal.card, pal, seen, eye, () => arch(ctx, at, u, v - 0.1, w + 0.8, h + 0.6, 0.9));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (const k of [0.16, 0.26, 0.52]) arch(ctx, at, u, v - 0.1, w + k, h + 0.8 * k, 0.9);
    for (let i = 1; i < 9; i++) for (const s of [-1, 1]) dash(ctx, at(u + s * (w / 2 + 0.26), v + (i * h * 0.62) / 9), at(u + s * (w / 2 + 0.4), v + (i * h * 0.62) / 9));
  });
  ink(ctx, black(pal), 0.9 * seen, () => arch(ctx, at, u, v, w, h, 0.9));
  // Small panes, set in lead.
  const low = h * 0.6;
  const pane = (s) => [...at(u + s * w * 0.02, v), ...at(u + s * w * 0.48, v), ...at(u + s * w * 0.48, v + low), ...at(u + s * w * 0.25, v + low + w * 0.42), ...at(u + s * w * 0.02, v + low)];
  scratch(ctx, pal.card, 0.42 * near, eye, () => {
    for (const s of [-1, 1]) for (const lean of [1, -1]) hatch(ctx, pane(s), lean, eye.gap(4.5));
  });
  bars(ctx, 0.17, pal, seen, eye, () => {
    dash(ctx, at(u, v), at(u, v + low + w * 0.2));
    for (const s of [-1, 1]) {
      go(ctx, at(u, v + low));
      bow(ctx, at(u + s * w * 0.03, v + low + w * 0.33), at(u + s * w * 0.25, v + low + w * 0.5));
      bow(ctx, at(u + s * w * 0.47, v + low + w * 0.33), at(u + s * w * 0.5, v + low));
      dash(ctx, at(u + s * w * 0.25, v), at(u + s * w * 0.25, v + low + w * 0.45));
    }
    dash(ctx, at(u - w / 2, v + low * 0.5), at(u + w / 2, v + low * 0.5));
    // A flower of four petals in the point.
    for (let i = 0; i < 4; i++) ball(ctx, ...at(u + Math.cos((i * TAU) / 4) * w * 0.115, v + low + w * 0.8 + Math.sin((i * TAU) / 4) * w * 0.115), w * 0.115);
  });
  scratch(ctx, pal.ink, seen, eye, () => arch(ctx, at, u, v, w, h, 0.9));
}

// The tree of the realm. It stands on the banner and over the gate, and its
// branches leave the trunk one after the other.
function emblem(ctx, x, y, s, pal, eye, much) {
  const seen = much * eye.see(s, 2.2, 5);
  ink(ctx, pal.card, seen, () => {
    ball(ctx, x, y - 0.68 * s, 0.24 * s);
    for (let i = 0; i < 8; i++) ball(ctx, x + Math.sin((i * TAU) / 8) * 0.25 * s, y - (0.68 + Math.cos((i * TAU) / 8) * 0.23) * s, 0.13 * s);
  });
  ink(ctx, pal.card, seen, () => {
    go(ctx, [x - 0.05 * s, y - 0.5 * s]);
    bow(ctx, [x - 0.04 * s, y - 0.12 * s], [x - 0.24 * s, y]);
    bow(ctx, [x - 0.1 * s, y - 0.03 * s], [x, y + 0.03 * s]);
    bow(ctx, [x + 0.1 * s, y - 0.03 * s], [x + 0.24 * s, y]);
    bow(ctx, [x + 0.04 * s, y - 0.12 * s], [x + 0.05 * s, y - 0.5 * s]);
  });
  ctx.beginPath();
  dash(ctx, [x, y - 0.38 * s], [x, y - 0.86 * s]);
  for (const [from, side, to] of [[0.42, -0.2, 0.62], [0.5, 0.21, 0.7], [0.6, -0.15, 0.8], [0.69, 0.1, 0.84]]) {
    ctx.moveTo(x, y - from * s);
    ctx.quadraticCurveTo(x + side * s, y - (from + 0.02) * s, x + side * s, y - to * s);
  }
  ctx.strokeStyle = pal.red;
  ctx.lineWidth = 0.04 * s;
  ctx.globalAlpha = seen * eye.see(s, 9, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The banner of the realm, on a pole across the wall.
function banner(ctx, x, top, w, h, pal, eye) {
  const seen = eye.see(w, 0.6, 1.9);
  if (!seen || !eye.near(x, top + h / 2, h)) return;
  const half = w / 2;
  const sway = (v) => 0.07 * Math.sin(v * 1.5 + 0.6) * (v / h);
  const side = (s) => curve(8, (k) => [x + s * half + sway(k * h), top + k * h * 0.86]);
  const cloth = () => close(ctx, [...side(-1), x - half * 0.98, top + h * 0.86, x - half * 0.5, top + h, x, top + h * 0.88, x + half * 0.5, top + h, x + half * 0.98, top + h * 0.86, ...back(side(1))]);
  cast(ctx, [x + half, top + 0.3, x + half + 0.4, top + 0.7, x + half + 0.4, top + h * 0.98, x + half * 0.6, top + h, x + half, top + h * 0.88], pal, eye, seen);
  solid(ctx, pal.red, pal, seen, eye, cloth);
  const near = eye.see(w, 9, 18);
  // Folds, a hem, and the tree.
  for (const [a, b] of [[0.5, 0.78], [-0.32, -0.1]]) ink(ctx, black(pal), 0.16 * seen, () => close(ctx, [x + a * half, top, x + b * half, top, x + (b - 0.06) * half, top + h * 0.9, x + (a + 0.05) * half, top + h * 0.9]));
  emblem(ctx, x, top + h * 0.7, h * 0.56, pal, eye, seen);
  scratch(ctx, pal.card, 0.9 * near, eye, () => {
    for (const s of [-1, 1]) trace(ctx, side(s).map((v, i) => (i % 2 ? v : v - s * 0.13)));
    dash(ctx, [x - half, top + 0.24], [x + half, top + 0.24]);
    dash(ctx, [x - half + 0.13, top + h * 0.79], [x + half - 0.13, top + h * 0.79]);
  });
  scratch(ctx, pal.ink, 0.6 * near, eye, () => comb(-half * 0.95, half * 0.95, 4, eye, (u, fresh) => {
    const k = speck(u, 3);
    trace(ctx, curve(4, (q) => [x + u + sway(q * h), top + 0.1 + q * h * fresh * (0.15 + 0.5 * k * k)]));
  }));
  ink(ctx, pal.ink, seen, () => {
    ctx.rect(x - half - 0.35, top - 0.1, w + 0.7, 0.14);
    for (const s of [-1, 1]) ball(ctx, x + s * (half + 0.4), top - 0.03, 0.13);
  });
}

// A walk around the top of the keep, open to all sides.
function gallery(ctx, t, pal, eye) {
  const seen = eye.see(0.8, 0.5, 1.8);
  const [low, high, out] = [24.5, 26.7, 0.55];
  if (!seen || !eye.near(t.x, -low, t.r + 2)) return;
  const at = skin(t, out);
  const along = flat(t, out);
  const near = eye.see(0.8, 9, 16);
  corbels(ctx, at, skin(t), { from: -1.48, to: 1.48, n: 13, v: low + 0.05, tall: 1.25 }, pal, eye);
  ink(ctx, pal.card, seen, () => close(ctx, patch(at, -QUARTER, QUARTER, low, high, 16)));
  const spots = Array.from({ length: 9 }, (_, i) => (-1.36 + (2.72 * i) / 8) * t.r);
  ink(ctx, black(pal), 0.86 * seen, () => spots.forEach((u) => arch(ctx, along, u, low + 0.66, 0.72, 1.5, 0)));
  // Somebody keeps watch.
  figure(ctx, 'guard', ...along(spots[3], low + 0.35), pal, eye, { size: 0.95 });
  ink(ctx, pal.card, seen, () => close(ctx, patch(at, -0.75, -0.2, low, low + 0.66)));
  for (const a of [0.5, 0.95]) ink(ctx, pal.ink, 0.13 * seen, () => close(ctx, patch(at, a, QUARTER, low, high)));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const v of [low, low + 0.12, low + 0.54, low + 0.66]) trace(ctx, ring(at, v));
    for (const s of [-1, 1]) dash(ctx, at(s * QUARTER, low), at(s * QUARTER, high));
    comb(0.4 * t.r, 1.5 * t.r, 2.4, eye, (u, fresh) => dash(ctx, along(u, low + 0.12), along(u, low + 0.12 + 0.4 * fresh)));
  });
  // Slim columns, and a rail with a pattern cut into it.
  scratch(ctx, pal.ink, near, eye, () => {
    for (let i = 0; i < 8; i++) {
      const u = (spots[i] + spots[i + 1]) / 2;
      for (const k of [-0.09, 0.09]) dash(ctx, along(u + k, low + 0.66), along(u + k, low + 1.62));
      for (const [k, v] of [[0.15, 1.62], [0.13, 1.72]]) dash(ctx, along(u - k, low + v), along(u + k, low + v));
    }
    for (let u = -1.4 * t.r; u < 1.4 * t.r; u += 0.42) ball(ctx, ...along(u, low + 0.33), 0.11);
  });
}

// Where the king shows himself.
function balcony(ctx, t, pal, eye) {
  const seen = eye.see(1, 1.9, 2.6);
  const [low, high, half] = [9.3, 10.2, 1.75];
  if (!seen || !eye.near(t.x, -low, 3)) return;
  const at = flat(t, 0.7);
  figure(ctx, 'king', ...at(-0.62, low + 0.52), pal, eye);
  corbels(ctx, at, flat(t), { from: -half + 0.2, to: half - 0.2, n: 4, v: low + 0.04, tall: 0.95 }, pal, eye);
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, patch(at, -half, half, low, high, 8)));
  ink(ctx, black(pal), 0.8 * seen, () => {
    for (let i = 0; i < 9; i++) arch(ctx, at, -half + 0.28 + i * 0.37, low + 0.2, 0.2, 0.46, 0.6);
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const v of [low + 0.12, high - 0.16]) trace(ctx, curve(8, (k) => at(mix(-half, half, k), v)));
  });
}

function keep(ctx, t, pal, eye) {
  const at = flat(t);
  for (const v of [17.2, 8.7]) string(ctx, t, v, pal, eye);
  for (const [u, v] of [[-2.7, 19.4], [2.6, 20.4], [-3, 12.4], [3, 13]]) slit(ctx, at, u, v, 1.5, pal, eye);
  tracery(ctx, at, 0, 10.2, 2.3, 6.2, pal, eye);
  balcony(ctx, t, pal, eye);
  banner(ctx, 0, -22.4, 2.5, 5.6, pal, eye);
  gallery(ctx, t, pal, eye);
}

// The windows of the tower with the winding stairs climb with them.
function stairs(ctx, t, pal, eye) {
  const at = flat(t);
  string(ctx, t, 15.8, pal, eye);
  for (const [u, v] of [[-1.9, 8], [-0.65, 9.9], [0.65, 11.8], [1.75, 13.5]]) light(ctx, at, u, v, 0.62, 1.3, pal, eye, { slant: 0.42 });
  for (const u of [-0.95, 0.35]) light(ctx, at, u, 17, 0.8, 1.9, pal, eye);
  crown(ctx, t, 20.7, pal, eye);
}

function east(ctx, t, pal, eye) {
  const at = flat(t);
  const seen = eye.see(2, 5.4, 7);
  // The keep takes some of its light.
  cast(ctx, [...at(-3.9, 15.6), ...at(-1.7, 14.3), ...at(-0.6, 12.9), ...at(-0.6, 4.6), ...at(-3.9, 4.6)], pal, eye, seen);
  crossing(ctx, pal, eye);
  light(ctx, at, 0.1, 13.4, 1, 2, pal, eye);
  figure(ctx, 'cat', at(-0.2, 0)[0], at(0, 13.42)[1], pal, eye);
  oriel(ctx, t, pal, eye);
  crown(ctx, t, 17.7, pal, eye);
}

// A covered way from the keep to the next tower.
function crossing(ctx, pal, eye) {
  const seen = eye.see(1.4, 2.5, 3.4);
  if (!seen || !eye.near(4, -13, 2)) return;
  solid(ctx, pal.card, pal, seen, eye, () => {
    close(ctx, [3.3, -12.1, 3.3, -13.9, 4.9, -13.9, 4.9, -12.1]);
  });
  ink(ctx, pal.ink, 0.17 * seen, () => ctx.rect(3.3, -13.9, 1.6, 1.8));
  scratch(ctx, pal.ink, 0.6 * seen, eye, () => comb(3.5, 4.8, 2.6, eye, (u, fresh) => dash(ctx, [u, -13.85], [u, -13.85 + (0.5 + 1.1 * speck(u, 4)) * fresh])));
  ink(ctx, black(pal), 0.85 * seen, () => arch(ctx, (u, v) => [4 + u, -v], 0.05, 12.65, 0.42, 0.8, 0.6));
  solid(ctx, pal.red, pal, seen, eye, () => close(ctx, [3.2, -13.8, 3.3, -14.6, 4.9, -14.6, 5, -13.8]));
  scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    for (const v of [14, 14.2, 14.4]) dash(ctx, [3.2, -v], [5, -v]);
    for (const v of [12.35, 12.5]) dash(ctx, [3.3, -v], [4.9, -v]);
  });
}

// A bay with a roof of its own, that hangs on the tower.
function oriel(ctx, t, pal, eye) {
  const seen = eye.see(2, 2.4, 3.4);
  const [u, half, low, high] = [-0.35, 1.1, 9, 11.2];
  if (!seen || !eye.near(t.x, -low - 1, 4)) return;
  const at = flat(t, 0.6);
  const wall = flat(t);
  cast(ctx, [...wall(u + half, high + 0.6), ...wall(u + half + 1, high - 0.5), ...wall(u + half + 1, low - 0.9), ...wall(u + 0.2, low - 1.7), ...wall(u + half, low)], pal, eye, seen);
  // Its foot gets narrower downwards.
  const side = (s) => [...at(u + s * half, low), ...at(u + s * half * 0.7, low - 0.35), ...wall(u + s * half * 0.55, low - 0.75), ...wall(u + s * half * 0.2, low - 1.15)];
  const right = side(1);
  const back = [...right.slice(6), ...right.slice(4, 6), ...right.slice(2, 4), ...right.slice(0, 2)];
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, [...side(-1), ...wall(u, low - 1.6), ...back]));
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => {
    trace(ctx, [...at(u - half * 0.7, low - 0.35), ...at(u + half * 0.7, low - 0.35)]);
    trace(ctx, [...wall(u - half * 0.5, low - 0.8), ...wall(u + half * 0.5, low - 0.8)]);
    for (const k of [0.3, 0.45, 0.6, 0.75]) dash(ctx, at(u + half * k, low), wall(u + half * k * 0.6, low - 0.75 - 0.5 * (1 - k)));
  });
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, patch(at, u - half, u + half, low, high)));
  ink(ctx, pal.ink, 0.2 * seen, () => close(ctx, patch(at, u + half * 0.45, u + half, low, high)));
  ink(ctx, black(pal), 0.88 * seen, () => {
    for (const k of [-0.68, 0, 0.68]) arch(ctx, at, u + k * half, low + 0.75, 0.44, 1.25, 0.7);
  });
  const near = eye.see(0.44, 5, 9);
  scratch(ctx, pal.card, 0.7 * near, eye, () => {
    for (const k of [-0.68, 0, 0.68]) for (const v of [1.05, 1.35, 1.65]) dash(ctx, at(u + k * half - 0.2, low + v), at(u + k * half + 0.2, low + v));
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const v of [0.14, 0.62]) dash(ctx, at(u - half, low + v), at(u + half, low + v));
    for (const k of [-0.34, 0.34]) dash(ctx, at(u + k * half, low + 0.62), at(u + k * half, high));
    for (const k of [-0.68, 0, 0.68]) ball(ctx, ...at(u + k * half, low + 0.38), 0.15);
  });
  const tip = wall(u, high + 1.75);
  solid(ctx, pal.red, pal, seen, eye, () => close(ctx, [...curve(6, (k) => at(mix(u - half - 0.2, u + half + 0.2, k), high - 0.1)), ...tip]));
  ink(ctx, black(pal), 0.28 * seen, () => close(ctx, [...at(u + 0.3, high - 0.1), ...at(u + half + 0.2, high - 0.1), ...tip]));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (const q of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) trace(ctx, curve(4, (k) => at(mix(u - half - 0.2, u + half + 0.2, k), high - 0.1).map((v, i) => mix(v, tip[i], q))));
  });
  ink(ctx, pal.ink, seen, () => {
    swell(ctx, [...tip, ...at(u + half + 0.2, high - 0.1)], 0.9 * eye.pen);
    swell(ctx, curve(6, (k) => at(mix(u - half - 0.2, u + half + 0.2, k), high - 0.1)), 0.9 * eye.pen);
    swell(ctx, [...at(u + half, high - 0.1), ...at(u + half, low)], 0.8 * eye.pen);
  });
}

// Doves live under the roof of this one.
function doves(ctx, t, pal, eye) {
  const at = flat(t);
  light(ctx, at, -0.2, 7.7, 0.95, 1.5, pal, eye, { sharp: 0 });
  const seen = eye.see(0.4, 0.4, 1.8);
  ink(ctx, black(pal), 0.9 * seen, () => {
    for (const v of [10.9, 10]) for (let i = 0; i < 9; i++) arch(ctx, at, -2.6 + i * 0.65, v, 0.32, 0.48, 0);
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const v of [10.88, 10.76, 9.98, 9.86]) trace(ctx, curve(12, (k) => at(mix(-3.3, 3.3, k), v)));
  });
  crown(ctx, t, 12.7, pal, eye);
}

function nook(ctx, t, pal, eye) {
  const at = flat(t);
  for (const [u, v] of [[-0.35, 5.9], [0.3, 7.5]]) light(ctx, at, u, v, 0.34, 0.85, pal, eye, { slant: 0.5, panes: false });
  string(ctx, t, 8.9, pal, eye, { out: 0.12, high: 0.22 });
}

function last(ctx, t, pal, eye) {
  const at = flat(t);
  light(ctx, at, -0.4, 7.9, 0.9, 1.6, pal, eye);
  crown(ctx, t, 11.7, pal, eye);
}

// The chapel, of which one sees the gable between two towers.
function chapel(ctx, pal, eye) {
  const seen = eye.see(4, 1.2, 4.2);
  if (!seen || !eye.near(-10.5, -9.5, 7)) return;
  const [x, half, eaves, top] = [-10.5, 2.7, 9.1, 12.7];
  const at = (u, v) => [x + u, -v];
  const gable = (k = 0) => [...at(-half - k, 4.8), ...at(-half - k, eaves), ...at(0, top + 1.4 * k), ...at(half + k, eaves), ...at(half + k, 4.8)];
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, gable()));
  masonry(ctx, at, { low: 5, high: 11.6, half: 2, step: 0.42, each: 0.8, seed: 71, dark: (u, v) => 0.3 + 0.12 * u - (Math.abs(u) > (top - v) * 0.72 ? 9 : 0) }, pal, eye);
  cast(ctx, [...at(-half, 4.8), ...at(-half, 9), ...at(-1.35, 7.6), ...at(-1.35, 4.8)], pal, eye, seen);
  rose(ctx, x, -9.6, 0.92, pal, eye);
  for (const u of [-0.75, 0, 0.75]) light(ctx, at, u, 5.7 + (u ? 0 : 0.2), 0.42, 1.9, pal, eye, { sharp: 0.9 });
  // The coping of the gable, and a small belfry on its tip.
  bars(ctx, 0.3, pal, seen, eye, () => trace(ctx, [...at(-half, eaves - 0.1), ...at(0, top), ...at(half, eaves - 0.1)]));
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, [...at(-0.55, top - 0.5), ...at(-0.55, top + 1.1), ...at(0, top + 1.75), ...at(0.55, top + 1.1), ...at(0.55, top - 0.5)]));
  ink(ctx, black(pal), 0.85 * seen, () => arch(ctx, at, 0, top + 0.05, 0.62, 1.05, 0.2));
  solid(ctx, pal.card, pal, eye.see(0.4, 4, 7), eye, () => {
    go(ctx, at(-0.2, top + 0.3));
    bow(ctx, at(-0.12, top + 0.42), at(-0.1, top + 0.68));
    bow(ctx, at(0, top + 0.85), at(0.1, top + 0.68));
    bow(ctx, at(0.12, top + 0.42), at(0.2, top + 0.3));
    ctx.closePath();
  });
  ink(ctx, pal.ink, seen, () => {
    ctx.rect(x - 0.05, -top - 2.7, 0.1, 1);
    ctx.rect(x - 0.27, -top - 2.42, 0.54, 0.1);
    swell(ctx, [...at(0.55, top - 0.5), ...at(0.55, top + 1.1)], 0.8 * eye.pen);
  });
}

// A round window with petals of stone.
function rose(ctx, x, y, r, pal, eye) {
  const seen = eye.see(r, 0.5, 2.4);
  if (!seen) return;
  solid(ctx, pal.card, pal, seen, eye, () => ball(ctx, x, y, r * 1.22));
  ink(ctx, black(pal), 0.9 * seen, () => ball(ctx, x, y, r));
  bars(ctx, 0.11, pal, seen, eye, () => {
    ball(ctx, x, y, r * 0.24);
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)];
      dash(ctx, [x + c * r * 0.24, y + s * r * 0.24], [x + c * r * 0.62, y + s * r * 0.62]);
      const [p, q] = [Math.cos(((i + 0.5) * TAU) / 8) * r * 0.72, Math.sin(((i + 0.5) * TAU) / 8) * r * 0.72];
      ball(ctx, x + p, y + q, r * 0.25);
    }
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    ball(ctx, x, y, r);
    for (let i = 0; i < 16; i++) dash(ctx, [x + Math.cos((i * TAU) / 16) * r * 1.05, y + Math.sin((i * TAU) / 16) * r * 1.05], [x + Math.cos((i * TAU) / 16) * r * 1.22, y + Math.sin((i * TAU) / 16) * r * 1.22]);
  });
}

// Leaves in heaps, each a circle: light above, and dark below. Those farther
// back come first.
function foliage(ctx, heaps, seed, pal, eye) {
  const leaf = Math.max(0.1, 0.9 * eye.px);
  for (const [x, y, r] of heaps) {
    const seen = eye.see(r, 0.5, 1.7);
    if (!seen || !eye.near(x, y, r * 1.3)) continue;
    const n = Math.round(9 + 8 * r);
    const rim = Array.from({ length: n }, (_, i) => {
      const [a, far] = [((i + 0.6 * speck(seed + x, i)) * TAU) / n, r * (0.9 + 0.14 * speck(i, seed + y))];
      return [x + Math.cos(a) * far, y + Math.sin(a) * far];
    });
    const edge = () => {
      go(ctx, rim[0]);
      for (let i = 1; i <= n; i++) {
        const [a, b] = [rim[i - 1], rim[i % n]];
        bow(ctx, [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.5, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.5], b);
      }
    };
    // Leaves are not as bright as walls are.
    solid(ctx, mixed(pal.land, pal.soft, 0.1), pal, seen, eye, edge);
    ink(ctx, pal.ink, (0.17 + 0.12 * eye.small) * seen, () => {
      ctx.arc(x, y, r * 0.95, -0.45, 2.35);
      ctx.quadraticCurveTo(x + r * 0.25, y + r * 0.3, x + r * 0.95 * Math.cos(0.45), y - r * 0.95 * Math.sin(0.45));
    });
    const many = Math.min(300, ((r * r) / (leaf * leaf)) * (1 + 1.2 * Math.sqrt(eye.small)));
    const leaves = () => {
      for (let i = 0; i < many; i++) {
        const [a, far] = [speck(i, seed + x) * TAU, Math.sqrt(speck(seed + y, i)) * 0.9];
        const [u, v] = [Math.cos(a) * far, Math.sin(a) * far];
        if (speck(i, x) > Math.max(0.07, 0.45 + 0.4 * eye.small + 0.75 * (0.6 * u + v))) continue;
        const [p, q, size] = [x + u * r, y + v * r, leaf * (0.7 + 0.7 * speck(y, i))];
        ctx.moveTo(p - size, q);
        ctx.quadraticCurveTo(p - size * 0.6, q + size, p, q + size * 0.1);
        ctx.quadraticCurveTo(p + size * 0.5, q + size * 1.1, p + size, q - size * 0.1);
      }
    };
    scratch(ctx, pal.ink, 0.85 * seen, eye, leaves);
    // From afar each is a touch of the pen, as on the trees of the woods.
    ink(ctx, pal.ink, seen * eye.small, leaves);
  }
}

// The old linden of the realm looks over the wall.
const linden = (ctx, pal, eye) => foliage(ctx, [[12.9, -8.2, 1.3], [10.2, -8.4, 1.3], [11.5, -9.9, 1.35], [10.4, -6.6, 1.35], [12.8, -6.5, 1.4], [11.6, -7.6, 1.5]], 5, pal, eye);

// The top of the wall from the left to the right, tooth by tooth.
const TEETH = Array.from({ length: 14 }, (_, i) => [-HALF + 3 * i, i % 2 ? -SILL : -TOOTH]).flatMap(([u, v]) => [u, v, u + 3, v]);
const LEDGE = 2.9; // how high the foot of the wall is, which is built of larger stones

function wall(ctx, pal, eye) {
  ctx.beginPath();
  trace(ctx, [-HALF, 4, -HALF, -7, ...TEETH, HALF, 4]);
  ctx.quadraticCurveTo(0, 9, -HALF, 4);
  ctx.fillStyle = pal.card;
  ctx.fill();
  for (let i = 0; i < 9; i++) ink(ctx, mixed(pal.card, pal.ink, 0.024 * (i + 1) * (1 + 0.4 * eye.small)), 1, () => close(ctx, patch(front, 3 + 2 * i, Math.min(HALF, 5.1 + 2 * i), 0, HIGH, 3)));
  for (const v of [0.5, 1.2]) ink(ctx, pal.ink, 0.06, () => close(ctx, patch(front, -HALF, HALF, 0, v, 20)));
  masonry(ctx, front, { low: LEDGE + 0.2, high: HIGH, half: HALF, seed: 7, dark: (u, v) => 0.2 + 0.5 * clamp((u + 2) / 20) + 0.35 * clamp((v - 8.5) / 3) }, pal, eye);
  masonry(ctx, front, { low: 0, high: LEDGE - 0.1, half: HALF, step: 0.7, each: 1.5, seed: 13, dark: (u, v) => 0.38 + 0.3 * clamp((u + 2) / 20) + 0.3 * clamp((1.6 - v) / 1.6) }, pal, eye);
  // It turns from the light at the right end.
  scratch(ctx, pal.ink, 0.6 + 0.3 * eye.small, eye, () => comb(8, HALF, mix(2.6, 1.5, eye.small), eye, (u, fresh) => {
    const k = (u - 8) / 13;
    for (let v = 0.4, i = 0; v < 11; v += 2.6, i++) {
      const luck = speck(u * 2.3, i);
      if (luck > 0.15 + 0.85 * k + 0.2 * eye.small) continue;
      dash(ctx, front(u, v + luck * 0.6), front(u, Math.min(11.3, v + (1.2 + 1.3 * luck) * fresh)));
    }
  }));
  for (const u of [-18.2, -11.4, 9.8, 13.6, 17.4]) slit(ctx, front, u, 5, 1.7, pal, eye);
  ledge(ctx, pal, eye);
  breastwork(ctx, pal, eye);
  ink(ctx, pal.ink, 1, () => {
    swell(ctx, straight([-HALF, -7.4, -HALF, 4], eye), 1.1 * eye.pen, { taper: 0.35 });
    swell(ctx, straight([HALF, -5.4, HALF, 4], eye), 1.9 * eye.pen, { taper: 0.4 });
    swell(ctx, curve(24, (k) => [mix(-HALF, HALF, k), foot(mix(-HALF, HALF, k))]), 1.3 * eye.pen, { taper: 0.45 });
  });
}

// A band along the wall that throws the rain off its foot.
function ledge(ctx, pal, eye) {
  const seen = eye.see(0.3, 1.2, 2.6);
  if (!seen) return;
  const line = (v) => curve(24, (k) => front(mix(-HALF, HALF, k), v));
  ink(ctx, pal.ink, 0.14 * seen, () => close(ctx, patch(front, -HALF, HALF, LEDGE - 0.6, LEDGE, 24)));
  ink(ctx, pal.card, seen, () => close(ctx, patch(front, -HALF, HALF, LEDGE, LEDGE + 0.26, 24)));
  ink(ctx, pal.ink, 0.14 * seen, () => close(ctx, patch(front, 6, HALF, LEDGE, LEDGE + 0.26, 12)));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const v of [LEDGE + 0.26, LEDGE, LEDGE - 0.05]) trace(ctx, line(v));
    comb(-HALF, HALF, 2.4, eye, (u, fresh) => dash(ctx, front(u, LEDGE), front(u, LEDGE - (0.16 + 0.34 * speck(u, 8)) * fresh)));
  });
}

// The breastwork: teeth with slabs on top and slits to shoot through, and small
// arches that carry it all.
function breastwork(ctx, pal, eye) {
  const seen = eye.see(1.5, 0.3, 2.4);
  const near = eye.see(1.5, 9, 16);
  const flush = (u, v) => [u, -v];
  // Its shadow on the wall.
  for (const v of [HIGH - 1.7, HIGH - 2.4]) ink(ctx, pal.ink, 0.12 * seen, () => close(ctx, patch(front, -HALF, HALF, v, HIGH, 1)));
  scratch(ctx, pal.ink, 0.75 * seen, eye, () => comb(-HALF, HALF, 2, eye, (u, fresh) => dash(ctx, [u, -EDGE + 0.3], [u, -EDGE + 0.3 + (1.5 + 0.9 * speck(u, 5)) * fresh])));
  corbels(ctx, flush, flush, { from: -HALF + 0.25, to: HALF - 0.25, n: 28, v: EDGE, tall: 1.35 }, pal, eye);
  // The parapet itself.
  ink(ctx, pal.card, 1, () => close(ctx, [-HALF, -EDGE, ...TEETH, HALF, -EDGE]));
  for (const i of [8, 10, 12]) ink(ctx, pal.ink, 0.05 + 0.04 * eye.small, () => close(ctx, [-HALF + 3 * i, -EDGE, ...TEETH.slice(4 * i), HALF, -EDGE]));
  masonry(ctx, flush, { low: EDGE, high: SILL, half: HALF, step: 0.45, seed: 17, dark: (u) => 0.45 + 0.3 * clamp(u / 20) }, pal, eye);
  for (let i = 0; i < 14; i += 2) tooth(ctx, -HALF + 3 * i, i, near, pal, eye);
  // The slabs in the gaps.
  solid(ctx, pal.card, pal, near, eye, () => {
    for (let u = -HALF + 3; u < HALF; u += 6) ctx.rect(u, -SILL, 3, 0.2);
  });
  ink(ctx, pal.ink, 1, () => {
    for (let i = 0; i < 14; i++) {
      const [u, v] = [-HALF + 3 * i, i % 2 ? -SILL : -TOOTH];
      swell(ctx, straight([u, v, u + 3, v], eye), 1.15 * eye.pen, { taper: 0.3 });
      if (i) swell(ctx, straight([u, -TOOTH, u, -SILL], eye), (i % 2 ? 1.6 : 0.9) * eye.pen, { taper: 0.3 });
    }
    swell(ctx, [-HALF, -EDGE, 0, -EDGE + 0.02, HALF, -EDGE], mix(0.8, 0.55, eye.small) * eye.pen, { taper: 0.2 });
  });
}

function tooth(ctx, u, i, near, pal, eye) {
  if (!eye.near(u + 1.5, -6.4, 2)) return;
  const at = (p, q) => [u + 1.5 + p, -q];
  masonry(ctx, at, { low: SILL, high: TOOTH - 0.3, half: 1.5, step: 0.45, seed: 40 + i, dark: () => 0.3 + 0.03 * i }, pal, eye);
  slit(ctx, at, 0, SILL + 0.35, 1.05, pal, eye, false);
  if (!near) return;
  solid(ctx, pal.card, pal, near, eye, () => close(ctx, [u - 0.1, -TOOTH + 0.32, u + 0.18, -TOOTH, u + 2.82, -TOOTH, u + 3.1, -TOOTH + 0.32]));
  weather(ctx, at, -1.5, 1.5, TOOTH - 0.32, 0.45, pal, eye, near);
}

// A small door to the water, for those who would rather not be seen.
function postern(ctx, pal, eye) {
  const seen = eye.see(1.2, 2.3, 3);
  const x = -15.4;
  const y = foot(x);
  if (!seen || !eye.near(x, y, 4)) return;
  const at = (u, v) => [x + u, y + 0.1 - v];
  solid(ctx, pal.card, pal, seen, eye, () => arch(ctx, at, 0, 0, 1.75, 2.45, 0.7));
  ink(ctx, black(pal), 0.9 * seen, () => arch(ctx, at, 0, 0, 1.2, 2.1, 0.7));
  const near = eye.see(1.2, 14, 24);
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (const s of [-1, 1]) for (const v of [0.4, 0.8, 1.2]) dash(ctx, at(s * 0.6, v), at(s * 0.87, v));
    for (const k of [-0.3, 0.3]) dash(ctx, at(k, 1.85), at(k * 1.6, 2.2));
  });
  // The door stands ajar.
  solid(ctx, pal.soft, pal, 0.8 * seen, eye, () => close(ctx, [...at(-0.58, 0), ...at(-0.58, 1.3), ...at(-0.32, 1.72), ...at(-0.12, 1.85), ...at(-0.12, -0.08)]));
  scratch(ctx, pal.ink, near, eye, () => {
    for (const [u, v] of [[-0.44, 1.5], [-0.28, 1.72]]) dash(ctx, at(u, -0.04), at(u, v));
  });
  solid(ctx, pal.card, pal, seen, eye, () => {
    for (let i = 0; i < 3; i++) close(ctx, [...at(-0.8 - 0.1 * i, -0.3 * i), ...at(0.8 + 0.1 * i, -0.3 * i), ...at(0.8 + 0.1 * i, -0.3 * (i + 1)), ...at(-0.8 - 0.1 * i, -0.3 * (i + 1))]);
  });
}

// Ivy climbs the shaded end of the wall, and one arm of it has got to the top.
function ivy(ctx, pal, eye) {
  const seen = eye.see(4, 9, 11.5);
  if (!seen || !eye.near(17.5, 0, 6.5)) return;
  const tall = (t) => 11 * (0.2 + 0.8 * Math.abs(Math.sin(t * 8.4 + 0.9)) ** 1.5) * Math.min(1, 5 * t, 9 * (1 - t));
  const at = (t, v) => front(13.4 + 7.4 * t + 0.35 * Math.sin(v * 1.3 + t * 9), v);
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => {
    for (let t = 0.07; t < 1; t += 0.095) for (let v = 0; v < tall(t); v += 0.8) dash(ctx, at(t, v), at(t, v + 0.8));
  });
  // It is dark below the leaves.
  ink(ctx, pal.soft, 0.3 * seen * (0.4 + 0.6 * eye.small), () => close(ctx, [...at(0.02, 0), ...curve(40, (k) => at(mix(0.02, 0.98, k), 0.86 * tall(mix(0.02, 0.98, k)))), ...at(0.98, 0)]));
  const layers = [[], [], [], [], []];
  for (let i = 0; i < Math.min(300, 7 * eye.k + 110); i++) {
    const t = spread(i);
    const size = (0.19 + 0.09 * speck(i, 4)) * (1 + 0.9 * eye.small);
    const a = 0.5 + 2.2 * speck(i, 2);
    layers[i % 5].push([...at(t, tall(t) * speck(5, i) ** 1.4), Math.cos(a) * size, Math.sin(a) * size, i]);
  }
  const leaf = ([x, y, c, d], off = 0) => lash(ctx, x - c + off, y - d + off, x + c + off, y + d + off, 1.35 * Math.hypot(c, d));
  // They hang over each other. Those in front have most of the light and throw
  // a shadow on the others.
  const tones = [mixed(pal.card, pal.ink, 0.74), mixed(pal.card, pal.soft, 0.5 + 0.4 * eye.small), mixed(pal.card, pal.soft, 0.14 + 0.3 * eye.small)];
  const near = eye.see(0.2, 2.2, 4) * seen;
  layers.forEach((leaves, layer) => {
    if (layer > 1) scatter(ctx, pal.ink, 0.6 * seen, leaves, (l) => leaf(l, 0.07));
    tones.forEach((tone, k) => scatter(ctx, tone, seen, leaves.filter((l) => Math.floor((layer + 1.7 * speck(l[4], 7)) / 2.1) === k), (l) => leaf(l)));
    scratch(ctx, pal.ink, 0.8 * near, eye, () => {
      for (const l of leaves) {
        leaf(l);
        dash(ctx, [l[0] - l[2], l[1] - l[3]], [l[0] + 0.5 * l[2], l[1] + 0.5 * l[3]]);
      }
    });
  });
}

const mouth = (ctx) => {
  ctx.moveTo(-3, 6);
  ctx.lineTo(-3, 0);
  ctx.arc(0, 0, 3, Math.PI, 0);
  ctx.lineTo(3, 6);
  ctx.closePath();
};

function gate(ctx, pal, eye) {
  ink(ctx, pal.ink, 1, () => mouth(ctx));
  if (!eye.near(0, 1, 9)) return;
  // The wall is thick, and the sun falls on the right side of the way through it.
  ink(ctx, pal.card, 0.6 * eye.small, () => close(ctx, [3, 5.9, 2.9, -0.3, 2.3, 0.3, 2.3, 4.9]));
  passage(ctx, pal, eye);
  portcullis(ctx, pal, eye);
  frame(ctx, pal, eye);
  for (const s of [-1, 1]) turret(ctx, 5.2 * s, pal, eye);
  arms(ctx, pal, eye);
}

// Through the gate one sees a bit of the yard.
function passage(ctx, pal, eye) {
  const seen = eye.see(3, 3.2, 11);
  if (!seen) return;
  const [w, low, high] = [1.75, 2.7, 0.1];
  const vault = (r, y, floor) => {
    ctx.moveTo(-r, floor);
    ctx.lineTo(-r, y);
    ctx.arc(0, y, r, Math.PI, 0);
    ctx.lineTo(r, floor);
    ctx.closePath();
  };
  ink(ctx, black(pal), seen, () => mouth(ctx));
  // The floor and the walls of the passage, which run to one spot.
  ink(ctx, pal.soft, 0.55 * seen, () => close(ctx, [-3, 6, -w, low, w, low, 3, 6]));
  ink(ctx, pal.soft, 0.3 * seen, () => close(ctx, [3, 6, 3, 0, w, -high, w, low]));
  for (const k of [0.35, 0.6]) ink(ctx, pal.card, 0.09 * seen, () => close(ctx, [-w, low, w, low, mix(w, 3, k), mix(low, 6, k), mix(-w, -0.6, k), mix(low, 6, k)]));
  scratch(ctx, pal.card, 0.4 * eye.see(3, 9, 18), eye, () => {
    for (const k of [0.3, 0.58, 0.82]) vault(mix(3, w, k), mix(0, -high, k), mix(6, low, k));
    for (const y of [1, 2, 3, 4, 5]) for (const s of [-1, 1]) dash(ctx, [s * 3, y], [s * w, mix(-high, low, y / 6)]);
    for (const x of [-2, -1, 0, 1, 2]) dash(ctx, [x, 6], [(x * w) / 3, low]);
  });
  solid(ctx, pal.land, pal, seen, eye, () => vault(w, -high, low));
  hall(ctx, w, low, pal, eye, seen);
}

// The door of the hall, with a stair before it, and somebody who sweeps the yard.
function hall(ctx, w, low, pal, eye, seen) {
  const at = (u, v) => [u, -v];
  const near = eye.see(1, 7, 13);
  ink(ctx, pal.ink, 0.12 * seen, () => close(ctx, [-w, 1.1, w, 1.1, w, -0.4, 0.4, -1.3, -w, -1.3]));
  masonry(ctx, at, { low: -1.1, high: 1.2, half: w, step: 0.3, each: 0.6, seed: 90, dark: () => 0.42 }, pal, eye);
  solid(ctx, pal.card, pal, seen, eye, () => arch(ctx, at, -0.45, 0, 1, 1.5, 0));
  ink(ctx, black(pal), 0.85 * seen, () => arch(ctx, at, -0.45, 0, 0.66, 1.25, 0));
  solid(ctx, pal.card, pal, seen, eye, () => {
    for (let i = 0; i < 5; i++) ctx.rect(-1.1 - i * 0.09, i * 0.26, 1.3 + i * 0.18, 0.26);
  });
  ink(ctx, pal.ink, 0.2 * seen, () => close(ctx, [0.2, 0, 0.6, 1.3, 1.1, 1.3, 0.75, 0.5]));
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (let i = 0; i < 30; i++) {
      const [a, b] = [mix(-w, w - 0.2, speck(i, 3)), mix(1.45, low, speck(3, i))];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a + 0.09, b - 0.08, a + 0.19, b);
    }
  });
  figure(ctx, 'sweeper', 1.05, 2.2, pal, eye, { size: 0.8, turn: -1 });
  ink(ctx, black(pal), 0.22 * seen, () => close(ctx, [w - 0.3, low, w - 0.3, -0.9, w, -0.4, w, low]));
}

// An iron grate, drawn up halfway.
function portcullis(ctx, pal, eye) {
  const seen = eye.see(0.5, 1.8, 3.6);
  if (!seen) return;
  const low = -0.35;
  const [posts, rails] = [[], []];
  for (let u = -2.6; u < 2.7; u += 0.52) posts.push([u, -Math.sqrt(9 - u * u)]);
  for (let y = low - 0.25; y > -2.9; y -= 0.52) rails.push([Math.sqrt(9 - y * y), y]);
  ink(ctx, black(pal), seen, () => {
    for (const [u, top] of posts) close(ctx, [u - 0.075, top, u + 0.075, top, u + 0.075, low, u, low + 0.42, u - 0.075, low]);
    for (const [half, y] of rails) ctx.rect(-half, y - 0.075, 2 * half, 0.15);
  });
  scratch(ctx, pal.card, 0.75 * seen, eye, () => {
    for (const [u, top] of posts) dash(ctx, [u - 0.07, top], [u - 0.07, low]);
    for (const [half, y] of rails) dash(ctx, [-half, y - 0.07], [half, y - 0.07]);
  });
  ink(ctx, pal.card, 0.7 * eye.see(0.5, 8, 14), () => {
    for (const [u] of posts) for (const [, y] of rails) if (u * u + y * y < 8.6) ball(ctx, u, y, 0.045);
  });
}

// Long stones around the gate, and square ones below them.
function frame(ctx, pal, eye) {
  const seen = eye.see(0.7, 0.8, 2.6);
  if (!seen) return;
  const n = 13;
  const stones = () => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [Math.PI + (i * Math.PI) / n, Math.PI + ((i + 1) * Math.PI) / n];
      const out = i === (n - 1) / 2 ? 3.95 : i % 2 ? 3.5 : 3.7;
      close(ctx, [Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * out, Math.sin(a) * out, Math.cos(b) * out, Math.sin(b) * out, Math.cos(b) * 3, Math.sin(b) * 3]);
    }
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
      const wide = i % 2 ? 0.5 : 0.66;
      ctx.rect(s > 0 ? 3 : -3 - wide, i * 0.79, wide, 0.79);
    }
  };
  solid(ctx, pal.card, pal, seen, eye, stones);
  scratch(ctx, pal.ink, 0.6 * eye.see(0.7, 9, 16), eye, () => {
    for (let i = 0; i < n; i++) for (let k = 1; k < 5; k++) {
      const a = Math.PI + ((i + 1 - 0.09 * k) * Math.PI) / n;
      const far = 3.04 + (0.1 + 0.42 * speck(i, k)) * (i / n + 0.3);
      dash(ctx, [Math.cos(a) * 3.04, Math.sin(a) * 3.04], [Math.cos(a) * far, Math.sin(a) * far]);
    }
  });
  scratch(ctx, pal.ink, seen, eye, () => mouth(ctx));
}

// Two half towers guard the gate.
function turret(ctx, x, pal, eye) {
  const seen = eye.see(3, 2, 3.6);
  if (!seen) return;
  const [r, top, low] = [1.5, -3.62, foot(x)];
  // It gets wider at its foot.
  const at = (a, y) => [x + (r + 0.16 * clamp((y - low + 1.6) / 1.6)) * Math.sin(a), y + mix(0.05, 0.42, (y - top) / (low - top)) * Math.cos(a)];
  const side = (from, to) => [...curve(6, (k) => at(from, mix(top, low, k))), ...curve(6, (k) => at(mix(from, to, k), low)), ...curve(6, (k) => at(to, mix(low, top, k)))];
  cast(ctx, [x + r, top + 0.6, x + r + 1.3, top + 2, x + r + 1.3, foot(x + r + 1.3), x + r, foot(x + r)], pal, eye, seen);
  ink(ctx, pal.card, seen, () => close(ctx, side(-QUARTER, QUARTER)));
  washes(ctx, pal, eye, side);
  masonry(ctx, (u, v) => at(u / r, low - v), { low: 0, high: low - top, half: 1.5 * r, each: 0.8, seed: 60 + x, dark: (u, v) => 0.2 + 0.55 * turned(u / r) + 0.25 * clamp((2.5 - v) / 2.5) }, pal, eye);
  scratch(ctx, pal.ink, 0.65 * seen, eye, () => comb(0.42 * r, 1.27 * r, 2.4, eye, (u, fresh) => {
    for (let v = top + 0.2, i = 0; v < low; v += 2.3, i++) if (speck(u, i + x) < 0.35 + 0.5 * (u / r)) dash(ctx, at(u / r, v), at(u / r, Math.min(low, v + 1.9 * fresh)));
  }));
  const wide = (u, v) => at(u / r, -v);
  for (const v of [-0.2, -4.1]) slit(ctx, wide, -0.1, v, 1.5, pal, eye);
  // A ledge halfway.
  solid(ctx, pal.card, pal, seen, eye, () => close(ctx, patch(at, -QUARTER, QUARTER, 1.45, 1.2, 8)));
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => {
    comb(-1.45 * r, 1.5 * r, 2.1, eye, (u, fresh) => dash(ctx, at(u / r, 1.45), at(u / r, 1.45 + (0.25 + 0.25 * speck(u, x)) * fresh)));
    comb(-1.45 * r, 1.5 * r, 2, eye, (u, fresh) => dash(ctx, at(u / r, top), at(u / r, top + (0.6 + 0.5 * speck(u, x)) * fresh)));
  });
  ink(ctx, pal.ink, seen, () => {
    swell(ctx, curve(8, (k) => at(-QUARTER, mix(top, low, k))), 0.85 * eye.pen, { taper: 0.35 });
    swell(ctx, curve(8, (k) => at(QUARTER, mix(top, low, k))), 1.4 * eye.pen, { taper: 0.4 });
    swell(ctx, ring((a) => at(a, low), 0, 10), 1.2 * eye.pen, { taper: 0.4 });
  });
}

// The arms of the realm, over the gate.
function arms(ctx, pal, eye) {
  const seen = eye.see(2, 2.3, 3.3);
  if (!seen) return;
  const y = -5.15;
  const shield = (k) => {
    ctx.moveTo(-0.95 * k, y + 1.1 - 1.1 * k);
    ctx.lineTo(0.95 * k, y + 1.1 - 1.1 * k);
    ctx.lineTo(0.95 * k, y + 1.1 + 0.1 * k);
    ctx.quadraticCurveTo(0.85 * k, y + 1.1 + 0.95 * k, 0, y + 1.1 + 1.35 * k);
    ctx.quadraticCurveTo(-0.85 * k, y + 1.1 + 0.95 * k, -0.95 * k, y + 1.1 + 0.1 * k);
    ctx.closePath();
  };
  ink(ctx, black(pal), 0.35 * seen, () => close(ctx, [-0.5, y + 2, 0.15, y + 2.75, 1, y + 1.9, 1.22, y + 1.2, 1.2, y + 0.3, 0.9, y]));
  solid(ctx, pal.card, pal, seen, eye, () => shield(1));
  solid(ctx, pal.red, pal, seen, eye, () => shield(0.82));
  emblem(ctx, 0, y + 1.98, 1.72, pal, eye, seen);
}

// The bridge lies down over the water, on its chains.
function drawbridge(ctx, pal, eye) {
  const seen = eye.see(3, 1.2, 5);
  if (!seen || !eye.near(0, 3.1, 6.7)) return;
  const [back, wide, y, z] = [2.6, 3.05, 6.15, 9.4];
  const at = (u, k) => [u * mix(back, wide, k), mix(y, z, k)];
  const floor = () => close(ctx, [...at(-1, 0), ...at(1, 0), ...at(1, 1), ...at(-1, 1)]);
  ink(ctx, pal.water, 0.55 * seen, () => close(ctx, [back, y + 0.7, wide + 0.9, z - 0.6, wide, z, -wide, z - 0.1, -back, y + 0.8]));
  solid(ctx, pal.card, pal, seen, eye, floor);
  ink(ctx, pal.soft, 0.25 * seen, floor);
  const near = eye.see(0.3, 4, 8);
  const plank = (i) => (i / 11) ** 0.92;
  for (const every of [3, 1]) scratch(ctx, pal.ink, 0.9 * seen * eye.see(0.3 * every, 0.5, 1.3), eye, () => {
    for (let i = 1; i < 11; i++) if ((i % 3 === 0) === (every === 3)) dash(ctx, at(-1, plank(i)), at(1, plank(i)));
  });
  // The grain of the wood, and nails in two rows.
  scratch(ctx, pal.ink, 0.5 * near, eye, () => {
    for (let i = 0; i < 44; i++) {
      const [k, u] = [mix(plank(i % 11), plank((i % 11) + 1), 0.25 + 0.5 * speck(i, 6)), 1.8 * speck(6, i) - 0.95];
      dash(ctx, at(u, k), at(Math.min(0.97, u + 0.1 + 0.35 * speck(i, 7)), k));
    }
  });
  ink(ctx, pal.ink, 0.9 * near, () => {
    for (let i = 0; i < 11; i++) for (const u of [-0.86, 0.86]) ball(ctx, ...at(u, (plank(i) + plank(i + 1)) / 2), 0.05);
  });
  ink(ctx, pal.ink, seen, () => {
    for (const s of [-1, 1]) swell(ctx, [...at(s, 0), ...at(s, 1)], 1.2 * eye.pen);
    swell(ctx, [...at(-1, 1), ...at(1, 1)], 1.4 * eye.pen);
  });
  for (const s of [-1, 1]) chain(ctx, s, wide - 0.1, z - 0.2, pal, eye, seen);
}

// It holds the end of the bridge. Every other link is seen from its side.
function chain(ctx, s, x, y, pal, eye, seen) {
  const n = 34;
  const spot = (k) => [s * (mix(3.35, x, k) + 0.3 * Math.sin(Math.PI * k)), mix(-2.9, y, k)];
  const near = eye.see(0.35, 3, 6);
  ink(ctx, pal.ink, seen * (1 - near), () => swell(ctx, curve(8, spot), 0.9 * eye.pen, { taper: 0 }));
  if (near) for (const [wide, color] of [[0.085, pal.ink], [0.085 - 1.2 * eye.px, pal.card]]) {
    if (wide <= 0) continue;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [[a, b], [c, d]] = [spot((i - 0.2) / n), spot((i + 1.2) / n)];
      if (i % 2) dash(ctx, [a, b], [c, d]);
      else {
        ctx.moveTo(a, b);
        ctx.quadraticCurveTo((a + c) / 2 - 0.19, (b + d) / 2, c, d);
        ctx.quadraticCurveTo((a + c) / 2 + 0.19, (b + d) / 2, a, b);
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.globalAlpha = near;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ink(ctx, black(pal), seen, () => ctx.rect(s * 3.35 - 0.18, -3.25, 0.36, 0.5));
}

// The water lies around the castle like a ring, whose far side is hidden. How far
// out a spot in it is goes from 0 at our wall to 1 on the other bank.
const [ISLE, SHORE] = [[24.2, 6.8], [27.2, 8.4]];
const bank = (t, a) => {
  const off = (0.35 + 0.65 * Math.abs(Math.sin(a))) * mix(0.2 * Math.sin(a * 9 + 1) + 0.11 * Math.sin(a * 23), 0.2 * Math.sin(a * 7 + 4) + 0.12 * Math.sin(a * 19 + 2), t);
  return [(mix(ISLE[0], SHORE[0], t) + off) * Math.cos(a), 0.8 + (mix(ISLE[1], SHORE[1], t) + off) * Math.sin(a)];
};
const ARM = 0.72; // how far around its arms can be seen
const around = (t) => curve(130, (k) => bank(t, mix(-ARM, Math.PI + ARM, k)));

function moat(ctx, pal, eye) {
  const seen = eye.see(3, 0.4, 3);
  if (!seen || !eye.near(0, 1, 29)) return;
  const [isle, shore] = [around(0), around(1)];
  const line = (t) => isle.map((v, i) => mix(v, shore[i], t));
  const wet = mixed(pal.land, pal.river, 0.45);
  ink(ctx, pal.land, 0.45 * seen, () => close(ctx, [...isle, -20.8, -3, -20.8, 3.9, 0, 6.2, 20.8, 3.9, 20.8, -3]));
  // It is dark below the wall.
  for (const [from, to, much] of [[0.5, 1, 0], [0.32, 0.51, 0.16], [0.16, 0.33, 0.3], [0, 0.17, 0.44]]) ink(ctx, mixed(wet, pal.water, much), seen, () => close(ctx, [...line(from), ...back(line(to))]));
  ripples(ctx, line, pal, eye, seen);
  mirror(ctx, pal, eye.see(0.12, 1.2, 2.4));
  ground(ctx, isle, pal, eye, seen);
  lying(ctx, pal, eye);
  ink(ctx, pal.ink, seen, () => {
    swell(ctx, isle, 1.1 * eye.pen, { taper: 0.4 });
    swell(ctx, shore, 0.9 * eye.pen, { taper: 0.5 });
  });
}

// Lines on the water. Some follow the banks, and the rest lie level.
function ripples(ctx, line, pal, eye, seen) {
  scratch(ctx, pal.water, 0.9 * seen, eye, () => {
    for (const [t, from] of [[0.95, 2], [0.88, 5], [0.78, 9], [0.08, 4], [0.2, 10]]) {
      if (!eye.see(0.2, from * 0.35, from * 0.7)) continue;
      const points = line(t);
      for (let i = 0, down = false; i < points.length; i += 2) {
        const drawn = Math.sin(i * 0.15 + t * 40) + Math.sin(i * 0.06 + t * 17) > -0.35 + 0.5 * Math.abs(t - 0.5);
        if (drawn) ctx[down ? 'lineTo' : 'moveTo'](points[i], points[i + 1]);
        down = drawn;
      }
    }
  });
  const many = Math.min(320, 24 * eye.k);
  for (const [color, low, high] of [[pal.water, 0.3, 0.95], [pal.ink, 0.04, 0.34]]) scratch(ctx, color, 0.9 * seen, eye, () => {
    for (let i = 0; i < many; i++) {
      const a = mix(-0.6, Math.PI + 0.6, spread(i));
      // There is less of it where the ring is narrow.
      if (speck(i, 5) > 0.3 + 0.7 * Math.abs(Math.sin(a))) continue;
      const [x, y] = bank(mix(low, high, speck(i, 9)), a);
      if (!eye.near(x, y, 1)) continue;
      const long = (0.2 + 0.65 * speck(9, i)) * Math.min(1, 5 / Math.sqrt(1 + i / 14));
      ctx.moveTo(x - long, y);
      ctx.quadraticCurveTo(x, y - 0.05, x + long, y);
      if (speck(i, 4) > 0.5) dash(ctx, [x - long * 0.6, y + 0.03], [x + long * 0.7, y + 0.03]);
    }
  });
}

// The two half towers can be seen again in the water below them.
function mirror(ctx, pal, seen) {
  ink(ctx, pal.card, 0.55 * seen, () => {
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) {
      const [x, y] = [s * 5.2 + 0.5 * (speck(i, s) - 0.5), 7.75 + 0.075 * i - Math.abs(s * 5.2) * 0.02];
      const long = (0.5 + 0.9 * speck(s, i)) * (1.15 - i / 18);
      lash(ctx, x - long, y, x + long, y, 0.05 + 0.03 * speck(i, 6));
    }
  });
}

// The strip of land that the castle stands on: a steep bank, and grass.
function ground(ctx, isle, pal, eye, seen) {
  ink(ctx, pal.land, seen, () => close(ctx, [...isle, ...back(isle.map((v, i) => (i % 2 ? v + 0.4 : v)))]));
  scratch(ctx, pal.ink, 0.85 * seen, eye, () => comb(0, Math.PI * 14, 2.6, eye, (u, fresh) => {
    const [x, y] = bank(0, u / 14);
    dash(ctx, [x, y], [x - 0.04, y + (0.16 + 0.3 * speck(u, 1)) * fresh]);
  }));
  // The wall stands between it and the sun on the right.
  cast(ctx, [HALF, -3, 22.6, -2, 23.6, 0.6, 22.9, 2.6, HALF, 4.2], pal, eye, seen);
  // Grass grows in groups, on either bank. From afar there is one tuft of each, and a
  // large one.
  const large = 1 + 1.6 * eye.small;
  for (const [every, show] of [[4, eye.see(0.5 * large, 0.8, 2)], [1, eye.see(0.5, 2.8, 5)]]) scratch(ctx, pal.ink, show, eye, () => {
    for (let i = 0; i < 160; i += every) {
      const group = Math.floor(i / 4);
      const a = mix(-0.5, Math.PI + 0.5, spread(group)) + 0.09 * (speck(i, 3) - 0.5);
      const [x, y] = bank(speck(group, 4) < 0.5 ? 1.02 + 0.2 * speck(i, 1) : -0.03 - 0.12 * speck(i, 8), a);
      if (eye.near(x, y, 1) && Math.abs(x) > 3.6) tuft(ctx, x, y, large * (0.25 + 0.4 * speck(1, i)), i, every > 1);
    }
  });
}

// Strokes that lie on the land where the bank is in the shade, as under the trees.
function lying(ctx, pal, eye) {
  scratch(ctx, pal.ink, 0.8 * eye.small, eye, () => comb(4.4, 9.4, 1.3, eye, (y, fresh) => {
    for (const s of [1, -1]) {
      const edge = s * (27.9 * Math.sqrt(Math.max(0, 1 - ((y - 0.8) / 9) ** 2)) + 0.5);
      const long = (s > 0 ? 3.6 : 1.5) * (0.5 + 0.7 * speck(y, s)) * fresh;
      dash(ctx, [edge, y], [s * Math.min(29, Math.abs(edge) + long), y]);
    }
  }));
}

// A few blades of grass, each two lines that meet at its tip.
function tuft(ctx, x, y, tall, seed, coarse) {
  for (let k = 0; k < 5; k += coarse ? 2 : 1) {
    const [lean, h] = [(k - 2) * 0.3 + 0.3 * (speck(seed, k) - 0.5), tall * (0.55 + 0.45 * speck(k, seed))];
    const [foot, bend] = [x + (k - 2) * 0.06, (k - 2) * 0.02];
    for (const w of coarse ? [0] : [-0.018, 0.018]) {
      ctx.moveTo(foot + w, y);
      ctx.quadraticCurveTo(foot + w + bend, y - h * 0.6, x + lean * tall, y - h);
    }
  }
}

// A rock, light on its left and hatched on its right.
function rock(ctx, x, y, w, seed, pal, eye) {
  const seen = eye.see(w, 1.2, 3.4);
  if (!seen || !eye.near(x, y, w)) return;
  const h = w * (0.6 + 0.16 * speck(seed, 1));
  const at = (p, q) => [x + p * w, y - q * h];
  const rim = Array.from({ length: 9 }, (_, i) => {
    const [a, far] = [Math.PI * (1 - i / 8), 0.8 + 0.3 * speck(seed, i + 2)];
    return at(Math.cos(a) * 0.5 * far, i % 8 ? Math.sin(a) * far : -0.03);
  });
  const ridge = [at(0.02, 0.62), at(0.12, 0.34), at(0.06, -0.03)];
  ink(ctx, pal.card, seen, () => close(ctx, rim.flat()));
  const dark = [...rim.slice(4), ...ridge.slice().reverse()].flat();
  ink(ctx, pal.ink, 0.14 * seen, () => close(ctx, dark));
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => {
    hatch(ctx, dark, 1.1, eye.gap(2.6), { cut: 0.3 });
    trace(ctx, [...rim[4], ...ridge.flat()]);
    trace(ctx, [...ridge[0], ...at(-0.2, 0.5), ...at(-0.36, 0.2)]);
    trace(ctx, [...ridge[1], ...at(0.3, 0.3), ...at(0.4, 0.12)]);
    for (let i = 0; i < 4; i++) dash(ctx, at(-0.3 + 0.07 * i, 0.12), at(-0.27 + 0.07 * i, 0.02));
  });
  ink(ctx, pal.ink, seen, () => swell(ctx, rim.flat(), 0.95 * eye.pen, { taper: 0.4 }));
}

// Rushes with their brown heads.
function rushes(ctx, x, y, many, seed, pal, eye) {
  const seen = eye.see(1.5, 5, 6.5);
  if (!seen || !eye.near(x, y - 1, 2)) return;
  const stems = Array.from({ length: many }, (_, i) => {
    const [a, tall] = [x + (spread(i) - 0.5) * 1.5, 1 + 0.9 * speck(i, seed)];
    return [a, y + 0.12 * speck(seed, i), a + 0.35 * (speck(i, seed + 1) - 0.4), y - tall, i];
  });
  ink(ctx, pal.ink, 0.9 * seen, () => {
    for (const [a, b, c, d] of stems) flick(ctx, a, b, c, d, 1.3 * eye.px, 0.08);
    for (const [, , c, d, i] of stems) if (i % 3 === 0) lash(ctx, c, d - 0.12, c - 0.02, d + 0.34, 0.09);
  });
}

// A boat at the small door.
function boat(ctx, x, y, pal, eye) {
  const seen = eye.see(2, 6, 7.8);
  if (!seen || !eye.near(x, y, 2)) return;
  const hull = [x - 1.15, y - 0.42, x - 0.85, y + 0.08, x + 0.8, y + 0.08, x + 1.2, y - 0.5];
  ink(ctx, pal.water, 0.6 * seen, () => ctx.ellipse(x + 0.1, y + 0.1, 1.2, 0.17, 0, 0, TAU));
  solid(ctx, pal.card, pal, seen, eye, () => {
    go(ctx, hull);
    bow(ctx, [x, y - 0.12], [hull[6], hull[7]]);
    bow(ctx, [x + 1.05, y - 0.05], [hull[4], hull[5]]);
    on(ctx, [hull[2], hull[3]]);
    bow(ctx, [x - 1.12, y - 0.08], hull);
    ctx.closePath();
  });
  ink(ctx, black(pal), 0.65 * seen, () => {
    go(ctx, [x - 1.02, y - 0.38]);
    bow(ctx, [x, y - 0.42], [x + 1.08, y - 0.45]);
    bow(ctx, [x, y - 0.1], hull);
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const k of [0.45, 0.75]) {
      go(ctx, [x - 1.1 + 0.2 * k, y - 0.4 + 0.45 * k]);
      bow(ctx, [x, y - 0.14 + 0.26 * k], [x + 1.18 - 0.2 * k, y - 0.46 + 0.45 * k]);
    }
    for (const k of [0.1, 0.18]) dash(ctx, [x - 0.4, y - 0.36 + k], [x + 0.9, y - 1 + k]);
    trace(ctx, [x + 1.18, y - 0.48, x + 1.2, y - 0.8, x + 0.9, y - 1.05]);
  });
}

// The castle is never finished: a crane lifts one more stone.
function crane(ctx, pal, eye) {
  const seen = eye.see(4, 8, 10);
  if (!seen || !eye.near(21.5, -5.5, 7)) return;
  const [x, y] = [22.7, -10.5];
  const wood = { ...pal, card: dyed(pal.card, 'pale', warmth(eye), pal) };
  bars(ctx, Math.max(0.17, 0.95 * eye.px), wood, seen, eye, () => {
    for (const beam of [[19.9, -5.45, 19.9, -9.9], [19.3, -9.15, x + 0.2, y], [19.9, -7.6, 21.5, -10.05], [19.3, -5.45, 19.9, -7]]) trace(ctx, beam);
  });
  // A wheel that two men tread, and the rope that it winds.
  for (const [i, a] of [-0.3, 0.3].entries()) stand(ctx, TREADS, 19.9 + a, -6.02, pal, eye, { size: 0.9, seed: 3 + i, wide: 0 });
  bars(ctx, Math.max(0.12, 0.7 * eye.px), wood, seen, eye, () => {
    ball(ctx, 19.9, -6.75, 0.85);
    if (eye.see(0.85, 2.6, 2.7)) for (let i = 0; i < 4; i++) dash(ctx, [19.9 - 0.8 * Math.cos((i * Math.PI) / 4), -6.75 - 0.8 * Math.sin((i * Math.PI) / 4)], [19.9 + 0.8 * Math.cos((i * Math.PI) / 4), -6.75 + 0.8 * Math.sin((i * Math.PI) / 4)]);
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    trace(ctx, [20.1, -7.55, 19.7, -9.4, x, y - 0.1, x, -3.5]);
    for (const s of [-1, 1]) trace(ctx, [x, -3.5, x + s * 0.4, -3.1, x + s * 0.32, -2.8]);
  });
  solid(ctx, pal.card, pal, seen, eye, () => ctx.rect(x - 0.48, -3, 0.96, 0.62));
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => comb(x - 0.05, x + 0.46, 2.4, eye, (u, fresh) => dash(ctx, [u, -2.96], [u, -2.96 + 0.54 * fresh])));
}

// Cut stones that wait for it.
function blocks(ctx, x, y, pal, eye) {
  const seen = eye.see(0.8, 2.2, 2.8);
  if (!seen || !eye.near(x, y, 2)) return;
  solid(ctx, pal.card, pal, seen, eye, () => {
    for (const [u, v] of [[-0.95, 0], [0, 0], [-0.5, 0.52]]) ctx.rect(x + u, y - 0.52 - v, 0.92, 0.5);
  });
  ink(ctx, pal.ink, 0.2 * seen, () => {
    for (const [u, v] of [[-0.95, 0], [0, 0], [-0.5, 0.52]]) ctx.rect(x + u + 0.55, y - 0.52 - v, 0.37, 0.5);
  });
}

// What stands on the strip of land and swims around it.
function life(ctx, pal, eye) {
  rock(ctx, -21.6, 3.9, 1.9, 4, pal, eye);
  rock(ctx, -20.1, 4.75, 1.5, 9, pal, eye);
  rock(ctx, 21.3, 4.1, 2.1, 6, pal, eye);
  rock(ctx, 19.7, 4.85, 1.4, 2, pal, eye);
  const seen = eye.see(1, 1, 3.4);
  // A tree at the left, with its trunk.
  if (seen && eye.near(-22.7, -0.5, 4)) {
    solid(ctx, pal.card, pal, seen, eye, () => {
      go(ctx, [-23.1, 2]);
      bow(ctx, [-22.8, 1.8], [-22.78, 0]);
      on(ctx, [-22.5, 0]);
      bow(ctx, [-22.48, 1.8], [-22.15, 2.05]);
      bow(ctx, [-22.6, 1.9], [-23.1, 2]);
    });
    cast(ctx, [-22.62, 0, -22.5, 0, -22.45, 1.6, -22.2, 2, -22.62, 1.95], pal, eye, seen);
    scratch(ctx, pal.ink, 0.8 * seen, eye, () => {
      for (let i = 0; i < 5; i++) dash(ctx, [-22.4 + 0.1 * i, 1.95 + 0.11 * (i - 1)], [-21.7 + 0.3 * speck(i, 1), 1.95 + 0.11 * (i - 1)]);
    });
    foliage(ctx, [[-23.3, -0.4, 0.85], [-21.95, -0.5, 0.8], [-22.7, -1.5, 0.95], [-22.55, -0.2, 0.85]], 9, pal, eye);
  }
  foliage(ctx, [[-18.7, 4.75, 0.42], [-18, 5, 0.36], [17.2, 5.1, 0.45], [16.5, 5.3, 0.34], [9.2, 6, 0.3]], 14, pal, eye);
  blocks(ctx, 22.4, 1.7, pal, eye);
  figure(ctx, 'mason', 23.3, 1.2, pal, eye, { turn: -1 });
  boat(ctx, -17.4, 6.75, pal, eye);
  figure(ctx, 'swan', 23.6, 4.5, pal, eye, { turn: -1 });
  figure(ctx, 'swan', 21.2, 6.1, pal, eye, { turn: -1, size: 0.92 });
  for (const [x, y] of [[24.6, 4.1], [25.2, 3.7]]) figure(ctx, 'swan', x, y, pal, eye, { turn: -1, size: 0.45 });
  rushes(ctx, -25.4, 3.9, 13, 1, pal, eye);
  rushes(ctx, -20.6, 7.4, 9, 2, pal, eye);
  rushes(ctx, 25.6, 5.2, 11, 3, pal, eye);
}

// The guards before the gate, and those who pass between them.
function folk(ctx, pal, eye) {
  for (const s of [-1, 1]) figure(ctx, 'guard', 4.35 * s, 7.2, pal, eye, { turn: s });
  figure(ctx, 'maid', -1.2, 7.5, pal, eye, { turn: -1 });
  figure(ctx, 'carrier', 1.2, 8.3, pal, eye);
  figure(ctx, 'dog', 0.1, 8.75, pal, eye, { turn: -1 });
}

function flock(ctx, pal, eye) {
  [[-19.6, -15.2], [-20.7, -13.9], [-18.6, -17.6], [-21.6, -16.4], [-19.9, -12.3]].forEach(([x, y], i) => figure(ctx, 'dove', x, y, pal, eye, { size: 0.8 + 0.3 * speck(i, 2), turn: i % 2 ? -1 : 1 }));
}

// The seat of the trunk: walls, gate and towers.
export function capital(ctx, { x, y }, pal, far) {
  if (!far.near(x, y - 17, 42)) return;
  // Everything is measured from the spot it stands on.
  const box = far.box && { left: far.box.left - x, right: far.box.right - x, top: far.box.top - y, low: far.box.low - y };
  const eye = Object.assign(new Eye(far.k), far, { box });
  // How much it is drawn for a small size: bolder shade, fewer and longer strokes, and
  // a finer pen for the outline.
  eye.small = 1 - eye.see(HALF * 2, 45, 300);
  eye.pen *= mix(1, 0.62, eye.small);
  ctx.save();
  ctx.translate(x, y);
  moat(ctx, pal, eye);
  chapel(ctx, pal, eye);
  linden(ctx, pal, eye);
  for (const [t, dress, windows] of [
    [STAIRS, stairs, [[-0.5, 0.72, 0.8], [0.7, 0.72, 0.8]]],
    [EAST, east, [[-0.15, 0.7, 0.85]]],
    [KEEP, keep, [[-0.95, 0.72, 1.05], [0.05, 0.74, 1.05], [1, 0.72, 1.05], [-0.45, 0.42, 0.75], [0.6, 0.42, 0.75]]],
    [DOVES, doves, [[0.1, 0.7, 0.8]]],
    [NOOK, nook, []],
    [LAST, last, [[-0.4, 0.7, 0.8]]],
  ]) {
    const o = { ...t, sag: SAG * t.r };
    tower(ctx, o, pal, eye);
    dress(ctx, o, pal, eye);
    hat(ctx, o, pal, eye);
    for (const w of windows) dormer(ctx, o, ...w, pal, eye);
    if (t.long) finial(ctx, o, pal, eye);
  }
  // Two men walk along the wall.
  figure(ctx, 'guard', -4.7, -5, pal, eye);
  figure(ctx, 'guard', 13.9, -5, pal, eye, { turn: -1 });
  crane(ctx, pal, eye);
  wall(ctx, pal, eye);
  postern(ctx, pal, eye);
  ivy(ctx, pal, eye);
  gate(ctx, pal, eye);
  drawbridge(ctx, pal, eye);
  life(ctx, pal, eye);
  folk(ctx, pal, eye);
  flock(ctx, pal, eye);
  ctx.restore();
}
