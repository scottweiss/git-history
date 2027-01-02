// What runs across the land: rivers, borders and roads.

import { AFIELD, YARD } from './beasts.js';
import { parts, tone } from './figures.js';
import { WITH, among, clad, dyed, stand, warmth } from './folk.js';
import { TAU, clamp, ease, mix } from './numbers.js';
import { channels, flick, lash, smooth, speck, spread, swell, trace } from './pen.js';
import { bridge } from './towns.js';

// A number from -1 to 1 that wavers as one goes along.
function waver(s, seed) {
  const i = Math.floor(s);
  return mix(speck(i, seed), speck(i + 1, seed), ease(s - i)) * 2 - 1;
}

// How far an edge strays from its line there. The closer one looks, the smaller
// are the steps that can be made out.
function ragged(s, seed, eye) {
  let sum = 0;
  for (let wide = 2.4, i = 0; wide > 0.1; wide /= 2, i++) {
    const seen = eye.see(wide, 5, 12);
    if (!seen) break;
    sum += seen * wide * waver(s / wide, seed + i * 7);
  }
  return sum;
}

// A line that has a width, such as a river or a road. A spot on it is told by how
// far down the line it is, and how far to the left of the middle.
const STEP = 0.5;
const BLOCK = 8; // it is looked through in pieces of this length
class Strip {
  constructor(line) {
    const far = [0];
    for (let i = 2; i < line.length; i += 2) far.push(far.at(-1) + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
    this.long = far.at(-1);
    this.n = Math.max(2, Math.ceil(this.long / STEP));
    this.step = this.long / this.n;
    const [x, y] = [new Float32Array(this.n + 1), new Float32Array(this.n + 1)];
    for (let i = 0, k = 1; i <= this.n; i++) {
      const s = i * this.step;
      while (k < far.length - 1 && far[k] < s) k++;
      const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1);
      x[i] = mix(line[2 * k - 2], line[2 * k], t);
      y[i] = mix(line[2 * k - 1], line[2 * k + 1], t);
    }
    Object.assign(this, { x, y });
    this.aim();
  }

  // Works out which way it goes at each step.
  aim() {
    const { x, y, n } = this;
    [this.dx, this.dy] = [new Float32Array(n + 1), new Float32Array(n + 1)];
    for (let i = 0; i <= n; i++) {
      const [a, b] = [Math.max(0, i - 2), Math.min(n, i + 2)];
      const long = Math.hypot(x[b] - x[a], y[b] - y[a]) || 1;
      this.dx[i] = (x[b] - x[a]) / long;
      this.dy[i] = (y[b] - y[a]) / long;
    }
  }

  // Lets the line stray to its side.
  stray(by) {
    const { x, y, dx, dy, n, step } = this;
    for (let i = 0; i <= n; i++) {
      const v = by(i * step);
      x[i] += dy[i] * v;
      y[i] -= dx[i] * v;
    }
    this.aim();
    return this;
  }

  // Where a spot is on the map. Past its ends the line goes straight on.
  at(s, v = 0) {
    const i = clamp(Math.floor(s / this.step), 0, this.n - 1);
    const t = s / this.step - i;
    const k = clamp(t, 0, 1);
    return [mix(this.x[i], this.x[i + 1], t) + mix(this.dy[i], this.dy[i + 1], k) * v, mix(this.y[i], this.y[i + 1], t) - mix(this.dx[i], this.dx[i + 1], k) * v];
  }

  // How far down the line a spot on the map is, and how far to the left of it.
  find(x, y, from = 0) {
    let [best, s] = [Infinity, 0];
    for (let i = clamp(Math.floor(from / this.step), 0, this.n); i <= this.n; i++) {
      const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
      if (d < best) [best, s] = [d, i * this.step];
    }
    let v = 0;
    for (let k = 0; k < 4; k++) {
      const [px, py] = this.at(s, v);
      const [dx, dy] = this.way(s);
      s += (x - px) * dx + (y - py) * dy;
      v += (x - px) * dy - (y - py) * dx;
    }
    return [s, v];
  }

  way(s) {
    const i = clamp(Math.round(s / this.step), 0, this.n);
    return [this.dx[i], this.dy[i]];
  }

  // From where to where it can be seen, with so much room around it.
  shown(eye, room) {
    const out = [];
    for (let a = 0; a < this.long; a += BLOCK) {
      const b = Math.min(this.long, a + BLOCK);
      const [x, y] = this.at((a + b) / 2);
      if (!eye.near(x, y, BLOCK * 0.6 + room)) continue;
      if (out.length && out.at(-1)[1] === a) out.at(-1)[1] = b;
      else out.push([a, b]);
    }
    return out;
  }

  // Adds the surface between two offsets to the path. It is round where the line
  // begins and at `end`, there as much as `round` says.
  band(ctx, from, to, gap, left, right, end = null, round = 1) {
    const first = Math.floor(from / gap);
    const n = Math.max(1, Math.ceil(to / gap) - first);
    const s = (i) => clamp((first + i) * gap, from, to);
    for (let i = 0; i <= n; i++) {
      const p = this.at(s(i), left(s(i)));
      if (i) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    }
    if (to === end) this.cap(ctx, to, left(to), right(to), round);
    for (let i = n; i >= 0; i--) {
      const p = this.at(s(i), right(s(i)));
      ctx.lineTo(p[0], p[1]);
    }
    if (end && !from) this.cap(ctx, 0, right(0), left(0), -1);
    ctx.closePath();
  }

  cap(ctx, s, a, b, way) {
    for (let i = 1; i < 6; i++) {
      const t = (i * Math.PI) / 6;
      ctx.lineTo(...this.at(s + (way * Math.sin(t) * Math.abs(a - b)) / 2, mix(a, b, (1 - Math.cos(t)) / 2)));
    }
  }

  // A stroke along the line, at an offset that may change.
  line(from, to, gap, side) {
    const n = Math.max(2, Math.ceil(Math.abs(to - from) / gap));
    const out = [];
    for (let i = 0; i <= n; i++) {
      const s = mix(from, to, i / n);
      out.push(...this.at(s, side(s)));
    }
    return out;
  }
}

// Calls for what lies along a line, one in every so many units, as long as any of
// it can be seen. Each has a number of its own.
function along(parts, every, reach, mark) {
  let last = -Infinity;
  for (const [from, to] of parts) {
    for (let i = Math.max(last + 1, Math.floor((from - reach) / every)); i <= (to + reach) / every; i++) {
      mark(i);
      last = i;
    }
  }
}

// How far apart small marks are when they stand so many pixels from each other,
// and how far those have grown that have just come up between the others.
function sown(eye, pixels) {
  const every = eye.gap(pixels);
  const young = ease(clamp(((every * eye.k) / pixels - 1) / 0.7, 0, 1));
  return [every, (i) => (i % 2 ? young : 1)];
}

// So many marks, the last of which has only grown in part.
function some(many, mark) {
  for (let i = 0; i < many; i++) mark(i, Math.min(1, many - i));
}

const beds = new WeakMap();
function bed(river) {
  if (beds.has(river)) return beds.get(river);
  const { line, size, hidden } = river;
  const seed = Math.round(line[0] * 3 + line[1] * 7);
  const strip = new Strip(smooth(line, 3));
  const n = size.length;
  // Wider the longer it is, and the more of them have joined.
  const half = (s) => {
    const t = clamp(s / strip.long, 0, 1);
    const i = clamp(t * (n - 1), 0, n - 1.001);
    return (0.5 + Math.min(1.6, ((t * (n - 1)) / n) * 1.3) + 0.5 * Math.sqrt(mix(size[Math.floor(i)], size[Math.floor(i) + 1], i % 1))) / 2;
  };
  strip.stray((s) => ease(clamp(Math.min(s, strip.long - s) / 9, 0, 1)) * (0.7 * waver(s / 8.7, seed) + 0.3 * waver(s / 3.9, seed + 1)));
  const out = { strip, half, seed, hidden, long: strip.long, stones: new Map() };
  beds.set(river, out);
  return out;
}

// What the rivers of a land have to do with each other and with its coast.
const courses = new WeakMap();
function course(world) {
  if (courses.has(world)) return courses.get(world);
  const all = world.rivers.map((r) => ({ ...bed(r), mouth: null, joins: [] }));
  for (const b of all) {
    b.mouth = outlet(b, world);
    b.end = b.long;
    if (b.mouth) continue;
    // It runs into another one, whose bank is open there.
    const [x, y] = b.strip.at(b.long);
    let best = null;
    for (const o of all) {
      if (o === b) continue;
      const [s, v] = o.strip.find(x, y);
      if (Math.abs(v) < 3 && (!best || Math.abs(v) < Math.abs(best.v))) best = { o, s, v };
    }
    if (!best) continue;
    const [px, py] = b.strip.at(b.long - 4);
    best.o.joins.push({ s: best.s, side: Math.sign(best.o.strip.find(px, py)[1]) || 1, room: b.half(b.long) + 0.7 });
    b.end = b.long - best.o.half(best.s);
  }
  courses.set(world, all);
  return all;
}

// Where a river reaches the coast, and the two spots where its banks turn into
// the shore. The land lies to the left of a coast, so on from there it is the
// left bank and back from there the right one.
const FLARE = 6; // from how far up the banks begin to open
const PLUME = 11; // and how far one can still tell its water from the sea
const BACK = 12;
const flare = (t) => 1 - Math.sqrt(1 - t ** 2.4);
const flareAt = (much) => (1 - (1 - much) ** 2) ** (1 / 2.4);
function outlet({ strip, half, long }, world) {
  const [ex, ey] = strip.at(long);
  let found = null;
  for (const line of world.coast) {
    for (let i = 2; i < line.length; i += 2) {
      if (Math.abs(line[i] - ex) > 18 || Math.abs(line[i + 1] - ey) > 18) continue;
      const [a, b] = [strip.find(line[i - 2], line[i - 1], long - 20), strip.find(line[i], line[i + 1], long - 20)];
      if (a[1] > 0 === b[1] > 0) continue;
      const s = mix(a[0], b[0], a[1] / (a[1] - b[1]));
      if (s > long - 20 && s < long + 4 && (!found || s < found.s)) found = { s, line, i };
    }
  }
  if (!found) return null;
  const { line, i, s } = found;
  const [thin, most] = [half(s) * 1.15, half(s) * 1.9 + 0.7];
  const n = line.length - 2;
  const turn = (way) => {
    const shore = [];
    for (let k = way > 0 ? i : i - 2, m = 0; m < 24 && !(shore.at(-1)?.v >= most); k = (k + way * 2 + n) % n, m++) {
      const [t, v] = strip.find(line[k], line[k + 1], s - 14);
      shore.push({ s: t, v: v * way, k });
    }
    // As far along the shore as a bank can bend without getting its feet wet.
    const dry = (to, m) => to.v > thin && shore.slice(0, m).every((o) => o.v < thin || (o.v < to.v && o.s > to.s - FLARE * (1 - flareAt((o.v - thin) / (to.v - thin)))));
    return shore.findLast(dry) ?? shore[0];
  };
  const [left, right] = [turn(1), turn(-1)];
  const [x, y] = strip.at(s);
  const [dx, dy] = strip.way(s);
  // Its water spreads in the sea as if it came from a spot some way back.
  const [bx, by] = [x - 3 * dx, y - 3 * dy];
  const side = ({ k }) => Math.atan2((line[k + 1] - by) * dx - (line[k] - bx) * dy, (line[k] - bx) * dx + (line[k + 1] - by) * dy);
  const open = new Set();
  for (let k = right.k; k !== left.k; k = (k + 2) % n) open.add(k);
  const near = [];
  for (const l of world.coast) {
    for (let k = 0; k < l.length - 2; k += 2) if (Math.hypot(l[k] - x, l[k + 1] - y) < PLUME + 9 && !(l === line && open.has(k))) near.push([l[k] - bx, l[k + 1] - by, l[k + 2] - bx, l[k + 3] - by]);
  }
  const root = [x - BACK * dx, y - BACK * dy];
  const wide = Math.max(...[left, right].map(({ k }) => Math.hypot(line[k] - root[0], line[k + 1] - root[1])));
  return { s, 1: left, [-1]: right, top: Math.min(left.s, right.s) - FLARE, x, y, root, wide, plume: plume(near, bx, by, Math.atan2(dy, dx), side(left), side(right)) };
}

// How far its water can be told from the sea: until it is lost, or up to a shore.
function plume(near, x, y, ahead, from, to) {
  const out = [];
  for (let i = 1; i < 40; i++) {
    const a = ahead + mix(from, to, i / 40);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let far = PLUME;
    for (const [ax, ay, bx, by] of near) {
      const [p, q] = [ay * c - ax * s, by * c - bx * s];
      if (p > 0 === q > 0) continue;
      const t = p / (p - q);
      const d = mix(ax, bx, t) * c + mix(ay, by, t) * s;
      if (d > 0) far = Math.min(far, d);
    }
    out.push(x + c * far, y + s * far);
  }
  return out;
}

// How far out its bank is on one side, 1 for the left and -1 for the right. At
// the mouth both banks open up.
function bank({ half, seed, mouth }, side, s, eye) {
  let v = half(s) * (1 + 0.2 * waver(s / 5.3, seed + side) + 0.16 * ragged(s, seed + 40 * side, eye));
  const open = mouth && eye.see(2.4, 5, 12);
  if (open) {
    const to = mouth[side];
    const t = clamp((s - to.s + FLARE) / FLARE, 0, 1);
    v = mix(v, to.v + Math.max(0, s - to.s) * 0.3, open * flare(t));
  }
  return side * v;
}

