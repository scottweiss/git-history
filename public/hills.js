// Hills: small files of code. Sheep graze on them, and somebody may live in one.

import { AFIELD } from './beasts.js';
import { parts, stick, tone } from './figures.js';
import { among, clad, stand } from './folk.js';
import { dice } from './noise.js';
import { clamp, ease, mix, TAU } from './numbers.js';
import { back, flick, lash, smooth, speck, spread, swell, tinted } from './pen.js';
import { block, boulder, comb, drift, edge, evenly, figure, hatch, menhir, on, opening, outline, part, place, turf } from './stone.js';
import { arrive, cat } from './wilds.js';
import { tree } from './woods.js';

// A sheep: a woolly cloud on four short legs, with a dark face.
function sheep(ctx, x, y, way, seed, pal, eye) {
  const at = place(x, y, way, 0.92);
  const grazing = speck(seed, 1) < 0.65;
  if (stand(ctx, AFIELD[grazing ? 'grazing' : 'sheep'], x, y, pal, eye, { size: 1.05, turn: way, seed, wide: 2.8 })) return;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const a of [-0.24, -0.15, 0.13, 0.22]) swell(ctx, at([a, 0.24, a + 0.02, 0]), 0.06, { taper: 0.3 });
  ctx.fill();
  const wool = [];
  for (let i = 0; i <= 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const k = 1 + (i % 2 ? 0.1 : -0.04);
    wool.push(-0.02 + Math.cos(angle) * 0.36 * k, 0.4 + Math.sin(angle) * 0.22 * k);
  }
  figure(ctx, at(wool), 0.26 * eye.pen, pal);
  const [a, b] = grazing ? [0.4, 0.16] : [0.44, 0.54];
  outline(ctx, at([a - 0.13, b + 0.12, a - 0.02, b + 0.13, a + 0.09, b - 0.02, a + 0.06, b - 0.09, a - 0.04, b - 0.05]));
  flick(ctx, ...at([a - 0.09, b + 0.11, a - 0.19, b + 0.05]), 0.06);
  for (let i = 0; i < 6; i++) flick(ctx, ...at([-0.3 + 0.1 * i, 0.27 + 0.1 * speck(i, seed + 2), -0.22 + 0.1 * i, 0.22 + 0.1 * speck(i, seed + 2)]), 0.035, 0.3);
  ctx.fill();
}

// A bush or a small tree in a hedge, dark on the right.
function bush(ctx, x, y, r, seed, pal, eye) {
  const crown = [];
  for (let i = 0; i <= 9; i++) {
    const angle = Math.PI * (1.08 - (1.16 * i) / 9);
    const k = r * (0.86 + 0.26 * speck(i, seed));
    crown.push(x + Math.cos(angle) * k, y - r * 0.12 - Math.sin(angle) * k);
  }
  ctx.beginPath();
  outline(ctx, crown);
  ctx.fillStyle = pal.land;
  ctx.fill();
  // The dark half of it.
  const [a, b] = on({ line: crown, at: evenly(crown) }, 0.45);
  ctx.beginPath();
  outline(ctx, [a, b, x + r * 0.05, y - r * 0.5, x - r * 0.25, y, ...back(part({ line: crown, at: evenly(crown) }, 0.45, 1))]);
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 2; i < crown.length; i += 2) lash(ctx, crown[i - 2], crown[i - 1], crown[i], crown[i + 1], eye.pen * (0.2 + 0.12 * (i / crown.length)), 0.3);
  const n = Math.min(22, Math.ceil((r * eye.k) / 1.1));
  for (let i = 0; i < n; i++) {
    const [u, v] = [spread(i) * 1.7 - 0.8, 0.12 + 0.75 * speck(i, seed + 1)];
    if (u * u + v * v > 0.72 || u * 0.8 - v * 0.6 < -0.35) continue;
    const k = r * (0.13 + 0.06 * speck(i, seed + 2));
    lash(ctx, x + u * r - k, y - v * r, x + u * r + k, y - v * r, eye.px * 0.9, 0.45);
  }
  for (let i = 0; i < 4; i++) flick(ctx, x + r * (0.05 + 0.25 * i), y - r * 0.02, x + r * (0.75 + 0.27 * i), y + r * (0.06 + 0.04 * i), eye.px * 0.9);
  ctx.fill();
}

// The form of a hill. `back` is its outline, and `at` the spot `q` of the way
// down from there to its foot, as water would run. From afar it is a plain arc.
// The more `real` it gets, the more softly it runs out into the land, if there is
// `room` for that before the shore, and it has a shoulder on one side.
function form({ x, y, r, h, seed = 0, real = 0, room = Infinity }) {
  const luck = (i) => speck(seed, 60 + i);
  const most = Math.max(0, (room - 2) / r - 1);
  const [left, right] = [Math.min(most, 0.42 + 0.3 * luck(1)), Math.min(most, 0.5 + 0.35 * luck(2))];
  const [place, size] = [luck(3) < 0.5 ? 0.26 + 0.08 * luck(4) : 0.66 + 0.08 * luck(4), 0.05 + 0.1 * luck(5)];
  const back = (t) => {
    const p = 1 - t;
    const [m, n] = [clamp(1 - t / 0.4), clamp(1 - p / 0.4)];
    const side = t ** 3 + 1.5 * p * t * t - 1.8 * p * p * t - p ** 3;
    const up = 3.75 * p * p * t + 3.9 * p * t * t;
    const worn = 0.07 * (drift(t * 5, seed + 1) - 0.5) + 0.025 * (drift(t * 21, seed + 2) - 0.5);
    const lump = size * Math.max(0, 1 - ((t - place) / 0.16) ** 2) ** 2;
    return [
      x + r * (side + real * (right * n * n - left * m * m)),
      y - h * (up * (1 - real * ease(m)) * (1 - real * ease(n)) + real * Math.sin(Math.PI * t) * (worn + lump)) + r * 0.08 * t ** 3,
    ];
  };
  const at = (t, q) => {
    const [a, b] = back(t);
    const low = y + r * (0.08 * t + 0.15 * Math.sin(Math.PI * t));
    const out = 0.34 * r * clamp((t - 0.24) * 5, -1, 1) * Math.min(1, (t < 0.3 ? t : 1 - t) * 3.2);
    return [a + out * q * (1.5 - 0.5 * q), mix(b, low, q)];
  };
  return { x, y, r, h, room, back, at };
}

