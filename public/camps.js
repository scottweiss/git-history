// What moves on the land: camps, banners, battles, carts and a dragon. They are
// drawn in units of their own, `scale` pixels each. A person is 6.75 tall.

import { along } from './grid.js';
import { dice, hash } from './noise.js';
import { TAU, clamp, mix } from './numbers.js';
import { Eye, channels, lash, speck, spread, stroke, trace } from './pen.js';

const HOUR = 36e5;

const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// Up to here everything is drawn as a small sign, in a few strokes. Any closer,
// and there is more and more to see.
const CLOSE = 1.4;

// In a large window everything is drawn larger, and what is a sign elsewhere is still
// one there. So a unit counts for less in it than in windows of the usual size.
function unit(ctx) {
  const m = ctx.getTransform();
  return 0.88 / clamp(Math.min(ctx.canvas.width / m.a / 1500, ctx.canvas.height / m.d / 940), 0.88, 2);
}

// The eye for things that are drawn at `s`, when everything on the map is drawn at
// `scale`: large ones do not show more than small ones. Their lines stay nearly as
// thin as they are from afar. `near` goes from 0 to 1 as signs become drawings, and
// `rests` tells for how long the map has neither grown nor shrunk.
function sight(s, scale = s, clock = 0, one = 1) {
  const eye = new Eye(s, s, { dim: s / scale });
  const more = Math.max(1, (scale * one) / CLOSE);
  eye.pen = (1 + 0.2 * Math.log(more)) / more;
  eye.hair = 0.44 * eye.px; // any thicker, and it takes ten times as long
  eye.one = one;
  eye.near = eye.see(one, CLOSE, 2);
  eye.rests = eye.near ? resting(scale, clock) : 0;
  return eye;
}

// How many times in a row the page has been drawn at this scale. Some things are a few
// whole seconds ahead of others. For those who want no motion there are only whole
// seconds, and each drawing has to be right.
const since = new Map();
let [beat, times] = [0, 0];
function resting(scale, clock) {
  const now = clock % 1;
  if (!now) return Infinity;
  if (Math.abs(now - beat) > 1e-6) [beat, times, spent] = [now, times + 1, 0];
  const key = scale.toFixed(3);
  const last = since.get(key);
  const from = last && times - last.at < 3 ? last.from : times;
  if (since.size > 500) since.clear();
  since.set(key, { from, at: times });
  return times - from;
}

// The two halves of the way from a sign to a drawing. The drawing comes first, on
// top of the sign, and then the sign goes, so that nothing jumps.
function asSign(ctx, near, draw) {
  if (near === 1) return;
  ctx.globalAlpha = clamp(2 - 2 * near);
  draw();
  ctx.globalAlpha = 1;
}

// Not all drawings appear at the same moment: those with more `luck` come earlier.
function asDrawn(ctx, near, draw, luck = 1) {
  const late = 0.5 - 0.5 * luck;
  const much = clamp((2 * near - late) / (1 - late));
  if (!much) return;
  ctx.globalAlpha = much;
  draw();
  ctx.globalAlpha = 1;
}

// Whether any part of a box is on the page.
function inSight(ctx, [left, top, right, low]) {
  const m = ctx.getTransform();
  return m.a * right + m.e > 0 && m.a * left + m.e < ctx.canvas.width && m.d * low + m.f > 0 && m.d * top + m.f < ctx.canvas.height;
}

// Draws something in a box of its own, `size` pixels a unit, with its spot at [ox, oy].
// With `way` at -1 it looks to the left.
function picture(size, [left, top, right, low], way, draw) {
  const [before, after] = way < 0 ? [right, -left] : [-left, right];
  const [ox, oy] = [Math.ceil(before * size) + 1, Math.ceil(-top * size) + 1];
  const canvas = new OffscreenCanvas(ox + Math.ceil(after * size) + 1, oy + Math.ceil(low * size) + 1);
  // Such small ones are made quicker without the graphics card.
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.setTransform(way * size, 0, 0, size, ox, oy);
  pen.lineJoin = pen.lineCap = 'round';
  draw(pen);
  return { canvas, ox, oy, size, room: canvas.width * canvas.height };
}

// Pictures of what stands still, or of one step of what moves.
const kept = new Map();
const ROOM = 8e6; // how many pixels they may take together
let taken = 0;
let spent = 0; // milliseconds that new ones took at this moment

// Puts something down at whole pixels, where it is sharp. It is drawn once, in a box
// around its spot, and that picture is kept. While the map grows or shrinks it is
// stretched, until it is too far off or the map has come to rest, as it would take
// far too long to draw everybody anew each time. Only a few become new at once, and
// whoever is not there yet comes a moment later.
function put(ctx, eye, name, x, y, box, draw, way = 1) {
  const m = ctx.getTransform();
  const size = m.a;
  const [px, py] = [m.a * x + m.e, m.d * y + m.f];
  const wide = Math.max(-box[0], box[2]) * size;
  if (px + wide < 0 || px - wide > ctx.canvas.width || py + box[3] * size < 0 || py + box[1] * size > ctx.canvas.height) return;
  const key = `${name} ${Math.round(eye.dim * 100)} ${way}`;
  let p = kept.get(key);
  const off = p ? size / p.size : 0;
  // Sizes that should be the same can differ in their last digits.
  const same = Math.abs(off - 1) < 0.001;
  const worn = !same && (off < 0.5 || off > 1.6 || eye.rests > 2);
  const fresh = (!p && spent < 8) || (worn && spent < 4) || (!same && eye.rests === Infinity);
  if (fresh) {
    const began = performance.now();
    taken -= p?.room ?? 0;
    p = picture(size, box, way, draw);
    taken += p.room;
    spent += performance.now() - began;
  }
  if (!p) return;
  // The last one used is the last to go.
  kept.delete(key);
  kept.set(key, p);
  for (const [first, { room }] of kept) {
    if (taken < ROOM || first === key) break;
    taken -= room;
    kept.delete(first);
  }
  const fit = fresh || same ? 1 : off;
  const [ax, ay] = fit === 1 ? [Math.round(px), Math.round(py)] : [px, py];
  ctx.drawImage(p.canvas, (ax - p.ox * fit - m.e) / m.a, (ay - p.oy * fit - m.f) / m.d, (p.canvas.width * fit) / m.a, (p.canvas.height * fit) / m.d);
}

// A closed line that runs softly past its points. A point given twice is a corner.
function soft(ctx, line) {
  const n = line.length;
  for (let i = 0; i <= n; i += 2) {
    const [a, b, c, d] = [line[i % n], line[(i + 1) % n], line[(i + 2) % n], line[(i + 3) % n]];
    if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
    else ctx.moveTo((a + c) / 2, (b + d) / 2);
  }
  ctx.closePath();
}

// An open line that does the same between its ends.
function bend(ctx, line, go = false) {
  const n = line.length;
  ctx[go ? 'lineTo' : 'moveTo'](line[0], line[1]);
  for (let i = 2; i < n - 4; i += 2) ctx.quadraticCurveTo(line[i], line[i + 1], (line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2);
  if (n > 4) ctx.quadraticCurveTo(line[n - 4], line[n - 3], line[n - 2], line[n - 1]);
  else ctx.lineTo(line[2], line[3]);
}

const path = (draw, ...about) => {
  const p = new Path2D();
  draw(p, ...about);
  return p;
};

// Fills a shape and goes around it with the pen, which leans on the lower right,
// where no light falls.
function form(ctx, p, color, pal, eye, width = 0.55) {
  const w = width * eye.pen;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = w;
  ctx.save();
  ctx.translate(w * 0.32, w * 0.32);
  ctx.stroke(p);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.stroke(p);
}

// The same for what moves, in one go: shapes that touch get one outline around all
// of them, as the line is drawn first and half of it is covered.
function joined(ctx, p, color, pal, eye, width = 0.55) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.3 * width * eye.pen;
  ctx.stroke(p);
  ctx.fillStyle = color;
  ctx.fill(p);
}

// Draws only within a shape.
function within(ctx, p, draw) {
  ctx.save();
  ctx.clip(p);
  draw(ctx);
  ctx.restore();
}