// How much of a bank there is. It is low where the river rises and where it meets
// the sea, and there is none where another river comes in.
function banked({ mouth, end, joins }, side, s) {
  let far = Math.min(s - 1, (mouth ? mouth[side].s : end) - s) / 4;
  for (const j of joins) if (j.side === side) far = Math.min(far, (Math.abs(s - j.s) - j.room) / 2);
  return clamp(far, 0, 1);
}

// How much it keeps the light from the water, which comes from the upper left.
function dark(b, side, s) {
  const [dx, dy] = b.strip.way(s);
  return banked(b, side, s) * ease(clamp(0.5 + 0.7 * side * (dx * 0.8 - dy * 0.6), 0, 1));
}

// Who is at the water is added to `later`, if there is one, and is drawn with that.
export function rivers(ctx, world, pal, eye, later) {
  const gap = eye.gap(3);
  const open = opened(eye);
  const all = (open ? course(world) : world.rivers.map(bed)).map((b) => ({ ...b, parts: b.strip.shown(eye, 3) })).filter((b) => b.parts.length);
  const pool = eye.see(2.4, 4, 12);
  // The edges of all of them first, so there is none where two flow together.
  for (const [out, color] of [[0.4125 * eye.pen, pal.ink], [0, pal.river]]) {
    ink(ctx, color, () => {
      for (const b of all) {
        const end = mix(b.long, b.mouth?.s ?? b.long - b.half(b.long), open);
        for (const [from, to] of b.parts) if (from < end) b.strip.band(ctx, from, Math.min(to, end), gap, (s) => bank(b, 1, s, eye) + out, (s) => bank(b, -1, s, eye) - out, end, b.mouth ? 1 - open : 1);
        if (pool && !b.hidden && !b.parts[0][0]) basin(ctx, b, pool, out);
      }
    });
  }
  if (!open) return;
  for (const b of all) water(ctx, { ...b, from: POOL[0], to: b.mouth?.top ?? b.end }, pal, eye, later);
  for (const b of all) if (!b.hidden && !b.parts[0][0]) spring(ctx, b, pal, eye);
}

// The pool in which a river rises.
const POOL = [1.35, 0.85];
function basin(ctx, { strip, seed }, grown, out) {
  const [x, y] = strip.at(0.3);
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = grown * (1 + 0.22 * waver(i / 4, seed + 5) + 0.08 * waver(i / 1.5, seed + 6));
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * (POOL[0] * r + out), y + Math.sin(a) * (POOL[1] * r + out));
  }
  ctx.closePath();
}

// It wells up between stones, and grass and fern stand around it.
function spring(ctx, { strip, seed }, pal, eye) {
  const seen = eye.see(2.4, 14, 26);
  if (!seen) return;
  const [x, y] = strip.at(0.3);
  const [dx, dy] = strip.way(1);
  const down = Math.atan2(dy, dx);
  ink(ctx, pal.water, () => {
    for (let i = 0; i < 5; i++) {
      const [r, cut, far] = [0.16 + 0.16 * i, speck(seed, i) * TAU, 1.4 + 2.6 * speck(i, seed)];
      const ring = [];
      for (let k = 0; k <= 10; k++) ring.push(x - 0.2 * dx + Math.cos(cut + (k / 10) * far) * POOL[0] * r, y - 0.2 * dy + Math.sin(cut + (k / 10) * far) * POOL[1] * r);
      swell(ctx, ring, eye.px * 0.9, { from: 0, taper: 0.9 });
    }
  }, 0.9 * seen);
  const list = [];
  for (let i = 0; i < 9; i++) {
    const a = down + Math.PI * (0.42 + (1.16 * (i + 0.4 * speck(seed, i + 10))) / 9);
    const k = speck(seed, i + 20);
    list.push({ x: x + Math.cos(a) * POOL[0] * (1.05 + 0.15 * k), y: y + Math.sin(a) * POOL[1] * (1.1 + 0.2 * k) + 0.12, w: 0.55 + 0.6 * k, seed: seed + i * 3 });
  }
  list.sort((p, q) => p.y - q.y);
  for (const o of list) rock(ctx, o, pal, eye, false, seen);
  ink(ctx, pal.ink, () => list.forEach((o, i) => i % 2 || blades(ctx, o.x + o.w * 0.5, o.y + 0.08, 0.45 + 0.3 * speck(seed, i + 30), 6, seed + i, eye)), seen);
}

// The last of a river, drawn over the coast so that no line runs across it.
const opened = (eye) => eye.see(2.4, 5, 8);
function mouths(ctx, world, pal, eye) {
  const seen = opened(eye);
  if (!seen) return;
  const gap = eye.gap(3);
  for (const b of course(world)) {
    if (!b.mouth) continue;
    const { strip, mouth } = b;
    const [left, right, from] = [mouth[1].s, mouth[-1].s, mouth.top];
    if (!eye.near(mouth.x, mouth.y, PLUME + 3)) continue;
    // Its water still shows for a while before it is lost in the sea.
    const [x, y] = mouth.root;
    const far = BACK + PLUME - 3;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, far);
    const sea = blend(pal.sea, pal.sheet, 0.36);
    const rim = Math.min(far - 1, mouth.wide + 0.3);
    for (const [r, tone, much] of [[BACK - 5, 0, 1], [BACK - 0.5, 0.62, 1], [rim, 0.8, 1], [mix(rim, far, 0.4), 0.9, 0.5], [far, 1, 0]]) fade.addColorStop(r / far, tint(blend(pal.river, sea, tone), much * seen));
    ctx.beginPath();
    trace(ctx, strip.line(from, left, gap, (s) => bank(b, 1, s, eye)));
    trace(ctx, mouth.plume, true);
    trace(ctx, strip.line(right, from, gap, (s) => bank(b, -1, s, eye)), true);
    ctx.closePath();
    ctx.fillStyle = fade;
    ctx.fill();
    // Its banks, heavier toward the coast.
    ink(ctx, pal.ink, () => {
      for (const side of [1, -1]) {
        const to = mouth[side].s;
        const edge = (s) => bank(b, side, s, eye);
        const thick = (s) => side * mix(0.41, 1.25, clamp((s - from) / (to - from), 0, 1) ** 2) * eye.pen;
        strip.band(ctx, from, to, gap, side > 0 ? (s) => edge(s) + thick(s) * 0.7 : (s) => edge(s) - thick(s) * 0.3, side > 0 ? (s) => edge(s) - thick(s) * 0.3 : (s) => edge(s) + thick(s) * 0.7);
      }
    }, seen);
    water(ctx, { ...b, parts: [[from, mouth.s + 5]], from, to: Math.min(left, right), sea: mouth.s + 3.5 }, pal, eye);
  }
}

// Colors as red, green and blue.
const rgb = (color) => (typeof color === 'string' ? channels(color) : color);
const blend = (a, b, t) => rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], t)));
const tint = (color, alpha) => `rgba(${rgb(color)}, ${alpha})`;

// Strokes that belong together are one path, as that is quicker.
function ink(ctx, color, draw, alpha = 1) {
  if (alpha < 0.03) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  draw();
  ctx.fill();
  ctx.globalAlpha = 1;
}

// All that can be seen of the water between `from` and `to`.
function water(ctx, b, pal, eye, later) {
  const near = eye.see(1.6, 6, 12);
  shade(ctx, b, pal, eye, near);
  current(ctx, b, pal, eye);
  glints(ctx, b, pal, eye);
  bars(ctx, b, pal, eye);
  brows(ctx, b, pal, eye);
  rocks(ctx, b, pal, eye);
  if (later) later.push(() => guests(ctx, b, pal, eye));
  else guests(ctx, b, pal, eye);
  grass(ctx, b, pal, eye);
  reeds(ctx, b, pal, eye);
}

// Darker under the banks that stand between it and the light.
function shade(ctx, b, pal, eye, near) {
  const { strip, seed, parts, half, from, to } = b;
  const gap = eye.gap(3);
  for (const [deep, much] of [[0.6, 0.16], [0.26, 0.3]]) {
    ink(ctx, pal.water, () => {
      for (const side of [1, -1]) {
        const edge = (s) => bank(b, side, s, eye);
        const inner = (s) => edge(s) - side * half(s) * deep * (0.1 + 1.1 * dark(b, side, s)) * (1 + 0.45 * waver(s / 1.9, seed + side + 9));
        for (const [a, c] of parts) if (c > from && a < to) strip.band(ctx, Math.max(a, from), Math.min(c, to), gap, side > 0 ? edge : inner, side > 0 ? inner : edge);
      }
    }, much * near);
  }
}

// Stones that lie in the water, by the stretch of the river they are in.
const REACH = 6;
function stonesIn(b, i) {
  const { strip, seed, half, long, stones } = b;
  if (stones.has(i)) return stones.get(i);
  const out = [];
  if (speck(i, seed + 80) < 0.42) {
    for (let j = 0; j < 1 + Math.floor(3 * speck(i, seed + 81)); j++) {
      const s = (i + 0.2 + 0.5 * speck(i, seed + 82)) * REACH + (j ? 1.6 * (speck(i + j * 9, seed + 83) - 0.4) : 0);
      if (s < 4 || s > long - 5) continue;
      const w = Math.min(half(s) * 0.8, (j ? 0.2 : 0.36) + 0.34 * speck(i + j * 9, seed + 86));
      // Not so close to a bank that its ripples run ashore.
      const [low, high] = [bank(b, -1, s, FAR) + w, bank(b, 1, s, FAR) - w];
      const v = low > high ? (low + high) / 2 : clamp(half(s) * (1.3 * speck(i, seed + 84) - 0.65 + (j ? 0.9 * (speck(i + j * 9, seed + 85) - 0.5) : 0)), low, high);
      const [x, y] = strip.at(s, v);
      out.push({ s, v, x, y, w, seed: Math.round(1e5 * speck(i, seed + 87 + j)) });
    }
  }
  stones.set(i, out.sort((p, q) => p.y - q.y));
  return out;
}

// Where the current that comes down at an offset goes, around the stones.
function parted(b, s, v) {
  for (let i = Math.floor(s / REACH) - 1; i <= s / REACH + 1; i++) {
    for (const o of stonesIn(b, i)) {
      const t = (s - o.s) / (o.w * (s > o.s ? 2.2 : 1));
      if (Math.abs(t) > 2.4) continue;
      const d = v - o.v;
      v = o.v + (d < 0 ? -1 : 1) * Math.sqrt(d * d + (0.62 * o.w * Math.exp(-t * t)) ** 2);
    }
  }
  return v;
}

function current(ctx, b, pal, eye) {
  const { strip, seed, parts, from: top, to: low, sea = low } = b;
  const gap = eye.gap(4);
  ink(ctx, pal.water, () => {
    for (let level = 0, every = 16; level < 4; level++, every /= 2) {
      const seen = eye.see(every, 56, 90);
      if (!seen) break;
      for (let j = 0; j < 3 + 2 * level; j++) {
        const lane = 0.06 + 0.88 * spread(j + (level ? 2 ** (level + 1) - 1 : 0));
        const flow = (s) => clamp(parted(b, s, mix(bank(b, -1, s, FAR), bank(b, 1, s, FAR), lane + 0.03 * waver(s / 2.6, seed + j))), bank(b, -1, s, eye) + 0.05, bank(b, 1, s, eye) - 0.05);
        along(parts, every, every, (i) => {
          const k = speck(i + 0.5 * j, seed + level * 100 + j);
          const from = (i + 0.35 * k) * every;
          const to = Math.min(sea, from + every * (0.35 + 0.6 * speck(j, i + seed + level)) * seen);
          // The current shows the most in the shade, and where it is quick.
          const deep = 0.45 + 0.5 * dark(b, lane > 0.5 ? 1 : -1, from) * Math.abs(lane - 0.5) * 2 + 0.4 * waver(from / 9, seed + 33);
          if (from < top || from > low || speck(i + j, seed + 70 + level) > deep) return;
          swell(ctx, strip.line(from, to, gap, flow), eye.px * (0.55 + 0.45 * k), { taper: 0.9, from: 0 });
        });
      }
    }
  });
}
const [FAR, NEAR] = [0, 1].map((all) => ({ see: () => all })); // eyes that see nothing small, or all of it

// Light on the water.
function glints(ctx, { strip, seed, parts, half, from, to }, pal, eye) {
  const seen = eye.see(0.8, 5, 12);
  if (!seen) return;
  ink(ctx, pal.land, () => along(parts, 1.1, 1, (i) => {
    const s = (i + speck(i, seed + 60)) * 1.1;
    if (waver(s / 6, seed + 61) < 0 || s < from || s > to) return;
    const [x, y] = strip.at(s, (speck(seed + 62, i) - 0.5) * half(s));
    const w = 0.2 + 0.5 * speck(i, seed + 63);
    lash(ctx, x - w * seen, y, x + w * seen, y, 0.03 + 0.03 * speck(i, 64), 0.05);
  }), 0.6 * seen);
}

// Gravel that the river leaves on the inside of a bend, and the beds of reeds
// on our side of it.
function barAt({ strip, seed }, i) {
  const k = speck(i, seed + 90);
  if (k > 0.7) return null;
  const from = (i + 0.4 * speck(i, seed + 91)) * 15;
  const to = from + 4 + 5 * speck(i, seed + 92);
  const [[ax, ay], [bx, by]] = [strip.way(from - 2), strip.way(to + 2)];
  const turn = ax * by - ay * bx;
  return { from, to, side: Math.abs(turn) > 0.12 ? -Math.sign(turn) : k < 0.35 ? 1 : -1 };
}