// The back of a hill. The pen touches the paper softly at one foot, leans on it
// where the light is lost, and lifts off again before the other.
function crest(ctx, land, width, seed, real = 1) {
  const [left, right] = [[], []];
  const lift = 0.14 + 0.2 * speck(seed, 26);
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const [[ax, ay], [x, y], [bx, by]] = [land.back(Math.max(0, t - 0.01)), land.back(t), land.back(Math.min(1, t + 0.01))];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const lean = Math.sin(Math.PI * t) ** 0.55 * (0.5 + 0.95 * t) * (Math.abs(t - lift) < 0.025 ? 0.25 : 1);
    const w = (width / 2) * mix(1, lean, real);
    left.push(x + ((by - ay) / long) * w, y - ((bx - ax) / long) * w);
    right.push(x - ((by - ay) / long) * w, y + ((bx - ax) / long) * w);
  }
  outline(ctx, [...left, ...back(right)]);
}

// Strokes down the dark side, the way hills are engraved: broad where they leave
// the back of the hill and thin where they end, and a second row at the foot.
function hachures(ctx, land, seed, eye, { from = 0.36, wide = 1, deep = 1 } = {}) {
  const { r, at } = land;
  const fall = (t, a, b, w) => {
    const [[ax, ay], [mx, my], [bx, by]] = [at(t, a), at(t, (a + b) / 2), at(t, b)];
    if (!eye.near(mx, my, r)) return;
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [px, py] = [(-(by - ay) / long) * w * 0.5, ((bx - ax) / long) * w * 0.5];
    const [cx, cy] = [2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2];
    ctx.moveTo(ax + px, ay + py);
    ctx.quadraticCurveTo(cx + px * 0.7, cy + py * 0.7, bx, by);
    ctx.quadraticCurveTo(cx - px * 0.7, cy - py * 0.7, ax - px, ay - py);
  };
  for (const [t, id, grown] of comb(r * 1.3, 1.7, eye)) {
    if (t < from || t > 0.97) continue;
    const luck = speck(id, seed + 11);
    const dark = clamp((t - from) * 2.6) * clamp((1 - t) * 9) * (0.55 + 0.6 * drift(id * 0.9, seed + 10)) * deep;
    const w = eye.px * wide * grown;
    const end = (0.16 + 0.5 * dark) * (0.65 + 0.6 * luck);
    if (dark > 0.06) fall(t, 0.01 + 0.05 * speck(id, seed + 12), end, w * (0.6 + 0.7 * dark));
    const low = clamp((t - from - 0.14) * 2.6) * (0.4 + 0.8 * drift(id * 0.7, seed + 13)) * deep;
    const start = Math.max(end + 0.06, 0.55 + 0.14 * drift(id * 0.8, seed + 14));
    if (low > 0.25 && start < 0.84) fall(t + 0.12 / r, start, Math.min(0.97, start + low * (0.36 + 0.2 * luck)), w * (0.5 + 0.5 * low));
  }
}

