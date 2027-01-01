// Who goes along the roads and over the sea.

import { asDrawn, asSign, bend, between, face, fine, form, gear, horse, light, man, pace, parts, path, put, round, shadow, sight, soft, stick, unit, wheel, within } from './figures.js';
import { TAU, mix } from './numbers.js';
import { speck, trace } from './pen.js';

// Some have a feeling that they are being watched. `look` tells where one of them looks:
// 'back' over the shoulder, 'us' out of the page, or nowhere but ahead.

// How many units each of them goes in a second, up close. Feet and wheels keep to it, or
// they would slide along.
const SPEEDS = { cart: 3.26, hay: 2.28, coach: 5.2, mules: 2.6, pilgrims: 2.6, flock: 1.96, camels: 2.6, boat: 3.26, courier: 17.9 };
const STEPS = 16;
const part = (v) => v - Math.floor(v);
const step = (t, many = STEPS) => Math.floor(part(t) * many + 1e-6) / many;
// How far to either side a foot goes, for one of `kind` who is `q` large and takes `long`
// seconds for two steps.
const reach = (kind, long, q) => (0.3 * SPEEDS[kind] * long) / q;

// Something smaller within a drawing, with an eye of its own.
function smaller(ctx, x, y, q, eye, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(q, q);
  draw(sight(eye.k * q, (eye.k * q) / eye.dim, 0, eye.one));
  ctx.restore();
}

// Where the knee is, between two joints, on the side that `way` tells.
function joint([ax, ay], [bx, by], long, way) {
  const [dx, dy] = [bx - ax, by - ay];
  const far = Math.hypot(dx, dy) || 1;
  const out = way * Math.sqrt(Math.max(0, long * long - (far * far) / 4));
  return [(ax + bx) / 2 + (dy / far) * out, (ay + by) / 2 - (dx / far) * out];
}

// Animals that look to the right: the outline, where the legs begin, how long their bones
// are and how wide, and the tail.
const BEASTS = {
  horse: {
    body: [1.35, -5.8, 1.9, -6.9, 2.6, -8.0, 3.4, -8.7, 4.05, -8.4, 4.5, -7.6, 5.0, -6.6, 5.15, -6.1, 4.8, -5.7, 4.4, -5.9, 4.0, -6.5, 3.55, -6.7, 3.3, -6.1, 3.0, -5.2, 2.6, -4.4, 2.4, -3.6, 1.8, -3.1, 1.0, -3.0, 0, -2.95, -1.2, -3.2, -2.1, -3.0, -2.9, -3.2, -3.45, -4.0, -3.45, -4.8, -2.9, -5.6, -2.1, -5.85, -1.0, -5.55, 0.2, -5.45],
    fore: [1.7, -3.7], hind: [-2.45, -3.8], bones: [1.56, 1.74], wide: [0.62, 0.9, 0.35, 0.22],
    tail: [-3.1, -5.4, -3.8, -5.6, -4.6, -4.8, -5.0, -3.2, -4.7, -1.9, -4.7, -1.9, -4.2, -2.8, -3.7, -3.9, -3.2, -4.6],
    mane: [3.6, -8.8, 2.9, -8.7, 2.1, -7.7, 1.4, -6.5, 1.0, -5.7, 1.7, -5.5, 2.4, -6.1, 2.8, -7.1, 3.5, -7.8],
    ears: [[3.4, -8.5, 3.4, -8.5, 3.65, -9.5, 3.65, -9.5, 4.0, -8.5, 4.0, -8.5]],
    eye: [4.25, -7.6],
    marks: [[4.95, -5.95, 4.7, -6.2, 4.5, -6.1], [3.7, -6.8, 3.9, -7.2, 3.7, -7.8], [1.3, -5.2, 1.75, -4.4, 1.5, -3.5], [-1.6, -5.2, -1.9, -4.2, -1.6, -3.4]],
  },
  // The same at full speed, with its neck stretched out.
  racer: {
    body: [1.4, -5.9, 2.4, -6.6, 3.5, -7.5, 4.5, -8.2, 5.2, -8.1, 5.9, -7.3, 6.7, -6.5, 6.95, -6.0, 6.6, -5.6, 6.1, -5.7, 5.3, -6.2, 4.7, -6.2, 4.0, -5.4, 3.2, -4.5, 2.7, -3.6, 1.9, -3.1, 0.9, -3.0, -0.3, -3.25, -1.5, -3.7, -2.4, -3.3, -3.1, -3.5, -3.6, -4.3, -3.5, -5.1, -2.9, -5.7, -2.0, -5.85, -0.9, -5.6, 0.3, -5.5],
    fore: [1.9, -3.7], hind: [-2.5, -3.9], bones: [1.66, 1.84], wide: [0.62, 0.98, 0.36, 0.22],
    ears: [[4.5, -8.0, 4.5, -8.0, 4.15, -9.0, 4.15, -9.0, 5.0, -8.2, 5.0, -8.2]],
    eye: [5.45, -7.3],
    marks: [[6.75, -5.9, 6.4, -6.1, 6.2, -6.0], [4.8, -6.5, 5.0, -6.9, 4.8, -7.5], [1.5, -5.3, 2.0, -4.5, 1.8, -3.5], [-1.6, -5.3, -1.9, -4.4, -1.7, -3.7], [0.6, -3.3, -0.6, -3.5, -1.5, -3.9]],
  },
  ox: {
    body: [1.5, -5.8, 2.6, -5.9, 3.5, -5.5, 4.2, -5.6, 4.9, -5.3, 5.5, -4.3, 5.75, -3.5, 5.3, -2.95, 4.6, -3.1, 4.0, -3.7, 3.5, -3.3, 3.2, -2.4, 2.5, -2.0, 1.4, -2.2, 0, -1.9, -1.4, -2.0, -2.4, -2.3, -3.4, -2.7, -3.8, -3.8, -3.75, -5.0, -3.1, -5.5, -1.6, -5.2, -0.2, -5.2],
    fore: [1.9, -2.9], hind: [-2.6, -3.1], bones: [1.24, 1.38], wide: [0.78, 1.05, 0.44, 0.34],
    tail: [-3.6, -5.2, -4.2, -5.1, -4.5, -3.6, -4.4, -2.4, -4.75, -1.6, -4.3, -1.2, -4.0, -1.7, -4.1, -2.5, -4.0, -3.6],
    ears: [[4.0, -5.1, 3.3, -5.2, 3.1, -4.7, 3.9, -4.5]], horn: [4.1, -5.3, 4.1, -5.3, 4.3, -6.4, 5.9, -7.3, 5.9, -7.3, 5.3, -6.2, 4.85, -5.2, 4.85, -5.2],
    eye: [4.85, -4.5],
    marks: [[5.5, -3.7, 5.3, -3.5, 5.35, -3.3], [3.6, -4.9, 3.3, -4.0, 3.5, -3.4], [3.0, -4.0, 2.7, -3.2, 2.8, -2.4], [1.2, -5.0, 1.5, -4.0, 1.2, -2.8], [-2.0, -5.0, -2.3, -4.0, -1.9, -2.8]],
  },
  camel: {
    body: [1.9, -5.9, 2.4, -5.1, 3.0, -4.6, 3.6, -5.1, 3.9, -6.3, 4.2, -7.6, 4.8, -8.6, 5.5, -8.7, 6.2, -8.2, 6.9, -7.9, 6.95, -7.4, 6.3, -7.2, 5.5, -7.3, 5.2, -6.6, 5.0, -5.2, 4.5, -3.9, 3.5, -3.2, 2.5, -3.4, 1.4, -3.5, 0, -3.7, -1.4, -4.0, -2.4, -3.8, -3.1, -4.2, -3.5, -5.0, -3.2, -5.9, -2.4, -6.4, -1.5, -6.9, -0.7, -7.9, 0.1, -7.9, 0.9, -6.9],
    paws: true, fore: [2.0, -4.3], hind: [-2.3, -4.5], bones: [1.98, 2.1], wide: [0.56, 0.8, 0.36, 0.24],
    tail: [-3.2, -5.8, -3.8, -5.6, -4.1, -4.5, -4.3, -3.6, -3.9, -3.5, -3.7, -4.4, -3.3, -5.0],
    ears: [[4.9, -8.4, 4.9, -8.4, 4.6, -9.1, 4.6, -9.1, 5.3, -8.7, 5.3, -8.7]],
    eye: [5.6, -8.1],
    marks: [[6.8, -7.5, 6.4, -7.6, 6.1, -7.5], [4.9, -7.9, 4.8, -7.3, 5.1, -6.9], [2.0, -5.4, 2.3, -4.6, 1.9, -3.8], [-1.9, -6.0, -2.2, -5.0, -1.8, -4.1], [4.3, -4.0, 4.5, -4.8, 4.5, -5.6], [3.9, -3.7, 4.1, -4.4, 4.1, -5.2]],
  },
  dog: {
    body: [-1.9, -2.2, -0.8, -2.4, 0.6, -2.5, 1.2, -3.0, 1.9, -3.4, 2.5, -3.0, 3.3, -2.6, 3.2, -2.25, 2.3, -2.2, 1.7, -1.7, 0.9, -1.2, -0.4, -1.5, -1.5, -1.3, -2.1, -1.6],
    paws: true, fore: [0.9, -1.6], hind: [-1.5, -1.7], bones: [0.8, 0.86], wide: [0.34, 0.44, 0.2, 0.15],
    tail: [-1.8, -2.1, -2.6, -2.5, -3.3, -3.2, -3.5, -3.2, -3.2, -2.3, -2.5, -1.8],
    ears: [[1.6, -3.2, 1.0, -3.3, 0.7, -2.7, 1.3, -2.5]],
    eye: [2.3, -2.8],
    marks: [[0.6, -2.3, 0.4, -1.9, 0.6, -1.5], [-1.2, -2.2, -1.4, -1.8, -1.1, -1.5]],
  },
};

// Where the feet are in a walk, a trot and the sway of a camel: near and far in front,
// then near and far behind.
const WALK = [0, 0.5, 0.25, 0.75];
const TROT = [0, 0.5, 0.5, 0];
const SWAY = [0, 0.5, 0.12, 0.62];
function steps(name, t, long, high, turns = WALK) {
  const { fore, hind } = BEASTS[name];
  return [fore, fore, hind, hind].map(([x], i) => {
    const [a, b] = pace(t + turns[i], long, high);
    return [x + (i % 2 ? 0.45 : -0.05) + a, b];
  });
}

// A leg with its knee and its hoof. Its top runs on into the body.
function shank(ctx, top, [x, y], i, { bones, wide, paws }, tone, pal, eye) {
  const [front, far] = [i < 2, i % 2 === 1];
  const heel = [x, y - 0.4];
  const knee = joint(top, heel, bones[front ? 0 : 1], front ? 1 : -1);
  const [a, b, c] = [far ? wide[0] * 0.85 : wide[front ? 0 : 1], wide[2], wide[3]];
  const side = ([ax, ay], [bx, by], w) => {
    const long = Math.hypot(bx - ax, by - ay) || 1;
    return [(-(by - ay) / long) * w, ((bx - ax) / long) * w];
  };
  const above = [mix(top[0], knee[0], 0.7), mix(top[1], knee[1], 0.7)];
  const below = [mix(knee[0], x, 0.3), mix(knee[1], heel[1], 0.3)];
  const spots = [[top, side(top, knee, a)], [above, side(top, knee, b)], [knee, side(top, heel, b)], [below, side(knee, heel, b * 0.72)], [heel, side(knee, heel, c)]];
  const p = path((q) => {
    trace(q, spots.flatMap(([[u, v], [dx, dy]]) => [u + dx, v + dy]));
    trace(q, [...spots].reverse().flatMap(([[u, v], [dx, dy]]) => [u - dx, v - dy]), true);
    q.closePath();
  });
  ctx.fillStyle = tone;
  ctx.fill(p);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-12, far ? -12 : top[1] + 0.5, 24, 24);
  ctx.clip();
  form(ctx, p, tone, pal, eye, 0.5);
  ctx.restore();
  const w = c * 1.3;
  form(ctx, path(soft, [x - w, y, x - w, y, x - w * 0.8, y - 0.44, x + w * 0.8, y - 0.46, x + w * 1.8, y, x + w * 1.8, y]), paws ? tone : pal.ink, pal, eye, 0.36);
}

// Everything above the legs leans around the middle of the body.
function leaning(ctx, lean, draw) {
  ctx.save();
  ctx.translate(0, -4);
  ctx.rotate(lean);
  ctx.translate(0, 4);
  draw();
  ctx.restore();
}