function reedsAt({ strip, seed }, i) {
  if (speck(i, seed + 110) > 0.6) return null;
  const from = (i + 0.4 * speck(i, seed + 111)) * 13;
  const to = from + 2 + 5 * speck(i, seed + 112);
  return { from, to, side: ours(strip, (from + to) / 2) };
}

// The side of a river that is lower on the map.
const ours = (strip, s) => (strip.way(s)[0] > 0 ? -1 : 1);

function bars(ctx, b, pal, eye) {
  const { strip, seed, parts, half, from: top, to: end } = b;
  const seen = eye.see(5, 20, 36);
  if (!seen) return;
  const gap = eye.gap(3);
  along(parts, 15, 8, (i) => {
    const { from, to, side } = barAt(b, i) ?? {};
    if (!side || from < top + 4 || to > end || [from, (from + to) / 2, to].some((s) => banked(b, side, s) < 0.5)) return;
    const high = (s) => half(s) * (0.4 + 0.45 * speck(i, seed + 93)) * Math.max(0, Math.sin((Math.PI * (s - from)) / (to - from))) ** 0.8 * (1 + 0.25 * waver(s / 1.1, seed + 94) + 0.3 * ragged(s, seed + 95, eye));
    const edge = (s) => bank(b, side, s, eye) + side * 0.12;
    const shore = (s) => bank(b, side, s, eye) - side * high(s);
    // It goes on under water for a bit, where the river is shallow and light.
    const low = (s) => shore(s) - side * high(s) * (0.45 + 0.2 * waver(s / 0.9, seed + 98));
    ink(ctx, pal.land, () => strip.band(ctx, from, to, gap, side > 0 ? shore : low, side > 0 ? low : shore), 0.2 * seen);
    ink(ctx, pal.water, () => {
      const many = 9 * (to - from) * eye.see(0.2, 2.5, 6);
      for (let n = 0; n < many; n++) {
        const s = from + 0.3 + (to - from - 0.6) * spread(n);
        const [x, y] = strip.at(s, mix(shore(s), low(s), 0.2 + 1.3 * speck(n, seed + i + 99)));
        const r = 0.05 + 0.07 * speck(seed + i + 100, n);
        lash(ctx, x - r, y, x + r, y, eye.px * 0.9, 0.5);
      }
    }, 0.8 * seen);
    ink(ctx, pal.land, () => strip.band(ctx, from, to, gap, side > 0 ? edge : shore, side > 0 ? shore : edge), seen);
    // Wet sand along the water, and pebbles.
    ink(ctx, pal.soft, () => {
      swell(ctx, strip.line(from + 0.2, to - 0.2, gap, shore), 0.42 * eye.pen, { taper: 0.5 });
      const many = 40 * (to - from) * eye.see(0.16, 0.7, 4);
      for (let n = 0; n < many; n++) {
        const s = from + 0.3 + (to - from - 0.6) * spread(n);
        const u = speck(n, seed + i + 96) ** 1.4;
        const [x, y] = strip.at(s, shore(s) + side * high(s) * (0.08 + 1.1 * u));
        const r = 0.035 + 0.075 * speck(seed + i + 97, n) ** 2;
        lash(ctx, x - r, y, x + r, y, eye.px * 0.8, 0.5);
        if (r > 0.06) lash(ctx, x + r, y, x - r * 0.7, y, eye.px * 0.9, 0.35);
      }
    }, 0.9 * seen);
  });
}

// The banks: their brow, and what one sees of the earth below it.
function brows(ctx, b, pal, eye) {
  const { strip, seed, parts, from: top, to: low } = b;
  const seen = eye.see(0.4, 2, 4.5);
  if (!seen) return;
  const gap = eye.gap(3);
  const [every, grown] = sown(eye, 2.4);
  const drop = (side, s) => 0.55 * dark(b, side, s) ** 2 * (0.75 + 0.35 * waver(s / 2.7, seed + side * 3));
  ink(ctx, pal.ink, () => {
    for (const side of [1, -1]) {
      along(parts, every, 1, (i) => {
        const s = i * every;
        const k = speck(s, seed + side * 5);
        if (s < top || s > low || k > 0.45 + 0.5 * waver(s / 2.2, seed + side * 8) + 0.3 * dark(b, side, s) || banked(b, side, s) < 0.2) return;
        const high = drop(side, s);
        if (high < 0.12 || !grown(i)) return;
        const v = bank(b, side, s, eye);
        const [ax, ay] = strip.at(s + 0.1 * (k - 0.5), v + side * high);
        const [bx, by] = strip.at(s, v + side * high * mix(1, 0.1 + 0.6 * k, grown(i)));
        flick(ctx, ax, ay, bx, by, eye.px * 0.9);
      });
      along(parts, 3.2, 4, (i) => {
        const from = (i + 0.3 * speck(i, seed + side * 17)) * 3.2;
        const to = from + 3.2 * (0.55 + 0.6 * speck(seed + side * 18, i));
        if (from < top || from > low || banked(b, side, from) < 0.3 || banked(b, side, to) < 0.3) return;
        swell(ctx, strip.line(from, Math.min(to, low), gap, (s) => bank(b, side, s, eye) + side * Math.max(0.05, drop(side, s))), 0.62 * eye.pen, { from: 0, taper: 0.8 });
      });
    }
  }, seen);
}

function rocks(ctx, b, pal, eye) {
  if (!eye.see(0.7, 3, 6)) return;
  along(b.parts, REACH, 2, (i) => {
    for (const o of stonesIn(b, i)) if (o.s > b.from && o.s < b.to) rock(ctx, o, pal, eye);
  });
}

// A stone with a side in the light and one in the shade. No two are alike.
function rock(ctx, { x, y, w, seed }, pal, eye, wet = true, much = 1) {
  const seen = much * eye.see(w, 3, 6);
  if (!seen || !eye.near(x, y, w * 2)) return;
  const k = (i, low, high) => mix(low, high, speck(seed, i));
  const h = w * k(1, 0.3, wet ? 0.5 : 0.66);
  const at = (u, v) => [x + (u * w) / 2, y - v * h];
  const peak = k(2, -0.55, 0.35);
  const top = at(peak, 1);
  const edge = smooth([...at(-1, 0), ...at(k(3, -1.04, -0.8), k(4, 0.22, 0.6)), ...at(mix(-0.9, peak, k(5, 0.35, 0.7)), k(6, 0.6, 0.98)), ...top, ...at(mix(peak, 1, k(7, 0.3, 0.6)), k(8, 0.55, 0.96)), ...at(k(9, 0.78, 1.04), k(10, 0.2, 0.55)), ...at(1, 0)]);
  const ridge = [...top, ...at(peak + k(11, 0.02, 0.3), 0.55), ...at(peak + k(12, 0.1, 0.42), -0.05)];
  ink(ctx, pal.land, () => trace(ctx, [...edge, ...at(0.5, -0.14), ...at(-0.6, -0.12)]), seen);
  ink(ctx, pal.shade, () => trace(ctx, [...ridge, ...at(1, 0), ...edge.slice(edge.length * 0.58).reduce((out, v, i, all) => (i % 2 ? out : [...out, all[all.length - 2 - i], all[all.length - 1 - i]]), [])]), seen);
  ink(ctx, wet ? pal.water : pal.ink, () => some(wet ? 2 + 2 * eye.see(w, 12, 24) : 1, (i, grown) => {
    const far = 0.58 + 0.2 * i;
    lash(ctx, x - w * far * k(20 + i, 0.8, 1.1), y + h * 0.13 * (i + 0.4), x + w * far * k(30 + i, 0.8, 1.2), y + h * 0.13 * (i + 0.3), eye.px * 0.7 * grown, -0.07);
  }), seen);
  ink(ctx, pal.ink, () => {
    const cut = 2 * Math.round(edge.length * 0.27);
    swell(ctx, edge.slice(0, cut + 2), 0.42 * eye.pen, { taper: 0.5 });
    swell(ctx, edge.slice(cut), 0.72 * eye.pen, { taper: 0.6 });
    swell(ctx, ridge, 0.4 * eye.pen * eye.see(w, 7, 12), { from: 0.4, taper: 0.9 });
    // Its dark side, and now and then a crack in the other.
    some(1 + 7 * eye.see(w, 8, 26), (i, grown) => {
      const t = 0.12 + 0.8 * spread(i);
      const [u, v] = [mix(peak + 0.14, 0.98, t), mix(0.86, 0.3, t * t)];
      flick(ctx, ...at(u, v * k(i + 40, 0.75, 1)), ...at(u - 0.02 + 0.1 * t, v * k(i + 50, 0.05, 0.4)), eye.px * 0.8 * grown, -0.1);
    });
    if (speck(seed, 60) < 0.5) flick(ctx, ...at(peak - 0.3, 0.84), ...at(peak - k(61, 0.3, 0.6), 0.3), 0.4 * eye.pen * eye.see(w, 14, 22), 0.2);
  }, seen);
}

// Grass on the banks.
function grass(ctx, b, pal, eye) {
  const { strip, seed, parts, from: top, to: low } = b;
  const seen = eye.see(0.45, 5, 9);
  if (!seen) return;
  ink(ctx, pal.ink, () => {
    for (const side of [1, -1]) {
      along(parts, 0.9, 1, (i) => {
        const s = (i + 0.8 * speck(i, seed + side * 21)) * 0.9;
        if (s < top || s > low || speck(i, seed + side * 22) > 0.35 + 0.65 * waver(s / 4.6, seed + side * 23) || banked(b, side, s) < 0.1) return;
        const k = speck(i, seed + side * 24);
        const [x, y] = strip.at(s, bank(b, side, s, eye) + side * (0.08 + 0.5 * dark(b, side, s) * k));
        blades(ctx, x, y, (0.28 + 0.4 * k) * seen, 6 + 5 * eye.see(0.4, 8, 16), seed + i * 3 + side, eye);
      });
    }
  });
}

// Reeds, on our side of the water.
function reeds(ctx, b, pal, eye) {
  const { strip, seed, parts, from: top, to: low } = b;
  const seen = eye.see(1.2, 6, 15);
  if (!seen) return;
  ink(ctx, pal.ink, () => along(parts, 13, 7, (i) => {
    const { from, to, side } = reedsAt(b, i) ?? {};
    if (!side || from < top + 3 || to > low || [from, (from + to) / 2, to].some((s) => banked(b, side, s) < 0.3)) return;
    const many = 9 * (to - from);
    for (let n = 0; n < many; n++) {
      const t = (n * 0.618 + speck(i, seed + 113)) % 1;
      const s = from + (to - from) * t;
      const k = speck(n, seed + i * 5 + 114);
      const [x, y] = strip.at(s, bank(b, side, s, eye) - side * (0.42 * k * Math.sin(Math.PI * t) - 0.08));
      reed(ctx, x, y, (0.7 + 0.75 * speck(n, seed + i * 5 + 115)) * (0.55 + 0.45 * Math.sin(Math.PI * t)) * seen, k, eye);
    }
  }));
}

// Blades of grass from one root, some of them bent over.
function blades(ctx, x, y, h, many, seed, eye) {
  some(many, (i, grown) => {
    const [side, k] = [spread(i) * 2 - 1, speck(seed, i)];
    const a = side * 0.95 + 0.1 + (k - 0.5) * 0.5;
    const long = h * (1.05 - 0.4 * side * side) * (0.55 + 0.6 * speck(i, seed)) * grown;
    const foot = x + side * h * 0.3;
    flick(ctx, foot, y - 0.1 * h * side * side, foot + Math.sin(a) * long, y - Math.cos(a) * long, 0.4 * eye.pen, side * 0.3 + 0.05);
  });
}

// A reed, with its leaves and often with a brown head.
function reed(ctx, x, y, h, k, eye) {
  const lean = (k - 0.42) * 0.36;
  const [tx, ty] = [x + lean * h, y - h];
  flick(ctx, x, y, tx, ty, 0.45 * eye.pen, 0.05 * lean);
  const way = k < 0.5 ? -1 : 1;
  flick(ctx, x + lean * h * 0.12, y - h * 0.12, x + (lean * 0.5 + 0.2 * way) * h, y - h * (0.55 + 0.25 * k), 0.5 * eye.pen, 0.16 * way);
  if ((k * 7) % 1 < 0.45) flick(ctx, x + lean * h * 0.3, y - h * 0.3, x + (lean * 0.6 - 0.24 * way) * h, y - h * (0.8 - 0.2 * k), 0.4 * eye.pen, -0.2 * way);
  if ((k * 13) % 1 < 0.4) lash(ctx, x + lean * h * 0.74, y - h * 0.74, x + lean * h * 0.95, y - h * 0.95, Math.max(0.045, eye.px * 0.6), 0);
}

