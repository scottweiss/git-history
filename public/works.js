// People at work where files were changed lately, and what else goes on between branches.
// Every scene is put together only once, and drawn either as a sign or in full, so that
// everybody stands in the same pose at the same spot as one comes closer.

import { HOT, bend, between, fine, form, gear, man, pace, parts, path, put, round, shadow, sight, soft, stick, unit, within } from './figures.js';
import { TAU, clamp, ease, mix } from './numbers.js';
import { black, speck, trace, white } from './pen.js';

// ---- Time

// How far into a round of `long` seconds it is, from 0 to 1. Up close there are only
// twelve steps in a second, as each is a picture that is kept.
function round12(s, long, luck = 0) {
  const go = s.clock / long + luck;
  const t = go - Math.floor(go);
  return s.eye.near ? Math.floor(t * long * 12 + 1e-6) / (long * 12) : t;
}

// What a movement has come to. It is a list of moments: when, and some numbers. A `hit`
// gets faster all the way, and stops dead.
function moment(keys, t) {
  const i = Math.max(1, keys.findIndex(([at]) => at > t));
  const [[from, a], [to, b, hit]] = [keys[i - 1], keys[i]];
  const u = (t - from) / (to - from);
  const k = hit ? u * u : ease(u);
  return a.map((v, j) => mix(v, b[j], k));
}

// From 0 to 1 between two moments.
const during = (t, from, to) => clamp((t - from) / (to - from));

// ---- People

const FOLK = {
  cutter: [{ hat: 'cap', beard: 'soft' }, { hat: 'hood' }, { hat: 'bare', beard: 'soft' }],
  farmer: [{ over: 'straw' }, { over: 'straw', beard: 'grey' }, { over: 'straw', hose: 'card' }],
  raker: [{ gown: true, over: 'scarf' }, { gown: true, over: 'straw' }],
  miner: [{ hat: 'hood', beard: 'soft' }, { hat: 'kettle', beard: 'grey' }, { hat: 'hood' }],
  mason: [{ hat: 'cap', hose: 'card' }, { hat: 'bare', beard: 'soft' }, { hat: 'cap', beard: 'grey' }],
  shepherd: [{ over: 'straw', beard: 'grey' }, { hat: 'hood', beard: 'grey' }, { gown: true, over: 'straw' }],
  digger: [{ over: 'wrap' }, { over: 'wrap', beard: 'soft' }, { over: 'straw' }],
  envoy: [{ hat: 'cap', plume: true, beard: 'soft', hose: 'card' }, { hat: 'hood', beard: 'grey' }],
  dancer: [{ hat: 'cap', hose: 'card' }, { gown: true, over: 'scarf' }, { hat: 'bare', beard: 'soft' }, { gown: true }],
};
for (const [name, all] of Object.entries(FOLK)) all.forEach((who, i) => Object.assign(who, { id: name + i, hat: who.hat ?? 'bare', sleeves: 'card' }));

// Now and then somebody feels watched. Then one or two of the `many` in a scene look over
// the shoulder or straight out of the page, and the others keep their heads down.
const feels = ({ look, seed }, nr, many) => (look && (nr === seed % many || (many > 4 && nr === (seed + 4) % many)) ? look : undefined);
const one = (name, seed) => FOLK[name][Math.abs(seed) % FOLK[name].length];

// What goes over the hair, around the middle of the head.
const OVER = {
  straw: [
    ['straw', [-0.66, -0.4, -0.6, -1.2, 0.02, -1.42, 0.56, -1.16, 0.62, -0.4], [[-0.58, -0.66, 0, -0.78, 0.58, -0.64], [-0.56, -0.8, 0, -0.92, 0.56, -0.78]]],
    ['straw', [-1.66, -0.12, -1.66, -0.12, -0.7, -0.6, 0.04, -0.66, 0.76, -0.58, 1.7, -0.06, 1.7, -0.06, 0.7, -0.26, -0.66, -0.26], [[-1.4, -0.2, -0.6, -0.46, 0.04, -0.5, 0.7, -0.44, 1.4, -0.16]]],
  ],
  scarf: [
    ['straw', [0.44, -0.66, 0.1, -1.04, -0.5, -0.96, -0.86, -0.4, -0.9, 0.5, -1.2, 1.0, -0.5, 0.86, -0.1, 0.84, -0.3, 0.2, -0.06, -0.36], [[0.1, -0.9, -0.5, -0.4, -0.6, 0.6], [-0.2, -0.9, -0.7, -0.3, -0.8, 0.6]]],
  ],
  wrap: [
    ['straw', [-0.72, -0.3, -0.9, -0.9, -0.4, -1.36, 0.3, -1.3, 0.76, -0.8, 0.66, -0.36, 0, -0.56], [[-0.7, -0.5, 0, -0.9, 0.5, -1.16], [-0.6, -0.9, 0, -1.1, 0.3, -1.26], [-0.4, -0.5, 0.3, -0.74, 0.7, -0.86]]],
    ['straw', [-0.5, -0.5, -0.96, -0.2, -1.16, 0.7, -1.5, 1.3, -0.7, 1.1, -0.44, 0.2], [[-0.7, 0, -0.9, 0.9]]],
  ],
};

// The same scarf around a face that one sees from the front.
const FRONT = [['straw', [-0.9, 0.96, -1.06, -0.3, -0.56, -1.1, 0.56, -1.1, 1.06, -0.3, 0.9, 0.96, 0.6, 0.6, 0.66, -0.3, 0, -0.66, -0.66, -0.3, -0.6, 0.6], [[-0.5, -0.8, -0.86, -0.2, -0.8, 0.6], [0.5, -0.8, 0.86, -0.2, 0.8, 0.6]], true]];

// What they hold, along the shaft from the nearer hand. What cuts is turned to the
// right of it.
const TOOLS = {
  axe: { shaft: [-0.7, 4.2], head: [3.4, -0.36, 3.4, -0.36, 4.3, -0.36, 4.3, -0.36, 4.4, 0.4, 5.0, 1.5, 5.0, 1.5, 4, 1.86, 2.9, 1.5, 2.9, 1.5, 3.4, 0.4], marks: [[3.1, 1.36, 4, 1.6, 4.8, 1.36], [3.5, 0, 4.3, 0]] },
  pick: { shaft: [-0.7, 4.3], head: [3.7, -2.7, 3.7, -2.7, 4.5, -1.4, 4.7, 0, 4.5, 1.4, 3.7, 2.7, 3.7, 2.7, 3.9, 1.2, 4.0, 0, 3.9, -1.2], marks: [[4.2, -1.6, 4.4, 0, 4.2, 1.6], [4.0, -0.3, 4.66, -0.3], [4.0, 0.3, 4.66, 0.3]] },
  maul: { shaft: [-0.5, 3.4], head: [2.7, -1.1, 2.7, -1.1, 4.1, -1.1, 4.1, -1.1, 4.1, 1.1, 4.1, 1.1, 2.7, 1.1, 2.7, 1.1], marks: [[2.7, -0.7, 4.1, -0.7], [2.7, 0.7, 4.1, 0.7]] },
  scythe: { shaft: [-1.5, 4.9], head: [4.5, 0.3, 4.5, 0.3, 5.3, 0.3, 6.3, -1.1, 6.4, -4, 6.4, -4, 5.7, -1.7, 4.7, -0.4, 4.7, -0.4], marks: [[4.9, 0, 5.9, -1.3, 6.3, -3], [0.9, 0, 0.9, -0.7], [2.6, 0, 2.6, -0.7]] },
  rake: { shaft: [-1.3, 5.2], head: [5, -1.5, 5, -1.5, 5.4, -1.5, 5.4, -1.5, 5.4, 1.1, 5.4, 1.1, 5, 1.1, 5, 1.1], marks: [-1.3, -0.8, -0.3, 0.2, 0.7, 1].map((v) => [5.4, v, 6, v]) },
  spade: { shaft: [-0.6, 3.6], head: [3.2, -0.76, 3.2, -0.76, 4.6, -0.7, 5.5, 0, 5.5, 0, 4.6, 0.7, 3.2, 0.76, 3.2, 0.76], marks: [[3.5, 0, 5, 0], [-0.6, -0.5, -0.6, 0.5]] },
  crook: { shaft: [-4.2, 4.2], curl: [4.1, 0, 5.3, 0, 5.9, 0.9, 5.2, 1.8, 4.5, 1.3] },
};

// Hands and feet from the numbers of a movement: the hips, how the body and the head
// lean, and the nearer hand. Then follow the turn of what is in it, or the other hand,
// or both. Without the other hand, that one holds the shaft as well.
const FEET = [[-1.1, 0.05], [1.0, -0.08]];
function stance(n, feet = FEET, reach = 1.5) {
  const [hx, hy, tilt, nod, ax, ay] = n;
  const turn = n.length === 8 ? 0 : n[6];
  const other = n.length === 7 ? [ax + Math.cos(turn) * reach, ay + Math.sin(turn) * reach] : n.slice(-2);
  return { hip: [hx, hy], tilt, nod, feet, hands: [[ax, ay], other], turn };
}

// From the hips up everything leans.
const upward = ({ hip: [hx, hy], tilt }) => {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  return (x, y) => [hx + x * c - y * s, hy + x * s + y * c];
};

// An arm that is bent at the elbow.
function arm(ctx, [x, y], [a, b]) {
  const [dx, dy] = [a - x, b - y];
  const far = Math.hypot(dx, dy) || 1;
  const out = Math.sqrt(Math.max(0, 1 - (far * far) / 4)) / far;
  ctx.moveTo(x, y);
  ctx.lineTo((x + a) / 2 - dy * out, (y + b) / 2 + dx * out);
  ctx.lineTo(a, b);
}

// From afar somebody is a coat, a head and a few strokes.
function figure(ctx, who, pose, tool, color, pal, look, eyes) {
  const { hip: [hx, hy], feet, hands } = pose;
  const up = upward(pose);
  const hat = who.over ?? who.hat;
  const [cx, cy] = up(look === 'back' ? -0.3 : 0.1, -2.95);
  const r = look === 'us' ? 1.25 : 1.05; // a little more room for the eyes
  const hem = who.gown ? -0.2 : hy + 1;
  const wide = who.gown ? 1.9 : 1.25;
  const coat = () => {
    ctx.moveTo(hx - wide, hem);
    ctx.quadraticCurveTo(...up(-1.15, -0.6), ...up(-0.8, -1.9));
    ctx.lineTo(...up(0.8, -1.9));
    ctx.quadraticCurveTo(...up(1.15, -0.6), hx + wide, hem);
    ctx.closePath();
  };
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (const [x, y] of feet) {
    ctx.moveTo(hx, hy);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 0.7, y);
  }
  arm(ctx, up(0.5, -1.6), hands[1]);
  ctx.stroke();
  ctx.beginPath();
  coat();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.stroke();
  // The hat, or hair.
  ctx.beginPath();
  if (hat === 'straw') {
    ctx.ellipse(cx, cy - 0.5, 1.9, 0.42, pose.tilt * 0.5, 0, TAU);
    ctx.ellipse(cx, cy - 0.7, 0.9, 0.8, 0, Math.PI, TAU);
    ctx.fillStyle = hue('straw', color, pal);
    ctx.stroke();
  } else {
    ctx.arc(cx, cy, r + 0.1, ...({ back: [Math.PI - 5.9, Math.PI - 2.6], us: [3.4, 6.02] }[look] ?? [2.6, 5.9]));
    ctx.fillStyle = { bare: pal.soft, kettle: pal.soft, scarf: hue('straw', color, pal), wrap: hue('straw', color, pal) }[hat] ?? color;
    if (hat !== 'bare') ctx.stroke();
  }
  ctx.fill();
  if (look === 'us' && eyes) {
    ctx.fillStyle = pal.ink;
    for (const side of [-1, 1]) ctx.fillRect(cx + side * 0.5 - 0.19, cy + 0.02, 0.38, 0.5);
  }
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  arm(ctx, up(-0.4, -1.6), hands[0]);
  ctx.stroke();
  if (tool) tooled(ctx, pose, tool, pal);
}
function tooled(ctx, { hands: [[x, y]], turn }, tool, pal) {
  const { shaft: [from, to], head, curl } = TOOLS[tool];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(from, 0);
  ctx.lineTo(to, 0);
  if (curl) bend(ctx, curl, true);
  ctx.stroke();
  if (head) {
    ctx.beginPath();
    soft(ctx, head);
    ctx.fillStyle = pal.ink;
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.stroke();
  }
  ctx.restore();
}