// An animal up close, on its four feet. `over` draws what it carries.
function beast(ctx, name, feet, tone, pal, eye, { over, lean = 0, tail, mane } = {}) {
  const look = { ...BEASTS[name] };
  tail ??= look.tail;
  mane ??= look.mane;
  const near = eye.see(6, 12, 20);
  const dark = between(tone, pal.soft, 0.55);
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const leg = (i, off = 0) => {
    const [x, y] = i < 2 ? look.fore : look.hind;
    const [u, v] = [x + off, y + off * 0.6 + 4];
    shank(ctx, [u * c - v * s, u * s + v * c - 4], feet[i], i, look, i % 2 ? dark : tone, pal, eye);
  };
  leg(1, 0.3);
  leg(3, 0.3);
  leaning(ctx, lean, () => {
    form(ctx, path(soft, tail), dark, pal, eye, 0.45);
    const body = path(soft, look.body);
    form(ctx, body, tone, pal, eye, 0.55);
    const [x, y] = look.hind;
    within(ctx, body, () => fine(ctx, near, pal, eye, () => {
      // Hatching under the belly and on the rump.
      for (let i = 0; i < 24; i++) {
        ctx.moveTo(x - 1 + i * 0.24, y + 1.1);
        ctx.lineTo(x - 0.66 + i * 0.24, y + 0.5 - 0.5 * speck(i, 3));
      }
      for (let i = 0; i < 7; i++) bend(ctx, [x - 1.1, y + 0.1 - i * 0.2, x - 0.8, y + 0.2 - i * 0.2, x - 0.4 + (i % 3) * 0.12, y + 0.06 - i * 0.18]);
    }));
    if (mane) form(ctx, path(soft, mane), dark, pal, eye, 0.42);
    for (const e of look.ears) form(ctx, path(soft, e), tone, pal, eye, 0.42);
    if (look.horn) form(ctx, path(soft, look.horn), pal.card, pal, eye, 0.42);
    fine(ctx, near, pal, eye, () => {
      const [u, v] = look.eye;
      ctx.moveTo(u + 0.12, v);
      ctx.arc(u, v, 0.12, 0, TAU);
      for (const m of look.marks) bend(ctx, m);
    }, 1.6);
    over?.();
  });
  leg(0);
  leg(2);
}

// The same from afar: a dark shape on four legs.
function beastSign(ctx, name, x, y, q, feet, tone, pal, eye, lean = 0, tail = BEASTS[name].tail) {
  const { body, fore, hind, bones, ears, horn } = BEASTS[name];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(q, q);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = (0.72 * eye.pen) / q;
  ctx.beginPath();
  feet.forEach((foot, i) => {
    const top = i < 2 ? fore : hind;
    trace(ctx, [...top, ...joint(top, foot, bones[i < 2 ? 0 : 1], i < 2 ? 1 : -1), ...foot]);
  });
  ctx.stroke();
  leaning(ctx, lean, () => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    for (const e of [tail, ...ears, body]) soft(ctx, e);
    ctx.lineWidth = (0.9 * eye.pen) / q;
    ctx.stroke();
    if (!eye.broad) ctx.fill();
    if (horn) mark(ctx, horn, pal.card, pal, eye, 0.5 / q);
  });
  ctx.restore();
}

// Somebody who walks, with feet that go `long` to either side.
function stride(t, long, rest = {}) {
  const [near, far] = [pace(t, long, 0.7), pace(t + 0.5, long, 0.7)];
  return {
    hip: [0, -2.86 - 0.1 * Math.cos(2 * TAU * (t - 0.3))], tilt: 0.07, nod: 0,
    feet: [[near[0] - 0.1, near[1]], [far[0] + 0.1, far[1] - 0.06]],
    hands: [[0.1 - 0.75 * (near[0] / long), -3.2], [1.5, -4]],
    ...rest,
  };
}

// A staff goes down with the near foot and stays where it is until the next step. Gives the
// hand that holds it, its foot and its top.
function staffed(t, long) {
  const [x, y] = pace(t, long, 0.9);
  const [foot, hand] = [[2.1 + x, y], [1.85 + 0.4 * x, -4.2 + 0.4 * y]];
  return { hand, foot, top: [mix(foot[0], hand[0], 1.76), mix(foot[1], hand[1], 1.76)] };
}

// Hats that only travellers wear, and where they sit on the head of somebody in this pose.
const COVERS = {
  broad: [
    [[-0.78, -0.4, -0.78, -0.4, -0.66, -1.2, 0, -1.5, 0.62, -1.15, 0.76, -0.36, 0.76, -0.36], [[-0.74, -0.62, 0, -0.74, 0.74, -0.58]]],
    [[-1.9, -0.1, -1.0, -0.56, 0, -0.66, 1.0, -0.5, 1.95, 0.02, 1.0, -0.14, 0, -0.24, -1.0, -0.2], [[-1.4, -0.26, 0, -0.44, 1.4, -0.16]]],
  ],
  turban: [
    [[-0.3, -0.6, -0.9, -0.2, -1.4, 0.7, -1.1, 1.2, -0.7, 0.7, -0.4, 0], [[-0.6, -0.1, -0.9, 0.4, -1.0, 0.8]]],
    [[-0.86, -0.3, -0.98, -0.9, -0.4, -1.46, 0.36, -1.4, 0.9, -0.86, 0.78, -0.34, 0, -0.2], [[-0.86, -0.4, -0.1, -1.0, 0.5, -1.36], [-0.6, -0.26, 0.2, -0.7, 0.84, -0.9], [-0.9, -0.8, -0.4, -1.0, 0, -1.42]]],
  ],
  tall: [
    [[-0.66, -0.4, -0.66, -0.4, -0.76, -1.9, -0.76, -1.9, 0, -2.1, 0.74, -1.9, 0.74, -1.9, 0.64, -0.4, 0.64, -0.4], [[-0.66, -0.7, 0, -0.84, 0.64, -0.7], [0.4, -1.8, 0.4, -0.8], [0.56, -1.8, 0.54, -0.8]]],
    [[-1.3, -0.42, -0.6, -0.6, 0, -0.64, 0.6, -0.58, 1.4, -0.3, 0.6, -0.26, 0, -0.3, -0.6, -0.3], []],
  ],
};
function cover(ctx, name, { hip: [x, y], tilt, nod }, tone, pal, eye, look) {
  ctx.save();
  ctx.translate(x + 2.76 * Math.sin(tilt), y - 2.76 * Math.cos(tilt));
  ctx.rotate(tilt * 0.5 + nod);
  if (look === 'back') ctx.scale(-1, 1);
  parts(ctx, COVERS[name].map(([line, marks]) => [tone, line, marks]), '', pal, eye, { size: 1.6, from: 5, width: 0.42 });
  ctx.restore();
}

// A plain shape of a sign. Its rim does not need to be filled, as the sign comes on top.
function mark(ctx, line, tone, pal, eye, width = 0.75) {
  ctx.fillStyle = tone;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = width * eye.pen;
  ctx.beginPath();
  soft(ctx, line);
  if (!eye.broad) ctx.fill();
  ctx.stroke();
}

// A box as such a shape.
const pane = (x, y, w, h) => [x, y, x, y, x + w, y, x + w, y, x + w, y + h, x + w, y + h, x, y + h, x, y + h];

// Lines of a sign. The thin ones are within it, and do not matter to its rim.
function strokes(ctx, lines, pal, eye, width = 0.5) {
  if (eye.broad && width < 0.5) return;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = width * eye.pen;
  ctx.beginPath();
  for (const l of lines) bend(ctx, l);
  ctx.stroke();
}

// The eyes of a sign, around [x, y], which are smaller up close.
function eyes(ctx, x, y, look, pal, eye) {
  if (!look || eye.broad) return;
  const k = mix(1, 0.45, eye.near);
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const off of look === 'us' ? [-0.5, 0.5] : [-0.7]) round(x + off * k, y, 0.27 * k, 0.36 * k)(ctx);
  ctx.fill();
}

// The head of a sign. It has no eyes until somebody looks around, and then it turns to the
// light and is a little larger.
function head(ctx, x, y, look, pal, eye) {
  const r = look ? 1.3 : 0.98;
  mark(ctx, [x - r, y, x, y - r, x + r, y, x, y + r], pal.card, pal, eye, look ? 0.5 : 0.6);
  eyes(ctx, x, y, look, pal, eye);
}

// Somebody on foot from afar, a little larger than up close, where he is `q` large.
function walker(ctx, x, y, q, t, long, tone, pal, eye, { hat = pal.soft, staff = false, look } = {}) {
  ctx.save();
  ctx.translate(x, y);
  const k = mix(1, q, eye.near);
  ctx.scale(k, k);
  const [near, far] = [pace(t, long, 0.7), pace(t + 0.5, long, 0.7)];
  const legs = [near, far].map(([a, b]) => [0, -2.8, a * 0.5 + 0.35, -1.5 + b * 0.6, a, b]);
  strokes(ctx, staff ? [...legs, [2.3 + near[0], near[1], 1.5 - 0.3 * near[0], -7.2]] : legs, pal, eye, 0.72);
  mark(ctx, [-1.15, -1.7, -1.15, -1.7, -0.95, -4, -0.2, -5.2, 0.7, -5, 1.1, -3.6, 1.3, -1.8, 1.3, -1.8], tone, pal, eye, 0.72);
  head(ctx, 0.3, -5.6, look, pal, eye);
  if (look) ctx.translate(0, -0.55);
  mark(ctx, [-1.6, -5.9, -0.7, -6.5, 0.3, -7.6, 1.2, -6.5, 2.2, -5.9, 0.3, -6.2], hat, pal, eye, 0.6);
  ctx.restore();
}

// A wheel from afar.
function rim(ctx, kind, x, y, r, clock, pal, eye) {
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.card;
  ctx.lineWidth = 0.66 * eye.pen;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  const turn = (clock * SPEEDS[kind]) / r;
  strokes(ctx, [turn, turn + TAU / 4].map((a) => [x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r]), pal, eye, 0.34);
}

// And up close.
function roll(ctx, eye, kind, x, y, r, clock, pal, way) {
  const turn = step((clock * SPEEDS[kind] * 8) / (r * TAU), 6) / 8;
  put(ctx, eye, `rim ${r} ${turn.toFixed(3)} ${pal.ink}`, way * x, y, [-r - 0.6, -r - 0.6, r + 0.6, r + 0.6], (pen) => wheel(pen, 0, 0, r, turn * TAU, eye.see(7, 14, 22), pal, eye), way);
}

// No road is quite even.
const jolt = (clock, fast = 1) => 0.16 * Math.sin(clock * 9 * fast) * Math.sin(clock * 3.1 * fast);

// Reins and ropes are drawn anew each time.
function cords(ctx, eye, way, pal, lines, width = 1.5) {
  ctx.save();
  ctx.scale(way, 1);
  fine(ctx, eye.near, pal, eye, () => {
    for (const l of lines) bend(ctx, l);
  }, width);
  ctx.restore();
}