// A thin wash over the dark side, twice where it is darkest.
function veil(ctx, { back, at }, seed, near, pal) {
  ctx.fillStyle = pal.shade;
  ctx.globalAlpha = 0.6 * near;
  for (const from of [0.5, 0.68]) {
    const hem = [];
    for (let i = 0; i <= 7; i++) hem.push(...at(from + 0.2 * (drift(i * 0.9, seed + 16 + from) - 0.5) + 0.06 * (i / 7), 1 - i / 7));
    const line = smooth(hem, 2);
    for (let i = 1; i <= 8; i++) line.push(...back(mix(from + 0.06, 1, i / 8)));
    for (let i = 1; i < 8; i++) line.push(...at(mix(1, from, i / 8), 1));
    ctx.beginPath();
    outline(ctx, line);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Sheep have trodden narrow steps along the bright side, and between them grass
// stands in tufts.
function walks(ctx, { r, at }, seed, eye) {
  const n = Math.round(6 + r * 2.2);
  for (let i = 0; i < n; i++) {
    const [t, q] = [0.06 + 0.5 * spread(i), 0.16 + 0.78 * speck(i, seed + 20)];
    const long = (0.04 + 0.12 * speck(i, seed + 21)) * (0.5 + q * 0.6);
    const seen = eye.see(long * r * 2, 5, 8);
    if (!seen) continue;
    const [a, b] = at(t, q);
    if (!eye.near(a, b, r)) continue;
    const [c, d] = at(Math.min(0.8, t + long), q + 0.02);
    lash(ctx, a, b, c, d, eye.px * 0.85 * seen, 0.07);
    if (i % 3 === 0) turf(ctx, ...at(t + long * speck(i, seed + 22), q - 0.02), (0.22 + 0.2 * speck(i, seed + 23)) * seen, seed + i * 5, eye);
  }
  // Short blades, that lean with the slope.
  const m = Math.round(r * 9);
  const seen = eye.see(0.16, 1.4, 3);
  for (let i = 0; seen && i < m; i++) {
    const [t, q] = [0.05 + 0.62 * spread(i), 0.08 + 0.86 * speck(i, seed + 27)];
    // They grow in patches.
    if (drift(t * 9 + 40 * Math.floor(q * 5), seed + 28) < 0.52) continue;
    const [a, b] = at(t, q);
    const tall = 0.1 + 0.12 * speck(i, seed + 29);
    if (eye.near(a, b, 1)) hatch(ctx, a, b, a + tall * (0.75 * speck(i, seed + 30) - 0.2), b - tall, eye.px * 0.7 * seen);
  }
}

function flock(ctx, { r, at }, seed, pal, eye) {
  const n = 2 + Math.floor(speck(seed, 30) * Math.min(5, r * 0.8));
  const [t, q] = [0.2 + 0.2 * speck(seed, 31), 0.45 + 0.25 * speck(seed, 32)];
  const spots = [];
  for (let i = 0; i < n; i++) spots.push([...at(t + (0.62 * (spread(i) - 0.5) + 0.08 * speck(i, seed + 33)) * Math.min(1, 6 / r), clamp(q + 0.5 * (speck(i, seed + 34) - 0.5), 0.16, 0.95)), i]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [a, b, i] of spots) sheep(ctx, a, b, speck(i, seed + 35) < 0.5 ? 1 : -1, seed + 36 + i, pal, eye);
}

// A path worn into the turf, up to the top.
function track(ctx, { at }, seed, pal, eye) {
  const [left, right, middle] = [[], [], []];
  const turn = 6 * speck(seed, 40);
  for (let i = 0; i <= 16; i++) {
    const s = i / 16;
    const [a, b] = at(0.3 + 0.12 * speck(seed, 41) + 0.17 * Math.sin(turn + s * 6.5) * (1 - 0.5 * s), 1.06 - s * 1.04);
    const wide = 0.3 * (1 - s) ** 0.7 + 0.07;
    middle.push(a, b);
    left.push(a - wide, b + 0.04);
    right.push(a + wide, b - 0.02);
  }
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, [...smooth(left), ...back(smooth(right))]);
  ctx.fill();
  ctx.fillStyle = pal.road;
  ctx.beginPath();
  for (const [k, line] of [smooth(left), smooth(right)].entries()) {
    const rib = { line, at: evenly(line) };
    for (let i = 0; i < 12; i++) {
      const [from, luck] = [(i + 0.3 * speck(i, seed + 42 + k)) / 12, speck(i, seed + 44 + k)];
      if (luck > 0.15) swell(ctx, part(rib, from, Math.min(1, from + 0.05 + 0.04 * luck)), eye.px * 0.95, { taper: 0.6 });
    }
  }
  ctx.fill();
}

// A hedge over the hill, with a gap where the gate was.
function hedge(ctx, { r, at }, seed, pal, eye) {
  const [from, to] = [0.12 + 0.2 * speck(seed, 50), 0.34 + 0.24 * speck(seed, 51)];
  const n = Math.round(r * 1.9);
  const gate = 2 + Math.floor(speck(seed, 52) * (n - 4));
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const [a, b] = at(mix(to, from, s) + 0.03 * Math.sin(s * 7), 0.03 + 0.94 * s ** 1.15);
    const size = (0.3 + 0.32 * s) * (0.8 + 0.5 * speck(i, seed + 53));
    if (i !== gate) bush(ctx, a, b + size * 0.2, size, seed + 60 + i, pal, eye);
  }
}

function thorns(ctx, { at }, seed, pal, eye) {
  const n = 1 + Math.floor(speck(seed, 70) * 3);
  for (let i = 0; i < n; i++) {
    const [a, b] = at(0.14 + 0.75 * speck(i, seed + 71), 0.1 + 0.75 * speck(i, seed + 72));
    bush(ctx, a, b, 0.5 + 0.5 * speck(i, seed + 73), seed + 74 + i, pal, eye);
  }
}

// Bare rock where the turf has slipped.
function outcrop(ctx, { at }, seed, pal, eye) {
  const [t, q] = [0.3 + 0.4 * speck(seed, 80), 0.25 + 0.45 * speck(seed, 81)];
  const n = 2 + Math.floor(speck(seed, 82) * 3);
  const spots = [];
  for (let i = 0; i < n; i++) spots.push([...at(t + 0.2 * (speck(i, seed + 83) - 0.5), q + 0.24 * (speck(i, seed + 84) - 0.5)), (0.5 + 0.75 * speck(i, seed + 85)) * (i ? 0.7 : 1), seed + 86 + i]);
  spots.sort((a, b) => a[1] - b[1]);
  for (const [a, b, k, id] of spots) boulder(ctx, a, b, k, id, pal, eye);
}

function rabbit(ctx, x, y, way, pal, eye) {
  if (stand(ctx, AFIELD.rabbit, x, y, pal, eye, { size: 0.86, turn: way, wide: 1.5 })) return;
  const at = place(x, y, way, 1.15);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  flick(ctx, ...at([0.1, 0.27, 0, 0.5]), 0.07, 0.1 * way);
  flick(ctx, ...at([0.13, 0.28, 0.11, 0.52]), 0.06);
  ctx.fill();
  figure(ctx, smooth(at([-0.2, 0, -0.24, 0.12, -0.14, 0.24, 0, 0.23, 0.08, 0.31, 0.19, 0.28, 0.22, 0.2, 0.12, 0.14, 0.13, 0, -0.04, 0.01])), 0.22 * eye.pen, pal);
  lash(ctx, ...at([-0.26, 0.06, -0.2, 0.13]), 0.05);
  lash(ctx, ...at([-0.1, 0.02, -0.02, 0.14]), 0.025, -0.4 * way);
  ctx.fill();
}

// Rabbits live here.
function burrows(ctx, { at }, seed, pal, eye) {
  const [t, q] = [0.3 + 0.2 * speck(seed, 90), 0.5 + 0.2 * speck(seed, 91)];
  for (let i = 0; i < 3; i++) {
    const [a, b] = at(t + 0.5 * (spread(i) - 0.4), q + 0.5 * (speck(i, seed + 92) - 0.5));
    const k = 0.2 + 0.08 * speck(i, seed + 93);
    opening(ctx, smooth([a - k, b + k * 0.1, a - k * 0.75, b - k * 0.55, a, b - k * 0.8, a + k * 0.75, b - k * 0.5, a + k * 0.9, b + k * 0.05, a, b + k * 0.2]), pal);
    // Turf hangs over the hole, and loose earth lies before it.
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (let j = 0; j < 7; j++) flick(ctx, a + k * (0.4 * j - 1.2), b - k * 0.55, a + k * (0.42 * j - 1.35), b - k * (1.05 + 0.5 * speck(j, seed + 94 + i)), eye.px * 0.8);
    for (let j = 0; j < 9; j++) {
      const [e, g] = [a + k * (2.8 * speck(j, seed + 97 + i) - 1.4), b + k * (0.35 + 0.9 * speck(j, seed + 100 + i))];
      flick(ctx, e, g, e + eye.px * 1.4, g + eye.px * 0.6, eye.px * 0.9);
    }
    ctx.fill();
    if (speck(i, seed + 95) < 0.55) rabbit(ctx, a + k * 3, b + k * 0.9, speck(i, seed + 96) < 0.5 ? 1 : -1, pal, eye);
  }
}