// Now and then there is somebody at the water, or in it.
const GUESTS = [shoal, ducks, heron, skiff, lilies, washing];
function guests(ctx, b, pal, eye) {
  if (!eye.see(1.9, 9, 15)) return;
  const { strip, seed, half } = b;
  along(b.parts, 26, 4, (i) => {
    if (speck(i, seed + 130) > 0.85) return;
    const s = (i + 0.2 + 0.6 * speck(i, seed + 131)) * 26;
    const side = ours(strip, s);
    const taken = [barAt(b, Math.floor(s / 15)), barAt(b, Math.floor(s / 15) - 1), reedsAt(b, Math.floor(s / 13)), reedsAt(b, Math.floor(s / 13) - 1)].some((o) => o?.side === side && s > o.from - 1.2 && s < o.to + 1.2);
    const rocky = [-1, 0, 1].some((d) => stonesIn(b, Math.floor(s / REACH) + d).some((o) => Math.abs(o.s - s) < 1.4));
    if (taken || rocky || s < b.from + 4 || s > b.to - 2 || half(s) < 0.75) return;
    const guest = GUESTS[(i + seed) % GUESTS.length];
    guest(ctx, { ...b, s, side, id: Math.round(speck(i, seed + 133) * 1e5) }, pal, eye);
  });
}

// Turns the points of a small drawing into those on the map.
const put = (x, y, size, way, points) => points.map((v, i) => (i % 2 ? y - v * size : x + v * size * way));

// Fish that stand in the current, their heads against it.
function shoal(ctx, { strip, half, s, id }, pal, eye) {
  const seen = eye.see(0.5, 7, 12);
  if (!seen) return;
  ink(ctx, pal.water, () => {
    for (let i = 0; i < 3 + 3 * speck(id, 1); i++) {
      const [u, v, w] = [s + 2.2 * (speck(id, 10 + i) - 0.5), half(s) * 1.1 * (speck(id, 20 + i) - 0.5), 0.3 + 0.22 * speck(id, 30 + i)];
      const [[x, y], [dx, dy]] = [strip.at(u, v), strip.way(u)];
      const [tx, ty] = [x + dx * w * 0.6, y + dy * w * 0.6];
      lash(ctx, x - dx * w * 0.5, y - dy * w * 0.5, tx, ty, w * 0.22, 0.12 * (speck(id, 40 + i) - 0.5));
      for (const k of [-1, 1]) flick(ctx, tx - dx * w * 0.12, ty - dy * w * 0.12, tx + (dx * 0.24 - dy * 0.16 * k) * w, ty + (dy * 0.24 + dx * 0.16 * k) * w, w * 0.09);
    }
  }, 0.95 * seen);
}

// A duck and her young, who follow her in a line.
function ducks(ctx, { strip, half, s, id }, pal, eye) {
  const many = 1 + Math.round(5 * speck(id, 1));
  const way = strip.way(s)[0] > 0 ? -1 : 1;
  for (let i = many; i >= 0; i--) {
    const w = i ? 0.22 : 0.52;
    const [x, y] = strip.at(s + (i ? 0.45 + 0.3 * i : 0), half(s) * (0.25 * waver(i * 0.8, id)));
    duck(ctx, x, y, w, way, !i, pal, eye);
  }
}

function duck(ctx, x, y, w, way, old, pal, eye) {
  const seen = eye.see(w, 5, 9);
  if (!seen || stand(ctx, old ? YARD.duck : AFIELD.duckling, x, y, pal, eye, { size: old ? 1 : 0.9, turn: way, wide: 0 })) return;
  ink(ctx, pal.water, () => {
    for (const k of [0, 1]) lash(ctx, x + way * w * 0.35, y + w * 0.03, x - way * w * (0.8 + 0.4 * k), y + w * (0.1 + 0.16 * k), eye.px * 0.7, 0.05 * way);
  }, seen);
  const body = smooth(put(x, y, w, way, [-0.5, 0.2, -0.56, 0.36, -0.3, 0.27, 0.02, 0.32, 0.16, 0.28, 0.17, 0.5, 0.2, 0.62, 0.32, 0.66, 0.43, 0.58, 0.43, 0.46, 0.36, 0.38, 0.4, 0.2, 0.3, 0.03, -0.32, 0.02, -0.5, 0.2]));
  ink(ctx, old ? pal.card : pal.land, () => trace(ctx, body), seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, body, 0.4 * eye.pen, { taper: 0.4 });
    flick(ctx, ...put(x, y, w, way, [0.42, 0.55, 0.62, 0.48]), w * 0.08);
  }, seen);
  if (old) ink(ctx, pal.ink, () => {
    for (let i = 0; i < 4; i++) flick(ctx, ...put(x, y, w, way, [0.05 - 0.1 * i, 0.24 - 0.02 * i, -0.18 - 0.1 * i, 0.14 + 0.03 * i]), 0.4 * eye.pen, 0.15 * way);
    trace(ctx, smooth(put(x, y, w, way, [0.18, 0.46, 0.2, 0.62, 0.32, 0.66, 0.43, 0.58, 0.42, 0.48])));
  }, eye.see(w, 9, 16));
}

// A heron, who stands in the shallows and waits.
function heron(ctx, b, pal, eye) {
  const { strip, s, side, half, id } = b;
  const seen = eye.see(1.2, 9, 15);
  if (!seen) return;
  const [x, y] = strip.at(s, side * half(s) * 0.62);
  const way = speck(id, 1) < 0.5 ? 1 : -1;
  if (stand(ctx, AFIELD.heron, x, y, pal, eye, { size: 1.15, turn: way, wide: 0 })) return;
  const at = (...points) => put(x, y, 1.25, way, points);
  ink(ctx, pal.water, () => {
    for (const k of [0, 1]) lash(ctx, ...at(-0.16 - 0.1 * k, -0.02 - 0.05 * k, 0.2 + 0.1 * k, -0.02 - 0.05 * k), eye.px * 0.7, -0.08);
  }, seen);
  const body = smooth(at(0.14, 0.62, 0.06, 0.7, -0.1, 0.63, -0.4, 0.36, -0.2, 0.4, 0, 0.44, 0.12, 0.52, 0.14, 0.62));
  ink(ctx, pal.card, () => trace(ctx, body), seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, body, 0.5 * eye.pen, { taper: 0.4 });
    swell(ctx, smooth(at(0.1, 0.62, 0.21, 0.69, 0.13, 0.78, 0.07, 0.86, 0.15, 0.95), 2), Math.max(0.055, eye.px * 1.1), { from: 0, taper: 0.45 });
    lash(ctx, ...at(0.05, 0.95, 0.27, 0.94), 0.045);
    flick(ctx, ...at(0.22, 0.945, 0.48, 0.87), 0.045);
    flick(ctx, ...at(0.13, 0.965, -0.1, 0.9), 0.4 * eye.pen, 0.1 * way);
    for (const [ax, ay, bx, by] of [[-0.02, 0.46, 0.03, 0.22], [0.03, 0.22, 0, 0], [0.05, 0.48, 0.1, 0.24], [0.1, 0.24, 0.1, 0]]) flick(ctx, ...at(ax, ay, bx, by), 0.5 * eye.pen);
    some(3 + 3 * eye.see(1.2, 18, 36), (i, grown) => flick(ctx, ...at(0.04 - 0.07 * i, 0.6 - 0.04 * i, -0.14 - 0.06 * i, 0.46 - 0.025 * i), 0.4 * eye.pen * grown, 0.1 * way));
  }, seen);
}

// A small boat, tied to a post on the bank.
function skiff(ctx, b, pal, eye) {
  const { strip, s, side, half } = b;
  const seen = eye.see(1.9, 9, 15);
  if (!seen) return;
  const [x, y] = strip.at(s, side * half(s) * 0.3);
  const [px, py] = strip.at(s - 1.5, bank(b, side, s - 1.5, eye) + side * 0.25);
  const way = px < x ? -1 : 1;
  const at = (...points) => put(x, y, 1.05, way, points);
  const rim = smooth(at(-0.86, 0.3, -0.5, 0.36, 0.3, 0.38, 1, 0.48, 0.42, 0.22, -0.4, 0.16, -0.86, 0.3));
  const hull = [...smooth(at(1, 0.48, 0.42, 0.22, -0.4, 0.16, -0.86, 0.3)), ...smooth(at(-0.86, 0.3, -0.78, 0.04, -0.4, -0.02, 0.4, 0, 0.8, 0.14, 1, 0.48))];
  ink(ctx, pal.water, () => {
    for (const k of [0, 1]) lash(ctx, ...at(-0.8 - 0.1 * k, -0.02 - 0.08 * k, 0.8 + 0.1 * k, -0.02 - 0.08 * k), eye.px * 0.8, -0.06 * way);
  }, seen);
  ink(ctx, dyed(pal.land, 'pale', warmth(eye, 1.9), pal), () => {
    trace(ctx, hull);
    trace(ctx, rim);
  }, seen);
  ink(ctx, pal.shade, () => {
    trace(ctx, rim);
    trace(ctx, rim);
    trace(ctx, hull);
  }, seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, rim, 0.5 * eye.pen, { taper: 0.3 });
    swell(ctx, smooth(at(-0.86, 0.3, -0.78, 0.04, -0.4, -0.02, 0.4, 0, 0.8, 0.14, 1, 0.48)), 0.85 * eye.pen, { taper: 0.5 });
    lash(ctx, ...at(-0.78, 0.17, 0.86, 0.3), 0.35 * eye.pen, -0.07 * way);
    for (const u of [-0.3, 0.32]) lash(ctx, ...at(u - 0.04, 0.17, u + 0.02, 0.37), Math.max(0.05, eye.px));
    flick(ctx, ...at(-0.5, 0.42, 0.62, 0.2), 0.6 * eye.pen); // the oar
    flick(ctx, px, py + 0.05, px + 0.03, py - 0.6, 0.11);
    swell(ctx, smooth([px, py - 0.45, (px + at(1, 0.4)[0]) / 2, Math.max(py, at(1, 0.4)[1]) - 0.1, ...at(0.97, 0.44)], 2), 0.35 * eye.pen, { taper: 0.2 });
  }, seen);
}

// Water lilies where the river is slow.
function lilies(ctx, b, pal, eye) {
  const { strip, s, side, half, id } = b;
  const seen = eye.see(0.3, 5, 9);
  if (!seen) return;
  const list = [];
  for (let i = 0; i < 9; i++) list.push([...strip.at(s + 3.4 * (speck(id, i) - 0.5), side * half(s) * (0.12 + 0.5 * speck(id, i + 10))), 0.13 + 0.12 * speck(id, i + 20), speck(id, i + 30)]);
  list.sort((p, q) => p[1] - q[1]);
  for (const [x, y, r, k] of list) {
    const leaf = [];
    for (let i = 0; i <= 12; i++) leaf.push(x + Math.cos(0.3 + k * 5 + (i / 12) * 5.7) * r, y + Math.sin(0.3 + k * 5 + (i / 12) * 5.7) * r * 0.5);
    leaf.push(x, y);
    const green = warmth(eye);
    ink(ctx, dyed(pal.land, 'moss', green, pal), () => trace(ctx, leaf), (0.5 + 0.5 * green) * seen);
    ink(ctx, pal.ink, () => {
      swell(ctx, [...leaf, leaf[0], leaf[1]], 0.35 * eye.pen, { taper: 0.3 });
      if (k < 0.35) for (let i = 0; i < 5; i++) lash(ctx, x, y - r * 0.1, x + (i - 2) * r * 0.32, y - r * (0.95 - 0.12 * (i - 2) ** 2), r * (0.1 + 0.16 * green), 0.1 * (i - 2));
    }, seen);
    if (k < 0.35 && green) ink(ctx, tone('linen', pal), () => {
      for (let i = 0; i < 5; i++) lash(ctx, x, y - r * 0.16, x + (i - 2) * r * 0.3, y - r * (0.9 - 0.12 * (i - 2) ** 2), r * 0.15, 0.1 * (i - 2));
    }, green);
  }
}