// A covered wagon with its load, a driver and a horse.
function wagon(ctx, t, look, pal, eye) {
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
  man(ctx, { look, hat: 'cap', beard: 'soft', coat: 'red', cloth: pal.soft, sleeves: 'card', elbow: [-1, -1] }, { hip: [0.2, -5.6 + 0.08 * Math.sin(t * TAU * 2)], tilt: 0.1, nod: 0.04, feet: [[2.1, -3], [2.5, -3.2]], hands: [[1.9, -6.7], [2.2, -6.9]] }, pal.red, pal, small);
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

function covered(ctx, clock, { seed, look }, pal, eye, way) {
  const t = step(clock);
  put(ctx, eye, `cart ${t} ${look} ${pal.ink}`, 0, 0, [-9, -9, 14, 3], (pen) => wagon(pen, t, look, pal, eye), way);
}

function coveredSign(ctx, clock, { seed, look }, pal, eye) {
  strokes(ctx, [[1, -1.4, 8, -2.4]], pal, eye, 0.7);
  beastSign(ctx, 'horse', 8.2, 1.3, 0.72, steps('horse', clock, reach('cart', 1, 0.72), 1.1), pal.soft, pal, eye, 0.06 * Math.sin(clock * 2 * TAU));
  ctx.save();
  ctx.translate(0, jolt(clock));
  mark(ctx, [1.3, -2, 1.3, -2, 1.5, -4.6, 2.9, -4.6, 3.6, -2.6, 3.6, -2], pal.red, pal, eye, 0.6);
  head(ctx, 2.3, -5.6, look, pal, eye);
  mark(ctx, [-7, -1.6, -7, -1.6, -7.2, -6.4, -5, -7.6, -2.6, -7.3, 0, -7.6, 1.9, -6.2, 1.4, -1.6, 1.4, -1.6], pal.card, pal, eye);
  strokes(ctx, [[-4.4, -7.2, -4.8, -4.6, -4.4, -2], [-1.5, -7.2, -1.9, -4.6, -1.5, -2]], pal, eye, 0.42);
  mark(ctx, [-7.4, -1.9, -7.4, -1.9, 2.6, -1.9, 2.6, -1.9, 2.6, -0.8, 2.6, -0.8, -7.4, -0.8, -7.4, -0.8], pal.soft, pal, eye, 0.55);
  ctx.restore();
  for (const x of [-4.4, 0.6]) rim(ctx, 'cart', x, -0.4, 1.7, clock, pal, eye);
}

// A high load of hay on a wagon, drawn by an ox. The farmer walks beside it.
const straw = (pal) => between(between(pal.road, pal.soft, 0.6), pal.card, 0.74);
const HAY = [-9.6, -2.3, -9.6, -2.3, -10.6, -3.6, -12.2, -5.6, -12.6, -8, -11.6, -9.6, -8.6, -10.3, -5, -11, -1.6, -10.6, 1.4, -10, 3.4, -8.8, 4.2, -6.8, 3.2, -4.6, 1.8, -2.3, 1.8, -2.3, -3.6, -2.0];
function stack(ctx, pal, eye) {
  const near = eye.see(7, 14, 22);
  parts(ctx, [
    ['', [[1.6, -1.3, 4.6, -1.7, 8, -2.3]]],
    ['pale', pane(-10.8, -1.9, 13.2, 0.9), [[-10.6, -1.5, 2.3, -1.5], [-8.8, -1.9, -8.8, -1], [-5, -1.9, -5, -1], [-1.4, -1.9, -1.4, -1]]],
  ], '', pal, eye, { size: 7, width: 0.5 });
  const load = path(soft, HAY);
  form(ctx, load, straw(pal), pal, eye, 0.6);
  within(ctx, load, () => {
    ctx.fillStyle = pal.shade;
    for (const [x, y] of [[0, 0], [1.5, 1.2]]) {
      ctx.beginPath();
      soft(ctx, [-13, -4 + y, -7, -3.9 + y, -2, -4.2 + y, 0.4 + x, -5.6, 2 + x, -9, 1.4 + x, -12, 6, -12, 6, -2, -13, -1]);
      ctx.fill();
    }
    fine(ctx, near, pal, eye, () => {
      // Stalks lie in tufts, and more of them where it is in shade.
      for (let j = 0; j < 40; j++) {
        const [u, v] = [(j * 0.618) % 1, speck(j, 2)];
        const [x, y] = [-12.4 + 16.4 * u, -10.6 + 7.2 * v];
        const fall = (x + 4.2) * 0.06 + (speck(j, 5) - 0.5) * 1.1;
        for (let i = 0; i < 2 + 3 * u + 2 * v; i++) {
          const long = 0.8 + 0.9 * speck(i, j);
          const from = x + i * 0.2;
          bend(ctx, [from, y + 0.3 * speck(j, i), from + fall * 0.3, y + long * 0.6, from + fall + (i - 2) * 0.1, y + long]);
        }
      }
      for (let i = 0; i < 46; i++) {
        const x = 2.4 - i * 0.26;
        bend(ctx, [x, -2, x + 0.1, -2.7, x - 0.2, -2.9 - 0.9 * speck(i, 4)]);
      }
    }, 0.9);
    // Two ropes over it.
    fine(ctx, near, pal, eye, () => {
      for (const x of [-7.6, -0.6]) bend(ctx, [x + 0.3, -11.4, x - 0.7, -7, x, -2]);
    }, 2.6);
  });
  fine(ctx, near, pal, eye, () => {
    // Loose ends stand out all around, and hang down between the wheels.
    for (let i = 4; i < HAY.length - 4; i += 2) for (let j = 0; j < 6; j++) {
      const [x, y] = [mix(HAY[i], HAY[i + 2], j / 6) * 0.99, mix(HAY[i + 1], HAY[i + 3], j / 6) * 0.99];
      bend(ctx, [x, y, x + (x + 4.2) * 0.04, y + 0.1, x + (x + 4.2) * 0.06 + (speck(i, j) - 0.5) * 0.9, y + (y < -9 ? 0.1 : 0.9) * (0.4 + speck(j, i))]);
    }
    for (let i = 0; i < 24; i++) bend(ctx, [-9.4 + i * 0.48, -2.1, -9.5 + i * 0.48, -1.6, -9.5 + i * 0.48 + 0.4 * speck(i, 1), -1.5 + 0.8 * speck(i, 7)]);
  }, 1.2);
  // The fork he will unload it with.
  stick(ctx, [-8.4, -9, -9.4, -11.6], 0.26, pal, eye);
  fine(ctx, near, pal, eye, () => {
    for (const x of [-0.5, 0, 0.5]) bend(ctx, [-9.4, -11.5, -9.5 + x, -11.9, -9.8 + x, -12.7]);
  }, 2.4);
}

const [OX, FARMER] = [1.5, 1.05]; // seconds for two steps
function hay(ctx, clock, { seed, look }, pal, eye, way) {
  const [ox, farmer] = [step(clock / OX), step(clock / FARMER + 0.3)];
  put(ctx, eye, `hay shade ${pal.ink}`, 0, 1.2, [-14, -2, 15, 3], (pen) => {
    shadow(pen, -5, 0, 12, pal, eye);
    shadow(pen, 8, 0.1, 6, pal, eye);
  }, way);
  for (const x of [-8, -0.8]) roll(ctx, eye, 'hay', x, -0.5, 1.7, clock, pal, way);
  put(ctx, eye, `hay ${pal.ink}`, 0, jolt(clock, 0.6), [-14, -13.4, 9, 1], (pen) => stack(pen, pal, eye), way);
  put(ctx, eye, `ox ${ox} ${pal.ink}`, way * 8.4, 1.2, [-4.6, -6.4, 5.4, 0.6], (pen) => smaller(pen, 0, 0, 0.8, eye, (e) => beast(pen, 'ox', steps('ox', ox, reach('hay', OX, 0.8), 0.8), between(pal.soft, pal.card, 0.36), pal, e, {
    lean: 0.016 * Math.sin(ox * 2 * TAU),
    over: () => {
      // The yoke on its neck.
      form(pen, path(soft, [2.3, -6.5, 3.1, -6.3, 3.2, -5.4, 2.9, -3.0, 2.5, -3.0, 2.6, -5.2]), pal.card, pal, e, 0.45);
      fine(pen, 1, pal, e, () => bend(pen, [2.7, -4, 0, -3.9, -3.4, -3.6]), 2.4);
    },
  })), way);
  put(ctx, eye, `farmer ${farmer} ${look} ${pal.ink}`, way * 3.8, 2.3, [-2, -7.6, 5.4, 1], (pen) => smaller(pen, 0, 0, 0.76, eye, (e) => {
    shadow(pen, 0.2, 0.1, 3, pal, e);
    const pose = stride(farmer, reach('hay', FARMER, 0.76));
    pose.hands[1] = [1.9, -4.3];
    man(pen, { look, hat: 'bare', coat: 'river', sleeves: 'card', hold: (c, [x, y]) => stick(c, [x - 0.8, y + 0.7, x + 4, y - 2.9], 0.2, pal, e) }, pose, '', pal, e);
    cover(pen, 'broad', pose, straw(pal), pal, e, look);
  }), way);
}

function haySign(ctx, clock, { seed, look }, pal, eye) {
  strokes(ctx, [[1, -1.4, 7, -2.6]], pal, eye, 0.7);
  for (const x of [-8, -0.8]) rim(ctx, 'hay', x, -0.5, 1.8, clock, pal, eye);
  ctx.save();
  ctx.translate(0, jolt(clock, 0.6));
  mark(ctx, HAY, straw(pal), pal, eye);
  strokes(ctx, [[-10.4, -8.6, -10.9, -6.8], [-7.4, -9.2, -7.9, -7], [-4.4, -9.6, -4.3, -7.6], [-1.4, -9.2, -0.9, -7.2], [1.8, -8.6, 2.4, -6.6], [-9.2, -5.8, -9.2, -3.8], [-6, -5.8, -6.2, -3.4], [-2.8, -6, -2.6, -3.6], [0.4, -5.6, 0.5, -3.6], [-11.9, -6.8, -13.1, -5.4], [3.6, -6.2, 4.7, -4.8], [-6.6, -10.4, -7.4, -11.4], [-1, -10.4, -0.4, -11.4]], pal, eye, 0.45);
  ctx.restore();
  beastSign(ctx, 'ox', 8.6, 1.2, 0.84, steps('ox', clock / OX, reach('hay', OX, 0.84), 0.9), pal.soft, pal, eye);
  strokes(ctx, [[5, -1.4, 8.8, -5.4]], pal, eye, 0.5);
  walker(ctx, 3.8, 2.3, 0.76, clock / FARMER + 0.3, reach('hay', FARMER, 1), pal.river, pal, eye, { hat: straw(pal), look });
}

// A closed coach on its springs, with two horses in a trot.
const CAB = [-8.6, -8.5, -8.6, -8.5, -0.7, -8.5, -0.7, -8.5, -0.6, -5.6, -1.6, -3.4, -3.2, -2.5, -6.2, -2.5, -7.9, -3.3, -8.9, -5.6];
function coachwork(ctx, hat, inside, outside, pal, eye) {
  const near = eye.see(7, 14, 22);
  parts(ctx, [
    // The beam below, the springs, and the pole to the horses.
    ['', [[-9.6, -2.2, -7.6, -1.5, -4, -1.3, 0.6, -1.4, 4, -1.7, 8, -2.4], [-9.4, -2, -10.4, -3.4, -10, -5, -8.8, -4.6], [-0.2, -1.5, 0.5, -2.6, 0.1, -4, -0.8, -4.4]]],
    ['pale', pane(-11.4, -4.3, 2.5, 2), [[-11.3, -3.7, -9, -3.7], [-10.8, -4.2, -10.8, -2.4], [-9.6, -4.2, -9.6, -2.4]]],
    // The seat of the coachman and the board for his feet.
    ['soft', [-0.8, -5.1, -0.8, -5.1, 1.5, -5.1, 1.5, -5.1, 1.7, -3.6, 1.0, -2.2, 0.2, -2.0, -1, -2.6], [[-0.4, -4.7, 1.4, -4.7]]],
    ['pale', [0.4, -2.5, 0.4, -2.5, 2.3, -2.6, 3.1, -3.9, 3.1, -3.9, 3.4, -3.8, 3.4, -3.8, 2.6, -2.1, 0.4, -2.0, 0.4, -2.0]],
    // Trunks on the roof.
    ['pale', pane(-7.6, -10.8, 3, 1.9), [[-7.5, -10.2, -4.7, -10.2], [-6.9, -10.8, -6.9, -9], [-5.3, -10.8, -5.3, -9]]],
    ['card', [-4.4, -9, -4.6, -9.9, -3.8, -10.4, -2.5, -10.3, -1.9, -9.6, -2.1, -9], [[-3.8, -10.2, -3.6, -9.2], [-2.8, -10.2, -2.8, -9.2]]],
  ], '', pal, eye, { size: 7, width: 0.5 });
  const cab = path(soft, CAB);
  form(ctx, cab, pal.red, pal, eye, 0.6);
  within(ctx, cab, () => {
    fine(ctx, near, pal, eye, () => {
      for (let i = 0; i < 30; i++) {
        ctx.moveTo(-8.6 + i * 0.27, -2.2);
        ctx.lineTo(-8.3 + i * 0.27, -3.1 - 0.7 * speck(i, 2));
      }
    });
    // Gilded edges, and a sign on the door.
    fine(ctx, near, { ink: pal.card }, eye, () => {
      bend(ctx, [-9, -5.2, -5, -5.1, 0, -5.2]);
      for (const x of [-6, -3.4]) bend(ctx, [x, -8.5, x, -2.4]);
      bend(ctx, [-5.0, -4.2, -4.7, -4.7, -4.4, -4.2, -4.7, -3.6, -5.0, -4.2]);
    }, 1.8);
  });
  parts(ctx, [[-5.7, 2, 2.3], [-8.2, 1.6, 1.9], [-2.9, 1.6, 1.9]].map(([x, w, h]) => ['ink', pane(x, -7.9, w, h)]), '', pal, eye, { size: 4, width: 0.4 });
  // Somebody looks out of the window, between curtains.
  within(ctx, path((p) => p.rect(-5.7, -7.9, 2, 2.3)), () => {
    smaller(ctx, -4.6, -6.3, 0.72, eye, (e) => {
      form(ctx, path(soft, [-1.2, 1.2, -0.8, 0.5, 0.6, 0.5, 1.2, 1.2]), pal.river, pal, e, 0.4);
      face(ctx, { look: inside, hat, cloth: pal.river }, pal.river, pal, e);
    });
    for (const side of [-1, 1]) form(ctx, path(soft, [1.1, -8.1, 0.3, -8.1, 0.8, -7, 1.1, -6.2].map((v, i) => (i % 2 ? v : -4.7 + side * v))), pal.card, pal, eye, 0.3);
  });
  parts(ctx, [
    ['soft', [-9.3, -8.3, -9.3, -8.3, -8.6, -9, -6, -9.3, -3.2, -9.3, -0.8, -9, -0.1, -8.3, -0.1, -8.3], [[-8.6, -8.6, -4.6, -8.9, -0.8, -8.6]]],
    // A lamp.
    ['card', [-0.6, -7.2, -0.6, -7.2, 0.1, -7.2, 0.1, -7.2, 0, -6, 0, -6, -0.5, -6, -0.5, -6], [[-0.3, -7.2, -0.3, -7.8]]],
  ], '', pal, eye, { size: 7, width: 0.5 });
  smaller(ctx, 0.4, -1.5, 0.72, eye, (e) => {
    const pose = { hip: [0, -5.1], tilt: 0.06, nod: 0.02, feet: [[2.5, -2.2], [3.0, -2.3]], hands: [[2.0, -6.2], [1.9, -7.4]] };
    man(ctx, { look: outside, hat: 'bare', hose: 'card', elbow: [-1, 1], sleeves: 'soft', coat: 'soft', hold: (c, [x, y]) => stick(c, [x - 0.3, y + 0.8, x + 1.5, y - 4.6], 0.18, pal, e) }, pose, '', pal, e);
    cover(ctx, 'tall', pose, 'soft', pal, e, outside);
  });
}

// The lash of his whip hangs down, and every few seconds it cracks.
function lash(clock, y) {
  const t = part(clock / 3.2);
  const crack = t < 0.16 ? Math.sin((t / 0.16) * Math.PI) : 0;
  const sway = Math.sin(clock * 2.4) * 0.5;
  return [2.9, y, 4.6 + 1.8 * crack, y - 1.3 - 0.8 * crack, 6.4 + sway + 3 * crack, y + 0.1 - 1.4 * crack, 7 + sway + 4.6 * crack, y + 2.1 - 0.6 * crack];
}
// Either the one at the window looks, or the one with the whip.
const riding = (seed, look) => (speck(seed, 31) < 0.5 ? [look] : [undefined, look]);
const TROTS = 0.62;
const trot = (t, q) => steps('horse', t, reach('coach', TROTS, q), 1.7, TROT);
const rise = (t) => -0.3 * Math.abs(Math.sin(TAU * (t - 0.05)));

function coach(ctx, clock, { seed, look }, pal, eye, way) {
  put(ctx, eye, `coach shade ${pal.ink}`, 0, 1.2, [-14, -2, 17, 3], (pen) => {
    shadow(pen, -5, 0, 11, pal, eye);
    shadow(pen, 8.6, 0, 7, pal, eye);
  }, way);
  for (const [dx, dy, off] of [[2.3, -0.7, 0.14], [0, 0, 0]]) {
    const t = step(clock / TROTS + off);
    put(ctx, eye, `trot ${t} ${dy} ${pal.ink}`, way * (8 + dx), 1.2 + dy, [-4, -7.4, 4.2, 0.6], (pen) => smaller(pen, 0, 0, 0.68, eye, (e) => {
      const up = rise(t);
      pen.translate(0, up);
      beast(pen, 'horse', trot(t, 0.68).map(([x, y]) => [x, y - up]), between(pal.soft, pal.card, dy ? 0.14 : 0.66), pal, e, {
        over: () => fine(pen, 1, pal, e, () => {
          for (const l of [[1.6, -5.8, 2.6, -4.8, 2.4, -3.5], [2.0, -5.9, 2.9, -4.9, 2.7, -3.9], [2.6, -4.4, 0, -4.4, -3.4, -4.3], [-0.9, -5.5, -1.1, -4, -0.9, -3.2], [3.6, -8.5, 4.1, -7.2, 4.2, -6.2], [4.1, -7.0, 4.8, -7.1]]) bend(pen, l);
        }, 2.4),
      });
    }), way);
  }
  const lift = jolt(clock, 1.5);
  const hat = speck(seed, 3) < 0.5 ? 'bare' : 'hood';
  const [inside, outside] = riding(seed, look);
  put(ctx, eye, `coach ${hat} ${inside} ${outside} ${pal.ink}`, 0, lift, [-12.2, -12.2, 9, 1.4], (pen) => coachwork(pen, hat, inside, outside, pal, eye), way);
  for (const [x, r] of [[-7.6, 2.1], [0.6, 1.6]]) roll(ctx, eye, 'coach', x, 1.2 - r, r, clock, pal, way);
  const bit = 1.2 + 0.68 * (rise(clock / TROTS) - 6);
  cords(ctx, eye, way, pal, [[1.9, -5.9 + lift, 6, -4.6, 11.2, bit], [1.9, -5.9 + lift, 6.6, -5.2, 13.5, bit - 0.8], lash(clock, -10.1 + lift)]);
}

function coachSign(ctx, clock, { seed, look }, pal, eye) {
  const t = clock / TROTS;
  strokes(ctx, [[0, -1.6, 8, -2.6]], pal, eye, 0.7);
  for (const [dx, dy, off, tone] of [[2.3, -0.9, 0.14, pal.soft], [0, 0, 0, between(pal.soft, pal.card, 0.4)]]) beastSign(ctx, 'horse', 8.1 + dx, 1.2 + dy + rise(t + off), 0.72, trot(t + off, 0.72), tone, pal, eye);
  ctx.save();
  ctx.translate(0, jolt(clock, 1.5) * 1.6);
  mark(ctx, pane(-7.2, -10.6, 3.8, 2), pal.soft, pal, eye, 0.6);
  mark(ctx, CAB, pal.red, pal, eye);
  ctx.fillStyle = pal.card;
  for (const [x, w] of [[-7.9, 1.6], [-5.5, 1.7], [-3, 1.5]]) ctx.fillRect(x, -7.4, w, 2);
  strokes(ctx, [[-9.3, -8.5, -0.1, -8.5]], pal, eye, 1);
  // The coachman.
  mark(ctx, [-0.3, -3.2, -0.3, -3.2, 0, -6.6, 1.5, -6.6, 2.2, -4.6, 3, -3.1, 3, -3.1], pal.soft, pal, eye, 0.65);
  mark(ctx, [0.1, -7.2, 0.9, -6.6, 1.6, -7.4, 1.6, -9.4, 1.6, -9.4, 0, -9.4, 0, -9.4], pal.card, pal, eye, 0.6);
  const [inside, outside] = riding(seed, look);
  if (outside) head(ctx, 0.85, -7.6, outside, pal, eye);
  eyes(ctx, -4.65, -6.3, inside, pal, eye);
  strokes(ctx, [[1.6, -5.8, 2.9, -10.1], lash(clock, -10.1)], pal, eye, 0.42);
  ctx.restore();
  for (const [x, r] of [[-7.6, 2.2], [0.6, 1.7]]) rim(ctx, 'coach', x, 1.2 - r, r, clock, pal, eye);
}

// Two or three mules with their loads, and whoever leads them.
const [MULE, GUIDE] = [1.35, 1.05];
const BACKS = [5.4, -2.4, -10.2];
function train(seed) {
  const [many, first] = [speck(seed, 11) < 0.6 ? 3 : 2, Math.floor(speck(seed, 12) * 6)];
  const off = many === 3 ? 0 : -3.6;
  return { guide: 12 + off, list: BACKS.slice(0, many).map((x, i) => ({ x: x + off, off: i * 0.37, kind: (i + first) % 2 ? 'bales' : 'baskets', coat: (i + first) % 3 ? 'pale' : 'soft' })).reverse() };
}
const LOADS = {
  baskets: [
    ['cloth', [-1.9, -5.5, -1.9, -5.5, 1.3, -5.6, 1.3, -5.6, 1.2, -4.6, 1.2, -4.6, -1.8, -4.4, -1.8, -4.4]],
    ['card', [-1.4, -5.6, -1.7, -6.7, -0.8, -7.5, 0.2, -7.3, 1.0, -6.6, 0.9, -5.6], [[-1.2, -6.4, -0.3, -6.1, 0.8, -6.4], [-0.4, -7.3, -0.2, -6.4, -0.4, -5.7]]],
    ['pale', [-2.0, -5.1, -2.0, -5.1, 1.2, -5.1, 1.2, -5.1, 0.9, -2.9, 0.9, -2.9, -0.4, -2.6, -1.7, -2.9, -1.7, -2.9], [[-1.9, -4.5, -0.4, -4.3, 1.1, -4.5], [-1.85, -3.9, -0.4, -3.7, 1.05, -3.9], [-1.8, -3.3, -0.4, -3.1, 1, -3.3], [-1.4, -5, -1.2, -2.8], [-0.7, -5, -0.6, -2.7], [0, -5, 0, -2.7], [0.6, -5, 0.5, -2.8]]],
  ],
  bales: [
    ['cloth', [-2.1, -5.4, -2.1, -5.4, 1.4, -5.6, 1.4, -5.6, 1.4, -4.2, 1.4, -4.2, -2.1, -4.0, -2.1, -4.0]],
    ['pale', [-1.7, -5.6, -1.9, -6.4, -1.2, -7.2, 0.6, -7.3, 1.3, -6.5, 1.1, -5.7], [[-1.0, -7.1, -1.1, -5.7], [0.4, -7.2, 0.5, -5.7]]],
    ['card', [-2.2, -3.0, -2.5, -4.6, -1.9, -5.7, 0.6, -5.8, 1.4, -4.8, 1.3, -3.2, 0.2, -2.7, -1.4, -2.6], [[-1.3, -5.6, -1.5, -4.2, -1.2, -2.7], [0.3, -5.7, 0.5, -4.2, 0.3, -2.8], [-2.3, -4.2, -0.4, -4.0, 1.3, -4.2]]],
  ],
};
function mule(ctx, kind, coat, t, pal, eye) {
  const { ear: [x, y] } = horse(ctx, { coat, bow: 0.34 + 0.05 * Math.sin(t * 2 * TAU), gait: t }, pal.red, pal, eye);
  parts(ctx, [0.5, 0].map((a) => [coat, [x - 0.2 + a, y + 0.3, x - 1.0 + a, y - 0.9, x - 0.9 + a, y - 2.0, x - 0.3 + a, y - 1.4, x + 0.4 + a, y], [[x - 0.1 + a, y, x - 0.5 + a, y - 0.7, x - 0.7 + a, y - 1.4]]]), '', pal, eye, { size: 2, width: 0.42 });
  ctx.translate(0, 0.1 * Math.sin(t * 2 * TAU));
  parts(ctx, LOADS[kind], pal.red, pal, eye, { size: 3 });
}

function mules(ctx, clock, { seed, look }, pal, eye, way) {
  const { guide, list } = train(seed);
  for (const { x, off, kind, coat } of list) {
    const t = step(clock / MULE + off);
    put(ctx, eye, `mule ${kind} ${coat} ${t} ${pal.ink}`, way * x, 1.2, [-3.6, -7.2, 5, 1.2], (pen) => {
      shadow(pen, 0, 0, 4.6, pal, eye);
      smaller(pen, 0, 0, 0.7, eye, (e) => mule(pen, kind, coat, t, pal, e));
    }, way);
  }
  const t = step(clock / GUIDE);
  put(ctx, eye, `guide ${t} ${look} ${pal.ink}`, way * guide, 1.2, [-2.4, -7.2, 4, 1], (pen) => smaller(pen, 0, 0, 0.84, eye, (e) => {
    shadow(pen, 0.2, 0.1, 3, pal, e);
    const long = reach('mules', GUIDE, 0.84);
    const { hand, foot, top } = staffed(t, long);
    const pose = stride(t, long, { tilt: 0.12, hands: [[-1.3, -3.6], hand] });
    man(pen, { look, hat: 'bare', beard: 'soft', coat: 'red', sleeves: 'card', hold: (c) => stick(c, [...foot, ...top], 0.22, pal, e), elbow: [1, -1] }, pose, '', pal, e);
    cover(pen, 'broad', pose, 'soft', pal, e, look);
  }), way);
  // One rope from each to the next.
  cords(ctx, eye, way, pal, list.map(({ x }, i) => {
    const [a, b] = [x + 3.5, i < list.length - 1 ? list[i + 1].x - 2 : guide - 1.1];
    return [a, -2.2, (a + b) / 2, -1.2, b, -2.1];
  }), 1.8);
}

function mulesSign(ctx, clock, { seed, look }, pal, eye) {
  const { guide, list } = train(seed);
  for (const { x, off, kind } of list) {
    beastSign(ctx, 'horse', x, 1.2, 0.72, steps('horse', clock / MULE + off, reach('mules', MULE, 0.72), 1), pal.soft, pal, eye, 0.1);
    mark(ctx, [x - 2.2, -1, x - 2.5, -3, x - 1.4, -4.9, x + 0.4, -4.8, x + 1.3, -3, x + 0.9, -1], kind === 'bales' ? pal.card : straw(pal), pal, eye, 0.6);
    strokes(ctx, [[x - 2.2, -2.6, x + 1.2, -2.6]], pal, eye, 0.4);
  }
  walker(ctx, guide, 1.2, 0.84, clock / GUIDE, reach('mules', GUIDE, 1), pal.red, pal, eye, { staff: true, look });
}

// Three who walk to some far place, each in a time of his own.
const PILGRIMS = [
  { at: 6.6, long: 1.15, tone: 'soft', hat: 'pale' },
  { at: 0, long: 1.24, tone: 'pale', hat: 'soft', beard: 'grey', lamp: true },
  { at: -6.8, long: 1.07, tone: 'red', hat: 'pale', bundle: true },
];
const toned = (name, pal) => (name === 'pale' ? between(pal.soft, pal.card, 0.5) : pal[name]);
// One of them looks around, and now and then a second one.
const wary = (i, { seed, look }) => (i === Math.floor(speck(seed, 32) * 3) || speck(seed, i + 33) < 0.2 ? look : undefined);
const hours = ({ long }, i, clock, seed) => clock / long + 0.31 * i + speck(seed, 20);

function lantern(ctx, x, y, t, pal, eye) {
  const swing = 0.25 * Math.sin(t * TAU);
  light(ctx, x + 1 + swing, y + 1.4, 3, pal, 0.7);
  fine(ctx, 1, pal, eye, () => bend(ctx, [x, y, x + 0.8, y - 0.3, x + 1 + swing * 0.5, y + 0.5]), 2.4);
  ctx.save();
  ctx.translate(x + 1 + swing, y + 0.5);
  parts(ctx, [['card', pane(-0.5, 0, 1, 1.5), [[0, 0, 0, 1.5], [-0.5, 0.3, 0.5, 0.3]]], ['soft', [-0.7, 0.06, -0.7, 0.06, 0, -0.5, 0.7, 0.06, 0.7, 0.06]]], '', pal, eye, { size: 2, width: 0.4 });
  ctx.restore();
}

function pilgrim(ctx, { tone, hat, beard, lamp, bundle, long }, look, t, pal, eye) {
  shadow(ctx, 0.2, 0.1, 3.2, pal, eye);
  const wide = reach('pilgrims', long, 0.92);
  const { hand, foot, top } = staffed(t, wide);
  const pose = stride(t, wide, { tilt: 0.1 });
  const [hx, hy] = pose.hip;
  const bob = 0.3 * Math.sin(t * 2 * TAU);
  pose.hands[1] = hand;
  if (bundle) {
    // It hangs from a stick over the shoulder.
    pose.hands[0] = [1.3, -4.7];
    stick(ctx, [1.6, -4.5, -2.6, -6.2], 0.2, pal, eye);
    ctx.save();
    ctx.translate(-2.6, -6.2 + bob / 2);
    parts(ctx, [['card', [0, 0, -0.9, 0.6, -1.3, 1.8, -0.4, 2.7, 0.7, 2.4, 0.9, 1.2, 0.3, 0.5], [[0, 0.2, -0.4, 1.2, -0.6, 1.8], [0.1, 0.3, 0.3, 1.2, 0.2, 2]]]], '', pal, eye, { size: 3 });
    ctx.restore();
  }
  const color = toned(tone, pal);
  man(ctx, {
    look, hat: 'bare', beard, sleeves: tone === 'red' ? 'red' : 'soft',
    hold: (c) => {
      stick(c, [...foot, ...top], 0.26, pal, eye);
      if (lamp) lantern(c, ...top, t, pal, eye);
      else form(c, path(round(...top, 0.3)), pal.card, pal, eye, 0.4);
    },
    front: (c) => {
      // A long mantle that falls from the shoulders.
      const mantle = path(soft, [hx + 0.9, hy - 2.1, hx - 0.1, hy - 2.3, hx - 0.9, hy - 1.8, hx - 1.3, hy, hx - 1.9 + bob, hy + 1.9, hx - 1.9 + bob, hy + 1.9, hx - 0.8, hy + 2.1, hx + 0.1 + bob * 0.4, hy + 1.9, hx + 0.1 + bob * 0.4, hy + 1.9, hx + 0.2, hy - 0.4]);
      form(c, mantle, color, pal, eye, 0.5);
      within(c, mantle, () => fine(c, eye.see(6.75, 13, 21), pal, eye, () => {
        for (const x of [-0.9, -0.4, 0]) bend(c, [hx + x * 0.5, hy - 1.7, hx + x, hy, hx + x * 1.5 - 0.1 + bob, hy + 1.9]);
        for (let i = 0; i < 9; i++) bend(c, [hx - 1.9 + i * 0.2, hy + 2, hx - 1.6 + i * 0.2, hy + 1.4 - 0.4 * speck(i, 6)]);
      }, 1.2));
    },
  }, pose, color, pal, eye);
  cover(ctx, 'broad', pose, hat, pal, eye, look);
}

function pilgrims(ctx, clock, { seed, look }, pal, eye, way) {
  PILGRIMS.forEach((who, i) => {
    const t = step(hours(who, i, clock, seed));
    const to = wary(i, { seed, look });
    put(ctx, eye, `pilgrim ${i} ${t} ${to} ${pal.ink}`, way * who.at, 1, [-4.4, -9.6, 7.4, 1], (pen) => smaller(pen, 0, 0, 0.92, eye, (e) => pilgrim(pen, who, to, t, pal, e)), way);
  });
}

function pilgrimsSign(ctx, clock, { seed, look }, pal, eye) {
  PILGRIMS.forEach((who, i) => {
    const t = hours(who, i, clock, seed);
    walker(ctx, who.at, 1, 0.92, t, reach('pilgrims', who.long, 1), toned(who.tone, pal), pal, eye, { staff: true, hat: toned(who.hat, pal), look: wary(i, { seed, look }) });
    const bob = 0.2 * Math.sin(t * 2 * TAU);
    if (who.bundle) mark(ctx, [-9.6, -4.9, -10.2, -3.4, -9.2, -2.3, -7.9, -3, -8, -4.6].map((v, j) => (j % 2 ? v + bob : v)), pal.card, pal, eye, 0.65);
  });
}

// A sheep on its thin legs.
const SHEEP = 0.8;
const FLEECE = Array.from({ length: 22 }, (_, i) => {
  const [a, r] = [(i / 22) * TAU, i % 2 ? 1.14 : 0.94];
  return [-0.3 + Math.cos(a) * 1.9 * r, -2.2 + Math.sin(a) * 1.2 * r];
}).flat();
const MUZZLE = [1.0, -3.2, 1.7, -3.5, 2.4, -3.0, 3.0, -2.2, 2.6, -1.8, 2.0, -2.0, 1.4, -2.3];
const FACE = [0.75, -3.3, 1.5, -3.7, 2.25, -3.3, 2.1, -2.3, 1.85, -1.6, 1.5, -1.45, 1.15, -1.6, 0.9, -2.3]; // from in front
const trotters = (t) => [0.8, 1.15, -1.5, -1.1].map((x, i) => {
  const [a, b] = pace(t + WALK[i], reach('flock', SHEEP, 1), 0.5);
  return [x, -1.4, x + a, b];
});
function sheep(ctx, t, dark, stares, pal, eye) {
  shadow(ctx, 0, 0.1, 2.8, pal, eye);
  for (const l of trotters(t)) stick(ctx, l, 0.16, pal, eye);
  ctx.translate(0, 0.1 * Math.sin(t * 2 * TAU));
  form(ctx, path(soft, FLEECE), dark ? pal.soft : pal.card, pal, eye, 0.5);
  fine(ctx, eye.see(3, 12, 20), pal, eye, () => {
    for (let i = 0; i < 15; i++) {
      const [x, y] = [-1.9 + 3 * speck(i, 3), -3.0 + 1.7 * speck(3, i)];
      bend(ctx, [x, y, x + 0.16, y + 0.24, x + 0.36, y + 0.16, x + 0.3, y - 0.06]);
    }
    for (let i = 0; i < 8; i++) bend(ctx, [-1.4 + i * 0.3, -0.95, -1.2 + i * 0.3, -1.3]);
  }, 1.2);
  if (stares) return parts(ctx, [
    ...[-1, 1].map((side) => [dark ? 'soft' : 'card', [0.5, -3.1, 1.2, -3.3, 1.7, -2.9, 0.9, -2.7].map((v, i) => (i % 2 ? v : 1.5 + side * v))]),
    ['soft', FACE],
    ...[1.12, 1.88].flatMap((x) => [['card', round(x, -2.75, 0.25)], ['ink', round(x, -2.75, 0.05)]]),
  ], '', pal, eye, { size: 3, width: 0.36 });
  ctx.translate(0, 0.1 * Math.sin(t * TAU));
  parts(ctx, [['soft', MUZZLE], [dark ? 'soft' : 'card', [1.3, -3.2, 0.5, -3.1, 0.4, -2.6, 1.2, -2.7]], ['card', round(2.05, -2.75, 0.14)]], '', pal, eye, { size: 3, width: 0.42 });
}

// Where each of the flock is. They do not keep quite in line, and one may be a black one. When
// somebody looks at us it is a sheep in front, and the others walk on.
const FLOCK = [[7.6, -1.3], [3.2, -1.7], [-1.4, -1.2], [9.6, 1.1], [5.2, 1.5], [0.8, 1.2]];
function herd(clock, { seed, look }) {
  const many = speck(seed, 2) < 0.5 ? 5 : 6;
  const black = Math.floor(speck(seed, 5) * 7);
  const one = look === 'us' ? 3 + Math.floor(speck(seed, 34) * (many - 3)) : -1;
  return FLOCK.slice(0, many).map(([x, y], i) => ({ x: x + 0.7 * Math.sin(clock * 0.7 + i * 2.1 + seed), y, t: clock / SHEEP + i * 0.29, dark: i === black, stares: i === one }));
}
// The dog runs up and down beside them, and the shepherd comes last.
const [DOG, SHEPHERD] = [0.6, 1.3];
const dogAt = (clock, seed) => 3.5 + 4.2 * Math.sin(clock * 0.4 + seed);
const scurry = (t) => steps('dog', t, 0.62, 0.6, TROT);

function flock(ctx, clock, { seed, look }, pal, eye, way) {
  for (const { x, y, t, dark, stares } of herd(clock, { seed, look })) {
    const now = step(t, 12);
    put(ctx, eye, `sheep ${now} ${dark} ${stares} ${pal.ink}`, way * x, y, [-3.2, -4.4, 4, 1], (pen) => sheep(pen, now, dark, stares, pal, eye), way);
  }
  const run = step(clock / DOG, 12);
  put(ctx, eye, `dog ${run} ${pal.ink}`, way * dogAt(clock, seed), 4, [-4.4, -4.4, 4.4, 1], (pen) => smaller(pen, 0, 0, 0.86, eye, (e) => {
    shadow(pen, 0, 0.1, 3, pal, e);
    beast(pen, 'dog', scurry(run), between(pal.soft, pal.card, 0.25), pal, e, { lean: 0.07 * Math.sin(2 * TAU * run) });
  }), way);
  const t = step(clock / SHEPHERD);
  const back = look === 'back' ? look : undefined;
  put(ctx, eye, `shepherd ${t} ${back} ${pal.ink}`, way * -7.8, 1, [-2.6, -9.6, 6, 1], (pen) => smaller(pen, 0, 0, 0.9, eye, (e) => {
    shadow(pen, 0.2, 0.1, 3, pal, e);
    const long = reach('flock', SHEPHERD, 0.9);
    const { hand, foot, top: [x, y] } = staffed(t, long);
    const pose = stride(t, long);
    pose.hands[1] = hand;
    const crook = [...foot, ...Array.from({ length: 11 }, (_, i) => [x + 0.66 - 0.7 * Math.cos(i * 0.4), y - 0.2 - 0.8 * Math.sin(i * 0.4)]).flat()];
    man(pen, { look: back, hat: 'hood', beard: 'grey', coat: 'river', cloth: pal.river, sleeves: 'soft', hold: (c) => stick(c, crook, 0.24, pal, e) }, pose, '', pal, e);
  }), way);
}

function flockSign(ctx, clock, { seed, look }, pal, eye) {
  for (const { x, y, t, dark, stares } of herd(clock, { seed, look })) {
    ctx.save();
    ctx.translate(x, y - 0.25 * Math.abs(Math.sin(t * TAU)));
    strokes(ctx, trotters(t), pal, eye, 0.55);
    mark(ctx, [1.7, -2.2, 1.2, -3.5, -0.4, -3.8, -2.1, -3.3, -2.4, -1.9, -1.4, -0.9, 0.6, -0.9], dark ? pal.soft : pal.card, pal, eye, 0.65);
    mark(ctx, stares ? FACE : MUZZLE, pal.ink, pal, eye, 0.1);
    if (stares) eyes(ctx, 1.5, -2.7, 'us', { ink: pal.card }, eye);
    ctx.restore();
  }
  beastSign(ctx, 'dog', dogAt(clock, seed), 4, 0.9, scurry(clock / DOG), pal.soft, pal, eye, 0.08 * Math.sin((2 * TAU * clock) / DOG));
  walker(ctx, -7.8, 1, 0.9, clock / SHEPHERD, reach('flock', SHEPHERD, 1), pal.river, pal, eye, { staff: true, hat: pal.river, look: look === 'back' ? look : undefined });
}

// Three camels on one rope, each with its load, and somebody rides the first.
const STRING = [7.4, -0.9, -9.2];
const CAMEL = 1.7;
const swaying = (i, clock, seed) => clock / CAMEL + i * 0.29 + speck(seed, 4);
const LADEN = [
  ['card', [-1.8, -4.8, -2.2, -5.8, -1.6, -6.7, 0.8, -6.8, 1.4, -5.9, 1.2, -4.9, 0, -4.5], [[-1.1, -6.6, -1.2, -5.6, -1, -4.7], [0.5, -6.7, 0.6, -5.6, 0.4, -4.7], [-2.1, -5.4, 0, -5.2, 1.4, -5.4]]],
  ['pale', [-1.9, -6.5, -2.2, -7.6, -1.4, -8.6, 0.5, -8.7, 1.3, -7.8, 1.1, -6.6], [[-1.1, -8.5, -1.2, -7.5, -1, -6.6], [0.3, -8.6, 0.5, -7.6, 0.3, -6.6]]],
];
const SADDLE = ['soft', [-1.7, -7.1, -1.9, -8.6, -1.4, -8.7, -0.9, -7.9, 0.6, -7.9, 1.1, -8.8, 1.5, -8.6, 1.3, -7.0]];
const RUG = ['red', [-2.0, -6.4, -2.0, -6.4, 1.3, -6.5, 1.3, -6.5, 1.6, -3.9, 1.6, -3.9, -0.4, -3.5, -2.3, -3.9, -2.3, -3.9], [[-2, -5.9, 1.3, -6], [-2.2, -4.3, -0.4, -4.0, 1.5, -4.3]]];
function camel(ctx, t, i, look, pal, eye) {
  const lean = 0.03 * Math.sin(t * TAU);
  beast(ctx, 'camel', steps('camel', t, reach('camels', CAMEL, 0.82), 1.1, SWAY), between(pal.soft, pal.card, [0.56, 0.42, 0.64][i]), pal, eye, {
    lean,
    over: () => {
      parts(ctx, i ? [RUG, ...LADEN] : [RUG, SADDLE], '', pal, eye, { size: 3, width: 0.45 });
      fine(ctx, 1, pal, eye, () => {
        // Tassels on the rug, and the halter.
        for (let k = 0; k < 8; k++) bend(ctx, [-2.1 + k * 0.5, -3.75, -2.15 + k * 0.5 + lean * 4, -3.1]);
        bend(ctx, [5.3, -8.6, 5.9, -8, 5.9, -7.3]);
        bend(ctx, [5.8, -8, 6.5, -8, 6.8, -7.8]);
      }, 2);
      if (i) return;
      const pose = { hip: [-0.1, -4.6], tilt: 0.04 + lean * 2, nod: -lean, feet: [[1.9, -2.5], [2.4, -2.6]], hands: [[1.9, -5.6], [2.0, -5.9]] };
      smaller(ctx, -0.2, -4.0, 0.84, eye, (e) => {
        man(ctx, { look, hat: 'bare', beard: 'soft', coat: 'card', sleeves: 'card', hose: 'card' }, pose, '', pal, e);
        cover(ctx, 'turban', pose, 'card', pal, e, look);
      });
    },
  });
}

function camels(ctx, clock, { seed, look }, pal, eye, way) {
  for (let i = 2; i >= 0; i--) {
    const t = step(swaying(i, clock, seed));
    put(ctx, eye, `camel ${i} ${t} ${i ? '' : look} ${pal.ink}`, way * STRING[i], 1.2, [-4.4, i ? -8 : -12, 7.4, 1.2], (pen) => {
      shadow(pen, 0, 0, 5.4, pal, eye);
      smaller(pen, 0, 0, 0.82, eye, (e) => camel(pen, t, i, look, pal, e));
    }, way);
  }
  cords(ctx, eye, way, pal, [
    ...[1, 2].map((i) => [STRING[i] + 5.4, -4.9, STRING[i] + 5.5, -3.2, STRING[i - 1] - 2.7, -3.5]),
    [STRING[0] + 5.3, -5, STRING[0] + 4, -3.6, STRING[0] + 1.3, -6.5],
  ], 1.8);
}

function camelsSign(ctx, clock, { seed, look }, pal, eye) {
  for (let i = 2; i >= 0; i--) {
    const x = STRING[i];
    const t = swaying(i, clock, seed);
    const lay = (line, tone) => mark(ctx, line.map((v, j) => (j % 2 ? v : x + v)), tone, pal, eye, 0.6);
    beastSign(ctx, 'camel', x, 1.2, 0.84, steps('camel', t, reach('camels', CAMEL, 0.84), 1.1, SWAY), between(pal.soft, pal.card, 0.3), pal, eye, 0.03 * Math.sin(t * TAU));
    lay([-2, -1.9, -2, -1.9, -1.7, -4.6, 1, -4.6, 1.4, -1.9, 1.4, -1.9], pal.red);
    if (i) lay([-1.9, -3.2, -2.1, -4.8, -1.3, -6.8, 0.6, -6.8, 1.3, -4.8, 1, -3.2], pal.card);
    else {
      // The rider.
      lay([-1.3, -4.4, -1.3, -4.4, -1.1, -7.6, 0.6, -7.8, 1.4, -5.6, 1.9, -4.4, 1.9, -4.4], pal.card);
      head(ctx, x + 0.1, -8.7, look, pal, eye);
      lay([-0.8, -9.2, -0.5, -10.4, 0.8, -10.4, 1, -9.2], pal.card);
    }
  }
}

const KINDS = { cart: [coveredSign, covered], hay: [haySign, hay], coach: [coachSign, coach], mules: [mulesSign, mules], pilgrims: [pilgrimsSign, pilgrims], flock: [flockSign, flock], camels: [camelsSign, camels] };

// Draws looking to one side.
function facing(ctx, way, draw) {
  ctx.save();
  ctx.scale(way, 1);
  draw();
  ctx.restore();
}

// From afar the land is full of small things. A sign has a pale rim, to stand out from them:
// it is drawn twice, and the first time broad and without any colors.
const blank = new Map();
function rimmed(pal, eye, draw) {
  if (!blank.has(pal)) blank.set(pal, { ...pal, ...Object.fromEntries(['ink', 'soft', 'card', 'red', 'river', 'road'].map((name) => [name, pal.land])) });
  const wide = Object.create(eye, { pen: { value: 3.4 * eye.pen }, broad: { value: true } });
  draw(blank.get(pal), wide);
  draw(pal, eye);
}

// Anybody on a road: `kind` says who, and `look` where one of them looks.
export function traveller(ctx, x, y, scale, way, clock, pal, { kind = 'cart', seed = 1, look } = {}) {
  const [sign, drawn] = KINDS[kind] ?? KINDS.cart;
  const s = scale * 0.95;
  const eye = sight(s, scale, clock, unit(ctx));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  asSign(ctx, eye.near, () => facing(ctx, way, () => rimmed(pal, eye, (...how) => sign(ctx, clock, { seed, look }, ...how))));
  asDrawn(ctx, eye.near, () => drawn(ctx, clock, { seed, look }, pal, eye, way));
  ctx.restore();
}

// How a horse at full speed moves: how high it is, how it leans, and where its feet are.
// Both behind strike, then both in front. When the last one has left the ground, all of it
// is in the air with the legs gathered under it.
const GALLOP = 0.6;
const leap = (t) => -0.65 - 0.65 * Math.cos(TAU * (t - 0.86));
const pitch = (t) => -0.12 * Math.cos(TAU * (t - 0.14));
const DOWN = 0.26; // how long a foot is on the ground
const STRIKES = [[1.9, 0.46, 0.7, 1.9], [1.9, 0.34, 0.7, 1.7], [-2.5, 0.1, -0.4, 1.4], [-2.5, 0, -0.4, 1.2]];
function gallop(t, q) {
  const long = (SPEEDS.courier * DOWN * GALLOP) / (2 * q);
  const air = -1.1 * Math.max(0, Math.sin((Math.PI * (t - 0.72)) / 0.28));
  return STRIKES.map(([x, late, mid, high]) => {
    const u = part(t - late);
    if (u < DOWN) return [x + mid + long * (1 - (2 * u) / DOWN), 0];
    const v = (u - DOWN) / (1 - DOWN);
    // It swings on behind, and reaches out before it comes down.
    return [x + mid + long * (2 * v * v * (3 - 2 * v) - 1) - 1.1 * Math.sin(TAU * v), air - high * Math.sin(Math.PI * v ** 0.8)];
  });
}

// The tail and the mane fly in waves.
function tailed(t) {
  const at = (u, side) => [-3.2 - 4.4 * u, -5.2 + 0.7 * u * u + side * 0.62 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)) + 0.5 * u * Math.sin(TAU * (t - u * 0.8))];
  return [[0, -0.6], [0.35, -1], [0.7, -0.9], [1, 0], [1, 0], [0.7, 0.7], [0.35, 1], [0, 0.6]].flatMap(([u, side]) => at(u, side));
}
function maned(t) {
  const [a, b, c] = [0, 1, 2].map((i) => 0.3 * Math.sin(TAU * (t - i * 0.27)));
  return [4.6, -8.3, 3.7, -8.9 + a, 2.8, -8.7 + a, 3.0, -8.0, 2.0, -8.3 + b, 1.5, -7.6 + b, 2.1, -7.2, 0.9, -7.2 + c, 0.2, -6.5 + c, 1.3, -6.1, 1.7, -5.8, 2.9, -6.6, 4.1, -7.6];
}