// The same tool in full.
function wield(ctx, { hands: [[x, y]], turn }, tool, pal, eye) {
  const { shaft: [from, to], head, marks, curl } = TOOLS[tool];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  stick(ctx, curl ? [from, 0, to, 0, 5.1, 0.1, 5.7, 0.5, 5.8, 1.1, 5.3, 1.7, 4.7, 1.5] : [from, 0, to, 0], 0.3, pal, eye, pal.card);
  if (head) parts(ctx, [['card', head, marks]], '', pal, eye, { size: 3, width: 0.42 });
  ctx.restore();
}

// A long skirt with an apron.
function gown(ctx, { hip: [hx, hy], feet: [[a], [b]] }, color, pal, eye) {
  const [low, high] = [Math.min(a, b, hx - 0.8) - 0.5, Math.max(a, b, hx + 0.8) + 0.5];
  const skirt = path(soft, [hx - 0.7, hy - 0.34, hx - 0.7, hy - 0.34, hx - 1, hy + 0.8, low, -0.3, low, -0.3, mix(low, high, 0.3), 0, mix(low, high, 0.7), -0.16, high, -0.3, high, -0.3, hx + 1, hy + 0.8, hx + 0.72, hy - 0.36, hx + 0.72, hy - 0.36]);
  form(ctx, skirt, color, pal, eye, 0.5);
  within(ctx, skirt, () => {
    form(ctx, path(soft, [hx - 0.1, hy - 0.4, hx - 0.1, hy - 0.4, hx - 0.2, hy + 1, mix(low, high, 0.45), -0.9, mix(low, high, 0.45), -0.9, mix(low, high, 0.85), -0.9, mix(low, high, 0.85), -0.9, hx + 0.9, hy + 0.9, hx + 0.72, hy - 0.4, hx + 0.72, hy - 0.4]), pal.card, pal, eye, 0.36);
    fine(ctx, eye.see(6.75, 13, 21), pal, eye, () => {
      for (const t of [0.06, 0.16, 0.28, 0.4, 0.9]) bend(ctx, [hx + (t - 0.5) * 1.1, hy - 0.2, hx + (t - 0.5) * 1.9, hy + 1, mix(low, high, t), -0.2]);
    });
    fine(ctx, eye.see(6.75, 20, 32), pal, eye, () => {
      for (let i = 0; i < 9; i++) {
        ctx.moveTo(high, -0.3 - i * 0.2);
        ctx.lineTo(high - 0.6 + i * 0.03, -0.1 - i * 0.2);
      }
    });
  });
}

// Somebody in full. `hold` draws what is behind the nearer arm and the body.
function body(ctx, who, pose, tool, color, pal, eye, hold, look) {
  man(ctx, {
    ...who, look, cloth: who.cloth ?? color, hold,
    front: (c) => {
      if (who.gown) gown(c, pose, color, pal, eye);
      if (tool) wield(c, pose, tool, pal, eye);
    },
  }, pose, color, pal, eye);
  if (!who.over) return;
  ctx.save();
  ctx.translate(...upward(pose)(0.02, -2.76));
  ctx.rotate(pose.tilt * 0.5 + pose.nod);
  if (look === 'back') ctx.scale(-1, 1);
  inked(ctx, look === 'us' && who.over === 'scarf' ? FRONT : OVER[who.over], color, pal, eye, 2);
  ctx.restore();
}

// Puts somebody on the stage. `hold` has a name, and is a list of parts or nothing.
const BOX = [-6.4, -13, 8, 2.2];
function person(s, x, y, who, pose, { way = 1, tool, color = s.color, hold, held = '', box = BOX, look } = {}) {
  const { ctx, pal, eye } = s;
  if (!s.full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(way, 1);
    if (hold) plain(ctx, hold, color, pal);
    figure(ctx, who, pose, tool, color, pal, look, eye.k > 1.3);
    ctx.restore();
    return;
  }
  const numbers = [pose.hip, pose.tilt, pose.nod, pose.feet, pose.hands, pose.turn].flat(2).map((v) => Math.round(v * 16));
  place(s, `${who.id} ${look} ${tool} ${held} ${numbers} ${color}`, x, y, box, (pen) => {
    shadow(pen, 0.4, 0.1, 3, pal, eye);
    body(pen, who, pose, tool, color, pal, eye, hold && ((c) => inked(c, hold, color, pal, eye, 5)), look);
  }, way);
}

// ---- Things

// The paints, some of which are mixed from others.
const mixed = new Map();
function hue(name, color, pal) {
  if (name === 'cloth') return color;
  if (pal[name] || name[0] === '#') return pal[name] ?? name;
  const key = name + pal.ink;
  if (!mixed.has(key)) mixed.set(key, { pale: between(pal.soft, pal.card, 0.5), straw: between(pal.card, pal.road, 0.34), stone: between(pal.card, pal.soft, 0.2), sand: between(pal.land, pal.road, 0.2), dark: black(pal), white: white(pal) }[name]);
  return mixed.get(key);
}