// Somebody who washes her linen, with a basket beside her.
const KNEELS = { hip: [-0.6, -1.5], tilt: 0.95, nod: -0.36, feet: [[-2.3, 0], [-1.7, 0]], hands: [[1.75, -1.68], [2.4, -0.8]] };
const WRUNG = [
  ['linen', [-6.5, -1.2, -6.2, -2.1, -5.5, -2.0, -5.1, -2.4, -4.4, -2.0, -4.2, -1.2], [[-6.0, -1.9, -5.6, -1.4], [-5.0, -2.2, -4.9, -1.5]]],
  ['pale', [-6.8, -1.5, -6.8, -1.5, -3.9, -1.5, -3.9, -1.5, -4.2, 0, -4.4, 0.2, -6.3, 0.2, -6.5, 0], [[-6.7, -1.1, -5.3, -1.0, -4.0, -1.1], [-6.6, -0.6, -5.3, -0.5, -4.1, -0.6], [-6.1, -1.46, -5.9, 0.16], [-5.35, -1.46, -5.35, 0.16], [-4.6, -1.46, -4.8, 0.16]]],
];
const WASHES = among(...[[{ over: 'scarf' }, 'madder'], [{ skin: 1 }, 'woad'], [{ over: 'scarf', skin: 4 }, 'moss']].map(([who, cloth]) => clad({ hat: 'bare', gown: true, sleeves: 'card', ...who }, cloth, KNEELS)));
const atWater = (ctx, seed, pal, eye) => {
  parts(ctx, WRUNG, '', pal, eye, { size: 4, width: 0.42 });
  WASHES(ctx, seed, pal, eye);
  parts(ctx, [['linen', [1.56, -1.96, 2.1, -1.7, 2.5, -0.9, 3.2, -0.4, 4.0, -0.2, 4.6, 0.3, 5.5, 0.5, 5.9, 1.0, 5.1, 1.16, 4.4, 0.9, 3.7, 1.1, 3.0, 0.6, 2.5, 0.1, 2.0, -0.8], [[1.9, -1.6, 2.5, -0.3, 3.4, 0.4], [2.5, -0.7, 3.3, 0.1, 4.2, 0.4], [3.9, 0, 4.7, 0.7, 5.5, 0.9]]]], '', pal, eye, { size: 4, width: 0.42 });
  parts(ctx, [['', [[2.7, 1.3, 4.2, 1.64, 6.3, 1.3], [3.5, 1.9, 4.9, 2.1, 6.8, 1.7], [6.2, 0.6, 6.8, 0.8, 7.2, 1.1]]]], '', pal, eye, { size: 4 });
};
function washing(ctx, b, pal, eye) {
  const { strip, s, side } = b;
  const seen = eye.see(0.9, 8, 14);
  if (!seen) return;
  const [x, y] = strip.at(s, bank(b, side, s, eye) + side * 0.12);
  const way = side * strip.way(s)[1] < 0 ? 1 : -1; // toward the water
  if (stand(ctx, atWater, x, y, pal, eye, { size: 1.05, turn: way, wide: 0 })) return;
  const at = (...points) => put(x, y, 1, way, points);
  const skirt = smooth(at(-0.52, -0.06, -0.46, 0.14, -0.26, 0.3, -0.12, 0.26, 0.04, 0.12, 0.08, -0.06));
  const back = smooth(at(-0.28, 0.26, -0.24, 0.5, -0.06, 0.64, 0.06, 0.6, 0.02, 0.46, -0.1, 0.24));
  const basket = at(-1.02, 0.18, -0.6, 0.18, -0.66, -0.06, -0.96, -0.06);
  ink(ctx, pal.land, () => [skirt, back, basket].forEach((l) => trace(ctx, l)), seen);
  ink(ctx, pal.red, () => trace(ctx, skirt), 0.55 * seen);
  ink(ctx, pal.ink, () => {
    for (const l of [skirt, back, [...basket, basket[0], basket[1]]]) swell(ctx, l, 0.5 * eye.pen, { taper: 0.3 });
    for (let i = 0; i < 4; i++) flick(ctx, ...at(-0.22 + 0.05 * i, 0.22 - 0.03 * i, -0.4 + 0.15 * i, -0.04), 0.35 * eye.pen);
    for (const k of [0, 0.08]) flick(ctx, ...at(0.02 + k, 0.56, 0.36 + k, 0.1), 0.06, 0.08 * way); // both arms
    for (let i = 1; i < 6; i++) flick(ctx, ...at(-1.02 + 0.07 * i, 0.17, -0.98 + 0.055 * i, -0.05), 0.3 * eye.pen);
    lash(ctx, ...at(-1.02, 0.09, -0.62, 0.09), 0.3 * eye.pen);
  }, seen);
  const head = [];
  for (let i = 0; i <= 10; i++) head.push(...at(0.1 + 0.1 * Math.cos((i / 10) * TAU), 0.72 + 0.12 * Math.sin((i / 10) * TAU)));
  ink(ctx, pal.card, () => {
    trace(ctx, head);
    trace(ctx, smooth(at(-1, 0.18, -0.9, 0.32, -0.76, 0.27, -0.66, 0.32, -0.62, 0.18)));
    trace(ctx, smooth(at(0.3, 0.16, 0.42, 0.14, 0.62, -0.06, 0.72, -0.2, 0.5, -0.16, 0.36, 0)));
  }, seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, head, 0.45 * eye.pen, { taper: 0.3 });
    trace(ctx, smooth(at(0.06, 0.6, -0.02, 0.72, 0.02, 0.84, 0.12, 0.86, 0.08, 0.74, 0.12, 0.64)));
    swell(ctx, smooth(at(-1, 0.18, -0.9, 0.32, -0.76, 0.27, -0.66, 0.32, -0.62, 0.18)), 0.35 * eye.pen, { taper: 0.3 });
    swell(ctx, smooth(at(0.36, 0.13, 0.46, 0.12, 0.62, -0.06, 0.72, -0.2)), 0.35 * eye.pen, { taper: 0.3 });
  }, seen);
}

// Whether a spot lies in a river, or less than so far from it.
const wet = new WeakMap();
function inRiver(world) {
  if (wet.has(world)) return wet.get(world);
  const cells = new Map();
  const key = (x, y) => Math.floor(x / 6) * 9973 + Math.floor(y / 6);
  for (const { strip, half } of world.rivers.map(bed)) {
    for (let s = 0; s <= strip.long; s += 1) {
      const [x, y] = strip.at(s);
      const k = key(x, y);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push([x, y, half(s)]);
    }
  }
  const test = (x, y, room = 0) => {
    for (const ox of [-6, 0, 6]) {
      for (const oy of [-6, 0, 6]) if (cells.get(key(x + ox, y + oy))?.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + room)) return true;
    }
    return false;
  };
  wet.set(world, test);
  return test;
}

const marches = new WeakMap();
function march(line) {
  if (!marches.has(line)) marches.set(line, { strip: new Strip(line), seed: Math.round((line[0] + 3 * line.at(-2)) * 5 + (line[1] + 5 * line.at(-1)) * 3) });
  return marches.get(line);
}

// From afar dots and dashes grow with the land. From so many pixels to a unit on
// they stay as large as they are, and new ones come up between them: at each step
// there are twice as many as at the one before.
const CLOSE = 2;
function steps(eye) {
  const nearer = Math.log2(eye.k / CLOSE);
  return { nearer, unit: 2 ** -Math.floor(nearer), next: ease(nearer % 1) };
}

// One dash of a line, drawn by hand.
function dash(ctx, { strip, seed }, s, long, wide, hand) {
  const [x, y] = strip.at(s, hand * wide * 0.7 * (speck(s, seed) - 0.5));
  const [dx, dy] = strip.way(s);
  const reach = (long * (1 + 0.3 * hand * (speck(seed, s) - 0.5)) + wide) / 2;
  const lean = 0.16 * hand * (speck(s + 1, seed) - 0.5);
  const [ux, uy] = [(dx - dy * lean) * reach, (dy + dx * lean) * reach];
  const [px, py] = [(-uy / reach) * wide * 0.5, (ux / reach) * wide * 0.5];
  ctx.moveTo(x - ux + px * 0.8, y - uy + py * 0.8);
  ctx.quadraticCurveTo(x + px * 1.1, y + py * 1.1, x + ux + px * 0.7, y + uy + py * 0.7);
  ctx.lineTo(x + ux - px * 0.7, y + uy - py * 0.7);
  ctx.quadraticCurveTo(x - px * 1.1, y - py * 1.1, x - ux - px * 0.8, y - uy - py * 0.8);
  ctx.closePath();
}

// Dots between provinces, and red lines between realms.
export function borders(ctx, world, pal, eye) {
  mouths(ctx, world, pal, eye); // by now the coast is there
  if (eye.k > CLOSE) return marks(ctx, world, pal, eye);
  const { pen } = eye;
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.6 * pen;
  ctx.setLineDash([0.4, 3.2]);
  ctx.beginPath();
  for (const l of world.bounds) trace(ctx, l);
  ctx.stroke();
  ctx.strokeStyle = pal.red;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.15 * pen;
  ctx.setLineDash([7, 3.4, 0.5, 3.4]);
  ctx.beginPath();
  for (const l of world.frontiers) trace(ctx, l);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

const borderlines = (list, eye) => list.map(march).map((m) => ({ ...m, parts: m.strip.shown(eye, 4) }));

function marks(ctx, world, pal, eye) {
  const { nearer, unit, next } = steps(eye);
  const hand = Math.min(1, nearer);
  const river = inRiver(world);
  const dry = 1 - eye.see(1.6, 5, 11); // no line runs across water that one can see
  const mark = (m, s, long, wide) => {
    if (s < 0 || s > m.strip.long) return;
    const [x, y] = m.strip.at(s);
    const much = river(x, y, 0.4) ? dry : 1;
    if (much && eye.near(x, y, long)) dash(ctx, m, s, long * much, wide * much, hand);
  };
  const [bounds, frontiers] = [world.bounds, world.frontiers].map((list) => borderlines(list, eye));
  ink(ctx, pal.soft, () => {
    const every = 1.8 * unit;
    for (const m of bounds) along(m.parts, every, 1, (i) => mark(m, 0.2 + i * every, 0.4 * 2 ** -nearer, 0.6 * eye.pen * (i % 2 ? next : 1)));
  });
  ink(ctx, pal.red, () => {
    const every = 3.575 * unit;
    for (const m of frontiers) {
      along(m.parts, every, 4, (i) => {
        const [long, wide] = i % 2 ? [0.25, next] : [mix(i % 4 ? 0.5 : 7, 3.5, next), 1];
        mark(m, 3.5 + i * every, long * unit, 1.15 * eye.pen * wide);
      });
    }
  }, 0.75);
}

// A stone between two provinces, with a sign cut into it.
function landmark(ctx, x, y, seed, pal, eye) {
  const h = 0.8 + 0.3 * speck(seed, 1);
  const seen = eye.see(h, 6, 11);
  if (!seen) return;
  const lean = 0.24 * (speck(seed, 2) - 0.5);
  const at = (...points) => put(x, y, h, 1, points.map((v, i) => (i % 2 ? v : v + points[i + 1] * lean)));
  const shape = smooth(at(-0.27, 0, -0.29, 0.62, -0.2, 0.94, 0.04, 1.02, 0.22, 0.9, 0.28, 0.6, 0.27, 0));
  ink(ctx, pal.shade, () => trace(ctx, at(0.2, 0.04, 0.95, -0.16, 0.8, -0.24, -0.2, -0.06)), seen);
  ink(ctx, pal.card, () => trace(ctx, shape), seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, shape, 0.6 * eye.pen, { taper: 0.4 });
    some(2 + 4 * eye.see(h, 14, 30), (i, grown) => flick(ctx, ...at(0.26 - 0.02 * i, 0.8 - 0.7 * spread(i)), ...at(0.08 + 0.06 * speck(seed, i), 0.7 - 0.7 * spread(i)), 0.4 * eye.pen * grown));
    const cut = eye.see(h, 14, 22);
    if (cut) {
      // A cross, a ring or a wheel.
      const sign = Math.floor(3 * speck(seed, 3));
      const [u, v] = [-0.05, 0.6];
      const arm = sign ? 0.12 : 0.16;
      if (sign !== 1) for (const l of [[u, v + arm, u, v - arm], [u - 0.12, v + (sign ? 0 : 0.05), u + 0.12, v + (sign ? 0 : 0.05)]]) lash(ctx, ...at(...l), 0.045 * h * cut);
      if (sign) swell(ctx, smooth(at(u, v + 0.13, u + 0.13, v + 0.08, u + 0.1, v - 0.1, u - 0.1, v - 0.1, u - 0.13, v + 0.08, u, v + 0.13)), 0.05 * h * cut, { taper: 0.2 });
    }
    blades(ctx, x - 0.24 * h, y + 0.04, 0.3 * h, 5, seed, eye);
    blades(ctx, x + 0.3 * h, y + 0.02, 0.24 * h, 4, seed + 1, eye);
  }, seen);
}

// A pole between two realms, with a red pennant or a red head.
function pale(ctx, x, y, seed, pal, eye) {
  const h = 1.7 + 0.5 * speck(seed, 1);
  const seen = eye.see(h, 9, 15);
  if (!seen) return;
  const lean = 0.16 * (speck(seed, 2) - 0.5);
  const at = (...points) => points.map((v, i) => (i % 2 ? y - v * h : x + v * h + points[i + 1] * h * lean));
  const [flag, way] = [speck(seed, 3) < 0.55, speck(seed, 4) < 0.5 ? 1 : -1];
  const cloth = smooth(at(0.02 * way, 0.98, 0.17 * way, 0.99, 0.3 * way, 0.9, 0.46 * way, 0.88, 0.3 * way, 0.82, 0.16 * way, 0.8, 0.02 * way, 0.76));
  const head = at(-0.05, 1, 0.05, 1, 0.05, 0.8, -0.05, 0.8);
  const pole = at(-0.035, 0, -0.03, 1, 0, 1.04, 0.03, 1, 0.035, 0);
  ink(ctx, pal.shade, () => trace(ctx, at(0.02, 0.02, 0.42, -0.08, 0.4, -0.12, -0.03, -0.02)), seen);
  ink(ctx, pal.card, () => trace(ctx, pole), seen);
  ink(ctx, pal.red, () => trace(ctx, flag ? cloth : head), 0.85 * seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, at(-0.035, 0, -0.03, 1), 0.4 * eye.pen, { taper: 0.2 });
    swell(ctx, at(0.035, 0, 0.03, 1), 0.75 * eye.pen, { taper: 0.2 });
    if (flag) swell(ctx, cloth, 0.45 * eye.pen, { taper: 0.4 });
    else swell(ctx, [...head, head[0], head[1]], 0.45 * eye.pen, { taper: 0.2 });
    for (let i = 0; i < 4; i++) lash(ctx, ...at(-0.13 + 0.075 * i, 0.02 + 0.02 * (i % 2), -0.05 + 0.075 * i, 0.03), 0.07 * eye.see(h, 14, 24));
    blades(ctx, x + 0.1, y + 0.03, 0.32, 5, seed, eye);
  }, seen);
}