const LARGE = 0.86;
// Where he sits on it, where the pole of his flag ends, and where that is on the page.
const [SEAT, POLE] = [[-0.5, -3.1], [-1.2, -12.9]];
function poleTop(t) {
  const [c, s] = [Math.cos(pitch(t) * 0.5), Math.sin(pitch(t) * 0.5)];
  const [x, y] = [POLE[0], POLE[1] + 0.6];
  return [LARGE * (SEAT[0] + x * c - y * s), LARGE * (SEAT[1] + x * s + y * c + leap(t))];
}

function gallant(ctx, t, look, color, pal, eye) {
  const [lift, lean] = [leap(t), pitch(t)];
  ctx.translate(0, lift);
  beast(ctx, 'racer', gallop(t, LARGE).map(([x, y]) => [x, y - lift]), between(pal.soft, pal.card, 0.5), pal, eye, {
    lean, tail: tailed(t), mane: maned(t),
    over: () => {
      parts(ctx, [
        ['cloth', [-1.8, -5.7, -1.8, -5.7, 1.0, -5.7, 1.0, -5.7, 1.0, -3.6, 1.0, -3.6, -0.4, -3.9, -2.2, -3.5, -2.2, -3.5], [[-2, -3.9, -0.4, -4.3, 0.9, -3.95]]],
        ['soft', [-1.5, -5.7, -1.3, -6.3, -0.4, -5.9, 0.7, -6.4, 0.9, -5.6, 0, -5.1]],
      ], color, pal, eye, { size: 4, width: 0.45 });
      fine(ctx, 1, pal, eye, () => {
        for (const l of [[4.7, -8.2, 5.5, -7.2, 5.9, -5.8], [5.5, -6.7, 6.3, -6.9], [6.2, -6.1, 4.4, -6.6, 2.5, -7.0], [0.9, -4.9, 1.9, -4.6, 2.9, -4.4]]) bend(ctx, l);
      }, 2.2);
    },
  });
  // He stands in the stirrups and bends over its neck, and his cloak flies.
  ctx.translate(...SEAT);
  ctx.rotate(lean * 0.5);
  const wave = 0.25 * Math.sin(t * TAU);
  form(ctx, path(soft, [0.4, -5.6, -0.8, -5.8, -2.6, -5.6 - wave, -4.4, -4.7 + wave, -4.4, -4.7 + wave, -3.0, -4.2, -2.2, -3.4 + wave, -2.2, -3.4 + wave, -0.6, -3.6]), pal.soft, pal, eye, 0.5);
  man(ctx, { look, hat: 'cap', cloth: color, hose: 'card', sleeves: 'card', elbow: [1, 1], front: (c) => stick(c, [1.7, -0.6, ...POLE], 0.28, pal, eye) }, { hip: [-0.4, -3.4], tilt: 0.62, nod: -0.5, feet: [[0.3, 0.2], [0.7, 0.1]], hands: [[0.95, -3.8], [3.1, -4.9]] }, color, pal, eye);
}