// Small things are lists of parts, as in `parts`. From afar they are only flat shapes
// with a line around them.
function plain(ctx, list, color, pal) {
  ctx.strokeStyle = pal.ink;
  for (const [tint, line] of list) {
    ctx.beginPath();
    if (tint) {
      if (typeof line === 'function') line(ctx);
      else soft(ctx, line);
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.fillStyle = hue(tint, color, pal);
      ctx.fill();
    } else {
      for (const l of line) bend(ctx, l);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
}

// Up close they have their fine lines, and shade on the right.
function inked(ctx, list, color, pal, eye, size) {
  for (const [tint, line, marks, flat] of list) {
    parts(ctx, [[tint && hue(tint, color, pal), line, marks]], color, pal, eye, { size });
    if (!tint || flat || typeof line === 'function' || tint === 'dark') continue;
    const [xs, ys] = [line.filter((_, i) => !(i % 2)), line.filter((_, i) => i % 2)];
    const [left, right, top, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const wide = right - left;
    const seen = eye.see(Math.min(wide, low - top), 9, 18);
    if (seen) within(ctx, path(soft, line), () => fine(ctx, seen, pal, eye, () => {
      const gap = Math.max(0.2, 1.8 * eye.px);
      for (let v = top - wide * 0.3; v < low; v += gap) {
        ctx.moveTo(right, v);
        ctx.lineTo(right - wide * (0.2 + 0.16 * speck(v, wide)), v + wide * 0.16);
      }
    }));
  }
}

// Keeps a picture, for a stage that may look the other way.
function place({ ctx, pal, eye, way }, name, x, y, box, draw, own = 1) {
  ctx.scale(way, 1);
  put(ctx, eye, `${name} ${pal.ink}`, way * x, y, box, draw, way * own);
  ctx.scale(way, 1);
}

function thing(s, name, x, y, { state = 0, way = 1, color = s.color } = {}) {
  const { ctx, pal, eye } = s;
  const { box, list, size = 4, foot } = THINGS[name];
  // What never changes needs only one list.
  const all = () => (list.length ? list(state, s.full) : (THINGS[name].same ??= list()));
  if (!s.full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(way, 1);
    plain(ctx, all(), color, pal);
    ctx.restore();
  } else place(s, `${name} ${state} ${color}`, x, y, box, (pen) => {
    if (foot) shadow(pen, foot[0], foot[1], foot[2], pal, eye);
    inked(pen, all(), color, pal, eye, size);
  }, way);
}

const rings = (x, y, r) => [0.34, 0.62].map((k) => [x - r * k, y, x - r * k * 0.7, y - r * k, x + r * k * 0.7, y - r * k * 0.9, x + r * k, y + r * k * 0.2, x, y + r * k, x - r * k * 0.9, y + r * k * 0.5]);
const disc = (x, y, r) => ['stone', round(x, y, r), [...rings(x, y, r), [x, y, x + r * 0.7, y - r * 0.5], [x - r * 0.1, y, x - r * 0.5, y + r * 0.7]]];

// Wool is a ring of round curls.
const wool = (x, y, a, b, n = 9) => (p) => {
  const at = (i, k) => [x + Math.cos((i / n) * TAU) * a * k, y + Math.sin((i / n) * TAU) * b * k];
  p.moveTo(...at(0, 1));
  for (let i = 0; i < n; i++) p.quadraticCurveTo(...at(i + 0.5, 1.34), ...at(i + 1, 1));
};
const curl = (x, y) => [x - 0.24, y, x, y + 0.3, x + 0.26, y];

// A leg of an animal, from the body to the foot.
const shin = ([x, y], [a, b], w, knee = 0) => [x - w, y, x - w, y, mix(x, a, 0.5) - w * 0.7 + knee, mix(y, b, 0.5), a - w * 0.5, b, a - w * 0.5, b, a + w * 0.9, b, a + w * 0.9, b, mix(x, a, 0.5) + w * 0.6 + knee, mix(y, b, 0.5), x + w, y, x + w, y];

// Up close every ear of corn has its stalk, its grains and its beard.
function field(lean) {
  const ears = [...Array(20).keys()].map((i) => {
    const row = i % 2;
    return { x: -3.9 + (i * 8) / 19, a: -3.6 + (i * 8) / 19 + lean * 0.22 + 0.5 * (speck(i, 2) - 0.5), b: -4.7 + row * 1.1 + 0.9 * (speck(2, i) - 0.5) };
  });
  const edge = (x) => [x, 0.5 + 0.3 * Math.sin(x * 7)];
  const stalks = ears.flatMap(({ x, a, b }, i) => [[...edge(x), x + 0.1, -2, a, b + 0.3], [...edge(x + 0.24), x + 0.3, -1.6, x + 0.3 + lean * 0.1, -3 + speck(i, 5)]]);
  const out = [['straw', [-4.3, 0.4, -4.3, 0.4, -4.2, -2, -3.9 + lean * 0.14, -4.2, -3.9 + lean * 0.14, -4.2, 0, -4.4, 4.3 + lean * 0.14, -4.1, 4.3 + lean * 0.14, -4.1, 4.5, -2, 4.4, 0.5, 4.4, 0.5, 3, 0.8, 1.6, 0.5, 0, 0.9, -1.6, 0.5, -3, 0.8], stalks, true]];
  for (const row of [0, 1]) for (const { a, b } of ears.filter((_, i) => i % 2 === row)) {
    const [tx, ty] = [a + 0.46 + lean * 0.06, b - 1.7];
    const grains = [0.3, 0.6, 0.9, 1.2].map((v) => [a - 0.14 + v * 0.16, b - v, a + 0.16 + v * 0.2, b - v + 0.16, a + 0.38 + v * 0.16, b - v - 0.06]);
    const beard = [-0.5, -0.1, 0.3, 0.7].map((v) => [tx - 0.1, ty + 0.3, tx + v * 0.5 + 0.1, ty - 0.5, tx + v + 0.2, ty - 1.1]);
    out.push(['straw', [a, b + 0.1, a, b + 0.1, a - 0.26, b - 0.6, a + 0.04, b - 1.3, tx, ty, tx, ty, tx + 0.16, b - 0.8, a + 0.36, b - 0.1], [...grains, ...beard], true]);
  }
  return out;
}

// The same with a hoof, for the heavy ones.
const hoofed = (tint, from, [a, b], w, knee) => [[tint, shin(from, [a, b - 0.4], w, knee), [[mix(from[0], a, 0.3) + w * 0.5, mix(from[1], b, 0.3), a + w * 0.4, b - 0.9]], true], ['ink', [a - w * 0.6, b, a - w * 0.6, b, a - w * 0.5, b - 0.5, a + w * 0.7, b - 0.5, a + w * 1.2, b, a + w * 1.2, b], [], true]];

const STONES = [[-4.6, 0, 3], [-1.5, 0, 2.8], [1.4, 0, 3.2], [-4.6, -1.7, 2], [-2.5, -1.7, 3.1], [0.7, -1.7, 2.6], [3.4, -1.7, 1.2], [-4.6, -3.4, 2.9], [-1.6, -3.4, 2.4], [0.9, -3.4, 2.6]];
const stone = (x, y, w, h = 1.6) => [x, y, x, y, x, y - h, x, y - h, x + w, y - h, x + w, y - h, x + w, y, x + w, y];

const THINGS = {
  block: { box: [-2, -2, 4, 1], foot: [0.4, 0.2, 3], list: () => [
    ['pale', [-1.6, 0.2, -1.6, 0.2, -1.3, -1.2, -1.3, -1.2, 1.3, -1.2, 1.3, -1.2, 1.6, 0.2, 1.6, 0.2, 0, 0.5], [[-0.8, -1, -0.9, 0.3], [0, -0.9, 0, 0.4], [0.7, -1, 0.9, 0.2]]],
    ['card', round(0, -1.25, 1.3, 0.42), [[-0.7, -1.25, 0, -1.0, 0.7, -1.3]]],
  ] },
  // What is split on it stands there, or lies around in halves.
  billet: { box: [-2, -4, 2, 1], list: () => [
    ['pale', [-0.85, 0, -0.85, 0, -0.85, -2.3, -0.85, -2.3, 0.85, -2.3, 0.85, -2.3, 0.85, 0, 0.85, 0, 0, 0.2], [[-0.4, -2, -0.4, 0], [0.1, -2, 0.1, 0.1], [0.5, -2, 0.5, 0]]],
    ['card', round(0, -2.3, 0.85, 0.3), [[-0.4, -2.3, 0.4, -2.26]]],
  ] },
  half: { box: [-3, -3, 3, 3], list: () => [
    ['pale', [-1.5, 0.3, -1.5, 0.3, -1.3, -0.3, 1.3, -0.3, 1.3, -0.3, 1.5, 0.3, 1.3, 0.8, 1.3, 0.8, -1.3, 0.8, -1.3, 0.8], [[-1, 0.5, 0.2, 0.55], [0.4, 0.65, 1.1, 0.6], [-0.7, 0.7, -0.1, 0.72]], true],
    ['card', [-1.5, 0.3, -1.5, 0.3, -1.2, -0.7, -1.2, -0.7, 1.2, -0.7, 1.2, -0.7, 1.5, 0.3, 1.5, 0.3], [[-1.1, -0.3, 1, -0.35], [-1.2, 0, 0.3, 0], [0.5, 0.06, 1.2, 0]], true],
  ] },
  logs: { box: [-4.6, -6, 6, 1], foot: [0.8, 0, 6], size: 5, list: () => [
    ['pale', [-3.4, -0.2, -4.2, -1.6, -2.2, -4.6, -1.4, -5.6, 0, -5.4, 1, -4.4, 2, -1, 2, 0], [[-3.9, -1.2, -2.6, -3.4], [-2.8, -3.2, -1.6, -5.2]]],
    ...[[-2.1, -1], [0, -1], [2.1, -1], [-1.05, -2.8], [1.05, -2.8], [0, -4.6]].map(([x, y]) => disc(x, y, 1.02)),
  ] },
  trunk: { box: [-3, -7, 6, 1], size: 5, list: () => [
    ['', [[1.6, 0, 4.2, -4.4], [4.4, -0.4, 1.6, -4.4]]],
    ['pale', [0, -5.5, 0, -5.5, 3.6, -6.6, 4.8, -5.8, 4.8, -4.2, 3.9, -3.2, 3.9, -3.2, 0.2, -1.7, 0.2, -1.7], [[0.9, -5.5, 3.9, -6.3], [1.5, -4.9, 4.4, -5.6], [1.6, -3.4, 4.6, -4.4], [1.2, -2.6, 4.2, -3.6]]],
  ] },
  cut: { box: [-3, -6.4, 4, 1], foot: [0.6, 0.1, 5], size: 5, list: () => [
    ['', [[-1.9, 0.4, 1.5, -3.4], [1.9, 0.4, -1.5, -3.4]]],
    disc(0, -3.6, 1.9),
  ] },
  sheaf: { box: [-3, -7.6, 4, 1], foot: [0.4, 0.1, 3], list: () => [
    ['straw', [-1.7, 0.1, -1.7, 0.1, -1, -1.4, -0.6, -2.5, -1.2, -3.9, -2.3, -5.3, -2.3, -5.3, -1.3, -5.2, -1, -6.1, -1, -6.1, -0.3, -5.5, 0.2, -6.4, 0.2, -6.4, 0.6, -5.5, 1.4, -6, 1.4, -6, 1.4, -5.2, 2.4, -5.2, 2.4, -5.2, 1.2, -3.8, 0.6, -2.5, 1, -1.4, 1.7, 0.1, 1.7, 0.1, 0, 0.4], [[-1.3, -0.2, -0.5, -2.2], [-0.8, 0.1, -0.3, -2.2], [0, 0.2, 0, -2.2], [0.8, 0.1, 0.3, -2.2], [1.3, -0.2, 0.5, -2.2], [-0.5, -2.9, -1.9, -5.1], [-0.3, -2.9, -0.9, -5.5], [0, -2.9, 0.1, -5.9], [0.3, -2.9, 1.1, -5.4], [0.5, -2.9, 2, -5]]],
    ['', [[-0.9, -2.6, 0, -2.4, 0.9, -2.6]]],
  ] },
  // Corn that still stands. It bends in the wind.
  corn: { box: [-5.6, -8.4, 7.4, 1.8], size: 5, list: (lean, full) => (full ? field(lean) : [
    ['straw', (p) => {
      p.moveTo(-4.1, 0.5);
      for (let i = 0; i < 8; i++) {
        const [x, y] = [-3.7 + i * 1.02, -5.1 + 0.8 * Math.sin(i * 5)];
        p.lineTo(x + 0.1 + lean * 0.12, -3.1);
        p.quadraticCurveTo(x + lean * 0.2, y + 0.4, x + 0.7 + lean * 0.2, y - 1.1);
        p.quadraticCurveTo(x + 1.5 + lean * 0.2, y + 0.4, x + 0.86 + lean * 0.12, -3.1);
      }
      p.lineTo(4.4, 0.5);
      p.quadraticCurveTo(0, 1.1, -4.1, 0.5);
      p.closePath();
    }],
    ['', [1, 3, 5, 7].map((i) => [-3.7 + i * 1.02, 0.4, -3.7 + i * 1.02, -1.4, -3.6 + i * 1.02 + lean * 0.1, -3])],
  ]) },
  ox: { box: [-6, -8.8, 8, 1.4], foot: [0, 0, 8], size: 6, list: (gait) => {
    const foot = (i, x) => {
      const [a, b] = pace(gait + [0, 0.5, 0.25, 0.75][i], 1.3, 0.7);
      return [x + a, b];
    };
    return [
      ...hoofed('soft', [2.3, -2.9], foot(1, 2.5), 0.42, 0),
      ...hoofed('soft', [-2.6, -2.9], foot(3, -2.5), 0.5, -0.2),
      ['', [[-3.8, -5.3, -4.8, -4.6, -4.6, -2 - 0.3 * Math.sin(gait * TAU), -4.9, -1.4 - 0.3 * Math.sin(gait * TAU)]]],
      ['pale', [2.2, -6.3, 3.6, -6.1, 4.5, -5.9, 5.3, -5.4, 6.2, -3.9, 6.4, -3.1, 5.7, -2.8, 4.8, -3.6, 4.1, -3.4, 3.5, -2.3, 2.7, -2.1, 1, -2.4, -1.2, -2.2, -2.6, -2.6, -3.7, -3.1, -4, -4.6, -3.5, -5.7, -1.6, -5.5, 0.6, -5.3], [[1.3, -4.6, 1.5, -3.6, 1.1, -2.7], [-2.3, -5.2, -1.9, -4.2, -2.2, -3.2], [3.4, -4.4, 3.5, -3.4, 3.1, -2.6], [3.9, -4.6, 4, -3.8], [5.9, -3.3, 6.1, -3.4], [5.4, -3, 5.8, -3.2], [-3.4, -4.6, -3.2, -4], [-3.1, -4.9, -2.9, -4.3], [-0.6, -2.6, 0.2, -2.9, 1, -2.7]]],
      ...hoofed('pale', [1.7, -2.9], foot(0, 1.7), 0.5, 0),
      ...hoofed('pale', [-3, -3.1], foot(2, -3.1), 0.68, -0.2),
      ['soft', [4.9, -5.8, 5.3, -6.5, 6.1, -6.9, 6.7, -7.7, 6.7, -7.7, 6.5, -6.6, 5.5, -5.6], [], true],
      ['soft', [4.3, -5.7, 3.4, -5.5, 3.2, -4.9, 3.9, -4.9], [], true],
      ['card', [4.1, -5.8, 3.9, -6.8, 4.3, -7.7, 5.2, -8.3, 5.2, -8.3, 4.8, -7.4, 4.6, -6.7, 4.8, -5.8], [], true],
      ['ink', round(5.25, -4.7, 0.16), []],
      // The yoke lies on the neck.
      ['', [[2.3, -6, 2.1, -3.6, 2.9, -2.2, 3.6, -3.8, 3.3, -5.9]]],
      ['soft', [1.7, -6.1, 1.7, -6.1, 2.2, -6.7, 3.2, -6.6, 3.8, -6, 3.8, -6, 2.8, -5.8], [], true],
    ];
  } },
  rock: { box: [-5, -9.6, 8, 1.6], foot: [1, 0, 9], size: 7, list: () => [
    ['stone', [-4.2, 0.2, -4.2, 0.2, -3.9, -1.2, -3.9, -1.2, -2, -1.9, -2, -1.9, -1.4, -4.6, -1.4, -4.6, 0.3, -7.2, 0.3, -7.2, 2, -7.8, 2, -7.8, 3.6, -5.3, 3.6, -5.3, 5, -3.6, 5, -3.6, 5.6, 0.2, 5.6, 0.2, 1, 0.7], [[-2, -1.9, -0.9, -1, -0.8, 0.4], [0.3, -7.2, 0.9, -5, 0.2, -3], [2, -7.8, 2.3, -5.6], [-3.4, -1, -2.6, -0.6], [-0.6, -4, 0, -3.6], [1.6, -3, 2.2, -2.2]]],
    ['', [[0.3, -6.8, 1, -4.6, 0.3, -2.6, 0.9, 0.2], [3.4, -5.1, 2.6, -3.4, 3.2, -1.2], [-1.6, -2.2, -0.2, -2.8]]],
  ] },
  // The mouth of a mine, with a lantern over it.
  mine: { box: [-7, -12.4, 8, 1.6], foot: [1.6, 0, 10], size: 7, list: () => [
    ['stone', [-5.6, 0.3, -5.2, -2.4, -3.9, -3.6, -3.6, -6.6, -1.9, -7.9, -0.7, -10.4, 0.9, -11, 2.2, -8.8, 3.9, -7.5, 4.1, -4.6, 5.4, -3, 5.8, 0.3].flatMap((v, i, l) => (i % 2 ? [] : [v, l[i + 1], v, l[i + 1]])), [[-5, -2.2, -4.2, -1.6], [-3.4, -6.2, -2.8, -5], [3.8, -7.1, 3.2, -5.6], [-0.5, -10, -0.9, -8.8], [5, -2.6, 4.4, -1.4], [-4.9, -1, -4.3, -0.4], [1.9, -8.6, 2.2, -7.6]]],
    ['', [[0.9, -10.8, 0.4, -9.2, 1, -7.6], [-3.8, -3.6, -3.2, -2, -3.5, 0.2], [4.1, -4.6, 3.6, -2.6, 4.2, 0.2], [-1.8, -7.8, -0.8, -7.4]]],
    ['dark', [-2.4, 0.3, -2.4, 0.3, -2.3, -6.1, -2.3, -6.1, 2.3, -6.1, 2.3, -6.1, 2.4, 0.3, 2.4, 0.3]],
  ] },
  timber: { box: [-4, -8, 5, 1], list: () => [
    ['pale', [-3, 0.4, -3, 0.4, -2.8, -6.2, -2.8, -6.2, -1.9, -6.2, -1.9, -6.2, -2, 0.4, -2, 0.4], [[-2.6, -5.8, -2.6, 0], [-2.3, -5, -2.3, 0.2]], true],
    ['pale', [3, 0.4, 3, 0.4, 2.8, -6.2, 2.8, -6.2, 1.9, -6.2, 1.9, -6.2, 2, 0.4, 2, 0.4], [[2.3, -5.8, 2.3, 0], [2.6, -5, 2.6, 0.2]], true],
    ['pale', [-3.5, -7.2, -3.5, -7.2, 3.5, -7.3, 3.5, -7.3, 3.4, -6.1, 3.4, -6.1, -3.4, -6, -3.4, -6], [[-3.2, -6.8, 3.2, -6.8], [-3, -6.4, 2, -6.4]], true],
  ] },
  heap: { box: [-4, -4, 5, 1], foot: [0.4, 0, 5], list: () => [
    ['stone', [-3.2, 0.3, -3.2, 0.3, -2.6, -1, -2.6, -1, -1.4, -1.4, -0.8, -2.4, -0.8, -2.4, 0.6, -2.5, 1, -1.6, 2.2, -1.3, 2.2, -1.3, 3, 0.3, 3, 0.3], [[-2, 0.2, -1.6, -0.8, -0.6, -0.6, -0.4, 0.2], [-0.8, -1.4, 0.2, -1.6, 0.8, -0.8], [0.6, 0.2, 1, -0.6, 1.8, -0.4]]],
    ['', [[-1.6, 0.2, -1.4, -0.9, -0.3, -0.9, 0, 0.2], [0.1, -0.4, 0.8, -1.3, 1.6, -0.6]]],
  ] },
  // Blocks to build with, that hide where new ones come from.
  supply: { box: [-4, -5, 5, 1], foot: [0.6, 0, 6], size: 5, list: () => [
    ['stone', stone(-3.3, 0.3, 3.2), [[-3, -0.3, -2.4, -0.3]]], ['stone', stone(0.1, 0.3, 3), [[1, -0.8, 1.6, -0.8]]], ['stone', stone(-1.9, -1.5, 3.3), [[-1.4, -2.4, -0.8, -2.4]]],
  ] },
  load: { box: [-3, -3, 3, 1], list: () => [['card', stone(-1.5, 0, 3, 1.8), [[-1.1, -0.6, -0.5, -0.6], [0.3, -1.2, 0.8, -1.2]]]] },
  wall: { box: [-6, -6.4, 7, 1], foot: [0.6, 0.1, 10], size: 5, list: () => STONES.map(([x, y, w], i) => ['stone', stone(x, y, w), [[x + 0.3, y - 0.5, x + 0.9, y - 0.5], [x + w * 0.5, y - 1.1, x + w * 0.5 + 0.5, y - 1.1]].slice(i % 2), true]) },
  // The frame of the crane, without its wheel and its arm.
  crane: { box: [-7, -17, 8, 1.4], foot: [0.6, 0, 10], size: 9, list: () => [
    ['', [[-0.2, -4.6, 4.9, -10.2]]],
    ['pale', [-5.2, 0.4, -5.2, 0.4, -5.2, -0.5, -5.2, -0.5, 6.4, -0.5, 6.4, -0.5, 6.4, 0.4, 6.4, 0.4], [[-5, -0.1, 6.2, -0.1]], true],
    ['pale', [4.5, -0.4, 4.5, -0.4, 4.6, -15.6, 4.6, -15.6, 5.5, -15.6, 5.5, -15.6, 5.6, -0.4, 5.6, -0.4], [[4.9, -15, 4.9, -1], [5.2, -14, 5.2, -2]], true],
  ] },
  // A wheel that somebody walks in.
  tread: { box: [-5, -5, 5, 5], size: 8, list: (turn) => {
    const at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const spokes = [...Array(8).keys()].map((i) => turn + (i / 8) * TAU);
    return [['', [...spokes.map((a) => [...at(a, 0.3), ...at(a, 4)])], []], ['', [...spokes.map((a) => [...at(a + 0.2, 3.7), ...at(a + 0.2, 4.4)])], []]];
  } },
  colossus: { box: [-6.4, -12, 8, 2], foot: [1, 0.2, 9], size: 7, list: () => [
    ['stone', tip([-4.2, -1.2, -3.7, -2.8, -2.7, -6, -2, -8, -0.9, -9, 0.9, -9, 2, -8, 2.7, -6, 3.7, -2.8, 4.2, -1.2, 3.1, -0.7, 3, 1, 3, 1, -3, 1, -3, 1, -3.1, -0.7]), [[-2.6, -5.6, -1.9, -5.3], [2.6, -5.6, 1.9, -5.3], [-3.5, -2.9, -2.1, -2.8], [3.5, -2.9, 2.1, -2.8], [-0.6, -8.8, -1.2, -8, -1.7, -7.2], [0.6, -8.8, 1.2, -8, 1.7, -7.2]].map(tip)],
    ['', [[-3, -4.6, -1.8, -4.2], [3, -4.6, 1.8, -4.2], [-3.9, -1.7, -1.9, -1.6], [3.9, -1.7, 1.9, -1.6], [-2.3, -6.9, -1.6, -6.4], [2.3, -6.9, 1.6, -6.4]].map(tip)],
    ['card', tip([-1.6, -6.9, 0, -7.1, 1.6, -6.9, 1.9, -5, 1.5, -2.9, 0.6, -1.9, -0.6, -1.9, -1.5, -2.9, -1.9, -5]), [[-1.3, -5.7, -0.8, -6, -0.3, -5.6], [0.3, -5.6, 0.8, -6, 1.3, -5.7], [-1.2, -4.7, -0.8, -4.5, -0.4, -4.7], [0.4, -4.7, 0.8, -4.5, 1.2, -4.7], [1, -2.7, 1.5, -4.2], [0.8, -2.6, 1.2, -3.6], [-0.5, -2.5, 0, -2.3, 0.5, -2.5], [1.6, -6.6, 1.1, -6, 1.3, -5.4]].map(tip)],
    ['pale', tip([-2, -7.5, 0, -7.9, 2, -7.5, 2, -6.6, 0, -6.9, -2, -6.6]), [[-1.6, -7, 0, -7.4, 1.6, -7]].map(tip), true],
    ['ink', tip([-1.3, -5, -0.8, -5.25, -0.35, -4.95, -0.8, -4.85]), []],
    ['ink', tip([0.35, -4.95, 0.8, -5.25, 1.3, -5, 0.8, -4.85]), []],
    ['', [[0.1, -5.2, 0.45, -3.8, -0.3, -3.7], [-0.7, -3, 0, -2.8, 0.7, -3]].map(tip)],
    ['pale', tip([-0.55, -2, -0.55, -2, 0.55, -2, 0.55, -2, 0.8, 1, 0.8, 1, -0.8, 1, -0.8, 1]), [[-0.5, -1.4, 0.5, -1.4], [-0.6, -0.8, 0.6, -0.8], [-0.7, -0.2, 0.7, -0.2]].map(tip), true],
  ] },
  amphora: { box: [-6, -9, 7, 2], foot: [1, 0.2, 7], size: 5, list: () => [
    ['', [[-1, -6.2, -2.9, -6, -2.2, -4.2], [1, -6.2, 2.9, -6, 2.2, -4.2]].map(tip)],
    ['pale', tip([-0.8, -6.6, -0.8, -6.6, 0.8, -6.6, 0.8, -6.6, 0.9, -5, 2.4, -4, 2.4, -2, 1.4, 1, -1.4, 1, -2.4, -2, -2.4, -4, -0.9, -5]), [[-2.3, -3.5, 0, -3.1, 2.3, -3.5], [-2.3, -3.1, 0, -2.7, 2.3, -3.1], [-2, -3.2, -1.5, -2.9, -1, -3.2, -0.5, -2.9, 0, -3.1, 0.5, -2.9, 1, -3.1, 1.6, -3]].map(tip)],
    ['', [[-2.3, -3.6, 0, -3.1, 2.3, -3.6], [-2.2, -2.4, 0, -1.9, 2.2, -2.4]].map(tip)],
    ['card', tip([-1.2, -6.4, -1.2, -7.1, 0, -7.3, 1.2, -7.1, 1.2, -6.4, 0, -6.3]), [[-0.9, -6.7, 0, -6.9, 0.9, -6.7]].map(tip)],
  ] },
  dune: { box: [-6.6, -3, 7, 2], size: 5, list: () => [['sand', [-6, 0.9, -6, 0.9, -4, -0.3, -2, -1.2, 0.4, -0.8, 2.6, -1.1, 4.4, 0, 6, 0.9, 6, 0.9, 0, 1.4], [[-4.4, 0.4, -2, -0.5, 0, 0], [0.6, 0.4, 2.6, -0.3, 4.2, 0.5], [-2, 0.7, 0, 0.3, 2, 0.8]]]] },
  sheep: { box: [-3.6, -5, 4.6, 1], foot: [0.2, 0.1, 4], list: ([bow, gait, stares]) => {
    const foot = (i, x) => (gait < 0 ? [x, 0] : ((v) => [x + v[0], v[1]])(pace(gait + [0, 0.5, 0.25, 0.75][i], 0.55, 0.4)));
    const [hx, hy] = [2.1 + 0.3 * bow, -3.1 + 2.1 * bow];
    return [
      ['', [[1, -1.2, ...foot(0, 1)], [-1, -1.2, ...foot(2, -1)], [1.5, -1.3, ...foot(1, 1.6)], [-1.5, -1.3, ...foot(3, -1.5)]]],
      ['card', wool(0, -2.2, 1.9, 1.2), [curl(-1.2, -2.6), curl(-0.4, -3.1), curl(0.5, -3), curl(1.2, -2.5), curl(-0.8, -1.9), curl(0.1, -2.2), curl(0.9, -1.7), curl(-1.5, -1.9), curl(0, -1.4), curl(1.5, -2)]],
      ...(stares ? [
        ['soft', [hx - 1.2, hy - 0.5, hx - 0.2, hy - 0.3, hx + 0.8, hy - 0.5, hx + 0.7, hy, hx - 0.2, hy + 0.1, hx - 1.1, hy], [], true],
        ['soft', [hx - 0.2, hy - 0.8, hx + 0.4, hy - 0.4, hx + 0.2, hy + 0.7, hx - 0.6, hy + 0.7, hx - 0.8, hy - 0.4], [], true],
        ['white', (p) => [-0.5, 0.1].forEach((v) => round(hx + v, hy - 0.1, 0.17)(p)), []],
      ] : [
        ['soft', [hx - 0.6, hy - 0.5, hx + 0.1, hy - 0.7, hx + 0.9, hy + 0.1 + 0.3 * bow, hx + 0.8, hy + 0.6 + 0.3 * bow, hx, hy + 0.5], [], true],
        ['soft', [hx - 0.2, hy - 0.4, hx - 1, hy - 0.5, hx - 1, hy + 0.1, hx - 0.3, hy], [], true],
      ]),
    ];
  } },
  dog: { box: [-4, -5, 5, 1], foot: [0, 0.2, 4], list: (gait) => {
    const foot = (i, x) => ((v) => [x + v[0], v[1]])(pace(gait + [0, 0.12, 0.5, 0.62][i], 1.5, 0.7));
    const leap = -0.35 * Math.sin(gait * TAU);
    return [
      ['', [[1, -1.4 + leap, ...foot(0, 1.3)], [1.2, -1.4 + leap, ...foot(1, 1.5)], [-1.4, -1.4 + leap, ...foot(2, -1.4)], [-1.2, -1.4 + leap, ...foot(3, -1.2)], [-1.7, -2 + leap, -2.6, -2.6, -3.3, -2.5 - leap]]],
      ['pale', [-1.9, -1.9, -1.6, -2.5, 0, -2.3, 1.2, -2.7, 1.8, -3.5, 2.5, -3.4, 3.4, -2.7, 3.2, -2.4, 2.3, -2.4, 1.7, -1.4, 0.8, -1.1, -0.6, -1.6, -1.6, -1.2].map((v, i) => (i % 2 ? v + leap : v)), [[-1, -1.6 + leap, -0.9, -2.2 + leap], [1, -2.2 + leap, 1.3, -1.6 + leap]]],
      ['ink', [1.9, -3.4 + leap, 1.2, -3.1 + leap, 1.4, -2.5 + leap, 2, -2.9 + leap], [], true],
    ];
  } },
  // The dog sits there and has seen something.
  watchdog: { box: [-2.6, -5, 3, 1], foot: [0.3, 0.1, 2.6], list: (_, full) => [
    ['pale', [-1.5, 0, -1.5, 0, -1.5, -0.9, -0.7, -2, 0, -2.6, 0.6, -2.6, 0.9, -1.8, 0.8, -0.8, 1, 0, 1, 0, 0.5, 0.06, 0.3, -0.6, 0, -0.1, 0, 0.06, -0.6, 0.08], [[-0.9, -0.1, -1.1, -0.9, -0.6, -1.3, -0.2, -0.7], [-0.6, -1.9, -0.9, -1.4]]],
    ...(full ? [
      ['pale', [0.4, -4, 1.1, -3.6, 1, -2.7, 0.4, -2.1, -0.2, -2.7, -0.3, -3.6], [], true],
      ['soft', [-0.1, -3.9, -0.6, -3.7, -0.7, -2.8, -0.2, -3.1], [], true],
      ['soft', [0.9, -3.9, 1.4, -3.7, 1.5, -2.8, 1, -3.1], [], true],
      ['ink', (p) => [[0.12, -3.2, 0.12], [0.68, -3.2, 0.12], [0.4, -2.5, 0.16]].forEach(([x, y, r]) => round(x, y, r)(p)), []],
    ] : [
      ['pale', [-0.7, -4.3, -0.7, -4.3, 0.4, -4, 1.5, -4.3, 1.5, -4.3, 1.4, -2.9, 0.4, -2.1, -0.6, -2.9]],
      ['', [[0, -3.5, 0, -3.1], [0.8, -3.5, 0.8, -3.1]]],
    ]),
  ] },
  table: { box: [-3, -4.6, 4, 1], foot: [0.4, 0.1, 3], list: () => [
    ['pale', [-1.1, -3, -1.1, -3, 1.1, -3, 1.1, -3, 1.6, -1.5, 1.1, 0.1, 1.1, 0.1, 0, 0.4, -1.1, 0.1, -1.1, 0.1, -1.6, -1.5], [[-0.4, -2.8, -0.5, -1.4, -0.4, 0.2], [0.4, -2.8, 0.5, -1.4, 0.4, 0.2], [0.9, -2.8, 1.1, -1.4, 0.9, 0.1]]],
    ['', [[-1.4, -2.1, 0, -1.8, 1.4, -2.1], [-1.4, -0.8, 0, -0.5, 1.4, -0.8]]],
    // The map hangs over the edge.
    ['card', [-2, -3.5, -2, -3.5, 1.9, -3.6, 1.9, -3.6, 2.3, -2.9, 2.2, -2.3, 2.2, -2.3, 1.2, -2.8, -0.6, -2.8, -2.4, -2.4, -2.4, -2.4, -2.3, -3], [[-1.6, -3.3, -0.9, -3, -0.2, -3.3, 0.6, -3, 1.4, -3.3], [-1.2, -2.9, -0.8, -3.2], [0.9, -3.4, 1.2, -3.1], [1.2, -3.4, 0.9, -3.1], [1.7, -3.2, 1.9, -2.6]]],
  ] },
  keg: { box: [-3.6, -6, 4.6, 1], foot: [0.4, 0.1, 5], list: () => [
    ['', [[-1.9, -1.8, -2.4, 0.3], [1.9, -1.8, 2.4, 0.3], [-1.4, -1.6, 1.4, 0.2], [1.4, -1.6, -1.4, 0.2]]],
    ['pale', [-2.1, -4.6, -2.1, -4.6, 0, -5.1, 2.1, -4.6, 2.1, -4.6, 2.5, -3.1, 2.1, -1.5, 2.1, -1.5, 0, -1.1, -2.1, -1.5, -2.1, -1.5, -2.5, -3.1], [[-2.2, -4, 0, -4.3, 2.2, -4], [-2.3, -3.2, 2.3, -3.2], [-2.2, -2.2, 0, -2, 2.2, -2.2]]],
    ['', [[-1.3, -4.8, -1.6, -3.1, -1.3, -1.3], [1.3, -4.8, 1.6, -3.1, 1.3, -1.3]]],
    ['soft', [2.2, -2.3, 2.2, -2.3, 3.2, -2.3, 3.2, -2.3, 3.1, -1.5, 2.8, -1.5, 2.7, -1.9, 2.2, -1.9], [], true],
  ] },
};

// The old things in the sand lean to one side.
function tip(line) {
  const [c, s] = [Math.cos(0.17), Math.sin(0.17)];
  return line.map((v, i) => (i % 2 ? line[i - 1] * s + v * c : v * c - line[i + 1] * s));
}

// ---- What flies about

// Chips, splinters or sand that a blow has thrown up `age` seconds ago. They leave for
// `turn`, and fall back to the ground.
function spray({ ctx, pal, much }, x, y, age, { many = 6, turn = -1.2, wide = 1.6, fast = 9, size = 0.5, ground = 0.3, tint = 'card' }) {
  if (age < 0 || age > 1.1) return;
  ctx.beginPath();
  for (let i = 0; i < many; i++) {
    const a = turn + wide * (speck(i, 3) - 0.5);
    const v = fast * (0.6 + 0.6 * speck(3, i));
    const [px, py] = [x + Math.cos(a) * (0.6 + v * age), y + Math.sin(a) * (0.6 + v * age) + 14 * age * age];
    if (py > ground) continue;
    const r = size * (0.7 + 0.6 * speck(i, i));
    const [c, d] = [Math.cos(age * 9 + i) * r, Math.sin(age * 9 + i) * r];
    ctx.moveTo(px + c, py + d);
    ctx.lineTo(px - d * 0.5, py + c * 0.5);
    ctx.lineTo(px - c, py - d);
    ctx.lineTo(px + d * 0.5, py - c * 0.5);
    ctx.closePath();
  }
  ctx.globalAlpha = much * clamp((1.1 - age) * 3);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.5 * size;
  ctx.stroke();
  ctx.fillStyle = hue(tint, '', pal);
  ctx.fill();
  ctx.globalAlpha = much;
}

// A few lines that are drawn anew each time, such as ropes.
function lines({ ctx, pal, eye, full }, width, draw) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = full ? Math.max(width * eye.pen, 0.9 * eye.px) : width;
  ctx.beginPath();
  draw(ctx);
  ctx.stroke();
}

// ---- At work

// Two blows with something heavy: up over the head, a moment of rest, and down.
const HIT = 0.56;
const BLOW = [
  [0, [0, -2.9, 0.1, 0.02, 1.3, -3.9, -0.5]],
  [0.3, [-0.35, -2.95, -0.16, -0.1, 0.3, -6.7, -2.3]],
  [0.46, [-0.45, -2.98, -0.22, -0.12, 0.0, -6.9, -2.75]],
  [HIT, [0.5, -2.5, 0.42, 0.1, 2.1, -3.5, 0.16], true],
  [0.7, [0.5, -2.5, 0.42, 0.1, 2.1, -3.5, 0.18]],
  [0.84, [0.2, -2.75, 0.2, 0, 1.7, -3.9, -0.1]],
  [1, [0, -2.9, 0.1, 0.02, 1.3, -3.9, -0.5]],
];
// He puts the axe down and sets up the next one to split.
const FETCH = [
  [0, [0, -2.9, 0.1, 0.02, 1.3, -3.9, -0.5, 2.6, -4.6]],
  [0.22, [-0.3, -2.7, 0.3, 0.1, 0.1, -3.4, 1.2, 2.4, -3.4]],
  [0.42, [-0.7, -2.3, 0.86, 0.1, 0.1, -2.8, 1.3, 3, -1.4]],
  [0.5, [-0.7, -2.3, 0.86, 0.1, 0.1, -2.8, 1.3, 3, -1.4]],
  [0.7, [0, -2.7, 0.4, 0.1, 0.2, -3.3, 1.2, 3.2, -4.0]],
  [0.78, [0, -2.7, 0.4, 0.1, 0.2, -3.3, 1.2, 3.2, -4.0]],
  [1, [0, -2.9, 0.1, 0.02, 1.3, -3.9, -0.5, 2.6, -4.6]],
];

function splitting(s, seed) {
  const long = 1.75;
  const round3 = round12(s, 3 * long, speck(seed, 1)) * 3;
  const [turn, t] = [Math.floor(round3), round3 % 1];
  const age = (t - HIT) * long;
  const [x, bx] = [-2.4, 3.9];
  thing(s, 'logs', -10, -0.6);
  thing(s, 'half', 8.6, 0.6);
  thing(s, 'half', 1.2, 1.8, { way: -1 });
  thing(s, 'block', bx, 0);
  const split = turn === 1 && age >= 0;
  if (turn === 2) {
    // The next one comes from the ground, in his hand.
    const k = ease(during(t, 0.5, 0.7));
    if (t > 0.46) thing(s, 'billet', mix(2.2, bx, k), mix(0.6, -1.2, k) - 2 * k * (1 - k));
  } else if (!split) thing(s, 'billet', bx, -1.2);
  person(s, x, 0, one('cutter', seed), stance(moment(turn === 2 ? FETCH : BLOW, t)), { tool: 'axe', look: s.look });
  if (turn === 2) return;
  if (split && age < 0.5) for (const [to, low, way] of [[8.6, 0.6, 1], [1.2, 1.8, -1]]) {
    const k = age / 0.5;
    const { ctx } = s;
    ctx.save();
    ctx.translate(mix(bx, to, k), mix(-2.4, low, k) - 9 * k * (1 - k));
    ctx.rotate(way * (k - 1) * 4.4);
    plain(ctx, THINGS.half.list(), s.color, s.pal);
    ctx.restore();
  }
  spray(s, bx, -3.2, age, { many: split ? 9 : 6 });
}

// Two with a long saw. What one pulls, the other lets go.
const SAW = [
  [0, [0.5, -2.7, 0.34, 0.02, 2.0, -3.7, 3.0, -3.7]],
  [0.5, [-0.7, -2.75, -0.1, 0.06, 0.2, -3.6, 1.2, -3.6]],
  [1, [0.5, -2.7, 0.34, 0.02, 2.0, -3.7, 3.0, -3.7]],
];
function sawing(s, seed) {
  const t = round12(s, 1.5, speck(seed, 1));
  const left = moment(SAW, t);
  const right = moment(SAW, (t + 0.5) % 1);
  const [a, b] = [-6.4 + left[6], 6.4 - right[6]];
  thing(s, 'logs', -11, -2);
  thing(s, 'trunk', 0, 0);
  const { ctx, pal } = s;
  // The blade, with its teeth down and a grip at either end.
  ctx.beginPath();
  trace(ctx, [a, -4.1, b, -4.1, b, -3.4]);
  const teeth = 9;
  for (let i = 0; i < teeth; i++) for (const [u, v] of [[0.5, -2.8], [1, -3.2]]) ctx.lineTo(mix(b, a, (i + u) / teeth), v);
  ctx.closePath();
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.card;
  ctx.lineWidth = s.full ? 0.45 * s.eye.pen : 0.45;
  ctx.fill();
  ctx.stroke();
  lines(s, 0.9, (c) => {
    for (const x of [a, b]) trace(c, [x, -4.8, x, -2.8]);
  });
  thing(s, 'cut', 0, 0);
  const box = [-3.4, -8, 5, 1.4];
  person(s, -6.4, 0.2, one('cutter', seed), stance(left), { box, look: feels(s, 0, 2) });
  person(s, 6.4, 0.2, one('cutter', seed + 1), stance(right), { way: -1, box, look: feels(s, 1, 2) });
  // Dust falls from the cut.
  for (let i = 0; i < 3; i++) spray(s, i * 0.5 - 0.5, -2, ((s.clock * 1.6 + i / 3) % 1) * 0.55, { many: 2, fast: 1.2, size: 0.26, turn: 1, wide: 3, ground: 0.6 });
}

const MOW = [
  [0, [-0.3, -2.75, 0.16, 0.1, -0.5, -3.7, 1.3]],
  [0.22, [-0.5, -2.75, 0.14, 0.12, -0.9, -3.7, 1.4]],
  [0.44, [0.6, -2.6, 0.32, 0.02, 1.7, -3.7, 0.62], true],
  [0.58, [0.6, -2.65, 0.28, 0, 1.8, -3.8, 0.56]],
  [1, [-0.3, -2.75, 0.16, 0.1, -0.5, -3.7, 1.3]],
];
const RAKE = [
  [0, [0.4, -2.8, 0.26, 0.08, 1.6, -3.7, 0.72]],
  [0.5, [-0.5, -2.8, -0.02, 0.08, 0.1, -3.5, 0.86]],
  [0.68, [-0.3, -2.85, 0.04, 0.04, 0.4, -4.1, 0.6]],
  [1, [0.4, -2.8, 0.26, 0.08, 1.6, -3.7, 0.72]],
];
function mowing(s, seed) {
  const long = 2;
  const t = round12(s, long, speck(seed, 1));
  const wind = Math.sin(s.clock * 1.3 + seed);
  const lean = s.full ? Math.round(wind * 3) : wind * 3;
  thing(s, 'sheaf', -12.4, -0.8);
  thing(s, 'sheaf', -9.3, -2.2);
  lines(s, 0.5, (c) => {
    for (let i = 0; i < 11; i++) trace(c, [-7 + i * 1.1, 0.4 + 1.4 * speck(i, 7), -6.8 + i * 1.1, -0.5 + 1.4 * speck(i, 7)]);
  });
  thing(s, 'corn', 10.6, -0.6, { state: lean });
  person(s, -6.8, 1, one('raker', seed), stance(moment(RAKE, round12(s, 2.5, speck(seed, 2)))), { tool: 'rake', look: feels(s, 1, 2), box: [-4, -8, 8, 2.4] });
  person(s, 1.9, 0.2, one('farmer', seed), stance(moment(MOW, t)), { tool: 'scythe', look: feels(s, 0, 2), box: [-5, -8.6, 10, 4.4] });
  spray(s, 7.9, -1.2, (t - 0.4) * long, { many: 7, turn: -1.1, fast: 7, size: 0.6, tint: 'straw' });
}

// A plow with its handles, which is in the hands of whoever walks behind it.
const PLOW = [
  ['', [[1.5, -3.4, 3, -2.4, 4.6, -0.6], [1.9, -3.5, 3.6, -2.6, 5.4, -0.9]]],
  ['pale', [3.2, -1.9, 3.2, -1.9, 8.2, -2.3, 8.2, -2.3, 8.2, -1.7, 8.2, -1.7, 3.6, -1.2, 3.6, -1.2], [[3.6, -1.6, 8, -2]], true],
  ['card', [4.2, -1.3, 4.2, -1.3, 5.6, -1.4, 5.6, -1.4, 6.9, 0.7, 6.9, 0.7, 5.3, 0.5, 4.4, 0], [[4.6, -1, 5.4, 0.2], [5, -1.1, 6, 0.3]]],
];
// They go around and around: along one furrow and back along the other.
function plowing(s, seed) {
  // They are quick to turn at the ends, where the man and the ox get in each other's way.
  const even = (s.clock / 26 + 0.25 + (seed % 2) / 2 + 0.08 * speck(seed, 1)) * TAU;
  const go = even + 0.33 * Math.sin(2 * even) - 0.68;
  const spot = (a) => {
    const turns = Math.floor(a / Math.PI);
    return { x: -7.4 * Math.cos(a), y: 0.2 + 3.1 * Math.sin(a), way: turns % 2 ? -1 : 1, gone: 7.4 * (2 * turns + 1 - Math.cos(a - turns * Math.PI)) };
  };
  const step = (v, n) => (s.eye.near ? Math.floor((v - Math.floor(v)) * n) / n : v);
  const [ox, he] = [spot(go + 1.36), spot(go)];
  lines(s, 0.45, (c) => {
    for (let i = 0; i < 5; i++) {
      const y = -2.9 + i * 1.5;
      const far = 10.5 * Math.sqrt(1 - ((i - 2) / 3.4) ** 2);
      for (let j = 0; j < 4; j++) bend(c, [mix(-far, far, j / 4) + 0.3, y, mix(-far, far, (j + 0.5) / 4), y + 0.3, mix(-far, far, (j + 0.86) / 4), y]);
    }
  });
  const acts = [
    [ox.y, () => thing(s, 'ox', ox.x, ox.y, { state: step(ox.gone / 4.34, 12), way: ox.way })],
    [he.y, () => {
      const t = step(he.gone / 4.5, 12);
      const pose = stance([0, -2.85 - 0.1 * Math.cos(t * 2 * TAU), 0.24, 0, 1.5, -3.4, 1.9, -3.5], [pace(t, 1.35, 0.8), pace(t + 0.5, 1.35, 0.8)]);
      person(s, he.x - he.way * 3.4, he.y, one('farmer', seed), pose, { way: he.way, look: s.look, hold: PLOW, held: 'plow', box: [-3.4, -8, 9, 2] });
    }],
  ];
  acts.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());
  if (ox.way === he.way) lines(s, 0.4, (c) => bend(c, [ox.x + ox.way * 2.4, ox.y - 3.2, (ox.x + he.x) / 2 + he.way * 2, (ox.y + he.y) / 2 - 2, he.x + he.way * 4.6, he.y - 2]));
}

const BARROW = (full, lift) => {
  // It tips over its wheel as the handles go up.
  const turn = (v, i, l) => {
    const [x, y] = i % 2 ? [l[i - 1] - 6.2, v + 0.8] : [v - 6.2, l[i + 1] + 0.8];
    return i % 2 ? -0.8 + x * Math.sin(lift) + y * Math.cos(lift) : 6.2 + x * Math.cos(lift) - y * Math.sin(lift);
  };
  return [
    ['', [[1, -2.7, 3, -2.4, 6.2, -0.9], [3.2, -2, 2.9, 0]].map((l) => l.map(turn))],
    ...(full ? [['stone', [2.6, -2.8, 3.1, -3.9, 4.2, -4.3, 5.2, -4.2, 6, -3.2, 6.2, -2.8].map(turn), [[3.4, -3.6, 4, -3.2], [4.6, -3.9, 5, -3.2]].map((l) => l.map(turn)), true]] : []),
    ['pale', [2.3, -3, 2.3, -3, 6.6, -3, 6.6, -3, 5.7, -1.4, 5.7, -1.4, 3.1, -1.5, 3.1, -1.5].map(turn), [[2.7, -2.4, 6.1, -2.4]].map((l) => l.map(turn)), true],
    ['card', round(6.2, -0.8, 0.86), [[5.5, -0.8, 6.9, -0.8], [6.2, -1.5, 6.2, -0.1]]],
  ];
};
// Out of the mine with a full barrow, and back with an empty one.
function hauling(s, seed, from, to) {
  const t = round12(s, 12, speck(seed, 2));
  const out = ease(during(t, 0.04, 0.4)) - ease(during(t, 0.58, 0.94));
  const x = mix(from, to, out);
  const lift = 0.9 * (ease(during(t, 0.42, 0.47)) - ease(during(t, 0.52, 0.57)));
  const gait = (x - from) / 4.5;
  const still = out === 1 || out === 0;
  const step = s.eye.near ? Math.floor((gait - Math.floor(gait)) * 12) / 12 : gait;
  const feet = still ? [[-0.9, 0.05], [0.9, -0.05]] : [pace(step, 1.35, 0.8), pace(step + 0.5, 1.35, 0.8)];
  const up = s.eye.near ? Math.round(lift * 8) / 8 : lift;
  const full = t < 0.48;
  person(s, x, 1.1, one('miner', seed + 1), stance([0.2 * up, -2.85, 0.16 + 0.1 * up, 0, 1 + 0.6 * up, -2.9 - 2.4 * up, 1.4 + 0.6 * up, -3 - 2.4 * up], feet), { look: feels(s, 0, 2), hold: BARROW(full, up), held: `barrow ${full} ${up}`, box: [-3, -8.4, 9, 2] });
  spray(s, x + 7.4, -0.8, (t - 0.47) * 12, { many: 7, turn: -0.5, fast: 4, size: 0.7, tint: 'stone', ground: 1.4 });
}

const LANTERN = [
  ['', [[0, 0, 0, 1]]],
  [HOT[2], [-0.6, 1, -0.6, 1, 0.6, 1, 0.6, 1, 0.7, 2.7, 0.7, 2.7, -0.7, 2.7, -0.7, 2.7]],
  [HOT[1], [0, 1.5, 0, 1.5, 0.24, 2.2, 0, 2.5, -0.24, 2.2]],
  ['soft', [-0.8, 1.2, -0.8, 1.2, 0, 0.5, 0, 0.5, 0.8, 1.2, 0.8, 1.2]],
  ['soft', [-0.85, 2.6, -0.85, 2.6, 0.85, 2.6, 0.85, 2.6, 0.75, 3, 0.75, 3, -0.75, 3, -0.75, 3]],
];
function mining(s, seed) {
  const long = 1.75;
  const t = round12(s, long, speck(seed, 1));
  thing(s, 'mine', -9, -1);
  const hauls = seed % 2;
  if (hauls) hauling(s, seed, -10.6, -6.6);
  thing(s, 'timber', -9, -1);
  thing(s, 'rock', 9.9, -0.3);
  if (!hauls) thing(s, 'heap', -3, 0.8);
  // A lantern at the entrance.
  const { ctx } = s;
  const swing = Math.sin(s.clock * 1.4 + seed) * 0.12;
  ctx.save();
  ctx.translate(-5.4, -7.6);
  ctx.rotate(swing);
  if (s.full) parts(ctx, LANTERN, '', s.pal, s.eye, { size: 2, width: 0.4 });
  else plain(ctx, LANTERN.slice(0, 2), '', s.pal);
  ctx.globalAlpha = s.much;
  ctx.restore();
  person(s, 1.3, 0.2, one('miner', seed), stance(moment(BLOW, t)), { tool: 'pick', look: hauls ? feels(s, 1, 2) : s.look });
  const age = (t - HIT) * long;
  spray(s, 6.7, -2, age, { many: 7, turn: -2, fast: 10, size: 0.42, tint: 'stone' });
  // Splinters fly where the point has struck.
  if (age >= 0 && age < 0.16) lines(s, 0.55, (c) => {
    for (let i = 0; i < 7; i++) {
      const a = -2.9 + i * 0.44;
      const [r, far] = [0.7 + age * 9, 1.9 + age * 14];
      trace(c, [6.7 + Math.cos(a) * r, -2 + Math.sin(a) * r, 6.7 + Math.cos(a) * far, -2 + Math.sin(a) * far]);
    }
  });
}

// He stands ready with both hands on the maul, or waves the next block over.
const READY = [0, -2.9, 0.1, 0.02, 1.3, -3.9, -0.5, 2.62, -4.62];
const WAVE = [
  [0, [0, -2.9, 0, 0, 1.3, -3.9, 1.3, 1.9, -6.6]],
  [0.5, [0, -2.9, -0.04, 0, 1.3, -3.9, 1.3, 1.3, -7.2]],
  [1, [0, -2.9, 0, 0, 1.3, -3.9, 1.3, 1.9, -6.6]],
];
function building(s, seed) {
  const t = round12(s, 14, speck(seed, 1));
  const clear = s.clock / 14 + speck(seed, 1);
  const u = clear - Math.floor(clear);
  // The arm swings over the wall and back, and the rope goes up and down.
  const out = ease(during(u, 0.4, 0.5)) - ease(during(u, 0.72, 0.82));
  const [tx, ty] = [mix(0.3, 5.1, out), -18 + 0.7 * out];
  const hang = moment([[0, [-0.4]], [0.04, [-0.4]], [0.4, [-11.5]], [0.5, [-11.5]], [0.58, [-5.1]], [0.62, [-5.1]], [0.72, [-11.5]], [0.82, [-11.5]], [0.98, [-0.4]], [1, [-0.4]]], u)[0];
  const loaded = u < 0.6;
  const sway = Math.sin(s.clock * 2.1) * 0.25 * during(-hang, 1, 4);
  // Four blows drive the block home.
  const blows = during(t, 0.64, 0.965) * 4;
  const driven = Math.min(4, Math.floor(blows + 1 - HIT));
  const turn = (-hang / 4) % (TAU / 8);
  const spin = s.eye.near ? (Math.round((turn / (TAU / 8)) * 8) / 8) * (TAU / 8) : turn;
  thing(s, 'crane', -8.4, 0);
  const walk = -hang / 4.5;
  const step = s.eye.near ? Math.floor((walk - Math.floor(walk)) * 12) / 12 : walk - Math.floor(walk);
  person(s, -9.1, -0.7, one('mason', seed + 1), stance([0, -2.75, 0.16, 0, 0.9, -4.1, 1.6, -4.6], [pace(step, 0.9, 0.6), pace(step + 0.5, 0.9, 0.6)]), { box: [-3, -8, 4, 1.4] });
  thing(s, 'tread', -8.6, -4.6, { state: spin });
  const { ctx, pal, eye } = s;
  ctx.beginPath();
  ctx.arc(-8.6, -4.6, 4.3, 0, TAU);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = s.full ? 0.9 * Math.max(eye.pen, 0.6) : 0.9;
  ctx.stroke();
  if (s.full && eye.px < 0.3) {
    ctx.strokeStyle = hue('pale', '', pal);
    ctx.lineWidth = 0.9 * Math.max(eye.pen, 0.6) - 1.6 * eye.px;
    ctx.stroke();
  }
  // The arm, with the rope over its end.
  stick(ctx, [-3.4, -11, tx, ty], 0.8, pal, eye, hue('pale', '', pal));
  lines(s, 0.42, (c) => trace(c, [-8.6, -4.6, -3.4, -15.6, tx, ty, tx + sway, hang - 1.8]));
  if (loaded) {
    thing(s, 'load', tx + sway, hang);
    lines(s, 0.42, (c) => trace(c, [tx + sway - 1.5, hang, tx + sway - 1.3, hang - 1.8, tx + sway, hang - 2.9, tx + sway + 1.3, hang - 1.8, tx + sway + 1.5, hang]));
  } else if (driven < 4) thing(s, 'load', 5.1, -5.1 + driven * 0.45);
  thing(s, 'supply', 0.4, 0.8);
  thing(s, 'wall', 8.4, 0.4);
  const busy = blows > 0 && blows < 4;
  const calls = ease(during(t, 0, 0.04)) - ease(during(t, 0.59, 0.635));
  const pose = busy ? moment(BLOW, blows % 1) : moment(WAVE, round12(s, 1)).map((v, i) => mix(READY[i], v, calls));
  person(s, 11, -4.8, one('mason', seed), stance(pose), { way: -1, tool: 'maul', look: s.look });
  if (busy) spray(s, 5.6, -6.6, (blows % 1 - HIT) * 1.13, { many: 5, fast: 7, size: 0.36, tint: 'stone', ground: -4.9 });
}

// Where the sheep like to be, and when each of them goes for a few steps.
const FLOCK = [[2.4, -2.4, 0.1], [8.8, -3, 0.55], [5, 2, 0.3], [11.4, 0.9, 0.78]];
function herding(s, seed) {
  const long = 18;
  const clear = s.clock / long + speck(seed, 1);
  const u = clear - Math.floor(clear);
  const [run, mid] = [during(u, 0.56, 0.76), [6, 0]];
  // They draw together while the dog runs around them.
  const wary = ease(during(u, 0.55, 0.6)) - ease(during(u, 0.8, 0.95));
  const step = (v, n) => (s.eye.near ? Math.floor((v - Math.floor(v)) * n) / n : v - Math.floor(v));
  const acts = FLOCK.map(([x, y, when], i) => {
    const w = (u + when) % 1;
    const gone = 2.6 * (ease(during(w, 0.1, 0.24)) - ease(during(w, 0.5, 0.64)));
    const walks = (w > 0.1 && w < 0.24) || (w > 0.5 && w < 0.64);
    const way = w > 0.1 && w < 0.5 ? 1 : -1;
    const nibble = 0.86 + 0.14 * Math.sin(s.clock * 5 + i * 2);
    const bow = walks ? 0.35 : nibble * (1 - wary) * ease(3 + 4 * Math.sin(u * TAU * 2 + i * 2.1));
    const [a, b] = [mix(x + gone - 1.3, mid[0], 0.24 * wary), mix(y, mid[1], 0.24 * wary)];
    return [b, () => thing(s, 'sheep', a, b, { state: [s.eye.near ? Math.round(bow * 6) / 6 : bow, walks ? step(gone / 1.84, 8) : -1, s.look === 'us' && i === seed % 4], way })];
  });
  const lap = Math.PI + TAU * ease(run);
  const [dx, dy] = [mid[0] + 8.8 * Math.cos(lap), mid[1] + 3.2 * Math.sin(lap)];
  const runs = run > 0 && run < 1;
  acts.push([dy, () => {
    if (runs) return thing(s, 'dog', dx, dy, { state: step(s.clock * 2.6, 8), way: Math.sin(lap) > 0 ? -1 : 1 });
    if (s.look === 'us') return thing(s, 'watchdog', dx, dy);
    const { ctx, pal, eye } = s;
    if (s.full) return place(s, 'watch', dx, dy, [-2.6, -4, 3, 1], (pen) => gear(pen, 'dog', '', pal, eye, { size: 4 }));
    ctx.save();
    ctx.translate(dx, dy);
    gear(ctx, 'dog', '', pal, eye);
    ctx.restore();
  }]);
  // The shepherd sends the dog with a wave of the arm.
  const sent = ease(during(u, 0.53, 0.56)) - ease(during(u, 0.64, 0.68));
  const k = s.eye.near ? Math.round(sent * 5) / 5 : sent;
  const breath = Math.round(Math.sin(s.clock * 0.9 + seed) * (s.eye.near ? 2 : 20)) / (s.eye.near ? 2 : 20);
  acts.push([0.2, () => person(s, -7.4, 0.2, one('shepherd', seed), stance([0.1 * breath, -2.95, 0.02 * breath + 0.06 * k, 0.04 * breath, -1.5, -4.2, -1.56, mix(0.5, 2.5, k), mix(-3.3, -5.3, k)], [[-0.62, 0.04], [0.6, -0.08]]), { tool: 'crook', look: s.look, box: [-4.4, -11, 4.4, 1.4] })]);
  acts.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());
}