// A heap of stones that every traveler adds one to.
function cairn(ctx, x, y, seed, pal, eye) {
  for (const [u, v, w] of [[-0.3, 0, 0.62], [0.26, 0.02, 0.66], [-0.04, 0.3, 0.6], [0.02, 0.58, 0.42], [0, 0.78, 0.24]]) rock(ctx, { x: x + u + 0.06 * (speck(seed, v) - 0.5), y: y - v, w, seed: seed + Math.round(v * 50) }, pal, eye, false);
}

// All stretches of road of a land, and the forks where three or more meet, but for
// those on a bridge, where there is no room for a signpost.
const SPAN = 4.9; // from the middle of a bridge to where its road goes on
const nets = new WeakMap();
function network(list) {
  if (nets.has(list)) return nets.get(list);
  const bridges = list.flatMap((r) => r.bridges);
  const shores = list.flatMap((r) => r.parts.filter((p) => p.sea).flatMap(({ line }) => [line.slice(0, 2), line.slice(-2)]));
  const [ways, cells, ends] = [[], new Map(), new Map()];
  const key = (x, y) => Math.floor(x / 4) * 9973 + Math.floor(y / 4);
  const add = (map, k, v) => (map.has(k) ? map.get(k).push(v) : map.set(k, [v]));
  for (const { parts } of list) {
    for (const { sea, line, worn: busy } of parts) {
      const strip = new Strip(smooth(line, 2));
      const worn = Math.min(1, busy);
      const way = { strip, sea, busy, worn, half: 0.75 + 0.55 * worn, seed: Math.round((line[0] + 3 * line.at(-2)) * 7 + (line[1] + 5 * line.at(-1)) * 11), id: ways.length };
      way.cuts = sea ? [] : [
        ...bridges.map(([x, y]) => strip.find(x, y)).filter(([, v]) => Math.abs(v) < 3.5).map(([s]) => [s - SPAN, s + SPAN]),
        ...shores.map(([x, y]) => strip.find(x, y)).filter(([s, v]) => Math.abs(v) < 0.1 && Math.min(Math.abs(s), Math.abs(s - strip.long)) < 0.1).map(([s]) => [s - 0.5, s + 0.5]),
      ];
      ways.push(way);
      if (sea) continue;
      for (let s = 0; s <= strip.long; s += 1) {
        const [x, y] = strip.at(s);
        add(cells, key(x, y), [x, y, way.half * 0.9, way.id]);
      }
      for (const [s, sign] of [[0, 1], [strip.long, -1]]) {
        const [x, y] = strip.at(s);
        const [dx, dy] = strip.at(s + 6 * sign).map((v, i) => v - [x, y][i]);
        add(ends, `${Math.round(x)},${Math.round(y)}`, { x, y, turn: Math.atan2(dy, dx) });
      }
    }
  }
  // Whether a spot is on another road than this one, or less than so far from it.
  const crossed = (x, y, id, room = 0) => {
    for (const ox of [-4, 0, 4]) {
      for (const oy of [-4, 0, 4]) if (cells.get(key(x + ox, y + oy))?.some(([a, b, r, other]) => other !== id && Math.hypot(a - x, b - y) < r + room)) return true;
    }
    return false;
  };
  for (const w of ways) w.beside = Array.from({ length: Math.ceil(w.strip.long) + 1 }, (_, s) => crossed(...w.strip.at(s), w.id, w.half + 1));
  const dry = ([{ x, y }]) => bridges.every(([a, b]) => Math.hypot(a - x, b - y) > SPAN + 1);
  const net = { ways, crossed, forks: [...ends.values()].filter((e) => e.length > 2 && dry(e)) };
  nets.set(list, net);
  return net;
}

// Worn deeper the more often its ends change together, and the more of them go the
// same way. From afar it is a line of dashes. As one comes closer it turns into a
// track. At sea it is a ferry.
export function roads(ctx, list, pal, eye) {
  const { pen } = eye;
  const near = eye.see(2, 4, 8);
  for (const r of list) {
    for (const { sea, line, worn } of r.parts) {
      const much = sea ? eye.k <= CLOSE : 1 - eye.see(2, 5, 10);
      if (!much) continue;
      ctx.globalAlpha = sea ? 0.5 : much * (0.35 + 0.5 * Math.min(1.3, worn));
      ctx.strokeStyle = sea ? pal.ink : pal.road;
      ctx.lineWidth = (sea ? 0.9 : 1 + 1.7 * Math.min(1, worn * worn)) * pen;
      ctx.setLineDash(sea ? [0.5, 4] : [5.2, 2.8]);
      ctx.beginPath();
      trace(ctx, line);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const net = eye.k > CLOSE && network(list);
  if (near) tracks(ctx, net, near, pal, eye);
  if (net) for (const w of net.ways) if (w.sea) ferry(ctx, w, pal, eye);
  for (const r of list) for (const [x, y, turn, flow] of r.bridges) bridge(ctx, { x, y, turn, flow }, pal, eye);
}

// The parts of a road that can be seen, without those that are bridges.
function treadable({ strip, cuts }, eye) {
  let parts = strip.shown(eye, 3);
  for (const [a, b] of cuts) parts = parts.flatMap(([from, to]) => [[from, Math.min(to, a)], [Math.max(from, b), to]].filter(([p, q]) => q - p > 0.1));
  return parts;
}

// How far its edge is from the middle, 1 for the left and -1 for the right.
const verge = ({ half, seed }, side, s, eye) => side * half * (1 + 0.14 * waver(s / 4.3, seed + side) + 0.13 * ragged(s, seed + 30 * side, eye));

// Where it is paved: only the busiest are, and never all the way.
const paved = ({ busy, seed }, s) => clamp((busy - 2.3) * 1.5 + 1.7 * waver(s / 11, seed + 9), 0, 1);

function tracks(ctx, net, near, pal, eye) {
  const gap = eye.gap(3);
  const all = net.ways.filter((w) => !w.sea).map((w) => ({ ...w, parts: treadable(w, eye) })).filter((w) => w.parts.length);
  // Trodden ground, darker in the middle of the busier ones.
  for (const [much, wide] of [[0.17, () => 1], [0.1, (w, s) => (0.3 + 0.5 * w.worn) * (1 + 0.25 * waver(s / 2.1, w.seed + 4))]]) {
    ink(ctx, pal.road, () => {
      for (const w of all) for (const [from, to] of w.parts) w.strip.band(ctx, from, to, gap, (s) => verge(w, 1, s, eye) * wide(w, s), (s) => verge(w, -1, s, eye) * wide(w, s), w.strip.long);
    }, much * near);
  }
  for (const w of all) {
    scuffs(ctx, w, pal, eye);
    edges(ctx, net, w, near, pal, eye);
    ruts(ctx, w, near, pal, eye);
    stones(ctx, w, pal, eye);
  }
}

// Its edges: broken, and stronger on the side that has its back to the light.
function edges(ctx, net, w, near, pal, eye) {
  const { strip, seed, parts, id } = w;
  const gap = eye.gap(3);
  const shady = (side, s) => {
    const [dx, dy] = strip.way(s);
    return ease(clamp(0.5 + 0.7 * side * (dx * 0.8 - dy * 0.6), 0, 1));
  };
  const free = (s, v) => s > 0.2 && s < strip.long - 0.2 && !w.cuts.some(([a, b]) => s > a && s < b) && !(w.beside[Math.round(s)] && net.crossed(...strip.at(s, v), id));
  ink(ctx, pal.ink, () => {
    for (const side of [1, -1]) {
      along(parts, 2.7, 1, (i) => {
        const from = (i + 0.3 * speck(i, seed + side * 3)) * 2.7;
        const to = from + 2.7 * (0.45 + 0.65 * speck(seed + side * 4, i));
        const deep = shady(side, from);
        if (speck(i, seed + side * 5) > 0.55 + 0.4 * deep || !free(from, verge(w, side, from, FAR)) || !free(to, verge(w, side, to, FAR))) return;
        swell(ctx, strip.line(from, to, gap, (s) => verge(w, side, s, eye)), (0.32 + 0.4 * deep) * eye.pen, { from: 0.1, taper: 0.8 });
      });
    }
  }, 0.85 * near);
  // The turf breaks off there, and grass grows over it.
  const turf = eye.see(0.3, 1.4, 3.2);
  if (!turf) return;
  const [every, grown] = sown(eye, 2.4);
  ink(ctx, pal.ink, () => {
    for (const side of [1, -1]) {
      along(parts, every, 1, (i) => {
        const s = i * every;
        const [k, deep] = [speck(s, seed + side * 24), shady(side, s)];
        if (deep < 0.3 || !grown(i) || k > 0.9 * deep * (0.5 + waver(s / 2.9, seed + side * 26)) || !free(s, verge(w, side, s, FAR))) return;
        const v = verge(w, side, s, eye);
        flick(ctx, ...strip.at(s + 0.1 * (k - 0.5), v), ...strip.at(s, v - side * deep * (0.1 + 0.3 * speck(seed, s)) * grown(i)), eye.px * 0.9);
      });
      const grass = eye.see(0.45, 5, 9);
      if (grass) along(parts, 0.7, 1, (i) => {
        const s = (i + 0.8 * speck(i, seed + side * 21)) * 0.7;
        if (speck(i, seed + side * 22) > 0.25 + 0.7 * waver(s / 3.4, seed + side * 23) || !free(s, verge(w, side, s, FAR))) return;
        const k = speck(i, seed + side * 25);
        const [x, y] = strip.at(s, verge(w, side, s, eye) + side * 0.16 * k);
        blades(ctx, x, y, (0.2 + 0.4 * k) * grass, 5 + 4 * eye.see(0.4, 8, 16), seed + i * 3 + side, eye);
      });
    }
  }, turf);
}

// Where feet and wheels have scraped the ground.
function scuffs(ctx, { strip, seed, parts, half, cuts }, pal, eye) {
  const seen = eye.see(0.6, 5, 10);
  if (!seen) return;
  ink(ctx, pal.road, () => along(parts, 0.35, 1, (i) => {
    const [k, u] = [speck(i, seed + 171), speck(i, seed + 172)];
    const s = (i + k) * 0.35;
    if (s < 0.5 || s > strip.long - 1.5 || k > 0.4 + 0.6 * waver(s / 4, seed + 173) || cuts.some(([a, b]) => s > a - 1 && s < b)) return;
    const v = half * (1.7 * u - 0.85);
    lash(ctx, ...strip.at(s, v), ...strip.at(s + 0.2 + 0.7 * speck(seed + 174, i), v + 0.05), eye.px * 0.7, 0.04);
  }), 0.6 * seen);
}

// Two ruts, as deep as wheels have cut them, and grass in between.
const GAUGE = 0.42;
function ruts(ctx, w, near, pal, eye) {
  const { strip, seed, parts, worn } = w;
  const gap = eye.gap(3);
  const rut = (k, s) => k * GAUGE + 0.09 * waver(s / 3.7, seed + 11) + 0.04 * waver(s / 1.6, seed + 12 + k);
  const free = (from, to) => from > 0 && to < strip.long && !w.cuts.some(([a, b]) => to > a && from < b);
  const seen = eye.see(GAUGE * 2, 2.5, 5);
  if (!seen) return;
  const edge = eye.see(0.14, 1.6, 3); // up close one sees that a rut has two
  ink(ctx, pal.road, () => {
    for (const k of [1, -1]) {
      along(parts, 5, 2, (i) => {
        const from = (i + 0.35 * speck(i, seed + k * 13)) * 5;
        const to = from + 5 * (0.5 + 0.55 * speck(seed + k * 14, i));
        if (!free(from, to) || paved(w, (from + to) / 2) > 0.5) return;
        swell(ctx, strip.line(from, to, gap, (s) => rut(k, s)), Math.max(0.05 + 0.05 * worn, 0.7 * eye.pen), { from: 0, taper: 0.8 });
        if (edge) swell(ctx, strip.line(from + 0.6, to + 0.5, gap, (s) => rut(k, s) + 0.13), 0.35 * eye.pen * edge, { from: 0, taper: 0.8 });
      });
    }
  }, (0.45 + 0.35 * worn) * near * seen);
  const grass = eye.see(0.3, 4, 7);
  if (!grass) return;
  ink(ctx, pal.soft, () => along(parts, 0.62, 1, (i) => {
    const s = (i + 0.8 * speck(i, seed + 41)) * 0.62;
    if (!free(s, s) || speck(i, seed + 42) > 0.75 - 0.6 * worn + 0.4 * waver(s / 5, seed + 43) || paved(w, s) > 0.2) return;
    const [x, y] = strip.at(s, 0.3 * (speck(i, seed + 44) - 0.5) + 0.09 * waver(s / 3.7, seed + 11));
    blades(ctx, x, y, (0.14 + 0.16 * speck(i, seed + 45)) * grass, 4 + 2 * eye.see(0.3, 8, 14), seed + i * 3, eye);
  }));
  // Hoof marks between them, two and two.
  if (eye.see(0.18, 2.2, 4)) ink(ctx, pal.road, () => along(parts, 0.9, 1, (i) => {
    const s = (i + 0.5 * speck(i, seed + 51)) * 0.9;
    if (!free(s, s) || speck(i, seed + 52) > 0.25 + 0.7 * waver(s / 7, seed + 53) + 0.4 * worn || paved(w, s) > 0.2) return;
    const [dx, dy] = strip.way(s);
    for (const k of [-1, 1]) {
      const [x, y] = strip.at(s + 0.16 * k, k * 0.13 + 0.1 * waver(s, seed + 54));
      for (const o of [-1, 1]) lash(ctx, x - dy * 0.02 * o - dx * 0.07, y + dx * 0.02 * o - dy * 0.07, x + dx * 0.07, y + dy * 0.07, 0.035, 0.32 * o);
    }
  }), 0.75 * eye.see(0.18, 2.2, 4));
}

// Stones and puddles on it, and the paving of the busiest.
function stones(ctx, w, pal, eye) {
  const { strip, seed, parts, busy, half } = w;
  const free = (s) => s > 0.4 && s < strip.long - 0.4 && !w.cuts.some(([a, b]) => s > a - 0.3 && s < b + 0.3);
  const small = eye.see(0.3, 1.6, 4);
  if (!small) return;
  const water = eye.see(0.9, 5, 9);
  if (water) along(parts, 17, 2, (i) => {
    const s = (i + 0.2 + 0.6 * speck(i, seed + 61)) * 17;
    if (speck(i, seed + 62) > 0.45 || !free(s) || paved(w, s) > 0.2) return;
    puddle(ctx, w, s, (speck(i, seed + 63) < 0.5 ? 1 : -1) * GAUGE, 0.45 + 0.45 * speck(i, seed + 64), water, pal, eye);
  });
  ink(ctx, pal.soft, () => {
    along(parts, 0.45, 1, (i) => {
      const s = (i + speck(i, seed + 71)) * 0.45;
      const k = speck(i, seed + 72);
      if (!free(s) || k > 0.5 + 0.4 * waver(s / 6, seed + 73)) return;
      const [x, y] = strip.at(s, half * (2.1 * speck(i, seed + 74) - 1.05));
      const r = 0.03 + 0.09 * speck(i, seed + 75) ** 2;
      if (r * eye.k < 0.5) return;
      lash(ctx, x - r, y, x + r, y, Math.max(eye.px * 0.8, r * 0.3), 0.5);
      if (r > 0.05) lash(ctx, x + r, y, x - r * 0.8, y, eye.px * 0.8, 0.35);
    });
  }, 0.9 * Math.min(1, 3 * small));
  // Cobbles, in rows across.
  const cobbles = eye.see(0.38, 4, 8);
  if (!cobbles || busy < 1.3) return;
  const list = [];
  const row = 0.33;
  along(parts, row, 1, (i) => {
    const s = i * row;
    const much = paved(w, s);
    if (!much || !free(s)) return;
    const [left, right] = [verge(w, 1, s, NEAR), verge(w, -1, s, NEAR)];
    const many = Math.round((left - right) / 0.4);
    for (let j = 0; j < many; j++) {
      const k = speck(i * 7 + j, seed + 81);
      const v = mix(right, left, (j + 0.5 + (i % 2 ? 0.22 : -0.22)) / many);
      if (k < much * 1.15 && v + 0.1 < left && v - 0.1 > right) list.push(cobble(strip, s + 0.08 * (speck(j, seed + i) - 0.5), v + 0.08 * (k - 0.5), 0.11 + 0.05 * speck(i + j, seed + 83), 0.13 + 0.06 * speck(i, seed + 84 + j)));
    }
  });
  ink(ctx, pal.card, () => list.forEach((c) => trace(ctx, c)), 0.4 * cobbles);
  // Most of their outlines are left open toward the light.
  ink(ctx, pal.soft, () => list.forEach((c) => swell(ctx, c.slice(0, speck(c[0], c[1]) < 0.3 ? 18 : 14), 0.42 * eye.pen, { from: 0.1, taper: 0.7 })), 0.95 * cobbles);
}

// The outline of a cobble, from where it turns away from the light.
function cobble(strip, s, v, long, wide) {
  const [dx, dy] = strip.way(s);
  const [x, y] = strip.at(s, v);
  const k = speck(x, y);
  const out = [];
  for (let i = 0; i < 9; i++) {
    const a = -0.9 - Math.atan2(dy, dx) + 0.6 * k + (i / 9) * TAU;
    const r = 1 + 0.13 * Math.cos(3 * a + 9 * k);
    const [u, w] = [Math.cos(a) * long * r, Math.sin(a) * wide * r];
    out.push(x + dx * u - dy * w, y + dy * u + dx * w);
  }
  return out;
}

function puddle(ctx, { strip, seed }, s, v, long, seen, pal, eye) {
  const shape = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const r = 1 + 0.25 * waver(i / 2.7, seed + Math.round(s));
    shape.push(...strip.at(s + Math.cos(a) * long * r, v + Math.sin(a) * 0.17 * r));
  }
  shape.push(shape[0], shape[1]);
  ink(ctx, pal.river, () => trace(ctx, shape), 0.75 * seen);
  ink(ctx, pal.ink, () => swell(ctx, shape, 0.4 * eye.pen, { taper: 0.8 }), 0.8 * seen);
  const [x, y] = strip.at(s, v);
  ink(ctx, pal.land, () => lash(ctx, x - 0.24 * long, y - 0.02, x + 0.3 * long, y - 0.02, 0.03), 0.8 * seen);
}

// The course of a ferry, from one landing stage to the other.
function ferry(ctx, w, pal, eye) {
  const { strip, seed } = w;
  const parts = strip.shown(eye, 4);
  if (!parts.length) return;
  const { nearer, unit, next } = steps(eye);
  ink(ctx, pal.ink, () => {
    const every = 2.25 * unit;
    along(parts, every, 1, (i) => {
      const s = 0.25 + i * every;
      if (s > 0 && s < strip.long) dash(ctx, w, s, 0.5 * 2 ** -nearer, 0.9 * eye.pen * (i % 2 ? next : 1), Math.min(1, nearer));
    });
  }, 0.5);
  if (!eye.see(2.8, 14, 24)) return;
  for (const [s, way] of [[0, 1], [strip.long, -1]]) if (eye.near(...strip.at(s), 5)) stage(ctx, strip, s, way, pal, eye);
  along(parts, 19, 2, (i) => {
    const s = (i + 0.3 + 0.4 * speck(i, seed + 301)) * 19;
    if (s < 6 || s > strip.long - 6) return;
    const [x, y] = strip.at(s, 1.1);
    buoy(ctx, x, y, pal, eye);
    const [gx, gy] = strip.at(s + 3, -2.4);
    if (speck(i, seed + 302) < 0.6) for (const k of [0, 1, 2]) gull(ctx, gx + 1.5 * k, gy - 0.7 * k * speck(i, seed + 303 + k), 0.3 + 0.12 * speck(k, seed + i), pal, eye);
  });
}

// Planks on posts, where the ferry lands.
function stage(ctx, strip, s, way, pal, eye) {
  const seen = eye.see(2.8, 14, 24);
  if (!seen) return;
  const at = (u, v) => strip.at(s + way * u, v);
  const deck = [...at(-0.6, 0.46), ...at(2.7, 0.46), ...at(2.7, -0.46), ...at(-0.6, -0.46)];
  const posts = [0.3, 1.45, 2.6].flatMap((u) => [at(u, 0.5), at(u, -0.5)]).sort((a, b) => a[1] - b[1]);
  ink(ctx, pal.water, () => {
    for (const [x, y] of posts) for (const k of [0, 1]) lash(ctx, x - 0.22 - 0.1 * k, y + 0.42 + 0.1 * k, x + 0.24 + 0.1 * k, y + 0.42 + 0.1 * k, eye.px * 0.7, -0.08);
  }, seen);
  ink(ctx, pal.ink, () => posts.forEach(([x, y]) => flick(ctx, x, y - 0.24, x, y + 0.46, 0.13)), seen);
  ink(ctx, pal.card, () => trace(ctx, deck), seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, [...deck, deck[0], deck[1]], 0.55 * eye.pen, { taper: 0.2 });
    some(12 * eye.see(0.27, 1.5, 4), (i, grown) => {
      const u = -0.6 + 3.3 * spread(i);
      lash(ctx, ...at(u, 0.46), ...at(u + 0.04, -0.46), 0.3 * eye.pen * grown);
    });
    for (const [x, y] of posts.slice(-3)) flick(ctx, x, y - 0.3, x, y + 0.1, 0.11);
  }, seen);
}