// The flag has two tails and streams behind him from [x, y], `k` times as large from afar.
function streamer(ctx, x, y, k, clock, color, pal, eye, seen) {
  const at = (u, v) => [x - u * k, y + k * (v * (1 - u * 0.05) + u * 0.1 + Math.sin(clock * 11 - u * 0.85) * 0.085 * u)];
  const along = (v, to) => Array.from({ length: 8 }, (_, i) => at((to * i) / 7, v));
  form(ctx, path((p) => {
    bend(p, along(0, 8.4).flat());
    p.lineTo(...at(5.6, 1.7));
    bend(p, along(3.4, 8.4).reverse().flat(), true);
    p.closePath();
  }), color, pal, eye, 0.65);
  fine(ctx, seen, pal, eye, () => {
    for (const v of [0.4, 3]) bend(ctx, along(v, 7).flat());
    for (let i = 0; i < 7; i++) trace(ctx, [...at(1.6 + i * 0.3, 0.4), ...at(1.3 + i * 0.3, 1.9 - i * 0.14)]);
  });
}

// Dust where the hooves have been. It stays behind, grows and is gone.
function dust(ctx, clock, seed, pal, eye) {
  const much = ctx.globalAlpha;
  ctx.fillStyle = between(pal.land, pal.soft, 0.42);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(eye.hair, 0.3 * eye.pen);
  for (let i = 0; i < 6; i++) {
    const go = clock / 0.72 + i / 6;
    const t = part(go);
    const luck = speck(Math.floor(go) + i * 7, seed);
    const r = (0.5 + 1.5 * t) * (0.7 + 0.5 * luck);
    const [x, y] = [-2.5 - SPEEDS.courier * 0.72 * t, 0.6 - r * 0.7 - 1.1 * t * luck];
    ctx.globalAlpha = much * 0.7 * (1 - t) * Math.min(1, t * 8);
    ctx.beginPath();
    for (const [dx, dy, k] of [[-0.9, 0.2, 0.7], [0.9, 0.25, 0.65], [0, 0, 1]]) {
      ctx.moveTo(x + dx * r + r * k, y + dy * r);
      ctx.arc(x + dx * r, y + dy * r, r * k, 0, TAU);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - 0.9 * r, y + 0.2 * r, 0.7 * r, Math.PI * 0.9, Math.PI * 1.6);
    ctx.moveTo(x - 0.7 * r, y - 0.7 * r);
    ctx.arc(x, y, r, Math.PI * 1.25, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.globalAlpha = much;
}

function courierSign(ctx, clock, t, look, color, pal, eye) {
  const lift = leap(t);
  const lay = (line, tone, width) => mark(ctx, line.map((v, i) => (i % 2 ? v + lift : v)), tone, pal, eye, width);
  const [x, y] = [-1.7, -14.5 + lift];
  strokes(ctx, [[1.2, y + 9.4, x, y - 0.4]], pal, eye, 0.8);
  streamer(ctx, x, y, 1.16, clock, color, pal, eye, 0);
  beastSign(ctx, 'racer', 0, lift, 0.96, gallop(t, 0.96).map(([a, b]) => [a, b - lift]), pal.soft, pal, eye, pitch(t), tailed(t));
  // The rider, bent forward.
  lay([-1.6, -5, -1.3, -6.9, 0.4, -8.4, 2, -8.2, 1.6, -6.8, 0.9, -5, 0.4, -3.4], color, 0.65);
  head(ctx, 2.3, -9.2 + lift, look, pal, eye);
}

// A rider who brings word to the castle that something has landed, with a flag in the color
// of the house.
export function courier(ctx, x, y, scale, way, clock, pal, { color, seed = 1, look }) {
  const s = scale * 0.95;
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const t = part(clock / GALLOP + speck(seed, 9));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  asSign(ctx, near, () => facing(ctx, way, () => {
    dust(ctx, clock, seed, pal, eye);
    // A little larger than up close.
    const k = mix(1, LARGE / 0.96, near);
    ctx.scale(k, k);
    rimmed(pal, eye, (tints, pen) => courierSign(ctx, clock, t, look, tints === pal ? color : pal.land, tints, pen));
  }));
  asDrawn(ctx, near, () => {
    const now = step(t);
    put(ctx, eye, `rider shade ${pal.ink}`, 0, 0, [-7, -1.6, 11, 1.6], (pen) => shadow(pen, -2.4, 0.2, 8, pal, eye), way);
    facing(ctx, way, () => {
      dust(ctx, clock, seed, pal, eye);
      streamer(ctx, ...poleTop(now), 1, clock, color, pal, eye, near * eye.see(4, 12, 20));
    });
    put(ctx, eye, `courier ${now} ${look} ${color} ${pal.ink}`, 0, 0, [-8.6, -15.2, 8, 1], (pen) => smaller(pen, 0, 0, LARGE, eye, (e) => gallant(pen, now, look, color, pal, e)), way);
  });
  ctx.restore();
}

// A small ship under sail.
function ship(ctx, look, pal, eye) {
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
  man(ctx, { look, hat: 'cap', beard: 'grey', coat: 'red', cloth: pal.soft, sleeves: 'card' }, { tilt: 0.06, hands: [[-1.6, -3.4], [1.5, -3.6]] }, pal.red, pal, small);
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

function shipSign(ctx, clock, pal, eye) {
  mark(ctx, [0.4, -2, 0.4, -2, 0.4, -12, 0.4, -12, 4.6, -9.6, 7, -6, 5.8, -2.4, 5.8, -2.4], pal.card, pal, eye, 0.8);
  mark(ctx, [-0.6, -10.5, -0.6, -10.5, -2.8, -6.8, -4.9, -2.8, -4.9, -2.8, -0.6, -2.8, -0.6, -2.8], pal.card, pal, eye, 0.8);
  strokes(ctx, [[2.6, -10.4, 3.6, -6.4, 3.1, -2.6]], pal, eye, 0.4);
  mark(ctx, [-7, -2.4, -7, -2.4, -5, -1.7, 5.4, -1.7, 7.8, -2.9, 7.8, -2.9, 6, 1.8, 2, 1.8, -3, 1.8, -5.8, 1], pal.soft, pal, eye, 0.8);
  pennon(ctx, [0.2, -13.4], clock, pal, eye);
}

// The long flag at the top of a mast flies ahead, as the wind is from behind.
function pennon(ctx, [x, y], clock, pal, eye) {
  const at = (i, side) => [x + i * 0.7, y + 0.8 + side * (1 - i / 6) + Math.sin(clock * 6 - i) * 0.05 * i];
  ctx.fillStyle = pal.red;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.4 * eye.pen;
  ctx.beginPath();
  trace(ctx, [0, 1, 2, 3, 4, 5, 6].flatMap((i) => at(i, -0.8)));
  trace(ctx, [5, 4, 3, 2, 1, 0].flatMap((i) => at(i, 0.8)), true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// A fishing boat with a brown sail, and a net that hangs over its stern into the water.
const NET = [-8.9, -6.5, -8.9, -6.5, -7, -5.2, -5.2, -5.2, -5.2, -5.2, -6, -1.6, -6.6, 1.9, -6.6, 1.9, -11, 1.9, -11, 1.9, -10, -2.4];
const TUB = [-6.6, -2.9, -6.6, -2.9, -4.4, -2, 0, -1.7, 3.4, -2.1, 6.4, -3.5, 6.4, -3.5, 5.8, 0.4, 3.6, 1.8, -3, 1.8, -5.6, 1.2];
const LUG = [-3.2, -8.6, -3.2, -8.6, 0.4, -10.2, 3.6, -12.2, 3.6, -12.2, 5.6, -8, 4.9, -3.6, 4.9, -3.6, 1, -2.9, -2.9, -3.2, -2.9, -3.2, -2.4, -6];
const tan = (pal) => between(pal.road, pal.card, 0.36);

// Threads from one side to the other, both ways.
function mesh(ctx, many) {
  for (let i = -many; i <= many; i++) for (const side of [-1, 1]) {
    const x = -8 + (i * 7) / many;
    bend(ctx, [x - side * 2.2, -6.6, x, -2.6, x + side * 2.4, 2]);
  }
}

function fisher(ctx, look, pal, eye) {
  const near = eye.see(12, 20, 32);
  stick(ctx, [1.2, -2, 1.5, -12.2], 0.42, pal, eye);
  fine(ctx, near, pal, eye, () => {
    for (const l of [[1.5, -11.8, 6.2, -3.4], [1.4, -11.4, -6, -2.8]]) trace(ctx, l);
  }, 1.4);
  const sail = path(soft, LUG);
  form(ctx, sail, tan(pal), pal, eye, 0.7);
  within(ctx, sail, () => {
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, [6, -10, 4.2, -7.6, 3.4, -3.6, -3, -3.8, -3, -2, 6, -2]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const l of [[-1, -9.4, -0.4, -6, -1, -3], [1.6, -10.6, 2.2, -6.6, 1.5, -3]]) bend(ctx, l);
      for (const y of [-5.4, -7]) for (let i = 0; i < 11; i++) trace(ctx, [-2.6 + i * 0.7, y - 0.05 * i, -2.66 + i * 0.7, y + 0.6 - 0.05 * i]);
      for (let i = 0; i < 20; i++) trace(ctx, [5.5, -10 + i * 0.36, 4 - speck(i, 2), -9.7 + i * 0.36]);
    });
    // Two patches.
    parts(ctx, [['pale', pane(-1.9, -6.2, 1.1, 1), [[-1.9, -5.9, -0.8, -5.9]]], ['card', pane(2.6, -9, 1, 0.9), [[2.6, -8.7, 3.6, -8.7]]]], '', pal, eye, { size: 2, width: 0.3 });
  });
  stick(ctx, [-3.5, -8.4, 3.9, -12.4], 0.34, pal, eye);
  // The net on its pole, and one who hauls it in.
  stick(ctx, [-3.6, -1.8, -9.3, -6.8], 0.3, pal, eye);
  const net = path(soft, NET);
  ctx.fillStyle = pal.shade;
  ctx.fill(net);
  within(ctx, net, () => fine(ctx, 1, pal, eye, () => mesh(ctx, 9), 1.2));
  fine(ctx, 1, pal, eye, () => soft(ctx, NET), 1.8);
  smaller(ctx, -3.2, -0.2, 0.66, eye, (e) => {
    const pose = { hip: [0, -2.9], tilt: -0.16, nod: 0.1, feet: [[-0.7, 0], [0.8, 0]], hands: [[-2.1, -4.3], [-1.6, -5]] };
    ctx.scale(-1, 1);
    pose.hands = pose.hands.map(([x, y]) => [-x, y]);
    man(ctx, { look, hat: 'bare', beard: 'grey', coat: 'river', sleeves: 'card' }, pose, '', pal, e);
    cover(ctx, 'broad', pose, 'soft', pal, e, look);
  });
  // A basket full of fish.
  parts(ctx, [
    ...[[0, 0], [1.3, 0.1], [0.6, 0.5]].map(([x, y]) => ['river', [0.2, -2.4, 0.2, -2.4, 0.3, -3.5, -0.1, -4.3, -0.1, -4.3, 0.5, -4, 1, -4.4, 1, -4.4, 0.8, -3.5, 1, -2.4, 1, -2.4].map((v, i) => v + (i % 2 ? y : x)), [[0.3 + x, -3.4 + y, 0.6 + x, -3.2 + y, 0.8 + x, -3.4 + y]]]),
    ['pale', [-0.3, -2.7, -0.3, -2.7, 2.5, -2.7, 2.5, -2.7, 2.2, -1, 0, -1], [[-0.2, -2.3, 2.4, -2.3], [0.6, -2.6, 0.6, -1.6], [1.5, -2.6, 1.5, -1.6]]],
  ], '', pal, eye, { size: 5, width: 0.4 });
  const hull = path(soft, TUB);
  form(ctx, hull, between(pal.soft, pal.card, 0.2), pal, eye, 0.8);
  within(ctx, hull, () => {
    fine(ctx, near, pal, eye, () => {
      // Planks that overlap.
      for (const y of [0, 0.8, 1.6, 2.3]) bend(ctx, [-6.6, -2.2 + y, -4, -1.2 + y, 0, -0.9 + y, 3.6, -1.4 + y, 6.6, -2.8 + y]);
      for (let i = 0; i < 34; i++) trace(ctx, [-5 + i * 0.3, 1.9, -4.8 + i * 0.3, 1.1 - 0.7 * speck(i, 8)]);
    });
    fine(ctx, near, { ink: pal.card }, eye, () => bend(ctx, [-6.6, -2.5, -4, -1.5, 0, -1.2, 3.6, -1.7, 6.6, -3.1]), 2.6);
  });
}

function fisherSign(ctx, clock, pal, eye, look) {
  strokes(ctx, [[1.3, -2, 1.5, -12.4], [-3.6, -1.8, -9.3, -6.8]], pal, eye, 0.7);
  mark(ctx, LUG, tan(pal), pal, eye, 0.8);
  ctx.save();
  ctx.beginPath();
  soft(ctx, NET);
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.34 * eye.pen;
  ctx.beginPath();
  mesh(ctx, 4);
  ctx.stroke();
  ctx.restore();
  mark(ctx, [-4.6, -2, -4.6, -2, -4.3, -4.8, -3, -4.8, -2.6, -2, -2.6, -2], pal.river, pal, eye, 0.6);
  head(ctx, -3.6, -5.7, look, pal, eye);
  mark(ctx, TUB, pal.soft, pal, eye, 0.8);
  gulls(ctx, clock, pal, eye);
}

// Two gulls wait for what falls off. They wheel around the stern and beat their wings now
// and then.
function gulls(ctx, clock, pal, eye) {
  for (const i of [0, 1]) {
    const a = clock * (0.8 + 0.13 * i) + i * 2.6;
    const far = 0.8 + 0.2 * Math.sin(a); // larger when it is nearer
    const beat = Math.sin(clock * 9 + i * 2) * (0.4 + 0.6 * Math.max(0, Math.sin(clock * 0.9 + i * 2)));
    ctx.save();
    ctx.translate(-5.5 + 5 * Math.cos(a), -10.4 - 1.6 * i + 1.7 * Math.sin(a));
    ctx.scale((Math.sin(a) > 0 ? -1 : 1) * far, far);
    const wing = (side) => [0.3, -0.1, side * 1.1, -0.9 - 0.7 * beat, side * 2.7, -0.5 - 1.5 * beat, side * 2.7, -0.5 - 1.5 * beat, side * 1.2, -0.3 - 0.5 * beat, -0.3, 0.2];
    mark(ctx, wing(-1), pal.card, pal, eye, 0.5);
    mark(ctx, [-1.3, 0.1, -1.3, 0.1, -0.2, -0.3, 0.8, -0.4, 1.4, 0, 1.4, 0, 0.5, 0.4, -0.3, 0.4], pal.card, pal, eye, 0.5);
    mark(ctx, wing(1), pal.card, pal, eye, 0.5);
    ctx.restore();
  }
}

// Floats show where the net is.
function floats(ctx, clock, pal, eye) {
  for (let i = 0; i < 4; i++) mark(ctx, [-11.6, 1.9, -11.1, 1.4, -10.6, 1.9, -11.1, 2.3].map((v, j) => (j % 2 ? v + 0.22 * Math.sin(clock * 2.3 - i) : v + i * 1.3)), pal.red, pal, eye, 0.4);
}

// A small galley, long and low, with a striped sail.
const KEEL = [-10.4, -6.4, -10.4, -6.4, -11.6, -5.6, -11.2, -3.2, -9, -1.9, -4, -1.6, 5, -1.6, 9, -2.1, 10.4, -3.4, 10.4, -3.4, 10.6, -1.2, 13, -0.3, 13, -0.3, 10.4, 0.7, 8, 1.8, -4, 1.9, -8.4, 1.5, -12.2, -1.6, -13, -5, -11.8, -7];
const SQUARE = [-3.4, -12, -3.4, -12, 5, -12.2, 5, -12.2, 7, -8.6, 5.8, -4.4, 5.8, -4.4, 1, -3.8, -3, -4.2, -3, -4.2, -1.8, -8];
const BANDS = [[-2, -12.4, 0.2, -8, -1.2, -3.8], [1.4, -12.6, 3.6, -8, 2, -3.8]];
const STROKE = 1.74;
const BENCHES = [-6.9, -4.9, -2.9, -0.9, 1.1, 3.1, 5.1];

function bands(ctx, pal) {
  ctx.fillStyle = pal.red;
  for (const [a, b, c, d, e, f] of BANDS) {
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.quadraticCurveTo(c, d, e, f);
    ctx.lineTo(e + 1.7, f);
    ctx.quadraticCurveTo(c + 1.7, d, a + 1.7, b);
    ctx.fill();
  }
}

function galley(ctx, look, pal, eye) {
  const near = eye.see(12, 20, 32);
  stick(ctx, [0.8, -2, 0.8, -13.8], 0.46, pal, eye);
  fine(ctx, near, pal, eye, () => {
    for (const l of [[0.8, -13.4, 9.8, -3], [0.8, -13.4, -9, -2.6], [-3.4, -12, -7.6, -2.4]]) trace(ctx, l);
  }, 1.4);
  const sail = path(soft, SQUARE);
  form(ctx, sail, pal.card, pal, eye, 0.7);
  within(ctx, sail, () => {
    bands(ctx, pal);
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, [7, -11, 5.4, -8.4, 4.4, -5, -3, -5.2, -3, -3, 7, -3]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const y of [-10.4, -7.8, -5.6]) bend(ctx, [-3.4, y, 1.6, y + 0.3, 7, y - 0.1]);
      for (let i = 0; i < 20; i++) trace(ctx, [7, -11 + i * 0.36, 5.1 - 0.9 * speck(i, 2), -10.7 + i * 0.36]);
    });
  });
  stick(ctx, [-3.8, -12, 5.4, -12.3], 0.36, pal, eye);
  // One steers, and one beats the time.
  smaller(ctx, -9.4, -0.4, 0.62, eye, (e) => man(ctx, { look: look === 'back' ? look : undefined, hat: 'hood', cloth: pal.river, coat: 'river', sleeves: 'card' }, { tilt: 0.05, hands: [[-1.2, -3.2], [1.5, -3.8]] }, pal.river, pal, e));
  smaller(ctx, 7.8, -1.4, 0.6, eye, (e) => {
    ctx.scale(-1, 1);
    gear(ctx, 'drum', pal.red, pal, e);
    ctx.translate(-2, 0);
    man(ctx, { hat: 'cap', cloth: pal.soft, coat: 'card', sleeves: 'card' }, { tilt: 0.1, hands: [[1.0, -3.6], [1.7, -3.8]] }, '', pal, e);
  });
  const hull = path(soft, KEEL);
  form(ctx, hull, pal.soft, pal, eye, 0.8);
  within(ctx, hull, () => {
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    bend(ctx, [-12, -2.6, -9, -0.7, -4, -0.3, 6, -0.3, 11, -0.9]);
    bend(ctx, [11, -0.3, 6, 0.4, -4, 0.4, -9, 0, -12, -1.9], true);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const y of [0, 0.7, 1.5]) bend(ctx, [-12, -2.6 + y, -9, -0.7 + y, -4, -0.3 + y, 6, -0.3 + y, 12, -1 + y]);
      for (let i = 0; i < 40; i++) trace(ctx, [-8 + i * 0.42, 1.9, -7.8 + i * 0.42, 1.3 - 0.4 * speck(i, 8)]);
    });
  });
  // An eye at the bow, so that it finds its way.
  parts(ctx, [['card', [8.6, -1.2, 9.2, -1.7, 9.9, -1.3, 9.3, -0.8]], ['ink', round(9.3, -1.25, 0.2)]], '', pal, eye, { size: 3, width: 0.3 });
}

