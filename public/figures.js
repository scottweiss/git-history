// Horses, fire and the small things around people, and how they are put on the page. They
// are drawn in units of their own, `scale` pixels each. A person, as `people.js` draws
// them, is 6.75 tall.

import { TAU, clamp, mix } from './numbers.js';
import { Eye, black, channels, lash, moonlit, speck, spread, tinted, trace } from './pen.js';

export const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// Up to here everything is drawn as a small sign, in a few strokes. Any closer,
// and there is more and more to see.
export const CLOSE = 1.4;

// In a large window everything is drawn larger, and what is a sign elsewhere is still
// one there. So a unit counts for less in it than in windows of the usual size.
export function unit(ctx) {
  const m = ctx.getTransform();
  return 0.88 / clamp(Math.min(ctx.canvas.width / m.a / 1500, ctx.canvas.height / m.d / 940), 0.88, 2);
}

// The eye for things that are drawn at `s`, when everything on the map is drawn at
// `scale`: large ones do not show more than small ones. Their lines stay nearly as
// thin as they are from afar. `near` goes from 0 to 1 as signs become drawings, and
// `rests` tells for how long the map has neither grown nor shrunk.
export function sight(s, scale = s, clock = 0, one = 1) {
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

// Something smaller within a drawing, with an eye of its own.
export function smaller(ctx, x, y, q, eye, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(q, q);
  draw(sight(eye.k * q, (eye.k * q) / eye.dim, 0, eye.one));
  ctx.restore();
}

// The two halves of the way from a sign to a drawing. The drawing comes first, on
// top of the sign, and then the sign goes, so that nothing jumps.
export function asSign(ctx, near, draw) {
  if (near === 1) return;
  ctx.globalAlpha = clamp(2 - 2 * near);
  draw();
  ctx.globalAlpha = 1;
}

// Not all drawings appear at the same moment: those with more `luck` come earlier.
export function asDrawn(ctx, near, draw, luck = 1) {
  const late = 0.5 - 0.5 * luck;
  const much = clamp((2 * near - late) / (1 - late));
  if (!much) return;
  ctx.globalAlpha = much;
  draw();
  ctx.globalAlpha = 1;
}

// Whether any part of a box is on the page.
export function inSight(ctx, [left, top, right, low]) {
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
export function put(ctx, eye, name, x, y, box, draw, way = 1) {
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
export function soft(ctx, line) {
  const n = line.length;
  for (let i = 0; i <= n; i += 2) {
    const [a, b, c, d] = [line[i % n], line[(i + 1) % n], line[(i + 2) % n], line[(i + 3) % n]];
    if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
    else ctx.moveTo((a + c) / 2, (b + d) / 2);
  }
  ctx.closePath();
}

// An open line that does the same between its ends.
export function bend(ctx, line, go = false) {
  const n = line.length;
  ctx[go ? 'lineTo' : 'moveTo'](line[0], line[1]);
  for (let i = 2; i < n - 4; i += 2) ctx.quadraticCurveTo(line[i], line[i + 1], (line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2);
  if (n > 4) ctx.quadraticCurveTo(line[n - 4], line[n - 3], line[n - 2], line[n - 1]);
  else ctx.lineTo(line[2], line[3]);
}

export const path = (draw, ...about) => {
  const p = new Path2D();
  draw(p, ...about);
  return p;
};

// Up close things have the colors of what they are made of. By moonlight there is little
// left of them.
const TONES = {
  fair: '#ebc8a2', tan: '#d7a67a', brown: '#ad7a52', umber: '#7c5238',
  hazel: '#6a4529', black: '#35261c', straw: '#b98a4a', copper: '#96502c', grey: '#cbc3b4',
  linen: '#efe5cd', flax: '#dccaa6', hose: '#857054', leather: '#7a5233', strap: '#4b3222', steel: '#c2c6c0',
  pale: '#b3925f', cut: '#dec497', corn: '#cfa552', stone: '#cdc5b3', marble: '#e4dcc9',
  bay: '#8d5c36', dun: '#b58f5c', roan: '#b9ab97', ox: '#a3713f', camel: '#c59a60', hound: '#a67c4e', rose: '#dba892', russet: '#a9683a',
  madder: '#a4503a', woad: '#64839a', weld: '#bb9a48', moss: '#74804c', walnut: '#7b6149', slate: '#868d90',
};
export const tone = (name, pal) => (TONES[name] ? (moonlit(pal) ? tinted(TONES[name], pal.card, 0.34) : TONES[name]) : (pal[name] ?? name));
// Paper is dark by moonlight, but wool and linen are not: what is pale by day stays so, once
// one is close enough to see what it is made of.
export const paled = (flat, made, pal, seen) => (seen && moonlit(pal) ? between(flat, tone(made, pal), seen) : flat);
export const shade = (pal, much) => `rgba(${moonlit(pal) ? '0, 0, 0' : '50, 26, 14'}, ${much})`;
export const gleam = (pal, much) => `rgba(${moonlit(pal) ? '186, 206, 226' : '255, 246, 222'}, ${much})`;
// How well one sees what is drawn: `near` the first lines on it, `close` light and shade, and
// `keen` all there is.
export const looked = (eye) => ({ near: eye.see(6.75, 13, 21), close: eye.see(6.75, 20, 32), keen: eye.see(6.75, 36, 60) });

// Fills a shape and goes around it with the pen, which leans on the lower right,
// where no light falls. Closer by that side is darker, `deep` units of it, and the one
// across from it is bright.
export function form(ctx, p, color, pal, eye, width = 0.55, deep = 0.2) {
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
  if (deep && color !== pal.ink && color !== black(pal)) lit(ctx, p, pal, eye, deep);
}
// The light on something that has a color already: one edge of it is bright, and the other dark.
export function lit(ctx, p, pal, eye, deep = 0.2) {
  const { close } = looked(eye);
  if (close) within(ctx, p, () => {
    for (const [wash, x, y] of [[gleam(pal, 0.24 * close), 0.6, 0.45], [shade(pal, 0.26 * close), -1, -0.45]]) {
      ctx.fillStyle = wash;
      ctx.fill(path((q) => {
        q.rect(-60, -60, 120, 120);
        q.addPath(p, { e: x * deep, f: y * deep });
      }), 'evenodd');
    }
  });
}

// Draws only within a shape.
export function within(ctx, p, draw) {
  ctx.save();
  ctx.clip(p);
  draw(ctx);
  ctx.restore();
}

// Thin lines, once there is something to see of them.
export function fine(ctx, seen, pal, eye, draw, width = 1) {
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
export function between(a, b, t) {
  const [p, q] = [channels(a), channels(b)];
  return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], t)))})`;
}
const paint = (name, color, pal) => (name === 'cloth' ? color : tone(name, pal));

// How far the shade reaches into something, which depends on how thick it is.
const rounded = (line, size) => {
  if (typeof line === 'function') return 0.05 * size;
  const [w, h] = [0, 1].map((n) => line.filter((_, i) => i % 2 === n)).map((l) => Math.max(...l) - Math.min(...l));
  return clamp(0.17 * Math.min(w, h), 0.05, 0.05 + 0.06 * size);
};

// Small things are lists of parts: the paint, the shape, and the fine lines on
// it. A part without paint is only lines.
export function parts(ctx, list, color, pal, eye, { size = 1, width = 0.45, from = 12 } = {}) {
  const close = eye.see(size, from, from * 1.6);
  for (const [tint, line, marks = []] of list) {
    if (tint) {
      const flat = paint(tint, color, pal);
      form(ctx, path(typeof line === 'function' ? line : (p) => soft(p, line)), tint === 'card' ? paled(flat, 'linen', pal, close) : flat, pal, eye, width, rounded(line, size));
    }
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
export const round = (x, y, w, h = w) => (p) => {
  p.moveTo(x + w, y);
  p.ellipse(x, y, w, h, 0, 0, TAU);
};

// The shadow at the foot of something, in level lines to the right.
export function shadow(ctx, x, y, wide, pal, eye, seen = 1) {
  if (!seen) return;
  const { close } = looked(eye);
  if (close) {
    ctx.fillStyle = shade(pal, 0.13 * close * seen);
    ctx.beginPath();
    ctx.ellipse(x + wide * 0.22, y + wide * 0.012, wide * 0.56, wide * 0.075, 0, 0, TAU);
    ctx.fill();
  }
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
export function joint([ax, ay], [bx, by], long, way) {
  const [dx, dy] = [bx - ax, by - ay];
  const far = Math.hypot(dx, dy) || 1;
  const out = way * Math.sqrt(Math.max(0, long * long - (far * far) / 4));
  return [(ax + bx) / 2 + (dy / far) * out, (ay + by) / 2 - (dx / far) * out];
}

// A stick of some kind: one dark line, and up close the wood within it.
export function stick(ctx, line, width, pal, eye, wood = pal.soft) {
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

// What ends the shafts they carry, above the hand that holds them: the shape and
// the lines on it, from the top of the shaft.
export const BLADES = {
  spear: [[0, -1.7, 0, -1.7, 0.34, -0.66, 0.12, 0.1, 0.12, 0.1, -0.12, 0.1, -0.12, 0.1, -0.34, -0.66], [[0, -1.4, 0, 0.1]]],
  halberd: [[0, -2.0, 0, -2.0, 0.12, -1.0, 0.12, -1.0, 0.9, -1.3, 0.9, -1.3, 1.12, -0.6, 0.86, 0.1, 0.86, 0.1, 0.12, -0.2, 0.12, -0.2, 0.1, 0.4, 0.1, 0.4, -0.1, 0.4, -0.1, 0.4, -0.12, -0.3, -0.12, -0.3, -0.86, -0.3, -0.86, -0.3, -0.12, -0.8, -0.12, -0.8], [[0.76, -1.1, 0.92, -0.6, 0.74, -0.06], [0, -1.6, 0, 0.3]]],
  bill: [[-0.1, 0.2, -0.1, 0.2, -0.16, -0.9, 0.06, -1.7, 0.7, -2.2, 0.7, -2.2, 0.56, -1.4, 0.5, -0.6, 0.12, 0.2, 0.12, 0.2], [[0.5, -1.8, 0.24, -1.1, 0.1, -0.1]]],
  hammer: [[0, -1.2, 0, -1.2, 0.12, -0.5, 0.12, -0.5, 0.62, -0.6, 0.62, -0.6, 0.64, -0.06, 0.64, -0.06, 0.12, -0.12, 0.12, -0.12, 0.12, 0.3, 0.12, 0.3, -0.12, 0.3, -0.12, 0.3, -0.12, -0.12, -0.12, -0.12, -0.86, 0.12, -0.86, 0.12, -0.12, -0.5, -0.12, -0.5], [[0.42, -0.54, 0.42, -0.1]]],
  fork: [[0, -1.9, 0, -1.9, 0.14, -0.6, 0.5, -0.7, 0.66, -1.4, 0.66, -1.4, 0.74, -0.4, 0.14, 0.1, 0.12, 0.3, 0.12, 0.3, -0.12, 0.3, -0.12, 0.3, -0.14, 0.1, -0.74, -0.4, -0.66, -1.4, -0.66, -1.4, -0.5, -0.7, -0.14, -0.6], []],
};

// What they hold, along the shaft from the nearer hand. What cuts is turned to the
// right of it.
export const TOOLS = {
  axe: { shaft: [-0.7, 4.2], head: [3.4, -0.36, 3.4, -0.36, 4.3, -0.36, 4.3, -0.36, 4.4, 0.4, 5.0, 1.5, 5.0, 1.5, 4, 1.86, 2.9, 1.5, 2.9, 1.5, 3.4, 0.4], marks: [[3.1, 1.36, 4, 1.6, 4.8, 1.36], [3.5, 0, 4.3, 0]] },
  pick: { shaft: [-0.7, 4.3], head: [3.7, -2.7, 3.7, -2.7, 4.5, -1.4, 4.7, 0, 4.5, 1.4, 3.7, 2.7, 3.7, 2.7, 3.9, 1.2, 4.0, 0, 3.9, -1.2], marks: [[4.2, -1.6, 4.4, 0, 4.2, 1.6], [4.0, -0.3, 4.66, -0.3], [4.0, 0.3, 4.66, 0.3]] },
  maul: { shaft: [-0.5, 3.4], head: [2.7, -1.1, 2.7, -1.1, 4.1, -1.1, 4.1, -1.1, 4.1, 1.1, 4.1, 1.1, 2.7, 1.1, 2.7, 1.1], marks: [[2.7, -0.7, 4.1, -0.7], [2.7, 0.7, 4.1, 0.7]] },
  scythe: { shaft: [-1.5, 4.9], head: [4.5, 0.3, 4.5, 0.3, 5.3, 0.3, 6.3, -1.1, 6.4, -4, 6.4, -4, 5.7, -1.7, 4.7, -0.4, 4.7, -0.4], marks: [[4.9, 0, 5.9, -1.3, 6.3, -3], [0.9, 0, 0.9, -0.7], [2.6, 0, 2.6, -0.7]] },
  rake: { made: 'pale', shaft: [-1.3, 5.2], head: [5, -1.5, 5, -1.5, 5.4, -1.5, 5.4, -1.5, 5.4, 1.1, 5.4, 1.1, 5, 1.1, 5, 1.1], marks: [-1.3, -0.8, -0.3, 0.2, 0.7, 1].map((v) => [5.4, v, 6, v]) },
  spade: { shaft: [-0.6, 3.6], head: [3.2, -0.76, 3.2, -0.76, 4.6, -0.7, 5.5, 0, 5.5, 0, 4.6, 0.7, 3.2, 0.76, 3.2, 0.76], marks: [[3.5, 0, 5, 0], [-0.6, -0.5, -0.6, 0.5]] },
  hammer: { shaft: [-0.5, 2.5], head: [1.8, -0.86, 1.8, -0.86, 2.7, -0.86, 2.7, -0.86, 2.7, 0.74, 2.7, 0.74, 1.8, 0.74, 1.8, 0.74], marks: [[1.8, -0.5, 2.7, -0.5], [1.8, 0.4, 2.7, 0.4]] },
  hoe: { shaft: [-1.2, 5], head: [4.74, -0.24, 4.74, -0.24, 5.2, -0.24, 5.2, -0.24, 5.3, 0.5, 5.2, 1.7, 5.2, 1.7, 4.5, 1.6, 4.5, 1.6, 4.76, 0.5], marks: [[4.6, 1.44, 5.16, 1.5]] },
  broom: { made: 'corn', shaft: [-1.7, 3.9], head: [3.5, -0.22, 3.9, -0.4, 5.5, -1, 5.5, -1, 5.7, 0.9, 5.7, 0.9, 3.9, 0.42, 3.5, 0.22], marks: [[4.1, -0.44, 4, 0.44], ...[-0.66, -0.3, 0.04, 0.36, 0.66].map((v) => [4.2, v * 0.4, 5.6, v])] },
  crook: { shaft: [-4.2, 3.1], curl: [3, 0, 4.2, 0, 4.8, 0.9, 4.1, 1.8, 3.4, 1.3] },
};

// The end of a crook, as round as one can see.
const HOOK = Array.from({ length: 25 }, (_, i) => [3.76 + 0.94 * Math.sin(i * 0.158), 0.86 - 0.86 * Math.cos(i * 0.158)]).flat();
// Somebody's tool in full, as it is turned in the nearer hand.
export function wield(ctx, { hands: [[x, y]], turn }, tool, pal, eye) {
  const { shaft: [from, to], head, marks, curl, made = 'steel' } = TOOLS[tool];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  stick(ctx, curl ? [from, 0, to, 0, ...HOOK] : [from, 0, to, 0], 0.3, pal, eye, tone('pale', pal));
  if (head) parts(ctx, [[made, head, marks]], '', pal, eye, { size: 3, width: 0.42 });
  ctx.restore();
}

// A barrow before whoever pushes it, full of something or empty. Its handles can be lifted.
export const BARROW = (load, lift = 0) => {
  // It tips over its wheel as the handles go up.
  const turn = (v, i, l) => {
    const [x, y] = i % 2 ? [l[i - 1] - 6.2, v + 0.8] : [v - 6.2, l[i + 1] + 0.8];
    return i % 2 ? -0.8 + x * Math.sin(lift) + y * Math.cos(lift) : 6.2 + x * Math.cos(lift) - y * Math.sin(lift);
  };
  return [
    ['', [[1, -2.7, 3, -2.4, 6.2, -0.9], [3.2, -2, 2.9, 0]].map((l) => l.map(turn))],
    ...(load ? [[load, [2.6, -2.8, 3.1, -3.9, 4.2, -4.3, 5.2, -4.2, 6, -3.2, 6.2, -2.8].map(turn), [[3.4, -3.6, 4, -3.2], [4.6, -3.9, 5, -3.2]].map((l) => l.map(turn)), true]] : []),
    ['pale', [2.3, -3, 2.3, -3, 6.6, -3, 6.6, -3, 5.7, -1.4, 5.7, -1.4, 3.1, -1.5, 3.1, -1.5].map(turn), [[2.7, -2.4, 6.1, -2.4]].map((l) => l.map(turn)), true],
    ['cut', round(6.2, -0.8, 0.86), [[5.5, -0.8, 6.9, -0.8], [6.2, -1.5, 6.2, -0.1]]],
  ];
};

export const SHIELD = [-0.86, -1.02, -0.86, -1.02, 0, -1.12, 0.86, -1.02, 0.86, -1.02, 0.9, 0.1, 0.5, 0.86, 0, 1.3, 0, 1.3, -0.5, 0.86, -0.9, 0.1];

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
export function pace(t, long, high) {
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
export function horse(ctx, { coat = 'pale', bow = 0, gait = null, cloth = false }, color, pal, eye) {
  const [near, close] = [eye.see(6, 12, 20), eye.see(6, 20, 32)];
  const fur = coat === 'card' ? paled(pal.card, 'linen', pal, close) : paint(coat, color, pal);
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
export function gear(ctx, name, color, pal, eye, options) {
  parts(ctx, GEAR[name], color, pal, eye, { size: 3, ...options });
}

export function light(ctx, x, y, r, pal, much) {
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
export function shine(ctx, x, y, r, pal, much, eye) {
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

export const HOT = ['#c8391b', '#ee8420', '#ffd76a'];

// A flame that is `r` wide, or as much of it as `k` tells. Up close it has tongues,
// and each licks up and falls back in its own time.
export const TONGUES = [[-0.7, 0.42], [-0.36, 0.72], [0.02, 1], [0.38, 0.66], [0.68, 0.36]];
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
  ctx.fillStyle = tint;
  ctx.beginPath();
  // As round as one can see.
  const many = much ? 36 : 12;
  for (let i = 0; i <= many; i++) ctx.lineTo(...at(i / many, -1.1));
  for (let i = many; i >= 0; i--) ctx.lineTo(...at(i / many, 1.1));
  ctx.fill();
  // From afar there are only a few strands.
  for (const few of [true, false]) fine(ctx, few ? 1 : much, pal, eye, () => {
    for (let i = 0; i < 13; i++) {
      if ((i % 4 === 1) !== few) continue;
      // Strands lie closer together on the side in shade.
      const u = 1 - 2 * (i / 12) ** 1.3;
      const [from, to] = [0.03 + 0.16 * speck(i, 6), 0.5 + 0.48 * speck(6, i)];
      for (let j = 0; j <= many; j++) ctx[j ? 'lineTo' : 'moveTo'](...at(mix(from, to, j / many), u));
    }
    // Some of it leaves at the edges, curls up and is carried along.
    if (!few) for (let i = 0; i < 6; i++) {
      const up = clock * 0.17 + i / 6;
      const t = up - Math.floor(up);
      const side = i % 2 ? 1 : -1;
      const size = r * (0.16 + 0.42 * t) * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (0.7 + 0.6 * speck(Math.floor(up), i));
      if (t < 0.12 || t > 0.83 || size < 2 * eye.px) continue;
      const [a, b] = at(t, side);
      ctx.moveTo(...at(t - 0.1, side * 0.96));
      ctx.lineTo(...at(t - 0.05, side));
      for (let j = 0; j <= 13; j += 0.25) {
        const turn = (side > 0 ? Math.PI : 0) + side * j * 0.58;
        const k = size * (1 - j * 0.062);
        ctx.lineTo(a + side * size + Math.cos(turn) * k, b + Math.sin(turn) * k);
      }
    }
  });
}

export function fire(ctx, x, y, r, clock, pal, eye) {
  const much = eye.see(eye.one, CLOSE, 2.4);
  smoke(ctx, x, y, r, clock, much, pal, eye);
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

// A wheel whose spokes turn.
export function wheel(ctx, x, y, r, turn, near, pal, eye) {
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