// The grave of a king whose name is lost, with a door of three stones. It stands
// open, or a slab shuts it, or its roof has slid down at one end.
function barrow(ctx, { at }, seed, pal, eye) {
  const luck = (i) => speck(seed, 840 + i);
  const [x, y] = at(0.34 + 0.2 * luck(0), 0.42 + 0.18 * luck(1));
  const [r, h] = [1.6 + 0.7 * luck(2), 1.2 + 0.45 * luck(3)];
  const mound = form({ x, y, r, h });
  const line = [];
  for (let i = 0; i <= 14; i++) line.push(...mound.back(i / 14));
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  outline(ctx, line);
  ctx.fill();
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  edge(ctx, { line, at: evenly(line) }, 0.42 * eye.pen, { taper: 0.4, weigh: 0.3 });
  hachures(ctx, mound, seed, eye, { from: 0.45, wide: 0.85 });
  ctx.fill();
  // Small stones around its foot, but for where one went in.
  const gate = x + r * (luck(4) < 0.6 ? -0.24 : 0.3);
  if (luck(5) < 0.55) for (let i = 0; i < 9; i++) {
    const a = x + r * (i / 4 - 1) * 1.04;
    if (Math.abs(a - gate) > 0.9 && luck(20 + i) > 0.2) boulder(ctx, a, y + 0.16 + 0.1 * Math.sin((i / 8) * Math.PI), 0.15 + 0.1 * luck(30 + i), seed + i, pal, eye);
  }
  const spot = place(gate, y + 0.14, luck(6) < 0.5 ? 1 : -1, 0.9 + 0.3 * luck(7));
  const stone = (corners, fill) => {
    figure(ctx, spot(corners), 0.32 * eye.pen, pal, fill);
    ctx.fill();
  };
  opening(ctx, spot([-0.36, 0, -0.36, 0.72, 0.36, 0.72, 0.36, 0]), pal);
  const now = luck(8);
  if (now > 0.4 && now < 0.7) {
    stone([-0.33, 0, -0.35, 0.3, -0.31, 0.68, 0.3, 0.7, 0.34, 0.4, 0.32, 0], pal.card);
    // A sun is carved into it.
    for (let i = 0; i < 9; i++) lash(ctx, ...spot([0.06 * Math.cos(i * 0.7), 0.4 + 0.06 * Math.sin(i * 0.7), 0.17 * Math.cos(i * 0.7), 0.4 + 0.17 * Math.sin(i * 0.7)]), 0.02);
    ctx.fill();
  }
  stone([-0.6, 0, -0.62, 0.72, -0.34, 0.74, -0.32, 0]);
  stone([0.32, 0, 0.34, 0.72, 0.62, 0.7, 0.64, 0]);
  stone(now > 0.7 ? [-0.72, 0.72, -0.58, 1, 0.42, 0.58, 1.18, 0.16, 1.02, -0.06, 0.3, 0.3] : [-0.82, 0.7, -0.77, 0.98, 0.1, 1.05, 0.84, 0.94, 0.81, 0.68]);
}

// Who lives there, up close: somebody small, in something bright and comfortable.
const dweller = (pose) => among(
  clad({ hat: 'bare', over: 'point', felt: 'moss', beard: 'grey', sleeves: 'linen', hose: 'card' }, 'madder', pose),
  clad({ hat: 'bare', gown: true, over: 'scarf', skin: 1, sleeves: 'linen' }, 'weld', pose),
  clad({ hat: 'bare', over: 'point', felt: 'madder', skin: 2, beard: 'soft', sleeves: 'card' }, 'woad', pose),
);
const LOOKS_OUT = dweller({ hands: [[-0.5, -3.4], [0.9, -3.3]] });