// A barrel with a pole on it, for the skipper to steer by.
function buoy(ctx, x, y, pal, eye) {
  const seen = eye.see(1, 7, 12);
  if (!seen) return;
  const at = (...points) => put(x, y, 1, 1, points.map((v, i) => (i % 2 ? v : v + points[i + 1] * 0.12)));
  const [barrel, cloth] = [smooth(at(-0.22, 0, -0.26, 0.2, -0.18, 0.38, 0.18, 0.38, 0.26, 0.2, 0.22, 0)), at(0, 1.08, 0.3, 0.98, 0, 0.84)];
  ink(ctx, pal.water, () => {
    for (const k of [0, 1, 2]) lash(ctx, x - 0.34 - 0.12 * k, y + 0.02 + 0.08 * k, x + 0.36 + 0.12 * k, y + 0.02 + 0.08 * k, eye.px * 0.8, -0.05);
  }, seen);
  ink(ctx, pal.card, () => trace(ctx, barrel), seen);
  ink(ctx, pal.red, () => {
    trace(ctx, at(-0.25, 0.26, 0.25, 0.26, 0.25, 0.13, -0.25, 0.13));
    trace(ctx, cloth);
  }, 0.8 * seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, barrel, 0.5 * eye.pen, { taper: 0.3 });
    flick(ctx, ...at(0, 0.38, 0, 1.12), 0.07);
    swell(ctx, cloth, 0.4 * eye.pen, { taper: 0.3 });
  }, seen);
}

// A gull on the wing.
function gull(ctx, x, y, w, pal, eye) {
  const seen = eye.see(w, 4, 8);
  if (!seen) return;
  ink(ctx, pal.ink, () => {
    lash(ctx, x, y, x - w, y - w * 0.18, 0.06 * w, 0.3);
    lash(ctx, x, y, x + w, y - w * 0.3, 0.06 * w, -0.3);
    lash(ctx, x - w * 0.05, y - w * 0.06, x + w * 0.14, y + w * 0.12, 0.09 * w);
  }, seen);
}

// What people have put up along roads and borders, from the back to the front, as trees and
// dunes stand in between.
export function wayside(world, roads, eye) {
  if (!eye.see(2.2, 9, 15)) return [];
  const list = [];
  const put = (draw, x, y, seed, turns) => eye.near(x, y, 3) && list.push({ x, y, draw: (ctx, pal) => draw(ctx, x, y, Math.round(seed), pal, eye, turns) });
  const river = inRiver(world);
  const net = network(roads);
  const mark = ({ strip, seed }, s, i, draw) => {
    if (s < 4 || s > strip.long - 4) return;
    const [x, y] = strip.at(s);
    if (!river(x, y, 1.6) && !net.crossed(x, y, -1, 0.7)) put(draw, x, y, speck(i, seed + 2) * 1e5);
  };
  for (const m of borderlines(world.bounds, eye)) along(m.parts, 23, 2, (i) => mark(m, (i + 0.3 + 0.4 * speck(i, m.seed + 1)) * 23, i, landmark));
  for (const m of borderlines(world.frontiers, eye)) along(m.parts, 17, 2, (i) => mark(m, (i + 0.3 + 0.4 * speck(i, m.seed + 1)) * 17, i, speck(i, m.seed + 3) < 0.25 ? cairn : pale));

  for (const f of net.forks) {
    // Where there is the most room between two of the ways.
    const turns = f.map((e) => e.turn).sort((a, b) => a - b);
    const [wide, turn] = turns.map((a, i) => [(turns[(i + 1) % turns.length] - a + TAU) % TAU || TAU, a]).sort((a, b) => b[0] - a[0])[0];
    const at = (r) => [f[0].x + r * Math.cos(turn + wide / 2), f[0].y + r * Math.sin(turn + wide / 2) + 0.4];
    let r = 1.8;
    while (r < 6 && net.crossed(...at(r), -1)) r += 0.3;
    put(signpost, ...at(r), f[0].x * 3 + f[0].y, turns);
  }
  for (const w of net.ways) {
    if (w.sea) continue;
    const { strip, seed, worn } = w;
    const parts = strip.shown(eye, 4);
    // Beside the road, on the side that is given.
    const beside = (s, side, room, draw, id) => {
      if (s < 7 || s > strip.long - 7 || w.cuts.some(([a, b]) => s > a - 2 && s < b + 2)) return;
      const [x, y] = strip.at(s, side * (w.half + room));
      if (!net.crossed(x, y, w.id)) put(draw, x, y + (y > strip.at(s)[1] ? 0.5 : 0), id * 1e5);
    };
    if (worn > 0.35) along(parts, 52, 2, (i) => beside((i + 0.5) * 52, speck(i, seed + 201) < 0.5 ? 1 : -1, 0.55, landmark, speck(i, seed + 202)));
    along(parts, 37, 2, (i) => {
      const k = speck(i, seed + 203);
      if (k < 0.6) beside((i + 0.2 + 0.4 * speck(i, seed + 204)) * 37, speck(i, seed + 206) < 0.5 ? 1 : -1, 0.9, SIGHTS[Math.floor((k / 0.6) * SIGHTS.length)], speck(i, seed + 205));
    });
  }
  return list.sort((a, b) => a.y - b.y);
}