// Thin lines, once there is something to see of them.
function fine(ctx, seen, pal, eye, draw, width = 1) {
  if (!seen) return;
  ctx.globalAlpha = seen;
  ctx.strokeStyle = ctx.fillStyle = pal.ink;
  ctx.lineWidth = eye.hair * width;
  ctx.beginPath();
  draw(ctx);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Something between two colors.
function between(a, b, t) {
  const [p, q] = [channels(a), channels(b)];
  return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], t)))})`;
}
const paint = (name, color, pal) => ({ cloth: color, pale: between(pal.soft, pal.card, 0.5) })[name] ?? pal[name] ?? name;

// Small things are lists of parts: the paint, the shape, and the fine lines on
// it. A part without paint is only lines.
function parts(ctx, list, color, pal, eye, { size = 1, width = 0.45, from = 12 } = {}) {
  const close = eye.see(size, from, from * 1.6);
  for (const [tint, line, marks = []] of list) {
    if (tint) form(ctx, path(typeof line === 'function' ? line : (p) => soft(p, line)), paint(tint, color, pal), pal, eye, width);
    else {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = width * eye.pen;
      ctx.beginPath();
      for (const l of line) bend(ctx, l);
      ctx.stroke();
    }
    fine(ctx, close, pal, eye, () => {
      for (const m of marks) bend(ctx, m);
    });
  }
}
const round = (x, y, w, h = w) => (p) => {
  p.moveTo(x + w, y);
  p.ellipse(x, y, w, h, 0, 0, TAU);
};

// The shadow at the foot of something, in level lines to the right.
function shadow(ctx, x, y, wide, pal, eye, seen = 1) {
  if (!seen) return;
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.62 * seen;
  ctx.beginPath();
  const gap = Math.max(0.16, 1.7 * eye.px);
  for (let i = 0; i < 7; i++) {
    const v = spread(i) * wide * 0.17;
    if (i * gap > wide * 0.2) break;
    const [a, b] = [x + wide * (0.05 + 0.4 * speck(i, x + 3)) - wide * 0.2, x + wide * (0.75 + 0.5 * speck(x + 7, i)) - v * 1.5];
    lash(ctx, a, y + v, b, y + v + 0.02, 0.55 * eye.px);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Where the knee or the elbow is, between two joints. `way` is the side it bends to.
function joint([ax, ay], [bx, by], long, way) {
  const [dx, dy] = [bx - ax, by - ay];
  const far = Math.hypot(dx, dy) || 1;
  const out = way * Math.sqrt(Math.max(0, long * long - (far * far) / 4));
  return [(ax + bx) / 2 + (dy / far) * out, (ay + by) / 2 - (dx / far) * out];
}

// An arm or a leg through three joints, as wide as said at each of them.
function limb(ctx, a, b, c, [p, q, r]) {
  const off = ([ux, uy], [vx, vy], w) => {
    const far = Math.hypot(vx - ux, vy - uy) || 1;
    return [(-(vy - uy) / far) * w, ((vx - ux) / far) * w];
  };
  const [n, m, o] = [off(a, b, p), off(a, c, q), off(b, c, r)];
  const past = (side) => [2 * (b[0] + side * m[0]) - (a[0] + side * n[0] + c[0] + side * o[0]) / 2, 2 * (b[1] + side * m[1]) - (a[1] + side * n[1] + c[1] + side * o[1]) / 2];
  ctx.moveTo(a[0] + n[0], a[1] + n[1]);
  ctx.quadraticCurveTo(...past(1), c[0] + o[0], c[1] + o[1]);
  ctx.lineTo(c[0] - o[0], c[1] - o[1]);
  ctx.quadraticCurveTo(...past(-1), a[0] - n[0], a[1] - n[1]);
  ctx.quadraticCurveTo(a[0] + n[1] * 1.6, a[1] - n[0] * 1.6, a[0] + n[0], a[1] + n[1]);
  ctx.closePath();
}

// A stick of some kind: one dark line, and up close the wood within it.
function stick(ctx, line, width, pal, eye, wood = pal.soft) {
  const w = Math.max(width, 0.55 * eye.pen);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = w + 0.7 * eye.px * clamp(eye.k * eye.one - CLOSE);
  ctx.beginPath();
  trace(ctx, line);
  ctx.stroke();
  const inner = w - 1.1 * eye.px;
  if (inner < 0.3 * eye.px) return;
  ctx.strokeStyle = wood;
  ctx.lineWidth = inner;
  ctx.stroke();
}

const HEAD = [-0.44, -0.5, -0.1, -0.8, 0.36, -0.74, 0.5, -0.36, 0.53, -0.12, 0.76, 0.12, 0.55, 0.2, 0.55, 0.46, 0.34, 0.78, -0.04, 0.68, -0.36, 0.42, -0.56, 0.08];
const BEARD = [0.6, 0.24, 0.58, 0.62, 0.36, 1.12, 0.06, 0.92, -0.28, 0.5, -0.36, 0.1, -0.1, 0.34, 0.24, 0.36];
const HAIR = [0.42, -0.62, 0.3, -0.92, -0.2, -0.96, -0.64, -0.62, -0.72, 0.1, -0.5, 0.6, -0.26, 0.5, -0.28, -0.1, 0, -0.42];

// What is on their heads, looking to the right: the color, the shape, and lines on it.
const HATS = {
  kettle: [
    ['card', [-0.66, -0.3, -0.6, -0.9, 0, -1.3, 0.6, -0.9, 0.66, -0.3], [[-0.1, -1.2, -0.06, -0.8, -0.1, -0.5], [0.38, -1.02, 0.46, -0.72, 0.46, -0.5]]],
    ['card', [-1.2, -0.24, -0.62, -0.56, 0, -0.62, 0.62, -0.56, 1.22, -0.2, 0.62, -0.18, 0, -0.1, -0.62, -0.16], []],
  ],
  nasal: [
    ['card', [-0.68, -0.04, -0.68, -0.04, -0.66, -0.72, -0.12, -1.48, -0.12, -1.48, 0.5, -0.86, 0.66, -0.16, 0.66, -0.16], [[-0.1, -1.3, 0.12, -0.8, 0.2, -0.3], [-0.66, -0.26, 0, -0.34, 0.64, -0.36]]],
    ['card', [0.4, -0.34, 0.4, -0.34, 0.6, -0.34, 0.74, 0.16, 0.56, 0.2], []],
  ],
  mail: [
    ['card', [-0.62, -0.6, -0.86, 0.3, -1.06, 1.12, 0, 1.4, 1.0, 1.06, 0.62, 0.62, 0.2, 0.62, 0.02, 0.1, 0.1, -0.5], 'mail'],
    ['card', [-0.74, 0.16, -0.74, 0.16, -0.74, -0.7, -0.16, -1.42, -0.16, -1.42, 0.5, -0.86, 0.6, -0.34, 0.6, -0.34, 0.14, -0.3, 0, 0.12, 0, 0.12], [[-0.16, -1.36, -0.3, -0.8, -0.34, 0.1], [-0.72, -0.02, -0.34, 0.06, 0, -0.02]]],
  ],
  hood: [
    ['cloth', [0.46, -0.6, 0.3, -1.02, -0.3, -1.06, -0.96, -0.72, -1.5, -0.1, -1.34, 0.1, -0.86, -0.2, -0.86, 0.5, -1.02, 1.1, 0, 1.36, 0.9, 1.06, 0.5, 0.7, 0.1, 0.66, -0.04, 0.1, 0.1, -0.4], [[-0.42, -0.7, -0.56, 0, -0.5, 0.7], [-0.1, 0.74, -0.14, 1.0, -0.06, 1.24], [0.4, 0.8, 0.46, 1.0, 0.44, 1.14]]],
  ],
  helm: [
    ['card', [-0.62, 0.82, -0.62, 0.82, -0.72, -0.56, -0.5, -1.0, -0.5, -1.0, 0.36, -1.04, 0.36, -1.04, 0.72, -0.56, 0.84, 0.5, 0.84, 0.5, 0.3, 1.0, -0.2, 0.96], [[-0.68, -0.4, 0.1, -0.44, 0.74, -0.42], [0.34, -1.0, 0.4, -0.2, 0.36, 0.9], [0.5, 0.2, 0.52, 0.24], [0.64, 0.16, 0.66, 0.2], [0.52, 0.5, 0.54, 0.54], [0.66, 0.44, 0.68, 0.48]]],
    ['ink', [-0.06, -0.24, -0.06, -0.24, 0.78, -0.26, 0.78, -0.26, 0.78, -0.08, 0.78, -0.08, -0.04, -0.06, -0.04, -0.06], []],
  ],
  cap: [
    ['cloth', [-0.7, -0.34, -0.84, -0.86, -0.3, -1.24, 0.4, -1.06, 0.66, -0.5, 0.2, -0.4], [[-0.6, -0.5, -0.1, -0.62, 0.5, -0.6]]],
  ],
  bare: [],
};

// The hats of the captains carry feathers.
const PLUME = [-0.12, -1.3, -0.5, -1.9, -1.2, -2.2, -2.0, -1.9, -2.4, -1.2, -1.9, -1.4, -1.5, -1.3, -1.2, -1.1, -0.8, -1.3, -0.4, -1.1];

// What ends the shafts they carry, above the hand that holds them: the shape and
// the lines on it, from the top of the shaft.
const BLADES = {
  spear: [[0, -1.7, 0, -1.7, 0.34, -0.66, 0.12, 0.1, 0.12, 0.1, -0.12, 0.1, -0.12, 0.1, -0.34, -0.66], [[0, -1.4, 0, 0.1]]],
  halberd: [[0, -2.0, 0, -2.0, 0.12, -1.0, 0.12, -1.0, 0.9, -1.3, 0.9, -1.3, 1.12, -0.6, 0.86, 0.1, 0.86, 0.1, 0.12, -0.2, 0.12, -0.2, 0.1, 0.4, 0.1, 0.4, -0.1, 0.4, -0.1, 0.4, -0.12, -0.3, -0.12, -0.3, -0.86, -0.3, -0.86, -0.3, -0.12, -0.8, -0.12, -0.8], [[0.76, -1.1, 0.92, -0.6, 0.74, -0.06], [0, -1.6, 0, 0.3]]],
  bill: [[-0.1, 0.2, -0.1, 0.2, -0.16, -0.9, 0.06, -1.7, 0.7, -2.2, 0.7, -2.2, 0.56, -1.4, 0.5, -0.6, 0.12, 0.2, 0.12, 0.2], [[0.5, -1.8, 0.24, -1.1, 0.1, -0.1]]],
  hammer: [[0, -1.2, 0, -1.2, 0.12, -0.5, 0.12, -0.5, 0.62, -0.6, 0.62, -0.6, 0.64, -0.06, 0.64, -0.06, 0.12, -0.12, 0.12, -0.12, 0.12, 0.3, 0.12, 0.3, -0.12, 0.3, -0.12, 0.3, -0.12, -0.12, -0.12, -0.12, -0.86, 0.12, -0.86, 0.12, -0.12, -0.5, -0.12, -0.5], [[0.42, -0.54, 0.42, -0.1]]],
  fork: [[0, -1.9, 0, -1.9, 0.14, -0.6, 0.5, -0.7, 0.66, -1.4, 0.66, -1.4, 0.74, -0.4, 0.14, 0.1, 0.12, 0.3, 0.12, 0.3, -0.12, 0.3, -0.12, 0.3, -0.14, 0.1, -0.74, -0.4, -0.66, -1.4, -0.66, -1.4, -0.5, -0.7, -0.14, -0.6], []],
};

const SHIELD = [-0.86, -1.02, -0.86, -1.02, 0, -1.12, 0.86, -1.02, 0.86, -1.02, 0.9, 0.1, 0.5, 0.86, 0, 1.3, 0, 1.3, -0.5, 0.86, -0.9, 0.1];

// Small rings, as mail is made of.
function rings(ctx, x, y, wide, high, eye) {
  const gap = Math.max(0.17, 1.5 * eye.px);
  for (let j = 0; j * gap < high; j++) {
    for (let i = 0; i * gap < wide; i++) {
      const [a, b] = [x + (i + (j % 2) / 2) * gap, y + j * gap];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(a + gap * 0.5, b + gap * 0.62, a + gap, b);
    }
  }
}

// A head that looks to the right, with whatever is on it.
function face(ctx, { hat = 'kettle', beard, plume, cloth }, color, pal, eye) {
  const [near, close] = [eye.see(1.5, 3, 5), eye.see(1.5, 5, 7.6)];
  const tint = { card: pal.card, cloth: cloth ?? color, soft: pal.soft, ink: pal.ink };
  if (plume) form(ctx, path(soft, PLUME), color, pal, eye, 0.4);
  if (hat !== 'helm') {
    form(ctx, path(soft, HEAD), pal.card, pal, eye, 0.45);
    if (hat === 'bare') form(ctx, path(soft, HAIR), pal.soft, pal, eye, 0.4);
    if (beard) form(ctx, path(soft, BEARD), beard === 'grey' ? pal.card : pal.soft, pal, eye, 0.36);
    fine(ctx, near, pal, eye, () => {
      for (const x of [0.14, 0.46]) {
        ctx.moveTo(x, -0.14);
        ctx.lineTo(x + 0.02, 0);
      }
    }, 1.9);
    fine(ctx, close, pal, eye, () => {
      // Brows, the nose, the mouth, and the shade under the cheek.
      bend(ctx, [0, -0.28, 0.12, -0.34, 0.24, -0.28]);
      bend(ctx, [0.4, -0.3, 0.44, -0.02, 0.62, 0.16, 0.44, 0.2]);
      if (!beard) bend(ctx, [0.2, 0.42, 0.34, 0.46, 0.46, 0.4]);
      for (let i = 0; i < 4; i++) bend(ctx, [-0.32 + i * 0.1, 0.1 + i * 0.1, -0.24 + i * 0.1, 0.24 + i * 0.09, -0.14 + i * 0.1, 0.32 + i * 0.08]);
      if (beard) for (let i = 0; i < 5; i++) bend(ctx, [-0.12 + i * 0.13, 0.42 + (i % 2) * 0.06, 0 + i * 0.11, 0.66, 0.12 + i * 0.08, 0.86 - Math.abs(i - 2) * 0.05]);
    });
  }
  for (const [paint, line, marks] of HATS[hat]) {
    const p = path(soft, line);
    form(ctx, p, tint[paint], pal, eye, 0.45);
    if (paint === 'ink') continue;
    fine(ctx, close, pal, eye, () => {
      if (marks === 'mail') return;
      for (const m of marks) bend(ctx, m);
    });
    if (!close) continue;
    within(ctx, p, () => fine(ctx, close, pal, eye, () => {
      if (marks === 'mail') return rings(ctx, -1.1, -0.5, 2.2, 2, eye);
      // Shade on the back and below.
      for (let i = 0; i < 9; i++) bend(ctx, [0.86 - i * 0.12, -1.3 + i * 0.03, 0.96 - i * 0.12, -0.7, 0.8 - i * 0.12, 0.2 - i * 0.04]);
    }));
  }
}

const upright = { hip: [0, -2.95], tilt: 0, nod: 0, feet: [[-0.62, 0.04], [0.6, -0.08]], hands: [[-0.86, -3.1], [1.9, -4.3]] };

// Somebody who looks to the right. The pose says where the hips, feet and hands
// are, and knees and elbows follow. The first hand and foot are the nearer ones.
function man(ctx, who, pose, color, pal, eye) {
  const { hip: [hx, hy], tilt, nod, feet, hands } = { ...upright, ...pose };
  const [near, close] = [eye.see(6.75, 13, 21), eye.see(6.75, 20, 32)];
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  // From the hips up, everything leans as the body does.
  const up = (x, y) => [hx + x * c - y * s, hy + x * s + y * c];
  const tops = [up(-0.72, -1.72), up(0.7, -1.76)];
  const [coat, hose] = [who.coat ? pal[who.coat] : color, pal[who.hose ?? 'soft']];

  const leg = (i) => {
    const from = [hx + (i ? 0.34 : -0.34), hy - 0.1];
    const knee = joint(from, feet[i], 1.56, 1);
    form(ctx, path(limb, from, knee, [feet[i][0], feet[i][1] - 0.3], [0.44, 0.36, 0.24]), hose, pal, eye, 0.45);
    // Boots come up to the calf.
    const [x, y] = feet[i];
    const [lx, ly] = [knee[0] - x, knee[1] - y];
    const far = Math.hypot(lx, ly) || 1;
    const [tx, ty] = [x + (lx / far) * 1.0, y + (ly / far) * 1.0];
    form(ctx, path(soft, [tx - 0.3, ty, tx - 0.3, ty, x - 0.26, y - 0.4, x - 0.34, y, x - 0.34, y, x + 0.4, y + 0.06, x + 0.82, y, x + 0.72, y - 0.2, x + 0.28, y - 0.4, tx + 0.3, ty, tx + 0.3, ty]), i || !near ? pal.soft : between(pal.soft, pal.card, 0.45), pal, eye, 0.45);
    fine(ctx, close, pal, eye, () => {
      bend(ctx, [tx - 0.32, ty + 0.18, tx, ty + 0.26, tx + 0.32, ty + 0.18]);
      for (let k = 0; k < 3; k++) bend(ctx, [x - 0.02 + k * 0.1, y - 0.62 + k * 0.12, x + 0.12 + k * 0.1, y - 0.5 + k * 0.12, x + 0.2 + k * 0.1, y - 0.5 + k * 0.12]);
    });
    return knee;
  };
  const arm = (i) => {
    const elbow = joint(tops[i], hands[i], 0.98, who.elbow?.[i] ?? -1);
    form(ctx, path(limb, tops[i], elbow, hands[i], [0.38, 0.3, 0.2]), who.sleeves ? pal[who.sleeves] : pal.card, pal, eye, 0.45);
    if (close && !who.sleeves) within(ctx, path(limb, tops[i], elbow, hands[i], [0.38, 0.3, 0.2]), () => fine(ctx, close, pal, eye, () => rings(ctx, Math.min(tops[i][0], elbow[0], hands[i][0]) - 0.4, Math.min(tops[i][1], hands[i][1]) - 0.4, 3, 3, eye)));
    const [x, y] = hands[i];
    form(ctx, path((p) => p.ellipse(x, y, 0.25, 0.23, 0, 0, TAU)), pal.card, pal, eye, 0.4);
  };

  const far = leg(1);
  who.hold?.(ctx, hands[1], pal, eye);
  arm(1);
  const knee = leg(0);

  // The coat: its skirt goes where the knees go, and lies over them when he sits.
  const sits = hy > -2.3;
  const [low, high] = [Math.min(hx - 0.98, knee[0] - 0.42, far[0] - 0.42), Math.max(hx + 0.98, far[0] + 0.42, knee[0] + 0.42)];
  const foot = hy + (sits ? 0.5 : 1.02);
  const at = (t) => mix(low, high, t);
  const hem = sits
    ? [low, foot, low, foot, at(0.4), foot + 0.12, knee[0] + 0.1, knee[1] + 0.9, knee[0] + 0.5, knee[1] + 0.5, knee[0] + 0.36, knee[1] - 0.36]
    : [low, foot, low, foot, at(0.25), foot + 0.18, at(0.5), foot + 0.02, at(0.75), foot + 0.2, high, foot, high, foot];
  const line = [
    ...up(-0.4, -2.06), ...up(-0.98, -1.86), ...up(-0.86, -1.1), ...up(-0.66, -0.42), ...hem,
    ...up(0.68, -0.42), ...up(0.88, -1.1), ...up(0.96, -1.9), ...up(0.4, -2.08),
  ];
  const cloth = path(soft, line);
  form(ctx, cloth, coat, pal, eye, 0.55);
  const [bx, by] = up(0, -0.42);
  if (near && !sits) within(ctx, cloth, () => {
    // Folds fall from the belt, and the right side is in shade.
    fine(ctx, near, pal, eye, () => {
      for (const [t, k] of [[0.16, 0.5], [0.34, 0.8], [0.52, 0.6], [0.7, 0.9], [0.86, 0.75]]) bend(ctx, [bx + (t - 0.5) * 1.1, by + 0.16, mix(bx + (t - 0.5) * 1.2, at(t), 0.5), by + 0.8 * k, at(t) + 0.04, by + 0.3 + 1.2 * k]);
    }, 1.2);
    fine(ctx, close, pal, eye, () => {
      for (let i = 0; i < 7; i++) {
        const [px, py] = up(0.92 - i * 0.05, -1.7 + i * 0.2);
        ctx.moveTo(px, py);
        ctx.lineTo(px - 0.5 + i * 0.03, py + 0.2);
      }
      for (let i = 0; i < 6; i++) {
        ctx.moveTo(high - 0.02 - i * 0.035, foot - 0.08 - i * 0.17);
        ctx.lineTo(high - 0.42 - (i % 2) * 0.12, foot + 0.06 - i * 0.17);
      }
    });
  });
  // The belt, its buckle and its loose end.
  if (near) {
    const belt = [...up(-0.7, -0.4), ...up(0, -0.28), ...up(0.72, -0.4)];
    ctx.globalAlpha = near;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    bend(ctx, belt);
    ctx.moveTo(bx + 0.12, by + 0.1);
    ctx.lineTo(bx + 0.2, by + 0.72);
    ctx.stroke();
    ctx.fillStyle = pal.card;
    ctx.fillRect(bx - 0.08, by - 0.06, 0.3, 0.26);
    ctx.globalAlpha = 1;
  }
  who.front?.(ctx);
  if (who.near !== false) {
    arm(0);
    who.carry?.(ctx, hands[0], pal, eye);
  }
  const [ox, oy] = up(0.02, -2.76);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(tilt * 0.5 + nod);
  face(ctx, who, color, pal, eye);
  ctx.restore();
}

// The outline of a horse that looks to the right, 5.9 tall at the withers. The
// neck comes first, as it can be lowered.
const CREST = [1.35, -5.8, 2.0, -6.7, 2.7, -7.75, 3.45, -8.5, 4.05, -8.3, 4.5, -7.6, 5.05, -6.75, 5.3, -6.35, 5.1, -5.9, 4.7, -5.95, 4.2, -6.5, 3.7, -6.75, 3.35, -6.3, 2.95, -5.3, 2.6, -4.6];
const TRUNK = [2.5, -3.75, 1.9, -3.2, 1.0, -3.0, 0, -2.95, -1.2, -3.2, -2.1, -3.0, -2.9, -3.2, -3.45, -4.0, -3.45, -4.8, -2.9, -5.6, -2.1, -5.85, -1.0, -5.55, 0.2, -5.45];

const turned = (line, x, y, angle) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const out = [];
  for (let i = 0; i < line.length; i += 2) out.push(x + (line[i] - x) * c - (line[i + 1] - y) * s, y + (line[i] - x) * s + (line[i + 1] - y) * c);
  return out;
};

// Where a foot is in a walk: down and carried back for the most part, then up
// and forward.
function pace(t, long, high) {
  const u = ((t % 1) + 1) % 1;
  if (u < 0.6) return [long * (1 - (2 * u) / 0.6), 0];
  const v = (u - 0.6) / 0.4;
  return [long * (2 * v * v * (3 - 2 * v) - 1), -high * Math.sin(Math.PI * v)];
}

// A leg of a horse: straight bones, and a knee that stands out.
function shank(ctx, a, b, c, [p, q, r]) {
  const side = (u, v, w) => {
    const far = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
    return [(-(v[1] - u[1]) / far) * w, ((v[0] - u[0]) / far) * w];
  };
  const [n, m, o] = [side(a, b, p), side(a, c, q), side(b, c, r)];
  const above = blend(a, b, 0.72);
  const below = blend(b, c, 0.3);
  const thin = q * 0.86;
  const run = [];
  for (const k of [1, -1]) {
    const half = [[a, n, 1], [above, side(a, b, thin), 1], [b, m, 1], [below, side(b, c, thin * 0.9), 1], [c, o, 1]].map(([[x, y], [dx, dy]]) => [x + k * dx, y + k * dy]);
    run.push(...(k > 0 ? half : half.reverse()));
  }
  run.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
}

// `bow` lowers the head. `gait` is where it is in its step, or nothing when it stands.
function horse(ctx, { coat = 'pale', bow = 0, gait = null, cloth = false }, color, pal, eye) {
  const [near, close] = [eye.see(6, 12, 20), eye.see(6, 20, 32)];
  const fur = paint(coat, color, pal);
  const dark = coat === 'card' ? paint('pale', color, pal) : pal.soft;
  const foot = (i, x, still) => {
    if (gait === null) return [x + still, 0];
    const [a, b] = pace(gait + [0, 0.5, 0.25, 0.75][i], 1.5, 1);
    return [x + a, b];
  };
  const leg = (i, from, to, way, widths, far) => {
    const knee = joint(from, [to[0], to[1] - 0.45], way > 0 ? 1.5 : 1.72, way);
    const p = path(shank, from, knee, [to[0], to[1] - 0.4], widths);
    ctx.fillStyle = far ? dark : fur;
    ctx.fill(p);
    // Its top runs on into the body.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-9, far ? -9 : from[1] + 0.5, 18, 18);
    ctx.clip();
    form(ctx, p, far ? dark : fur, pal, eye, 0.5);
    ctx.restore();
    const [x, y] = to;
    form(ctx, path(soft, [x - 0.28, y, x - 0.28, y, x - 0.2, y - 0.5, x + 0.18, y - 0.52, x + 0.42, y, x + 0.42, y]), pal.ink, pal, eye, 0.4);
    if (!far) fine(ctx, close, pal, eye, () => {
      for (let k = 0; k < 5; k++) {
        const [a, b] = [mix(knee[0], x, k / 6), mix(knee[1], y, k / 6)];
        ctx.moveTo(a + 0.05, b);
        ctx.lineTo(a + 0.22, b + 0.12);
      }
    });
  };
  leg(1, [1.95, -3.5], foot(1, 2.25, 0.1), 1, [0.5, 0.34, 0.2], true);
  leg(3, [-2.3, -3.6], foot(3, -2.1, 0.1), -1, [0.8, 0.34, 0.22], true);

  // The tail hangs behind.
  const swing = gait === null ? 0 : Math.sin(gait * TAU) * 0.3;
  const tail = path(soft, [-3.1, -5.3, -3.6, -5.2, -4.2, -4.2, -4.3 + swing, -2.6, -4.0 + swing, -1.4, -3.9 + swing, -1.4, -3.5 + swing, -2.6, -3.4, -3.8, -3.2, -4.6]);
  form(ctx, tail, dark, pal, eye, 0.45);
  fine(ctx, close, pal, eye, () => {
    for (let i = 0; i < 4; i++) bend(ctx, [-3.3 - i * 0.1, -5.0 + i * 0.1, -3.7 - i * 0.12, -3.8, -3.62 - i * 0.14 + swing, -2 - i * 0.1]);
  });

  const neck = turned(CREST, 1.9, -4.9, bow);
  const body = path(soft, [...neck, ...TRUNK]);
  form(ctx, body, fur, pal, eye, 0.55);
  if (near) within(ctx, body, () => {
    fine(ctx, near, pal, eye, () => {
      // Hatching under the belly, on the rump and along the throat.
      for (let i = 0; i < 26; i++) {
        const x = -3.3 + i * 0.22;
        ctx.moveTo(x, -2.9);
        ctx.lineTo(x + 0.34, -3.35 - 0.35 * speck(i, 3));
      }
      for (let i = 0; i < 8; i++) bend(ctx, [-3.5, -3.6 - i * 0.2, -3.2, -3.5 - i * 0.2, -2.9 + (i % 3) * 0.12, -3.6 - i * 0.18]);
      bend(ctx, [1.3, -5.2, 1.75, -4.4, 1.5, -3.5]);
      bend(ctx, [-1.6, -5.2, -1.9, -4.2, -1.6, -3.4]);
    });
  });
  if (cloth) {
    // A cloth in the color of the house under the saddle.
    form(ctx, path(soft, [-1.3, -5.6, -1.3, -5.6, 1.0, -5.75, 1.0, -5.75, 1.15, -3.5, 1.15, -3.5, 0, -3.3, -1.4, -3.6, -1.4, -3.6]), color, pal, eye, 0.5);
    fine(ctx, close, pal, eye, () => {
      bend(ctx, [-1.25, -3.9, 0, -3.6, 1.05, -3.78]);
      bend(ctx, [-0.8, -5.4, -0.9, -4.6, -0.8, -3.9]);
      bend(ctx, [0.6, -5.5, 0.7, -4.6, 0.6, -3.9]);
    });
    form(ctx, path(soft, [-1.2, -5.9, -0.8, -6.1, -0.1, -5.7, 0.7, -6.35, 0.95, -6.1, 0.8, -5.2, 0.1, -4.8, -0.7, -5.1]), pal.soft, pal, eye, 0.5);
    fine(ctx, near, pal, eye, () => {
      ctx.moveTo(0.1, -4.9);
      ctx.lineTo(0.2, -3.2);
      ctx.rect(0, -3.2, 0.5, 0.45);
    }, 1.4);
  }
  leg(0, [1.6, -3.7], foot(0, 1.6, -0.1), 1, [0.62, 0.36, 0.22], false);
  leg(2, [-2.5, -3.8], foot(2, -2.7, -0.1), -1, [1.0, 0.36, 0.24], false);

  // The mane, an ear, the eye and the nostril.
  const at = (x, y) => turned([x, y], 1.9, -4.9, bow);
  const [ex, ey] = at(3.75, -8.35);
  form(ctx, path(soft, turned([3.4, -8.3, 3.4, -8.3, 3.75, -9.2, 3.75, -9.2, 4.0, -8.3, 4.0, -8.3], 1.9, -4.9, bow)), fur, pal, eye, 0.42);
  form(ctx, path(soft, turned([3.9, -8.5, 3.2, -8.7, 2.3, -7.6, 1.5, -6.3, 1.3, -5.7, 1.8, -5.6, 2.4, -6.1, 2.9, -7.1, 3.5, -7.6], 1.9, -4.9, bow)), dark, pal, eye, 0.42);
  fine(ctx, close, pal, eye, () => {
    for (let i = 0; i < 6; i++) bend(ctx, turned([3.2 - i * 0.32, -8.2 + i * 0.45, 3.1 - i * 0.3, -7.6 + i * 0.42, 3.0 - i * 0.24, -7.2 + i * 0.32], 1.9, -4.9, bow));
  });
  fine(ctx, near, pal, eye, () => {
    const [a, b] = at(4.25, -7.55);
    ctx.moveTo(a + 0.12, b);
    ctx.arc(a, b, 0.12, 0, TAU);
    const [c, d] = at(5.0, -6.45);
    ctx.moveTo(c, d);
    ctx.lineTo(c + 0.1, d + 0.08);
    bend(ctx, turned([4.95, -6.0, 4.7, -6.2, 4.55, -6.15], 1.9, -4.9, bow));
    bend(ctx, turned([3.75, -6.8, 3.9, -7.2, 3.7, -7.7], 1.9, -4.9, bow));
  }, 1.6);
  // The bridle.
  fine(ctx, near, pal, eye, () => {
    for (const l of [[3.75, -8.3, 4.1, -7.2, 4.1, -6.6], [4.75, -7.2, 4.6, -6.6, 4.45, -6.25], [4.1, -7.0, 4.5, -6.9, 4.8, -7.0]]) bend(ctx, turned(l, 1.9, -4.9, bow));
  }, 1.8);
  return { mouth: at(4.75, -6.15), ear: [ex, ey] };
}

// A round tent, `r` wide to either side. Its cloth hangs from the pole to the
// ground: `u` goes across it from -1 to 1, and `t` down it from 0 to 1.
const canvasAt = (r) => (u, t) => [u * r * (0.4 * t * (1 - t) + t * t), -r * (1.35 * (1 - t) ** 2 + 1.2 * t * (1 - t)) + r * 0.17 * t * t * Math.sqrt(Math.max(0, 1 - u * u))];

// From afar it is two triangles.
function tentSign(ctx, dx, dy, r, color, pal) {
  ctx.beginPath();
  ctx.moveTo(dx - r, dy);
  ctx.quadraticCurveTo(dx - r * 0.2, dy - r * 0.6, dx, dy - r * 1.35);
  ctx.quadraticCurveTo(dx + r * 0.2, dy - r * 0.6, dx + r, dy);
  ctx.closePath();
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(dx, dy - r * 1.35);
  ctx.lineTo(dx - r * 0.24, dy);
  ctx.lineTo(dx + r * 0.34, dy);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function tent(ctx, r, seed, color, pal, eye) {
  const [near, close] = [eye.see(r, 8, 13), eye.see(r, 17, 27)];
  const luck = (i) => speck(seed, i);
  const at = canvasAt(r);
  const down = (u, from, to, n = 5) => Array.from({ length: n + 1 }, (_, i) => at(u, mix(from, to, i / n))).flat();
  const across = (t, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => at(mix(from, to, i / n), t)).flat();
  const ropes = (list) => {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = eye.px * 0.6;
    ctx.beginPath();
    for (const [u, x, y] of list) {
      ctx.moveTo(...at(u, 0.6));
      ctx.lineTo(x * r, y * r);
    }
    ctx.stroke();
  };

  shadow(ctx, r * 0.5, r * 0.06, r * 1.2, pal, eye);
  // Ropes run to pegs behind it, and later to others in front.
  ropes([[-0.98, -1.34, 0.02], [0.98, 1.36, 0.04]]);
  const cloth = path((p) => {
    p.moveTo(-r, 0);
    p.quadraticCurveTo(-r * 0.2, -r * 0.6, 0, -r * 1.35);
    p.quadraticCurveTo(r * 0.2, -r * 0.6, r, 0);
    p.quadraticCurveTo(r * 0.55, r * 0.17, 0, r * 0.17);
    p.quadraticCurveTo(-r * 0.55, r * 0.17, -r, 0);
    p.closePath();
  });
  form(ctx, cloth, pal.card, pal, eye, 1);
  // The way in, in the color of the house.
  const [a, b] = [-0.24, 0.34];
  ctx.fillStyle = color;
  ctx.fill(path((p) => {
    trace(p, down(a, 0, 1));
    trace(p, down(b, 1, 0), true);
    p.closePath();
  }));

  within(ctx, cloth, () => {
    // Shade under the slope on the right.
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    trace(ctx, down(0.5, 0.05, 1));
    trace(ctx, down(1.1, 1, 0), true);
    ctx.fill();
    // The cloth is sewn from strips.
    fine(ctx, near, pal, eye, () => {
      for (const u of [-0.86, -0.56, 0.62, 0.86, a, b]) trace(ctx, down(u, 0.03, 1));
    }, 1.3);
    fine(ctx, close, pal, eye, () => {
      // Creases run down from the pole, close together where it is dark.
      for (let i = 0; i < 46; i++) {
        const u = 0.42 + 0.58 * Math.sqrt(spread(i));
        const from = 0.22 + 0.5 * speck(i, seed);
        trace(ctx, down(u, from, Math.min(1, from + 0.2 + 0.5 * speck(seed, i))));
      }
      for (let i = 0; i < 12; i++) {
        const u = -0.96 + 0.66 * spread(i);
        trace(ctx, down(u, 0.86 - 0.2 * speck(i, seed + 5), 1, 2));
      }
      // It sags a little between the seams.
      for (const [u, v] of [[-0.84, -0.58], [-0.54, -0.28], [0.38, 0.6], [0.64, 0.84]]) for (const t of [0.72, 0.84]) {
        const [p, q] = [at(u, t), at(v, t)];
        bend(ctx, [p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + r * 0.05, q[0], q[1]]);
      }
    });
  });

  // The curtains are open, and one can look inside.
  const inside = path((p) => {
    p.moveTo(...at((a + b) / 2, 0.44));
    p.quadraticCurveTo(...at(-0.1, 0.72), ...at(-0.15, 1));
    p.lineTo(...at(0.24, 1));
    p.quadraticCurveTo(...at(0.12, 0.76), ...at((a + b) / 2, 0.44));
    p.closePath();
  });
  ctx.fillStyle = pal.ink;
  ctx.fill(inside);
  // A bed that is rolled up.
  if (close) within(ctx, inside, () => parts(ctx, [['card', [r * -0.06, r * 0.09, r * -0.06, r * -0.05, r * 0.02, r * -0.1, r * 0.2, r * -0.08, r * 0.24, 0, r * 0.22, r * 0.1], [[r * 0.02, r * -0.1, r * 0.05, 0, r * 0.03, r * 0.1], [r * 0.12, r * -0.09, r * 0.15, 0, r * 0.13, r * 0.1]]]], color, pal, eye, { size: r, width: 0.4 }));
  fine(ctx, near, pal, eye, () => {
    for (const [u, v] of [[-0.21, -0.2], [-0.17, -0.17], [0.27, 0.27], [0.31, 0.3]]) bend(ctx, [...at(u * 0.6 + 0.03, 0.5), ...at(u, 0.75), ...at(v, 1)]);
  }, 1.2);
  // A trimmed edge goes around, where the ropes are tied.
  form(ctx, path((p) => {
    trace(p, across(0.52, -1, 1));
    p.lineTo(...at(1, 0.6));
    for (let i = 14; i > 0; i--) {
      const [u, v] = [i / 7 - 1, (i - 1) / 7 - 1];
      p.quadraticCurveTo(...at(u - 0.02, 0.7), ...at((u + v) / 2, 0.68));
      p.quadraticCurveTo(...at(v + 0.02, 0.7), ...at(v, 0.6));
    }
    p.closePath();
  }), luck(1) < 0.6 ? color : pal.card, pal, eye, 0.5);
  fine(ctx, close, pal, eye, () => trace(ctx, across(0.56, -1, 1)));
  if (close && luck(2) < 0.5) {
    // A patch, neatly sewn on.
    ctx.save();
    ctx.translate(...at(-0.62, 0.86));
    ctx.rotate(-0.4 + 0.5 * luck(3));
    ctx.globalAlpha = close;
    form(ctx, path((p) => p.rect(-r * 0.09, -r * 0.09, r * 0.18, r * 0.17)), pal.card, pal, eye, 0.3);
    fine(ctx, close, pal, eye, () => {
      for (const v of [-0.06, 0, 0.06]) for (const side of [-0.09, 0.09]) {
        trace(ctx, [v * r, (side - 0.025) * r, v * r, (side + 0.025) * r]);
        trace(ctx, [(side - 0.025) * r, v * r, (side + 0.025) * r, v * r]);
      }
    });
    ctx.restore();
  }
  // Around once more, as seams and shade lie on the line.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke(cloth);
  // The pole comes out on top.
  stick(ctx, [0, -r * 1.33, 0, -r * 1.62], 0.22, pal, eye);
  ropes([[-0.62, -1.02, 0.34], [0.72, 1.12, 0.36]]);
  for (const [x, y] of [[-1.34, 0.02], [1.36, 0.04], [-1.02, 0.34], [1.12, 0.36]]) stick(ctx, [x * r + 0.1 * Math.sign(x), y * r - 0.35, x * r - 0.06 * Math.sign(x), y * r + 0.22], 0.24, pal, eye);
}

// A pennon at the top of the pole of a tent, `t` through its wave.
function pennon(ctx, r, t, color, pal, eye) {
  const at = (u, v) => [u * r * 0.62, -r * 1.6 + v * r + Math.sin(t * TAU - u * 4) * 0.05 * r * u];
  form(ctx, path((p) => {
    for (let i = 0; i <= 6; i++) p.lineTo(...at(i / 6, (0.1 * i) / 6));
    for (let i = 6; i >= 0; i--) p.lineTo(...at(i / 6, 0.26 - (0.16 * i) / 6));
    p.closePath();
  }), color, pal, eye, 0.5);
  form(ctx, path(round(0, -r * 1.65, 0.36)), pal.card, pal, eye, 0.4);
}

const HOOPS = [[-0.98, -2.1, 0, -1.86, 0.98, -2.1], [-1.1, -1.7, 0, -1.44, 1.1, -1.7], [-1.08, -0.86, 0, -0.58, 1.08, -0.86], [-0.94, -0.46, 0, -0.2, 0.94, -0.46]];
const STAVES = [[-0.5, -2.5, -0.62, -1.3, -0.46, 0.12], [-0.12, -2.45, -0.16, -1.2, -0.1, 0.18], [0.3, -2.45, 0.36, -1.2, 0.28, 0.16], [0.62, -2.55, 0.76, -1.3, 0.6, 0.08], [0.78, -2.55, 0.96, -1.3, 0.76, 0.04]];
const GEAR = {
  barrel: [
    ['pale', [-0.8, -2.6, -0.8, -2.6, 0.8, -2.6, 0.8, -2.6, 1.32, -1.3, 0.84, 0, 0.84, 0, 0, 0.26, -0.84, 0, -0.84, 0, -1.32, -1.3], [...HOOPS, ...STAVES]],
    ['card', round(0, -2.58, 0.84, 0.26), [[-0.4, -2.56, 0.5, -2.6]]],
  ],
  sacks: [
    ['card', [-1.5, 0.1, -1.6, -0.9, -1.1, -1.6, -1.2, -2.0, -0.7, -2.0, -0.7, -1.6, -0.1, -0.9, -0.2, 0.1], [[-1.15, -1.6, -0.9, -1.5, -0.68, -1.6], [-1.0, -1.3, -1.2, -0.7], [-0.6, -1.3, -0.4, -0.6], [-0.7, -1.2, -0.7, -0.4]]],
    ['pale', [-0.3, 0.2, -0.4, -0.7, 0.2, -1.4, 0.1, -1.8, 0.7, -1.7, 0.6, -1.3, 1.2, -0.6, 1.1, 0.2], [[0.15, -1.36, 0.4, -1.24, 0.62, -1.32], [0.4, -1.1, 0.3, -0.5], [0.7, -1.0, 0.9, -0.4], [0.6, -0.9, 0.7, -0.2]]],
  ],
  chest: [
    ['pale', [-1.4, 0, -1.4, 0, -1.4, -1.2, -1.4, -1.2, 1.4, -1.2, 1.4, -1.2, 1.4, 0, 1.4, 0], [[-1.4, -0.6, 1.4, -0.6], [-0.9, -1.2, -0.9, 0], [0.9, -1.2, 0.9, 0], [1.1, -1.1, 1.1, -0.1], [1.25, -1.1, 1.25, -0.1]]],
    ['pale', [-1.5, -1.2, -1.5, -1.2, -1.5, -1.8, -1.1, -2.1, 1.1, -2.1, 1.5, -1.8, 1.5, -1.2, 1.5, -1.2], [[-0.9, -2.0, -0.95, -1.2], [0.9, -2.0, 0.95, -1.2]]],
    ['card', [-0.24, -1.4, -0.24, -1.4, 0.24, -1.4, 0.24, -1.4, 0.24, -0.9, 0, -0.7, -0.24, -0.9]],
  ],
  // Shields that lean together, the front one with the sign of the house.
  shields: [
    ['soft', [-2.1, 0.1, -2.1, 0.1, -1.0, -2.5, -0.4, -2.3, -0.6, -0.4, -0.6, -0.4]],
    ['pale', [2.1, 0.2, 2.1, 0.2, 0.9, -2.6, 0.2, -2.3, 0.7, -0.2, 0.7, -0.2], [[0.6, -2.2, 1.3, -0.1], [0.9, -2.2, 1.7, 0]]],
    ['cloth', [-1.1, -2.3, -1.1, -2.3, 0, -2.5, 1.1, -2.3, 1.1, -2.3, 1.1, -0.9, 0.5, 0.1, 0, 0.6, 0, 0.6, -0.5, 0.1, -1.1, -0.9], [[-0.95, -2.1, 0, -2.3, 0.95, -2.1, 0.94, -0.9, 0.4, 0, 0, 0.36, -0.4, 0, -0.94, -0.9, -0.95, -2.1]]],
  ],
  // Two posts with a bar, and arms that lean on it.
  rack: [
    ['pale', [-2.9, 0.3, -2.9, 0.3, -2.75, -3.9, -2.75, -3.9, -2.3, -3.9, -2.3, -3.9, -2.4, 0.3, -2.4, 0.3]],
    ['pale', [2.9, 0.3, 2.9, 0.3, 2.75, -3.9, 2.75, -3.9, 2.3, -3.9, 2.3, -3.9, 2.4, 0.3, 2.4, 0.3]],
    ['pale', [-3.2, -3.5, -3.2, -3.5, 3.2, -3.5, 3.2, -3.5, 3.2, -3.05, 3.2, -3.05, -3.2, -3.05, -3.2, -3.05], [[-2.9, -3.3, 2.8, -3.26]]],
    ['', [[-1.8, 0.2, -1.5, -5.6], [-0.4, 0.3, -0.5, -6.2], [1.0, 0.3, 0.8, -5.4]]],
    ['card', [-1.5, -7.1, -1.5, -7.1, -1.2, -6.1, -1.4, -5.5, -1.4, -5.5, -1.6, -5.5, -1.6, -5.5, -1.82, -6.1], [[-1.5, -6.9, -1.5, -5.6]]],
    ['card', [-0.5, -7.6, -0.5, -7.6, -0.38, -6.8, -0.38, -6.8, 0.5, -7.1, 0.5, -7.1, 0.66, -6.4, 0.44, -5.8, 0.44, -5.8, -0.4, -6.1, -0.4, -6.1, -0.6, -6.1, -1.1, -6.3, -1.1, -6.3, -0.62, -6.7, -0.62, -6.7], [[0.34, -6.9, 0.5, -6.4, 0.34, -6.0]]],
    ['card', [0.66, -5.4, 0.66, -5.4, 0.66, -6.5, 0.9, -7.2, 1.3, -7.5, 1.3, -7.5, 1.2, -6.5, 0.94, -5.4, 0.94, -5.4], [[1.16, -7.1, 0.9, -6.3, 0.82, -5.5]]],
    ['card', [1.86, -3.6, 1.86, -3.6, 2.06, -3.6, 2.06, -3.6, 2.1, -0.4, 1.94, 0.1, 1.94, 0.1, 1.8, -0.4], [[1.95, -3.4, 1.95, -0.6]]],
    ['soft', [1.4, -3.7, 1.4, -3.7, 2.5, -3.7, 2.5, -3.7, 2.5, -3.45, 2.5, -3.45, 1.4, -3.45, 1.4, -3.45]],
    ['soft', [1.84, -3.7, 1.84, -3.7, 1.84, -4.4, 1.94, -4.7, 2.08, -4.4, 2.08, -3.7, 2.08, -3.7]],
  ],
  // A block to split wood on, an axe, and what has been split.
  block: [
    ['pale', [-0.9, 0.1, -0.9, 0.1, -0.8, -1.3, -0.8, -1.3, 0.8, -1.3, 0.8, -1.3, 0.94, 0.1, 0.94, 0.1, 0, 0.36], [[-0.4, -1.1, -0.44, 0.1], [0.1, -1.1, 0.12, 0.2], [0.46, -1.1, 0.54, 0.1], [0.62, -1.1, 0.72, 0]]],
    ['card', round(0, -1.32, 0.82, 0.27), [[-0.3, -1.32, 0, -1.22, 0.3, -1.34]]],
    ['', [[0.1, -1.6, 1.5, -3.6]]],
    ['card', [-0.3, -1.3, -0.3, -1.3, -0.2, -2.0, 0.26, -2.2, 0.26, -2.2, 0.6, -1.8, 0.6, -1.8, 0.2, -1.5], [[-0.1, -1.4, 0.3, -1.9]]],
    ['card', [1.3, 0.3, 1.3, 0.3, 1.5, -0.1, 2.9, 0, 2.9, 0, 2.8, 0.4, 2.8, 0.4], [[1.6, 0.1, 2.7, 0.2]]],
    ['card', [1.6, -0.1, 1.6, -0.1, 1.7, -0.5, 3.0, -0.3, 3.0, -0.3, 2.9, 0.04, 2.9, 0.04], [[1.8, -0.3, 2.8, -0.14]]],
  ],
  drum: [
    ['cloth', [-1.2, -1.7, -1.2, -1.7, 1.2, -1.7, 1.2, -1.7, 1.1, 0, 1.1, 0, 0, 0.3, -1.1, 0, -1.1, 0], [[-1.2, -1.5, -0.7, 0.1, -0.2, -1.3, 0.2, 0.2, 0.7, -1.3, 1.1, -0.1]]],
    ['card', round(0, -1.72, 1.22, 0.36)],
    ['', [[-0.2, -1.9, 0.9, -2.7], [0.3, -1.8, 1.5, -2.2]]],
  ],
  // A dog that keeps watch.
  dog: [
    ['pale', [-1.5, 0, -1.5, 0, -1.5, -0.9, -0.7, -2.0, 0, -2.5, 0.1, -3.1, 0.5, -3.4, 1.0, -3.2, 1.7, -2.7, 1.7, -2.4, 1.0, -2.3, 0.7, -1.8, 0.8, -0.8, 1.0, 0, 1.0, 0, 0.5, 0.06, 0.3, -0.6, 0, -0.1, 0, 0.06, -0.6, 0.08], [[-0.9, -0.1, -1.1, -0.9, -0.6, -1.3, -0.2, -0.7, -0.3, -0.1], [0.5, -2.2, 0.3, -1.4, 0.3, -0.7], [-0.6, -1.9, -0.9, -1.4], [-0.3, -2.1, -0.7, -1.5]]],
    ['soft', [0.1, -3.2, -0.2, -2.6, 0.1, -2.1, 0.44, -2.6, 0.5, -3.2], []],
    ['ink', round(1.62, -2.66, 0.13), []],
    ['ink', round(0.92, -2.94, 0.08), []],
  ],
  // And one that does not.
  sleeper: [
    ['pale', [-2.0, 0.1, -2.2, -0.7, -1.4, -1.3, -0.2, -1.2, 0.6, -1.0, 1.0, -1.3, 1.5, -1.2, 2.1, -0.5, 2.0, 0, 1.2, 0.2, 0, 0.16], [[-1.4, 0.1, -1.6, -0.5, -1.0, -0.8, -0.6, -0.3], [-0.6, -1.1, -0.4, -0.7], [0, -1.1, 0.2, -0.6], [1.5, -0.55, 1.65, -0.48, 1.8, -0.55]]],
    ['soft', [0.9, -1.3, 0.7, -0.7, 1.0, -0.3, 1.3, -0.7, 1.3, -1.2], []],
    ['ink', round(2.02, -0.34, 0.12), []],
  ],
  boots: [
    ['soft', [-0.7, 0, -0.7, 0, -0.66, -1.0, -0.66, -1.0, -0.26, -1.0, -0.26, -1.0, -0.22, -0.4, 0.2, -0.1, 0.1, 0.04, 0.1, 0.04], [[-0.66, -0.76, -0.26, -0.76]]],
    ['soft', [0, 0.16, 0, 0.16, 0.04, -0.84, 0.04, -0.84, 0.44, -0.84, 0.44, -0.84, 0.48, -0.24, 0.9, 0.06, 0.8, 0.2, 0.8, 0.2], [[0.04, -0.6, 0.44, -0.6]]],
  ],
  bucket: [
    ['pale', [-0.6, -1.0, -0.6, -1.0, 0.6, -1.0, 0.6, -1.0, 0.46, 0.06, 0.46, 0.06, 0, 0.18, -0.46, 0.06, -0.46, 0.06], [[-0.56, -0.7, 0, -0.56, 0.56, -0.7], [-0.2, -0.9, -0.16, 0.1], [0.24, -0.9, 0.2, 0.1]]],
    ['river', round(0, -1.0, 0.6, 0.2)],
    ['', [[-0.6, -1.0, -0.5, -1.7, 0, -1.9, 0.5, -1.7, 0.6, -1.0]]],
  ],
  // A lute, for the evenings.
  lute: [
    ['card', [-0.6, 0, -0.9, -0.7, -0.5, -1.4, 0, -1.8, 0.3, -1.3, 0.5, -0.6, 0.1, 0.06], [[-0.2, -0.76, -0.1, -0.66]]],
    ['', [[-0.1, -1.6, 0.4, -3.2, 0.2, -3.6], [-0.4, -0.5, 0.3, -3.0]]],
    ['ink', round(-0.16, -0.8, 0.2), []],
  ],
};
function gear(ctx, name, color, pal, eye, options) {
  parts(ctx, GEAR[name], color, pal, eye, { size: 3, ...options });
}

function light(ctx, x, y, r, pal, much) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${pal.glow}, ${0.62 * much})`);
  g.addColorStop(0.45, `rgba(${pal.glow}, ${0.24 * much})`);
  g.addColorStop(1, `rgba(${pal.glow}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// The same light up close. It does not grow as fast as what it shines on, and is
// put down as a picture, which takes far less time.
const lights = new Map();
function shine(ctx, x, y, r, pal, much, eye) {
  let canvas = lights.get(pal.glow);
  if (!canvas) {
    canvas = new OffscreenCanvas(256, 256);
    light(canvas.getContext('2d'), 128, 128, 128, pal, 1);
    lights.set(pal.glow, canvas);
  }
  const one = eye.k * eye.one;
  const size = r * one;
  const far = (size < 100 ? size : Math.min(260, 100 * (size / 100) ** 0.6)) / one;
  ctx.globalAlpha = clamp(much);
  ctx.drawImage(canvas, x - far, y - far, 2 * far, 2 * far);
  ctx.globalAlpha = 1;
}

export function glow(ctx, x, y, r, pal, much) {
  const eye = sight(1, 1, 0, unit(ctx));
  if (r * eye.one < 60) light(ctx, x, y, r, pal, much);
  else shine(ctx, x, y, r, pal, much, eye);
}

const HOT = ['#c8391b', '#ee8420', '#ffd76a'];

// A flame that is `r` wide, or as much of it as `k` tells. Up close it has tongues,
// and each licks up and falls back in its own time.
const TONGUES = [[-0.7, 0.42], [-0.36, 0.72], [0.02, 1], [0.38, 0.66], [0.68, 0.36]];
function flame(ctx, x, y, r, k, clock, much) {
  const sway = Math.sin(clock * 9 + k * 5) * r * 0.2;
  const tall = r * k * (1.9 + 0.35 * Math.sin(clock * 13 + k * 9));
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62 * k, y);
  if (!much) {
    ctx.quadraticCurveTo(x - r * 0.7 * k, y - tall * 0.5, x + sway, y - tall);
    ctx.quadraticCurveTo(x + r * 0.72 * k, y - tall * 0.42, x + r * 0.62 * k, y);
  } else {
    const wide = r * k * 0.86;
    const tip = ([u, high], i) => {
      const lick = high * (1 + 0.2 * Math.sin(clock * (6 + i * 1.3) + i * 2.4 + k * 6));
      return [x + u * wide * 0.8 + sway * (0.3 + high) + Math.sin(clock * 4.3 + i * 1.9) * r * 0.09 * k, y - tall * lick, lick];
    };
    const dip = (i) => {
      const [[u, p], [v, q]] = [TONGUES[i], TONGUES[i + 1]];
      return [x + ((u + v) / 2) * wide + sway * 0.25, y - tall * Math.min(p, q) * (0.42 + 0.12 * Math.sin(clock * 5 + i * 3 + k))];
    };
    let from = [x - wide * 0.86, y - r * 0.1 * k];
    ctx.quadraticCurveTo(x - wide, y, ...from);
    TONGUES.forEach((t, i) => {
      const [tx, ty] = tip(t, i);
      const to = i < TONGUES.length - 1 ? dip(i) : [x + wide * 0.86, y - r * 0.1 * k];
      // Out at the foot, in again above, and over to a point.
      ctx.bezierCurveTo(from[0] - wide * 0.16, mix(from[1], ty, 0.42), tx + wide * 0.1, mix(from[1], ty, 0.62), tx, ty);
      ctx.bezierCurveTo(tx + wide * 0.02, mix(to[1], ty, 0.5), to[0] + wide * 0.2, mix(to[1], ty, 0.36), ...to);
      from = to;
    });
    ctx.quadraticCurveTo(x + wide * 0.8, y + r * 0.1 * k, x, y + r * 0.12 * k);
    ctx.quadraticCurveTo(x - wide * 0.7, y + r * 0.1 * k, x - r * 0.62 * k, y);
  }
  ctx.closePath();
}

// Smoke that goes up in strands, wider and wider, and bends over in the wind.
function smoke(ctx, x, y, r, clock, much, pal, eye) {
  const high = 5.6 * r;
  const go = clock * 1.9;
  // A spot in it: `t` goes up, and `u` across from -1 to 1.
  const at = (t, u) => [
    x + 0.42 * high * t * t + u * r * (0.16 + 0.72 * t) + r * t * (0.62 * Math.sin(4.6 * t - go * 0.7) + 0.2 * Math.sin(10.5 * t - go * 1.5 + u * 1.3)),
    y - r * 0.9 - high * t,
  ];
  const tint = ctx.createLinearGradient(0, y - r, 0, y - r - high);
  const color = between(pal.land, pal.soft, 0.3);
  for (const [t, a] of [[0, 0], [0.1, 0.7], [0.45, 0.36], [0.8, 0]]) tint.addColorStop(t, color.replace('rgb', 'rgba').replace(')', `, ${a})`));
  ctx.globalAlpha = much;
  ctx.fillStyle = tint;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) ctx.lineTo(...at(i / 12, -1.1));
  for (let i = 12; i >= 0; i--) ctx.lineTo(...at(i / 12, 1.1));
  ctx.fill();
  fine(ctx, much, pal, eye, () => {
    for (let i = 0; i < 13; i++) {
      // Strands lie closer together on the side in shade.
      const u = 1 - 2 * (i / 12) ** 1.3;
      const [from, to] = [0.03 + 0.16 * speck(i, 6), 0.5 + 0.48 * speck(6, i)];
      for (let j = 0; j <= 14; j++) ctx[j ? 'lineTo' : 'moveTo'](...at(mix(from, to, j / 14), u));
    }
    // Some of it leaves at the edges, curls up and is carried along.
    for (let i = 0; i < 6; i++) {
      const up = clock * 0.17 + i / 6;
      const t = up - Math.floor(up);
      const side = i % 2 ? 1 : -1;
      const size = r * (0.16 + 0.42 * t) * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (0.7 + 0.6 * speck(Math.floor(up), i));
      if (t < 0.12 || t > 0.83 || size < 2 * eye.px) continue;
      const [a, b] = at(t, side);
      ctx.moveTo(...at(t - 0.1, side * 0.96));
      ctx.lineTo(...at(t - 0.05, side));
      for (let j = 0; j <= 13; j++) {
        const turn = (side > 0 ? Math.PI : 0) + side * j * 0.58;
        const k = size * (1 - j * 0.062);
        ctx.lineTo(a + side * size + Math.cos(turn) * k, b + Math.sin(turn) * k);
      }
    }
  });
}

function fire(ctx, x, y, r, clock, pal, eye) {
  const much = eye.see(eye.one, CLOSE, 2.4);
  // Smoke first, drifting off to the right.
  ctx.fillStyle = pal.soft;
  if (much < 1) for (let i = 0; i < 4; i++) {
    const t = (Math.abs(clock) * 0.22 + i / 4) % 1;
    ctx.globalAlpha = 0.26 * Math.sin(Math.PI * t) * (1 - much);
    ctx.beginPath();
    ctx.arc(x + 9 * t * t + Math.sin(clock + i * 2) * 1.6 * t, y - r - 26 * t, r * (0.35 + 0.9 * t), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (much) smoke(ctx, x, y, r, clock, much, pal, eye);
  [1, 0.68, 0.38].forEach((k, i) => {
    flame(ctx, x, y, r, k, clock, much);
    ctx.fillStyle = HOT[i];
    if (much && i < 2) {
      ctx.globalAlpha = much;
      ctx.strokeStyle = i ? HOT[0] : pal.ink;
      ctx.lineWidth = i ? eye.hair : 1.8 * eye.px;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fill();
  });
  if (!much) return;
  // Sparks fly up.
  ctx.fillStyle = HOT[1];
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const go = clock * 0.55 + i * 0.41;
    const t = go % 1;
    const luck = speck(Math.floor(go), i);
    const [a, b] = [x + (luck - 0.5) * r + Math.sin(clock * 3 + i * 2) * r * 0.25 * t, y - r * (0.9 + 2.4 * t)];
    const w = r * 0.055 * much * (1 - t);
    ctx.moveTo(a + w, b);
    ctx.arc(a, b, w, 0, TAU);
  }
  ctx.fill();
}

// A ring of stones with logs in it. What is in front of the fire is drawn later.
function hearth(ctx, front, cold, pal, eye) {
  const stones = front ? [0.35, 0.95, 1.6, 2.2, 2.8] : [3.5, 4.1, 4.7, 5.3, 5.9];
  if (front) {
    const logs = [['pale', [-3.0, 0.5, -3.0, 0.5, -2.9, -0.1, 1.9, -1.3, 1.9, -1.3, 2.1, -0.8, 2.1, -0.8], [[-2.4, 0.2, 1.4, -0.8], [-1.6, 0.2, 0.6, -0.35]]], ['card', round(-2.96, 0.2, 0.26, 0.34), [[-3.0, 0.1, -2.9, 0.3]]], ['soft', [3.0, 0.7, 3.0, 0.7, 3.1, 0.1, -1.5, -1.2, -1.5, -1.2, -1.7, -0.7, -1.7, -0.7], [[2.6, 0.4, -1.1, -0.8], [1.6, 0.36, 0, -0.1]]], ['card', round(3.04, 0.4, 0.28, 0.36), [[3.0, 0.3, 3.1, 0.5]]]];
    parts(ctx, logs, pal.soft, pal, eye, { size: 5, width: 0.45 });
    if (cold) {
      // Ash, and black ends.
      ctx.fillStyle = pal.ink;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      soft(ctx, [-0.9, -0.5, 0, -1.1, 0.9, -0.6, 0.7, 0, 0, 0.1, -0.8, 0]);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const a of stones) {
    const [x, y] = [Math.cos(a) * 3.4, 0.3 + Math.sin(a) * 1.05];
    const w = 0.62 + 0.22 * speck(a, 4);
    form(ctx, path(soft, [x - w, y + 0.3, x - w * 0.8, y - 0.4, x, y - 0.62, x + w * 0.9, y - 0.3, x + w, y + 0.3, x, y + 0.46]), pal.card, pal, eye, 0.42);
    fine(ctx, eye.see(1.2, 4, 7), pal, eye, () => {
      for (let i = 0; i < 3; i++) {
        ctx.moveTo(x + w * (0.8 - i * 0.24), y + 0.26);
        ctx.lineTo(x + w * (0.9 - i * 0.24), y - 0.18);
      }
    });
  }
}

// A kettle that hangs from three poles.
function kettle(ctx, pal, eye) {
  for (const l of [[-3.5, 0.9, 0.3, -9.6], [3.7, 0.7, -0.3, -9.6], [0.9, -0.9, 0, -9.4]]) stick(ctx, l, 0.3, pal, eye);
  fine(ctx, 1, pal, eye, () => {
    bend(ctx, [0, -9, 0.06, -7, 0, -5.9]);
    bend(ctx, [-1.1, -4.9, -0.8, -5.9, 0, -6.1, 0.8, -5.9, 1.1, -4.9]);
  }, 1.7);
  parts(ctx, [['ink', [-1.2, -5.0, -1.2, -5.0, 1.2, -5.0, 1.2, -5.0, 1.36, -3.9, 0.7, -3.1, -0.7, -3.1, -1.36, -3.9]], ['soft', round(0, -5.0, 1.24, 0.34)]], pal.soft, pal, eye, { size: 3 });
  // Light on its belly.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = eye.px * 0.8;
  ctx.beginPath();
  bend(ctx, [-1.0, -4.5, -1.02, -3.9, -0.7, -3.5]);
  bend(ctx, [-0.74, -4.5, -0.74, -4.1, -0.6, -3.8]);
  ctx.stroke();
}

// The road to the capital is cut: this will not merge as it stands.
export function cross(ctx, x, y, r, pal) {
  const near = clamp((r * unit(ctx) - 10) / 8);
  const thin = mix(1, 0.72, near);
  for (const [w, color] of [[5.2, pal.card], [2.6, pal.blood]]) {
    if (near && color === pal.blood) break;
    ctx.strokeStyle = color;
    ctx.lineWidth = (w * r * thin) / 6;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
  // Up close one can see that it was put there with two strokes of a brush.
  if (!near) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  const eye = sight(r);
  put(ctx, eye, `cross ${pal.blood}`, 0, 0, [-1.6, -1.6, 1.6, 1.6], (pen) => {
    for (const side of [-1, 1]) brush(pen, side, 0.24 * thin, near, pal, eye);
  });
  ctx.restore();
}

// It starts round and full, and ends where the bristles part.
const BRUSH = [[-1.06, -0.5], [-0.9, -1.15], [-0.4, -1.1], [0.2, -0.85], [0.7, -0.75], [1.18, -0.55], [1.18, -0.55], [0.96, -0.2], [1.1, 0], [1.1, 0], [0.94, 0.25], [1.2, 0.5], [1.2, 0.5], [0.8, 0.85], [0.2, 0.95], [-0.4, 1.05], [-0.9, 1.1], [-1.1, 0.5]];
function brush(ctx, side, w, near, pal, eye) {
  const line = (points) => points.flatMap(([t, off]) => [side * (t - off * w), t + off * w]);
  ctx.fillStyle = pal.blood;
  ctx.fill(path(soft, line(BRUSH)));
  // The paper shines through where the brush ran dry.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = 0.8 * eye.px;
  ctx.globalAlpha = 0.75 * near;
  ctx.beginPath();
  for (const [a, b, off] of [[0.42, 0.98, -0.36], [0.62, 0.9, 0.3], [0.24, 0.6, 0.55], [0.7, 1.06, 0.62], [-0.2, 0.2, -0.6]]) trace(ctx, line([[a, off], [b, off * 0.9]]));
  ctx.stroke();
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.5 * near;
  ctx.beginPath();
  bend(ctx, line([[-0.9, 1.05], [-0.4, 0.95], [0.2, 0.86], [0.8, 0.76]]));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function sigil(ctx, kind, x, y, r, color, { pal, eye } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const rays = kind === 'star' ? 5 : 8;
  const spike = (i, far) => [Math.cos((i / rays) * Math.PI - Math.PI / 2) * r * far, Math.sin((i / rays) * Math.PI - Math.PI / 2) * r * far];
  const low = kind === 'star' ? 0.42 : 0.58;
  let line = true;
  if (kind === 'chevron') {
    ctx.moveTo(-r, r * 0.6);
    ctx.lineTo(0, -r * 0.5);
    ctx.lineTo(r, r * 0.6);
  } else if (kind === 'cross') {
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
  } else if (kind === 'pale') {
    for (const dx of [-0.6, 0.6]) {
      ctx.moveTo(dx * r, -r);
      ctx.lineTo(dx * r, r);
    }
  } else if (kind === 'bend') {
    ctx.moveTo(-r, -r * 0.9);
    ctx.lineTo(r, r * 0.9);
  } else if (kind === 'ring') {
    ctx.arc(0, 0, r * 0.7, 0, TAU);
  } else {
    line = false;
    if (kind === 'moon') {
      ctx.arc(0, 0, r * 0.9, 0.9, TAU - 0.9);
      ctx.quadraticCurveTo(-r * 0.5, 0, Math.cos(0.9) * r * 0.9, Math.sin(0.9) * r * 0.9);
    } else for (let i = 0; i < rays * 2; i++) ctx.lineTo(...spike(i, i % 2 ? low : 1));
    ctx.closePath();
  }
  const near = eye ? Math.min(eye.near, eye.see(r, 10, 18)) : 0;
  if (near) {
    // The needle went around it, first on the outside.
    ctx.strokeStyle = pal.ink;
    ctx.globalAlpha = near;
    ctx.lineWidth = (line ? r * 0.42 : 0) + 1.7 * eye.px;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.42;
  }
  if (line) ctx.stroke();
  else ctx.fill();
  if (near) {
    if (line) {
      // And then within, along both sides.
      ctx.globalAlpha = 0.8 * near;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = r * 0.42 - 2.6 * eye.px;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = r * 0.42 - 3.6 * eye.px;
      ctx.stroke();
    }
    fine(ctx, near, pal, eye, () => charge(ctx, kind, r, spike, low));
  }
  ctx.restore();
}

// The finer things on a sign: pearls on a ring, a face in the sun.
function charge(ctx, kind, r, spike, low) {
  const dot = (x, y, w) => {
    ctx.moveTo((x + w) * r, y * r);
    ctx.arc(x * r, y * r, w * r, 0, TAU);
  };
  const run = (...line) => bend(ctx, line.map((v) => v * r));
  if (kind === 'chevron') for (const [x, y] of [[-0.62, 0.18], [-0.31, -0.16], [0, -0.44], [0.31, -0.16], [0.62, 0.18]]) dot(x, y, 0.05);
  if (kind === 'cross') {
    for (const [x, y] of [[0.66, 0], [-0.66, 0], [0, 0.66], [0, -0.66]]) dot(x, y, 0.06);
    ctx.moveTo(0, -0.3 * r);
    for (const [x, y] of [[0.3, 0], [0, 0.3], [-0.3, 0], [0, -0.3]]) ctx.lineTo(x * r, y * r);
  }
  if (kind === 'pale') for (const x of [-0.6, 0.6]) for (let i = 0; i < 6; i++) run(x - 0.09, -0.74 + i * 0.28, x + 0.09, -0.84 + i * 0.28);
  if (kind === 'bend') for (let i = 0; i < 5; i++) dot(-0.68 + i * 0.34, -0.61 + i * 0.305, 0.055);
  if (kind === 'ring') for (let i = 0; i < 14; i++) dot(Math.cos((i / 14) * TAU) * 0.7, Math.sin((i / 14) * TAU) * 0.7, 0.05);
  if (kind === 'moon') {
    // The man in the moon, who looks to the right.
    run(-0.33, -0.5, -0.36, -0.28, -0.3, -0.16, -0.12, 0.04, -0.3, 0.1, -0.24, 0.22, -0.32, 0.3, -0.2, 0.42, -0.24, 0.56);
    run(-0.56, -0.22, -0.48, -0.28, -0.4, -0.2);
    run(-0.6, 0.3, -0.5, 0.36, -0.42, 0.32);
    for (let i = 0; i < 7; i++) run(-0.84 + 0.015 * i * i, 0.05 + i * 0.1, -0.7 + 0.03 * i, 0.12 + i * 0.09);
  }
  if (kind === 'star' || kind === 'sun') {
    // Half of every ray lies in shade.
    const many = kind === 'star' ? 10 : 16;
    for (let i = 0; i < many; i += 2) {
      const [ax, ay] = spike(i, 1);
      ctx.moveTo(ax, ay);
      ctx.lineTo(...spike(i, kind === 'star' ? 0 : 0.5));
      for (let j = 1; j < 5; j++) {
        const [bx, by] = spike(i, 1 - j * 0.12);
        const [cx, cy] = [mix(ax, spike(i + 1, low)[0], j * 0.22), mix(ay, spike(i + 1, low)[1], j * 0.22)];
        ctx.moveTo(bx, by);
        ctx.lineTo(cx, cy);
      }
    }
  }
  if (kind === 'sun') {
    dot(0, 0, 0.46);
    for (const s of [-1, 1]) {
      run(s * 0.1, -0.1, s * 0.18, -0.16, s * 0.28, -0.1);
      run(s * 0.12, -0.06, s * 0.19, -0.02, s * 0.26, -0.06);
      run(s * 0.3, 0.08, s * 0.24, 0.16, s * 0.26, 0.2);
    }
    run(0.04, -0.12, 0.08, 0.06, -0.04, 0.08);
    run(-0.16, 0.2, 0, 0.29, 0.16, 0.2);
  }
}

// How far down the cloth it is tied to the pole.
const RINGS = [1.4, 5.4, 9.6, 13.6];

// The cloth of a banner. `u` goes along it and `v` down, and waves run through it
// from the pole to the end.
function weave({ long, lift, beat, age }, near) {
  const [pace, much] = age < 1 ? [4.2, 2.2] : [1.6, 1.2 + 0.5 * near];
  const wave = (u, v) => Math.sin(beat * pace - u * 0.24 - near * v * 0.05) * (u / long) * much;
  // Up close there are ripples in the waves.
  const rise = near ? (u, v) => wave(u, v) + near * 0.5 * (u / long) * Math.sin(beat * pace * 1.45 - u * 0.58 - v * 0.09) : wave;
  const y = (u, v) => lift + v + rise(u, v);
  return {
    long,
    y,
    at: (u, v) => [u, y(u, v)],
    tilt: (u, v) => rise(u + 0.5, v) - rise(u - 0.5, v),
    // Where a part of a wave is now, and which waves are on the cloth.
    where: (phase, v) => (beat * pace - phase - near * v * 0.05) / 0.24,
    first: Math.floor((beat * pace - (long + 6) * 0.24) / TAU),
    last: Math.ceil((beat * pace) / TAU),
    end: (v) => long - 5.5 * (1 - Math.abs(v - 7.5) / 7.5),
  };
}

function banner(ctx, b, color, pal, eye) {
  const { long, mark, many, age } = b;
  const near = eye.see(eye.one, CLOSE, 2.3);
  const cloth = weave(b, near);
  const { y } = cloth;
  const edge = () => {
    // Up close it starts beside the pole and not behind it.
    const [gap, start] = [near ? 1.5 : 4, 0.5 * near];
    ctx.beginPath();
    ctx.moveTo(start, y(start, 0));
    for (let u = gap; u <= long; u += gap) ctx.lineTo(u, y(u, 0));
    ctx.lineTo(long - 5.5, y(long - 5, 7.5));
    for (let u = long; u >= start; u -= gap) ctx.lineTo(u, y(u, 15));
    if (near) ctx.lineTo(start, y(start, 15));
    ctx.closePath();
  };
  if (near) fringe(ctx, cloth, near, pal, eye);
  edge();
  ctx.fillStyle = color;
  ctx.globalAlpha = age > 24 ? 0.65 : 1;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (near) {
    folds(ctx, cloth, near, pal, eye);
    edge();
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke();
  // What is on it goes up and down with it.
  const on = (u, v, from, draw) => {
    ctx.save();
    ctx.translate(u, y(from, v));
    if (near) ctx.transform(1, cloth.tilt(u, v) * near, 0, 1, 0, 0);
    draw();
    ctx.restore();
  };
  on(8.6, 7.5, 8, () => sigil(ctx, mark, 0, 0, 4.6, pal.card, { pal, eye }));
  if (many > 1) on(long * 0.62, 8, long * 0.6, () => {
    ctx.font = '13px Uncial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (near) {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.7 * eye.px * near;
      ctx.strokeText(many, 0, 0);
    }
    ctx.fillStyle = pal.card;
    ctx.fillText(many, 0, 0);
  });
}

// Creases start at an edge of the cloth and run out in it. Where they are in the
// wave, the edge, how long and how wide the shade beside them is.
const CREASES = [[0.7, 0, 13.5, 6.4], [2.4, 15, 11, 5.4], [3.9, 0, 6.5, 3], [5.4, 15, 5.5, 2.6]];
const STEPS = 6;

function folds(ctx, { long, at, where, first, last, end }, near, pal, eye) {
  // Follows a line for as far as it is on the cloth. It may lie beside another one,
  // `off` before it, as far as the shade there reaches.
  const run = (line, off = 0) => {
    let go = false;
    for (const [u, v, reach = 99] of line) {
      const x = u - off;
      const on = x >= 0 && x <= end(v) && reach > off * 0.92;
      if (on) ctx[go ? 'lineTo' : 'moveTo'](...at(x, v));
      go = on;
    }
  };
  const all = [];
  for (let w = first; w <= last; w++) for (const [phase, from, reach, wide] of CREASES) {
    const luck = speck(w, phase);
    const much = clamp(0.3 + where(w * TAU + phase, 7.5) / long, 0, 1.1) * (0.75 + 0.45 * luck);
    if (much <= 0) continue;
    // A crease leans over and runs out in a curve.
    all.push(Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS;
      const v = Math.abs(from - reach * much * t);
      return [where(w * TAU + phase, v) + (from ? 1 : -1) * (1.7 * t * t + 0.8 * luck * t), v, wide * much * (1 - t) ** 1.7];
    }));
  }
  // Tone beside a crease: `k` is how much of its width, below 0 on the lit side.
  const tone = (color, alpha, k) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * near;
    ctx.beginPath();
    const go = (u, v, start) => ctx[start ? 'moveTo' : 'lineTo'](...at(clamp(u, 0, end(v)), v));
    for (const line of all) {
      const [u, v, reach] = line[0];
      line.forEach(([a, b], i) => go(a, b, !i));
      for (let i = STEPS; i >= 0; i--) go(line[i][0] - k * line[i][2], line[i][1]);
      for (const t of [0.75, 0.5, 0.25]) go(u - k * reach * t, v);
      ctx.closePath();
    }
    ctx.fill();
  };
  tone(pal.ink, 0.15, 1);
  tone(pal.ink, 0.17, 0.5);
  tone(pal.card, 0.14, -0.6);

  ctx.globalAlpha = near;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  ctx.beginPath();
  for (const line of all) for (let j = 1; j < 10; j++) run(line, (line[0][2] * j * (j + 5)) / 150);
  // Hems with a braid along them.
  for (const v of [1.0, 1.75, 13.25, 14]) run(Array.from({ length: Math.ceil(long / 1.5) + 1 }, (_, i) => [Math.min(i * 1.5, end(v)), v]));
  for (let u = 0.7; u < long - 1.6; u += 0.8) for (const v of [1.0, 13.25]) {
    ctx.moveTo(...at(u, v));
    ctx.lineTo(...at(u + 0.4, v + 0.75));
  }
  // It pulls at the rings.
  for (const v of RINGS) for (const [k, far] of [[-1.5, 2.6], [-0.5, 4.2], [0.6, 3.4], [1.6, 2.2]]) run([[0.8, v + k * 0.16], [0.8 + far * 0.5, v + k * 0.4], [0.8 + far, v + k * 0.86]]);
  // A crease is a thicker line: three thin ones beside each other.
  for (const line of all) for (const off of [0, 0.4, 0.8]) run(line, off * eye.px);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Threads at the end of the cloth.
function fringe(ctx, { at, tilt, end, long }, near, pal, eye) {
  const n = 26;
  const threads = Array.from({ length: n + 1 }, (_, i) => {
    const v = (i * 15) / n;
    const [x, y] = at(end(v), v);
    return [x - 0.2, y, x + (1.15 + 0.25 * (i % 2)) * near, y + 0.4 + tilt(long, v) * 1.4];
  });
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  for (const [x, y] of threads) ctx.lineTo(x, y);
  for (const [, , x, y] of threads.toReversed()) ctx.lineTo(x, y);
  ctx.fill();
  fine(ctx, near, pal, eye, () => {
    threads.forEach(([, , x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    for (const l of threads) trace(ctx, l);
  });
}

// The pole, with a point on top and rings for the cloth. Where it stands there are
// stones around its foot.
function mast(ctx, near, top, stands, pal, eye) {
  if (!near) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, top);
    ctx.stroke();
    return;
  }
  stick(ctx, [0, 2, 0, top], mix(1.5, 1.05, near), pal, eye);
  // The grain of the wood.
  fine(ctx, eye.see(1, 3, 5), pal, eye, () => {
    for (let i = 0; i < 26; i++) {
      const [x, y] = [0.12 + 0.24 * speck(i, 2), top + 1 + spread(i) * 37];
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.03, y + 0.8 + 1.4 * speck(i, 5));
    }
  });
  ctx.globalAlpha = near;
  put(ctx, eye, `point ${pal.ink}`, 0, top, [-2, -6, 2, 1], (pen) => parts(pen, [
    ['card', [0, -4.6, 0, -4.6, 0.95, -2.6, 0.3, -1, 0.3, -1, -0.3, -1, -0.3, -1, -0.95, -2.6], [[0, -4.2, 0.04, -1], [0.24, -3.2, 0.5, -2.5, 0.24, -1.5], [0.2, -3.6, 0.3, -3.2]]],
    ['card', round(0, -0.5, 0.85, 0.72), [[-0.8, -0.6, 0, -0.3, 0.8, -0.6], [0.4, -1, 0.66, -0.6, 0.36, -0.1], [0.2, -1, 0.44, -0.6, 0.2, -0.1]]],
  ], '', pal, eye, { size: 3 }));
  if (stands) put(ctx, eye, `foot ${pal.ink}`, 0, 2, [-3, -1.6, 7, 2], (pen) => {
    shadow(pen, 0.6, 0, 5, pal, eye);
    parts(pen, [[-1, 0.1, 0.62], [0.95, 0.2, 0.7], [0, 0.55, 0.66]].map(([x, y, w]) => ['card', [x - w, y + 0.3, x - w * 0.8, y - 0.4, x, y - 0.6, x + w * 0.9, y - 0.3, x + w, y + 0.3, x, y + 0.46], [[x + w * 0.4, y + 0.26, x + w * 0.6, y - 0.2], [x + w * 0.64, y + 0.24, x + w * 0.8, y - 0.1]]]), '', pal, eye, { size: 3 });
  });
  for (const v of RINGS) put(ctx, eye, `ring ${pal.ink}`, 0, top + 3 + v, [-1.6, -0.8, 1.8, 1], (pen) => parts(pen, [['card', [-0.95, -0.24, 0, -0.02, 1, -0.3, 1.15, 0.1, 0, 0.44, -1, 0.2]]], '', pal, eye));
  ctx.globalAlpha = 1;
}

// Two cords swing from the top of the pole.
function cords(ctx, top, beat, near, pal, eye) {
  ctx.globalAlpha = near;
  ctx.strokeStyle = pal.ink;
  for (const [far, down, t] of [[-2.3, 7.4, 0], [-1.3, 9.2, 1.7]]) {
    const swing = Math.sin(beat * 1.3 + t) * 0.7;
    const [x, y] = [far + swing, top + down];
    ctx.lineWidth = 0.8 * eye.px;
    ctx.beginPath();
    ctx.moveTo(0, top - 0.4);
    ctx.quadraticCurveTo(far * 0.8 + swing * 0.3, top + down * 0.3, x, y);
    ctx.stroke();
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.moveTo(x - 0.24, y);
    ctx.lineTo(x + 0.24, y);
    ctx.lineTo(x + 0.62 + swing * 0.3, y + 2.0);
    ctx.lineTo(x - 0.5 + swing * 0.3, y + 2.1);
    ctx.closePath();
    for (const k of [-0.2, 0.1, 0.34]) {
      ctx.moveTo(x + k * 0.4, y + 0.5);
      ctx.lineTo(x + k + swing * 0.3, y + 2);
    }
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const LOOKS = [
  { hat: 'kettle', blade: 'spear', shield: true },
  { hat: 'hood', blade: 'bow' },
  { hat: 'nasal', beard: 'soft', blade: 'halberd' },
  { hat: 'mail', blade: 'spear', shield: true },
  { hat: 'cap', beard: 'grey', blade: 'bill', sleeves: 'soft' },
  { hat: 'bare', blade: 'fork', sleeves: 'card', hose: 'card' },
  { hat: 'helm', blade: 'hammer', shield: true, hose: 'card' },
  { hat: 'kettle', beard: 'soft', blade: 'bill' },
  { hat: 'hood', blade: 'spear', cloth: 'soft', shield: true },
  { hat: 'nasal', blade: 'hammer', hose: 'card' },
];

// A shield in the hand, with the sign of the house on it.
function shieldAt(ctx, [x, y], mark, color, pal, eye) {
  ctx.save();
  ctx.translate(x - 0.1, y + 0.3);
  ctx.rotate(0.08);
  form(ctx, path(soft, SHIELD), pal.card, pal, eye, 0.5);
  sigil(ctx, mark, 0, -0.1, 0.62, color);
  fine(ctx, eye.see(2, 6, 10), pal, eye, () => bend(ctx, [-0.7, -0.9, 0, -0.98, 0.7, -0.9, 0.74, 0.1, 0.4, 0.74, 0, 1.08, -0.4, 0.74, -0.74, 0.1, -0.7, -0.9]));
  ctx.restore();
}

// What a soldier holds upright, with its foot on the ground.
function weapon(ctx, name, x, lean, pal, eye) {
  if (name === 'bow') {
    const bow = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1;
      bow.push(x + 0.95 * (0.62 - t * t) + (Math.abs(t) > 0.85 ? 0.11 : 0), -4 + t * 4.14);
    }
    stick(ctx, bow, 0.2, pal, eye);
    fine(ctx, 1, pal, eye, () => trace(ctx, [x - 0.33, 0.1, x - 0.33, -8]));
    return;
  }
  const top = [x + 0.25 * lean, -8.4];
  stick(ctx, [x, 0.4, ...top], 0.24, pal, eye);
  const [line, marks] = BLADES[name];
  ctx.save();
  ctx.translate(...top);
  form(ctx, path(soft, line), pal.card, pal, eye, 0.45);
  fine(ctx, eye.see(1.6, 4, 7), pal, eye, () => {
    for (const m of marks) bend(ctx, m);
  });
  ctx.restore();
}

// From afar a soldier is a bell with a head and a spear.
function pawn(ctx, x, y, color, pal, sway) {
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(x + 1.9, y + 0.4);
  ctx.lineTo(x + 1.9 + sway, y - 8.4);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 1.5, y);
  ctx.quadraticCurveTo(x - 1.6, y - 4.3, x, y - 4.6);
  ctx.quadraticCurveTo(x + 1.6, y - 4.3, x + 1.5, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.arc(x + sway * 0.4, y - 5.6, 1.15, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

// What a soldier has with him, in his two hands.
const armed = (look, lean, mark, color, pal, eye) => ({
  ...look,
  hold: (ctx, [x]) => weapon(ctx, look.blade, x, lean, pal, eye),
  carry: look.shield && ((ctx, hand) => shieldAt(ctx, hand, mark, color, pal, eye)),
});

function soldier(ctx, x, y, which, color, mark, pal, beat, eye) {
  // He shifts his weight from one leg to the other, and stands a while on each.
  const lean = Math.round(clamp(1.7 * Math.sin(beat * 0.9), -1, 1) * 3) / 3;
  const look = LOOKS[which % LOOKS.length];
  put(ctx, eye, `soldier ${which % LOOKS.length} ${lean.toFixed(1)} ${color} ${mark} ${pal.ink}`, x, y, [-2.8, -10.9, 5, 1.4], (pen) => {
    shadow(pen, 0.6, 0.1, 3, pal, eye);
    man(pen, armed(look, lean, mark, color, pal, eye), {
      hip: [0.2 * lean, -2.95 + 0.04 * Math.abs(lean)], tilt: -0.045 * lean, nod: 0.05 * lean,
      hands: [look.shield ? [-0.95, -3.2] : [-0.72, -3.3], [1.9 + 0.12 * lean, -4.3]],
    }, color, pal, eye);
  });
}

// Five of them on the march, seen from the side. Whoever walks behind the pole
// carries the banner with both hands.
function marchers(ctx, seed, way, color, mark, pal, clock, eye) {
  const bearer = way > 0 ? 2 : 3;
  for (let i = 0; i < 5; i++) {
    const go = clock * 1.15 + i * 0.37;
    const t = Math.floor((go - Math.floor(go)) * 12) / 12;
    const which = (seed + i * 3) % LOOKS.length;
    const look = LOOKS[which];
    const far = i === bearer && bearer;
    put(ctx, eye, `march ${which} ${far} ${t} ${color} ${mark} ${pal.ink}`, -12 + i * 5, 3.4, [-3.4, -11, 4.6, 1.2], (pen) => {
      shadow(pen, 0.4, 0.1, 3, pal, eye);
      man(pen, far ? look : armed(look, 1.6, mark, color, pal, eye), {
        hip: [0, -2.95 - 0.12 * Math.cos(t * 2 * TAU)], tilt: 0.08, nod: -0.04,
        feet: [pace(t, 1.35, 0.8), pace(t + 0.5, 1.35, 0.8)],
        hands: far ? [[far - 0.4, -3.5], [far, -4.5]] : [[-0.9 + 0.5 * Math.sin(t * TAU), -3.3], [1.5, -4.1]],
      }, color, pal, eye);
    }, way);
  }
}
function marchSign(ctx, color, clock) {
  for (let i = 0; i < 5; i++) {
    const [dx, dy] = [-12 + i * 5, Math.abs(Math.sin(clock * 7 + i)) * -1.6];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(dx, dy + 1, 1.9, 3.1, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx + 2, dy + 3);
    ctx.lineTo(dx + 3, dy - 9);
    ctx.stroke();
  }
}

// On the march they take their fire along, in an iron basket on wheels.
function basket(ctx, x, y, clock, pal, eye) {
  const go = clock * 0.5;
  const t = Math.floor((go - Math.floor(go)) * 12) / 12;
  put(ctx, eye, `basket ${t} ${pal.ink}`, x, y, [-6.4, -4, 5, 4], (pen) => {
    shadow(pen, 0.4, 3, 4, pal, eye);
    parts(pen, [
      ['', [[-5.8, -1.6, -2.4, 0.1, 2.6, 0.3]]],
      ['pale', [-2.6, 0, -2.6, 0, 2.7, 0.1, 2.7, 0.1, 2.5, 0.8, 2.5, 0.8, -2.4, 0.7, -2.4, 0.7], [[-2.3, 0.4, 2.4, 0.46]]],
      ['', [[-3.2, -2.2, 0, -1.7, 3.2, -2.2], ...[-2.8, -1.7, -0.6, 0.6, 1.7, 2.8].map((v) => [v * 1.12, -2.1, v * 0.9, 0.1])]],
    ], '', pal, eye, { size: 4, width: 0.5 });
    wheel(pen, 0.2, 1.7, 1.5, t * TAU / 8 * 2, 1, pal, eye);
  });
}

// Which way an army marches. A route is written from its end.
function heading({ route, t }) {
  if (!route) return 1;
  const left = 1 - t * t * (3 - 2 * t);
  return along(route, left - 0.004)[0] < along(route, left + 0.004)[0] ? -1 : 1;
}

// How far a camp reaches, with its banner and the light of its fire.
const REACH = [-36, -46, 52, 30];
// Where the tents stand, and how large they are.
const TENTS = [[-8, 1, 6.4], [6, 2.5, 5.6], [-16, 4.6, 5], [14.5, 5.4, 4.6]];

// The cook sits by the fire and stirs.
function cook(ctx, x, y, way, color, pal, beat, eye) {
  const go = beat * 0.45;
  const t = Math.floor((go - Math.floor(go)) * 8) / 8;
  put(ctx, eye, `cook ${t} ${color} ${pal.ink}`, x, y, [-2.6, -7, 6, 1.2], (pen) => {
    shadow(pen, 0.4, 0.2, 4, pal, eye);
    parts(pen, [['pale', [-1.5, 0.1, -1.5, 0.1, -1.5, -1.0, -1.5, -1.0, 1.1, -1.0, 1.1, -1.0, 1.1, 0.1, 1.1, 0.1], [[-1.2, -0.7, 1.0, -0.72], [-1.2, -0.4, 0.8, -0.36]]], ['card', round(1.1, -0.45, 0.34, 0.55), [[1.0, -0.6, 1.2, -0.4, 1.0, -0.3]]]], color, pal, eye, { size: 3 });
    const [a, b] = [Math.cos(t * TAU) * 0.3, Math.sin(t * TAU) * 0.12];
    man(pen, {
      hat: 'cap', beard: 'grey', sleeves: 'card', cloth: pal.card, elbow: [-1, -1],
      hold: (c, [hx, hy]) => stick(c, [hx - 0.2, hy - 0.7, hx + 0.5 + a, hy + 0.9 + b], 0.16, pal, eye),
    }, { hip: [-0.3, -1.35], tilt: 0.12, nod: 0.12, feet: [[1.6, 0.1], [2.0, -0.1]], hands: [[0.9, -2.3], [2.5 + a, -3.9 + b]] }, color, pal, eye);
  }, way);
}

// Things that lie around in a camp, each where there is room for it: beside a few
// tents, or further out beside many.
const AROUND = [
  { from: 4, room: [[20.4, 0.4], [24.4, 5.4]], what: ['horse', 'rack', 'horse', 'barrels'] },
  { from: 3, room: [[-19.4, 4.6], [-24.6, 7.6]], what: ['shields', 'barrels', 'block', 'chest', 'drum'] },
];
const STACKS = {
  barrels: [['barrel', -1.2, -0.4], ['barrel', 1.4, 0], ['sacks', -2.8, 0.9]],
  chest: [['chest', 0, 0], ['lute', 2.2, 0.4]],
  drum: [['drum', 0, 0], ['sacks', 2.4, 0.6]],
  block: [['block', 0, 0], ['bucket', -2.0, 0.6]],
  shields: [['shields', 0, 0]],
  rack: [['rack', 0, 0]],
};

function around(ctx, add, { seed, tents, warm, color, mark, pal, beat, eye, tag }) {
  AROUND.forEach(({ from, room, what }, i) => {
    const name = what[Math.floor(speck(seed, 40 + i) * what.length)];
    const [x, y] = room[tents < from ? 0 : 1];
    if (name === 'horse') {
      // It grazes, and looks up now and then.
      const bow = Math.round(clamp(0.6 + 2.2 * Math.sin(beat * 0.31 + seed), 0, 1.1) * 10) / 10;
      const coat = ['pale', 'card', 'soft'][seed % 3];
      add(y, () => put(ctx, eye, `horse ${bow} ${coat} ${tag}`, x, y, [-5, -10, 8.4, 1.6], (pen) => {
        shadow(pen, 0, 0, 7, pal, eye);
        const { mouth: [a, b] } = horse(pen, { coat, bow, cloth: true }, color, pal, eye);
        // It is tied to a post.
        stick(pen, [6.6, 0.4, 6.5, -4.6], 0.5, pal, eye);
        stick(pen, [5.8, -4.1, 7.3, -4.2], 0.34, pal, eye);
        fine(pen, 1, pal, eye, () => bend(pen, [a, b, (a + 6.4) / 2, Math.max(b, -3.8) + 1.4, 6.4, -3.7]), 1.8);
      }));
    } else add(y, () => put(ctx, eye, `${name} ${tag}`, x, y, [-4.5, -8, 7.4, 1.6], (pen) => {
      shadow(pen, 0.6, 0.2, 5, pal, eye);
      for (const [part, dx, dy] of STACKS[name]) {
        pen.save();
        pen.translate(dx, dy);
        gear(pen, part, color, pal, eye);
        pen.restore();
      }
      if (name === 'shields') sigil(pen, mark, 0, -1.3, 0.75, pal.card);
    }));
  });
  // A dog: asleep by the fire, or awake.
  if (speck(seed, 50) > 0.6) return;
  const name = warm || speck(seed, 51) < 0.5 ? 'sleeper' : 'dog';
  const [x, y] = tents < 4 ? [24.6, 8.4] : [26, 11];
  add(y, () => {
    if (name === 'dog') {
      const wag = Math.sin(beat * 8) * 0.3 * clamp(Math.sin(beat * 0.7) * 3);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      bend(ctx, [x + 1.4, y - 0.4, x + 2.1, y - 0.7, x + 2.4 + wag, y - 1.6]);
      ctx.stroke();
    }
    put(ctx, eye, `${name} ${tag}`, x, y, [-2.6, -4, 3, 1], (pen) => {
      shadow(pen, 0.3, 0.1, 2.6, pal, eye);
      gear(pen, name, color, pal, eye, { size: 4 });
    }, -1);
  });
}

// A tent, and what stands in front of it.
function pitch(ctx, [x, y, r], seed, color, pal, beat, eye, tag) {
  const wave = beat * 0.8 + 0.3 * r;
  const t = Math.floor((wave - Math.floor(wave)) * 10) / 10;
  put(ctx, eye, `pennon ${r} ${t} ${tag}`, x, y, [-0.6, -1.9 * r, 0.8 * r, 0], (pen) => pennon(pen, r, t, color, pal, eye));
  put(ctx, eye, `tent ${r} ${seed} ${tag}`, x, y, [-1.5 * r, -1.75 * r, 2.2 * r, 0.6 * r], (pen) => {
    tent(pen, r, seed, color, pal, eye);
    if (speck(seed, 61) > 0.7) return;
    pen.translate(r * 0.62, r * 0.33);
    gear(pen, ['boots', 'bucket', 'lute'][Math.floor(3 * speck(seed, 60))], color, pal, eye);
  });
}

// The companies of one house that stand together: tents, soldiers and a banner.
export function camp(ctx, a, { color, mark, pal, scale, clock, now, zoom }) {
  const n = a.list.length;
  const s = scale * Math.min(1.7, 1 + 0.14 * Math.log2(n));
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const newest = Math.max(...a.list.map((c) => c.at));
  const age = (now - newest) / HOUR;
  const { x, y } = a;
  const own = hash(a.list[0].id);
  const seed = own % 997;
  // Each camp keeps its own time, wherever it is on the screen.
  const beat = clock + (own % 97);
  if (Math.hypot(a.hx - x, a.hy - y) > 14 * scale) {
    ctx.strokeStyle = pal.ink;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.9 * scale * eye.pen;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a.hx, a.hy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.hx, a.hy, 2 * scale, 0, TAU);
    ctx.fillStyle = pal.ink;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (near && !inSight(ctx, REACH)) return ctx.restore();
  // Work of the last hour burns; older camps have let the fire go out.
  if (age < 1) (near ? shine : light)(ctx, 9, 0, 26, pal, (1 - age * 0.6) * (0.75 + 0.25 * Math.sin(beat * 7)), eye);

  const tents = TENTS.slice(0, a.marching ? 0 : Math.min(4, 1 + Math.floor(Math.log2(n))));
  // Close up, one soldier for every commit, as far as there is room.
  const troops = Array.from({ length: a.marching || zoom <= 1.5 ? 0 : Math.min(9, a.list.reduce((m, c) => m + c.commits, 0)) }, (_, i) => [-15 + i * 4.3 + (i % 2) * 0.8, 9 + (i % 3) * 1.6]);
  asSign(ctx, near, () => {
    ctx.lineWidth = eye.pen / Math.sqrt(s / scale);
    ctx.strokeStyle = pal.ink;
    if (a.marching) marchSign(ctx, color, clock);
    for (const [dx, dy, r] of tents) tentSign(ctx, dx, dy, r, color, pal);
    troops.forEach(([dx, dy], i) => pawn(ctx, dx, dy, color, pal, Math.sin((beat + i) * 1.7) * 0.25));
  });
  // The whole camp up close, from the back to the front.
  const all = [];
  const add = (at, draw) => all.push([at, draw]);
  const tag = `${color} ${mark} ${pal.ink}`;
  if (near && a.marching) {
    add(3, () => marchers(ctx, seed, heading(a.list[0]), color, mark, pal, clock, eye));
    if (age < 1) add(4.1, () => basket(ctx, 15.4, 0.4, clock, pal, eye));
  } else if (near) {
    tents.forEach((t, i) => add(t[1], () => pitch(ctx, t, seed + i, color, pal, beat, eye, tag)));
    troops.forEach(([dx, dy], i) => add(dy, () => soldier(ctx, dx, dy, seed + i * 3, color, mark, pal, beat + i, eye)));
    around(ctx, add, { seed, tents: tents.length, warm: age < 1, color, mark, pal, beat, eye, tag });
    // A hearth that went out is only there while nothing stands on that spot.
    if (age < 1 || tents.length < 2) for (const front of [false, true]) add(front ? 4.1 : 3.9, () => put(ctx, eye, `hearth ${front} ${age < 1} ${pal.ink}`, 9.5, 4, [-5, -3, 5, 3], (pen) => hearth(pen, front, age >= 1, pal, eye)));
    if (age < 1) {
      add(4.05, () => put(ctx, eye, `kettle ${pal.ink}`, 9.5, 4, [-5, -11, 5, 3], (pen) => kettle(pen, pal, eye)));
      add(5.2, () => (tents.length > 3 ? cook(ctx, 4.2, 5.4, 1, color, pal, beat, eye) : cook(ctx, 14.9, 5, -1, color, pal, beat, eye)));
    }
  }
  all.sort((p, q) => p[0] - q[0]);
  const show = (some) => all.forEach(([at, draw], i) => some(at) && asDrawn(ctx, near, draw, speck(seed, i + 70)));
  if (age < 1) {
    show((at) => at < 4);
    const off = a.marching ? near : 0;
    fire(ctx, 9.5 + 5.9 * off, 4 - 3.4 * off, 4.6 * (1 - 0.35 * age) * (1 - 0.25 * off), beat, pal, eye);
    show((at) => at >= 4);
  } else show(() => true);

  // The banner, longer for an army, with the number of its companies.
  const lift = -34;
  if (near) cords(ctx, lift - 3, beat, near, pal, eye);
  mast(ctx, near, lift - 3, !a.marching, pal, eye);
  banner(ctx, { long: n > 9 ? 42 : n > 1 ? 36 : 24, lift, many: n, mark, age, beat }, color, pal, eye);
  ctx.restore();
  if (a.list.some((c) => c.clashes)) cross(ctx, x - 9 * s, y - 25 * s, 4.6 * scale, pal);
}

// A small flag for work that has reached the capital.
export function pennant(ctx, f, color, pal, scale, clock) {
  const { x, y } = f;
  const s = scale * (1 + 0.1 * Math.min(6, f.list.length - 1));
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const tip = 11.8 + Math.sin(clock * 2 + x) * 0.8;
  if (!near) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.9 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 15 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 15 * s);
    ctx.lineTo(x + 9.5 * s, y - tip * s);
    ctx.lineTo(x, y - 8.4 * s);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 0.7 * scale;
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = near;
  put(ctx, eye, `cairn ${pal.ink}`, 0, 0, [-3, -2, 6, 1.6], (pen) => {
    shadow(pen, 0.4, 0.2, 4, pal, eye);
    parts(pen, [[0.1, -0.2, 0.8], [-1, 0.3, 0.7], [1, 0.4, 0.74], [0.1, 0.7, 0.62]].map(([a, b, w]) => ['card', [a - w, b + 0.3, a - w * 0.8, b - 0.4, a, b - 0.64, a + w * 0.9, b - 0.3, a + w, b + 0.3, a, b + 0.46], [[a + w * 0.3, b + 0.3, a + w * 0.5, b - 0.3], [a + w * 0.6, b + 0.26, a + w * 0.8, b - 0.1]]]), color, pal, eye, { size: 3 });
  });
  ctx.globalAlpha = 1;
  const thin = scale / s;
  stick(ctx, [0, 0, 0, -15.4], mix(0.9 * thin, 0.5, near), pal, eye);
  // A wave runs through the cloth, stronger towards the tip.
  const wave = (u) => Math.sin(clock * 2 + x - u * 0.55) * 0.09 * u * near;
  const at = (u, v) => [u, mix(-15 + (15 - tip) * (u / 9.5), -8.4 - (tip - 8.4) * (u / 9.5), v) + wave(u) - Math.sin(clock * 2 + x) * 0.085 * u * near];
  const cloth = path((p) => {
    p.moveTo(...at(0, 0));
    for (let i = 1; i <= 8; i++) p.lineTo(...at((i * 9.5) / 8, 0));
    for (let i = 7; i >= 0; i--) p.lineTo(...at((i * 9.5) / 8, 1));
    p.closePath();
  });
  ctx.fillStyle = color;
  ctx.fill(cloth);
  // Shade in the hollows, and a hem.
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.2 * near;
  ctx.beginPath();
  const start = (clock * 2 + x) / 0.55;
  const hollows = [];
  for (let w = Math.floor((start - 9.5) / 11.4); w * 11.4 < start; w++) {
    const u = start - w * 11.4;
    hollows.push(u);
    const shape = [at(clamp(u, 0, 9.5), 0), at(clamp(u - 1.1, 0, 9.5), 1), at(clamp(u - 2.6, 0, 9.5), 1), at(clamp(u - 2, 0, 9.5), 0)];
    shape.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    ctx.closePath();
  }
  ctx.fill();
  fine(ctx, near, pal, eye, () => {
    for (const v of [0.14, 0.86]) for (let i = 0; i <= 7; i++) ctx[i ? 'lineTo' : 'moveTo'](...at((i * 8.2) / 7, v));
    for (const u of hollows) for (let i = 0; i < 6; i++) {
      const [a, b] = [u - i * 0.36, u - 1.1 - i * 0.3];
      if (a < 0.2 || b < 0.2 || a > 9) continue;
      ctx.moveTo(...at(a, 0.02));
      ctx.lineTo(...at(mix(a, b, 0.8 - i * 0.1), 0.8 - i * 0.1));
    }
    for (const v of [0.08, 0.5, 0.92]) for (const k of [-0.06, 0.06]) {
      ctx.moveTo(...at(0.3, v));
      ctx.lineTo(...at(1.7, v + k));
    }
  });
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.7 * thin * eye.pen;
  ctx.stroke(cloth);
  // It is tied on with two bands, and a ribbon flies from the top.
  ctx.globalAlpha = near;
  for (const v of [-14.6, -9]) form(ctx, path(round(0, v, 0.62, 0.34)), pal.card, pal, eye, 0.4);
  form(ctx, path(soft, [0, -17.4, 0, -17.4, 0.6, -16.2, 0, -15.2, 0, -15.2, -0.6, -16.2]), pal.card, pal, eye, 0.45);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// A lone figure in a cloak, with a staff and a lantern.
function wanderer(ctx, color, pal, eye) {
  const [near, close] = [eye.see(16, 30, 48), eye.see(16, 44, 74)];
  shadow(ctx, 1, 2.4, 9, pal, eye, near);
  // The staff, with a crook at the top and a gourd that hangs from it.
  stick(ctx, [-6.4, 3, -6, -17], 0.75, pal, eye);
  ctx.strokeStyle = pal.ink;
  for (const [w, tint] of [[0.95, pal.ink], [0.95 - 1.4 * eye.px, pal.soft]]) {
    ctx.strokeStyle = tint;
    ctx.lineWidth = Math.max(0.1, w);
    ctx.beginPath();
    bend(ctx, [-6.0, -16.6, -5.9, -19.8, -8.4, -20.2, -8.9, -18.2, -7.6, -17.8]);
    ctx.stroke();
  }
  parts(ctx, [
    ['', [[-6.1, -14.6, -7.4, -13.4]]],
    ['pale', [-7.4, -13.6, -8.1, -12.9, -7.7, -12.3, -8.5, -11.4, -7.5, -10.4, -6.5, -11.3, -7.1, -12.3, -6.8, -13], [[-7.9, -12.4, -7.2, -12.3], [-7.0, -12.0, -6.9, -11.2, -7.4, -10.8]]],
  ], color, pal, eye, { size: 6 });
  // Boots below the hem.
  parts(ctx, [
    ['soft', [-2.4, 1.4, -2.4, 1.4, -2.4, 2.7, -2.4, 2.7, -0.6, 2.8, 0.5, 2.7, 0.1, 2.1, -0.6, 1.4, -0.6, 1.4], [[-2.3, 2.4, 0.3, 2.5]]],
    ['soft', [0.6, 1.4, 0.6, 1.4, 0.7, 2.5, 0.7, 2.5, 2.4, 2.6, 3.6, 2.5, 3.2, 1.9, 2.3, 1.4, 2.3, 1.4], [[0.8, 2.2, 3.4, 2.3]]],
  ], color, pal, eye, { size: 6, width: 0.6 });
  // The coat under it, with a belt and a bag.
  const cloak = path(soft, [-4.6, 2.1, -4.6, 2.1, -4.7, -2, -4.2, -7, -2.6, -10.6, 0, -11.6, 2.4, -10.4, 3.9, -7, 3.9, -2.4, 3.9, 1.8, 3.9, 1.8, 2.9, 2.2, 1.9, 1.6, 0.8, 2.3, -0.6, 1.8, -1.8, 2.4, -3.2, 1.8]);
  form(ctx, cloak, color, pal, eye, 0.85);
  within(ctx, cloak, () => {
    const open = path(soft, [0.9, -8.8, 0.9, -8.8, 0.4, -4, 0.2, 2.6, 0.2, 2.6, 3.1, 2.6, 3.1, 2.6, 2.6, -3.6, 1.7, -8.6, 1.7, -8.6]);
    form(ctx, open, pal.card, pal, eye, 0.6);
    fine(ctx, near, pal, eye, () => {
      for (const l of [[1.1, -3.9, 1.1, 0, 0.8, 2.2], [1.8, -4, 2.0, -0.8, 1.9, 2.2], [1.4, -8.2, 1.5, -5.6], [2.4, -3.6, 2.6, -1.6, 2.7, 1.2]]) bend(ctx, l);
    }, 1.2);
    fine(ctx, near, pal, eye, () => {
      ctx.moveTo(0.3, -4.5);
      ctx.lineTo(2.7, -4.6);
    }, 5);
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, [-1, -9, -1.4, -4, -0.9, 3, 0.4, 3, 0.5, -4, 1, -9]);
    soft(ctx, [2.7, -9, 3.1, -3, 3.1, 3, 5, 3, 5, -9]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const l of [[-2.6, -9.4, -3.7, -5, -3.6, 1.8], [-1.6, -9.4, -2.5, -4, -2.3, 2.3], [-0.8, -9.2, -1.4, -3.6, -1.2, 2], [-0.1, -8.6, -0.5, -3, -0.4, 1.8], [2.9, -8.4, 3.4, -4, 3.4, 1.9]]) bend(ctx, l);
    }, 1.6);
    fine(ctx, close, pal, eye, () => {
      // Hatching in the folds, on the side away from the light.
      for (const [x, from, to, lean] of [[-3.5, -5, 1.6, 0.5], [-2.3, -4.6, 2, 0.6], [-1.2, -6, 1.6, 0.7], [-0.4, -7, 1.4, 0.6], [3.4, -6.6, 1.6, 0.5]]) {
        for (let y = from; y < to; y += 0.42) {
          ctx.moveTo(x + 0.05, y);
          ctx.lineTo(x - lean * (0.6 + 0.6 * speck(y, x)), y + 0.36);
        }
      }
      bend(ctx, [-4.4, 1.4, -2, 1.5, -0.4, 1.2, 0.2, 1.3]);
    });
  });
  // The arm that holds the lantern out, and the hand on the staff.
  parts(ctx, [
    ['cloth', [1.7, -9.2, 3.4, -9.1, 5.4, -10.1, 6.2, -10.2, 6.4, -9.2, 5.2, -7.8, 3.4, -6.8, 2, -6.8], [[2.6, -8.6, 4, -8.2, 5.6, -9.4], [3.2, -7.2, 4.4, -7.6], [3.6, -7.0, 5, -7.9]]],
    ['card', round(6.5, -10.1, 0.62, 0.52), [[6.3, -10.4, 6.5, -9.8], [6.7, -10.4, 6.8, -9.9]]],
    ['cloth', [-3.6, -8.6, -5, -7.6, -5.8, -6.8, -5.9, -5.7, -4.9, -5.2, -3.8, -5.6, -2.9, -6.6], [[-3.6, -7.6, -4.6, -6.6, -5.4, -6]]],
    ['card', round(-6.2, -6.2, 0.6, 0.62), [[-6.6, -6.4, -5.9, -6.3], [-6.6, -6, -5.9, -5.9]]],
  ], color, pal, eye, { size: 8, width: 0.7 });
  // The head in its hood, with a brooch under the chin.
  ctx.save();
  ctx.translate(-0.3, -12.6);
  ctx.scale(2.9, 2.9);
  const big = sight(eye.k * 2.9, (eye.k * 2.9) / eye.dim, 0, eye.one);
  big.pen *= 1.35;
  face(ctx, { hat: 'hood', beard: 'grey' }, color, pal, big);
  ctx.restore();
  parts(ctx, [['card', round(1.4, -8.7, 0.42), [[1.2, -8.7, 1.6, -8.7]]]], color, pal, eye, { size: 6 });
}

// The lantern hangs from the hand and swings.
function lantern(ctx, turn, lit, pal, eye) {
  ctx.save();
  ctx.rotate(turn);
  parts(ctx, [
    ['', [[-1.2, 1.9, -1, 0.3, 0, 0, 1, 0.3, 1.2, 1.9]]],
    [lit ? HOT[2] : 'card', [-1.7, 2, -1.7, 2, 1.7, 2, 1.7, 2, 1.7, 6.2, 1.7, 6.2, -1.7, 6.2, -1.7, 6.2]],
    ['soft', [-1.9, 2.2, -1.9, 2.2, -0.9, 0.9, 0.9, 0.9, 1.9, 2.2, 1.9, 2.2]],
    ['soft', [-1.9, 6, -1.9, 6, 1.9, 6, 1.9, 6, 1.7, 6.8, 1.7, 6.8, -1.7, 6.8, -1.7, 6.8]],
    ['', [[-0.6, 2.2, -0.6, 6], [0.7, 2.2, 0.7, 6]]],
  ], '', pal, eye, { size: 6, width: 0.5 });
  if (lit) {
    ctx.fillStyle = HOT[1];
    ctx.beginPath();
    soft(ctx, [0, 3, 0, 3, 0.55, 4.6, 0.3, 5.5, -0.3, 5.5, -0.5, 4.6]);
    ctx.fill();
  }
  ctx.restore();
}

// Work that is not committed yet: a lone figure with a lantern and no banner.
export function scout(ctx, { x, y, list }, color, pal, scale, clock, now) {
  const age = (now - Math.max(...list.map((c) => c.at))) / HOUR;
  const lit = age < 1;
  const s = scale * 1.15;
  const eye = sight(s, scale, clock, unit(ctx));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const { near } = eye;
  if (lit) (near ? shine : light)(ctx, 6, -8, 17, pal, 0.9 + 0.1 * Math.sin(clock * 5 + x), eye);
  asSign(ctx, near, () => {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = eye.pen;
    ctx.beginPath();
    ctx.moveTo(-4.4, 2);
    ctx.quadraticCurveTo(-4.6, -9, 0, -11.5);
    ctx.quadraticCurveTo(4.2, -9, 3.8, 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.2, -13, 3.1, 0, TAU);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6.4, 3);
    ctx.lineTo(-6, -19);
    ctx.moveTo(2.6, -8);
    ctx.lineTo(6.4, -10.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(4.8, -10.4, 3.4, 4.6);
    ctx.fillStyle = lit ? HOT[2] : pal.card;
    ctx.fill();
    ctx.stroke();
  });
  asDrawn(ctx, near, () => {
    put(ctx, eye, `scout ${color} ${pal.ink}`, 0, 0, [-10.4, -21.6, 11, 4.4], (pen) => wanderer(pen, color, pal, eye));
    const swing = Math.round(Math.sin(clock * 1.7 + x) * 4) / 4;
    put(ctx, eye, `lantern ${lit} ${swing} ${pal.ink}`, 6.5, -10, [-3, -1, 3, 8], (pen) => lantern(pen, swing * 0.09, lit, pal, eye));
  });
  ctx.restore();
}

// One round of two knights at blows: when, and then where the hip is, how the body
// leans, where the hand with the sword is, where the sword points and where the
// shield is. The other one does the same half a round later.
const ROUND = [
  [0, 0, 0.02, [1.5, -4.3], -0.5, [0.9, -4.1]],
  [0.14, -0.35, -0.14, [-0.5, -6.9], -2.1, [1.3, -4.2]],
  [0.24, 0.6, 0.2, [2.3, -5.4], 0.35, [0.3, -3.8]],
  [0.32, 0.7, 0.26, [2.4, -4.0], 0.85, [0.1, -3.7]],
  [0.48, 0.1, 0.04, [1.3, -4.1], -0.3, [1.2, -4.4]],
  [0.64, -0.3, -0.1, [0.2, -3.9], -0.9, [1.9, -5.2]],
  [0.74, -0.75, -0.24, [-0.3, -3.8], -1.1, [1.7, -5.7]],
  [0.86, -0.3, -0.06, [0.7, -4.1], -0.7, [1.3, -4.7]],
  [1, 0, 0.02, [1.5, -4.3], -0.5, [0.9, -4.1]],
];
function blow(t) {
  const i = ROUND.findIndex(([at]) => at > t);
  const [a, b] = [ROUND[i - 1], ROUND[i]];
  const u = (t - a[0]) / (b[0] - a[0]);
  const k = u * u * (3 - 2 * u);
  return a.map((v, j) => (Array.isArray(v) ? blend(v, b[j], k) : mix(v, b[j], k)));
}

// A sword, from the hand along its blade.
function sword(ctx, [x, y], turn, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  parts(ctx, [
    ['card', [0.3, -0.16, 0.3, -0.16, 3.7, -0.13, 4.3, 0, 4.3, 0, 3.7, 0.13, 0.3, 0.16, 0.3, 0.16], [[0.6, 0, 3.4, 0]]],
    ['soft', [0.18, -0.62, 0.18, -0.62, 0.42, -0.62, 0.42, -0.62, 0.42, 0.62, 0.42, 0.62, 0.18, 0.62, 0.18, 0.62]],
    ['soft', [-0.7, -0.14, -0.7, -0.14, 0.2, -0.12, 0.2, -0.12, 0.2, 0.12, 0.2, 0.12, -0.7, 0.14, -0.7, 0.14]],
    ['card', round(-0.8, 0, 0.2)],
  ], '', pal, eye, { size: 4, width: 0.36 });
  ctx.restore();
}

// Two of every side: those that look to the right come first.
const KNIGHTS = [{ hat: 'helm' }, { hat: 'nasal', beard: 'soft' }, { hat: 'mail' }, { hat: 'kettle', beard: 'grey' }];

// A shield on the arm, striped or barred in the color of its house.
function targe(ctx, [x, y], bars, color, pal, eye) {
  const p = path(soft, SHIELD);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.82, 1.06);
  form(ctx, p, pal.card, pal, eye, 0.55);
  within(ctx, p, () => {
    ctx.fillStyle = color;
    if (bars) ctx.fillRect(-2, -0.5, 4, 0.7);
    else ctx.fillRect(-0.24, -2, 0.48, 4);
    fine(ctx, eye.see(2, 6, 10), pal, eye, () => {
      for (let i = 0; i < 7; i++) {
        ctx.moveTo(0.94, -0.9 + i * 0.3);
        ctx.lineTo(0.36, -0.72 + i * 0.3);
      }
    });
  });
  ctx.lineWidth = 0.55 * eye.pen;
  ctx.strokeStyle = pal.ink;
  ctx.stroke(p);
  ctx.restore();
}

function knight(ctx, x, y, which, way, t, color, pal, eye) {
  const frame = Math.floor(t * 18);
  put(ctx, eye, `knight ${which} ${frame} ${color} ${pal.ink}`, x, y, [-5.4, -12, 7.6, 1.2], (pen) => {
    const [, hip, tilt, hand, point, guard] = blow(frame / 18);
    shadow(pen, 0.2, 0.1, 3.4, pal, eye);
    man(pen, {
      ...KNIGHTS[which], elbow: [1, -1], hose: 'card', near: false,
      hold: (c, h) => sword(c, h, point, pal, eye),
      front: (c) => targe(c, guard, which % 2, color, pal, eye),
    }, { hip: [hip, -2.7], tilt, nod: -tilt * 0.4, feet: [[-1.5 + hip * 0.2, 0.05], [1.5 + Math.max(0, hip) * 0.7, -0.05]], hands: [guard, hand] }, color, pal, eye);
  }, way);
}

// Whoever leads them watches from a horse, with a flag in the color of the house.
function captain(ctx, x, y, way, clock, color, pal, eye) {
  const bow = Math.round(clamp(0.2 + 0.9 * Math.sin(clock * 0.5), 0, 0.5) * 10) / 10;
  put(ctx, eye, `captain ${bow} ${color} ${pal.ink}`, x, y, [-5, -18.2, 7, 1.6], (pen) => {
    shadow(pen, 0, 0, 7, pal, eye);
    horse(pen, { coat: way > 0 ? 'card' : 'pale', bow, cloth: true }, color, pal, eye);
    pen.translate(-0.1, -3);
    man(pen, {
      hat: way > 0 ? 'nasal' : 'kettle', plume: true, hose: 'card', elbow: [-1, -1],
      hold: (c, [hx, hy]) => stick(c, [hx - 0.2, hy + 3, hx + 0.4, hy - 10], 0.26, pal, eye),
    }, { hip: [-0.2, -3.2], tilt: 0.02, nod: 0, feet: [[1.0, -0.3], [1.3, -0.3]], hands: [[2.0, -4.0], [1.6, -4.6]] }, color, pal, eye);
  }, way);
  // The flag flies with the wind, whichever way he looks.
  const go = clock * 1.1 + way;
  const t = Math.floor((go - Math.floor(go)) * 10) / 10;
  put(ctx, eye, `flag ${t} ${color} ${pal.ink}`, x + way * 1.9, y - 17.4, [-0.6, -1, 5.6, 4.4], (pen) => {
    const at = (u, v) => [u, v + Math.sin(t * TAU - u * 1.1) * 0.14 * u];
    form(pen, path((p) => {
      trace(p, [0, 1, 2, 3, 4, 5, 6].flatMap((i) => at(i * 0.8, 0)));
      p.lineTo(...at(3.7, 1.6));
      trace(p, [6, 5, 4, 3, 2, 1, 0].flatMap((i) => at(i * 0.8, 3.2)), true);
      p.closePath();
    }), color, pal, eye, 0.5);
    fine(pen, eye.see(4, 14, 22), pal, eye, () => {
      for (const v of [0.4, 2.8]) trace(pen, [0, 1, 2, 3, 4, 5].flatMap((i) => at(i * 0.8, v)));
      for (let i = 0; i < 5; i++) trace(pen, [...at(1.4 + i * 0.24, 0), ...at(1.2 + i * 0.24, 1.8 - i * 0.2)]);
    });
  });
}

// An archer who draws, looses and takes the next arrow.
function archer(ctx, x, y, way, t, color, pal, eye) {
  const frame = Math.floor(t * 12);
  const pull = frame < 6 ? clamp((frame * 2.6) / 12) : 0;
  put(ctx, eye, `archer ${frame} ${color} ${pal.ink}`, x, y, [-4, -11, 6, 1.2], (pen) => {
    shadow(pen, 0.4, 0.1, 3, pal, eye);
    const [bx, by] = [2.4, -6.2];
    man(pen, {
      hat: 'hood', sleeves: 'card', cloth: pal.card, elbow: [1, -1],
      hold: (c) => {
        // He aims high, over the heads of the others.
        c.save();
        c.translate(bx, by);
        c.rotate(-0.72);
        stick(c, [-0.9 - pull * 0.3, -2.7, 0, -1.9, 0.4, -0.8, 0.4, 0.8, 0, 1.9, -0.9 - pull * 0.3, 2.7], 0.22, pal, eye);
        fine(c, 1, pal, eye, () => trace(c, [-0.9 - pull * 0.3, -2.7, -0.95 - pull * 1.6, 0, -0.9 - pull * 0.3, 2.7]));
        if (pull) dart(c, -0.95 - pull * 1.6, 0, 0, 1, pal, eye);
        c.restore();
      },
    }, { hip: [0, -2.9], tilt: -0.2, nod: -0.3, feet: [[-1.1, 0.04], [1.1, -0.06]], hands: [[1.4 - pull * 1.1, -5.7 + pull * 0.9], [bx, by]] }, color, pal, eye);
  }, way);
}

// An arrow, from its end, `much` of which is above the ground.
function dart(ctx, x, y, turn, much, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const w = Math.max(0.12, 0.9 * eye.px);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(3.7 * much, 0);
  if (much === 1) {
    ctx.moveTo(3.3, -0.26);
    ctx.lineTo(3.9, 0);
    ctx.lineTo(3.3, 0.26);
  }
  for (const v of [0.1, 0.36, 0.62]) for (const side of [-1, 1]) {
    ctx.moveTo(v + 0.3, 0);
    ctx.lineTo(v, side * 0.36);
  }
  ctx.stroke();
  ctx.restore();
}

// What has been lost on the field.
const LOST = {
  arrows: (ctx, color, pal, eye) => {
    for (const [x, y, turn] of [[-1.6, -2.6, 1.3], [0.2, -3, 1.42], [1.1, -2.2, 1.05]]) {
      dart(ctx, x, y, turn, 0.8, pal, eye);
      fine(ctx, eye.see(2, 6, 10), pal, eye, () => {
        const [a, b] = [x + Math.cos(turn) * 2.96, y + Math.sin(turn) * 2.96];
        bend(ctx, [a - 0.5, b + 0.16, a, b - 0.06, a + 0.6, b + 0.14]);
      }, 1.4);
    }
  },
  shield: (ctx, color, pal, eye) => {
    shadow(ctx, 0.6, 0.5, 3, pal, eye);
    ctx.save();
    ctx.transform(1.7, 0.2, -0.75, 0.86, 0, 0);
    form(ctx, path(soft, SHIELD), color, pal, eye, 0.4);
    form(ctx, path(round(0, -0.1, 0.32)), pal.card, pal, eye, 0.3);
    ctx.restore();
    // It is split.
    fine(ctx, eye.see(2, 6, 10), pal, eye, () => trace(ctx, [-0.5, -0.9, -0.2, -0.5, -0.5, -0.3, -0.1, 0.2]), 2.4);
    dart(ctx, 0.2, -2.8, 1.6, 0.7, pal, eye);
  },
  sword: (ctx, color, pal, eye) => {
    shadow(ctx, 0.1, 0.1, 2, pal, eye);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-5, -8, 10, 8.1);
    ctx.clip();
    sword(ctx, [-0.6, -3.5], 1.42, pal, eye);
    ctx.restore();
    fine(ctx, 1, pal, eye, () => bend(ctx, [-0.7, 0.16, 0, -0.1, 0.8, 0.14]), 1.4);
  },
  helmet: (ctx, color, pal, eye) => {
    shadow(ctx, 0.4, 0.5, 2.6, pal, eye);
    parts(ctx, [
      ['ink', round(-0.9, -0.5, 0.5, 0.9)],
      ['card', [-1.0, -1.4, -1.0, -1.4, 0.2, -1.5, 1.4, -0.6, 1.4, -0.6, 0.6, 0.3, -0.8, 0.44, -0.8, 0.44, -0.4, -0.4], [[-0.5, -1.4, -0.1, -0.5, -0.4, 0.4], [0.1, 0.2, 0.7, 0, 1.1, -0.4], [0.2, 0.34, 0.8, 0.14]]],
      ['cloth', [1.2, -0.7, 1.8, -1.2, 2.9, -0.9, 3.4, -0.1, 2.8, -0.3, 2.3, -0.2, 1.9, -0.4, 1.4, -0.4], [[1.6, -0.7, 2.4, -0.7, 3, -0.4]]],
    ], color, pal, eye, { size: 3, from: 6, width: 0.4 });
  },
  lance: (ctx, color, pal, eye) => {
    stick(ctx, [-3.4, 0.5, -0.4, -0.2], 0.28, pal, eye);
    stick(ctx, [0.3, 0.3, 3.2, 1.1], 0.28, pal, eye);
    parts(ctx, [
      ['card', [3.1, 0.9, 3.1, 0.9, 4.2, 1.1, 4.8, 1.5, 4.8, 1.5, 3.9, 1.5, 3, 1.3, 3, 1.3], [[3.2, 1.1, 4.5, 1.4]]],
      ['', [[-0.4, -0.2, -0.1, -0.5], [-0.4, -0.1, 0.1, -0.1], [0.3, 0.3, 0, 0], [0.3, 0.3, -0.1, 0.4]]],
      ['cloth', [1.4, 0.6, 1.4, 0.6, 2.8, 1, 2.8, 1, 2.6, 2.1, 2.6, 2.1, 1.9, 1.7, 1.1, 2, 1.1, 2]],
    ], color, pal, eye, { size: 3, width: 0.36 });
  },
};

// A crow that waits on the hilt of a sword. It looks around, and caws.
function crow(ctx, x, y, clock, pal, eye) {
  const now = speck(Math.floor(clock * 0.8), 5);
  const pose = now < 0.55 ? 'ahead' : now < 0.8 ? 'back' : 'caws';
  put(ctx, eye, `crow ${pose} ${pal.ink}`, x, y, [-2.4, -3, 2.2, 1], (pen) => {
    stick(pen, [-0.1, -0.4, -0.12, 0.16], 0.16, pal, eye);
    stick(pen, [0.24, -0.4, 0.2, 0.16], 0.16, pal, eye);
    pen.fillStyle = pal.ink;
    pen.fill(path(soft, [-1.95, 0.36, -1.95, 0.36, -1.1, -0.55, -0.4, -1.2, 0.3, -1.6, 0.86, -1.2, 0.7, -0.5, 0.1, -0.14, -0.6, -0.1, -1.6, 0.56, -1.6, 0.56]));
    const [hx, hy] = pose === 'caws' ? [0.76, -1.86] : [0.5, -1.8];
    pen.translate(hx, hy);
    pen.scale(pose === 'back' ? -1 : 1, 1);
    const beaks = pose === 'caws' ? [[0.2, -0.36, 0.2, -0.36, 0.96, -0.5, 0.96, -0.5, 0.3, -0.04], [0.26, 0, 0.8, 0.3, 0.8, 0.3, 0.1, 0.24]] : [[0.24, -0.26, 0.24, -0.26, 0.98, 0.04, 0.98, 0.04, 0.24, 0.22, 0.24, 0.22]];
    for (const line of [[-0.42, 0, -0.3, -0.42, 0.14, -0.46, 0.4, -0.16, 0.36, 0.2, 0, 0.5, -0.36, 0.4], ...beaks]) pen.fill(path(soft, line));
    pen.fillStyle = pal.card;
    pen.fill(path(round(0.14, -0.14, 0.09)));
    pen.scale(pose === 'back' ? -1 : 1, 1);
    pen.translate(-hx, -hy);
    // Light on its feathers.
    fine(pen, eye.see(2, 5, 9), { ink: pal.card }, eye, () => {
      for (const l of [[-1.5, 0.12, -0.7, -0.4, 0.3, -0.62], [-1.2, -0.2, -0.5, -0.64, 0.24, -0.86], [-0.76, -0.62, -0.3, -0.92, 0.2, -1.08], [-1.7, 0.36, -1.1, -0.1, -0.6, -0.24]]) bend(pen, l);
    });
  });
}

// Where they fight around the sign, and where things lie. The first are there in
// every battle, the others in larger ones.
const PAIRS = [[-19, 27], [20.5, 28.5], [-29.5, 12], [30.5, 13.5], [-11.5, 33], [12, 34]];
const LYING = [['shield', -26, 21.5], ['arrows', 26, 20.6], ['sword', -34, 19.5], ['lance', 27, 32], ['helmet', -4.6, 36], ['arrows', -26, 31.5], ['sword', 4.6, 36.4], ['shield', 35.6, 20], ['helmet', 14.6, 23.4], ['arrows', -38, 9]];

// Dust under their feet, which the wind takes along.
const DUST = [-1.5, 0.3, -1.6, -0.5, -0.9, -0.9, -0.5, -0.6, -0.2, -1.3, 0.5, -1.0, 0.7, -0.6, 1.3, -0.7, 1.6, 0.1, 1.2, 0.36, 0, 0.42];
const WISPS = [[-1.5, 0.1, -1.5, -0.5, -0.9, -0.74, -0.6, -0.4, -0.8, -0.2], [-0.36, -0.7, -0.1, -1.1, 0.4, -0.9, 0.46, -0.56], [0.76, -0.4, 1.2, -0.56, 1.4, -0.2, 1.2, 0.04, 1.0, -0.06], [-0.5, 0.3, 0.2, 0.36, 0.8, 0.26]];
function dust(ctx, list, tint, pal, eye) {
  ctx.fillStyle = tint;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  for (const { x, y, r, much } of list) {
    const at = (line) => line.map((v, i) => (i % 2 ? y : x) + v * r);
    ctx.globalAlpha = much;
    ctx.beginPath();
    soft(ctx, at(DUST));
    ctx.fill();
    ctx.beginPath();
    for (const l of WISPS) bend(ctx, at(l));
    ctx.stroke();
  }
}

// The fight itself. The people in it are as large as those in the camps.
function melee(ctx, n, seed, colors, clock, pal, eye, scale) {
  const unit = scale / eye.k;
  const people = sight(scale, scale, clock, eye.one);
  const all = [];
  // Where something is on the field, in the units of its people.
  const show = (x, y, draw) => all.push([y, () => asDrawn(ctx, eye.near, () => draw(x / unit, y / unit), speck(seed, x))]);
  // Every other house fights from the left.
  const house = (side, i) => colors[(2 * i + (side > 0)) % colors.length];
  const tint = between(pal.land, pal.soft, 0.18);
  LYING.forEach(([what, x, y], i) => {
    if (i > 3 + n) return;
    const color = house(x, i);
    const at = x + 3 * (speck(seed, i) - 0.5);
    if (what === 'sword' && speck(seed, i + 40) < 0.7) show(at, y + 0.1, (u, v) => crow(ctx, u - 0.7, v - 4.6, clock + i, pal, people));
    show(at, y, (u, v) => put(ctx, people, `lost ${what} ${color} ${pal.ink}`, u, v, [-5, -5.6, 6, 3], (pen) => LOST[what](pen, color, pal, people)));
  });
  PAIRS.slice(0, Math.max(2, Math.min(6, n))).forEach(([x, y], i) => {
    // Every pair has its own pace.
    const go = clock * (0.42 + 0.03 * i) + speck(seed, i + 20);
    const t = go - Math.floor(go);
    const drift = Math.sin(clock * 0.5 + i * 2) * 0.8;
    show(x, y, (u, v) => {
      for (const side of [-1, 1]) knight(ctx, u + side * 2.7 + drift, v + side * 0.12, side + 1 + ((seed + i) % 2), -side, side < 0 ? t : (t + 0.5) % 1, house(side, i), pal, people);
    });
    for (const front of [false, true]) show(x, y + (front ? 0.5 : -1), (u, v) => dust(ctx, [0, 1, 2].map((j) => {
      const w = clock * 0.23 + speck(i, j + 3 * front) + j / 3;
      const t = w - Math.floor(w);
      const far = front ? 0.62 : 1;
      return { x: u + drift + (j - 1) * 4.4 * far + 5 * t, y: v + (front ? 0.5 : -0.4) - 1.8 * t * far, r: (0.9 + 2.3 * t) * far, much: 0.62 * eye.near * Math.sin(Math.PI * t) };
    }), tint, pal, people));
  });
  if (n > 2) for (const side of [-1, 1]) {
    show(side * 41, 15 + side, (u, v) => captain(ctx, u, v, -side, clock + side * 1.7, house(side, 0), pal, people));
    const go = clock * 0.3 + (side + 1) * 0.28;
    show(side * 37.4, 27 + side * 1.5, (u, v) => archer(ctx, u, v, -side, go - Math.floor(go), house(side, 0), pal, people));
  }
  ctx.save();
  ctx.scale(unit, unit);
  for (const [, draw] of all.sort((a, b) => a[0] - b[0])) draw();
  // Arrows fly over the heads of the others.
  if (n > 2) for (const side of [-1, 1]) {
    const go = clock * 0.3 + (side + 1) * 0.28 - 0.5;
    const t = (go - Math.floor(go)) / 0.55;
    if (t > 1) continue;
    const [a, b, high] = [side * 35.6, side * (-24 - 10 * speck(Math.floor(go), side)), 190];
    const turn = Math.atan2(-high * (1 - 2 * t) + 8, b - a);
    const [x, y] = [mix(a, b, t) / unit, (22 - high * t * (1 - t) + 8 * t) / unit];
    asDrawn(ctx, eye.near, () => dart(ctx, x - 3.7 * Math.cos(turn), y - 3.7 * Math.sin(turn), turn, 1, pal, people));
  }
  ctx.restore();
}

const STEEL = ['#f7ecd2', '#2c1d12', '#d9a441'];

// One of the two swords over the burst, with its point up.
function blade(ctx, near, eye) {
  const [steel, dark, gold] = STEEL;
  ctx.fillStyle = steel;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.9 * eye.pen;
  ctx.beginPath();
  ctx.moveTo(-1.8, 6);
  ctx.lineTo(-1.8, -14);
  ctx.lineTo(0, -18);
  ctx.lineTo(1.8, -14);
  ctx.lineTo(1.8, 6);
  ctx.closePath();
  ctx.fill();
  if (near) {
    // One side of the blade lies in shade.
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.16 * near;
    ctx.fillRect(0, -15.6, 1.8, 21.6);
    ctx.globalAlpha = 1;
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(-5, 6, 10, 2.2);
  ctx.rect(-1.2, 8.2, 2.4, 5.4);
  ctx.fillStyle = gold;
  if (near < 1) {
    ctx.fill();
    ctx.stroke();
  }
  if (!near) return;
  // Knobs on the guard, and one at the end that keeps the balance.
  const pal = { ink: dark };
  for (const [x, y, r] of [[-5.2, 7.1, 1.25], [5.2, 7.1, 1.25], [0, 14.4, 1.75]]) round(x, y, r)(ctx);
  ctx.globalAlpha = near;
  ctx.lineWidth = 1.8 * eye.pen;
  ctx.stroke();
  ctx.fill();
  ctx.globalAlpha = 1;
  fine(ctx, near, pal, eye, () => {
    // The groove, and shade along the edge.
    trace(ctx, [-0.44, 5.8, -0.44, -10.6, 0, -11.6, 0.44, -10.6, 0.44, 5.8]);
    trace(ctx, [0, -11.6, 0, -17.6]);
    for (let i = 0; i < 30; i++) {
      const y = 5.6 - i * 0.66;
      ctx.moveTo(1.72, y);
      ctx.lineTo(1.72 - 0.5 - 0.5 * speck(i, 7), y + 0.3);
    }
    // Lines on the guard, and wire around the grip.
    trace(ctx, [-4.6, 7.6, 4.6, 7.6]);
    for (let i = 0; i < 9; i++) trace(ctx, [-1.2, 9 + i * 0.5, 1.2, 8.7 + i * 0.5]);
    for (const side of [-1, 1]) for (const k of [3.4, 3.9, 4.4]) trace(ctx, [side * k, 6.1, side * k, 8.1]);
  });
  fine(ctx, near, pal, eye, () => {
    for (const x of [-4, 4]) trace(ctx, [x, 6.1, x, 8.1]);
    round(0, 14.4, 0.9)(ctx);
    for (const x of [-5.2, 5.2]) for (const k of [0.3, 0.6, 0.9]) bend(ctx, [x + k, 6.4, x + k + 0.14, 7.1, x + k, 7.8]);
    for (const k of [1.1, 1.36]) bend(ctx, [k - 0.3, 13.2, k + 0.2, 14.4, k - 0.3, 15.6]);
  });
}

// How much larger a battle is drawn the more take part in it. The sign over it and the
// arrows there hardly grow once one sees who fights, or they would hide what it is for.
const fierce = (b) => Math.min(1.6, 0.86 + 0.09 * b.sides.size);
export const signed = (scale) => scale / (1 + 0.3 * Math.max(0, scale - 1.9));
export const starry = (b, scale) => fierce(b) * signed(scale);

// Where the number of those who fight stands, next to the star over them.
export const numbered = (b) => (b.aside ? [31, 5] : [0, 25]);

// Swords over a burst, with fires around it that never go out. Up close one sees
// who fights. They wear the colors of their `houses`, if those are known, and
// when a house fights itself its other side wears plain cloth.
export function fight(ctx, b, pal, scale, clock, houses = []) {
  const n = b.sides.size;
  const [field, sign] = [scale * fierce(b), starry(b, scale)];
  const [wide, eye] = [field, sign].map((s) => sight(s, scale, 0, unit(ctx)));
  const { near } = eye;
  const seed = Math.round(b.mx * 31 + b.my);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(field, field);
  if (near && !inSight(ctx, [-56, -52, 60, 46])) return ctx.restore();
  (near ? shine : light)(ctx, 0, 0, 44, pal, 0.85 + 0.15 * Math.sin(clock * 5 + b.mx), wide);
  fire(ctx, -15, 11, 5, clock + 1.3, pal, wide);
  fire(ctx, 15, 12, 6, clock + 4.1, pal, wide);
  ctx.save();
  ctx.scale(sign / field, sign / field);
  const roll = dice(seed);
  const rays = [];
  for (let i = 0; i < 22; i++) {
    const far = (i % 2 ? 12.5 : 19 + 4 * roll()) * (1 + 0.035 * Math.sin(clock * 6 + i));
    rays.push([Math.cos((i / 22) * TAU) * far, Math.sin((i / 22) * TAU) * far * 0.92]);
  }
  const burst = () => {
    ctx.beginPath();
    for (const [x, y] of rays) ctx.lineTo(x, y);
    ctx.closePath();
  };
  burst();
  ctx.fillStyle = pal.blood;
  ctx.fill();
  if (near) {
    engrave(ctx, rays, near, pal, eye);
    burst();
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.76 + 0.07 * Math.sin(clock * 3.2 + b.mx)));
    blade(ctx, near, eye);
    ctx.restore();
  }
  // Sparks where the blades meet.
  ctx.fillStyle = '#ffe28a';
  for (let i = 0; i < 5; i++) {
    const t = (clock * 1.3 + i * 0.37) % 1;
    const a = i * 2.1 + Math.floor(clock * 1.3 + i * 0.37) * 1.7;
    const [x, y, r] = [Math.cos(a) * 20 * t, Math.sin(a) * 20 * t - 5 + 9 * t * t, 1.3 * (1 - t) + 0.3];
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    if (near < 1) ctx.arc(x, y, r * (1 - near), 0, TAU);
    if (near) for (let j = 0; j < 8; j++) {
      const far = r * near * (j % 2 ? 0.26 : 1.5);
      ctx[j ? 'lineTo' : 'moveTo'](x + Math.cos((j / 8) * TAU) * far, y + Math.sin((j / 8) * TAU) * far);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const colors = houses.length > 1 ? houses : [houses[0] ?? pal.red, pal.soft];
  if (near) melee(ctx, n, seed, colors, clock, pal, wide, scale);
  ctx.scale(sign / field, sign / field);
  ctx.font = '13px Uncial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = mix(3.8, 2.4, near);
  if (near) {
    ctx.globalAlpha = near;
    ctx.lineWidth += 2 * eye.px;
    ctx.strokeStyle = pal.ink;
    ctx.strokeText(n, ...numbered(b));
    ctx.globalAlpha = 1;
    ctx.lineWidth -= 2 * eye.px;
  }
  ctx.strokeStyle = pal.card;
  ctx.strokeText(n, ...numbered(b));
  ctx.fillStyle = pal.blood;
  ctx.fillText(n, ...numbered(b));
  ctx.restore();
}

// Every ray of the burst has a side in the light and a side in shade.
function engrave(ctx, rays, near, pal, eye) {
  const n = rays.length;
  const sides = [];
  for (let i = 0; i < n; i += 2) for (const next of [rays[(i + 1) % n], rays[(i + n - 1) % n]]) {
    // How far this side is turned from the light in the upper left.
    const [dx, dy] = [next[0] - rays[i][0] * 0.6, next[1] - rays[i][1] * 0.6];
    sides.push({ tip: rays[i], low: next, dark: (dx + dy) / Math.hypot(dx, dy) });
  }
  for (const [tint, much, some] of [[pal.ink, 0.24, (d) => d > 0.15], [pal.card, 0.14, (d) => d < -0.5]]) {
    ctx.fillStyle = tint;
    ctx.globalAlpha = much * near;
    ctx.beginPath();
    for (const { tip, low, dark } of sides) if (some(dark)) {
      ctx.moveTo(0, 0);
      ctx.lineTo(...tip);
      ctx.lineTo(...low);
      ctx.closePath();
    }
    ctx.fill();
  }
  fine(ctx, near, pal, eye, () => {
    for (const { tip: [x, y], low: [a, b], dark } of sides) {
      // Hatching from the edge towards the ridge of the ray.
      const many = dark > 0.15 ? 15 : dark > -0.5 ? 7 : 0;
      const long = dark > 0.15 ? 0.82 : 0.36;
      for (let i = 1; i <= many; i++) {
        const t = i / (many + 1);
        const [ex, ey] = [mix(x, a, t), mix(y, b, t)];
        ctx.moveTo(ex, ey);
        ctx.lineTo(mix(ex, x * (1 - 0.6 * t), long), mix(ey, y * (1 - 0.6 * t), long));
      }
    }
    for (const [x, y] of rays) {
      ctx.moveTo(x, y);
      ctx.lineTo(0, 0);
    }
  });
  // A bright line runs around within the edge.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = eye.hair;
  ctx.globalAlpha = 0.9 * near;
  ctx.beginPath();
  rays.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * (i % 2 ? 0.94 : 0.9), y * (i % 2 ? 0.94 : 0.9)));
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The way an army takes to a battle, as old plans show it: an arrow that bends, and
// of which much is left to the imagination if it comes from `far`, which goes from 0
// to 1. Up close it is a ribbon, and the barbs on it move on to the battle.
export function arrow(ctx, { from: [ax, ay], by: [bx, by], to: [cx, cy], far }, color, pal, scale, clock) {
  const eye = sight(scale, scale, 0, unit(ctx));
  const { near } = eye;
  const at = (t) => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * bx + t * t * cx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * by + t * t * cy];
  const turn = Math.atan2(cy - by, cx - bx);
  // Up close it would be a wire across the land, so only its last stretch is left.
  const long = Math.hypot(cx - ax, cy - ay);
  const close = far * near;
  const turns = mix(clamp(0.8 * far + 0.05, 0.05, 0.8), Math.max(0.8, 1 - (330 * scale) / long), close);
  const faint = Math.round(0x12 * (1 - close)).toString(16).padStart(2, '0');
  const fading = (tint, first, next, last = '') => {
    const ink = ctx.createLinearGradient(ax, ay, cx, cy);
    for (const [t, much] of [[0, far > 0.15 ? '00' : first], [turns, far > 0.15 ? faint : next], [1, last]]) ink.addColorStop(t, tint + much);
    return ink;
  };
  const many = near ? 48 : 14;
  ctx.fillStyle = fading(color, 'aa', 'bb');
  ctx.globalAlpha = 0.7;
  stroke(ctx, Array.from({ length: many + 1 }, (_, i) => at(i / many)).flat(), 5 * scale, { taper: 0.85, from: 0 });
  asSign(ctx, near, () => {
    ctx.globalAlpha *= 0.7;
    ctx.beginPath();
    for (const [a, r] of [[0, 7], [-2.2, 9], [2.2, 9]]) ctx.lineTo(cx + Math.cos(turn + a) * r * scale, cy + Math.sin(turn + a) * r * scale);
    ctx.closePath();
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (!near) return;
  // Its edges and the barbs, as far as they are on the page.
  const m = ctx.getTransform();
  const [w, h, room] = [ctx.canvas.width / m.a, ctx.canvas.height / m.d, 12 * scale];
  const shown = ([x, y]) => x > -room && x < w + room && y > -room && y < h + room;
  const seen = Array.from({ length: 65 }, (_, i) => i / 64).filter((t) => shown(at(t)));
  if (!seen.length) return;
  const [first, last] = [Math.max(0.01, seen[0] - 1 / 64), Math.min(1, seen.at(-1) + 1 / 64)];
  // A spot on it, `v` of the way from its middle to its edge.
  const on = (t, v) => {
    const [x, y] = at(t);
    const [dx, dy] = [(1 - t) * (bx - ax) + t * (cx - bx), (1 - t) * (by - ay) + t * (cy - by)];
    const k = (v * 2.5 * scale * (0.15 + 0.85 * Math.sin(Math.PI * t))) / (Math.hypot(dx, dy) || 1);
    return [x - dy * k, y + dx * k];
  };
  ctx.globalAlpha = near;
  ctx.strokeStyle = fading(pal.ink, '44', '77', 'bb');
  ctx.lineWidth = 0.42 * eye.pen * scale;
  ctx.beginPath();
  for (const v of [-1, 1]) for (let i = 0; i <= 40; i++) ctx[i ? 'lineTo' : 'moveTo'](...on(mix(first, last, i / 40), v));
  ctx.stroke();
  const barbs = Math.max(1, Math.round(long / (7 * scale)));
  const back = (2.3 * scale) / long;
  const gone = (clock * 0.5) % 1;
  ctx.strokeStyle = fading(pal.ink, '33', '66', '99');
  ctx.beginPath();
  for (let i = Math.floor(first * barbs); i <= last * barbs; i++) {
    const t = (i + gone) / barbs;
    if (t < 0.05 || t > 0.985) continue;
    ctx.moveTo(...on(t - back, -0.9));
    ctx.quadraticCurveTo(...on(t - 0.2 * back, -0.5), ...on(t, 0));
    ctx.quadraticCurveTo(...on(t - 0.2 * back, 0.5), ...on(t - back, 0.9));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // One half of the head lies in shade.
  if (!shown([cx, cy])) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  ctx.globalAlpha = near;
  const head = path(soft, [8.4, 0, 8.4, 0, 1, 1.9, -6.4, 7.9, -6.4, 7.9, -4, 3, -4, -3, -6.4, -7.9, -6.4, -7.9, 1, -1.9]);
  form(ctx, head, color, pal, eye, 0.6);
  within(ctx, head, () => fine(ctx, near, pal, eye, () => {
    const low = Math.cos(turn) < 0 ? -1 : 1;
    trace(ctx, [7.2, 0, -4, 0]);
    for (let u = 6; u > -4.5; u -= 0.55) trace(ctx, [u, 0.1 * low, u - 1.4, low * (0.1 + 0.46 * (7.6 - u) * (0.74 + 0.24 * speck(u, 9)))]);
  }, 1.4));
  ctx.restore();
}

// Two spears crossed in the ground: two camps are at work on the same thing, and it
// would still fit together.
export function crossed(ctx, x, y, scale, colors, pal, clock) {
  const eye = sight(scale, scale, clock, unit(ctx));
  const { near } = eye;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  asSign(ctx, near, () => {
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const s of [-1, 1]) trace(ctx, [-7 * s, 7, 7 * s, -7, 3.6 * s, -6.4]);
    ctx.stroke();
  });
  asDrawn(ctx, near, () => put(ctx, eye, `crossed ${colors} ${pal.ink}`, 0, 0, [-9.6, -10.6, 11, 9], (pen) => spears(pen, colors, pal, eye)));
  ctx.restore();
}

function spears(ctx, colors, pal, eye) {
  shadow(ctx, -1, 7.2, 8, pal, eye);
  [-1, 1].forEach((side, i) => {
    stick(ctx, [-6.6 * side, 7.2, 6.2 * side, -6.2], 0.5, pal, eye);
    ctx.save();
    ctx.translate(6.2 * side, -6.2);
    ctx.rotate(side * 0.762);
    ctx.scale(1.9, 1.9);
    // Each carries the color of its house below the blade.
    form(ctx, path(soft, [0, 0.4, 0, 0.4, 1.5 * side, 0.7, 2.7 * side, 0.3, 2.7 * side, 0.3, 2.2 * side, 0.95, 2.9 * side, 1.5, 2.9 * side, 1.5, 1.4 * side, 1.7, 0, 1.6, 0, 1.6]), colors[i], pal, eye, 0.4);
    const [line, marks] = BLADES.spear;
    form(ctx, path(soft, line), pal.card, pal, eye, 0.4);
    fine(ctx, eye.see(1.6, 4, 7), pal, eye, () => {
      for (const m of marks) bend(ctx, m);
      for (const v of [0.8, 1.2]) bend(ctx, [0.3 * side, v, 1.3 * side, v + 0.22, 2.2 * side, v - 0.06]);
    });
    ctx.restore();
  });
  // A rope holds them together, and grass has grown around their feet.
  const w = 0.5;
  for (const turn of [0.762, -0.762]) {
    ctx.save();
    ctx.translate(-0.2, 0.5);
    ctx.rotate(turn);
    form(ctx, path((p) => p.rect(-w, -0.62, 2 * w, 1.24)), pal.card, pal, eye, 0.36);
    fine(ctx, eye.see(1, 4, 7), pal, eye, () => {
      for (const v of [-0.3, 0, 0.3]) trace(ctx, [-w, v, w, v]);
    });
    ctx.restore();
  }
  fine(ctx, 1, pal, eye, () => {
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const at = -6.7 * side - 0.9 + i * 0.3;
      trace(ctx, [at, 7.5, at + (i - 3) * 0.16, 7.5 - 0.6 - 0.7 * speck(i, side + 5)]);
    }
  }, 1.3);
}

// A curved shape that gets thinner: a horn, a claw or a bone. It goes around the
// same way as a circle, so that both can be parts of one shape.
function tusk(ctx, [ax, ay], [cx, cy], [bx, by], wide, end = 0) {
  const off = (x, y, w) => {
    const k = w / (Math.sqrt(x * x + y * y) || 1);
    return [-y * k, x * k];
  };
  const [p, q] = off(cx - ax, cy - ay, wide);
  const [u, v] = off(bx - ax, by - ay, mix(wide, end, 0.45));
  const [r, t] = off(bx - cx, by - cy, end);
  ctx.moveTo(ax - p, ay - q);
  ctx.quadraticCurveTo(cx - u, cy - v, bx - r, by - t);
  ctx.lineTo(bx + r, by + t);
  ctx.quadraticCurveTo(cx + u, cy + v, ax + p, ay + q);
  // Its foot is round.
  ctx.quadraticCurveTo(ax - q, ay + p, ax - p, ay - q);
  ctx.closePath();
}

// The outline of a wing. `w` tells how far out something is, as it folds.
function wing(ctx, side, w) {
  ctx.moveTo(8, side * 1.6);
  ctx.quadraticCurveTo(11, w(12), 5, w(19));
  ctx.lineTo(-3, w(31)); // the tip
  ctx.quadraticCurveTo(-4, w(23), -8, w(23.5));
  ctx.quadraticCurveTo(-7, w(16), -11.5, w(15));
  ctx.quadraticCurveTo(-8, w(9), -10, w(6));
  ctx.quadraticCurveTo(-6, w(4), -5, side * 1.5);
  ctx.closePath();
}
const TIPS = [[-3, 31], [-8, 23.5], [-11.5, 15]];

// How far the edge of the skin is drawn in between two tips.
const HOLLOW = [[-4, 23], [-7, 16], [-8, 9]];

// The skin of a wing up close: folds, veins, and the bones that hold it.
function skin(ctx, side, w, beat, dark, near, color, pal, eye) {
  const ends = [...TIPS, [-10, 6]];
  // The bones start at the shoulder. This one ends at [bx, by].
  const bone = (bx, by, t) => {
    const s = 1 - t;
    return [6 * s * s + 12 * t * s + bx * t * t, 2 * s * s + 1.2 * by * t * s + by * t * t];
  };
  // A spot on the skin between two bones: `t` goes out along them, `u` across.
  const at = (i, t, u) => {
    const [[ax, ay], [bx, by], [cx, cy]] = [ends[i], ends[i + 1], HOLLOW[i]];
    const [x, y] = bone(mix(ax, bx, u), mix(ay, by, u), t);
    const pull = u * (1 - u) * t ** 3;
    return [x + (2 * cx - ax - bx) * pull, w(y + (2 * cy - ay - by) * pull)];
  };
  // It is dark behind every bone, and more so when the wing folds.
  const tone = (from, to) => {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j <= 8; j++) ctx[j ? 'lineTo' : 'moveTo'](...at(i, 0.1 + j * 0.112, from));
      for (let j = 8; j >= 0; j--) ctx.lineTo(...at(i, 0.1 + j * 0.112, from + (to - from) * Math.sin(Math.PI * (0.12 + j * 0.1))));
      ctx.closePath();
    }
    ctx.fill();
  };
  const fold = 0.42 - 0.16 * beat;
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = (0.12 + 0.14 * dark) * near;
  tone(0, fold);
  tone(0, fold * 0.5);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = (0.15 - 0.1 * dark) * near;
  tone(1, 0.55);
  // The skin before the arm.
  const edge = (t) => [8 * (1 - t) ** 2 + 22 * t * (1 - t) + 5 * t * t, w(1.6 * (1 - t) ** 2 + 24 * t * (1 - t) + 19 * t * t)];
  fine(ctx, near, pal, eye, () => {
    for (let i = 0; i < 3; i++) {
      // Creases hang between the bones like garlands.
      for (const [t, u] of [[0.5, 0.5], [0.66, 0.62], [0.8, 1], [0.91, 1]]) for (let j = 0; j <= 6; j++) ctx[j ? 'lineTo' : 'moveTo'](...at(i, t, (j / 6) * u));
      // Veins run back from the bone, and part.
      for (let j = 0; j < 8; j++) {
        const t = 0.34 + j * 0.08;
        const reach = Math.min(0.99, t + 0.13 + 0.06 * speck(i, j));
        const u = 0.34 + 0.2 * speck(j, i + 9);
        ctx.moveTo(...at(i, t, 0));
        ctx.quadraticCurveTo(...at(i, t + 0.05, u * 0.7), ...at(i, reach, u));
        ctx.moveTo(...at(i, t + 0.06, u * 0.55));
        ctx.lineTo(...at(i, t + 0.07, u + 0.18));
      }
      // Hatching in the shade behind the bone.
      for (let j = 0; j < 22; j++) {
        const t = 0.3 + j * 0.031;
        ctx.moveTo(...at(i, t, 0));
        ctx.lineTo(...at(i, t + 0.02, fold * (0.3 + 0.3 * speck(j, i))));
      }
    }
    for (let j = 0; j < 20; j++) {
      const t = 0.14 + j * 0.04;
      const [a, b] = bone(...ends[0], t * 0.62);
      ctx.moveTo(...edge(t));
      ctx.lineTo(...blend(edge(t), [a, w(b)], 0.45 + 0.4 * speck(j, 3)));
    }
  });
  // The bones, which all start at the shoulder.
  const go = ([x, y]) => [x, w(y)];
  joined(ctx, path((p) => {
    for (const tip of TIPS) tusk(p, [6, side * 2], [6, w(tip[1] * 0.6)], go(tip), 0.95 * near, 0.2);
    tusk(p, [5.6, w(18.2)], [3.2, w(22.8)], [-3, w(31)], 0.62 * near, 0.16);
    tusk(p, [7.4, side * 1.2], [9.8, w(11.6)], [5, w(19)], 1.3 * near, 0.55);
    round(4.9, w(19), 0.85 * near, 0.95 * near)(p);
  }), color, pal, eye, 0.42);
}

// Claws: two at the bend of the wing and one at every tip.
function claws(ctx, w, near) {
  for (const [a, c, b, wide] of [[[5.1, 18.4], [7.4, 19.4], [8.2, 21.8], 0.5], [[4.4, 19.4], [6, 21.4], [5.8, 23.6], 0.5], ...TIPS.map(([x, y]) => [[x + 0.1, y - 0.2], [x - 0.6, y + 0.5], [x - 1.6, y + 0.9], 0.36])]) {
    const [p, q, r] = [a, blend(a, c, near), blend(a, b, near)].map(([x, y]) => [x, w(y)]);
    tusk(ctx, p, q, r, wide * near);
  }
}

// Seen from above, with its head to the right before it is turned.
export function wyrm(ctx, x, y, turn, s, beat, clock, color, pal) {
  const eye = sight(s, s / 1.26, 0, unit(ctx));
  const { near } = eye;
  if (near && !inSight(ctx, [x - 48 * s, y - 48 * s, x + 48 * s, y + 48 * s])) return;
  const open = 0.74 + 0.26 * beat;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.strokeStyle = pal?.ink ?? color;
  ctx.lineWidth = 0.7 * eye.pen;
  // The body, from the snout to the tip of the tail, which trails behind.
  const spine = (t) => [21 - 58 * t, Math.sin(clock * 2.6 - t * 5.5) * 5.5 * t * t + Math.sin(clock * 1.3) * 1.2 * (1 - t) ** 2];
  const fat = (t) => {
    const w = 0.5 + 4.1 * Math.exp(-(((t - 0.36) / 0.2) ** 2)) + 1.5 * Math.exp(-(((t - 0.06) / 0.06) ** 2)) + 1.1 * (1 - t);
    return near && t < 0.3 ? mix(w, head(t), near) : w;
  };
  const steps = near ? BODY : Array.from({ length: 19 }, (_, i) => i / 18);
  const body = (p) => {
    for (const side of [-1, 1]) for (const t of side < 0 ? steps : steps.toReversed()) {
      const [a, b] = spine(t);
      p[side < 0 && !t ? 'moveTo' : 'lineTo'](a, b + side * fat(t));
    }
    p.closePath();
  };
  const [tx, ty] = spine(1);
  const spade = (p) => {
    p.moveTo(tx + 2, ty);
    p.lineTo(tx - 2, ty - 3);
    p.lineTo(tx - 7, ty);
    p.lineTo(tx - 2, ty + 3);
    p.closePath();
  };
  const wings = [-1, 1].map((side) => [side, (v) => side * v * open]);
  if (!pal) {
    // Only its shadow, which up close is one shape.
    const much = ctx.globalAlpha;
    const each = [...wings.map(([side, w]) => (p) => wing(p, side, w)), body, spade];
    if (near < 1) for (const draw of each) {
      ctx.globalAlpha = much * (1 - near);
      ctx.fill(path(draw));
    }
    ctx.globalAlpha = much * near;
    if (near) ctx.fill(path((p) => each.forEach((draw) => draw(p))), 'nonzero');
    ctx.restore();
    return;
  }
  // How much either side is turned from the light in the upper left.
  const dusk = Math.cos(turn) - Math.sin(turn);
  const dark = (side) => clamp(0.35 + 0.65 * side * dusk);
  if (near) legs(ctx, spine, clock, near, color, pal, eye);
  for (const [side, w] of wings) {
    const p = path(wing, side, w);
    ctx.fillStyle = color;
    ctx.fill(p);
    if (near) skin(ctx, side, w, beat, dark(side), near, color, pal, eye);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.7 * eye.pen;
    ctx.stroke(p);
    if (near === 1) continue;
    // The bones of the wing.
    ctx.beginPath();
    for (const [bx, by] of TIPS) {
      ctx.moveTo(6, side * 2);
      ctx.quadraticCurveTo(6, w(by * 0.6), bx, w(by));
    }
    ctx.globalAlpha = 0.6 * (1 - near);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const trunk = path(body);
  ctx.fillStyle = color;
  ctx.fill(trunk);
  if (near) scales(ctx, spine, fat, dark, near, pal, eye);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.7 * eye.pen;
  ctx.stroke(trunk);
  if (near < 1) {
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    for (let i = 3; i < 17; i++) {
      const [a, b] = spine(i / 18);
      ctx.moveTo(a + 1.2, b);
      ctx.lineTo(a - 1.4, b);
    }
    // Horns.
    const [hx, hy] = spine(1 / 18);
    for (const side of [-1, 1]) {
      ctx.moveTo(hx - 1, hy + side * 2);
      ctx.lineTo(hx - 6, hy + side * 4.6);
    }
    ctx.lineWidth = eye.pen;
    ctx.stroke();
    ctx.fillStyle = HOT[2];
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + 0.4, hy + side * 1.4, 0.65, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // The spade at the end of the tail.
  const tail = path(spade);
  ctx.fillStyle = color;
  ctx.fill(tail);
  ctx.lineWidth = mix(1, 0.7, near) * eye.pen;
  ctx.stroke(tail);
  if (near) {
    fine(ctx, near, pal, eye, () => {
      trace(ctx, [tx + 2, ty, tx - 6.4, ty]);
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) trace(ctx, [tx + 0.8 - i * 1.1, ty, tx - 1 - i * 1.05, ty + side * (1.9 - Math.max(0, i - 1) * 0.42)]);
    });
    spikes(ctx, spine, near, color, pal, eye);
    // Everything of horn is drawn at once.
    const [hx, hy] = spine(1 / 18);
    ctx.globalAlpha = near;
    joined(ctx, path((p) => {
      for (const [, w] of wings) claws(p, w, near);
      toes(p, spine, clock, near);
      horns(p, hx, hy);
    }), pal.card, pal, eye, 0.36);
    skull(ctx, hx, hy, clock, near, color, pal, eye);
  }
  ctx.restore();
}

// Where the body is measured up close, more often at the head.
const BODY = [0, 0.004, 0.012, 0.024, 0.04, 0.054, 0.066, 0.08, 0.096, 0.112, ...Array.from({ length: 34 }, (_, i) => 0.13 + (i * 0.87) / 33)];

// How wide it is there: a snout, a brow and a neck.
const HEAD_WIDE = [[0, 0.5], [0.004, 1.1], [0.012, 1.5], [0.024, 1.7], [0.04, 1.55], [0.054, 1.75], [0.066, 2.4], [0.08, 2.95], [0.096, 3.1], [0.112, 2.75], [0.13, 2.45], [0.17, 2.4], [0.24, 3.7], [0.3, 4.93]];
function head(t) {
  const i = HEAD_WIDE.findIndex(([at]) => at > t);
  const [[a, v], [b, w]] = [HEAD_WIDE[i - 1], HEAD_WIDE[i]];
  return mix(v, w, (t - a) / (b - a));
}

// Its hind legs trail behind the wings as it flies.
function hind(spine, clock, near, side) {
  const [x, y] = spine(0.46);
  const kick = Math.sin(clock * 2 + side) * 0.3;
  return (a, b) => [mix(x, a, near), y + side * (b * near + kick)];
}
function legs(ctx, spine, clock, near, color, pal, eye) {
  const [x, y] = spine(0.46);
  const both = [-1, 1].map((side) => [side, hind(spine, clock, near, side)]);
  joined(ctx, path((p) => {
    for (const [side, go] of both) {
      const [fx, fy] = go(-14.4, 5);
      tusk(p, [x, y + side], go(-10.2, 5.4), [fx - 0.4, fy], 1.7, 0.8);
      round(fx, fy, 0.95 * near, 1.05 * near)(p);
    }
  }), color, pal, eye, 0.42);
  fine(ctx, near, pal, eye, () => {
    for (const [, go] of both) {
      const [fx, fy] = go(-14.4, 5);
      for (let i = 1; i < 6; i++) trace(ctx, [fx + i * 0.7 + 0.2, fy - 0.6, fx + i * 0.7 - 0.2, fy, fx + i * 0.7 + 0.2, fy + 0.6]);
    }
  });
}
function toes(ctx, spine, clock, near) {
  for (const side of [-1, 1]) {
    const [fx, fy] = hind(spine, clock, near, side)(-15.1, 5);
    for (const k of [-0.78, 0, 0.78]) tusk(ctx, [fx + 0.3 * Math.abs(k), fy + k], [fx - 1, fy + k * 1.6], [fx - 2, fy + k * 1.9], 0.3 * near);
  }
}

// Scales lie over each other like tiles, and are only drawn where it is dark.
function scales(ctx, spine, fat, dark, near, pal, eye) {
  for (const side of [-1, 1]) {
    // One flank lies in shade, and light falls on the other.
    const much = dark(side) - 0.4;
    ctx.fillStyle = much > 0 ? pal.ink : pal.card;
    ctx.globalAlpha = Math.abs(much) * 0.4 * near;
    ctx.beginPath();
    for (const k of [0.5, 1]) for (let i = 0; i <= 24; i++) {
      const t = k < 1 ? i / 24 : 1 - i / 24;
      const [x, y] = spine(t);
      ctx.lineTo(x, y + side * fat(t) * k);
    }
    ctx.fill();
  }
  fine(ctx, near, pal, eye, () => {
    for (let i = 0; i < 50; i++) {
      const t = 0.115 + i * 0.0168;
      const [x, y] = spine(t);
      const wide = Math.min(fat(t), fat(t + 0.02));
      const many = Math.max(1, Math.round(wide / 1.05));
      const w = wide / many;
      for (const side of [-1, 1]) for (let j = 0; j < many; j++) {
        const v = (j + (i % 2) / 2) * w;
        if (v + w > wide || (v / wide < 0.9 - 0.95 * dark(side) && speck(i, j * side) > 0.16)) continue;
        ctx.moveTo(x + 0.3, y + side * v);
        ctx.quadraticCurveTo(x - 1.1, y + side * (v + w * 0.5), x + 0.3, y + side * (v + w));
      }
    }
  });
}

// Plates along the back, larger over the shoulders.
function spikes(ctx, spine, near, color, pal, eye) {
  const all = Array.from({ length: 25 }, (_, i) => {
    const t = 0.15 + i * 0.032;
    const [x, y] = spine(t);
    return [x, y, mix(y, spine(t + 0.03)[1], 0.9), (0.55 + 0.75 * Math.exp(-(((t - 0.32) / 0.2) ** 2))) * mix(0.4, 1, near)];
  });
  ctx.globalAlpha = near;
  joined(ctx, path((p) => {
    for (const [x, y, b, k] of all) {
      p.moveTo(x + 0.7 * k, y);
      p.quadraticCurveTo(x - 0.2 * k, y - 0.95 * k, x - 1.9 * k, b);
      p.quadraticCurveTo(x - 0.2 * k, y + 0.95 * k, x + 0.7 * k, y);
    }
  }), between(color, pal.card, 0.45), pal, eye, 0.36);
  ctx.globalAlpha = 1;
  // Each lies over the next.
  fine(ctx, near, pal, eye, () => {
    for (const [x, y, b, k] of all) {
      ctx.moveTo(x + 0.4, y);
      ctx.lineTo(x - 1.9 * k, b);
      ctx.moveTo(x - 0.5 * k, y - 0.6 * k);
      ctx.quadraticCurveTo(x - 1.1 * k, y - 0.4 * k, x - 1.9 * k, b);
      ctx.quadraticCurveTo(x - 1.1 * k, y + 0.4 * k, x - 0.5 * k, y + 0.6 * k);
    }
  });
}

// Spikes behind the jaw, and the great horns.
const HORNS = [[[-2.3, 3], [-3.2, 4.6], [-4.7, 5.7], 0.5], [[-3.6, 2.9], [-4.9, 3.9], [-6.6, 4.4], 0.42], [[-1.2, 1.7], [-4.6, 1.5], [-8.2, 3.5], 0.9]];
function horns(ctx, x, y) {
  for (const side of [-1, 1]) for (const [a, c, b, w] of HORNS) tusk(ctx, ...[a, c, b].map(([u, v]) => [x + u, y + side * v]), w);
}

// The head up close: brows, nostrils, and eyes that blink now and then.
function skull(ctx, x, y, clock, near, color, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = near;
  const sides = (draw) => path((p) => {
    for (const side of [-1, 1]) draw(p, side);
  });
  const shut = (clock * 0.23) % 1 > 0.97;
  joined(ctx, sides((p, side) => soft(p, [-1.8, side * 1.2, -0.6, side * 2.5, 1.2, side * 2.3, 2.1, side * 1.1, 0.8, side * 0.7])), color, pal, eye, 0.4);
  if (!shut) {
    joined(ctx, sides((p, side) => soft(p, [-0.3, side * 1.7, -0.3, side * 1.7, 0.5, side * 1.08, 1.4, side * 1.36, 1.4, side * 1.36, 0.6, side * 1.95])), HOT[2], pal, eye, 0.3);
    ctx.fillStyle = pal.ink;
    ctx.fill(sides((p, side) => round(0.56, side * 1.5, 0.16, 0.36)(p)));
  }
  ctx.fillStyle = pal.ink;
  ctx.fill(sides((p, side) => round(2.82, side * 0.92, 0.26, 0.17)(p)));
  fine(ctx, near, pal, eye, () => {
    for (const side of [-1, 1]) {
      // Rings on the horns, the brow, and the lines of the snout.
      for (let i = 0; i < 7; i++) {
        const t = 0.1 + i * 0.1;
        const [a, b] = [-1.2 * (1 - t) ** 2 - 9.2 * t * (1 - t) - 8.2 * t * t, 1.7 * (1 - t) ** 2 + 3 * t * (1 - t) + 3.5 * t * t];
        const w = 0.9 * (1 - t);
        bend(ctx, [a + 0.3, side * (b - w), a - 0.24, side * b, a - 0.1, side * (b + w)]);
      }
      bend(ctx, [-0.8, side * 2.2, 0.6, side * 2.14, 1.8, side * 1.3]);
      if (shut) bend(ctx, [-0.3, side * 1.6, 0.5, side * 1.9, 1.4, side * 1.36]);
      bend(ctx, [1.9, side * 0.8, 2.6, side * 0.5, 3.0, side * 0.7]);
      bend(ctx, [2.6, side * 1.42, 2.95, side * 1.1, 2.75, side * 0.8]);
      for (let i = 0; i < 4; i++) bend(ctx, [1.6 + i * 0.32, side * (1.56 - i * 0.14), 1.85 + i * 0.3, side * (1.4 - i * 0.1), 1.7 + i * 0.32, side * (1.2 - i * 0.06)]);
    }
  });
  ctx.restore();
}

// What the dragon breathes, from its mouth to where it looks: `s` is its size, and
// `t` goes from 0 to 1 while it lasts.
export function breathe(ctx, [x, y], [tx, ty], s, t, clock, pal) {
  const eye = sight(s, s / 1.26, 0, unit(ctx));
  const { near } = eye;
  const [dx, dy] = [tx - x, ty - y];
  const [reach, strong] = [Math.min(1, t * 3), Math.sin(Math.PI * t)];
  if (near < 1) for (let i = 0; i < 22; i++) {
    const u = ((i / 22 + t * 2.2) % 1) * reach;
    const wide = 15 * s * u;
    ctx.globalAlpha = (1 - u) * 0.75 * strong * clamp(2 - 2 * near);
    ctx.fillStyle = HOT[2 - (i % 3)];
    ctx.beginPath();
    ctx.arc(x + dx * u + Math.sin(i * 7.7) * wide * 0.6, y + dy * u + Math.cos(i * 5.1) * wide * 0.6, 1.5 * s + wide * 0.4, 0, TAU);
    ctx.fill();
  }
  const much = clamp(2 * near) * Math.min(1, 2.2 * strong);
  if (much) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(s, s);
    const long = (Math.hypot(dx, dy) / s) * reach;
    for (const [i, k] of [1, 0.7, 0.42].entries()) {
      ctx.globalAlpha = much * [0.72, 0.85, 1][i];
      blast(ctx, long * (0.62 + 0.38 * k), 2 + 0.24 * long, k, clock);
      ctx.fillStyle = HOT[i];
      ctx.fill();
      if (i < 2) {
        ctx.strokeStyle = i ? HOT[0] : pal.ink;
        ctx.lineWidth = i ? eye.hair * 2 : 0.5 * eye.pen;
        ctx.stroke();
      }
    }
    // Lines in it, as it rushes on, and sparks ahead of it.
    fine(ctx, much * 0.6, { ink: HOT[0] }, eye, () => {
      for (let i = 0; i < 16; i++) {
        const go = (clock * 1.7 + speck(i, 3)) % 1;
        const v = (speck(i, 7) - 0.5) * 1.3;
        const on = (u) => [u * long, v * (2 + 0.24 * long) * u ** 1.25 + Math.sin(u * 9 - clock * 12 + i) * 0.3];
        bend(ctx, [0, 0.08, 0.16].flatMap((d) => on(0.12 + 0.62 * go + d)));
      }
    }, 2);
    ctx.globalAlpha = much;
    ctx.fillStyle = HOT[1];
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const go = (clock * 1.1 + i * 0.37) % 1;
      const luck = speck(Math.floor(clock * 1.1 + i * 0.37), i);
      const [a, b] = [long * (0.8 + 0.5 * go), (luck - 0.5) * (4 + 0.5 * long) * (0.7 + 0.6 * go)];
      round(a, b, 0.5 * (1 - go))(ctx);
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Fire out of a narrow mouth, along both sides and around the tongues in front.
function blast(ctx, long, wide, k, clock) {
  const edge = (u, side) => [u * long, side * wide * k * (0.05 + 0.95 * u ** 1.25) * (1 + 0.14 * Math.sin(u * 12 - clock * 15 + side * 1.7 + k * 4))];
  const sides = (side) => [0, 0.16, 0.32, 0.48, 0.64, 0.78].map((u) => edge(u, side));
  const back = sides(1).reverse();
  ctx.beginPath();
  bend(ctx, sides(-1).flat());
  let from = edge(0.78, -1);
  TONGUES.forEach(([v, high], i) => {
    const lick = 0.1 + 0.3 * high * (1 + 0.3 * Math.sin(clock * (7 + i * 1.3) + i * 2.4 + k * 6));
    const tip = [long * (0.78 + lick), v * 1.35 * wide * k + Math.sin(clock * 5 + i * 1.9) * wide * 0.06];
    const to = i < TONGUES.length - 1 ? [long * (0.79 + 0.03 * Math.sin(clock * 6 + i * 3 + k)), ((v + TONGUES[i + 1][0]) / 2) * 1.25 * wide * k] : back[0];
    ctx.bezierCurveTo(mix(from[0], tip[0], 0.42), from[1] - wide * k * 0.13, mix(from[0], tip[0], 0.66), tip[1] - wide * k * 0.08, ...tip);
    ctx.bezierCurveTo(mix(to[0], tip[0], 0.5), tip[1] + wide * k * 0.02, mix(to[0], tip[0], 0.3), to[1] + wide * k * 0.13, ...to);
    from = to;
  });
  bend(ctx, back.flat(), true);
  ctx.closePath();
}

// A wheel whose spokes turn.
function wheel(ctx, x, y, r, turn, near, pal, eye) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.42;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = Math.max(0.05, 0.42 - 1.5 * eye.px);
  ctx.stroke();
  fine(ctx, near, pal, eye, () => {
    for (let i = 0; i < 8; i++) {
      const a = turn + (i / 8) * TAU;
      ctx.moveTo(x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2);
      ctx.lineTo(x + Math.cos(a) * (r - 0.2), y + Math.sin(a) * (r - 0.2));
    }
  }, 2);
  form(ctx, path(round(x, y, 0.34)), pal.card, pal, eye, 0.4);
}

// A covered wagon with its load, a driver and a horse.
function wagon(ctx, t, pal, eye) {
  const near = eye.see(7, 14, 22);
  shadow(ctx, -4, 1.2, 9, pal, eye);
  shadow(ctx, 6.6, 1.3, 5, pal, eye);
  for (const x of [-4, 0.7]) wheel(ctx, x, -0.2, 1.4, t * TAU * 0.375 + x, near, pal, eye);
  parts(ctx, [
    // A pole runs from the wagon to the horse.
    ['', [[1.6, -1.2, 4, -1.5, 8, -1.7]]],
    // The bed, with a bucket under it and a barrel at the back.
    ['pale', [-7.6, -2.6, -7.6, -2.6, -6.4, -2.6, -6.4, -2.6, -6.4, -0.9, -6.4, -0.9, -7.5, -1.0, -7.5, -1.0], [[-7.4, -2.2, -6.4, -2.14], [-7.4, -1.4, -6.4, -1.36], [-7.0, -2.6, -7.0, -1.0]]],
    ['soft', [-2.4, 0.2, -2.4, 0.2, -1.4, 0.2, -1.4, 0.2, -1.5, 1, -1.5, 1, -2.3, 1, -2.3, 1]],
    ['pale', [-6.4, -1.9, -6.4, -1.9, 2.2, -1.9, 2.2, -1.9, 2.6, -0.6, 2.6, -0.6, -6.1, -0.6, -6.1, -0.6], [[-6.2, -1.3, 2.4, -1.3], [-4.6, -1.9, -4.5, -0.6], [-2.6, -1.9, -2.5, -0.6], [-0.6, -1.9, -0.5, -0.6], [1.2, -1.9, 1.4, -0.6], [-3.6, -1.6, -3.2, -1.6], [0.2, -1, 0.5, -1]]],
    // Whoever drives sits on the board in front.
    ['pale', [1.6, -2.4, 1.6, -2.4, 3.2, -2.5, 3.2, -2.5, 3.3, -2.1, 3.3, -2.1, 1.7, -2, 1.7, -2]],
  ], '', pal, eye, { size: 7, width: 0.5 });
  const cloth = path((p) => {
    p.moveTo(-6.2, -1.9);
    p.quadraticCurveTo(-6.6, -6.7, -5.6, -6.8);
    p.quadraticCurveTo(-4.8, -7.3, -4.2, -6.9);
    p.quadraticCurveTo(-3, -7.5, -2, -7);
    p.quadraticCurveTo(-0.8, -7.4, 0.2, -6.8);
    p.quadraticCurveTo(1.5, -6.9, 1.7, -5.8);
    p.quadraticCurveTo(1.9, -4, 1.6, -1.9);
    p.closePath();
  });
  form(ctx, cloth, pal.card, pal, eye, 0.6);
  within(ctx, cloth, () => {
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, [-6.4, -3.4, -2, -3, 1.4, -3.8, 2, -7, 2.4, -1.6, -6.6, -1.6]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const x of [-4.2, -2, 0.2]) bend(ctx, [x, -6.9, x - 0.5, -4.6, x - 0.1, -1.9]);
    }, 1.5);
    fine(ctx, near, pal, eye, () => {
      for (let i = 0; i < 26; i++) {
        const x = -6 + i * 0.3;
        ctx.moveTo(x, -1.9);
        ctx.lineTo(x - 0.16, -2.6 - 1.5 * speck(i, 4));
      }
      for (const x of [-4.2, -2, 0.2, 1.6]) for (let i = 0; i < 9; i++) {
        ctx.moveTo(x - 0.1 - i * 0.02, -6.5 + i * 0.36);
        ctx.lineTo(x - 0.6 - 0.4 * speck(i, x), -6.2 + i * 0.36);
      }
    });
  });
  // It is open in front, and drawn together with a cord.
  form(ctx, path(soft, [1.7, -6, 1.1, -5.2, 0.9, -3.8, 1.2, -2.2, 1.7, -2, 2, -3.8]), pal.ink, pal, eye, 0.45);
  ctx.save();
  ctx.translate(2.2, 1.1);
  ctx.scale(0.66, 0.66);
  const small = sight(eye.k * 0.66, (eye.k * 0.66) / eye.dim, 0, eye.one);
  man(ctx, { hat: 'cap', beard: 'soft', coat: 'red', cloth: pal.soft, sleeves: 'card', elbow: [-1, -1] }, { hip: [0.2, -5.6 + 0.08 * Math.sin(t * TAU * 2)], tilt: 0.1, nod: 0.04, feet: [[2.1, -3], [2.5, -3.2]], hands: [[1.9, -6.7], [2.2, -6.9]] }, pal.red, pal, small);
  ctx.restore();
  ctx.save();
  ctx.translate(8.1, 1.3);
  ctx.scale(0.62, 0.62);
  const { mouth } = horse(ctx, { coat: 'pale', bow: 0.12 + 0.04 * Math.sin(t * TAU * 2), gait: t }, pal.red, pal, small);
  fine(ctx, near, pal, small, () => {
    // Harness.
    bend(ctx, [1.6, -5.8, 2.6, -4.6, 2.5, -3.5]);
    bend(ctx, [1.9, -5.7, 2.9, -4.7, 2.8, -3.6]);
    bend(ctx, [2.6, -4, 0, -4.2, -3.6, -4.3]);
    bend(ctx, [-1, -5.5, -1.2, -4, -1, -3.2]);
  }, 2.6);
  ctx.restore();
  // The reins.
  fine(ctx, near, pal, eye, () => bend(ctx, [3.6, -3.4, 6, -3.2, 8.1 + mouth[0] * 0.62, 1.3 + mouth[1] * 0.62]), 1.4);
}

export function cart(ctx, x, y, scale, way, clock, pal) {
  const s = scale * 0.95;
  const eye = sight(s, scale, clock, unit(ctx));
  ctx.save();
  ctx.translate(x, y);
  asSign(ctx, eye.near, () => {
    ctx.save();
    ctx.translate(0, -Math.abs(Math.sin(clock * 5)) * 0.5 * scale);
    ctx.scale(way * s, s);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.8 * eye.pen;
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.moveTo(-6, -1.4);
    ctx.quadraticCurveTo(-5.8, -7, -2, -7);
    ctx.quadraticCurveTo(1.8, -7, 1.8, -1.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.soft;
    ctx.beginPath(); // the horse
    ctx.ellipse(6, -2.4, 2.5, 1.3, 0, 0, TAU);
    ctx.moveTo(8, -3);
    ctx.lineTo(9.8, -5.4);
    ctx.lineTo(10.6, -4.4);
    ctx.lineTo(8.6, -2);
    ctx.fill();
    ctx.beginPath();
    const gait = Math.sin(clock * 9);
    for (const [a, k] of [[4.4, 1], [7.6, -1]]) {
      ctx.moveTo(a, -1.6);
      ctx.lineTo(a + gait * k, 1.2);
    }
    ctx.moveTo(1.8, -2);
    ctx.lineTo(4, -2.6);
    for (const a of [-4.4, 0.2]) {
      ctx.moveTo(a + 1.6, 0);
      ctx.arc(a, 0, 1.6, 0, TAU);
    }
    ctx.stroke();
    ctx.restore();
  });
  ctx.scale(s, s);
  asDrawn(ctx, eye.near, () => {
    const t = Math.floor((clock - Math.floor(clock)) * 16) / 16;
    put(ctx, eye, `cart ${t} ${pal.ink}`, 0, 0, [-9, -9, 14, 3], (pen) => wagon(pen, t, pal, eye), way);
  });
  ctx.restore();
}

// A small ship under sail.
function ship(ctx, pal, eye) {
  const near = eye.see(12, 20, 32);
  const line = (...l) => l;
  // The mast, the ropes, and a pennon at the top.
  stick(ctx, [0, -2, 0.1, -13.4], 0.42, pal, eye);
  fine(ctx, near, pal, eye, () => {
    for (const x of [-6.6, -5.2, 7.1]) trace(ctx, [0, -12.6, x, -2.2]);
    // Steps between two of the ropes, to climb up.
    for (let i = 1; i < 9; i++) trace(ctx, [-6.6 * (1 - i * 0.1), -2.2 - 1.04 * i, -5.2 * (1 - i * 0.1), -2.2 - 1.04 * i]);
  }, 1.4);
  const main = path((p) => {
    p.moveTo(0.4, -2.2);
    p.lineTo(0.4, -12);
    p.quadraticCurveTo(7, -8, 6, -3);
    p.quadraticCurveTo(3.4, -2.2, 0.4, -2.2);
    p.closePath();
  });
  const jib = path((p) => {
    p.moveTo(-0.6, -10.5);
    p.quadraticCurveTo(-3.6, -6, -4.8, -3);
    p.quadraticCurveTo(-2.4, -2.3, -0.6, -3);
    p.closePath();
  });
  form(ctx, jib, pal.card, pal, eye, 0.6);
  form(ctx, main, pal.card, pal, eye, 0.7);
  for (const [sail, seams, dark] of [[main, [line(2, -11, 2.7, -7, 2.3, -2.4), line(3.6, -9.6, 4.5, -6, 4.1, -2.6)], 1], [jib, [line(-1.8, -8.6, -1.9, -5, -1.6, -2.6), line(-3, -6.4, -3.3, -4, -3.1, -2.6)], 0]]) within(ctx, sail, () => {
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, dark ? [6.6, -9, 4.9, -7, 4.6, -3, 2, -2.6, 7, -1.6] : [-0.4, -10, -1.5, -6, -1.6, -2, 0.4, -2]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const l of seams) bend(ctx, l);
      if (!dark) return;
      // Reef points, and hatching where the sail turns from the light.
      for (const y of [-6, -4.4]) for (let i = 0; i < 8; i++) {
        ctx.moveTo(1 + i * 0.68, y - 0.06 * i);
        ctx.lineTo(0.94 + i * 0.68, y + 0.6 - 0.06 * i);
      }
      for (let i = 0; i < 17; i++) {
        const y = -9.4 + i * 0.4;
        ctx.moveTo(6.6, y);
        ctx.lineTo(5.1 - 0.7 * speck(i, 2) - Math.abs(i - 10) * 0.04, y + 0.3);
      }
    });
  });
  // The hull: planks, nails, a rail and a stripe.
  const hull = path((p) => {
    p.moveTo(-7.2, -2.7);
    p.quadraticCurveTo(-6.6, -1.7, -5, -1.7);
    p.lineTo(5.4, -1.7);
    p.quadraticCurveTo(7, -1.9, 8.2, -3.1);
    p.quadraticCurveTo(7.4, 1.8, 2.6, 1.8);
    p.lineTo(-2.6, 1.8);
    p.quadraticCurveTo(-6, 1.7, -7.2, -2.7);
    p.closePath();
  });
  // Somebody at the tiller, and barrels amidships.
  ctx.save();
  ctx.translate(-4.4, 0.6);
  ctx.scale(0.6, 0.6);
  const small = sight(eye.k * 0.6, (eye.k * 0.6) / eye.dim, 0, eye.one);
  man(ctx, { hat: 'cap', beard: 'grey', coat: 'red', cloth: pal.soft, sleeves: 'card' }, { tilt: 0.06, hands: [[-1.6, -3.4], [1.5, -3.6]] }, pal.red, pal, small);
  ctx.restore();
  parts(ctx, [
    ['pale', [1.6, -1.4, 1.6, -1.4, 1.5, -2.6, 1.7, -3, 2.7, -3, 2.9, -2.6, 2.8, -1.4, 2.8, -1.4], [[1.5, -2.6, 2.9, -2.6], [2.2, -3, 2.2, -1.6]]],
    ['card', [3.1, -1.4, 3, -2.2, 3.5, -2.6, 4.2, -2.4, 4.4, -1.4], [[3.4, -2.4, 3.9, -2.3]]],
  ], '', pal, eye, { size: 5, width: 0.4 });
  form(ctx, hull, pal.soft, pal, eye, 0.8);
  within(ctx, hull, () => {
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = 0.75 * near;
    ctx.beginPath();
    trace(ctx, [-7.4, -2, -5, -0.94, 5.6, -0.94, 8.4, -2.4, 8.2, -1.7, 5.6, -0.4, -5, -0.4, -7.2, -1.3]);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.card;
    fine(ctx, near, pal, eye, () => {
      for (const l of [[-7, -1.9, -5, -0.94, 0, -0.94, 5.6, -0.94, 8.2, -2.3], [-7, -1.2, -5, -0.4, 0, -0.4, 5.6, -0.4, 8.2, -1.6], [-6, 0.1, -4, 0.3, 0, 0.3, 5, 0.3, 7, -0.5], [-5, 0.9, 0, 1.0, 5, 0.9]]) bend(ctx, l);
      for (let i = 0; i < 20; i++) {
        const x = -5.4 + i * 0.6;
        ctx.moveTo(x, 1.8);
        ctx.lineTo(x + 0.3, 1.1 - 0.5 * speck(i, 8));
      }
    });
  });
  // The tiller goes down into the water, and an anchor hangs at the bow.
  parts(ctx, [
    ['pale', [-7.4, -2.4, -7.4, -2.4, -6.9, -2.4, -6.9, -2.4, -7, 1.6, -7, 1.6, -7.9, 1.6, -7.9, 1.6], []],
    ['', [[-7.2, -2.3, -5.6, -2.7]]],
    ['', [[6.7, -1.9, 6.7, 0], [6.1, -0.6, 6.3, 0.1, 6.7, 0.1, 7.1, 0.1, 7.3, -0.6], [6.3, -1.5, 7.1, -1.5]]],
  ], '', pal, eye, { size: 5, width: 0.4 });
}

export function boat(ctx, x, y, scale, way, clock, pal) {
  const s = scale * 0.95;
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const rise = Math.sin(clock * 1.6) * 0.7;
  const roll = Math.sin(clock * 1.2);
  ctx.save();
  ctx.translate(x, y + rise * scale);
  asSign(ctx, near, () => {
    ctx.save();
    ctx.rotate(roll * 0.05);
    ctx.scale(way * s, s);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.8 * eye.pen;
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.moveTo(0.4, -2);
    ctx.lineTo(0.4, -12);
    ctx.quadraticCurveTo(7, -8, 6, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.6, -10.5);
    ctx.quadraticCurveTo(-3.6, -6, -4.8, -3);
    ctx.lineTo(-0.6, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.soft;
    ctx.beginPath();
    ctx.moveTo(-6.4, -1.8);
    ctx.lineTo(7.4, -1.8);
    ctx.quadraticCurveTo(5.4, 1.8, 0, 1.8);
    ctx.quadraticCurveTo(-5, 1.8, -6.4, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  ctx.scale(s, s);
  asDrawn(ctx, near, () => {
    const lean = Math.round(roll * 6) / 6;
    put(ctx, eye, `boat ${lean} ${pal.ink}`, 0, 0, [-10, -16, 11, 4], (pen) => {
      pen.rotate(lean * 0.05 * way);
      ship(pen, pal, eye);
    }, way);
  });
  if (near) {
    // A pennon at the top of the mast, and the water at the bow and behind.
    ctx.globalAlpha = near;
    const top = [Math.sin(roll * 0.05) * 13.4, -13.4];
    ctx.fillStyle = pal.red;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.4 * eye.pen;
    ctx.beginPath();
    for (const [side, from, to] of [[-0.8, 0, 6], [0.8, 6, 0]]) for (let i = from; i !== to + Math.sign(to - from); i += Math.sign(to - from)) ctx[i || side > 0 ? 'lineTo' : 'moveTo'](top[0] + way * i * 0.7, top[1] + 0.8 + side * (1 - i / 6) + Math.sin(clock * 6 - i) * 0.05 * i);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.scale(way, 1);
    ctx.lineWidth = eye.px * 0.8;
    ctx.beginPath();
    const down = 1.9 - rise * 1.05;
    for (let i = 0; i < 7; i++) {
      const go = clock * 0.5 + i / 7;
      const t = go - Math.floor(go);
      const w = (1.6 + 3 * t) * Math.sin(Math.PI * Math.min(1, t * 1.1));
      bend(ctx, [5 - 15 * t - w, down + 0.3 + 1.5 * ((i % 3) / 2) * t, 5 - 15 * t, down - 0.2 + 1.5 * ((i % 3) / 2) * t, 5 - 15 * t + w, down + 0.3 + 1.5 * ((i % 3) / 2) * t]);
    }
    for (const [a, b] of [[6.6, 0], [7.4, 0.5]]) bend(ctx, [a - 1.4, down + 0.2 + b, a, down - 0.5 + b, a + 0.9, down + 0.3 + b, a + 1.8, down + 0.2 + b]);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
// A ball of smoke, one wide, is a ring of round bulges. Each goes from one corner
// to the next.
const LUMPS = 8;
function lumps(seed) {
  const turn = speck(seed, 1) * TAU;
  const corners = Array.from({ length: LUMPS }, (_, i) => [turn + ((i + 0.45 * speck(seed, i + 2)) / LUMPS) * TAU, 0.8 + 0.12 * speck(i, seed)]);
  corners.push([corners[0][0] + TAU, corners[0][1]]);
  return corners.slice(1).map(([b, q], i) => ({ a: corners[i][0], p: corners[i][1], b, q, high: 0.26 + 0.13 * speck(seed, i + 20) }));
}
const [LEAST, MOST] = [0.8, 1.31]; // how far out the edge can be

// A spot on a bulge. It is halfway around at 0.5, and past 1 it curls inward.
function onBulge({ a, b, p, q, high }, t) {
  const u = (1 - Math.cos(Math.PI * t)) / 2;
  const turn = mix(a, b, u);
  const far = mix(p, q, u) + high * Math.sin(Math.PI * t) * (t > 1 ? 1.2 - 0.6 * (t - 1) : 1);
  return [Math.cos(turn) * far, Math.sin(turn) * far];
}

// A ball keeps its shape as it rises and grows, so its outline is drawn only once,
// with `many` spots on every bulge and some more for the curl.
const outlines = new Map();
function outline(seed, many) {
  const key = seed * 100 + many;
  let ball = outlines.get(key);
  if (!ball) {
    const ring = lumps(seed);
    const spots = ring.map((l) => Array.from({ length: Math.ceil(many * 1.5) + 1 }, (_, i) => onBulge(l, i / many)));
    const shape = path((p) => {
      spots.forEach((bulge, j) => {
        for (let i = j ? 1 : 0; i <= many; i++) p[i + j ? 'lineTo' : 'moveTo'](...bulge[i]);
      });
      p.closePath();
    });
    ball = { ring, many, spots, shape };
    if (outlines.size > 600) outlines.clear();
    outlines.set(key, ball);
  }
  return ball;
}

// Whether the middle of a ball is less than `far` from a spot.
const beside = (o, x, y, far) => far > 0 && (o.x - x) ** 2 + (o.y - y) ** 2 < far * far;

// Whether a ball covers a spot.
function covers(o, x, y) {
  const [dx, dy] = [x - o.x, y - o.y];
  const far = (dx * dx + dy * dy) / (o.r * o.r);
  if (far > MOST * MOST) return false;
  if (far < LEAST * LEAST) return true;
  const { ring } = o;
  const turn = Math.atan2(dy, dx);
  const t = turn + TAU * Math.ceil((ring[0].a - turn) / TAU);
  const { a, b, p, q, high } = ring.find((l) => t <= l.b) ?? ring[0];
  const u = (t - a) / (b - a);
  return Math.sqrt(far) < mix(p, q, u) + high * 2 * Math.sqrt(Math.max(0, u * (1 - u))) - 0.01;
}

// A great cloud of balls, the last one in front. It is one piece, and the light
// falls on it from the upper left. `thin` tells from where up one can see through it
// more and more, and up to where. `box` is the part of it that is on the screen.
function billow(ctx, list, tint, much, thin, box, pal, eye) {
  const spot = ({ x, y, r }, turn, far) => [x + Math.cos(turn) * far * r, y + Math.sin(turn) * far * r];
  const balls = list
    .filter(({ x, y, r }) => x + MOST * r > box.left && x - MOST * r < box.right && y + MOST * r > box.top && y - MOST * r < box.low)
    .filter((b, i, all) => !all.some((o, j) => j > i && beside(o, b.x, b.y, LEAST * o.r - MOST * b.r)))
    .map((b) => ({ ...b, ...outline(b.seed, 6 + 2 * Math.round(4 * eye.see(b.r, 20, 200))) }));
  const whole = path((p) => {
    for (const { x, y, r, shape } of balls) p.addPath(shape, { a: r, d: r, e: x, f: y });
  });
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  ctx.globalAlpha = much;
  // Thin lines beside each other are the quickest way to a thick one.
  for (const off of [0.4, 0.9]) {
    ctx.save();
    ctx.translate(off * eye.px, off * eye.px);
    ctx.stroke(whole);
    ctx.restore();
  }
  ctx.fillStyle = tint;
  ctx.fill(whole);
  // From here on up the land behind it shows.
  const veil = ctx.createLinearGradient(0, thin[0], 0, thin[1]);
  for (let i = 0; i <= 4; i++) veil.addColorStop(i / 4, `rgba(0, 0, 0, ${0.66 * Math.sin((Math.PI * i) / 8) ** 1.5})`);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = veil;
  ctx.fill(whole);
  ctx.globalCompositeOperation = 'source-over';

  const [wash, lines] = [new Path2D(), new Path2D()];
  const bulge = (b, l, j, { before, behind }) => {
    const { r, seed, spots } = b;
    const mid = (l.a + l.b) / 2;
    // A small one has no edge below, where it grows out of a large one.
    if (b.small && Math.sin(mid) > 0.3) return;
    const [cx, cy] = spot(b, mid, 0.95);
    const wide = 0.5 * r;
    if (cx + wide < box.left || cx - wide > box.right || cy + wide < box.top || cy - wide > box.low) return;
    const over = before.filter((o) => beside(o, cx, cy, MOST * o.r + wide));
    if (over.some((o) => beside(o, cx, cy, LEAST * o.r - wide))) return;
    const open = (x, y) => !over.some((o) => covers(o, x, y));
    const under = behind.filter((o) => beside(o, cx, cy, MOST * o.r + wide));
    // How far it is turned from the light.
    const dark = -Math.cos(mid + Math.PI * 0.75);
    // Its edge, which ends in a curl.
    let go = false;
    const last = Math.ceil(b.many * mix(1, 1.5, eye.see(r, 10, 26)));
    const back = [];
    const at = (i) => [b.x + spots[j][i][0] * r, b.y + spots[j][i][1] * r];
    // What lies between two spots that one sees can be seen as well.
    const shown = [];
    for (let i = 1; i <= last; i += 2) shown[i] = open(...at(i));
    for (let i = 0; i <= last; i += 2) shown[i] = shown[i - 1] === shown[i + 1] ? shown[i + 1] : open(...at(i));
    for (let i = 0; i <= last; i++) {
      const [x, y] = at(i);
      const seen = shown[i];
      if (seen) lines[go ? 'lineTo' : 'moveTo'](x, y);
      if (dark > 0.1 && seen && i <= b.many) {
        wash[back.length ? 'lineTo' : 'moveTo'](x, y);
        // It reaches inward as far as one can see.
        let deep = (0.12 + 0.3 * dark) * Math.sin((Math.PI * i) / b.many);
        while (deep > 0.03 && !open(mix(x, b.x, deep), mix(y, b.y, deep))) deep *= 0.6;
        back.push(deep > 0.03 ? [mix(x, b.x, deep), mix(y, b.y, deep)] : [x, y]);
      }
      go = seen;
    }
    for (const [x, y] of back.reverse()) wash.lineTo(x, y);
    const near = eye.see(r, 14, 32);
    if (!near) return;
    // Lines have a distance from each other, and new ones come in between.
    const fit = Math.log2(Math.max(2, (r * eye.k * 0.8) / (5 + 3 * eye.see(r, 60, 300))));
    const many = 2 ** Math.ceil(fit);
    for (let i = 1; i < many; i++) {
      const t = i / many;
      if (!shown[Math.round(t * b.many)]) continue;
      const luck = near * (i % 2 ? 1 + fit - Math.ceil(fit) : 1) * (0.55 + 0.45 * speck((i * 128) / many, seed + j));
      const [u, v] = onBulge(l, t);
      const [x, y] = [b.x + u * r, b.y + v * r];
      if (dark > -0.1) {
        // Shade within, where it turns away.
        const long = 0.3 * (dark + 0.25) * luck * Math.sin(Math.PI * t);
        const turn = mix(l.a, l.b, (1 - Math.cos(Math.PI * t)) / 2) - 0.1;
        lines.moveTo(x, y);
        lines.lineTo(x - Math.cos(turn) * long * r, y - Math.sin(turn) * long * r);
      }
      if (dark < 0.35 && under.length) {
        // Dark smoke behind its bright edge makes it stand out.
        const [p, q] = [0.04, 0.05 + 0.15 * luck * (0.7 - dark)].map((k) => spot({ x, y, r }, mid + (t - 0.5) * 1.3, k));
        if (!open(...q) || !under.some((o) => covers(o, ...q))) continue;
        lines.moveTo(...p);
        lines.lineTo(...q);
      }
    }
  };
  for (const b of balls) {
    const around = balls.filter((o) => o !== b && beside(o, b.x, b.y, MOST * (o.r + b.r)));
    const sides = { before: around.filter((o) => o.t < b.t), behind: around.filter((o) => o.t > b.t) };
    b.ring.forEach((l, j) => bulge(b, l, j, sides));
    // Smaller curls on its face.
    for (let j = 0; j < 4 * eye.see(b.r, 24, 60) + 9 * eye.see(b.r, 90, 300); j++) {
      const size = (j < 4 ? 0.17 : 0.09) * (0.8 + 0.6 * speck(j, b.seed + 7)) * b.r;
      const [x, y] = spot(b, 2.4 * j + b.seed, 0.2 + 0.45 * Math.sqrt(speck(b.seed, j + 60)));
      if (sides.before.some((o) => covers(o, x - size, y - size) || covers(o, x + size, y + size) || covers(o, x + size, y - size))) continue;
      for (let i = 0; i <= 14; i++) lines[i ? 'lineTo' : 'moveTo'](x + Math.cos(i * 0.34 - 2.8) * size * (i < 11 ? 1.15 : 1.15 - (i - 10) * 0.14), y + Math.sin(i * 0.34 - 2.8) * size * (i < 11 ? 1 : 1 - (i - 10) * 0.14));
      for (let i = 0; i < 7; i++) {
        const [c, d] = [Math.cos(i * 0.28 - 0.6), Math.sin(i * 0.28 - 0.6)];
        lines.moveTo(x + c * size * 1.1, y + d * size * 0.96);
        lines.lineTo(x + c * size * 0.78, y + d * size * 0.6);
      }
    }
  }
  ctx.fillStyle = pal.shade;
  ctx.fill(wash);
  ctx.stroke(lines);
  ctx.globalAlpha = 1;
}

// Smoke from a mountain that never gets a rest. Up close it wells out of the
// crater in one great cloud, and `near` tells how much of that is to be seen.
export function plume(ctx, x, y, s, clock, pal, near) {
  const eye = sight(s, s, 0, unit(ctx));
  // The drawing comes first, over the smoke as it is from afar, which then goes.
  const much = clamp(2 * near);
  if (near && !inSight(ctx, [x - 16 * s, y - 56 * s, x + 44 * s, y + 14 * s])) return;
  if (near < 1) for (let i = 0; i < 14; i++) {
    const t = (Math.abs(clock) * 0.06 + i / 14) % 1;
    const [a, b, r] = [x + (26 * t * t + Math.sin(clock * 0.8 + i * 2) * 3 * t) * s, y - 40 * t * s, (3 + 10 * t) * s];
    const puff = ctx.createRadialGradient(a, b, 0, a, b, r);
    puff.addColorStop(0, pal.soft);
    puff.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.4) * clamp(2 - 2 * near);
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(a, b, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!near) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Some of it seethes in the crater, and the rest rises, grows, thins and comes apart.
  const balls = [-2.3, 2.2, 0.1].map((a, i) => ({ t: -1 - i, seed: 900 + i, r: 1.3 + 0.16 * Math.sin(clock * 0.9 + i * 2), x: a, y: 1.9 + 0.17 * i }));
  for (let i = 0; i < 18; i++) {
    const go = clock * 0.05 + i / 18;
    const t = go - Math.floor(go);
    const seed = (((Math.floor(go) * 18 + i) % 900) + 900) % 900;
    const r = (2 + 6.4 * t ** 0.9) * (0.75 + 0.45 * speck(seed, 3)) * (1 - clamp((t - 0.66) / 0.34) ** 1.6);
    if (r > 0.1) balls.push({ t, seed, r, x: 22 * t * t + Math.sin(clock * 0.5 - 5 * t) * 2 * t + (speck(seed, 4) - 0.5) * r * 1.1, y: Math.min(3 - 34 * t, 3.5 - 1.15 * r) });
  }
  // The closer one looks, the more small ones there are on the large ones.
  for (const { t, seed, r, x, y } of [...balls]) {
    const many = 5 * eye.see(r, 26, 110);
    for (let j = 0; j < many; j++) {
      const grown = Math.min(1, many - j);
      const [turn, far] = [speck(seed, 5) * TAU + j * 2.4, r * (0.3 + 0.38 * Math.sqrt(speck(seed, j + 40)))];
      balls.push({ t: t - 0.008 * (j + 1), small: true, seed: seed + 1000 * (j + 1), r: r * grown * (0.26 + 0.2 * speck(seed, j + 50)), x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far });
    }
  }
  const m = ctx.getTransform();
  const box = { left: -m.e / m.a, top: -m.f / m.d, right: (ctx.canvas.width - m.e) / m.a, low: (ctx.canvas.height - m.f) / m.d };
  billow(ctx, balls.sort((a, b) => b.t - a.t), between(pal.land, pal.soft, 0.09), much, [-3, -27], box, pal, eye);
  // Sparks shoot up, and go out.
  for (const [color, from] of [[HOT[0], 0], [HOT[1], 8], [HOT[2], 16]]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = much;
    ctx.beginPath();
    for (let i = from; i < from + 8; i++) {
      const go = clock * 0.3 + i * 0.37;
      const t = go - Math.floor(go);
      const luck = speck(Math.floor(go), i + 3);
      const at = (v) => [(luck - 0.5) * 7 * (0.4 + 1.6 * v), 3 - (30 * v - 26 * v * v) * (0.6 + 0.5 * speck(i, Math.floor(go)))];
      lash(ctx, ...at(t), ...at(Math.max(0, t - 0.03)), Math.min(0.24, 1.8 * eye.px) * (1 - t));
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