// Whoever lives in a hill loves a round door. Each family has a color of its own,
// and something else in front of the house.
function smial(ctx, { at }, seed, pal, eye) {
  const luck = (i) => speck(seed, 820 + i);
  const way = luck(0) < 0.5 ? 1 : -1;
  const [x, y] = at(way > 0 ? 0.27 + 0.08 * luck(1) : 0.47 + 0.08 * luck(1), 0.66 + 0.1 * luck(2));
  const arc = (a, b, r, from = 0, to = TAU) => Array.from({ length: 21 }, (_, i) => [a + Math.cos(mix(from, to, i / 20)) * r, b - Math.sin(mix(from, to, i / 20)) * r]).flat();
  const thin = 0.32 * eye.pen;
  const dot = (a, b, r) => outline(ctx, arc(a, b, r));
  const color = [pal.red, pal.river, pal.card, tinted(pal.red, pal.turf, 0.45)][Math.floor(4 * luck(3))];
  const middle = y - 0.6;
  figure(ctx, arc(x, middle, 0.74), thin, pal, pal.card);
  if (luck(4) < 0.6) for (let i = 0; i < 16; i++) {
    const [c, s] = [Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)];
    flick(ctx, x + c * 0.58, middle + s * 0.58, x + c * 0.74, middle + s * 0.74, 0.03);
  }
  ctx.fill();
  const open = luck(5) > 0.68;
  if (open) {
    // The upper half stands open, and somebody looks out.
    opening(ctx, arc(x, middle, 0.55), pal);
    if (!stand(ctx, LOOKS_OUT, x - 0.04 * way, middle + 0.52, pal, eye, { size: 0.84, turn: way, seed, wide: 0 })) {
      figure(ctx, smooth([x - 0.26, middle + 0.1, x - 0.2, middle - 0.1, x + 0.14, middle - 0.1, x + 0.2, middle + 0.1], 1), thin, pal, pal.card);
      ctx.fill();
      figure(ctx, arc(x - 0.03, middle - 0.17, 0.12), thin, pal, pal.land);
      for (const a of [-0.07, 0.01]) lash(ctx, x + a, middle - 0.18, x + a, middle - 0.14, 0.022);
      ctx.fill();
      figure(ctx, [x - 0.19, middle - 0.21, x + 0.13, middle - 0.21, x + 0.02, middle - 0.34, x - 0.1 * way, middle - 0.5], thin, pal, luck(17) < 0.5 ? pal.land : pal.red);
      ctx.fill();
    }
  }
  figure(ctx, open ? arc(x, middle, 0.55, Math.PI, TAU) : arc(x, middle, 0.55), thin, pal, color);
  const star = !open && luck(5) < 0.3;
  for (let i = 0; i < 8; i++) {
    const [a, turn] = [0.14 * i - 0.49, (i / 8) * TAU + 0.2];
    const high = Math.sqrt(0.3 - a * a);
    if (star) lash(ctx, x + 0.13 * Math.cos(turn), middle + 0.13 * Math.sin(turn), x + 0.53 * Math.cos(turn), middle + 0.53 * Math.sin(turn), 0.022);
    else lash(ctx, x + a, open ? middle : middle - high, x + a, middle + high, 0.022);
  }
  ctx.fill();
  if (!open) {
    ctx.fillStyle = color === pal.card ? pal.ink : pal.card;
    ctx.beginPath();
    dot(star ? x : x + 0.08, middle, 0.05);
    ctx.fill();
  }
  // Windows as round as the door.
  const panes = [[1.56 + 0.1 * luck(6), 0.3 + 0.05 * luck(7)], [2.35, 0.23]].slice(0, way > 0 && luck(8) < 0.45 ? 2 : 1);
  for (const [dx, r] of panes) {
    const a = x + dx * way;
    figure(ctx, arc(a, y - 0.66, r), thin, pal, pal.card);
    lash(ctx, a - r, y - 0.66, a + r, y - 0.66, 0.03);
    lash(ctx, a, y - 0.66 - r, a, y - 0.66 + r, 0.03);
    ctx.fill();
  }
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) lash(ctx, x - 0.5 - 0.08 * i, y + 0.2 + 0.16 * i, x + 0.5 + 0.02 * i, y + 0.2 + 0.16 * i, eye.px * 1.2, 0.05);
  for (let i = 0; i < 6; i++) turf(ctx, x + (i < 3 ? -1.6 + 0.35 * i : 0.4 + 0.36 * i), y + 0.12, 0.28, seed + i, eye);
  ctx.fill();
  hearth(ctx, at(0.4 + 0.2 * luck(9), 0), luck, pal, eye);
  const yard = [paling, smoker, logs, tubs, puss][Math.floor(5 * luck(10))];
  yard(ctx, x, y + 0.2, way, seed, pal, eye);
}

// The chimney on top, and tea on the fire.
function hearth(ctx, [a, b], luck, pal, eye) {
  const [lean, wide, tall] = [0.2 * (luck(11) - 0.5), 0.16 + 0.07 * luck(12), 0.55 + 0.35 * luck(13)];
  figure(ctx, [a - wide, b + 0.1, a - wide + lean, b - tall, a + wide + lean, b - tall, a + wide, b + 0.1], 0.32 * eye.pen, pal, pal.card);
  for (let i = 0; i < 4; i++) hatch(ctx, a + wide * 0.3 + lean * (i / 4), b - (tall * i) / 4, a + wide * 0.95 + lean * (i / 4), b - (tall * i) / 4 - 0.03, 0.02);
  swell(ctx, [a - wide * 1.4 + lean, b - tall, a + wide * 1.4 + lean, b - tall], 0.07, { taper: 0.1 });
  ctx.fill();
  if (luck(14) > 0.7) return;
  const way = luck(15) < 0.5 ? 1 : -1;
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  swell(ctx, smooth([0, 0.1, 0.1, 0.5, -0.08, 0.9, 0.24, 1.4, 0.1 + 0.3 * luck(16), 1.8].map((v, i) => (i % 2 ? b - tall - v : a + lean + v * way)), 2), 0.07, { taper: 0.8, from: 0.4 });
  ctx.fill();
}

// Pales on either side of the path, and hollyhocks that are taller than they are.
function paling(ctx, x, y, way, seed, pal, eye) {
  for (const s of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const [a, tall] = [x + s * (0.95 + 0.34 * i), 0.7 + 0.5 * speck(seed + i, s)];
      lash(ctx, a, y + 0.1, a + 0.05, y - tall, 0.03);
      for (let j = 0; j < 3; j++) lash(ctx, a, y - 0.1 - 0.12 * j, a + (j % 2 ? 0.14 : -0.14), y - 0.2 - 0.12 * j, 0.05, 0.3);
    }
    ctx.fill();
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const tall = 0.7 + 0.5 * speck(seed + i, s);
      lash(ctx, x + s * (0.95 + 0.34 * i) - 0.05 + 0.07 * (j % 2), y - tall + 0.11 * j, x + s * (0.95 + 0.34 * i) + 0.05 + 0.07 * (j % 2), y - tall + 0.11 * j, 0.1);
    }
    ctx.fill();
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (const h of [0.14, 0.34]) lash(ctx, x + s * 0.72, y + 0.34 - h, x + s * 2.16, y + 0.28 - h, 0.045);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const [a, b] = [x + s * (0.78 + 0.22 * i), y + 0.34 - 0.01 * i];
      figure(ctx, [a - 0.05, b, a - 0.05, b - 0.42, a, b - 0.52, a + 0.05, b - 0.42, a + 0.05, b], 0.2 * eye.pen, pal, pal.card);
      ctx.fill();
    }
  }
}