const DIG = [
  [0, [0, -2.85, 0.14, 0.06, 0.9, -4.5, 0.98]],
  [0.14, [-0.1, -2.95, 0.06, 0.04, 0.8, -5.1, 1.0]],
  [0.24, [0.5, -2.5, 0.4, 0.1, 1.7, -3.7, 0.92], true],
  [0.34, [0.5, -2.5, 0.4, 0.1, 1.7, -3.7, 0.92]],
  [0.46, [0.1, -2.5, 0.26, 0, 1.1, -3.1, 0.46]],
  [0.6, [-0.5, -2.95, -0.2, -0.1, -0.1, -5, -2.1], true],
  [0.7, [-0.5, -2.95, -0.22, -0.1, -0.2, -5, -2.25]],
  [1, [0, -2.85, 0.14, 0.06, 0.9, -4.5, 0.98]],
];
function digging(s, seed) {
  const long = 2.5;
  const t = round12(s, long, speck(seed, 1));
  thing(s, 'dune', -9.4, 0);
  thing(s, seed % 2 ? 'amphora' : 'colossus', 8.2, 0.2);
  person(s, 0, 0.4, one('digger', seed), stance(moment(DIG, t), FEET, 1.9), { tool: 'spade', look: s.look });
  thing(s, 'dune', 7.4, 1.6, { way: -1 });
  spray(s, 4.6, 0, (t - 0.24) * long, { many: 5, fast: 5, size: 0.3, tint: 'sand', ground: 0.9 });
  spray(s, -2.4, -8.8, (t - 0.57) * long, { many: 14, turn: -2.9, wide: 0.9, fast: 7, size: 0.44, tint: 'sand', ground: 0 });
}