// The oars go together: through the water, out, and forward again.
function oars(ctx, clock, pal, eye) {
  const [far, high] = pace(clock / STROKE, 0.23 * SPEEDS.boat * STROKE, 1.5);
  const all = BENCHES.map((x) => [x, -1, x - 0.5 + 1.3 * far, 3.2 + 1.3 * high]);
  const draw = (color, width, from) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b, c, d] of all) trace(ctx, [mix(a, c, from), mix(b, d, from), c, d]);
    ctx.stroke();
  };
  const [edge, w] = [0.5 * eye.pen, 0.34];
  ctx.save();
  ctx.beginPath();
  ctx.rect(-14, -4, 28, 7); // the water hides the rest
  ctx.clip();
  draw(pal.ink, w + edge, 0);
  draw(pal.ink, 1.9 * w + edge, 0.72);
  draw(pal.card, w, 0);
  draw(pal.card, 1.9 * w, 0.72);
  ctx.restore();
  if (!high) strokes(ctx, all.map(([, , c]) => [c - 0.9, 3.2, c - 0.2, 2.9, c + 0.9, 3.2]), pal, eye, 0.36);
}

// The heads of the rowers, who lean back with every stroke. One of them may look at us, and
// does not miss a stroke.
function rowers(ctx, clock, pal, eye, look) {
  const [far] = pace(clock / STROKE, 1, 0);
  for (const x of BENCHES) {
    const over = (line, tone, width) => mark(ctx, line.map((v, i) => (i % 2 ? v : x - 0.9 + 0.7 * far + v)), tone, pal, eye, width);
    mark(ctx, [-0.8, -1.2, -0.5 + 0.3 * far, -2.6, 0.4 + 0.3 * far, -2.6, 0.9, -1.2].map((v, i) => (i % 2 ? v : x - 0.9 + v)), pal.soft, pal, eye, 0.5);
    over([-0.7, -3, 0, -3.8, 0.7, -3, 0, -2.3], pal.card, 0.5);
    if (look === 'us' && x === BENCHES[2]) eyes(ctx, x - 0.9 + 0.7 * far, -2.85, look, pal, eye);
    over([-0.66, -2.8, -0.74, -3.5, 0, -3.9, 0.66, -3.4, 0, -3.3], pal.soft, 0.3);
  }
}