// It has an arm for each of the ways.
function signpost(ctx, x, y, seed, pal, eye, turns) {
  const h = 2.1;
  const seen = eye.see(h, 9, 15);
  if (!seen) return;
  const lean = 0.08 * (speck(seed, 1) - 0.5);
  const at = (...points) => points.map((v, i) => (i % 2 ? y - v * h : x + v * h + points[i + 1] * h * lean));
  const arms = turns.slice(0, 4).map((turn, i) => {
    const [way, v] = [Math.cos(turn) < 0 ? -1 : 1, 0.94 - 0.13 * i];
    const [long, drop] = [0.24 + 0.2 * Math.abs(Math.cos(turn)), -0.16 * Math.sin(turn)];
    return at(-0.07 * way, v, long * way, v + drop * 0.8, (long + 0.07) * way, v - 0.05 + drop, long * way, v - 0.1 + drop * 0.8, -0.07 * way, v - 0.1);
  });
  ink(ctx, pal.shade, () => trace(ctx, at(0.02, 0.02, 0.5, -0.09, 0.48, -0.13, -0.03, -0.02)), seen);
  ink(ctx, pal.card, () => trace(ctx, at(-0.035, 0, -0.03, 1.02, 0.03, 1.03, 0.035, 0)), seen);
  ink(ctx, pal.ink, () => {
    swell(ctx, at(-0.035, 0, -0.03, 1.02, 0.03, 1.03), 0.4 * eye.pen, { taper: 0.2 });
    swell(ctx, at(0.03, 1.03, 0.035, 0), 0.8 * eye.pen, { taper: 0.2 });
  }, seen);
  for (const arm of arms) {
    ink(ctx, pal.card, () => trace(ctx, arm), seen);
    ink(ctx, pal.ink, () => {
      swell(ctx, [...arm, arm[0], arm[1]], 0.5 * eye.pen, { taper: 0.2 });
      const [ax, ay, bx, by] = [mix(arm[0], arm[8], 0.5), mix(arm[1], arm[9], 0.5), mix(arm[2], arm[6], 0.5), mix(arm[3], arm[7], 0.5)];
      some(3 * eye.see(0.2, 3, 6), (i, grown) => lash(ctx, mix(ax, bx, 0.2 + 0.24 * i), mix(ay, by, 0.2 + 0.24 * i), mix(ax, bx, 0.36 + 0.24 * i), mix(ay, by, 0.36 + 0.24 * i), 0.3 * eye.pen * grown));
    }, seen);
  }
  ink(ctx, pal.ink, () => {
    for (let i = 0; i < 4; i++) lash(ctx, ...at(-0.12 + 0.07 * i, 0.01 + 0.015 * (i % 2), -0.04 + 0.07 * i, 0.02), 0.07 * eye.see(h, 14, 24));
    blades(ctx, x - 0.16, y + 0.04, 0.36, 6, seed, eye);
  }, seen);
}

// A shrine under a small roof, where one leaves a flower for a safe way.
function shrine(ctx, x, y, seed, pal, eye) {
  const h = 1.7 + 0.5 * speck(seed, 1);
  const seen = eye.see(h, 9, 15);
  if (!seen) return;
  const at = (...points) => put(x, y, h, 1, points);
  const peak = 0.92 + 0.14 * speck(seed, 2);
  const roof = at(-0.27, 0.68, -0.05, peak, 0.05, peak, 0.24, 0.7, 0.2, 0.66, -0.23, 0.64);
  const [body, side, niche] = [at(-0.17, 0.06, -0.17, 0.68, 0.08, 0.7, 0.08, 0.04), at(0.08, 0.04, 0.08, 0.7, 0.18, 0.7, 0.18, 0.08), smooth(at(-0.12, 0.34, -0.12, 0.52, -0.045, 0.6, 0.03, 0.52, 0.03, 0.34))];
  ink(ctx, pal.shade, () => trace(ctx, at(0.05, 0.03, 0.62, -0.08, 0.5, -0.16, -0.16, 0)), seen);
  ink(ctx, pal.card, () => [body, side].forEach((l) => trace(ctx, l)), seen);
  ink(ctx, pal.shade, () => [side, side, niche, niche, niche].forEach((l) => trace(ctx, l)), seen);
  ink(ctx, pal.red, () => trace(ctx, roof), 0.75 * seen);
  ink(ctx, pal.ink, () => {
    for (const [l, much] of [[[...body, body[0], body[1]], 0.5], [side, 0.6], [[...roof, roof[0], roof[1]], 0.65], [niche, 0.45]]) swell(ctx, l, much * eye.pen, { taper: 0.25 });
    for (let i = 0; i < 5; i++) flick(ctx, ...at(0.17, 0.62 - 0.12 * i, 0.09, 0.58 - 0.12 * i), 0.4 * eye.pen);
    some(6 * eye.see(h, 14, 24), (i, grown) => flick(ctx, ...at(-0.04 + 0.05 * i, peak - 0.02 - 0.045 * i, -0.12 + 0.065 * i, 0.68), 0.35 * eye.pen * grown));
    if (speck(seed, 3) < 0.6) for (const l of [[0, peak - 0.02, 0, peak + 0.17], [-0.05, peak + 0.11, 0.05, peak + 0.11]]) lash(ctx, ...at(...l), 0.5 * eye.pen);
    lash(ctx, ...at(-0.2, 0.03, 0.22, 0.03), 0.6 * eye.pen);
    // Somebody holy, no larger than a hand.
    lash(ctx, ...at(-0.045, 0.35, -0.045, 0.52), 0.05 * h);
    lash(ctx, ...at(-0.07, 0.54, -0.02, 0.54), 0.03 * h);
    blades(ctx, x - 0.42, y + 0.02, 0.34, 6, seed, eye);
  }, seen);
  ink(ctx, pal.red, () => {
    for (let i = 0; i < 6 * speck(seed, 4); i++) lash(ctx, ...at(-0.13 + 0.05 * i, 0.09 + 0.02 * (i % 2), -0.1 + 0.05 * i, 0.09 + 0.02 * (i % 2)), 0.05);
  }, seen);
}

// A wheel that broke here, leaned on a stone.
function wheel(ctx, x, y, seed, pal, eye) {
  const seen = eye.see(1, 8, 14);
  if (!seen) return;
  rock(ctx, { x: x + 0.45, y, w: 0.7, seed }, pal, eye, false);
  const [cx, cy, r, cut] = [x, y - 0.44, 0.46, 0.6 + 2 * speck(seed, 1)];
  const rim = (k, from = 0, to = 5.4) => {
    const out = [];
    for (let i = 0; i <= 16; i++) out.push(cx + Math.cos(cut + mix(from, to, i / 16)) * r * k * 0.86, cy + Math.sin(cut + mix(from, to, i / 16)) * r * k);
    return out;
  };
  ink(ctx, pal.ink, () => {
    swell(ctx, rim(1), 0.75 * eye.pen, { taper: 0.2 });
    swell(ctx, rim(0.82), 0.45 * eye.pen, { taper: 0.2 });
    swell(ctx, rim(0.2, 0, TAU), 0.6 * eye.pen, { taper: 0 });
    for (let i = 0; i < 8; i++) {
      if (i === 5) continue;
      const a = cut + (i / 8) * TAU;
      const long = i > 6 ? 0.55 : 0.84;
      flick(ctx, cx + Math.cos(a) * r * 0.17, cy + Math.sin(a) * r * 0.2, cx + Math.cos(a) * r * long * 0.86, cy + Math.sin(a) * r * long, 0.06);
    }
    lash(ctx, x - 0.75, y + 0.1, x - 0.36, y + 0.02, 0.05, 0.1);
    blades(ctx, x - 0.25, y + 0.06, 0.32, 6, seed, eye);
  }, seen);
}

// A peddler who rests on a stone beside the pack that he carries.
const PACK = [
  ['flax', [-6.0, 0.06, -6.5, -1.5, -6.3, -3.3, -5.4, -4.1, -4.1, -4.0, -3.3, -3.0, -3.1, -1.2, -3.4, 0.06, -4.6, 0.1], [[-6.2, -2.8, -5.7, -1.6], [-3.7, -3.2, -3.9, -2.2], [-5.9, -0.5, -4.8, -0.3, -3.6, -0.6]]],
  ...[-5.5, -4.3].map((x) => ['strap', [x - 0.13, -4.1, x - 0.13, -4.1, x + 0.13, -4.1, x + 0.13, -4.1, x + 0.2, -2, x + 0.16, 0.08, x + 0.16, 0.08, x - 0.1, 0.08, x - 0.1, 0.08, x - 0.08, -2]]),
  ['madder', [-6.3, -4.2, -6.4, -4.8, -5.9, -5.1, -4.0, -5.0, -3.4, -4.7, -3.5, -4.1, -4.2, -3.9, -5.8, -3.96], [[-5.8, -5.0, -5.5, -4.5, -5.8, -4.0], [-3.9, -4.9, -3.7, -4.5, -4.0, -4.1]]],
  ['copper', [-3.3, -2.2, -3.3, -2.2, -2.3, -2.2, -2.3, -2.2, -2.3, -1.5, -2.5, -1.16, -3.1, -1.16, -3.3, -1.5], [[-3.3, -2.2, -2.9, -2.9, -2.4, -2.2]]],
];
const RESTS = { hip: [-0.2, -2.2], tilt: 0.1, feet: [[1.3, 0.04], [1.84, -0.08]], hands: [[0.9, -2.7], WITH.staff.hands[1]], hold: WITH.staff.hold };
const SELLS = among(...[[{ beard: 'soft', felt: 'walnut' }, 'madder'], [{ beard: 'grey', felt: 'moss', skin: 1 }, 'woad'], [{ felt: 'madder', skin: 4 }, 'walnut']].map(([who, cloth]) => clad({ hat: 'bare', over: 'broad', sleeves: 'linen', hose: 'card', ...who }, cloth, RESTS)));
const resting = (ctx, seed, pal, eye) => {
  parts(ctx, PACK, '', pal, eye, { size: 4, width: 0.45 });
  SELLS(ctx, seed, pal, eye);
};
function peddler(ctx, x, y, seed, pal, eye) {
  const seen = eye.see(1.1, 8, 14);
  if (!seen) return;
  const way = speck(seed, 1) < 0.5 ? 1 : -1;
  const at = (...points) => put(x, y, 1, way, points);
  rock(ctx, { x: x - 0.1 * way, y, w: 0.72, seed }, pal, eye, false);
  if (stand(ctx, resting, x, y, pal, eye, { size: 1.05, turn: way, seed, wide: 0 })) return;
  const pack = smooth(at(-0.98, 0, -1.04, 0.4, -0.94, 0.72, -0.68, 0.78, -0.5, 0.66, -0.46, 0.3, -0.5, 0, -0.98, 0));
  const coat = smooth(at(-0.26, 0.26, -0.24, 0.62, -0.1, 0.84, 0.08, 0.82, 0.14, 0.56, 0.36, 0.44, 0.34, 0.3, 0.1, 0.26, -0.26, 0.26));
  const head = smooth(at(-0.06, 0.86, -0.08, 1, 0.02, 1.08, 0.12, 1.02, 0.12, 0.88, 0.04, 0.82, -0.06, 0.86));
  ink(ctx, pal.card, () => [pack, coat, head].forEach((l) => trace(ctx, l)), seen);
  ink(ctx, pal.red, () => trace(ctx, coat), 0.4 * seen);
  ink(ctx, pal.road, () => trace(ctx, pack), 0.4 * seen);
  ink(ctx, pal.ink, () => {
    for (const l of [pack, coat, head]) swell(ctx, l, 0.5 * eye.pen, { taper: 0.3 });
    for (const v of [0.24, 0.5]) lash(ctx, ...at(-1.02, v, -0.47, v), 0.45 * eye.pen, 0.06);
    lash(ctx, ...at(-0.94, 0.8, -0.56, 0.78), 0.16); // a blanket, rolled up
    trace(ctx, smooth(at(-0.24, 0.98, -0.06, 1.02, -0.04, 1.16, 0.1, 1.15, 0.12, 1.02, 0.28, 0.96, 0.02, 1)));
    for (const u of [0.28, 0.36]) flick(ctx, ...at(u, 0.4, u + 0.02, 0), 0.09);
    for (const u of [0.3, 0.38]) lash(ctx, ...at(u - 0.02, 0.01, u + 0.14, 0.01), 0.05);
    flick(ctx, ...at(0, 0.7, 0.3, 0.5), 0.07);
    flick(ctx, ...at(0.5, 0, 0.3, 1.24), 0.055); // his staff
  }, seen);
}

function hedgehog(ctx, x, y, seed, pal, eye) {
  const seen = eye.see(0.45, 6, 10);
  if (!seen) return;
  const way = speck(seed, 1) < 0.5 ? 1 : -1;
  const at = (...points) => put(x, y, 0.5, way, points);
  ink(ctx, pal.ink, () => {
    for (let i = 0; i < 22; i++) {
      const [a, k] = [Math.PI * spread(i), speck(seed, i + 5)];
      const r = 0.32 + 0.1 * k;
      flick(ctx, ...at(0.22 * Math.cos(a), 0.06 + 0.12 * Math.sin(a), Math.cos(a + 0.25) * r * 1.15 - 0.04, 0.06 + Math.sin(a + 0.25) * r * 0.95), 0.5 * eye.pen);
    }
    trace(ctx, at(0.2, 0.2, 0.52, 0.09, 0.5, 0.05, 0.16, 0.02, -0.3, 0.02, -0.26, 0.12));
    for (const u of [-0.18, 0.12]) lash(ctx, ...at(u, 0.03, u + 0.03, -0.06), 0.03);
  }, seen);
}
const SIGHTS = [shrine, peddler, wheel, shrine, hedgehog];