// What is done in each kind of place, one way or another.
const WORKS = {
  woodcutter: [splitting, splitting, sawing],
  farmer: [mowing, mowing, plowing],
  miner: [mining],
  mason: [building],
  shepherd: [herding],
  digger: [digging],
};

// Draws a scene as a sign, in full, or, on the way from one to the other, both.
function act(ctx, x, y, scale, way, clock, pal, draw, { color = '', seed = 1, look } = {}) {
  const eye = sight(scale, scale, clock, unit(ctx));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way * scale, scale);
  for (const full of [false, true]) {
    const much = clamp(full ? 2 * eye.near : 2 - 2 * eye.near);
    if (!much) continue;
    ctx.globalAlpha = much;
    draw({ ctx, pal, eye, way, full, much, clock, color, seed, look });
  }
  ctx.restore();
}

// Somebody at work: `kind` says at what, `color` is that of the house. For whoever feels
// watched, `look` is 'back' or 'us'.
export function worker(ctx, x, y, scale, { kind, color, seed = 1, way = 1, look }, clock, pal) {
  const ways = WORKS[kind] ?? WORKS.woodcutter;
  act(ctx, x, y, scale, way, clock, pal, (s) => ways[Math.floor(speck(seed, 9) * ways.length)](s, seed), { color, seed, look });
}