function galleySign(ctx, clock, pal, eye, look) {
  strokes(ctx, [[0.8, -2, 0.8, -13.8]], pal, eye, 0.8);
  rowers(ctx, clock, pal, eye, look);
  mark(ctx, SQUARE, pal.card, pal, eye, 0.8);
  bands(ctx, pal);
  strokes(ctx, [[-3.8, -12, 5.4, -12.3]], pal, eye, 0.9);
  mark(ctx, KEEL, pal.soft, pal, eye, 0.8);
  oars(ctx, clock, pal, eye);
  pennon(ctx, [0.8, -14.4], clock, pal, eye);
}

// Each has a sign and a drawing, what moves behind and before it, where its bow is, and how
// long its wake.
const FLEET = [
  { name: 'boat', sign: shipSign, draw: ship, over: (ctx, clock, pal, eye) => pennon(ctx, [0, -13.4], clock, pal, eye), box: [-10, -16, 11, 4], bow: 6.6, wake: 15 },
  { name: 'fisher', sign: fisherSign, draw: fisher, over: (ctx, clock, pal, eye) => gulls(ctx, clock, pal, eye), box: [-13, -15, 9, 4], bow: 5.2, wake: 12, floats },
  {
    name: 'galley', sign: galleySign, draw: galley, under: rowers, box: [-15, -16, 15, 4], bow: 10.4, wake: 22,
    over(ctx, clock, pal, eye) {
      oars(ctx, clock, pal, eye);
      pennon(ctx, [0.8, -14.4], clock, pal, eye);
    },
  },
];