// The same in full: the bench, the pipe, and the rings that somebody has blown.
const BENCH = [
  ...[-3.1, 1.3].map((x) => ['pale', [x, -1.6, x, -1.6, x + 0.56, -1.6, x + 0.56, -1.6, x + 0.66, 0.06, x + 0.66, 0.06, x - 0.1, 0.06, x - 0.1, 0.06]]),
  ['pale', [-3.7, -1.98, -3.7, -1.98, 2.5, -1.98, 2.5, -1.98, 2.5, -1.54, 2.5, -1.54, -3.7, -1.54, -3.7, -1.54], [[-3.3, -1.74, -1.4, -1.78, 2.2, -1.72]]],
];
const SMOKES = dweller({ hip: [-0.2, -2.22], tilt: -0.08, feet: [[1.34, 0.04], [1.8, -0.06]], hands: [[0.9, -2.8], [1.7, -4.1]], hold(c, hand, pal, eye) {
  stick(c, [0.3, -4.72, 1.6, -4.2, 2.9, -3.86], 0.13, pal, eye, tone('pale', pal));
  parts(c, [['copper', [2.66, -4.5, 2.66, -4.5, 3.3, -4.5, 3.3, -4.5, 3.24, -3.84, 2.96, -3.64, 2.7, -3.84]]], '', pal, eye, { size: 2, width: 0.42 });
} });
const smoking = (ctx, seed, pal, eye) => {
  parts(ctx, BENCH, '', pal, eye, { size: 4, width: 0.45 });
  SMOKES(ctx, seed, pal, eye);
  ctx.strokeStyle = pal.soft;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.85 - 0.22 * i;
    ctx.lineWidth = 0.16 - 0.03 * i;
    ctx.beginPath();
    ctx.ellipse(3.1 + 0.34 * i, -5.3 - 1.15 * i, 0.34 + 0.17 * i, 0.15 + 0.08 * i, -0.1, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

// A bench in the sun, and somebody on it with a long pipe.
function smoker(ctx, x, y, way, seed, pal, eye) {
  if (stand(ctx, smoking, x - 1.5 * way, y + 0.1, pal, eye, { size: 0.9, turn: way, seed, wide: 3.6 })) return;
  const at = place(x - 1.5 * way, y + 0.1, way, 1);
  const thin = 0.28 * eye.pen;
  for (const a of [-0.52, 0.4]) {
    figure(ctx, at([a, 0, a + 0.02, 0.28, a + 0.12, 0.28, a + 0.12, 0]), thin, pal, pal.card);
    ctx.fill();
  }
  figure(ctx, at([-0.66, 0.27, -0.66, 0.35, 0.58, 0.35, 0.58, 0.27]), thin, pal, pal.card);
  ctx.fill();
  // The legs hang over the edge, in boots that are too large.
  figure(ctx, smooth(at([-0.14, 0.35, -0.12, 0.5, 0.2, 0.5, 0.4, 0.44, 0.4, 0.1, 0.28, 0.1, 0.27, 0.35]), 1), thin, pal, pal.card);
  outline(ctx, smooth(at([0.25, 0, 0.26, 0.15, 0.41, 0.15, 0.44, 0.1, 0.58, 0.06, 0.58, 0]), 1));
  ctx.fill();
  figure(ctx, smooth(at([-0.17, 0.35, -0.2, 0.62, -0.1, 0.86, 0.08, 0.84, 0.16, 0.6, 0.12, 0.38]), 1), thin, pal, pal.red);
  for (let i = 0; i < 4; i++) hatch(ctx, ...at([-0.15 + 0.02 * i, 0.42 + 0.1 * i, -0.03 + 0.02 * i, 0.46 + 0.1 * i]), 0.018);
  ctx.fill();
  figure(ctx, smooth(at([-0.11, 0.92, -0.08, 1.08, 0.08, 1.08, 0.15, 0.98, 0.1, 0.86, -0.04, 0.84]), 1), thin, pal, pal.land);
  lash(ctx, ...at([0.05, 0.99, 0.08, 0.99]), 0.03);
  ctx.fill();
  figure(ctx, at([-0.26, 1.02, -0.1, 1.07, -0.12, 1.24, -0.2, 1.42, 0.04, 1.28, 0.1, 1.07, 0.26, 1.03, 0, 1]), thin, pal, pal.card);
  lash(ctx, ...at([0.1, 0.91, 0.46, 0.74]), 0.03, 0.15);
  lash(ctx, ...at([0.46, 0.7, 0.46, 0.82]), 0.07);
  ctx.fill();
  figure(ctx, smooth(at([-0.06, 0.74, 0.06, 0.58, 0.26, 0.7, 0.33, 0.78, 0.34, 0.68, 0.24, 0.56, 0.04, 0.46, -0.1, 0.56]), 1), thin, pal, pal.red);
  ctx.fill();
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  swell(ctx, smooth(at([0.48, 0.86, 0.56, 1.02, 0.46, 1.17, 0.6, 1.36, 0.54, 1.52]), 2), 0.045, { taper: 0.6 });
  ctx.fill();
}

// Wood for the winter, as high as the window.
function logs(ctx, x, y, way, seed, pal, eye) {
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row; i++) {
    const k = speck(seed + row, i);
    if (row === 3 && k < 0.4) continue;
    const [a, b, r] = [x - way * (0.95 + 0.25 * i + 0.125 * row), y + 0.1 - 0.215 * row, 0.115 + 0.02 * k];
    figure(ctx, Array.from({ length: 9 }, (_, j) => [a + Math.cos((j / 8) * TAU) * r, b - Math.sin((j / 8) * TAU) * r]).flat(), 0.24 * eye.pen, pal, pal.card);
    lash(ctx, a - r * 0.3, b - r * 0.2, a + r * 0.35, b + r * 0.25, 0.018, 0.5);
    ctx.fill();
  }
}

// A small round tree in a tub on either side of the door.
function tubs(ctx, x, y, way, seed, pal, eye) {
  const round = speck(seed, 9) < 0.55;
  for (const s of [-1, 1]) {
    const at = place(x + 0.98 * s, y + 0.12, 1, 0.9 + 0.2 * speck(seed, s + 3));
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    lash(ctx, ...at([0, 0.2, 0.01, 0.66]), 0.05);
    ctx.fill();
    // Clipped to a ball, or to a cone.
    const ball = Array.from({ length: 15 }, (_, i) => [0.27 * Math.cos((i / 7.5) * Math.PI) * (1 + 0.1 * speck(i, seed)), 0.84 + 0.27 * Math.sin((i / 7.5) * Math.PI) * (1 + 0.1 * speck(i, seed))]).flat();
    figure(ctx, smooth(at(round ? [...ball, ball[0], ball[1]] : [-0.26, 0.56, -0.18, 0.8, -0.07, 1.1, 0.02, 1.36, 0.1, 1.08, 0.2, 0.78, 0.27, 0.55, 0, 0.5, -0.26, 0.56]), 1), 0.3 * eye.pen, pal, pal.land);
    for (let i = 0; i < 9; i++) {
      const b = 0.6 + 0.07 * i;
      const wide = round ? Math.sqrt(Math.max(0, 0.073 - (b - 0.84) ** 2)) : 0.27 * (1.3 - b) * 1.35;
      hatch(ctx, ...at([wide * 0.94, b, wide * (0.5 * speck(i, seed + 1) - 0.1), b - 0.05]), 0.02, -0.2);
    }
    ctx.fill();
    figure(ctx, at([-0.15, 0, -0.2, 0.3, 0.2, 0.3, 0.15, 0]), 0.28 * eye.pen, pal, pal.card);
    for (const h of [0.08, 0.22]) lash(ctx, ...at([-0.17, h, 0.17, h]), 0.022, 0.08);
    ctx.fill();
  }
}

// The cat is out, and its milk is in the bowl.
function puss(ctx, x, y, way, seed, pal, eye) {
  cat(ctx, x - 0.95 * way, y + 0.2, way, pal, eye);
  figure(ctx, smooth([x - 0.5 * way - 0.16, y + 0.14, x - 0.5 * way - 0.1, y + 0.24, x - 0.5 * way + 0.1, y + 0.24, x - 0.5 * way + 0.16, y + 0.14], 1), 0.24 * eye.pen, pal, pal.card);
  ctx.fill();
}

// What there is on a hill for those who come close.
function pasture(ctx, land, seed, near, lone, pal, eye) {
  const { x, y, r, h, room, at } = land;
  const luck = (i) => speck(seed, 800 + i);
  veil(ctx, land, seed, near, pal);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  hachures(ctx, land, seed, eye, { wide: 1.35 * near, deep: 1.25 });
  walks(ctx, land, seed, eye);
  // Its shadow lies on the ground.
  for (const [t, id, grown] of comb(r * 0.3, 2.4, eye)) {
    const [a, b] = [x + r * (1.02 - 0.75 * t + 0.1 * speck(id, seed + 15)), y + r * (0.05 + 0.24 * t)];
    const end = Math.min(x + room - 3, a + r * (0.62 - 0.3 * t) * (0.7 + 0.5 * speck(id, seed + 16)));
    if (end > a) lash(ctx, a, b, end, b + r * 0.015, eye.px * 0.75 * near * grown, 0.03);
  }
  ctx.fill();
  // The ground rises once more in front of it.
  let warren = land;
  if (luck(0) < 0.5) {
    const knoll = form({ x: x + r * (luck(1) < 0.5 ? 0.34 : -0.4) + r * 0.2 * (luck(2) - 0.5), y: y + r * 0.13, r: r * (0.5 + 0.14 * luck(3)), h: h * (0.26 + 0.12 * luck(4)), seed: seed + 7, real: near });
    warren = knoll;
    const line = [];
    for (let i = 0; i <= 16; i++) line.push(...knoll.back(i / 16));
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = near;
    ctx.beginPath();
    outline(ctx, line);
    ctx.fill();
    ctx.globalAlpha = 1;
    veil(ctx, knoll, seed + 7, near, pal);
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    crest(ctx, knoll, 0.6 * eye.pen * near, seed + 7);
    hachures(ctx, knoll, seed + 7, eye, { from: 0.42, wide: 1.15 * near, deep: 0.95 });
    ctx.fill();
  }
  const put = (size, draw, ...more) => arrive(ctx, size, 6.5, eye, () => draw(ctx, ...more, pal, eye));
  // Most have one or two of these, some have none.
  const rare = luck(5);
  if (rare > 0.0195 && rare < 0.0325 && r > 4) return put(1.6, smial, land, seed);
  if (rare > 0.045 && rare < 0.0585 && r > 4) return put(2, barrow, land, seed);
  if (rare > 0.07 && rare < 0.11 && !lone) put(1.4, menhir, ...at(0.34 + 0.24 * luck(12), 0.06 + 0.12 * luck(13)), 0.7 + 0.5 * luck(6), 1.5 + 1.4 * luck(7), seed + 8);
  if (luck(8) < 0.07) put(1.2, track, land, seed);
  if (luck(9) < 0.16) put(1.3, hedge, land, seed);
  else if (luck(9) < 0.42) put(1.3, thorns, land, seed);
  if (luck(10) < 0.24) put(1.3, outcrop, land, seed);
  else if (luck(10) < 0.38) put(0.8, burrows, warren, seed);
  if (luck(11) < 0.36) put(1.1, flock, land, seed);
}

// Three tall stones on top of it, as old as the hill. Of some a stone still lies
// across two of them, and of some one has broken off.
const CROWN = [[-2.4, 3.6], [0, 4.6], [2.4, 3.4]];
function crown(ctx, x, y, seed, near, pal, eye) {
  const luck = (i) => speck(seed, 860 + i);
  const all = CROWN.map(([dx, tall], i) => ({ a: x + dx + 0.8 * near * (luck(i) - 0.5), wide: 1.4 * mix(1, 0.75 + 0.45 * luck(3 + i), near), tall: tall * mix(1, 0.72 + 0.4 * luck(6 + i), near) }));
  const [fate, which] = [luck(9), Math.floor(2 * luck(10))];
  const [one, two] = [all[which], all[which + 1]];
  if (fate < 0.35) for (const s of [one, two]) s.tall = mix(s.tall, 3.5, near);
  else if (fate > 0.65) all[2 * which].tall *= mix(1, 0.42, near);
  for (const [i, s] of all.entries()) menhir(ctx, s.a, y, s.wide, s.tall, seed + 18 + i, pal, eye);
  if (fate < 0.35) {
    const [l, r, b] = [one.a - 0.85, two.a + 0.8, y - 3.4];
    block(ctx, [l, b - 0.72, r, b - 0.8, r + 0.1, b, l - 0.08, b + 0.05], 0.5, seed + 30, pal, eye);
  } else if (fate > 0.65) boulder(ctx, all[2 * which].a + (which ? 1.1 : -1), y + 0.9, 0.75, seed + 31, pal, eye);
}

// A hill. The closer one looks, the more there is on it.
export function hill(ctx, f, pal, eye) {
  const { x, y, w, kb = 4, seed } = f;
  const { pen } = eye;
  const roll = dice(seed);
  const r = Math.min(9.5, w * 0.42) * (0.7 + 0.12 * Math.log2(1 + kb));
  const h = r * (0.55 + 0.3 * roll());
  const near = eye.see(r, 8.5, 17);
  const land = form({ x, y, r, h, seed, real: near, room: f.inland });
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  if (near) {
    const body = [];
    for (let i = 0; i <= 48; i++) body.push(...land.back(i / 48));
    // Its feet run out as a mere line, so that a road beside it stays whole.
    for (let i = 23; i > 0; i--) body.push(...land.at(i / 24, near * clamp((Math.min(i, 24 - i) - 2) / 4)));
    outline(ctx, body);
  } else {
    ctx.moveTo(x - r, y);
    ctx.bezierCurveTo(x - r * 0.6, y - h * 1.25, x + r * 0.5, y - h * 1.3, x + r, y + r * 0.08);
  }
  ctx.fillStyle = pal.land;
  ctx.fill();
  if (near) {
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    crest(ctx, land, mix(0.62, 0.9, near) * pen, seed, near);
    ctx.fill();
  } else {
    ctx.lineWidth = 0.62 * pen;
    ctx.stroke();
  }
  const lines = [];
  for (let i = 0; i < 3; i++) {
    const t = 0.42 + i * 0.17;
    const sx = x - r + 2 * r * t;
    const sy = y - h * 0.95 * Math.sin(Math.PI * Math.min(0.95, t)) + r * 0.06;
    lines.push([sx, sy + 0.5, sx + r * 0.16, sy + h * (0.5 - 0.1 * i)]);
  }
  // Grass, and now and then a stone or a tree standing by itself.
  const grass = [];
  for (let i = 0; i < 3; i++) grass.push([x - r + 2.2 * r * roll(), y + r * (0.12 + 0.28 * roll())]);
  if (near) pasture(ctx, land, seed, near, Boolean(f.bears), pal, eye);
  ctx.lineWidth = mix(0.42, 0.3, near) * pen;
  ctx.beginPath();
  if (near < 1) {
    // These give way to the many strokes on its dark side.
    for (const [i, [a, b, c, d]] of lines.entries()) {
      const t = 0.45 + i * 0.14;
      const [[p, q], [e, g]] = [land.at(t, 0.05), land.at(t, 0.4)];
      ctx.moveTo(mix(a, p, near), mix(b, q, near));
      ctx.lineTo(mix(mix(c, a, near), e, near), mix(mix(d, b, near), g, near));
    }
  }
  const size = mix(1, 0.8, near);
  for (const [a, b] of grass) {
    ctx.moveTo(a, b);
    ctx.lineTo(a - 0.4 * size, b - 1.3 * size);
    ctx.moveTo(a + 0.5, b);
    ctx.lineTo(a + 0.5 + 0.5 * size, b - 1.1 * size);
  }
  ctx.stroke();
  const blades = Array.from({ length: 9 }, (_, j) => eye.see(1.3, 4 + 1.8 * j, 7 + 2.4 * j)).filter((seen) => seen);
  if (blades.length) {
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    for (const [i, [a, b]] of grass.entries()) {
      for (const [j, seen] of blades.entries()) {
        const [t, luck] = [spread(j), speck(i * 9 + j, seed + 17)];
        flick(ctx, a + 0.02 + 0.46 * t, b + 0.03 * luck, a + mix(-0.7, 1.3, t) + 0.3 * (luck - 0.5), b - (0.35 + 0.75 * luck) * seen, eye.px * 0.75, (t - 0.5) * 0.4);
      }
      if (blades[3]) lash(ctx, a - 0.2, b + 0.05, a + 1, b + 0.08, eye.px * 0.7 * blades[3], 0.04);
    }
    ctx.fill();
  }
  if (f.bears === 'tree') tree(ctx, { x: x + r * 0.9, y: y + r * 0.2, w: 11, seed, breed: f.breed }, { ...pal, land: pal.turf }, eye);
  else if (f.bears === 'stones') {
    ctx.beginPath();
    for (const [dx, tall] of CROWN) ctx.rect(x + dx - 0.7, y - h * 0.5 - tall, 1.4, tall);
    ctx.lineWidth = 0.42 * pen;
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = Math.min(1, 2 * (1 - near));
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, 2 * near);
    if (near) crown(ctx, x, y - h * 0.5, seed, near, pal, eye);
    ctx.globalAlpha = 1;
  }
}