// ---- Two who talk

const REST = [0, -2.95, 0, 0, -0.8, -3.2, 0.9, -3.3];
const NOD = [0, -2.95, 0.05, 0.34, -0.8, -3.2, 0.9, -3.3];
const POINT = [0.3, -2.9, 0.22, 0.16, -0.8, -3.2, 2.9, -4.5];
const TAP = [0.35, -2.88, 0.26, 0.2, -0.8, -3.2, 3.0, -3.8];
const SHRUG = [-0.1, -3.05, -0.1, 0.14, -1.9, -4.9, 1.9, -5.0];
const SHAKE = [0.6, -2.9, 0.14, 0.06, -0.9, -3.2, 3.5, -4.6];
const PUMP = [0.6, -2.9, 0.14, 0.06, -0.9, -3.2, 3.5, -5.2];
const TALK = [
  [[0, REST], [0.04, POINT], [0.06, TAP], [0.08, POINT], [0.1, TAP], [0.16, TAP], [0.2, REST], [0.34, REST], [0.36, NOD], [0.38, REST], [0.4, NOD], [0.42, REST], [0.5, REST], [0.53, SHRUG], [0.6, SHRUG], [0.64, REST], [0.72, REST], [0.74, NOD], [0.76, REST], [0.8, REST], [0.83, SHAKE], [0.85, PUMP], [0.87, SHAKE], [0.89, PUMP], [0.91, SHAKE], [0.93, SHAKE], [0.96, REST], [1, REST]],
  [[0, REST], [0.12, REST], [0.14, NOD], [0.16, REST], [0.18, NOD], [0.2, REST], [0.24, REST], [0.28, POINT], [0.3, TAP], [0.32, POINT], [0.34, TAP], [0.4, TAP], [0.44, REST], [0.6, REST], [0.63, SHRUG], [0.68, SHRUG], [0.71, REST], [0.8, REST], [0.83, SHAKE], [0.85, PUMP], [0.87, SHAKE], [0.89, PUMP], [0.91, SHAKE], [0.93, SHAKE], [0.96, REST], [1, REST]],
];