// The water at the bow and behind, `down` from the middle.
function wash(ctx, { bow, wake }, clock, down, eye) {
  ctx.lineWidth = eye.px * 0.8;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const t = part(clock * 0.5 * (15 / wake) + i / 7);
    const w = (1.6 + 3 * t) * Math.sin(Math.PI * Math.min(1, t * 1.1));
    const [x, y] = [bow - 1.6 - wake * t, down - 0.2 + 1.5 * ((i % 3) / 2) * t];
    bend(ctx, [x - w, y + 0.5, x, y, x + w, y + 0.5]);
  }
  for (const [a, b] of [[bow, 0], [bow + 0.8, 0.5]]) bend(ctx, [a - 1.4, down + 0.2 + b, a, down - 0.5 + b, a + 0.9, down + 0.3 + b, a + 1.8, down + 0.2 + b]);
  ctx.stroke();
}

// Who crosses the water: a ship, a fishing boat or a galley, as `seed` tells.
export function boat(ctx, x, y, scale, way, clock, pal, seed = 1, look) {
  const of = FLEET[(((Math.floor(seed) - 1) % 3) + 3) % 3];
  const s = scale * 0.95;
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const rise = Math.sin(clock * 1.6) * 0.7;
  const roll = Math.sin(clock * 1.2);
  const lean = Math.round(roll * 6) / 6;
  // A long one does not roll as much.
  const much = of.wake > 20 ? 0.025 : 0.05;
  ctx.save();
  ctx.translate(x, y + rise * scale);
  ctx.scale(s, s);
  const moving = (by, draw) => facing(ctx, way, () => {
    ctx.rotate(by * much * way);
    draw?.(ctx, clock, pal, eye, look);
  });
  asSign(ctx, near, () => moving(roll, of.sign));
  asDrawn(ctx, near, () => {
    moving(lean, of.under);
    put(ctx, eye, `${of.name} ${lean} ${look} ${pal.ink}`, 0, 0, of.box, (pen) => {
      pen.rotate(lean * much * way);
      of.draw(pen, look, pal, eye);
    }, way);
    moving(lean, of.over);
    facing(ctx, way, () => {
      ctx.strokeStyle = pal.ink;
      wash(ctx, of, clock, 1.9 - rise * 1.05, eye);
      of.floats?.(ctx, clock, pal, eye);
    });
  });
  ctx.restore();
}