// A white flag, `t` seconds into the wind.
function truce(s, x, y, t) {
  const { ctx, pal, eye, full } = s;
  const at = (u, v) => [x + u, y + v + Math.sin(t * 3.2 - u * 1.1) * 0.13 * u];
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(i, 0));
  for (let i = 5; i >= 0; i--) ctx.lineTo(...at(i * 0.94, 3));
  ctx.closePath();
  ctx.fillStyle = hue('white', '', pal);
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = full ? 0.6 * eye.pen : 0.6;
  ctx.stroke();
  if (!full) return;
  ctx.lineWidth = eye.hair;
  ctx.beginPath();
  for (const v of [0.35, 2.7]) for (let i = 0; i < 5; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(0.3 + i, v));
  for (let i = 0; i < 5; i++) trace(ctx, [...at(1.7 + i * 0.26, 0.1), ...at(1.4 + i * 0.26, 2.2 - i * 0.24)]);
  ctx.stroke();
}

// Two envoys who talk it over: their branches changed the same file, and would still merge.
export function parley(ctx, x, y, scale, colors, clock, pal, look) {
  const [a, b = pal.plain] = colors;
  const seed = a.charCodeAt(2) + b.charCodeAt(3);
  act(ctx, x, y, scale, 1, clock, pal, (s) => {
    const t = round12(s, 18, speck(a.charCodeAt(2), b.charCodeAt(2)));
    stick(ctx, [0, -1.6, 0, -12], 0.6, pal, s.eye);
    truce(s, 0.2, -11.8, clock);
    const box = [-3.4, -8.6, 4.6, 1.4];
    const feet = [[-0.62, 0.04], [0.6, -0.08]];
    person(s, -3.5, 0, one('envoy', 0), stance(moment(TALK[0], t), feet), { color: a, box, look: feels(s, 0, 2) });
    person(s, 3.5, 0, one('envoy', 1), stance(moment(TALK[1], t), feet), { way: -1, color: b, box, look: feels(s, 1, 2) });
    thing(s, 'table', 0, 0.5);
  }, { seed, look });
}

// ---- The feast

const DANCERS = 9;
function dancing(s, seed, front) {
  const { clock } = s;
  // Now and then they all go to the middle with their arms up, and out again.
  const go = clock / 12 + speck(seed, 2);
  const u = go - Math.floor(go);
  const come = ease(during(u, 0.66, 0.74)) - ease(during(u, 0.8, 0.9));
  const beat = clock * 1.1;
  const near = s.eye.near;
  const t = near ? Math.floor((beat - Math.floor(beat)) * 10) / 10 : beat - Math.floor(beat);
  const all = [];
  for (let i = 0; i < DANCERS; i++) {
    const a = (i / DANCERS) * TAU + clock * 0.42 + seed;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    if (d > 0 === front) all.push([8 * (1 - 0.25 * come) * c, 0.9 + 2.9 * d, Math.abs(d), i]);
  }
  for (const [x, y, side, i] of all.sort((p, q) => p[1] - q[1])) {
    const wide = (near ? Math.round(side * 4) / 4 : side) * (1 - 0.2 * (near ? Math.round(come * 2) / 2 : come));
    const high = near ? Math.round(come * 3) / 3 : come;
    const hop = Math.abs(Math.sin(t * TAU));
    const hand = [0.5 + 2.3 * wide, -3.7 - 0.3 * hop - 3.2 * high];
    const pose = stance([0, -2.95 - 0.5 * hop, 0.04, -0.1 * high, -hand[0], hand[1], hand[0], hand[1]], [pace(t, 1, 1.1), pace(t + 0.5, 1, 1.1)].map(([p, q]) => [p, q - 0.25 * hop]));
    person(s, x, y, one('dancer', i + seed), pose, { way: front ? -1 : 1, look: feels(s, i, 11), box: [-3.6, -9, 4, 1.4] });
  }
}

// The lute, or the pipe, and the hand on it.
const LUTE = [
  ['', [[0.5, -3.1, 2.9, -4.7, 3.1, -5.3]]],
  ['straw', [-0.9, -2.9, -0.7, -3.7, 0.2, -3.9, 1.1, -3.6, 0.9, -2.7, 0, -2.1], [[0, -3.1, 0.3, -2.9], [0, -2.9, 2.6, -4.5]], true],
];
const PIPE = [['card', [0.9, -5.5, 0.9, -5.5, 3.5, -4.4, 3.5, -4.4, 3.3, -3.8, 3.3, -3.8, 0.8, -5.2, 0.8, -5.2], [[1.6, -5.1, 1.7, -4.9], [2.1, -4.9, 2.2, -4.7], [2.6, -4.7, 2.7, -4.5]], true]];
function playing(s, x, y, seed) {
  const t = round12(s, 1, speck(seed, 4));
  const wave = Math.sin(t * TAU);
  const pipes = seed % 2;
  const { ctx, pal, eye } = s;
  if (s.full) place(s, 'seat', x - 0.3, y, [-2, -3.4, 3.4, 1], (pen) => {
    shadow(pen, 0.4, 0.1, 3, pal, eye);
    gear(pen, 'barrel', '', pal, eye);
  });
  else {
    ctx.save();
    ctx.translate(x - 0.3, y);
    gear(ctx, 'barrel', '', pal, eye);
    ctx.restore();
  }
  const feet = [[1.5, -0.2 - 0.4 * Math.max(0, wave)], [1.9, -0.3]];
  const pose = pipes
    ? stance([-0.3, -2.9, 0.06 * wave, -0.1, 1.7, -4.6 + 0.1 * wave, 2.6, -4.2 - 0.1 * wave], feet)
    : stance([-0.3, -2.9, -0.06 + 0.05 * wave, 0.06 * wave, 0.3 + 0.2 * wave, -2.8 + 0.5 * wave, 2.4, -4.5], feet);
  person(s, x, y, one('cutter', seed), pose, { look: feels(s, 9, 11), box: [-3, -8.4, 5, 1.4] });
  const play = pipes ? PIPE : LUTE;
  if (s.full) place(s, `play ${pipes}`, x, y + 0.02 * wave, [-2, -6, 4.4, 0], (pen) => inked(pen, play, '', pal, eye, 3));
  else {
    ctx.save();
    ctx.translate(x, y);
    plain(ctx, play, '', pal);
    ctx.restore();
  }
  // Notes drift away from it.
  for (let i = 0; i < 3; i++) {
    const go = s.clock * 0.4 + i / 3 + speck(seed, 5);
    const k = go - Math.floor(go);
    const [a, b] = [x + 2 + 2 * k + Math.sin(k * 6 + i) * 0.7, y - 7 - 6 * k];
    ctx.globalAlpha = s.much * Math.sin(Math.PI * k);
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.ellipse(a, b, 0.62, 0.46, -0.3, 0, TAU);
    ctx.fill();
    lines(s, 0.4, (c) => trace(c, [a + 0.5, b - 0.1, a + 0.5, b - 2, a + 1.3, b - 1.5]));
  }
  ctx.globalAlpha = s.much;
}

// Somebody drinks to them.
const CHEER = [
  [0, [0, -2.95, 0, 0, -0.9, -3.2, 1.7, -3.9]],
  [0.14, [0, -3, -0.06, -0.14, -0.9, -3.2, 1.7, -6.9]],
  [0.2, [0, -3, -0.06, -0.14, -0.9, -3.2, 1.9, -7.3]],
  [0.36, [0, -3, -0.06, -0.14, -0.9, -3.2, 1.7, -6.9]],
  [0.48, [0, -2.9, -0.12, -0.3, -0.9, -3.2, 1.0, -5.3]],
  [0.68, [0, -2.9, -0.2, -0.4, -0.9, -3.2, 0.9, -5.5]],
  [0.82, [0, -2.95, 0, 0, -0.9, -3.2, 1.7, -3.9]],
  [1, [0, -2.95, 0, 0, -0.9, -3.2, 1.7, -3.9]],
];
function drinking(s, x, y, seed) {
  const n = moment(CHEER, round12(s, 5, speck(seed, 6)));
  const [a, b] = n.slice(-2);
  const drinks = clamp((-n[3] - 0.14) / 0.2);
  const mug = ['card', [0.1, -0.9, 0.1, -0.9, 1.3, -0.9, 1.3, -0.9, 1.2, 0.5, 1.2, 0.5, 0.2, 0.5, 0.2, 0.5].map((v, i, l) => {
    const turn = -1.1 * drinks;
    return i % 2 ? b + l[i - 1] * Math.sin(turn) + v * Math.cos(turn) : a + v * Math.cos(turn) - l[i + 1] * Math.sin(turn);
  }), [], true];
  person(s, x, y, one('dancer', seed + 2), stance(n, [[-0.62, 0.04], [0.6, -0.08]]), { way: -1, look: feels(s, 10, 11), hold: [mug], held: 'mug', box: [-3, -10, 4.6, 1.4] });
}

// The feast around the banner of something that has just landed. The banner is there
// already, so its pole is drawn again in front of those who are behind it.
export function feast(ctx, x, y, scale, { color, seed = 1, look }, clock, pal) {
  act(ctx, x, y, scale, 1, clock, pal, (s) => {
    dancing(s, seed, false);
    if (s.full) stick(ctx, [0, 0, 0, -9], 0.5, pal, s.eye);
    else lines(s, 0.9, (c) => trace(c, [0, 0, 0, -9]));
    playing(s, -13.4, 0.6, seed);
    thing(s, 'keg', 14, 0);
    drinking(s, 12.2, 1.8, seed);
    dancing(s, seed, true);
  }, { color, seed, look });
}
