// Towns and hamlets: folders. And the bridges on the way there.

import { YARD } from './beasts.js';
import { between, parts as pieces, round as disc, shade, stick, tone } from './figures.js';
import { WITH, arrive, clad, loaded, scarecrow, stand, sunlit } from './folk.js';
import { measured, spot } from './grid.js';
import { dice, hash } from './noise.js';
import { TAU, mix } from './numbers.js';
import { black, lash, moonlit, smooth, speck, spread, swell, tinted, white } from './pen.js';
import { SKINS } from './people.js';
import { tree } from './woods.js';

// Houses: their fronts, sides and roofs, and the few strokes that all
// buildings are drawn with. Everything is seen from one spot a little above,
// with the light from the upper left: a front faces us, and the rest of the
// building goes back from there.

const LIT = '#ffc94d';

// What one step away from us is on the sheet: to the side, and up.
const [ASIDE, UP] = [0.62, 0.3];

// The roof towards us, what covers it, and what the walls are made of.
const KINDS = {
  cottage: { roof: 'hip', cover: 'thatch', wall: 'plaster' },
  townhouse: { roof: 'gable', cover: 'tiles', wall: 'timber' },
  workshop: { roof: 'half', cover: 'tiles', wall: 'timber' },
  inn: { roof: 'gable', cover: 'tiles', wall: 'timber' },
  barn: { roof: 'gable', cover: 'thatch', wall: 'boards' },
  merchant: { roof: 'steps', cover: 'tiles', wall: 'stone' },
  lodge: { roof: 'hip', cover: 'tiles', wall: 'plaster' },
  church: { roof: 'gable', cover: 'tiles', wall: 'stone' },
  chapel: { roof: 'gable', cover: 'tiles', wall: 'stone' },
  croft: { roof: 'gable', cover: 'thatch', wall: 'stone' },
  farmhouse: { roof: 'half', cover: 'thatch', wall: 'timber' },
  byre: { roof: 'gable', cover: 'tiles', wall: 'boards' },
  shed: { roof: 'half', cover: 'thatch', wall: 'boards' },
  cabin: { roof: 'gable', cover: 'tiles', wall: 'logs' },
  granary: { roof: 'gable', cover: 'tiles', wall: 'boards' },
  hall: { roof: 'hip', cover: 'tiles', wall: 'stone' },
  dovecote: {},
  keep: { roof: 'none' },
};

// Lines this thin are drawn ten times as fast as wider ones, so all texture is.
const hair = (eye) => eye.px * 0.5;

// Some marks are made for a small drawing. They fade away when there is room for the real
// thing: something so large shows them from so many pixels on, and no more in the end.
const sketch = (eye, size, from, to, less, gone) => eye.see(size, from, to) * (1 - eye.see(size, less, gone));

// Lime is a little lighter than any paper, so that houses stand out where work has colored
// the land.
const lime = (pal) => (moonlit(pal) ? pal.land : '#fdf5e0');

// A flat side of something: a corner, and where a step along it and a step
// across it lead.
const plane = (x, y, ax, ay, bx, by) => (u, v) => [x + u * ax + v * bx, y + u * ay + v * by];

// The pen goes to a spot, draws to another, or bends on its way there.
const go = (ctx, p) => ctx.moveTo(p[0], p[1]);
const on = (ctx, p) => ctx.lineTo(p[0], p[1]);
const bow = (ctx, by, p) => ctx.quadraticCurveTo(by[0], by[1], p[0], p[1]);
const dash = (ctx, a, b) => {
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
};

// A closed shape through some corners, each side a little bent as by hand.
// Two shapes that share a side share the bend.
function shape(ctx, line, off = 0) {
  const n = line.length;
  ctx.moveTo(line[0] + off, line[1] + off);
  for (let i = 0; i < n; i += 2) {
    const [ax, ay, bx, by] = [line[i], line[i + 1], line[(i + 2) % n], line[(i + 3) % n]];
    const k = (speck(ax + bx, ay + by) - 0.5) * (ax < bx || (ax === bx && ay < by) ? 0.045 : -0.045);
    ctx.quadraticCurveTo((ax + bx) / 2 + (by - ay) * k + off, (ay + by) / 2 - (bx - ax) * k + off, bx + off, by + off);
  }
  ctx.closePath();
}

function fill(ctx, line, color, alpha = 1) {
  if (!alpha) return;
  ctx.beginPath();
  shape(ctx, line);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Fills the band between two lines.
function band(ctx, above, below, color, alpha = 1) {
  ctx.beginPath();
  for (let i = 0; i < above.length; i += 2) ctx.lineTo(above[i], above[i + 1]);
  for (let i = below.length - 2; i >= 0; i -= 2) ctx.lineTo(below[i], below[i + 1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// An outline is two thin lines close together, like the two edges of a nib that
// is held at a slant. That is also far quicker than one wide line.
const nib = (width, eye) => Math.max(0, width * eye.pen - hair(eye)) * 0.75;

function outline(ctx, lines, pal, eye, { width = 0.5, alpha = 1 } = {}) {
  if (!alpha) return;
  const off = nib(width, eye);
  ctx.beginPath();
  for (const l of lines) {
    shape(ctx, l);
    if (off) shape(ctx, l, off);
  }
  scratch(ctx, pal, eye, alpha);
}

// The pen presses harder on the sides away from the light.
function press(ctx, lines, pal, eye, alpha = 1, width = 0.85) {
  alpha *= eye.see(1, 1.15, 2.6);
  if (!alpha) return;
  ctx.beginPath();
  for (const l of lines) swell(ctx, l, width * eye.pen, { taper: 0.7, from: 0.15 });
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Thin lines that are already in the path.
function scratch(ctx, pal, eye, alpha = 1) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = hair(eye);
  ctx.globalAlpha = alpha;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// A four-sided piece of a wall or a roof.
function piece(ctx, at, u, v, w, h) {
  go(ctx, at(u, v));
  on(ctx, at(u + w, v));
  on(ctx, at(u + w, v + h));
  on(ctx, at(u, v + h));
  ctx.closePath();
}

// A beam from one spot of a wall to another.
function beam(ctx, at, [u, v, p, q, thick = 0.13]) {
  const long = Math.hypot(p - u, q - v) || 1;
  const [a, b] = [((q - v) / long) * thick * 0.5, ((u - p) / long) * thick * 0.5];
  go(ctx, at(u + a, v + b));
  on(ctx, at(p + a, q + b));
  on(ctx, at(p - a, q - b));
  on(ctx, at(u - a, v - b));
  ctx.closePath();
}

// An opening with a pointed or a round top.
function arch(ctx, at, u, v, w, h, sharp = 0.5) {
  const low = h - w * (0.45 + sharp * 0.35);
  go(ctx, at(u, v));
  on(ctx, at(u, v + low));
  bow(ctx, at(u + w * 0.06, v + h - w * 0.12 * (1 - sharp)), at(u + w / 2, v + h));
  bow(ctx, at(u + w * 0.94, v + h - w * 0.12 * (1 - sharp)), at(u + w, v + low));
  on(ctx, at(u + w, v));
  ctx.closePath();
}

// Lines side by side for shade, and more of them in between as one comes
// closer. `draw` adds the line at some way along.
function hatching(ctx, long, pixels, alpha, pal, eye, draw) {
  if (!alpha) return;
  const gap = eye.gap(pixels);
  const more = Math.log2(gap / (pixels * eye.dim * eye.px));
  for (const [start, much] of [[0, 1], [0.5, more * more]]) {
    if (much * alpha < 0.03) continue;
    ctx.beginPath();
    for (let u = start * gap; u < long; u += gap) draw(u);
    scratch(ctx, pal, eye, alpha * much);
  }
}

// Courses of tiles, stones or bricks on a flat side, with the pen lifted where
// the sun lies. From afar only every eighth course can be told apart, then
// every fourth, and so on.
function courses(ctx, at, { deep, from, to, step = 0.3, each = 0.3, bare = 0.5, sight = 1, seed = 1, alpha = 0.9 }, pal, eye) {
  const n = Math.max(1, Math.round(deep / step));
  const high = deep / n;
  const fine = eye.see(each * sight, 2.4, 5);
  const sunny = (u, v) => Math.sin(u * 1.9 + seed) + Math.sin(v * 2.6 - u * 0.9 + seed * 2.3) > bare * 2;
  const seen = (every) => (every >= 1 ? eye.see(every * high * sight, 2.4, 4.4) : 0);
  ctx.beginPath();
  for (let every = 8; seen(every); every /= 2) {
    for (let j = every; j < n; j += every === 8 ? 8 : 2 * every) {
      const v = j * high;
      const [a, b] = [from(v), to(v)];
      const m = Math.max(1, Math.round((b - a) / (fine ? each : each * 3)));
      let down = false;
      for (let i = 0; i < m; i++) {
        const [p, q] = [a + ((b - a) * i) / m, a + ((b - a) * (i + 1)) / m];
        if (sunny((p + q) / 2, v)) {
          down = false;
          continue;
        }
        const o = v + (speck(seed + i * 0.37, j * 0.73) - 0.5) * high * 0.2;
        (down ? on : go)(ctx, at(p, o));
        on(ctx, at(q, o));
        down = true;
      }
    }
    // Courses that can be seen equally well are drawn in one go.
    if (seen(every) === seen(every / 2)) continue;
    scratch(ctx, pal, eye, seen(every) * alpha);
    ctx.beginPath();
  }
  if (!fine) return;
  const dark = [];
  ctx.beginPath();
  for (let j = 1; j <= n; j++) {
    const [a, b] = [from((j - 0.5) * high), to((j - 0.5) * high)];
    const m = Math.max(1, Math.round((b - a) / each));
    for (let i = 0; i < m; i++) {
      const u = a + ((b - a) * (i + (j % 2) * 0.5 - 0.25 + (speck(seed + i, j) - 0.5) * 0.3)) / m;
      const luck = speck(j + seed, i * 1.7);
      const special = luck > 0.93 && i && i < m - 1;
      if (special) dark.push([u, (j - 1) * high]);
      if (!special && (!i || luck > 0.72 || sunny(u, j * high))) continue;
      go(ctx, at(u, (j - 1) * high));
      on(ctx, at(u, (j - 0.1) * high));
    }
  }
  scratch(ctx, pal, eye, fine * alpha * 0.85);
  // One here and there is darker than the rest.
  ctx.beginPath();
  for (const [u, v] of dark) piece(ctx, at, u, v, each * 0.94, high);
  ctx.fillStyle = pal.shade;
  ctx.globalAlpha = fine;
  ctx.fill();
  scratch(ctx, pal, eye, fine * 0.5);
}

// Straw, in long strokes that follow the slope and end in layers, with fewer
// of them where the sun lies.
function thatch(ctx, at, { deep, from, to, seed = 1, sight = 1, bare = 0.5 }, pal, eye) {
  const [narrow, wide] = [to(0) - from(0), to(deep) - from(deep)];
  const many = Math.min(700, (deep * (wide + narrow) * 0.5 * sight * eye.k * eye.k) / 17 / eye.dim ** 2);
  const spot = (t, v) => at(from(v) + (to(v) - from(v)) * t, v);
  ctx.beginPath();
  for (let i = 0; i < many; i++) {
    const t = 0.01 + 0.98 * spread(i);
    // Where the roof is narrow there is less straw.
    let far = speck(seed, i * 0.71);
    if (narrow < wide * 0.5) far = Math.sqrt(far);
    const layer = Math.floor(far * 3);
    if (Math.sin(t * 7 + seed) + Math.sin(layer * 2.1 + seed * 1.7 + t * 3) > bare * 2 + 0.7 * speck(i, seed)) continue;
    const end = ((layer + 1) / 3) * deep - deep * 0.3 * speck(i * 0.37, seed) ** 2;
    const long = deep * (0.1 + 0.16 * speck(seed, i)) * (1 + 1.4 / (1 + i / 12));
    go(ctx, spot(t, end));
    on(ctx, spot(t + (speck(i, seed) - 0.5) * 0.02, Math.max(deep * 0.02, end - long)));
  }
  scratch(ctx, pal, eye, 0.8);
  // The layers, and the hazel rods that hold the ridge.
  const near = eye.see(deep, 22, 40);
  if (!near) return;
  ctx.beginPath();
  for (const v of [deep * 0.36, deep * 0.69]) {
    for (let i = 0; i < 16; i++) {
      if (speck(seed + i, v) > 0.7) continue;
      go(ctx, spot(i / 16, v + (speck(i, v + seed) - 0.5) * 0.1));
      on(ctx, spot((i + 1) / 16, v + (speck(i + 1, v + seed) - 0.5) * 0.1));
    }
  }
  if (narrow > 1) {
    const n = Math.round(narrow / 0.3);
    for (let i = 0; i < n; i++) {
      go(ctx, spot(i / n, i % 2 ? 0 : deep * 0.14));
      on(ctx, spot((i + 1) / n, i % 2 ? deep * 0.14 : 0));
      go(ctx, spot(i / n, deep * 0.14));
      bow(ctx, spot((i + 0.5) / n, deep * 0.2), spot((i + 1) / n, deep * 0.14));
    }
  }
  scratch(ctx, pal, eye, near * 0.9);
}

// Straw and old tiles are more brown than red, and slates are dark.
const aged = ({ old, slate }, pal) => (slate ? tinted(pal.ink, pal.soft, 0.3) : old ? tinted(pal.soft, pal.red, old) : pal.red);

function washed(o, sunny, pal) {
  const red = aged(o, pal);
  const tone = 0.52 + 0.02 * Math.floor(10 * speck(o.seed, 2)); // some roofs are older than others
  return sunny ? tinted(red, pal.land, tone) : tinted(pal.shade, tinted(red, pal.land, tone + 0.08), 0.8);
}

// A roof is washed twice, and the second wash runs down from the ridge.
function roofing(ctx, line, at, o, sunny, pal, eye) {
  const { deep, from, to, seed } = o;
  const red = aged(o, pal);
  fill(ctx, line, washed(o, sunny, pal));
  const wet = eye.see(deep, 12, 22);
  if (wet) {
    const low = [];
    for (let i = 0; i <= 6; i++) {
      const v = deep * (0.3 + 0.4 * speck(seed + i, 7));
      low.push(...at(from(v) + ((to(v) - from(v)) * i) / 6, v));
    }
    for (let i = 6; i >= 0; i--) low.push(...at(from(deep) + ((to(deep) - from(deep)) * i) / 6, deep));
    fill(ctx, low, red, 0.28 * wet);
  }
  slant(ctx, at, o, sunny, pal, eye);
  (o.cover === 'thatch' ? thatch : courses)(ctx, at, o, pal, eye);
}

// A few strokes down a small roof, close together where it is turned from the light.
// Where there is sun they only hang from the ridge or stand on the eaves.
function slant(ctx, at, { deep, from, to, seed, cover }, sunny, pal, eye) {
  const seen = sketch(eye, deep, 3, 5, 14, 24);
  const wide = to(deep) - from(deep);
  hatching(ctx, wide, sunny ? 3.8 : 2.5, (sunny ? 0.75 : 0.9) * (cover === 'thatch' ? 0.6 : 1) * seen, pal, eye, (u) => {
    const [t, luck] = [(u + 0.12) / wide, speck(u * 3.1, seed)];
    if (t > 0.98) return;
    const [p, q] = sunny ? (luck < 0.5 ? [0.04, 0.2 + 0.7 * luck] : [1.25 - 0.55 * luck, 0.97]) : [0.05 + 0.2 * luck, 0.97 - 0.5 * speck(seed, u)];
    dash(ctx, ...[p, q].map((v) => at(from(v * deep) + (to(v * deep) - from(v * deep)) * t, v * deep)));
  });
}

// Windows on one side of a house: [along, up, width, height].
function windows(ctx, at, list, { lit = false, shutters = 0, sharp = false } = {}, pal, eye) {
  const seen = eye.see(0.5, 0.8, 1.5);
  if (!seen || !list.length) return;
  const framed = eye.see(0.5, 2, 3.6);
  const holes = () => {
    ctx.beginPath();
    for (const [u, v, w, h] of list) sharp ? arch(ctx, at, u, v, w, h) : piece(ctx, at, u, v, w, h);
  };
  holes();
  ctx.fillStyle = lit ? LIT : pal.ink;
  ctx.globalAlpha = seen * (lit ? 1 : 0.72);
  ctx.fill();
  ctx.globalAlpha = 1;
  const panes = eye.see(0.5, 4.5, 8);
  if (panes) {
    // A cross, and small panes in lead up close.
    ctx.beginPath();
    for (const [u, v, w, h] of list) {
      go(ctx, at(u + w / 2, v));
      on(ctx, at(u + w / 2, v + h));
      go(ctx, at(u, v + h * 0.62));
      on(ctx, at(u + w, v + h * 0.62));
    }
    ctx.strokeStyle = lit ? pal.ink : pal.card;
    ctx.lineWidth = 0.045;
    ctx.globalAlpha = panes;
    ctx.stroke();
    const lead = eye.see(0.5, 9, 15);
    if (lead) {
      ctx.beginPath();
      for (const [u, v, w, h] of list) {
        for (const t of [0.25, 0.75]) {
          go(ctx, at(u + w * t, v));
          on(ctx, at(u + w * t, v + h * 0.95));
        }
        for (const t of [0.2, 0.4, 0.82]) {
          go(ctx, at(u, v + h * t));
          on(ctx, at(u + w, v + h * t));
        }
      }
      ctx.lineWidth = hair(eye);
      ctx.globalAlpha = lead * 0.7;
      ctx.stroke();
    }
    if (shutters) {
      ctx.beginPath();
      for (const [u, v, w, h] of list) for (const p of [u - w * 0.5 - 0.03, u + w * 1.04 + 0.03]) piece(ctx, at, p, v - 0.02, w * 0.46, h + 0.04);
      ctx.fillStyle = tinted(shutters > 1 ? pal.red : pal.soft, pal.card, 0.6);
      ctx.globalAlpha = panes;
      ctx.fill();
      for (const [u, v, w, h] of list) for (const p of [u - w * 0.27, u + w * 1.27]) {
        go(ctx, at(p, v));
        on(ctx, at(p, v + h));
      }
      scratch(ctx, pal, eye, panes);
    }
  }
  // The frame, and a sill that throws a shadow.
  if (!framed) return;
  holes();
  scratch(ctx, pal, eye, framed);
  ctx.beginPath();
  for (const [u, v, w] of list) beam(ctx, at, [u - 0.06, v - 0.03, u + w + 0.06, v - 0.03, 0.07]);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = framed;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function door(ctx, at, u, w, h, { round = false, open = false, lit = false, steps = 1 } = {}, pal, eye) {
  const seen = eye.see(w, 1, 1.9);
  if (!seen) return;
  const path = () => {
    ctx.beginPath();
    round ? arch(ctx, at, u, 0, w, h, round === 'sharp' ? 0.7 : 0) : piece(ctx, at, u, 0, w, h);
  };
  path();
  ctx.fillStyle = open ? (lit ? LIT : pal.ink) : tinted(pal.soft, pal.card, 0.85);
  ctx.globalAlpha = seen * (open && !lit ? 0.85 : 1);
  ctx.fill();
  // A small door is nothing but dark.
  const framed = eye.see(w, 1.8, 3.4);
  if (!open && framed < 1) {
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = 0.6 * seen * (1 - framed);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!framed) return;
  const near = eye.see(w, 6, 11);
  if (near) {
    ctx.beginPath();
    if (open) {
      // The leaf stands inwards, and the floor goes on into the dark.
      for (const [a, b] of [[0.3, 0.94], [0.3, 0.06]]) {
        go(ctx, at(u, b < 0.5 ? 0 : h * 0.8));
        on(ctx, at(u + w * a, h * (b < 0.5 ? 0.1 : 0.74)));
      }
      go(ctx, at(u + w * 0.3, h * 0.1));
      on(ctx, at(u + w * 0.3, h * 0.74));
    } else {
      for (const t of [0.25, 0.5, 0.75]) {
        go(ctx, at(u + w * t, 0));
        on(ctx, at(u + w * t, h * (round ? 0.8 : 0.97)));
      }
      for (const t of [0.2, 0.72]) {
        go(ctx, at(u, h * t));
        on(ctx, at(u + w * 0.72, h * t));
      }
    }
    scratch(ctx, pal, eye, near);
    if (!open) {
      ctx.beginPath();
      piece(ctx, at, u + w * 0.8, h * 0.45, 0.06, 0.06);
      ctx.fillStyle = pal.ink;
      ctx.globalAlpha = near;
      ctx.fill();
    }
  }
  path();
  scratch(ctx, pal, eye, framed);
  // Worn steps.
  ctx.beginPath();
  for (let i = 0; i < steps; i++) beam(ctx, at, [u - 0.1 - i * 0.12, -0.03 - i * 0.09, u + w + 0.1 + i * 0.12, -0.03 - i * 0.09, 0.09]);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = framed;
  ctx.fill();
  scratch(ctx, pal, eye, framed);
}

// Everything about a house that has to be settled once.
function home(x, y, r, seed, kind, { turn = 1, long, lit = false } = {}) {
  const roll = dice(seed);
  const high = 1.1 * r;
  const o = {
    x, y, r, kind, turn, lit, seed: seed % 9973, high, top: high + 1.25 * r, ...KINDS[kind],
    long: long ?? r * (1.6 + 0.8 * roll()),
    side: roll() < 0.5 ? -1 : 1, // where the door is
    stack: ['barn', 'church', 'chapel', 'byre', 'shed', 'granary', 'hall', 'keep'].includes(kind) || roll() < 0.12 ? 0 : 0.15 + 0.6 * roll(), // where the chimney is
    behind: roll() < 0.5, // whether the ridge hides its foot
    frame: Math.floor(roll() * 3),
    jetty: r > 1.75 ? Math.max(1.3, 0.8 * r) : high,
    sag: 0.03 + 0.09 * roll(),
    tall: 0.45 + 0.35 * roll(),
    shutters: roll() < 0.35 ? 2 : 1,
    dormer: roll() < 0.4 ? 0.3 + 0.4 * roll() : 0,
    luck: roll(),
    wing: 0,
    sign: { inn: 3, workshop: Math.floor(roll() * 3), merchant: 4 + Math.round(roll()) }[kind],
  };
  // Nothing hides the foot of a chimney where the ridge has come to its end.
  if (o.roof === 'hip' && o.stack * o.long > crest(o) - 0.35) o.behind = false;
  return o;
}

// How far the ridge of a roof goes back. Then spots on a house that others need: along
// the ridge, and the chimney's top.
const crest = ({ r, long, roof }) => (roof === 'hip' ? long - 0.62 * r : long);
const ridge = ({ x, y, top, turn, sag, long }, u) => [x + turn * ASIDE * u, y - top - UP * u + (sag * 4 * u * (long - u)) / long ** 2];
const smokestack = (o) => [o.x + o.turn * ASIDE * o.long * o.stack + 0.08, o.y - o.top - UP * o.long * o.stack - o.tall - 0.1];

// The room it takes on the sheet: left, top, right and low.
function extent(o) {
  const [back, away] = [o.long * ASIDE, o.wing && o.wing + 0.2 - 0.25 * o.r];
  return [o.x - 1.25 * o.r - (o.turn < 0 ? back : away), o.y - (o.rise ?? 2.3 * o.r), o.x + 1.25 * o.r + (o.turn < 0 ? away : back), o.y + 0.1];
}

// The timber in a front with a gable.
function timbers({ r, high, top, jetty, frame, side }) {
  const w = (v) => Math.min(r - 0.06, top - 0.24 - v);
  const mid = high + 0.62 * r;
  const out = [
    [-r + 0.07, 0, -r + 0.07, high + 0.2, 0.15], [r - 0.07, 0, r - 0.07, high + 0.2, 0.15],
    [-r, high, r, high, 0.15], [-w(mid), mid, w(mid), mid],
    [0, mid, 0, top - 0.3],
  ];
  if (r < 1.2) out.push([side * 0.12, 0, side * 0.12, jetty], [side * -r, 0.3, side * 0.12, 0.3, 0.1]);
  else out.push([-0.45, 0, -0.45, jetty], [0.45, 0, 0.45, jetty], [side * -r, 0.62, side * -0.45, 0.62]);
  if (jetty < high) out.push([-r - 0.04, jetty, r + 0.04, jetty, 0.17]);
  const low = jetty < high ? jetty : high;
  if (frame === 0) {
    // Posts close together.
    for (let u = 0.42; u < r - 0.2; u += 0.42) for (const s of [-1, 1]) if (high + 0.1 < top - 0.35 - u) out.push([s * u, low, s * u, Math.min(mid, top - 0.3 - u), 0.1]);
  } else if (frame === 1) {
    // Crosses.
    for (const s of [-1, 1]) out.push([s * 0.4, high, s * 0.4, mid], [s * 0.4, high, s * (w(mid) + 0.1), mid, 0.1], [s * 0.4, mid, s * (r - 0.15), high, 0.1]);
    if (low < high) for (const s of [-1, 1]) out.push([s * 0.45, low, s * (r - 0.1), high, 0.1], [s * 0.45, high, s * (r - 0.1), low, 0.1]);
  } else {
    // Braces that fan out from the middle.
    for (const s of [-1, 1]) out.push([s * 0.34, high, s * 0.34, mid], [s * 0.34, high + 0.05, s * w(mid), mid, 0.1], [s * (r - 0.1), low === high ? 0.75 : low + 0.1, s * (r - 0.55), high, 0.1]);
  }
  return out;
}

function beams(ctx, at, list, pal, eye, main = list.length) {
  const seen = eye.see(0.8, 3.4, 6.5);
  // Small ones are a line each, and only the main ones are there.
  const thin = sketch(eye, 0.8, 1.6, 2.6, 4, 7);
  if (thin) {
    ctx.beginPath();
    for (const [u, v, p, q] of list.slice(0, main)) dash(ctx, at(u, v), at(p, q));
    scratch(ctx, pal, eye, 0.8 * thin);
  }
  if (!seen) return;
  ctx.beginPath();
  for (const b of list) beam(ctx, at, b);
  ctx.fillStyle = pal.soft;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, eye.see(0.13, 1.4, 2.8));
}

// Upright boards.
function planks(ctx, at, from, to, up, seed, pal, eye) {
  const seen = eye.see(0.28, 2, 4);
  if (!seen) return;
  ctx.beginPath();
  for (let i = 1; from + i * 0.28 < to; i++) {
    const u = from + i * 0.28 + (speck(seed, i) - 0.5) * 0.08;
    go(ctx, at(u, 0));
    on(ctx, at(u, up(u)));
  }
  scratch(ctx, pal, eye, seen * 0.85);
}

// Logs on top of each other, whose ends cross at the corners.
function logs(ctx, at, from, to, up, corners, seed, pal, eye) {
  const seen = eye.see(0.24, 2, 4);
  if (!seen) return;
  ctx.beginPath();
  for (let v = 0.24, i = 0; v < up(0); v += 0.24, i++) {
    let [a, b] = [from, to];
    while (a < 0 && up(a) < v) a += 0.06;
    while (b > a && up(b) < v) b -= 0.06;
    const gap = a + (b - a) * (0.2 + 0.6 * speck(seed, i));
    dash(ctx, at(a, v), at(gap - 0.1, v));
    dash(ctx, at(gap + 0.1, v), at(b, v));
  }
  scratch(ctx, pal, eye, 0.9 * seen);
  ctx.beginPath();
  for (const u of corners) for (let v = 0.12; v < up(u) - 0.1; v += 0.24) {
    const [a, b] = at(u, v);
    ctx.moveTo(a + 0.11, b);
    ctx.arc(a, b, 0.11, 0, 7);
  }
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

// The shadow a building throws on the ground, in level lines. It goes back along the wall,
// or straight up the sheet where that wall is out of sight.
function cast(ctx, x, y, long, aside, pal, eye) {
  const at = plane(x, y, aside, -UP, 1, 0);
  fill(ctx, [...at(0, -0.05), ...at(0.15, 0.7), ...at(long, 0.95), ...at(long, 0)], pal.shade, 0.8);
  hatching(ctx, long, 2.2 / UP, 0.75 * eye.see(long, 4, 8), pal, eye, (u) => {
    go(ctx, at(u, 0));
    on(ctx, at(u, 0.5 + 0.7 * speck(u, x)));
  });
}

// The long side of a house, going back from us, with its roof.
function side(ctx, o, pal, eye) {
  const { x, y, r, turn, long, high, top, seed, wall, kind } = o;
  const at = plane(x + turn * r, y, ASIDE * turn, -UP, 0, -1);
  const deep = 1.768 * r;
  const slope = (u, v) => {
    const t = u / long;
    return [x + turn * (u * ASIDE + v * 0.707), y - top - u * UP + v * 0.707 + o.sag * 4 * t * (1 - t) * (1 - (v / deep) * 0.5)];
  };
  const back = long - crest(o);
  const end = (v) => long - back * (1 - v / deep);
  const face = [...at(0, 0), ...at(0, high + 0.1 * r), ...at(long, high + 0.1 * r), ...at(long, 0)];
  const near = eye.see(r, 9, 18);
  cast(ctx, x + r, y, long, turn > 0 ? ASIDE : 0, pal, eye);
  fill(ctx, face, turn > 0 ? tinted(pal.shade, pal.land, 0.8) : lime(pal));
  if (turn > 0) hatching(ctx, long, 3.6, 0.45 * eye.see(r, 16, 30), pal, eye, (u) => {
    go(ctx, at(u, high));
    on(ctx, at(u, high * 0.45 * speck(u + 1, seed)));
  });
  const small = turn > 0 && sketch(eye, r, 2, 3.6, 13, 26);
  if (small) {
    fill(ctx, face, pal.shade, 0.8 * small);
    hatching(ctx, long, 3.6, 0.65 * small, pal, eye, (u) => dash(ctx, at(u + 0.1, high), at(u + 0.1, high * 0.5 * speck(u + 1, seed))));
  }
  if (wall === 'timber') {
    const list = [[0.08, 0, 0.08, high], [long - 0.08, 0, long - 0.08, high], [0, high * 0.52, long, high * 0.52]];
    const n = Math.max(2, Math.round(long / 1.1));
    for (let i = 1; i < n; i++) list.push([(long * i) / n, 0, (long * i) / n, high]);
    if (o.frame) list.push([0.1, high * 0.52, 0.55, high, 0.1], [long - 0.1, high * 0.52, long - 0.55, high, 0.1]);
    beams(ctx, at, list, pal, eye);
  } else if (wall === 'stone') courses(ctx, at, { deep: high, from: () => 0, to: () => long, step: 0.3, each: 0.55, bare: 0.1, sight: 0.8, seed }, pal, eye);
  else if (wall === 'boards') planks(ctx, at, 0, long, () => high, seed, pal, eye);
  else if (wall === 'logs') logs(ctx, at, 0, long, () => high, [], seed, pal, eye);
  if (kind === 'church') buttresses(ctx, at, o, pal, eye);
  else if (wall !== 'boards') {
    const n = Math.max(1, Math.round(long / 1.5));
    const list = [];
    for (let i = 0; i < n; i++) if (n < 2 || speck(seed, i) < 0.85) list.push([(long * (i + 0.5)) / n - 0.22, high * 0.34, 0.44, Math.min(0.55, high * 0.4)]);
    windows(ctx, at, list, { lit: o.lit }, pal, eye);
  }
  // The eaves keep the top of the wall dark.
  hatching(ctx, long, turn > 0 ? 2.2 : 3.4, 0.6 * near, pal, eye, (u) => {
    go(ctx, at(u, high));
    on(ctx, at(u, high * (turn > 0 ? 0.5 + 0.3 * speck(u, seed) : 0.78)));
  });
  outline(ctx, [face], pal, eye);
  const line = [];
  for (let i = 0; i <= 4; i++) line.push(...slope((end(0) * i) / 4, 0));
  for (let i = 4; i >= 0; i--) line.push(...slope((long * i) / 4, deep));
  roofing(ctx, line, slope, { cover: o.cover, deep, from: () => 0, to: end, sight: 0.72, bare: turn > 0 ? 0.75 : 0.35, seed, old: o.old, slate: o.slate }, turn < 0, pal, eye);
  outline(ctx, [line], pal, eye);
  const eaves = [...slope(0, deep), ...slope(long * 0.5, deep), ...slope(long, deep)];
  const foot = [...at(0, 0), ...at(long, 0)];
  press(ctx, turn > 0 ? [eaves, foot, [...slope(end(0), 0), ...slope(end(deep / 2), deep / 2), ...slope(long, deep)], [...at(long, high * 0.8), ...at(long, 0)]] : [eaves, foot], pal, eye);
  // On a small house the ridge and the eaves are drawn in one go, a little too far.
  const quick = sketch(eye, r, 2.2, 4, 10, 18);
  if (quick) {
    ctx.beginPath();
    for (const [v, k] of [[0, 0.7], [deep, 1]]) lash(ctx, ...slope(-0.28 * k * speck(seed, 3) - 0.1, v), ...slope(end(v) + 0.3 * k * speck(3, seed) + 0.1, v), 0.55 * eye.pen, 0.03 * turn * (speck(seed, v) - 0.7));
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = quick;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Round tiles along the ridge.
  const caps = eye.see(0.24, 2.4, 4.5);
  if (caps && o.cover === 'tiles') {
    ctx.beginPath();
    for (let u = 0; u < end(0) - 0.1; u += 0.26) {
      const [[a, b], [c, d]] = [slope(u, 0), slope(u + 0.26, 0)];
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo((a + c) / 2, (b + d) / 2 - 0.12, c, d);
      ctx.lineTo(c + 0.03, d + 0.1);
    }
    scratch(ctx, pal, eye, caps);
  }
  if (o.dormer && r > 1.5) dormer(ctx, o, slope, deep, pal, eye);
}

// A window in the roof, with a small roof of its own.
function dormer(ctx, { turn, long, dormer: where, lit, seed, old, slate }, slope, deep, pal, eye) {
  const seen = eye.see(0.6, 2.5, 4.5);
  if (!seen) return;
  const [a, b] = slope(long * where, deep * 0.62);
  const step = [0.3 * ASIDE * turn, -0.3 * UP];
  const [w, h, peak] = [0.46, 0.5, 0.85];
  // Its cheek, its front, and the half of its roof that we see.
  const [p, q] = [a - step[0], b - step[1]];
  const cheek = [p, q, p, q - h, p - turn * h, q - h];
  const face = [p, q, p, q - h, a, b - peak, a + step[0], b + step[1] - h, a + step[0], b + step[1]];
  const roof = [p, q - h + 0.04, a, b - peak, a - turn * peak, b - peak, p - turn * h, q - h + 0.04];
  fill(ctx, cheek, pal.land, seen);
  fill(ctx, face, turn > 0 ? tinted(pal.shade, pal.land) : pal.card, seen);
  windows(ctx, plane(a, b, ASIDE * turn, -UP, 0, -1), [[-w * 0.36, 0.12, w * 0.72, 0.36]], { lit }, pal, eye);
  fill(ctx, roof, tinted(aged({ old, slate }, pal), pal.land, 0.62), seen);
  courses(ctx, (u, v) => [a - turn * peak * (1 - u) + (p - a) * v + (v * turn * (peak - h)) * (1 - u), b - peak + (q - h - b + peak) * v], { deep: 1, from: () => 0, to: () => 1, step: 0.34, each: 0.3, bare: 0.8, sight: 0.6, seed }, pal, eye);
  outline(ctx, [cheek, face, roof], pal, eye, { width: 0.38, alpha: seen });
}

// The right side of a small front lies in the shade.
function dusk(ctx, at, { r, high, top, roof, seed }, pal, eye) {
  const seen = sketch(eye, r, 2, 3.6, 10, 18);
  if (!seen) return;
  const up = (u) => (roof === 'hip' ? high : top - 0.2 - u);
  fill(ctx, [...at(0.45 * r, 0), ...at(0.3 * r, up(0.3 * r)), ...at(r, up(r)), ...at(r, 0)], pal.shade, 0.9 * seen);
  hatching(ctx, 0.75 * r, 1.9, 0.7 * seen, pal, eye, (u) => {
    dash(ctx, at(r - u - 0.12, up(r - u)), at(r - u - 0.12, up(r - u) * (0.1 + (0.75 * u) / r + 0.2 * speck(u, seed))));
  });
}

// The front of a house.
function front(ctx, o, pal, eye) {
  const { x, y, r, high, top, roof, seed, kind } = o;
  const at = plane(x, y, 1, 0, 0, -1);
  const body = [x - r, y, x - r, y - high, x + r, y - high, x + r, y];
  const cap = [x - 1.25 * r, y - high, x, y - top, x + 1.25 * r, y - high];
  const near = eye.see(r, 9, 18);
  fill(ctx, body, kind === 'church' ? pal.card : lime(pal));
  const lines = [[x - r, y, x, y, x + r, y], [x + r, y - high, x + r, y]];
  if (roof === 'hip') {
    hatching(ctx, 2 * r, 3, 0.6 * near, pal, eye, (u) => {
      ctx.moveTo(x - r + u, y - high);
      ctx.lineTo(x - r + u, y - high + 0.24 + 0.2 * (u / r / 2) + 0.12 * speck(u, seed));
    });
    footing(ctx, at, o, pal, eye);
    dusk(ctx, at, o, pal, eye);
    openings(ctx, at, o, pal, eye);
    outline(ctx, [body], pal, eye);
    roofing(ctx, cap, (u, v) => [x + u, y - top + v], { cover: o.cover, deep: top - high, from: (v) => -v, to: (v) => v, bare: 0.3, seed: seed + 5, old: o.old, slate: o.slate }, true, pal, eye);
    outline(ctx, [cap], pal, eye);
    if (o.cover === 'thatch') fringe(ctx, x, y - high, 1.25 * r, seed, aged(o, pal), pal, eye);
    else lines.push([cap[0], cap[1], x, y - high, cap[4], cap[5]]);
    press(ctx, lines, pal, eye);
    return;
  }
  // The gable is a part of the wall, under boards that keep the rain out.
  const under = 0.2 + 0.02 * r;
  const wide = [x - r, y, x - r, y - high - 0.25 * r + under, x, y - top + under, x + r, y - high - 0.25 * r + under, x + r, y];
  fill(ctx, wide, lime(pal));
  walls(ctx, at, o, pal, eye);
  dusk(ctx, at, o, pal, eye);
  openings(ctx, at, o, pal, eye);
  outline(ctx, [wide], pal, eye);
  if (roof === 'steps') {
    steps(ctx, o, pal, eye);
    press(ctx, lines, pal, eye);
    return;
  }
  // The boards throw a shadow on the wall behind them.
  for (const s of [-1, 1]) hatching(ctx, r, 2.6, 0.6 * near, pal, eye, (u) => {
    const v = top - under * 1.1 - u;
    if (v < high * 0.8) return;
    go(ctx, at(s * u, v));
    on(ctx, at(s * u, v - (s > 0 ? 0.16 : 0.3) - 0.1 * speck(u, seed)));
  });
  const verge = [cap[0], cap[1], cap[2], cap[3], cap[4], cap[5], cap[4], cap[5] + under, x, y - top + under * 1.3, cap[0], cap[1] + under];
  fill(ctx, verge, tinted(aged(o, pal), pal.land, 0.8));
  outline(ctx, [verge], pal, eye, { alpha: eye.see(r, 5, 9) });
  if (roof === 'half') {
    const deep = 0.6 * r;
    const hood = [x - deep * 1.12, y - top + deep, x, y - top, x + deep * 1.12, y - top + deep];
    roofing(ctx, hood, (u, v) => [x + u, y - top + v], { cover: o.cover, deep, from: (v) => -v * 1.1, to: (v) => v * 1.1, bare: 0.4, seed, old: o.old, slate: o.slate }, true, pal, eye);
    outline(ctx, [hood], pal, eye);
  }
  lines.push([x, y - top + under * 1.3, cap[4], cap[5] + under]);
  press(ctx, lines, pal, eye);
}

// The cut ends of the straw along the eaves.
function fringe(ctx, x, y, half, seed, red, pal, eye) {
  const seen = eye.see(0.2, 1.6, 3.2);
  if (!seen) return;
  const band = [x - half, y, x + half, y, x + half - 0.08, y + 0.17, x, y + 0.2, x - half + 0.08, y + 0.17];
  fill(ctx, band, tinted(red, pal.card, 0.45), seen);
  outline(ctx, [band], pal, eye, { width: 0.35, alpha: seen });
  hatching(ctx, 2 * half - 0.1, 2.4, 0.7 * seen, pal, eye, (u) => {
    ctx.moveTo(x - half + 0.05 + u, y + 0.02);
    ctx.lineTo(x - half + 0.05 + u + (speck(u, seed) - 0.5) * 0.06, y + 0.17);
  });
}

// A front of stone that climbs in steps past its roof.
function steps(ctx, { x, y, r, high, top }, pal, eye) {
  const n = 4;
  const tread = (0.98 * r) / n;
  const stairs = Array.from({ length: n }, (_, i) => [1.16 * r - i * tread, high - 0.1 + (i * (1.25 * r + 0.25)) / n, high - 0.1 + ((i + 1) * (1.25 * r + 0.25)) / n]);
  const line = [];
  for (const [u, a, b] of stairs) line.push(x - u, y - a, x - u, y - b);
  for (const [u, a, b] of [...stairs].reverse()) line.push(x + u, y - b, x + u, y - a);
  // The wall behind the steps is already there, so this is only their edge.
  const inner = [x + r, y - high + 0.32, x, y - top + 0.3, x - r, y - high + 0.32];
  ctx.beginPath();
  for (let i = 0; i < line.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](line[i], line[i + 1]);
  for (let i = 0; i < inner.length; i += 2) ctx.lineTo(inner[i], inner[i + 1]);
  ctx.closePath();
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.beginPath();
  for (const off of [0, nib(0.5, eye)]) {
    ctx.moveTo(x - r + off, y - high + 0.32 + off);
    for (let i = 0; i < line.length; i += 2) ctx.lineTo(line[i] + off, line[i + 1] + off);
    ctx.lineTo(x + r + off, y - high + 0.32 + off);
  }
  scratch(ctx, pal, eye);
  // Slabs on the steps.
  ctx.beginPath();
  for (const [u, , v] of stairs) for (const s of [-1, 1]) ctx.rect(x + s * u - (s > 0 ? tread : 0) - 0.03, y - v - 0.07, tread + 0.06, 0.1);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = eye.see(0.1, 1, 2);
  ctx.fill();
  scratch(ctx, pal, eye, eye.see(0.1, 1, 2));
}

// Field stones under the wall, and a place where the plaster has come off.
function footing(ctx, at, { r, high, wall, seed, luck }, pal, eye) {
  const seen = eye.see(0.24, 2.6, 5);
  if (!seen) return;
  ctx.beginPath();
  for (let u = -r + 0.04, i = 0; u < r - 0.1; i++) {
    const w = Math.min(0.2 + 0.24 * speck(seed, i), r - u);
    const h = 0.13 + 0.08 * speck(i, seed);
    if (speck(i + 9, seed) > 0.25) {
      go(ctx, at(u, 0));
      bow(ctx, at(u, h), at(u + w * 0.4, h));
      bow(ctx, at(u + w * 0.98, h), at(u + w * 0.96, 0));
    }
    u += w;
  }
  scratch(ctx, pal, eye, 0.8 * seen);
  if (wall === 'boards' || luck > 0.6) return;
  const [u, v] = [(speck(seed, 5) - 0.5) * r, high * (0.5 + 0.3 * speck(5, seed))];
  const half = (h) => 0.32 * Math.sqrt(Math.max(0, 1 - ((h - 0.24) / 0.27) ** 2));
  courses(ctx, (p, q) => at(u + p, v - q), { deep: 0.48, from: (h) => -half(h), to: half, step: 0.12, each: 0.2, bare: 1.2, seed }, pal, eye);
}

function walls(ctx, at, o, pal, eye) {
  const { r, high, wall, seed, top } = o;
  if (wall !== 'stone' && wall !== 'logs') footing(ctx, at, o, pal, eye);
  if (wall === 'timber') return beams(ctx, at, timbers(o), pal, eye, 5);
  const gable = (u) => top - 0.3 - Math.abs(u); // how high the wall is there
  if (wall === 'boards') return planks(ctx, at, -r, r, gable, seed, pal, eye);
  if (wall === 'logs') return logs(ctx, at, -r, r, gable, [0.1 - r, r - 0.1], seed, pal, eye);
  if (wall !== 'stone') return;
  const half = (v) => Math.min(r, Math.max(0.1, 1.25 * r - 0.2 - (v - high)));
  courses(ctx, at, { deep: top - 0.3, from: (v) => -half(v), to: half, step: 0.3, each: 0.5, bare: -0.15, seed }, pal, eye);
  // Squared stones hold the corners.
  const seen = eye.see(0.3, 2.4, 4.5);
  if (!seen) return;
  ctx.beginPath();
  for (let v = 0.02, i = 0; v < high; v += 0.3, i++) for (const s of [-1, 1]) {
    const w = i % 2 ? 0.42 : 0.26;
    piece(ctx, at, s > 0 ? r - w : -r, v, w, 0.27);
  }
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

function openings(ctx, at, o, pal, eye) {
  const { r, side: s, high, top, jetty, kind, lit, seed } = o;
  // The window that was always there. A small house has a smaller one.
  const main = r < 1.2 ? [-s * 0.44 * r - 0.24, 0.42, 0.48, 0.44] : [-0.35, 0.75 * r - 0.7, 0.7, 0.7];
  if (lit && kind !== 'church') spill(ctx, at, main, pal, eye);
  if (kind === 'church') return choir(ctx, at, o, pal, eye);
  if (kind === 'hall') return arcade(ctx, at, o, pal, eye);
  if (kind === 'chapel') {
    door(ctx, at, -0.3, 0.6, 1.05, { round: 'sharp', steps: 2 }, pal, eye);
    rose(ctx, ...at(0, high + 0.32), 0.24, lit, pal, eye);
    return cross(ctx, at, top, pal, eye);
  }
  if (kind === 'barn' || kind === 'byre') {
    const w = Math.min(0.8, 0.72 * r);
    door(ctx, at, -w, 2 * w, Math.min(1.35, high * 0.9), { open: lit, lit }, pal, eye);
    if (lit) glow(ctx, at, main);
    if (eye.see(1, 5, 9)) windows(ctx, at, [[-0.26, high + 0.25 * r, 0.52, 0.5]], {}, pal, eye);
    return;
  }
  if (kind === 'inn') {
    door(ctx, at, -0.33, 0.66, 1.25, { open: true, lit, round: true }, pal, eye);
    if (lit) glow(ctx, at, main);
    guest(ctx, at, lit, pal, eye);
    const list = [[-r * 0.72 - 0.22, 0.5, 0.44, 0.55], [r * 0.72 - 0.22, 0.5, 0.44, 0.55]];
    if (jetty < high) for (const u of [-0.62, 0, 0.62]) list.push([u * r - 0.19, jetty + 0.25, 0.38, Math.min(0.5, high - jetty + 0.1)]);
    list.push([-0.2, high + 0.16 * r + 0.1, 0.4, 0.42]);
    windows(ctx, at, list, { lit }, pal, eye);
    return;
  }
  if (lit) glow(ctx, at, main);
  windows(ctx, at, [main], { lit, shutters: o.wall === 'plaster' && o.shutters }, pal, eye);
  if (o.luck > 0.55) flowers(ctx, at, main, seed, pal, eye);
  else if (o.wall !== 'timber' && o.luck < 0.3) ivy(ctx, at, s > 0 ? -r : 0.6 * r, 0.4 * r, high, seed, pal, eye);
  const w = Math.min(0.62, r * 0.42);
  door(ctx, at, s * (0.45 + (r - 0.45) / 2) - w / 2, w, Math.min(1.2, high * 0.94), { round: o.wall === 'stone' }, pal, eye);
  if (o.roof !== 'hip') windows(ctx, at, [[-0.2, high + 0.14 * r + 0.05, 0.4, 0.4 * Math.min(1.2, r * 0.7)]], { lit }, pal, eye);
}

// The market goes on below the hall when it rains.
function arcade(ctx, at, { r, high, lit }, pal, eye) {
  const seen = eye.see(0.5, 0.8, 1.5);
  const w = 0.5 * r;
  const arches = (more) => {
    ctx.beginPath();
    for (const i of [-1, 0, 1]) arch(ctx, at, i * 0.62 * r - w / 2 - more, 0, w + 2 * more, 0.62 * high + more, 0);
  };
  arches(0);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.75 * seen;
  ctx.fill();
  ctx.globalAlpha = 1;
  const near = eye.see(0.5, 2, 3.6);
  if (near) {
    arches(0);
    arches(0.1);
    scratch(ctx, pal, eye, near);
  }
  windows(ctx, at, [-0.72, -0.26, 0.2, 0.64].map((u) => [u * r - 0.06, 0.74 * high, 0.22, 0.17 * high]), { lit }, pal, eye);
}

// Somebody stands in the door of the inn, and a table behind them.
function guest(ctx, at, lit, pal, eye) {
  const seen = eye.see(0.6, 7, 12);
  if (!seen) return;
  ctx.beginPath();
  const [a, b] = at(0.06, 0.92);
  ctx.moveTo(a + 0.085, b);
  ctx.arc(a, b, 0.085, 0, 7);
  for (const l of [[-0.1, 0.02, 0.24, 0.02, 0.2, 0.55, 0.16, 0.82, -0.04, 0.82, -0.07, 0.55], [-0.31, 0.34, -0.12, 0.34, -0.12, 0.4, -0.31, 0.4], [-0.3, 0.02, -0.25, 0.02, -0.25, 0.36, -0.3, 0.36]]) {
    for (let i = 0; i < l.length; i += 2) (i ? on : go)(ctx, at(l[i], l[i + 1]));
    ctx.closePath();
  }
  ctx.fillStyle = lit ? pal.soft : pal.card;
  ctx.globalAlpha = seen * (lit ? 0.9 : 0.3);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A box of flowers under a window.
function flowers(ctx, at, [u, v, w], seed, pal, eye) {
  const seen = eye.see(0.2, 2.2, 4);
  if (!seen) return;
  ctx.beginPath();
  piece(ctx, at, u - 0.03, v - 0.2, w + 0.06, 0.15);
  ctx.fillStyle = tinted(pal.soft, pal.card, 0.8);
  ctx.globalAlpha = seen;
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const [a, b] = at(u + (w * (i + 0.5)) / 9, v - 0.05);
    ctx.moveTo(a - 0.05, b);
    ctx.quadraticCurveTo(a, b - 0.16 * speck(i, seed), a + 0.05, b);
  }
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const [a, b] = at(u + w * speck(seed, i), v + 0.03 + 0.09 * speck(i, seed + 1));
    ctx.moveTo(a + 0.035, b);
    ctx.arc(a, b, 0.035, 0, 7);
  }
  ctx.fillStyle = pal.red;
  ctx.globalAlpha = seen;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Lit windows can be made out from afar.
function glow(ctx, at, [u, v, w, h]) {
  ctx.fillStyle = LIT;
  ctx.beginPath();
  piece(ctx, at, u, v, w, h);
  ctx.fill();
}

// A little of the light falls out on the wall and the ground.
function spill(ctx, at, [u, v, w, h], pal, eye) {
  const seen = eye.see(w, 2.6, 5);
  if (!seen) return;
  ctx.fillStyle = LIT;
  for (const [much, more] of [[0.14, 0.34], [0.14, 0.16]]) {
    ctx.globalAlpha = much * seen;
    ctx.beginPath();
    piece(ctx, at, u - more, Math.max(0, v - more), w + 2 * more, h + more + Math.min(more, v));
    go(ctx, at(u - more * 0.5, 0));
    on(ctx, at(u + w + more * 0.5, 0));
    on(ctx, at(u + w + 0.5 + more, -0.7));
    on(ctx, at(u - 0.5 - more, -0.7));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The front of the church: a door with steps, a rose window and a cross.
function choir(ctx, at, { r, high, top, lit }, pal, eye) {
  const seen = eye.see(1, 3, 6);
  if (!seen) return;
  ctx.beginPath();
  arch(ctx, at, -0.62, 0, 1.24, 1.7, 0.7);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  arch(ctx, at, -0.5, 0, 1, 1.52, 0.7);
  scratch(ctx, pal, eye, seen);
  door(ctx, at, -0.38, 0.76, 1.32, { round: 'sharp', steps: 3 }, pal, eye);
  rose(ctx, ...at(0, high + 0.62), 0.4, lit, pal, eye);
  cross(ctx, at, top, pal, eye);
  // A buttress at the free corner.
  ctx.beginPath();
  const prop = [[r - 0.12, 0], [r - 0.12, high - 0.1], [r + 0.12, high * 0.72], [r + 0.12, high * 0.45], [r + 0.26, high * 0.36], [r + 0.26, 0]];
  prop.forEach(([u, v], i) => (i ? on : go)(ctx, at(u, v)));
  ctx.closePath();
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

// A round window with petals.
function rose(ctx, x, y, r, lit, pal, eye) {
  const seen = eye.see(r, 1.2, 2.4);
  if (!seen) return;
  const ring = (far) => {
    ctx.beginPath();
    ctx.arc(x, y, far, 0, 7);
  };
  ring(r * 1.25);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
  ring(r);
  ctx.fillStyle = lit ? LIT : pal.ink;
  ctx.globalAlpha = seen * (lit ? 1 : 0.72);
  ctx.fill();
  const petals = eye.see(r, 3, 6);
  if (petals) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r];
      ctx.moveTo(x + c * 0.28, y + s * 0.28);
      ctx.lineTo(x + c, y + s);
      ctx.moveTo(x + c * 0.67 + r * 0.22, y + s * 0.67);
      ctx.arc(x + c * 0.67, y + s * 0.67, r * 0.22, 0, 7);
    }
    ctx.moveTo(x + r * 0.28, y);
    ctx.arc(x, y, r * 0.28, 0, 7);
    ctx.strokeStyle = lit ? pal.ink : pal.card;
    ctx.lineWidth = hair(eye);
    ctx.globalAlpha = petals;
    ctx.stroke();
  }
  ring(r);
  scratch(ctx, pal, eye, seen);
}

function cross(ctx, at, top, pal, eye) {
  const seen = eye.see(1, 3, 6);
  if (!seen) return;
  ctx.beginPath();
  beam(ctx, at, [0, top - 0.05, 0, top + 0.75, 0.07]);
  beam(ctx, at, [-0.2, top + 0.48, 0.2, top + 0.48, 0.07]);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = seen;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Tall windows in the side of the church, and piers of stone between them.
function buttresses(ctx, at, { long, high, lit }, pal, eye) {
  const n = 3;
  windows(ctx, at, Array.from({ length: n }, (_, i) => [((i + 0.5) * long) / n - 0.2, 0.45, 0.4, 1.05]), { lit, sharp: true }, pal, eye);
  const seen = eye.see(0.8, 3, 5);
  ctx.beginPath();
  for (let i = 1; i <= n; i++) {
    const u = (i * long) / n - (i === n ? 0.12 : 0);
    piece(ctx, at, u - 0.12, 0, 0.24, high * 0.62);
    piece(ctx, at, u - 0.08, high * 0.62, 0.16, high * 0.2);
  }
  ctx.fillStyle = pal.land;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

// Ivy climbs a wall: thick at the foot, with a few arms that reach up.
function ivy(ctx, at, u, w, h, seed, pal, eye) {
  const seen = eye.see(w, 9, 16);
  if (!seen) return;
  const many = Math.min(190, (w * h * eye.k * eye.k) / 22 / eye.dim ** 2);
  ctx.beginPath();
  for (let i = 0; i < many; i++) {
    const t = spread(i);
    const tall = h * (0.25 + 0.75 * Math.abs(Math.sin(t * 7 + seed))) * Math.min(1, 6 * t, 6 * (1 - t));
    const [p, v] = [u + w * t + 0.14 * (speck(i, seed) - 0.5), tall * speck(seed, i)];
    go(ctx, at(p - 0.08, v));
    bow(ctx, at(p - 0.06, v + 0.13), at(p, v + 0.02));
    bow(ctx, at(p + 0.07, v + 0.12), at(p + 0.08, v - 0.02));
  }
  scratch(ctx, pal, eye, seen);
}

// A wing beside the house with its long side towards us.
function wing(ctx, o, pal, eye) {
  const { x, r, turn, high, wing: w, seed, kind, lit } = o;
  const y = o.y - UP * 1.1;
  const s = -turn;
  const [up, rise] = [high * 0.88, 0.85 * r];
  const at = plane(x + s * r, y, s, 0, 0, -1);
  const [tilt, lift] = [turn * ASIDE * 0.8 * r, rise + UP * 0.8 * r];
  const wall = [...at(-0.6 * r, 0), ...at(-0.6 * r, up), ...at(w, up), ...at(w, 0)];
  fill(ctx, wall, lime(pal));
  if (o.wall === 'timber') beams(ctx, at, [[w - 0.08, 0, w - 0.08, up, 0.15], [0, up * 0.55, w, up * 0.55], [w * 0.5, 0, w * 0.5, up], [w * 0.5, up * 0.55, w * 0.5 + 0.5, up, 0.1], [w - 0.1, up * 0.55, w - 0.6, up, 0.1]], pal, eye);
  else if (o.wall === 'stone') courses(ctx, at, { deep: up, from: () => 0, to: () => w, each: 0.5, bare: 0, seed: seed + 3 }, pal, eye);
  else if (o.wall === 'boards') planks(ctx, at, 0, w, () => up, seed, pal, eye);
  if (kind === 'inn') {
    // Carts drive through here to the yard.
    ctx.beginPath();
    arch(ctx, at, w * 0.42, 0, 1.15, Math.min(1.5, up * 0.92), 0);
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = 0.8 * eye.see(1.15, 2.5, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
    windows(ctx, at, [[0.25, up * 0.42, 0.4, 0.5]], { lit }, pal, eye);
  } else if (kind === 'barn' || o.open) {
    // An open shed.
    ctx.beginPath();
    piece(ctx, at, 0.1, 0, w - 0.3, up * 0.8);
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = 0.6;
    ctx.fill();
    ctx.globalAlpha = 1;
    beams(ctx, at, [[0.1, 0, 0.1, up], [w * 0.5, 0, w * 0.5, up], [w - 0.2, 0, w - 0.2, up], [w * 0.5, up * 0.45, w * 0.5 + 0.4, up * 0.8, 0.09]], pal, eye);
  } else windows(ctx, at, Array.from({ length: Math.round(w / 1.1) }, (_, i, n = Math.round(w / 1.1)) => [((i + 0.5) * w) / n - 0.24, up * 0.36, 0.48, Math.min(0.55, up * 0.42)]), { lit, shutters: o.wall === 'plaster' && o.shutters }, pal, eye);
  hatching(ctx, w, 2.8, 0.6 * eye.see(r, 9, 18), pal, eye, (u) => {
    go(ctx, at(u, up));
    on(ctx, at(u, up - 0.25 - 0.12 * speck(u, seed)));
  });
  outline(ctx, [wall], pal, eye);
  const [a, b] = at(w + 0.16, up - 0.1);
  const [c] = at(-0.6 * r, 0);
  const roof = [a, b, a + tilt, b - lift, c + tilt, b - lift, c, b];
  const long = Math.abs(a - c);
  roofing(ctx, roof, (u, v) => [a - s * u + tilt * (1 - v / 2), b - lift * (1 - v / 2)], { cover: o.cover, deep: 2, from: () => 0, to: () => long, sight: lift / 2, bare: 0.3, seed: seed + 9, old: o.old, slate: o.slate }, true, pal, eye);
  outline(ctx, [roof], pal, eye);
  press(ctx, [[a, b, (a + c) / 2, b, c, b], [...at(0, 0), ...at(w, 0)]], pal, eye);
}

function chimney(ctx, o, pal, eye) {
  const seen = eye.see(0.9, 1.2, 2.2);
  if (!seen) return;
  const { x, y, top, turn, long, stack, behind, tall: h } = o;
  const [a, b] = [x + turn * ASIDE * long * stack, y - top - UP * long * stack];
  const w = 0.4;
  const low = behind ? 0.4 : 0.6;
  const lean = behind ? 0 : 0.2 * turn;
  const face = [a - w / 2, b + low - lean, a - w / 2, b - h, a + w / 2, b - h, a + w / 2, b + low + lean];
  const flank = [a + w / 2, b + low + lean, a + w / 2, b - h, a + w / 2 + 0.2, b - h - 0.1, a + w / 2 + 0.2, b + low - 0.1];
  fill(ctx, flank, tinted(pal.shade, tinted(pal.red, pal.land, 0.3), 2.2), seen);
  fill(ctx, face, tinted(pal.red, pal.land, 0.26), seen);
  courses(ctx, (u, v) => [a - w / 2 + u, b - h + v], { deep: h + low - 0.1, from: () => 0, to: () => w, step: 0.12, each: 0.2, bare: 0.3, seed: o.seed }, pal, eye);
  outline(ctx, [face, flank], pal, eye, { width: 0.4, alpha: seen });
  const cap = [a - w / 2 - 0.06, b - h + 0.08, a - w / 2 - 0.06, b - h - 0.04, a + w / 2 + 0.26, b - h - 0.14, a + w / 2 + 0.26, b - h - 0.02, a + w / 2 + 0.05, b - h + 0.08];
  fill(ctx, cap, pal.card, seen);
  outline(ctx, [cap], pal, eye, { width: 0.4, alpha: seen });
}

// Smoke, in puffs that widen as the wind takes them. It has a pale body, or
// it would be lost before a roof.
function smoke(ctx, x, y, seed, pal, eye) {
  const seen = eye.see(1, 3.5, 7);
  if (!seen) return;
  const bend = 1 + speck(seed, 1);
  const spot = (t, off) => {
    const [aside, up] = [3 * t * bend, 2.6];
    const far = off / Math.hypot(aside, up);
    return [x + t * t * 1.5 * bend + Math.sin(t * 5 + seed) * 0.16 * t + up * far, y - t * 2.6 + aside * far];
  };
  const edge = (t, s) => spot(t, s * (0.05 + 0.27 * t));
  const puff = (t, s) => spot(Math.max(0, t - 0.05), s * (0.13 + 0.65 * t));
  ctx.beginPath();
  go(ctx, edge(0, -1));
  for (let i = 1; i <= 7; i++) bow(ctx, puff(i / 7, -1), edge(i / 7, -1));
  bow(ctx, spot(1.17, -0.4), spot(1.13, 0.05));
  bow(ctx, spot(1.09, 0.45), edge(0.95, 1));
  for (let i = 6; i >= 0; i--) bow(ctx, puff((i + 0.65) / 7, 1), edge(Math.max(0, i / 7 - 0.05), 1));
  ctx.fillStyle = white(pal);
  ctx.globalAlpha = (moonlit(pal) ? 0.28 : 0.6) * seen;
  ctx.fill();
  go(ctx, spot(1.13, 0.05));
  bow(ctx, spot(1.02, 0.12), spot(1.02, -0.1));
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = hair(eye);
  ctx.globalAlpha = 0.85 * seen;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The small things of towns and hamlets: people, animals, stalls and carts,
// fruit trees and gardens.

const oval = (x, y, w, h = w) => Array.from({ length: 16 }, (_, i) => (i % 2 ? y + Math.sin(((i - 1) * Math.PI) / 8) * h * 1.08 : x + Math.cos((i * Math.PI) / 8) * w * 1.08));

// Every thing is a list of parts: how it is drawn, its color, how many pixels
// a unit must have for the part to be seen, and the points it runs through.
const HATS = [
  [['soft', 'ink', 5, [0.1, -0.93, 0.02, -1.0, -0.1, -0.95, -0.11, -0.84, -0.05, -0.86, -0.02, -0.93]]],
  [['soft', 'red', 5, [-0.21, -0.9, -0.09, -0.95, -0.07, -1.07, 0.06, -1.07, 0.09, -0.95, 0.21, -0.91, 0, -0.9]]],
  [['soft', 'red', 5, [0.09, -0.95, 0, -1.02, -0.11, -0.95, -0.12, -0.82, -0.05, -0.8, -0.03, -0.9]]],
  [['soft', 'soft', 5, [0.1, -0.94, 0.02, -1.05, -0.12, -0.98, -0.15, -0.78, 0.02, -0.76, 0, -0.86]]],
  [['soft', 'soft', 5, [-0.21, -0.9, -0.09, -0.95, -0.05, -1.09, 0.05, -1.07, 0.09, -0.95, 0.21, -0.91, 0, -0.9]]],
  [['soft', 'card', 5, [-0.12, -0.9, -0.1, -1, 0, -1.04, 0.1, -1, 0.13, -0.9, 0, -0.93]]],
];
const HELD = {
  basket: [['soft', 'soft', 7, [0.1, -0.46, 0.2, -0.47, 0.34, -0.46, 0.3, -0.32, 0.14, -0.32], 'pale'], ['line', 'hair', 12, [[0.12, -0.42, 0.18, -0.53, 0.26, -0.53, 0.31, -0.42], [0.12, -0.39, 0.31, -0.39]]]],
  staff: [['line', 'hair', 6, [[0.25, -0.95, 0.24, 0]]]],
  sack: [['soft', 'card', 5, [-0.08, -0.84, -0.02, -0.62, -0.12, -0.46, -0.32, -0.5, -0.36, -0.74, -0.2, -0.9]]],
  spear: [['line', 'hair', 5, [[0.25, -1.35, 0.25, 0]]], ['flat', 'card', 8, [0.25, -1.4, 0.2, -1.2, 0.25, -1.16, 0.3, -1.2], 'steel']],
  barrow: [['line', 'hair', 6, [[0.12, -0.5, 0.62, -0.38], [0.55, -0.4, 0.55, -0.05]]], ['soft', 'card', 6, [0.3, -0.42, 0.3, -0.62, 0.55, -0.66, 0.75, -0.5, 0.7, -0.34, 0.4, -0.3], 'pale'], ['soft', 'card', 6, oval(0.72, -0.12, 0.12), 'cut']],
  fork: [['line', 'hair', 6, [[0.25, -1.15, 0.24, 0]]], ['line', 'hair', 9, [[0.18, -1.32, 0.19, -1.17, 0.31, -1.17, 0.33, -1.32], [0.25, -1.34, 0.25, -1.15]]]],
  hoop: [['line', 'hair', 7, [[0.2, -0.5, 0.42, -0.42]]], ['soft', '', 7, oval(0.5, -0.3, 0.3)]],
  hammer: [['line', 'hair', 6, [[0.2, -0.5, 0.36, -0.8]]], ['flat', 'ink', 6, [0.24, -0.84, 0.46, -0.74, 0.5, -0.84, 0.28, -0.94]]],
  axe: [['line', 'hair', 6, [[0.2, -0.5, 0.4, -1.08]]], ['flat', 'soft', 6, [0.34, -1.12, 0.58, -1.14, 0.6, -0.92, 0.4, -0.96], 'steel']],
};
const DRESS = [-0.06, -0.8, 0.07, -0.8, 0.12, -0.66, 0.06, -0.52, 0.17, -0.25, 0.22, 0.01, 0, 0.03, -0.21, 0.01, -0.14, -0.25, -0.07, -0.52, -0.12, -0.66];
const TUNIC = [-0.08, -0.8, 0.07, -0.8, 0.14, -0.66, 0.1, -0.5, 0.16, -0.3, 0, -0.28, -0.16, -0.3, -0.1, -0.5, -0.14, -0.66];

// Somebody is a list as well. Up close they are drawn as all people are: in a color that
// plants give to cloth, and with what they have with them, which may be told by another name.
const WORN = [{}, { over: 'broad', felt: 'madder' }, { over: 'scarf' }, { hat: 'hood' }, { over: 'broad' }, { hat: 'kettle' }];
const DYES = { card: ['linen', 'woad', 'weld'], soft: ['walnut', 'moss', 'woad'], red: ['madder'] };
const person = ({ skirt, hat, hold, dress, skin = 0, dye = 0, beard, up = hold ?? '', ...rest }) => Object.assign([
  ...(skirt ? [] : [['line', 'leg', 5, [[-0.06, -0.34, -0.09, -0.03, -0.02, 0], [0.06, -0.34, 0.1, -0.03, 0.18, 0]]]]),
  ...(hold === 'sack' ? HELD.sack : []),
  ['soft', dress, 4.5, skirt ? DRESS : TUNIC],
  ...(skirt
    ? [['soft', 'card', 11, [0.0, -0.52, 0.07, -0.52, 0.15, -0.1, 0.1, -0.05, 0.0, -0.05, -0.02, -0.12]], ['line', 'hair', 14, [[-0.07, -0.48, -0.12, -0.04], [-0.1, -0.36, -0.17, -0.05], [-0.08, -0.53, 0.06, -0.53]]]]
    : [['line', 'hair', 13, [[-0.12, -0.5, 0.12, -0.5], [0.02, -0.48, 0.05, -0.32], [-0.05, -0.48, -0.08, -0.32]]]]),
  ['line', 'hair', 7, [['staff', 'spear', 'fork'].includes(hold) ? [0.05, -0.72, 0.15, -0.58, 0.24, -0.62] : [0.05, -0.72, 0.12, -0.56, 0.2, -0.5]]],
  ...(hold && hold !== 'sack' ? HELD[hold] : []),
  ['soft', 'card', 4.5, oval(0.01, -0.885, 0.085)],
  ...HATS[hat],
], { full: clad({ hat: 'bare', ...WORN[hat], skin, beard: skirt ? undefined : beard, gown: skirt, sleeves: hold === 'spear' ? undefined : dye ? 'card' : 'linen', hose: dye === 1 ? 'card' : undefined, ...rest }, DYES[dress][dye % DYES[dress].length], WITH[up]) });
const pick = (list, t) => list[Math.floor(t * list.length)];

// Somebody, by a number of their own.
function someone(seed) {
  const roll = dice(seed);
  const skirt = roll() < 0.45;
  const hat = pick(skirt ? [2, 3, 0, 2] : [1, 4, 0, 4], roll());
  const hold = pick(skirt ? ['basket', 'basket', '', 'staff'] : ['', 'staff', 'sack', 'barrow', '', 'fork'], roll());
  return person({
    skirt, hat, hold,
    dress: pick(['card', 'soft', 'red', 'soft', 'card'], roll()),
    up: hold || pick(['', 'tells', 'waits'], roll()),
    skin: Math.floor(roll() * SKINS.length), dye: Math.floor(roll() * 3), beard: pick(['', 'soft', '', 'grey'], roll()),
  });
}
const guard = person({ hat: 5, hold: 'spear', dress: 'red' });
const child = person({ hat: 0, hold: 'hoop', dress: 'card', dye: 1, young: true });
const smith = person({ hat: 0, hold: 'hammer', dress: 'card', skin: 1, dye: 2, beard: 'soft' });
const hewer = person({ hat: 4, hold: 'axe', dress: 'soft', dye: 1, beard: 'soft' });
const shepherd = person({ hat: 4, hold: 'staff', up: 'crook', dress: 'soft', beard: 'grey' });
const carrier = person({ hat: 1, hold: 'sack', dress: 'card', skin: 3, dye: 1 });
const gardener = person({ hat: 4, hold: 'barrow', dress: 'red', skin: 1 });
const fellow = person({ hat: 1, hold: 'fork', dress: 'card', skin: 4, dye: 2 });
const monk = Object.assign([
  ['soft', 'soft', 4.5, DRESS],
  ['line', 'hair', 7, [[0.06, -0.7, 0.17, -0.56, 0.06, -0.5]]],
  ['line', 'hair', 11, [[-0.1, -0.48, 0.1, -0.48], [0.08, -0.48, 0.1, -0.24], [-0.06, -0.36, -0.1, -0.04], [0.04, -0.34, 0.08, -0.04]]],
  ['soft', 'card', 4.5, oval(0.01, -0.885, 0.085)],
  ...HATS[3],
], { full: clad({ hat: 'hood', gown: 'plain', sleeves: 'walnut' }, 'walnut', WITH.waits) });
// Three balls in the air, and one in each hand.
const BALLS = [[0.24, -0.6], [-0.28, -0.8], [0.18, -1.12], [-0.02, -1.3], [-0.22, -1.1]];
const juggler = Object.assign([
  ...person({ hat: 0, dress: 'red' }),
  ['line', 'hair', 7, [[-0.05, -0.72, -0.18, -0.56, -0.26, -0.72]]],
  ...BALLS.map(([x, y]) => ['soft', 'card', 8, oval(x, y, 0.055)]),
], { full: clad({ hat: 'cap', plume: true, sleeves: 'weld', hose: 'weld' }, 'madder', { nod: -0.3, ...loaded([[-1.7, -4.9], [1.5, -3.9]], BALLS.map(([x, y], i) => [['linen', 'woad', 'weld'][i % 3], disc(x * 6.96, y * 6.96, 0.38)])) }) });

// Somebody who sits on a bridge and hopes for a fish.
const angler = Object.assign([
  ['line', 'leg', 5, [[-0.04, -0.3, 0.17, -0.28, 0.2, 0.02]]],
  ['soft', 'soft', 4.5, [-0.13, -0.26, -0.14, -0.55, -0.08, -0.78, 0.07, -0.78, 0.12, -0.55, 0.12, -0.26]],
  ['line', 'hair', 7, [[0, -0.66, 0.14, -0.52, 0.28, -0.56], [0.2, -0.5, 1.5, -1.15], [1.5, -1.15, 1.54, 0.6, 1.5, 2.3]]],
  ['line', 'hair', 12, [[1.36, 2.32, 1.5, 2.38, 1.66, 2.31], [1.28, 2.4, 1.5, 2.48, 1.74, 2.39]]],
  ['soft', 'card', 4.5, oval(0.02, -0.87, 0.085)],
  ...HATS[1],
], { full: clad({ hat: 'bare', ...WORN[1], beard: 'soft', sleeves: 'card' }, 'woad', {
  hip: [-0.3, -2], tilt: 0.1, feet: [[1.1, 0.5], [1.5, 0.4]], hands: [[1.5, -3.5], [2.3, -3.9]],
  hold(c, [x, y], pal, eye) {
    stick(c, [x - 1.1, y + 0.5, 10.4, -8], 0.15, pal, eye, tone('pale', pal));
    pieces(c, [['', [[10.4, -8, 10.7, 4.2, 10.4, 16], [9.5, 16.1, 10.4, 16.5, 11.5, 16.1], [8.9, 16.7, 10.4, 17.2, 12.1, 16.6]]]], '', pal, eye, { width: 0.3 });
  },
}) });

// The ends of logs in a pile.
const LOGS = [[-0.54, -0.11], [-0.32, -0.11], [-0.1, -0.12], [0.12, -0.11], [0.34, -0.12], [0.55, -0.11], [-0.43, -0.3], [-0.21, -0.31], [0.01, -0.3], [0.23, -0.31], [0.45, -0.3], [-0.32, -0.49], [-0.1, -0.5], [0.13, -0.49], [0.34, -0.5]];
// The edge of an awning.
const SCALLOPS = Array.from({ length: 21 }, (_, i) => [-1 + i * 0.102, i % 3 ? -0.96 : -1.08]).flat();

const THINGS = {
  dog: [
    ['line', 'hair', 6, [[-0.18, -0.2, -0.19, 0], [-0.11, -0.2, -0.12, 0], [0.13, -0.2, 0.12, 0], [0.19, -0.2, 0.19, 0], [-0.2, -0.3, -0.3, -0.4, -0.31, -0.48]]],
    ['soft', 'card', 6, [0.22, -0.46, 0.3, -0.43, 0.37, -0.38, 0.34, -0.33, 0.26, -0.32, 0.21, -0.21, 0.17, -0.15, -0.14, -0.14, -0.23, -0.2, -0.21, -0.32, -0.07, -0.31, 0.13, -0.32, 0.18, -0.42]],
    ['line', 'hair', 15, [[0.21, -0.44, 0.19, -0.35, 0.22, -0.35]]],
  ],
  cat: [
    ['soft', 'ink', 9, [-0.08, 0, 0.1, 0, 0.1, -0.12, 0.05, -0.2, 0.09, -0.27, 0.09, -0.34, 0.05, -0.31, 0.01, -0.35, 0, -0.27, -0.03, -0.18, -0.09, -0.1]],
    ['line', 'hair', 12, [[-0.06, -0.02, -0.17, -0.02, -0.2, -0.1]]],
  ],
  pigeon: [
    ['soft', 'soft', 10, [0.05, -0.22, 0.13, -0.28, 0.2, -0.2, 0.15, -0.1, 0.06, -0.02, -0.08, -0.02, -0.3, 0.02, -0.17, -0.1, -0.02, -0.15]],
    ['line', 'hair', 16, [[-0.16, -0.05, -0.02, -0.08, 0.06, -0.06], [0.01, -0.03, 0.01, 0.03], [0.06, -0.03, 0.06, 0.03]]],
  ],
  hen: [
    ['soft', 'card', 9, [0.12, -0.3, 0.17, -0.26, 0.12, -0.16, 0.02, -0.06, -0.1, -0.1, -0.18, -0.26, -0.06, -0.2, 0.05, -0.2]],
    ['line', 'hair', 14, [[-0.01, -0.08, -0.02, 0], [0.04, -0.08, 0.04, 0], [0.15, -0.26, 0.2, -0.24]]],
    ['soft', 'red', 18, oval(0.12, -0.31, 0.025)],
  ],
  goose: [
    ['line', 'hair', 13, [[-0.02, -0.14, -0.03, 0], [0.06, -0.14, 0.07, 0]]],
    ['soft', 'card', 8, [-0.34, -0.36, -0.12, -0.36, 0.06, -0.32, 0.11, -0.42, 0.12, -0.56, 0.2, -0.61, 0.3, -0.55, 0.2, -0.52, 0.21, -0.36, 0.15, -0.16, -0.06, -0.12, -0.2, -0.2]],
    ['line', 'hair', 16, [[-0.2, -0.28, 0.02, -0.26], [-0.16, -0.22, 0.04, -0.2]]],
  ],
  sheep: [
    ['line', 'leg', 7, [[-0.22, -0.24, -0.22, 0], [-0.12, -0.22, -0.12, 0], [0.16, -0.22, 0.16, 0], [0.25, -0.24, 0.25, 0]]],
    ['soft', 'card', 6, [-0.38, -0.52, -0.3, -0.62, -0.2, -0.58, -0.1, -0.68, 0, -0.62, 0.12, -0.68, 0.2, -0.6, 0.32, -0.6, 0.34, -0.48, 0.42, -0.38, 0.32, -0.28, 0.24, -0.18, 0.1, -0.22, -0.02, -0.15, -0.14, -0.22, -0.28, -0.17, -0.34, -0.28, -0.44, -0.36]],
    ['soft', 'soft', 7, [0.32, -0.6, 0.46, -0.6, 0.54, -0.46, 0.5, -0.38, 0.4, -0.42]],
    ['line', 'hair', 14, [[-0.26, -0.44, -0.2, -0.38, -0.14, -0.44], [-0.06, -0.5, 0, -0.44, 0.06, -0.5], [0.08, -0.34, 0.14, -0.28, 0.2, -0.34], [-0.1, -0.32, -0.04, -0.27, 0.02, -0.32]]],
  ],
  pig: [
    ['line', 'leg', 7, [[-0.24, -0.18, -0.24, 0], [-0.14, -0.16, -0.14, 0], [0.16, -0.16, 0.16, 0], [0.25, -0.18, 0.25, 0]]],
    ['soft', 'card', 6, [-0.4, -0.4, -0.2, -0.52, 0.1, -0.52, 0.28, -0.46, 0.42, -0.42, 0.52, -0.32, 0.5, -0.24, 0.36, -0.2, 0.26, -0.12, -0.26, -0.12, -0.42, -0.24]],
    ['line', 'hair', 12, [[-0.4, -0.36, -0.5, -0.42, -0.46, -0.48, -0.42, -0.42], [0.26, -0.5, 0.36, -0.52, 0.34, -0.42], [0.4, -0.34, 0.42, -0.34]]],
  ],
  horse: [
    ['line', 'leg', 5, [[-0.5, -0.6, -0.56, -0.32, -0.5, 0], [-0.38, -0.56, -0.42, -0.3, -0.38, 0], [0.24, -0.56, 0.25, 0], [0.38, -0.6, 0.4, -0.3, 0.38, 0]]],
    ['line', 'post', 5, [[-0.62, -0.84, -0.72, -0.7, -0.72, -0.36]]],
    ['soft', 'soft', 4, [0.86, -1.02, 0.92, -1.1, 0.74, -1.34, 0.62, -1.46, 0.5, -1.36, 0.36, -1.14, 0.2, -0.96, -0.3, -0.94, -0.56, -0.96, -0.68, -0.76, -0.6, -0.54, -0.3, -0.5, 0.1, -0.46, 0.4, -0.52, 0.5, -0.74, 0.62, -1.04, 0.76, -1.02]],
    ['line', 'hair', 9, [[0.52, -1.4, 0.42, -1.34], [0.46, -1.32, 0.35, -1.25], [0.4, -1.22, 0.28, -1.14], [0.33, -1.12, 0.2, -1.04], [0.2, -0.9, 0.12, -0.54], [-0.34, -0.9, -0.36, -0.54]]],
    ['line', 'hair', 12, [[0.72, -1.3, 0.8, -1.02], [0.64, -1.16, 0.84, -1.16], [0.7, -1.24, 0.72, -1.22]]],
  ],
  well: [
    ['flat', 'card', 3, [-0.5, -0.52, -0.5, -0.08, -0.3, 0.06, 0, 0.1, 0.3, 0.06, 0.5, -0.08, 0.5, -0.52]],
    ['flat', 'shade', 3, [0.15, -0.4, 0.5, -0.5, 0.5, -0.08, 0.3, 0.06, 0.12, 0.09]],
    ['line', 'hair', 9, [[-0.5, -0.31, -0.25, -0.18, 0.1, -0.15, 0.32, -0.2, 0.5, -0.31], [-0.32, -0.36, -0.32, -0.21], [-0.05, -0.31, -0.05, -0.16], [0.25, -0.34, 0.25, -0.18], [-0.2, -0.17, -0.2, 0.06], [0.12, -0.14, 0.12, 0.07], [0.38, -0.23, 0.38, 0]]],
    ['soft', 'dark', 4, oval(0, -0.52, 0.4, 0.14)],
    ['line', 'hair', 7, [[-0.5, -0.52, -0.3, -0.38, 0, -0.33, 0.3, -0.38, 0.5, -0.52]]],
    ['line', 'post', 4, [[-0.44, -0.5, -0.44, -1.25], [0.44, -0.5, 0.44, -1.25]]],
    ['line', 'hair', 8, [[-0.44, -1.02, 0.6, -1.02, 0.6, -0.86]]],
    ['line', 'hair', 9, [[0.06, -1.02, 0.06, -0.72]]],
    ['flat', 'soft', 9, [-0.04, -0.74, 0.16, -0.74, 0.13, -0.55, -0.01, -0.55]],
    ['flat', 'red', 3, [-0.72, -1.2, -0.5, -1.68, 0.55, -1.68, 0.74, -1.2]],
    ['line', 'hair', 9, [[-0.65, -1.35, 0.68, -1.35], [-0.58, -1.52, 0.61, -1.52]]],
    ['line', 'hair', 16, [[-0.4, -1.2, -0.36, -1.35], [-0.1, -1.2, -0.1, -1.35], [0.2, -1.2, 0.19, -1.35], [0.48, -1.2, 0.45, -1.35], [-0.24, -1.35, -0.2, -1.52], [0.04, -1.35, 0.04, -1.52], [0.34, -1.35, 0.31, -1.52], [-0.38, -1.52, -0.32, -1.68], [-0.08, -1.52, -0.08, -1.68], [0.2, -1.52, 0.18, -1.68]]],
  ],
  stall: [
    ['line', 'post', 5, [[-0.62, -0.2, -0.62, -1.4], [1, -0.2, 1, -1.4]]],
    ['flat', 'card', 4, [-0.85, -0.5, -0.68, -0.68, 1.05, -0.68, 0.88, -0.5]],
    ['flat', 'card', 4, [-0.85, -0.5, 0.88, -0.5, 0.86, 0, -0.83, 0]],
    ['flat', 'shade', 4, [-0.85, -0.5, 0.88, -0.5, 0.86, 0, -0.83, 0]],
    ['line', 'hair', 12, [[-0.5, -0.48, -0.52, -0.02], [-0.12, -0.48, -0.1, -0.02], [0.3, -0.48, 0.28, -0.02], [0.62, -0.48, 0.63, -0.02]]],
    ['soft', 'red', 8, oval(-0.55, -0.62, 0.09, 0.07)],
    ['soft', 'red', 8, oval(-0.38, -0.61, 0.09, 0.07)],
    ['soft', 'red', 9, oval(-0.46, -0.71, 0.09, 0.07)],
    ['soft', 'soft', 8, [-0.15, -0.55, 0.15, -0.55, 0.2, -0.7, 0, -0.76, -0.2, -0.7]],
    ['soft', 'card', 9, [0.4, -0.55, 0.56, -0.55, 0.6, -0.7, 0.53, -0.86, 0.43, -0.86, 0.36, -0.7]],
    ['soft', 'card', 9, [0.66, -0.55, 0.78, -0.55, 0.82, -0.66, 0.77, -0.76, 0.68, -0.76, 0.63, -0.66]],
    ['line', 'post', 4, [[-0.85, 0, -0.85, -1.14], [0.88, 0, 0.88, -1.14]]],
    ['flat', 'card', 3, [-1, -1.08, -0.7, -1.56, 1.02, -1.56, 1.04, -1.08]],
    ...[[-1, -0.7, -0.45, -0.71], [-0.42, -0.21, 0.04, -0.13], [0.16, 0.28, 0.53, 0.45], [0.75, 0.78, 1.02, 1.04]].map(([a, b, c, d]) => ['flat', 'red', 3, [a, -1.08, b, -1.56, c, -1.56, d, -1.08]]),
    ['line', 'hair', 9, [SCALLOPS]],
  ],
  barrel: [
    ['soft', 'soft', 7, [-0.16, -0.58, -0.16, -0.58, 0.16, -0.58, 0.16, -0.58, 0.25, -0.3, 0.17, 0, 0.17, 0, 0, 0.05, -0.17, 0, -0.17, 0, -0.25, -0.3]],
    ['line', 'hair', 11, [[-0.21, -0.45, 0, -0.41, 0.21, -0.45], [-0.21, -0.15, 0, -0.11, 0.21, -0.15], [-0.08, -0.56, -0.1, -0.3, -0.08, 0.02], [0.08, -0.56, 0.1, -0.3, 0.08, 0.02]]],
    ['soft', 'card', 9, oval(0, -0.57, 0.17, 0.05)],
  ],
  sacks: [
    ...[[0.02, -0.1, 'soft'], [-0.24, 0, 'card'], [0.27, 0.04, 'card']].flatMap(([a, b, color]) => {
      const moved = (l) => l.map((v, i) => v + (i % 2 ? b : a));
      return [
        ['soft', color, 6, moved([-0.08, -0.4, -0.16, -0.56, -0.02, -0.5, 0.13, -0.57, 0.08, -0.4])],
        ['soft', color, 5, moved([-0.2, 0.01, -0.2, 0.01, 0.2, 0.01, 0.2, 0.01, 0.25, -0.2, 0.17, -0.4, 0.05, -0.44, -0.05, -0.44, -0.17, -0.4, -0.25, -0.2])],
        ['line', 'hair', 12, [moved([-0.08, -0.43, 0.08, -0.43]), moved([0.1, -0.34, 0.15, -0.08]), moved([0.02, -0.36, 0.04, -0.2])]],
      ];
    }),
  ],
  bench: [
    ['line', 'post', 7, [[-0.5, -0.28, -0.5, 0], [0.5, -0.28, 0.5, 0]]],
    ['flat', 'soft', 7, [-0.62, -0.36, 0.62, -0.36, 0.62, -0.27, -0.62, -0.27]],
  ],
  trough: [
    ['flat', 'soft', 6, [-0.6, -0.34, 0.6, -0.34, 0.52, 0, -0.52, 0]],
    ['flat', 'river', 9, [-0.52, -0.33, -0.44, -0.41, 0.6, -0.41, 0.54, -0.33]],
    ['line', 'hair', 13, [[-0.56, -0.2, 0.56, -0.2], [-0.3, -0.34, -0.28, 0], [0.28, -0.34, 0.27, 0]]],
  ],
  logs: [
    ['line', 'post', 7, [[-0.68, 0, -0.68, -0.62], [0.68, 0, 0.68, -0.62]]],
    ...LOGS.map(([a, b]) => ['soft', 'card', 7, oval(a, b, 0.105)]),
    ['line', 'hair', 15, LOGS.map(([a, b], i) => [a - 0.04, b + (i % 3) * 0.02 - 0.02, a + 0.03, b + 0.03 - (i % 2) * 0.05])],
  ],
  block: [
    ['flat', 'card', 7, [-0.24, -0.34, 0.24, -0.34, 0.28, 0, -0.28, 0]],
    ['soft', 'card', 8, oval(0, -0.34, 0.24, 0.08)],
    ['line', 'hair', 7, [[0.02, -0.38, 0.4, -0.78]]],
    ['flat', 'soft', 9, [-0.08, -0.38, 0.06, -0.5, 0.14, -0.42, 0.02, -0.3]],
    ['line', 'hair', 13, [[-0.14, -0.24, -0.15, -0.02], [0.1, -0.24, 0.12, -0.02], [-0.02, -0.26, -0.02, -0.04]]],
  ],
  cart: [
    ['line', 'post', 5, [[0.5, -0.5, 1.4, -0.12]]],
    ['soft', 'card', 4, [-0.62, -0.72, -0.5, -1.1, 0, -1.3, 0.5, -1.08, 0.62, -0.72]],
    ['line', 'hair', 9, [[-0.4, -0.8, -0.28, -1.02], [-0.15, -0.8, -0.1, -1.14], [0.1, -0.82, 0.06, -1.12], [0.3, -0.8, 0.22, -1.05], [0.46, -0.8, 0.4, -0.95], [-0.28, -0.8, -0.34, -0.94]]],
    ['flat', 'soft', 4, [-0.72, -0.78, 0.68, -0.78, 0.56, -0.42, -0.6, -0.42]],
    ['line', 'hair', 11, [[-0.68, -0.66, 0.64, -0.66], [-0.64, -0.54, 0.6, -0.54], [-0.3, -0.78, -0.27, -0.42], [0.26, -0.78, 0.24, -0.42]]],
    ['soft', 'card', 4, oval(0, -0.36, 0.36)],
    ['soft', 'card', 10, oval(0, -0.36, 0.28)],
    ['line', 'hair', 7, [[-0.28, -0.36, 0.28, -0.36], [0, -0.64, 0, -0.08], [-0.2, -0.56, 0.2, -0.16], [0.2, -0.56, -0.2, -0.16]]],
    ['soft', 'ink', 9, oval(0, -0.36, 0.055)],
  ],
  hay: [
    ['soft', 'card', 4, [-0.72, 0, -0.72, 0, -0.66, -0.7, -0.36, -1.25, 0, -1.62, 0.36, -1.25, 0.66, -0.7, 0.72, 0, 0.72, 0, 0, 0.08]],
    ['soft', 'shade', 4, [0.1, 0, 0.3, -0.9, 0.15, -1.45, 0.36, -1.25, 0.66, -0.7, 0.72, 0, 0.4, 0.05]],
    ['line', 'hair', 7, [[0, -1.6, 0.02, -1.9], [0.3, -0.05, 0.36, -0.5], [0.45, -0.1, 0.5, -0.6], [0.58, -0.1, 0.58, -0.4], [0.2, -1.2, 0.32, -0.8], [0.12, -0.3, 0.16, -0.8], [0.4, -0.4, 0.42, -0.9], [0.22, -0.6, 0.24, -1]]],
    ['line', 'hair', 14, [[-0.5, -0.1, -0.5, -0.45], [-0.3, -0.05, -0.3, -0.35], [-0.42, -0.6, -0.3, -0.95], [-0.1, -0.1, -0.08, -0.4], [-0.15, -1.1, -0.06, -1.4], [0.05, -0.9, 0.08, -1.25], [0.52, -0.2, 0.55, -0.6], [-0.2, -0.55, -0.14, -0.85], [0.35, -0.1, 0.4, -0.4], [0.15, -1, 0.2, -1.3]]],
  ],
  skep: [
    ['line', 'post', 8, [[-0.3, 0, -0.3, -0.24], [0.3, 0, 0.3, -0.24]]],
    ['flat', 'soft', 7, [-0.38, -0.3, 0.38, -0.3, 0.38, -0.22, -0.38, -0.22]],
    ['soft', 'card', 6, [-0.27, -0.3, -0.27, -0.3, -0.27, -0.56, -0.1, -0.76, 0.1, -0.76, 0.27, -0.56, 0.27, -0.3, 0.27, -0.3]],
    ['line', 'hair', 11, [[-0.27, -0.4, 0, -0.37, 0.27, -0.4], [-0.25, -0.5, 0, -0.47, 0.25, -0.5], [-0.2, -0.6, 0, -0.57, 0.2, -0.6], [-0.12, -0.69, 0, -0.67, 0.12, -0.69]]],
    ['soft', 'dark', 12, oval(0, -0.33, 0.06, 0.04)],
  ],
  washing: [
    ['line', 'post', 5, [[-1.3, 0, -1.3, -1.25], [1.3, 0, 1.3, -1.25]]],
    ['line', 'hair', 5, [[-1.3, -1.2, -0.7, -1.09, 0, -1.05, 0.7, -1.09, 1.3, -1.2]]],
    ['flat', 'card', 5, [-1.08, -1.15, -0.5, -1.07, -0.46, -0.5, -0.75, -0.46, -1.02, -0.52]],
    ['line', 'hair', 12, [[-0.9, -1.1, -0.86, -0.52], [-0.68, -1.08, -0.7, -0.6]]],
    ['flat', 'card', 5, [-0.3, -1.06, -0.02, -1.05, 0.2, -0.86, 0.12, -0.78, 0.04, -0.84, 0.06, -0.44, -0.3, -0.45, -0.3, -0.84, -0.4, -0.78, -0.48, -0.88]],
    ['flat', 'red', 6, [0.34, -1.06, 0.42, -1.07, 0.43, -0.72, 0.52, -0.68, 0.5, -0.62, 0.36, -0.65]],
    ['flat', 'red', 6, [0.56, -1.08, 0.64, -1.09, 0.65, -0.74, 0.74, -0.7, 0.72, -0.64, 0.58, -0.67]],
    ['flat', 'card', 5, [0.84, -1.12, 1.2, -1.18, 1.18, -0.7, 0.86, -0.66]],
  ],
  nets: [
    ['line', 'post', 5, [[-1.1, 0, -1.02, -1.5], [0, 0, 0.04, -1.55], [1.1, 0, 1.04, -1.5]]],
    ['line', 'hair', 5, [[-1.02, -1.42, -0.5, -1.3, 0.04, -1.46, 0.55, -1.3, 1.04, -1.42], [-1.02, -1.42, -0.9, -0.5, -0.45, -0.3, 0, -0.55, 0.5, -0.28, 0.92, -0.5, 1.04, -1.42]]],
    ['line', 'hair', 8, [[-0.98, -1.1, -0.4, -1.12, 0, -1.2, 0.5, -1.1, 0.99, -1.1], [-0.94, -0.8, -0.4, -0.78, 0, -0.9, 0.5, -0.76, 0.95, -0.8], [-0.8, -1.36, -0.72, -0.44], [-0.5, -1.3, -0.45, -0.32], [-0.22, -1.36, -0.2, -0.42], [0.3, -1.38, 0.26, -0.42], [0.55, -1.3, 0.52, -0.3], [0.8, -1.35, 0.74, -0.4]]],
    ['line', 'hair', 14, [[-1, -1.26, -0.4, -1.24, 0, -1.34, 0.5, -1.22, 1, -1.26], [-0.96, -0.95, -0.4, -0.95, 0, -1.05, 0.5, -0.93, 0.97, -0.95], [-0.92, -0.64, -0.4, -0.6, 0, -0.74, 0.5, -0.58, 0.93, -0.64], [-0.9, -1.38, -0.82, -0.47], [-0.65, -1.33, -0.6, -0.38], [-0.36, -1.33, -0.33, -0.36], [-0.09, -1.42, -0.09, -0.5], [0.17, -1.42, 0.13, -0.48], [0.43, -1.34, 0.4, -0.34], [0.67, -1.33, 0.64, -0.34], [0.92, -1.38, 0.84, -0.45]]],
  ],
  // A boat on the shore, held up by a post, with its oars in it.
  boat: [
    ['line', 'post', 6, [[0.72, -0.3, 0.86, 0.02]]],
    ['flat', 'dark', 4, [-1.24, -0.82, -0.66, -0.66, 0, -0.6, 0.66, -0.62, 1.14, -0.7, 1.12, -0.56, 0.6, -0.44, 0, -0.4, -0.6, -0.48]],
    ['flat', 'card', 7, [-0.62, -0.63, -0.42, -0.61, -0.34, -0.45, -0.56, -0.48]],
    ['flat', 'card', 7, [0.14, -0.58, 0.36, -0.59, 0.42, -0.43, 0.2, -0.42]],
    ['line', 'hair', 6, [[0.06, -0.42, 1.42, -0.92], [-0.02, -0.46, 1.36, -0.99]]],
    ['flat', 'card', 7, [1.36, -0.95, 1.72, -1.08, 1.74, -1, 1.4, -0.88]],
    ['flat', 'soft', 4, [-1.24, -0.84, -0.6, -0.5, 0, -0.42, 0.6, -0.46, 1.14, -0.6, 1.08, -0.24, 0.76, -0.04, 0.2, 0.02, -0.5, 0, -0.9, -0.14, -1.12, -0.44]],
    ['line', 'hair', 9, [[-1.18, -0.68, -0.6, -0.36, 0, -0.28, 0.6, -0.31, 1.12, -0.46], [-1.1, -0.5, -0.56, -0.22, 0, -0.14, 0.58, -0.17, 1.08, -0.32]]],
    ['flat', 'shade', 7, [0.3, -0.42, 0.94, -0.5, 0.94, -0.22, 0.7, -0.05, 0.22, 0]],
  ],
  anvil: [
    ['flat', 'soft', 7, [-0.2, -0.3, 0.2, -0.3, 0.24, 0, -0.24, 0]],
    ['flat', 'ink', 6, [-0.38, -0.5, 0.26, -0.5, 0.24, -0.4, 0.12, -0.36, 0.14, -0.3, -0.12, -0.3, -0.12, -0.36, -0.24, -0.42]],
  ],
  cross: [
    ['flat', 'card', 6, [-0.3, -0.14, 0.3, -0.14, 0.36, 0, -0.36, 0]],
    ['flat', 'card', 5, [-0.07, -0.14, -0.07, -0.86, -0.28, -0.86, -0.28, -1, -0.07, -1, -0.07, -1.24, 0.07, -1.24, 0.07, -1, 0.28, -1, 0.28, -0.86, 0.07, -0.86, 0.07, -0.14]],
  ],
  grave: [
    ['soft', 'card', 8, [-0.14, 0, -0.14, 0, -0.14, -0.38, 0, -0.52, 0.14, -0.38, 0.14, 0, 0.14, 0]],
    ['line', 'hair', 15, [[0, -0.36, 0, -0.18], [-0.06, -0.3, 0.06, -0.3]]],
  ],
  // What is only found in hamlets.
  cow: [
    ['line', 'hair', 7, [[-0.6, -0.86, -0.72, -0.72, -0.69, -0.3]]],
    ['line', 'leg', 5, [[-0.5, -0.5, -0.54, -0.26, -0.5, 0], [-0.36, -0.44, -0.38, 0], [0.26, -0.44, 0.27, 0], [0.42, -0.5, 0.44, 0]]],
    ['soft', 'card', 4, [-0.62, -0.92, -0.25, -0.89, 0.2, -0.92, 0.48, -1, 0.64, -1.1, 0.8, -1.06, 0.98, -0.78, 0.9, -0.68, 0.74, -0.74, 0.62, -0.64, 0.5, -0.46, 0.1, -0.38, -0.3, -0.38, -0.56, -0.44, -0.68, -0.68]],
    ['soft', 'soft', 6, [-0.44, -0.87, -0.14, -0.88, -0.12, -0.68, -0.28, -0.6, -0.46, -0.7]],
    ['soft', 'soft', 6, [0.16, -0.9, 0.44, -0.94, 0.42, -0.66, 0.24, -0.58, 0.14, -0.72]],
    ['line', 'hair', 8, [[0.66, -1.06, 0.6, -1.2, 0.68, -1.27], [0.77, -1.05, 0.86, -1.15, 0.84, -1.25], [0.6, -1, 0.5, -0.96, 0.58, -0.9], [-0.3, -0.38, -0.27, -0.3, -0.16, -0.3, -0.12, -0.38]]],
  ],
  duck: [
    ['soft', 'card', 8, [-0.26, -0.17, -0.1, -0.14, 0.04, -0.16, 0.07, -0.27, 0.15, -0.31, 0.21, -0.25, 0.3, -0.22, 0.2, -0.19, 0.18, -0.06, 0.08, 0.01, -0.12, 0.01, -0.2, -0.06]],
    ['line', 'hair', 12, [[-0.14, -0.1, 0, -0.06, 0.08, -0.1], [-0.36, 0.05, 0.3, 0.05], [-0.2, 0.1, 0.44, 0.1]]],
  ],
  table: [
    ['line', 'post', 6, [[-0.62, -0.46, -0.78, 0], [-0.74, -0.46, -0.58, 0], [0.72, -0.46, 0.56, 0], [0.6, -0.46, 0.76, 0]]],
    ['flat', 'card', 5, [-0.92, -0.5, -0.76, -0.72, 0.98, -0.72, 0.84, -0.5]],
    ['flat', 'soft', 5, [-0.92, -0.5, 0.84, -0.5, 0.84, -0.43, -0.92, -0.43]],
    ['soft', 'soft', 9, [-0.5, -0.56, -0.28, -0.56, -0.25, -0.74, -0.34, -0.9, -0.44, -0.9, -0.53, -0.74]],
    ['flat', 'card', 10, [-0.12, -0.58, 0, -0.58, 0, -0.73, -0.12, -0.73]],
    ['flat', 'card', 10, [0.5, -0.55, 0.62, -0.55, 0.62, -0.7, 0.5, -0.7]],
    ['soft', 'red', 10, [0.12, -0.56, 0.4, -0.56, 0.38, -0.68, 0.14, -0.68]],
    ['line', 'post', 7, [[-0.64, 0.04, -0.64, 0.2], [0.58, 0.04, 0.58, 0.2]]],
    ['flat', 'soft', 6, [-0.82, -0.04, 0.76, -0.04, 0.76, 0.05, -0.82, 0.05]],
  ],
  casks: [
    ...[[-0.32, -0.26], [0.26, -0.26], [-0.03, -0.72]].flatMap(([a, b]) => [
      ['soft', 'soft', 6, [a - 0.08, b - 0.27, a + 0.18, b - 0.4, a + 0.46, b - 0.38, a + 0.56, b - 0.16, a + 0.44, b + 0.08, a + 0.08, b + 0.27, a - 0.2, b]],
      ['line', 'hair', 13, [[a + 0.16, b - 0.38, a + 0.34, b - 0.14, a + 0.2, b + 0.2], [a + 0.32, b - 0.39, a + 0.48, b - 0.14, a + 0.36, b + 0.12]]],
      ['soft', 'card', 6, oval(a, b, 0.24)],
      ['soft', '', 12, oval(a, b, 0.18)],
      ['line', 'hair', 15, [[a - 0.06, b - 0.16, a - 0.06, b + 0.16], [a + 0.06, b - 0.16, a + 0.06, b + 0.16]]],
    ]),
  ],
  wheel: [
    ['soft', 'soft', 5, oval(0.05, -0.41, 0.37, 0.41)],
    ['soft', 'card', 5, oval(0, -0.41, 0.36, 0.41)],
    ['soft', 'card', 9, oval(0, -0.41, 0.28, 0.32)],
    ['line', 'hair', 7, [0, 1, 2, 3, 4].map((i) => [0.28 * Math.cos(i * 0.628 + 0.2), -0.41 + 0.32 * Math.sin(i * 0.628 + 0.2), -0.28 * Math.cos(i * 0.628 + 0.2), -0.41 - 0.32 * Math.sin(i * 0.628 + 0.2)])],
    ['soft', 'ink', 9, oval(0, -0.41, 0.06, 0.07)],
  ],
  // A cart that has one of its wheels so far, and no boards.
  frame: [
    ['line', 'post', 5, [[0.6, -0.58, 1.5, -0.06], [0.5, -0.5, 1.3, 0]]],
    ['line', 'post', 5, [[-0.6, -0.5, -0.76, 0], [-0.68, -0.5, -0.5, 0]]],
    ['line', 'post', 6, [[-0.66, -0.62, -0.74, -1.12], [-0.34, -0.62, -0.38, -1.12], [-0.02, -0.62, -0.03, -1.12], [0.3, -0.62, 0.32, -1.12], [0.62, -0.62, 0.7, -1.12]]],
    ['flat', 'card', 6, [-0.82, -1.06, 0.38, -1.06, 0.38, -0.95, -0.82, -0.95]],
    ['flat', 'soft', 4, [-0.78, -0.66, 0.72, -0.66, 0.72, -0.5, -0.78, -0.5]],
    ['soft', 'card', 4, oval(0.3, -0.36, 0.36)],
    ['soft', 'card', 10, oval(0.3, -0.36, 0.28)],
    ['line', 'hair', 7, [[0.02, -0.36, 0.58, -0.36], [0.3, -0.64, 0.3, -0.08], [0.1, -0.56, 0.5, -0.16], [0.5, -0.56, 0.1, -0.16]]],
    ['soft', 'ink', 9, oval(0.3, -0.36, 0.055)],
  ],
  sawbuck: [
    ['line', 'post', 6, [[-0.5, 0, -0.16, -0.72], [-0.1, 0, -0.46, -0.72], [0.18, 0, 0.5, -0.72], [0.56, 0, 0.2, -0.72], [-0.3, -0.34, 0.36, -0.34]]],
    ['flat', 'card', 5, [-0.84, -0.66, 0.78, -0.68, 0.8, -0.46, -0.82, -0.42]],
    ['soft', 'card', 8, oval(-0.83, -0.54, 0.08, 0.12)],
    ['line', 'hair', 13, [[-0.6, -0.6, -0.1, -0.61], [-0.4, -0.5, 0.02, -0.52], [0.3, -0.61, 0.7, -0.62], [0.2, -0.53, 0.62, -0.54]]],
    ['line', 'hair', 7, [[0.1, -1.12, 0.1, -0.4], [0.04, -1.1, 0.34, -1.06], [0.3, -1.08, 0.26, -0.52], [0.1, -0.46, 0.32, -0.54]]],
  ],
  // Firewood under a roof of its own.
  stack: [
    ['flat', 'shade', 5, [-0.74, 0, -0.74, -0.86, 0.74, -0.86, 0.74, 0]],
    ...Array.from({ length: 32 }, (_, i) => ['soft', 'card', 7, oval(-0.64 + (i % 8) * 0.183 + 0.03 * Math.sin(i * 7), -0.1 - (i >> 3) * 0.19 + 0.02 * Math.sin(i * 5), 0.088, 0.085)]),
    ['line', 'post', 5, [[-0.78, 0, -0.78, -0.96], [0.78, 0, 0.78, -0.96]]],
    ['flat', 'red', 4, [-0.98, -0.84, -0.8, -1.2, 0.84, -1.2, 1, -0.84]],
    ['line', 'hair', 10, [[-0.92, -0.96, 0.94, -0.96], [-0.86, -1.08, 0.89, -1.08], [-0.6, -0.84, -0.56, -0.96], [-0.2, -0.84, -0.19, -0.96], [0.3, -0.84, 0.29, -0.96], [0.7, -0.84, 0.67, -0.96], [-0.4, -0.96, -0.37, -1.08], [0.06, -0.96, 0.05, -1.08], [0.5, -0.96, 0.47, -1.08], [-0.62, -1.08, -0.57, -1.2], [-0.14, -1.08, -0.13, -1.2], [0.3, -1.08, 0.28, -1.2]]],
  ],
  trunk: [
    ['line', 'post', 6, [[0.34, -0.3, 0.5, -0.56], [-0.24, -0.3, -0.36, -0.5]]],
    ['flat', 'card', 5, [-1.12, -0.34, 1.1, -0.27, 1.12, -0.03, -1.1, 0.04]],
    ['soft', 'card', 7, oval(-1.11, -0.15, 0.1, 0.19)],
    ['soft', '', 13, oval(-1.11, -0.15, 0.05, 0.1)],
    ['line', 'hair', 9, [[-0.9, -0.24, -0.4, -0.23], [-0.7, -0.12, -0.1, -0.12], [-0.3, -0.2, 0.2, -0.2], [0.1, -0.1, 0.7, -0.1], [0.5, -0.2, 0.98, -0.2], [-0.95, -0.05, -0.5, -0.04]]],
  ],
  stump: [
    ['flat', 'card', 7, [-0.19, -0.28, 0.19, -0.28, 0.2, -0.1, 0.32, 0.02, 0.12, -0.02, 0, 0.06, -0.12, -0.02, -0.32, 0.03, -0.2, -0.1]],
    ['soft', 'card', 7, oval(0, -0.28, 0.19, 0.07)],
    ['line', 'hair', 13, [[-0.08, -0.2, -0.1, -0.06], [0.06, -0.2, 0.08, -0.04], [-0.06, -0.28, 0.02, -0.25, 0.07, -0.29]]],
  ],
  grindstone: [
    ['line', 'post', 6, [[0.36, 0, 0.1, -0.5], [-0.14, 0, 0.1, -0.5]]],
    ['soft', 'soft', 6, oval(0.06, -0.5, 0.3, 0.31)],
    ['soft', 'card', 6, oval(0, -0.49, 0.29, 0.31)],
    ['soft', '', 12, oval(0, -0.49, 0.2, 0.22)],
    ['line', 'post', 6, [[-0.4, 0, -0.04, -0.5], [0.14, 0, -0.04, -0.5], [-0.34, -0.1, 0.34, -0.1]]],
    ['line', 'hair', 8, [[-0.04, -0.49, -0.34, -0.56, -0.34, -0.7]]],
  ],
  millstone: [
    ['soft', 'soft', 5, oval(0.1, -0.43, 0.42, 0.43)],
    ['soft', 'card', 5, oval(0, -0.42, 0.4, 0.42)],
    ['soft', 'dark', 8, oval(0, -0.42, 0.08, 0.09)],
    ['line', 'hair', 11, [0, 1, 2, 3, 4, 5, 6].map((i) => [0.14 * Math.cos(i * 0.9), -0.42 + 0.14 * Math.sin(i * 0.9), 0.36 * Math.cos(i * 0.9 + 0.25), -0.42 + 0.38 * Math.sin(i * 0.9 + 0.25)])],
  ],
  // A boat that lies with its keel up.
  keel: [
    ['flat', 'dark', 6, [-0.9, 0, -0.5, -0.1, 0.5, -0.1, 0.9, 0]],
    ['flat', 'soft', 4, [-1.26, 0, -1.16, -0.24, -0.9, -0.44, -0.5, -0.58, 0, -0.64, 0.5, -0.6, 0.94, -0.5, 1.16, 0, 0.6, -0.08, 0, -0.1, -0.7, -0.07]],
    ['flat', 'shade', 6, [0.3, -0.6, 0.86, -0.43, 1.08, -0.04, 0.5, -0.07]],
    ['line', 'post', 6, [[-1.2, -0.16, -0.92, -0.44, -0.5, -0.59, 0, -0.65, 0.5, -0.61, 0.96, -0.5]]],
    ['line', 'hair', 8, [[-1.22, -0.08, -0.7, -0.22, 0, -0.27, 0.6, -0.24, 1.1, -0.13], [-1.18, -0.18, -0.66, -0.35, 0, -0.42, 0.56, -0.39, 1.04, -0.27], [-1.06, -0.3, -0.6, -0.47, 0, -0.54, 0.54, -0.51, 0.98, -0.4]]],
    ['line', 'hair', 13, [[-0.3, -0.27, -0.31, -0.41], [0.24, -0.13, 0.25, -0.26], [0.5, -0.4, 0.52, -0.51], [-0.62, -0.1, -0.64, -0.21]]],
  ],
  // Fish that hang up to dry.
  rack: [
    ['line', 'post', 5, [[-0.86, 0, -0.78, -1.36], [0.86, 0, 0.78, -1.36], [-0.92, -1.26, 0.92, -1.26], [-0.9, -0.7, 0.9, -0.7]]],
    ...Array.from({ length: 11 }, (_, i) => [-0.62 + (i % 6) * 0.25 + (i > 5 ? 0.12 : 0), i > 5 ? -0.68 : -1.24])
      .map(([a, b]) => ['soft', 'card', 7, [a, b, a + 0.08, b + 0.14, a + 0.05, b + 0.3, a + 0.1, b + 0.42, a, b + 0.37, a - 0.1, b + 0.42, a - 0.05, b + 0.3, a - 0.08, b + 0.14]]),
  ],
  baskets: [
    ...[[-0.3, 0, 1], [0.26, 0.06, 0.85]].flatMap(([a, b, k]) => [
      ['soft', 'soft', 6, [[-0.3, -0.36], [0, -0.33], [0.3, -0.36], [0.24, -0.02], [0, 0.04], [-0.24, -0.02]].flatMap(([u, v]) => [a + u * k, b + v * k])],
      ['soft', 'card', 7, oval(a, b - 0.37 * k, 0.28 * k, 0.1 * k)],
      ['line', 'hair', 13, [[-0.28, -0.26, 0, -0.21, 0.28, -0.26], [-0.26, -0.14, 0, -0.09, 0.26, -0.14], [-0.14, -0.3, -0.12, 0], [0, -0.28, 0, 0.02], [0.14, -0.3, 0.12, 0]].map((l) => l.map((v, n) => (n % 2 ? b : a) + v * k))],
      ['soft', 'red', 11, oval(a - 0.08 * k, b - 0.41 * k, 0.07 * k)],
      ['soft', 'red', 11, oval(a + 0.07 * k, b - 0.42 * k, 0.07 * k)],
    ]),
  ],
  scarecrow: [
    ['line', 'post', 5, [[0, 0, 0, -1.2]]],
    ['line', 'hair', 7, [[-0.48, -0.9, -0.64, -0.84], [-0.48, -0.88, -0.62, -0.76], [0.5, -0.96, 0.66, -0.98], [0.5, -0.93, 0.64, -0.86]]],
    ['flat', 'soft', 5, [-0.5, -1, -0.1, -1.03, 0.5, -1.05, 0.52, -0.86, 0.17, -0.78, 0.22, -0.36, 0.1, -0.44, 0.02, -0.32, -0.08, -0.43, -0.2, -0.34, -0.15, -0.76, -0.5, -0.8]],
    ['soft', 'card', 5, oval(0, -1.17, 0.11, 0.12)],
    ['soft', 'red', 5, [-0.26, -1.22, -0.1, -1.27, -0.06, -1.46, 0.1, -1.42, 0.12, -1.27, 0.26, -1.24, 0, -1.21]],
    ['line', 'hair', 13, [[-0.16, -0.66, 0.16, -0.64], [0.02, -1, 0.02, -0.66], [-0.05, -1.18, -0.03, -1.18], [0.04, -1.18, 0.06, -1.18]]],
  ],
  oven: [
    ['flat', 'card', 5, [0.12, -0.8, 0.12, -1.2, 0.38, -1.2, 0.38, -0.7]],
    ['soft', 'card', 4, [-0.66, 0.02, -0.66, 0.02, -0.64, -0.46, -0.38, -0.82, 0.02, -0.94, 0.4, -0.8, 0.62, -0.44, 0.64, 0.02, 0.64, 0.02]],
    ['soft', 'shade', 4, [0.2, 0, 0.4, -0.5, 0.16, -0.9, 0.42, -0.78, 0.62, -0.44, 0.64, 0.02]],
    ['soft', 'dark', 5, [-0.34, -0.16, -0.34, -0.16, -0.34, -0.42, -0.1, -0.58, 0.14, -0.42, 0.14, -0.16, 0.14, -0.16]],
    ['line', 'hair', 10, [[-0.44, -0.16, -0.44, -0.46, -0.1, -0.69, 0.24, -0.46, 0.24, -0.16], [-0.3, -0.5, -0.36, -0.58], [-0.1, -0.58, -0.1, -0.69], [0.1, -0.5, 0.16, -0.58], [-0.34, -0.32, -0.44, -0.34], [0.14, -0.32, 0.24, -0.34], [0.3, -0.24, 0.5, -0.24], [0.36, -0.1, 0.56, -0.1], [0.34, -0.5, 0.5, -0.46]]],
    ['flat', 'card', 6, [-0.46, -0.16, 0.26, -0.16, 0.26, -0.06, -0.46, -0.06]],
  ],
  // Bees that are kept out of the rain.
  shelter: [
    ['flat', 'shade', 5, [-0.94, -1.1, 0.94, -1.1, 0.94, -0.32, -0.94, -0.32]],
    ...[-0.6, 0, 0.6].flatMap((a) => [
      ['soft', 'card', 6, [-0.25, -0.36, -0.25, -0.36, -0.25, -0.62, -0.09, -0.82, 0.09, -0.82, 0.25, -0.62, 0.25, -0.36, 0.25, -0.36].map((v, n) => v + (n % 2 ? 0 : a))],
      ['line', 'hair', 11, [[a - 0.25, -0.47, a, -0.44, a + 0.25, -0.47], [a - 0.23, -0.57, a, -0.54, a + 0.23, -0.57], [a - 0.18, -0.67, a, -0.64, a + 0.18, -0.67]]],
      ['soft', 'dark', 12, oval(a, -0.39, 0.055, 0.04)],
    ]),
    ['flat', 'soft', 5, [-1.02, -0.36, 1.02, -0.36, 1.02, -0.26, -1.02, -0.26]],
    ['line', 'post', 5, [[-0.94, 0, -0.94, -1.14], [0.94, 0, 0.94, -1.14]]],
    ['flat', 'red', 4, [-1.18, -1.04, -0.94, -1.46, 0.98, -1.46, 1.2, -1.04]],
    ['line', 'hair', 9, [[-1.1, -1.18, 1.12, -1.18], [-1.02, -1.32, 1.05, -1.32], [-0.7, -1.04, -0.67, -1.18], [-0.2, -1.04, -0.2, -1.18], [0.4, -1.04, 0.38, -1.18], [0.86, -1.04, 0.82, -1.18], [-0.45, -1.18, -0.42, -1.32], [0.1, -1.18, 0.1, -1.32], [0.62, -1.18, 0.59, -1.32], [-0.66, -1.32, -0.6, -1.46], [0.3, -1.32, 0.29, -1.46]]],
  ],
  // Where a shepherd sleeps in summer.
  wagon: [
    ['flat', 'card', 4, [-0.8, -0.42, -0.8, -1.2, 0.8, -1.2, 0.8, -0.42]],
    ['line', 'hair', 10, [[-0.6, -0.42, -0.6, -1.2], [0.16, -0.42, 0.16, -1.2], [0.32, -0.42, 0.32, -0.6], [0.5, -0.42, 0.5, -0.6], [0.66, -0.42, 0.66, -1.2], [0.24, -1, 0.24, -1.2]]],
    ['flat', 'soft', 6, [-0.5, -0.42, -0.5, -1.08, -0.08, -1.08, -0.08, -0.42]],
    ['flat', 'dark', 7, [0.28, -0.64, 0.28, -0.96, 0.58, -0.96, 0.58, -0.64]],
    ['soft', 'red', 4, [-0.98, -1.16, -0.98, -1.16, -0.56, -1.5, 0, -1.6, 0.56, -1.5, 0.98, -1.16, 0.98, -1.16]],
    ['line', 'hair', 10, [[-0.5, -1.18, -0.3, -1.54], [0, -1.18, 0, -1.58], [0.5, -1.18, 0.3, -1.54]]],
    ...[-0.52, 0.52].flatMap((a) => [['soft', 'card', 5, oval(a, -0.26, 0.26)], ['line', 'hair', 9, [[a - 0.2, -0.26, a + 0.2, -0.26], [a, -0.46, a, -0.06]]]]),
    ['flat', 'card', 8, [-0.42, 0.06, -0.42, -0.12, -0.16, -0.12, -0.16, 0.06]],
    ['line', 'post', 6, [[0.8, -0.44, 1.3, -0.02]]],
  ],
  bell: [
    ['line', 'post', 5, [[-0.38, 0, -0.38, -1.44], [0.38, 0, 0.38, -1.44], [-0.38, -1.3, 0.38, -1.3], [-0.38, -0.44, -0.64, 0], [0.38, -0.44, 0.64, 0], [-0.38, -0.3, 0.38, -0.3]]],
    ['line', 'hair', 9, [[0, -0.84, 0, -0.72], [0.02, -0.78, 0.1, -0.1]]],
    ['soft', 'soft', 5, [-0.07, -1.28, 0.07, -1.28, 0.13, -1.06, 0.24, -0.86, 0, -0.82, -0.24, -0.86, -0.13, -1.06]],
    ['flat', 'red', 4, [-0.7, -1.38, 0, -1.94, 0.7, -1.38]],
    ['line', 'hair', 10, [[-0.52, -1.52, 0.52, -1.52], [-0.33, -1.67, 0.33, -1.67], [-0.3, -1.38, -0.28, -1.52], [0.2, -1.38, 0.19, -1.52], [0, -1.52, 0, -1.67]]],
  ],
  maypole: [
    ['line', 'hair', 5, [[0, -3.3, -0.8, -2.2, -1.35, -0.7], [0, -3.3, 0.76, -2.2, 1.3, -0.7], [0, -3.3, -0.34, -2, -0.55, -0.62], [0, -3.3, 0.36, -2, 0.62, -0.62]]],
    ['line', 'post', 4, [[0, 0.02, 0, -3.6]]],
    ['soft', '', 4, oval(0, -2.86, 0.5, 0.15)],
    ['soft', '', 7, oval(0, -2.86, 0.42, 0.1)],
    ['line', 'hair', 7, [[-0.5, -2.86, 0, -3.3, 0.5, -2.86], [-0.24, -2.76, 0, -3.3, 0.24, -2.76]]],
    ...[-0.44, -0.22, 0, 0.22, 0.44].map((a) => ['soft', 'red', 8, oval(a, -2.86 + 0.14 * Math.sqrt(1 - (a / 0.5) ** 2), 0.07)]),
    ['flat', 'red', 5, [0, -3.6, 0.52, -3.52, 0.34, -3.44, 0.5, -3.34, 0, -3.34]],
  ],
  plough: [
    ['line', 'post', 5, [[-0.95, -0.72, -0.42, -0.24, 0.7, -0.3], [-0.9, -0.5, -0.38, -0.16]]],
    ['flat', 'soft', 6, [-0.42, -0.3, 0, -0.26, 0.24, 0.02, -0.16, 0.02]],
    ['line', 'post', 7, [[0.22, -0.28, 0.3, 0]]],
    ['soft', 'card', 6, oval(0.66, -0.2, 0.2)],
    ['line', 'hair', 9, [[0.46, -0.2, 0.86, -0.2], [0.66, -0.4, 0.66, 0], [0.7, -0.32, 1.1, -0.34]]],
  ],
  // A well whose bucket hangs from a long pole.
  sweep: [
    ['line', 'post', 4, [[1, 0, 0.98, -1.36], [0.98, -1.18, 1.1, -1.44]]],
    ['line', 'post', 4, [[0, -2, 1.9, -0.78]]],
    ['soft', 'soft', 5, [1.7, -0.96, 1.94, -0.88, 1.98, -0.6, 1.8, -0.54, 1.68, -0.7]],
    ['line', 'hair', 5, [[0, -2, 0, -0.76]]],
    ['flat', 'card', 3, [-0.46, -0.44, -0.46, -0.06, -0.28, 0.06, 0, 0.1, 0.28, 0.06, 0.46, -0.06, 0.46, -0.44]],
    ['flat', 'shade', 3, [0.15, -0.34, 0.46, -0.42, 0.46, -0.06, 0.28, 0.06, 0.12, 0.09]],
    ['soft', 'dark', 4, oval(0, -0.44, 0.37, 0.13)],
    ['line', 'hair', 9, [[-0.46, -0.24, -0.2, -0.12, 0.1, -0.1, 0.46, -0.24], [-0.3, -0.3, -0.3, -0.16], [-0.04, -0.26, -0.04, -0.11], [0.24, -0.28, 0.24, -0.15], [-0.18, -0.12, -0.18, 0.07], [0.12, -0.1, 0.12, 0.08]]],
    ['flat', 'soft', 7, [-0.1, -0.8, 0.1, -0.8, 0.07, -0.58, -0.07, -0.58]],
  ],
  // A cross on steps.
  column: [
    ['flat', 'card', 5, [-0.62, 0.06, 0.62, 0.06, 0.62, -0.12, -0.62, -0.12]],
    ['flat', 'card', 5, [-0.44, -0.12, 0.44, -0.12, 0.44, -0.3, -0.44, -0.3]],
    ['flat', 'card', 5, [-0.27, -0.3, 0.27, -0.3, 0.27, -0.48, -0.27, -0.48]],
    ['flat', 'card', 5, [-0.1, -0.48, 0.1, -0.48, 0.07, -1.58, -0.07, -1.58]],
    ['flat', 'shade', 6, [0.01, -0.48, 0.1, -0.48, 0.07, -1.58, 0.01, -1.58]],
    ['flat', 'card', 5, [-0.17, -1.58, 0.17, -1.58, 0.13, -1.72, -0.13, -1.72]],
    ['flat', 'card', 5, [-0.05, -1.72, -0.05, -1.9, -0.2, -1.9, -0.2, -2, -0.05, -2, -0.05, -2.18, 0.05, -2.18, 0.05, -2, 0.2, -2, 0.2, -1.9, 0.05, -1.9, 0.05, -1.72]],
  ],
  shrine: [
    ['flat', 'card', 5, [-0.2, 0, -0.16, -0.86, 0.16, -0.86, 0.2, 0]],
    ['flat', 'card', 5, [-0.26, -0.84, -0.26, -1.34, 0.26, -1.34, 0.26, -0.84]],
    ['soft', 'dark', 7, [-0.14, -0.9, -0.14, -0.9, -0.14, -1.14, 0, -1.28, 0.14, -1.14, 0.14, -0.9, 0.14, -0.9]],
    ['flat', 'red', 4, [-0.4, -1.28, 0, -1.66, 0.4, -1.28]],
    ['line', 'hair', 6, [[0, -1.66, 0, -1.94], [-0.09, -1.84, 0.09, -1.84]]],
    ['line', 'hair', 11, [[-0.18, -0.4, 0.18, -0.4], [0.04, -0.4, 0.04, -0.64], [-0.17, -0.64, 0.17, -0.64], [-0.06, -0.2, -0.06, -0.4], [-0.19, -0.2, 0.19, -0.2]]],
  ],
  // The back of an open shed, once with a hearth, and the roof that goes before it.
  hearth: [
    ['flat', 'shade', 4, [-1.1, 0.4, -1.1, -1.3, 1.1, -1.3, 1.1, 0.4]],
    ['line', 'post', 5, [[-1.08, 0.1, -1.08, -1.3], [1.08, 0.1, 1.08, -1.3]]],
    ['flat', 'card', 4, [-0.92, 0.05, -0.92, -0.58, -0.72, -1.05, -0.72, -1.72, -0.3, -1.72, -0.3, -1.05, -0.1, -0.58, -0.1, 0.05]],
    ['flat', 'dark', 6, [-0.8, -0.6, -0.68, -0.84, -0.34, -0.84, -0.22, -0.6]],
    ['line', 'hair', 10, [[-0.92, -0.58, -0.1, -0.58], [-0.92, -0.28, -0.1, -0.28], [-0.6, -0.28, -0.6, -0.58], [-0.34, -0.28, -0.34, -0.58], [-0.74, 0.05, -0.74, -0.28], [-0.44, 0.05, -0.44, -0.28], [-0.72, -1.54, -0.3, -1.54], [-0.5, -1.54, -0.5, -1.72]]],
  ],
  rear: [
    ['flat', 'shade', 4, [-1.1, 0.4, -1.1, -1.3, 1.1, -1.3, 1.1, 0.4]],
    ['line', 'post', 5, [[-1.08, 0.1, -1.08, -1.3], [1.08, 0.1, 1.08, -1.3]]],
    ['flat', 'card', 6, [0.3, 0.1, 0.52, -1.2, 0.66, -1.2, 0.46, 0.1]],
    ['flat', 'card', 6, [0.5, 0.12, 0.7, -1.1, 0.84, -1.1, 0.66, 0.12]],
    ['line', 'hair', 11, [[0.44, -0.1, 0.56, -0.9], [0.64, -0.1, 0.74, -0.8]]],
  ],
  canopy: [
    ['line', 'post', 4, [[-1.28, 0, -1.28, -1.25], [1.28, 0, 1.28, -1.25]]],
    ['line', 'post', 6, [[-1.28, -0.86, -0.92, -1.2], [1.28, -0.86, 0.92, -1.2]]],
    ['flat', 'red', 4, [-1.5, -1.14, -1.2, -1.86, 1.2, -1.86, 1.5, -1.14]],
    ['line', 'hair', 9, [[-1.43, -1.32, 1.43, -1.32], [-1.35, -1.5, 1.35, -1.5], [-1.28, -1.68, 1.28, -1.68], ...Array.from({ length: 22 }, (_, i) => [-1.26 + (i % 6) * 0.48 + (i > 5 && i < 12 ? 0.22 : 0), -1.14 - Math.floor(i / 6) * 0.18]).map(([a, b]) => [a, b, a * 0.96, b - 0.18])]],
  ],
  plank: [
    ['flat', 'card', 5, [-0.42, 0.44, -0.14, -0.5, 0.42, -0.5, 0.2, 0.44]],
    ['line', 'hair', 9, [0, 1, 2, 3, 4, 5].map((i) => [-0.4 + i * 0.046, 0.32 - i * 0.15, 0.22 + i * 0.036, 0.32 - i * 0.15])],
  ],
  // Nine pins and a ball.
  pins: [
    ...[[-0.3, -0.3], [-0.06, -0.3], [0.18, -0.3], [0.42, -0.3], [-0.18, -0.16], [0.06, -0.16], [0.3, -0.16], [-0.06, -0.02], [0.18, -0.02]].map(([a, b]) => ['soft', 'card', 9, [a - 0.05, b, a - 0.06, b - 0.14, a - 0.03, b - 0.22, a, b - 0.3, a + 0.03, b - 0.22, a + 0.06, b - 0.14, a + 0.05, b]]),
    ['soft', 'soft', 9, oval(-0.9, -0.02, 0.1)],
  ],
  nest: [
    ['line', 'hair', 6, [[0.02, -0.1, 0.02, -0.34], [0.1, -0.1, 0.09, -0.32]]],
    ['soft', 'card', 6, [-0.2, -0.36, -0.02, -0.3, 0.2, -0.34, 0.26, -0.48, 0.2, -0.62, 0.28, -0.68, 0.5, -0.56, 0.26, -0.58, 0.16, -0.5, 0, -0.5, -0.12, -0.44]],
    ['soft', 'ink', 9, [-0.26, -0.38, -0.02, -0.34, 0, -0.42, -0.12, -0.44]],
    ['soft', 'soft', 5, [-0.4, -0.12, -0.36, 0.06, 0.4, 0.06, 0.44, -0.12, 0.2, -0.16, -0.2, -0.16]],
    ['line', 'hair', 10, [[-0.46, -0.08, 0.3, -0.02], [-0.34, 0.02, 0.48, -0.1], [-0.4, -0.02, 0.1, -0.12], [-0.1, 0.04, 0.44, -0.02]]],
  ],
};

// What they are made of, part by part. It shows up close.
const MADE = {
  well: { 0: 'stone', 8: 'pale' }, stall: { 1: 'pale', 2: 'linen', 8: 'russet', 9: 'stone', 10: 'tan', 12: 'linen' }, barrel: { 0: 'pale', 2: 'cut' }, bench: { 1: 'pale' }, trough: { 0: 'pale' }, block: { 0: 'pale', 1: 'cut', 3: 'steel' },
  cart: { 1: 'corn', 3: 'pale', 5: 'pale', 6: 'cut' }, hay: { 0: 'corn' }, skep: { 1: 'pale', 2: 'corn' }, washing: { 2: 'linen', 4: 'linen', 7: 'linen' }, boat: { 2: 'cut', 3: 'cut', 5: 'cut', 6: 'pale' }, anvil: { 0: 'pale' }, cross: { 0: 'stone', 1: 'stone' }, grave: { 0: 'stone' },
  table: { 1: 'pale', 2: 'pale', 3: 'copper', 4: 'steel', 5: 'steel', 8: 'pale' }, casks: { 0: 'pale', 2: 'cut', 5: 'pale', 7: 'cut', 10: 'pale', 12: 'cut' }, wheel: { 0: 'pale', 1: 'pale', 2: 'cut' }, frame: { 3: 'cut', 4: 'pale', 5: 'pale', 6: 'cut' }, sawbuck: { 1: 'pale', 2: 'cut' }, trunk: { 1: 'pale', 2: 'cut' }, stump: { 0: 'pale', 1: 'cut' },
  grindstone: { 1: 'stone', 2: 'stone' }, millstone: { 0: 'stone', 1: 'stone' }, keel: { 1: 'pale' }, scarecrow: { 2: 'woad', 3: 'flax' }, oven: { 0: 'stone', 1: 'stone', 5: 'stone' }, shelter: { 1: 'corn', 4: 'corn', 7: 'corn', 10: 'pale' }, wagon: { 0: 'pale', 2: 'cut', 6: 'pale', 8: 'pale', 10: 'cut' },
  bell: { 2: 'corn' }, plough: { 1: 'steel', 3: 'pale' }, sweep: { 2: 'stone', 4: 'stone', 8: 'pale' }, column: { 0: 'stone', 1: 'stone', 2: 'stone', 3: 'stone', 5: 'stone', 6: 'stone' }, shrine: { 0: 'stone', 1: 'stone' }, hearth: { 2: 'stone' }, rear: { 2: 'cut', 3: 'cut' }, plank: { 0: 'cut' }, nest: { 1: 'linen', 3: 'pale' },
};
for (const [name, list] of Object.entries(MADE)) for (const [i, of] of Object.entries(list)) THINGS[name][i][4] = of;
for (const part of [...THINGS.logs, ...THINGS.stack, ...THINGS.pins]) if (part[1] === 'card') part[4] = 'cut';
for (const part of THINGS.rack) if (part[1] === 'card') part[4] = 'grey';
for (const part of [...THINGS.sacks, ...THINGS.baskets]) if (part[1] !== 'red' && part[0] !== 'line') part[4] = THINGS.sacks.includes(part) ? 'flax' : part[1] === 'card' ? 'cut' : 'pale';
// The young ones look like the old ones from afar.
const YOUNG = { foal: 'horse', calf: 'cow', lamb: 'sheep' };
for (const [name, kind] of Object.entries(YOUNG)) THINGS[name] = Object.assign([...THINGS[kind]], { full: YARD[name] ?? YARD[kind] });
for (const [name, draw] of Object.entries({ ...YARD, scarecrow })) THINGS[name].full = draw;

// Some stalls sell bread and pots under plain cloth.
THINGS.booth = THINGS.stall.map(([how, color, ...rest]) => [how, color === 'red' ? 'soft' : color, ...rest]);

// Boards that hang over a door: a boot, a key, a horseshoe, a mug, a fish, a star and a wheel.
const SIGNS = [
  [['flat', 'ink', 12, [-0.09, -0.15, 0.03, -0.15, 0.04, -0.01, 0.15, 0.06, 0.15, 0.13, -0.09, 0.13]]],
  [['line', 'hair', 12, [[-0.02, 0, 0.15, 0, 0.15, 0.08], [0.09, 0, 0.09, 0.06]]], ['soft', '', 12, oval(-0.09, 0, 0.065)]],
  [['line', 'post', 12, [[-0.07, 0.12, -0.11, 0, -0.07, -0.1, 0.07, -0.1, 0.11, 0, 0.07, 0.12]]]],
  [['flat', 'ink', 12, [-0.1, -0.09, 0.05, -0.09, 0.04, 0.12, -0.09, 0.12]], ['line', 'hair', 12, [[0.05, -0.05, 0.12, -0.03, 0.11, 0.05, 0.04, 0.07]]]],
  [['flat', 'ink', 12, [-0.15, 0, -0.04, -0.08, 0.07, -0.01, 0.15, -0.08, 0.15, 0.08, 0.07, 0.01, -0.04, 0.08]]],
  [['flat', 'ink', 12, [0, -0.15, 0.04, -0.04, 0.15, -0.04, 0.06, 0.03, 0.1, 0.14, 0, 0.08, -0.1, 0.14, -0.06, 0.03, -0.15, -0.04, -0.04, -0.04]]],
  [['soft', '', 12, oval(0, 0, 0.14)], ['line', 'hair', 12, [[-0.14, 0, 0.14, 0], [0, -0.14, 0, 0.14], [-0.1, -0.1, 0.1, 0.1], [0.1, -0.1, -0.1, 0.1]]]],
];
const board = SIGNS.map((parts, i) => [
  ['line', 'hair', 6, [[0, 0, 0.62, 0], [0, 0.3, 0.3, 0], [0.3, 0, 0.3, 0.1], [0.5, 0, 0.5, 0.1]]],
  i % 2 ? ['flat', 'card', 5, [0.17, 0.09, 0.63, 0.09, 0.63, 0.53, 0.17, 0.53]] : ['soft', 'card', 5, oval(0.4, 0.31, 0.24)],
  ...parts.map(([how, color, from, line]) => {
    const moved = (l) => l.map((v, j) => v + (j % 2 ? 0.31 : 0.4));
    return [how, color, from, how === 'line' ? line.map(moved) : moved(line)];
  }),
]);
const sign = (what) => board[what];

// Draws one of the small things.
function put(ctx, parts, x, y, pal, eye, { size = 1, turn = 1, shadow = 0, high = 0, seed = 1 } = {}) {
  if (!eye.near(x, y, Math.max(2.6, high + 0.2) * size)) return;
  let [way, u, v] = [turn, x, y];
  const run = (line, close) => {
    ctx.moveTo(u + line[0] * size * way, v + line[1] * size);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(u + line[i] * size * way, v + line[i + 1] * size);
    if (close) ctx.closePath();
  };
  // Runs halfway between the points, so the line is soft.
  const soft = (line) => {
    const n = line.length;
    for (let i = 0; i <= n; i += 2) {
      const [a, b, c, d] = [u + line[i % n] * size * way, v + line[(i + 1) % n] * size, u + line[(i + 2) % n] * size * way, v + line[(i + 3) % n] * size];
      if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      else ctx.moveTo((a + c) / 2, (b + d) / 2);
    }
    ctx.closePath();
  };
  // Up close what is away from the light is darker, and the edge across from it is bright.
  const warm = eye.see(size, 20, 34);
  // The body of a thing can be told long before what is on it.
  const clear = (from) => (from > 5 ? eye.see(size, from, from * 1.5) : arrive(eye, size, from * 0.5, x, y));
  if (shadow) shaded(ctx, x, y, shadow, pal, eye, clear(parts[0][2]));
  // People and animals are another drawing up close.
  if (stand(ctx, parts.full, x, y, pal, eye, { size, turn, seed, wide: 0 })) return;
  const wide = { hair: hair(eye), post: Math.max(hair(eye), 0.07 * size), leg: 0.085 * size };
  ctx.strokeStyle = pal.ink;
  for (const [how, color, from, line, made] of parts) {
    const seen = clear(from);
    if (!seen) continue;
    ctx.globalAlpha = seen;
    ctx.beginPath();
    way = color === 'shade' ? 1 : turn; // whichever way it stands, the light comes from the left
    if (how === 'line') {
      for (const l of line) run(l);
      ctx.lineWidth = wide[color];
      ctx.stroke();
      // Posts are of wood.
      if (color === 'post' && warm) {
        ctx.strokeStyle = tone('pale', pal);
        ctx.lineWidth = Math.max(0, wide.post - 2.2 * wide.hair);
        ctx.globalAlpha = seen * warm;
        ctx.stroke();
        ctx.strokeStyle = pal.ink;
      }
      continue;
    }
    if (how === 'soft') soft(line);
    else run(line, true);
    if (color) {
      const flat = color === 'dark' ? black(pal) : ['shade', 'card', 'ink'].includes(color) ? pal[color] : tinted(pal[color], pal.card, color === 'soft' ? 0.6 : 0.75);
      ctx.fillStyle = made && warm ? between(flat, tone(made, pal), warm) : flat;
      ctx.fill();
      if (warm && !['dark', 'ink', 'shade'].includes(color)) sunlit(ctx, x, y, size, line, warm, pal, (right, low) => {
        [u, v] = [x + right, y + low];
        if (how === 'soft') soft(line);
        else run(line, true);
      });
    }
    if (color === 'shade') continue;
    ctx.lineWidth = wide.hair;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// The shadow at the foot of something, in a few level lines.
function shaded(ctx, x, y, wide, pal, eye, much) {
  const seen = much * eye.see(wide, 1.2, 1.5);
  if (!seen) return;
  const soft = seen * eye.see(wide, 9, 16);
  if (soft) {
    ctx.fillStyle = shade(pal, 0.13 * soft);
    ctx.beginPath();
    ctx.ellipse(x + wide * 0.24, y + wide * 0.02, wide * 0.76, wide * 0.11, 0, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const v = (i - 2) * 0.09;
    const start = x + wide * (0.1 + 0.25 * speck(i, x));
    ctx.moveTo(start, y + v);
    ctx.lineTo(start + wide * (0.5 + 0.7 * speck(x, i)) * (1 - Math.abs(i - 2) * 0.2), y + v);
  }
  scratch(ctx, pal, eye, 0.7 * seen);
}

// Leaves in heaps, each a circle: light above, and dark below and where one
// heap stands behind another.
function leaves(ctx, heaps, m, seed, pal, eye, seen) {
  const n = heaps.length;
  const mid = [0, 1].map((i) => heaps.reduce((sum, h) => sum + h[i], 0) / n);
  // How far the heaps reach from their middle, one way after the other.
  const edge = Array.from({ length: m }, (_, i) => {
    const a = ((i + 0.8 * speck(seed, i)) * 2 * Math.PI) / m;
    let far = 0;
    for (const [x, y, r] of heaps) {
      const [dx, dy] = [x - mid[0], y - mid[1]];
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const off = r * r - (dx * dx + dy * dy - along * along);
      if (off > 0) far = Math.max(far, along + Math.sqrt(off));
    }
    far *= 0.95 + 0.08 * speck(i, seed);
    return [mid[0] + Math.cos(a) * far, mid[1] + Math.sin(a) * far];
  });
  const rim = (off, far = m) => {
    ctx.moveTo(edge[0][0] + off, edge[0][1] + off);
    for (let i = 1; i <= far; i++) {
      const [[ax, ay], [bx, by]] = [edge[i - 1], edge[i % m]];
      const round = 0.45 + 0.35 * speck(i, seed + 2);
      ctx.quadraticCurveTo((ax + bx) / 2 + (by - ay) * round + off, (ay + by) / 2 - (bx - ax) * round + off, bx + off, by + off);
    }
  };
  ctx.beginPath();
  rim(0);
  ctx.fillStyle = pal.turf;
  ctx.globalAlpha = seen;
  ctx.fill();
  // The side that is turned from the light.
  const dark = edge.slice(0, Math.round(m * 0.42));
  const depth = dark.map((_, i) => 1 - (0.3 + 0.14 * speck(i, seed)) * Math.sin((Math.PI * i) / (dark.length - 1)));
  band(ctx, dark.flat(), dark.flatMap(([x, y], i) => [mid[0] + (x - mid[0]) * depth[i], mid[1] + (y - mid[1]) * depth[i]]), pal.shade, seen);
  ctx.beginPath();
  rim(0);
  rim(-nib(0.35, eye));
  // The pen presses harder where it is dark.
  rim(-nib(0.7, eye), dark.length);
  scratch(ctx, pal, eye, seen);
  const [left, top] = [0, 1].map((i) => Math.min(...heaps.map((h) => h[i] - h[2])));
  const [wide, tall] = [0, 1].map((i) => Math.max(...heaps.map((h) => h[i] + h[2])) - [left, top][i]);
  // There is no room for leaves on a small one. It has a few strokes where it is dark.
  const small = sketch(eye, wide, 2.4, 4.2, 8, 15) * seen;
  if (small) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const [a, b] = [left + wide * (0.9 - 0.16 * i), top + tall * (0.3 + 0.1 * i + 0.16 * speck(seed, i))];
      dash(ctx, [a, b], [a - 0.05 * wide, b + tall * (0.2 + 0.12 * speck(i, seed))]);
    }
    scratch(ctx, pal, eye, small);
  }
  const leaf = Math.max(Math.min(2.2 * eye.px * eye.dim, Math.max(1.2 * eye.px, 0.16 * wide)), 0.07);
  const dense = 0.14 + 0.42 * (1 - eye.see(wide, 20, 40));
  const many = Math.min(620, (wide * tall) / (leaf * 1.35) ** 2);
  ctx.beginPath();
  for (let i = 0; i < many; i++) {
    const [x, y] = [left + ((i * 0.7549 + 0.07 * speck(seed, i + 0.5)) % 1) * wide, top + ((i * 0.5698 + 0.07 * speck(i, seed)) % 1) * tall];
    let own = null;
    let gap = 1;
    for (const h of heaps) {
      const far = Math.hypot(x - h[0], y - h[1]) / h[2];
      if (far < 0.97) [own, gap] = [h, 1];
      else gap = Math.min(gap, (far - 0.97) * 3.4);
    }
    if (!own) continue;
    const [u, v] = [(x - own[0]) / own[2], (y - own[1]) / own[2]];
    const luck = speck(seed, i);
    if (luck > dense + 0.75 * (u * 0.8 + v) + 0.8 * ((x - mid[0]) / wide) + 0.8 * (1 - gap) + 0.9 * ((y - mid[1]) / tall)) continue;
    sprig(ctx, x, y, Math.atan2(v, u) + (speck(luck, i) - 0.5) * 1.3, leaf * (0.75 + 0.6 * speck(i, luck)));
  }
  blots(ctx, wide, pal, eye, seen);
  scratch(ctx, pal, eye, seen);
}

// Leaves that are too small for an outline are a touch of the pen each, as on the trees of
// the woods. They are already in the path.
function blots(ctx, wide, pal, eye, seen) {
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = seen * (1 - eye.see(wide, 20, 36));
  if (ctx.globalAlpha) ctx.fill();
}

// Two lobes side by side, bent the way the branch is.
function sprig(ctx, x, y, a, long) {
  const [c, d, p, q] = [-Math.sin(a) * long, Math.cos(a) * long, Math.cos(a) * long * 1.1, Math.sin(a) * long * 1.1];
  ctx.moveTo(x - c, y - d);
  ctx.quadraticCurveTo(x - c * 0.6 + p, y - d * 0.6 + q, x, y);
  ctx.quadraticCurveTo(x + c * 0.6 + p, y + d * 0.6 + q, x + c, y + d);
}

function bush(ctx, x, y, w, seed, pal, eye) {
  const seen = arrive(eye, w, 2.5, x, y);
  if (!seen || !eye.near(x, y - w * 0.4, w * 1.5)) return;
  shaded(ctx, x, y, w * 0.8, pal, eye, seen);
  leaves(ctx, [[-0.2, 0.36, 0.3], [0.24, 0.3, 0.26], [-0.02, 0.24, 0.24]].map(([u, v, r], i) => [x + (u + 0.12 * (speck(seed, i) - 0.5)) * w, y - v * w, r * w * (0.85 + 0.3 * speck(i, seed))]), 19, seed, pal, eye, seen);
}

// A fruit tree, small enough for a garden: a round one, a tall one or a wide one.
const CROWNS = [
  [[-0.02, 1.12, 0.31], [-0.29, 0.93, 0.27], [0.28, 0.98, 0.27], [-0.14, 0.72, 0.24], [0.2, 0.7, 0.24]],
  [[0, 1.5, 0.2], [-0.07, 1.27, 0.25], [0.1, 1.05, 0.28], [-0.12, 0.84, 0.28], [0.1, 0.68, 0.24]],
  [[-0.04, 0.98, 0.29], [-0.44, 0.84, 0.27], [0.43, 0.87, 0.27], [-0.22, 0.7, 0.24], [0.25, 0.68, 0.24]],
];
function fruit(ctx, x, y, w, seed, pal, eye, form = 0) {
  const seen = arrive(eye, w, 2.9, x, y);
  if (!seen || !eye.near(x, y - w * 0.8, w * 1.4)) return;
  const near = eye.see(w, 14, 28);
  const lean = (speck(seed, 9) - 0.5) * 0.2 * w;
  const tall = 0.9 + 0.35 * speck(seed, 4);
  const at = (u, v) => [x + u * w + lean * Math.min(1, v * 1.6), y - v * w * tall];
  shaded(ctx, x, y, w * 0.75, pal, eye, seen);
  // The trunk stands on its roots, and forks below the leaves.
  const trunk = [[-0.17, -0.01], [-0.08, 0.05], [-0.055, 0.2], [-0.06, 0.4], [-0.16, 0.62], [0, 0.52], [0.18, 0.64], [0.065, 0.4], [0.05, 0.2], [0.07, 0.06], [0.16, -0.02], [0.03, 0.02]].flatMap(([u, v]) => at(u, v));
  fill(ctx, trunk, pal.turf, seen);
  hatching(ctx, 0.5, 2.2 / w, 0.9 * near, pal, eye, (v) => {
    go(ctx, at(0.055, 0.03 + v));
    bow(ctx, at(0.02, v), at(-0.03 * speck(v, seed), 0.015 + v));
  });
  outline(ctx, [trunk], pal, eye, { width: 0.4, alpha: seen });
  if (near) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const [a, b] = at((speck(seed, i) - 0.5) * 0.7, 0.02 - 0.06 * speck(i, seed));
      for (const k of [-0.09, 0.01, 0.1]) {
        ctx.moveTo(a + k * 0.3, b);
        ctx.quadraticCurveTo(a + k * 0.4, b - 0.16, a + k * 1.5, b - 0.2 - 0.14 * speck(i, k + seed));
      }
    }
    scratch(ctx, pal, eye, near);
  }
  const heaps = CROWNS[form]
    .map(([u, v, r], i) => [...at(u + 0.16 * (speck(seed, i) - 0.5), v + 0.12 * (speck(i, seed) - 0.5)), r * w * (0.82 + 0.36 * speck(i, seed + 1))]);
  leaves(ctx, heaps, 31, seed, pal, eye, seen);
  if (seed % 5 < 2 || !near) return;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const [[a, b, r], turn] = [heaps[i % 5], 6.283 * speck(i, seed + 3)];
    const far = r * 0.85 * Math.sqrt(speck(seed + 7, i));
    ctx.moveTo(a + Math.cos(turn) * far + 0.06, b + Math.sin(turn) * far);
    ctx.arc(a + Math.cos(turn) * far, b + Math.sin(turn) * far, 0.06, 0, 7);
  }
  ctx.fillStyle = pal.red;
  ctx.globalAlpha = 0.85 * near;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Each has a stalk, and a spot where the light falls.
  const ripe = eye.see(0.12, 5, 8);
  if (!ripe) return;
  const [edge, light] = [new Path2D(), new Path2D()];
  for (let i = 0; i < 12; i++) {
    const [[a, b, r], turn] = [heaps[i % 5], 6.283 * speck(i, seed + 3)];
    const far = r * 0.85 * Math.sqrt(speck(seed + 7, i));
    const [u, v] = [a + Math.cos(turn) * far, b + Math.sin(turn) * far];
    edge.moveTo(u + 0.06, v);
    edge.arc(u, v, 0.06, 0, 7);
    edge.moveTo(u, v - 0.045);
    edge.quadraticCurveTo(u + 0.005, v - 0.08, u + 0.03, v - 0.1);
    light.ellipse(u - 0.024, v - 0.022, 0.013, 0.02, 0.7, 0, 7);
    light.closePath();
  }
  ctx.globalAlpha = ripe;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = hair(eye);
  ctx.stroke(edge);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = 0.7 * ripe;
  ctx.fill(light);
  ctx.globalAlpha = 1;
}

// Pales on two rails, along a line of points. From afar only some of the
// pales can be told apart.
function fence(ctx, line, pal, eye, high = 0.45) {
  const seen = eye.see(high, 0.9, 1.15);
  if (!seen) return;
  const pales = [[], [], []];
  ctx.beginPath();
  for (const h of eye.see(high, 2, 2.4) ? [0.3, 0.7] : [0.7]) follow(ctx, line.map((v, i) => v - (i % 2) * high * h));
  // So far from each other all along, however many corners there are.
  const run = measured(line);
  const n = 4 * Math.max(1, Math.round(run.long / 1.1));
  for (let j = 0; j <= n; j++) pales[j % 4 ? 1 + (j % 2) : 0].push(spot(run, (j / n) * run.long));
  scratch(ctx, pal, eye, 0.8 * seen);
  for (const [i, gap] of [1.1, 0.28, 0.55].entries()) {
    const much = seen * eye.see(gap, 2.2, 3);
    if (!much) continue;
    ctx.beginPath();
    for (const [a, b] of pales[i]) {
      const [lean, tall] = [0.04 * (speck(b, a) - 0.5), high * (0.88 + 0.24 * speck(a, b))];
      ctx.moveTo(a, b);
      ctx.lineTo(a + lean, b - tall);
      ctx.lineTo(a + lean + 0.045, b - tall);
      ctx.lineTo(a + 0.045, b);
    }
    scratch(ctx, pal, eye, much);
  }
}

// Two rails from post to post.
function rails(ctx, line, pal, eye) {
  const seen = eye.see(0.5, 1.1, 1.4);
  if (!seen) return;
  const posts = [];
  ctx.beginPath();
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = line.slice(i - 2);
    const at = plane(ax, ay, bx - ax, by - ay, 0, -1);
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.9));
    for (let j = 0; j < n; j++) for (const h of [0.2, 0.42]) beam(ctx, at, [(j - 0.04) / n, h + 0.03 * speck(j, h), (j + 1.04) / n, h - 0.03 * speck(h, j), 0.055]);
    for (let j = i > 2 ? 1 : 0; j <= n; j++) posts.push(at(j / n, 0));
  }
  for (const [a, b] of posts) ctx.rect(a - 0.045, b - 0.54, 0.09, 0.56);
  ctx.fillStyle = tinted(pal.soft, pal.card, 0.5);
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

// Hurdles of woven hazel.
function hurdles(ctx, line, pal, eye) {
  const seen = eye.see(0.45, 1, 1.25);
  if (!seen) return;
  const near = eye.see(0.12, 1.4, 2.6);
  band(ctx, line.map((v, i) => v - (i % 2) * 0.42), line, tinted(pal.soft, pal.card, 0.32), seen);
  const stakes = [];
  ctx.beginPath();
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = line.slice(i - 2);
    const at = plane(ax, ay, bx - ax, by - ay, 0, -1);
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.27));
    for (const [j, h] of [0.42, 0.02, 0.22, 0.12, 0.32].entries()) {
      if (j > 2 && !near) break;
      go(ctx, at(0, h));
      for (let k = 0; k < n; k++) bow(ctx, at((k + 0.5) / n, h + ((j + k) % 2 ? 0.05 : -0.05)), at((k + 1) / n, h));
    }
    for (let k = 0; k <= n; k++) stakes.push(at(k / n, 0));
  }
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  for (const [a, b] of stakes) dash(ctx, [a, b + 0.03], [a + 0.05 * (speck(a, b) - 0.5), b - 0.5 - 0.08 * speck(b, a)]);
  scratch(ctx, pal, eye, seen);
}

// A low wall of loose stones.
function drystone(ctx, line, pal, eye) {
  const seen = eye.see(0.4, 0.9, 1.15);
  if (!seen) return;
  const top = line.map((v, i) => v - (i % 2) * 0.38);
  band(ctx, top, line, pal.card, seen);
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = line.slice(i - 2);
    const long = Math.hypot(bx - ax, by - ay);
    courses(ctx, plane(ax, ay - 0.38, (bx - ax) / long, (by - ay) / long, 0, 1), { deep: 0.38, from: () => 0, to: () => long, step: 0.13, each: 0.24, bare: 0.7, seed: 7 * ax }, pal, eye);
  }
  ctx.beginPath();
  follow(ctx, line);
  follow(ctx, top);
  follow(ctx, top, nib(0.4, eye));
  for (const i of [0, line.length - 2]) dash(ctx, [line[i], line[i + 1]], [top[i], top[i + 1]]);
  scratch(ctx, pal, eye, seen);
}
const FENCES = { pales: fence, rails, hurdles, drystone };

// Beds of vegetables, one behind the other, with a fence around them. In hamlets there
// are also flowers and vines.
function garden(ctx, x, y, w, seed, pal, eye, { rows = 3, lean = 1, made = 'pales', crops = 4 } = {}) {
  const seen = arrive(eye, w, 5.6, x, y);
  if (!seen || !eye.near(x + w / 2, y, w + 2)) return;
  const deep = rows * 0.95 + 0.55;
  const near = eye.see(0.3, 2.6, 5);
  const at = plane(x, y, 1, 0, ASIDE * 0.7 * lean, -UP);
  const around = FENCES[made];
  around(ctx, [...at(0, deep), ...at(w, deep)], pal, eye);
  const blooms = [];
  // From afar one cannot tell the beds from each other, only that the earth is tilled.
  const small = (1 - near) * seen;
  if (small) hatching(ctx, w - 0.5, 1.9, 0.75 * small, pal, eye, (u) => dash(ctx, at(0.25 + u, 0.2 + 0.5 * speck(u, seed)), at(0.25 + u, deep - 0.3 - 0.9 * speck(seed, u))));
  for (let row = 0; row < rows; row++) {
    const v = deep - 0.85 - row * 0.95;
    fill(ctx, [...at(0.15, v - 0.3), ...at(w - 0.15, v - 0.3), ...at(w - 0.15, v + 0.3), ...at(0.15, v + 0.3)], pal.shade, seen);
    if (!near) continue;
    const crop = Math.floor(speck(seed, row) * crops);
    const n = Math.round(w / [0.34, 0.26, 0.4, 0.42, 0.22, 0.36][crop]);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [a, b] = at(0.2 + ((i + 0.5) * (w - 0.4)) / n, v + 0.2 * (speck(i, seed + row) - 0.5));
      if (crop === 0) {
        // Cabbages.
        ctx.moveTo(a - 0.14, b - 0.04);
        ctx.quadraticCurveTo(a - 0.12, b - 0.24, a, b - 0.22);
        ctx.quadraticCurveTo(a + 0.13, b - 0.23, a + 0.14, b - 0.04);
        ctx.quadraticCurveTo(a, b + 0.07, a - 0.14, b - 0.04);
        ctx.moveTo(a - 0.05, b - 0.16);
        ctx.quadraticCurveTo(a, b - 0.02, a + 0.07, b - 0.15);
      } else if (crop === 1) {
        // Leeks.
        for (const k of [-0.09, -0.01, 0.08]) {
          ctx.moveTo(a, b);
          ctx.quadraticCurveTo(a + k * 0.3, b - 0.2, a + k, b - 0.34);
        }
      } else if (crop === 2) {
        // Beans, on poles that meet at the top.
        for (const k of [-0.13, 0.13]) {
          ctx.moveTo(a + k, b);
          ctx.lineTo(a - k * 0.2, b - 0.7);
        }
        for (const k of [0.14, 0.32, 0.5]) {
          ctx.moveTo(a - 0.11, b - k);
          ctx.quadraticCurveTo(a - 0.02, b - k - 0.16, a + 0.09, b - k - 0.04);
        }
      } else if (crop === 3) {
        // Pumpkins.
        ctx.moveTo(a + 0.1, b - 0.09);
        ctx.ellipse(a, b - 0.09, 0.12, 0.09, 0, 0, 7);
        ctx.moveTo(a, b - 0.17);
        ctx.quadraticCurveTo(a + 0.05, b - 0.27, a + 0.16, b - 0.22);
      } else if (crop === 4) {
        // Flowers.
        const tall = 0.24 + 0.16 * speck(seed, i);
        ctx.moveTo(a, b);
        ctx.quadraticCurveTo(a + 0.03, b - tall * 0.5, a, b - tall);
        ctx.moveTo(a, b - 0.05);
        ctx.quadraticCurveTo(a + 0.08, b - 0.06, a + 0.09, b - 0.16);
        blooms.push([a, b - tall]);
      } else {
        // Vines, each on its stake.
        ctx.moveTo(a, b);
        ctx.lineTo(a + 0.02, b - 0.66);
        for (const [k, s] of [[0.16, 1], [0.28, -1], [0.4, 1], [0.52, -1]]) {
          ctx.moveTo(a, b - k);
          ctx.quadraticCurveTo(a + s * 0.02, b - k - 0.14, a + s * 0.15, b - k - 0.07);
          ctx.quadraticCurveTo(a + s * 0.12, b - k + 0.05, a, b - k);
        }
      }
    }
    scratch(ctx, pal, eye, near);
  }
  if (blooms.length) {
    ctx.beginPath();
    for (const [a, b] of blooms) {
      ctx.moveTo(a + 0.055, b);
      ctx.arc(a, b, 0.055, 0, 7);
    }
    ctx.fillStyle = pal.red;
    ctx.globalAlpha = 0.85 * near;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  around(ctx, [...at(0, deep), ...at(0, 0), ...at(w * 0.4, 0)], pal, eye);
  around(ctx, [...at(w * 0.62, 0), ...at(w, 0), ...at(w, deep)], pal, eye);
}

// A tree from the woods. It is smaller here, and so are its leaves. People have walked
// the tall grass around it down.
const SMALL = 0.6;
function timber(ctx, { x, y, size, seed, breed }, pal, eye) {
  if (!eye.near(x, y - 1.5 * size, 2.5 * size)) return;
  ctx.save();
  ctx.translate(x * (1 - SMALL), y * (1 - SMALL));
  ctx.scale(SMALL, SMALL);
  const { k, px, pen } = eye;
  tree(ctx, { x, y, w: size / 0.36 / SMALL, seed, breed }, pal, Object.assign(Object.create(eye), { k: k * SMALL, px: px / SMALL, pen: (pen / SMALL) * mix(0.75, 1, eye.see(size, 14, 26)), zoom: 1.6 + 1.8 * sketch(eye, size, 2.2, 3.6, 10, 15), box: null }));
  ctx.restore();
}

// A poplar, whose branches all reach up.
function poplar(ctx, x, y, w, seed, pal, eye) {
  const seen = arrive(eye, w, 2.9, x, y);
  if (!seen || !eye.near(x, y - w * 1.2, w * 1.6)) return;
  const [half, tall, lean] = [0.34 * w, 2.15 * w, 0.2 * w * (speck(seed, 9) - 0.5)];
  // Across it from -1 to 1, and up it from the lowest leaves to the top.
  const at = (s, t) => [x + lean * t + s * half * Math.sin(Math.PI * t ** 0.62) ** 0.8, y - 0.3 * w - t * tall];
  shaded(ctx, x, y, w * 0.6, pal, eye, seen);
  const trunk = [-0.15, 0.01, -0.07, -0.1, -0.05, -0.5, 0.05, -0.5, 0.06, -0.1, 0.16, 0.02, 0.02, 0.04].map((v, i) => (i % 2 ? y : x) + v * w);
  fill(ctx, trunk, pal.turf, seen);
  outline(ctx, [trunk], pal, eye, { width: 0.4, alpha: seen });
  const m = 11;
  const ragged = (s, i) => at(s * (0.9 + 0.2 * speck(i, seed + s)), 1 - (i + (i && i < m ? 0.5 * (speck(seed, i + s) - 0.5) : 0)) / m);
  const edge = [...Array.from({ length: m + 1 }, (_, i) => ragged(1, i)), ...Array.from({ length: m }, (_, i) => ragged(-1, m - 1 - i))];
  const rim = (off) => {
    ctx.moveTo(edge[0][0] + off, edge[0][1] + off);
    for (let i = 1; i < edge.length; i++) {
      const [[ax, ay], [bx, by]] = [edge[i - 1], edge[i]];
      ctx.quadraticCurveTo((ax + bx) / 2 + (by - ay) * 0.45 + off, (ay + by) / 2 - (bx - ax) * 0.45 + off - 0.03 * w, bx + off, by + off);
    }
  };
  ctx.beginPath();
  rim(0);
  ctx.fillStyle = pal.turf;
  ctx.globalAlpha = seen;
  ctx.fill();
  const side = edge.slice(0, m + 1);
  band(ctx, side.flat(), side.flatMap((_, i) => at(0.25 + 0.3 * speck(i, seed), 1 - i / m)), pal.shade, seen);
  ctx.beginPath();
  rim(0);
  rim(-nib(0.35, eye));
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  const leaf = Math.max(Math.min(2.2 * eye.px * eye.dim, Math.max(1.2 * eye.px, 0.2 * w)), 0.07);
  const many = Math.min(420, (half * tall) / (leaf * 1.35) ** 2);
  const dense = 0.42 + 0.14 * (1 - eye.see(w, 14, 28));
  for (let i = 0; i < many; i++) {
    const [s, t] = [1.84 * spread(i) - 0.92, 0.03 + 0.9 * ((i * 0.618 + 0.2 * speck(seed, i)) % 1)];
    if (speck(i, seed) > dense + 0.5 * s + 0.35 * (0.5 - t)) continue;
    sprig(ctx, ...at(s, t), s * 0.7 - 1.57 + 0.5 * (speck(i, t) - 0.5), leaf * (0.75 + 0.6 * speck(t, i)));
  }
  blots(ctx, 1.4 * w, pal, eye, seen);
  scratch(ctx, pal, eye, seen);
}

// A willow. Its branches spring up, bend over and hang down in bunches: how far aside one
// begins, how high, how wide it is and how long. Each hangs before the ones named sooner.
const BUNCHES = [[-0.48, 1, 0.23, 0.74], [0.49, 0.96, 0.24, 0.7], [0.02, 1.44, 0.34, 1], [-0.28, 1.24, 0.27, 0.9], [0.32, 1.19, 0.28, 0.92], [0.05, 1, 0.24, 0.64]];
function willow(ctx, x, y, w, seed, pal, eye) {
  const seen = arrive(eye, w, 2.9, x, y);
  if (!seen || !eye.near(x, y - w * 0.8, w * 1.4)) return;
  shaded(ctx, x, y, w * 0.8, pal, eye, seen);
  const at = (list) => list.map((v, i) => (i % 2 ? y : x) + v * w);
  const trunk = at([-0.19, 0.01, -0.09, -0.12, -0.08, -0.6, 0.1, -0.6, 0.08, -0.12, 0.2, 0.02, 0.04, 0.04]);
  fill(ctx, trunk, pal.turf, seen);
  fill(ctx, at([-0.08, -0.6, -0.08, -0.34, 0.03, -0.26, 0.04, 0.02, 0.18, 0.02, 0.08, -0.12, 0.1, -0.6]), pal.shade, seen);
  outline(ctx, [trunk], pal, eye, { width: 0.4, alpha: seen });
  ctx.beginPath();
  for (const [u, v, long] of [[0.05, -0.04, 0.3], [0.02, -0.16, 0.24], [-0.04, -0.03, 0.14], [0.065, -0.2, 0.2], [-0.05, -0.26, 0.12]]) follow(ctx, at([u * 1.5, v, u, v - long * 0.5, u * 0.9, v - long]));
  scratch(ctx, pal, eye, eye.see(w, 24, 40));
  for (const [i, [aside, up, half, long]] of BUNCHES.entries()) {
    const off = (n) => speck(seed + n, i) - 0.5;
    const [mid, top] = [x + (aside + 0.1 * off(1)) * w, y - (up + 0.12 * off(2)) * w];
    const [wide, low] = [half * (1 + 0.24 * off(3)) * w, long * (1 + 0.16 * off(4)) * w];
    // One branch, from -1 on the left to 1 on the right: where it begins, bends and ends.
    const branch = (t, far = 1) => [[mid + 0.25 * t * wide, top], [mid + 1.15 * t * wide, top + 0.05 * low], [mid + t * wide, top + low * far * (1 - 0.16 * t * t)]];
    const mass = (from, color) => {
      ctx.beginPath();
      const [first, last] = [branch(from, 0.8), branch(1, 0.8)];
      go(ctx, first[0]);
      bow(ctx, first[1], first[2]);
      for (let n = 1; n < 8; n++) on(ctx, branch(from + ((1 - from) * n) / 8, n % 2 ? 0.86 : 0.76)[2]);
      on(ctx, last[2]);
      bow(ctx, last[1], last[0]);
      ctx.fillStyle = color;
      ctx.globalAlpha = seen;
      ctx.fill();
    };
    mass(-1, pal.turf);
    mass(0.1, pal.shade);
    ctx.beginPath();
    for (const t of [-1, 1]) {
      const [a, b, c] = branch(t, 0.9);
      go(ctx, a);
      bow(ctx, b, c);
    }
    // On the side of the light one sees little more than their ends.
    const many = Math.min(40, (2 * wide * eye.k) / 1.25 / eye.dim);
    for (let n = 0; n < many; n++) {
      const t = 1.9 * spread(n) - 0.95;
      const luck = speck(seed + i, n);
      if (luck > 0.68 + 0.3 * t) continue;
      const [a, b, c] = branch(t, 0.68 + 0.36 * speck(n, seed + i));
      const s = Math.max(0, 0.45 - 0.55 * t) * (0.5 + luck);
      const between = (p, q) => [mix(p[0], q[0], s), mix(p[1], q[1], s)];
      go(ctx, between(between(a, b), between(b, c)));
      bow(ctx, between(b, c), c);
    }
    scratch(ctx, pal, eye, seen);
  }
}

// A pond with reeds on its far side.
function pond(ctx, { x, y, wide, deep, seed, turn }, pal, eye) {
  const seen = arrive(eye, wide, 2.2, x, y);
  if (!seen) return;
  const shore = Array.from({ length: 25 }, (_, i) => (i * Math.PI) / 12).flatMap((a) => {
    const far = 0.92 + 0.06 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 5 + 2 * seed);
    return [x + Math.cos(a) * wide * far, y + Math.sin(a) * deep * far];
  });
  ctx.beginPath();
  follow(ctx, shore);
  ctx.fillStyle = tinted(pal.river, pal.land, 0.85);
  ctx.globalAlpha = seen;
  ctx.fill();
  follow(ctx, shore.slice(24), nib(0.5, eye));
  for (let i = 0; i < 9; i++) {
    const [a, b] = [x + (1.3 * speck(seed, i) - 0.75) * wide, y + (1.3 * spread(i) - 0.62) * deep];
    dash(ctx, [a, b], [a + (0.12 + 0.16 * speck(i, seed)) * wide, b]);
  }
  for (let i = 0; i < 11; i++) reed(ctx, x - turn * (0.28 + 0.055 * i) * wide, y - (0.86 - 0.055 * i + 0.14 * speck(i, 4)) * deep, seed, i);
  scratch(ctx, pal, eye, seen);
}

function reed(ctx, x, y, seed, i) {
  const tall = 0.35 + 0.35 * speck(seed, i + 20);
  go(ctx, [x, y]);
  bow(ctx, [x, y - tall * 0.7], [x + 0.22 * (speck(i, seed) - 0.5), y - tall]);
}

// The stones a granary stands on, so that no mouse comes in.
function stilts(ctx, { x, y, r, turn, long }, pal, eye) {
  const back = [turn * ASIDE * long, -UP * long];
  const under = [x - r, y, x + r, y, x + r + Math.max(0, back[0]), y + (turn > 0 ? back[1] : 0), x + r, y + 0.26, x - r, y + 0.26, x - r + Math.min(0, back[0]), y + (turn < 0 ? back[1] : 0)];
  fill(ctx, under, tinted(pal.shade, pal.land, 2));
  const far = x + turn * (r - 0.1) + back[0];
  const feet = [[far, y + back[1]], [x - r + 0.14, y], [x, y], [x + r - 0.14, y]].map(([a, b]) => [a - 0.09, b + 0.34, a - 0.06, b + 0.1, a - 0.18, b + 0.07, a - 0.12, b - 0.03, a + 0.12, b - 0.03, a + 0.18, b + 0.07, a + 0.06, b + 0.1, a + 0.09, b + 0.34]);
  for (const f of feet) fill(ctx, f, pal.card);
  outline(ctx, feet, pal, eye, { width: 0.35 });
}

// A round tower for doves.
function dovecote(ctx, { x, y, seed }, pal, eye) {
  const foot = y - 0.38;
  shaded(ctx, x + 0.4, y, 0.9, pal, eye, 1);
  tower(ctx, x, foot, { w: 0.6, h: 1.85, hat: 1 }, pal, eye);
  const seen = eye.see(0.2, 1.5, 3);
  if (!seen) return;
  const round = (u, v) => [x + Math.sin(u) * 0.6, foot - 1.85 + v + 0.24 * Math.cos(u)];
  for (const [row, v] of [0.5, 0.9].entries()) {
    ctx.beginPath();
    for (let u = -0.95 + row * 0.22; u < 1; u += 0.44) arch(ctx, (p, q) => round(u + p, v - q), -0.11, 0, 0.22, 0.24, 0);
    ctx.fillStyle = black(pal);
    ctx.globalAlpha = 0.8 * seen;
    ctx.fill();
    follow(ctx, [-1.3, -0.65, 0, 0.65, 1.3].flatMap((u) => round(u, v + 0.05)));
    scratch(ctx, pal, eye, seen);
  }
  for (const [i, u] of [-0.7, 0.35, 0.8].entries()) if (speck(seed, i) < 0.7) put(ctx, THINGS.pigeon, ...round(u, i % 2 ? 0.5 : 0.92), pal, eye, { turn: i % 2 ? 1 : -1 });
  birds(ctx, x + 0.8, foot - 3.1, 3, seed, pal, eye);
}

// A few birds in the air.
function birds(ctx, x, y, many, seed, pal, eye) {
  const seen = eye.see(0.5, 2.4, 4.5);
  if (!seen) return;
  ctx.beginPath();
  for (let i = 0; i < many; i++) {
    const [a, b] = [x + (speck(seed, i) - 0.5) * 3.4, y + (speck(i, seed) - 0.5) * 2.2];
    const [w, lift] = [0.2 + 0.1 * speck(i, 3), 0.1 + 0.1 * speck(3, i + seed)];
    ctx.moveTo(a - w, b - lift);
    ctx.quadraticCurveTo(a - w * 0.4, b - lift * 0.9, a, b);
    ctx.quadraticCurveTo(a + w * 0.5, b - lift * 1.2, a + w * 1.1, b - lift * 0.6);
  }
  scratch(ctx, pal, eye, seen);
}

const WALK = 1.15; // how high the walk on the town wall is
const TOOTH = 0.52; // and how high the teeth on it are

const follow = (ctx, line, off = 0) => {
  ctx.moveTo(line[0] + off, line[1] + off);
  for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] + off, line[i + 1] + off);
};

// Half of the town wall. The far half shows its inner side with the walk, and
// is drawn before the houses. The near half comes after them. The wall is a
// ring seen from above, so equal turns are equal steps.
function rampart(ctx, { x, y, wide, deep, seed }, ours, pal, eye) {
  if (!eye.near(x, y + (ours ? wide - 2 : 2 - wide), wide + 1)) return;
  const from = ours ? 0 : Math.PI;
  if (tiny(eye)) {
    // From afar it is a band between two lines.
    const [out, foot] = ours ? [0.3, 0.4] : [-0.45, 0.35];
    const line = (up, back) => ctx.ellipse(x, y - up, wide + out, deep + out / 2, 0, back ? from + Math.PI : from, back ? from : from + Math.PI, back);
    ctx.beginPath();
    line(WALK + 0.14, false);
    line(-foot, true);
    ctx.closePath();
    ctx.fillStyle = pal.card;
    ctx.fill();
    return scratch(ctx, pal, eye);
  }
  const at = (a, up, out = 0) => [x + Math.cos(a) * (wide + out), y + Math.sin(a) * (deep + out / 2) - up];
  const run = (up, out, a = from, b = from + Math.PI, n = 32) => {
    const line = [];
    for (let i = 0; i <= n; i++) line.push(...at(a + ((b - a) * i) / n, up, out));
    return line;
  };
  const n = 2 * Math.round((Math.PI * wide) / 3.6);
  const step = Math.PI / n;
  const [low, high] = [WALK + 0.14, WALK + 0.14 + TOOTH * eye.see(0.7, 1, 2.4)];
  const edge = ours ? 0.3 : -0.06; // the side of the teeth that we see
  const block = eye.see(0.3, 1.6, 3.4);
  const line = [...at(from, low, edge)];
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + (i + 0.2) * step, from + (i + 0.8) * step];
    line.push(...at(a, low, edge), ...at(a, high, edge), ...at(b, high, edge), ...at(b, low, edge));
    if (!block) continue;
    // The top of each tooth, and the end of it that is turned to us.
    const close = Math.sin(a) > Math.sin(b) ? a : b;
    for (const l of [[...at(a, high, 0.3), ...at(b, high, 0.3), ...at(b, high, -0.06), ...at(a, high, -0.06)], [...at(close, low, 0.3), ...at(close, high, 0.3), ...at(close, high, -0.06), ...at(close, low, -0.06)]]) {
      follow(ctx, l);
      ctx.closePath();
    }
  }
  line.push(...at(from + Math.PI, low, edge));
  if (block) {
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = block;
    ctx.fill();
    scratch(ctx, pal, eye, block);
  }
  const face = ours ? 0.3 : -0.45;
  const [walk, foot] = [run(WALK, face), run(-0.4, face + 0.1)];
  if (!ours) {
    band(ctx, line, walk, pal.card);
    ctx.beginPath();
    follow(ctx, line);
    if (block) follow(ctx, run(WALK, edge));
    scratch(ctx, pal, eye);
  }
  band(ctx, ours ? line : walk, foot, pal.card);
  // It bends away from the light.
  const dark = ours ? [0, 1.55] : [Math.PI, 4.6];
  for (let i = 1; i <= 4; i++) {
    const to = dark[0] + ((dark[1] - dark[0]) * i) / 4;
    band(ctx, run(ours ? low : WALK, face, dark[0], to, 12), run(-0.4, face + 0.1, dark[0], to, 12), pal.shade, (ours ? 0.45 : 0.33));
  }
  const spot = (u, v) => at(from + u / wide, WALK - v, face + 0.05 * v);
  courses(ctx, spot, { deep: WALK + 0.38, from: () => 0, to: () => Math.PI * wide, step: 0.31, each: 0.6, bare: 0, seed }, pal, eye);
  const long = (dark[1] - dark[0]) * wide * 0.85;
  hatching(ctx, long, 2.4, 0.7 * eye.see(1, 1.5, 3), pal, eye, (u) => {
    const tall = (WALK + 0.4) * (1 - u / long) * (0.75 + 0.4 * speck(u, seed));
    dash(ctx, at(dark[0] + u / wide, WALK, face), at(dark[0] + u / wide, WALK - tall, face));
  });
  const off = nib(0.6, eye);
  ctx.beginPath();
  for (const o of off ? [0, off] : [0]) {
    follow(ctx, ours ? line : walk, o);
    follow(ctx, foot, o);
  }
  if (ours && block) follow(ctx, run(WALK - 0.04, edge));
  scratch(ctx, pal, eye);
  if (ours) foundations(ctx, at, wide, seed, n, pal, eye);
}

// Slits to shoot through, ivy, and the grass along the foot of the wall.
function foundations(ctx, at, wide, seed, n, pal, eye) {
  // The shadow of a small wall lies on the ground to the right.
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const [u, v] = at(Math.asin(i / 9), -0.35, 0.5);
    dash(ctx, [u, v], [u + 0.7 + 1.1 * speck(seed, i), v]);
  }
  scratch(ctx, pal, eye, 0.8 * sketch(eye, 1, 1.3, 2.4, 6, 11));
  const step = Math.PI / n;
  const slits = eye.see(0.3, 2.4, 4.5);
  if (!slits) return;
  ctx.beginPath();
  for (let i = 1; i < n - 1; i += 2) piece(ctx, (u, v) => at((i + 0.5) * step + u / wide, WALK + v, 0.3), -0.035, 0.24, 0.07, 0.28);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = slits;
  ctx.fill();
  ctx.globalAlpha = 1;
  for (const i of [0, 1, 2]) {
    const a = 0.5 + 2.2 * speck(seed, i);
    if (Math.abs(a - 1.57) > 0.35) ivy(ctx, (u, v) => at(a - u / wide, v - 0.4, 0.38), 0, 1.4 + 1.6 * speck(i, seed), 1.5, seed + i, pal, eye);
  }
  ctx.beginPath();
  for (let i = 0; i < wide * 5; i++) {
    if (speck(i, seed) < 0.4) continue;
    const [u, v] = at((Math.PI * (i + speck(seed, i))) / (wide * 5), -0.42, 0.42);
    const tall = 0.16 + 0.22 * speck(i + 3, seed);
    for (const k of [-0.12, 0.02, 0.15]) {
      ctx.moveTo(u + k * 0.4, v);
      ctx.quadraticCurveTo(u + k * 0.5, v - tall * 0.6, u + k * 1.4, v - tall);
    }
  }
  scratch(ctx, pal, eye, slits);
}

// A round tower with a roof like a hat. From afar it is a plain box.
function tower(ctx, x, y, { w = 0.9, h = 3, hat = 2, lit = false, open = false } = {}, pal, eye) {
  if (!eye.near(x, y - 2, 4)) return;
  if (tiny(eye)) {
    const roof = open ? [x - w - 0.15, y - h - 0.5, x + w + 0.15, y - h - 0.5, x + w + 0.15, y - h, x - w - 0.15, y - h] : [x - w - 0.28, y - h + 0.15, x, y - h - hat, x + w + 0.28, y - h + 0.15];
    const body = [x - w, y - h, x - w, y + 0.5, x + w, y + 0.5, x + w, y - h];
    flat(ctx, body, pal.card);
    flat(ctx, [x + 0.2 * w, y - h, x + 0.2 * w, y + 0.5, x + w, y + 0.5, x + w, y - h], pal.shade);
    flat(ctx, roof, open ? pal.card : tinted(pal.red, pal.land, 0.72));
    ctx.beginPath();
    for (const l of [body, roof]) follow(ctx, [...l, l[0], l[1]]);
    return scratch(ctx, pal, eye);
  }
  const bulge = 0.3;
  const body = (off = 0) => {
    const [a, b] = [x + off, y + off];
    ctx.moveTo(a - w, b - h);
    ctx.lineTo(a - w, b + 0.5 - bulge * 0.5);
    ctx.quadraticCurveTo(a, b + 0.5 + bulge, a + w, b + 0.5 - bulge * 0.5);
    ctx.lineTo(a + w, b - h);
    ctx.closePath();
  };
  ctx.beginPath();
  body();
  ctx.fillStyle = pal.card;
  ctx.fill();
  const round = (u, v) => [x + Math.sin(u) * w, y - h + v + bulge * 0.8 * Math.cos(u)];
  for (const t of [0, 0.35, 0.7]) {
    ctx.beginPath();
    follow(ctx, [...round(t, -0.2), ...round(1.57, -0.2), ...round(1.57, h + 0.35)]);
    bow(ctx, round((t + 1.57) / 2, h + 0.42), round(t, h + 0.4));
    ctx.fillStyle = pal.shade;
    ctx.globalAlpha = 0.6;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  courses(ctx, round, { deep: h + 0.4, from: () => -1.5, to: () => 1.5, step: 0.31, each: 0.42, bare: 0.1, sight: 0.9, seed: speck(x, y) * 999 }, pal, eye);
  const near = eye.see(w, 5, 9);
  hatching(ctx, 0.95, 2.4, 0.7 * eye.see(w, 1.4, 2.8), pal, eye, (u) => {
    dash(ctx, round(1.52 - u, 0.1), round(1.52 - u, 0.1 + (h + 0.2) * (1 - u) * (0.7 + 0.3 * speck(u, x))));
  });
  const off = nib(0.5, eye);
  ctx.beginPath();
  body();
  if (off) body(off);
  scratch(ctx, pal, eye);
  const slit = eye.see(0.5, 2.5, 5);
  if (slit) {
    ctx.beginPath();
    for (const [u, v] of [[-0.45, h * 0.3], [0.5, h * 0.62]]) piece(ctx, (p, q) => round(u + p, v + q), 0, 0, 0.15, 0.45);
    ctx.fillStyle = lit ? LIT : pal.ink;
    ctx.globalAlpha = slit;
    ctx.fill();
    scratch(ctx, pal, eye, slit);
  }
  // Small stones carry the edge of the roof.
  if (near) {
    ctx.beginPath();
    for (let u = -1.35; u < 1.4; u += 0.3) {
      go(ctx, round(u - 0.13, 0.12));
      bow(ctx, round(u, 0.42), round(u + 0.13, 0.12));
    }
    scratch(ctx, pal, eye, near);
  }
  press(ctx, [[x + w, y - h, x + w, y + 0.35]], pal, eye, 1, 0.9);
  if (open) return crown(ctx, x, y - h, w + 0.16, pal, eye);
  const brim = w + 0.28;
  const cone = [x - brim, y - h + 0.12, x, y - h - hat, x + brim, y - h + 0.12, x + brim * 0.5, y - h + 0.36, x - brim * 0.5, y - h + 0.36];
  fill(ctx, cone, tinted(pal.red, pal.land, 0.66));
  for (const t of [0.1, 0.5]) fill(ctx, [x, y - h - hat, x + brim, y - h + 0.12, x + brim * 0.5, y - h + 0.36, x + brim * t, y - h + 0.38], pal.shade, 0.75);
  const tall = hat + 0.3;
  courses(ctx, (u, v) => [x + (u * brim * v) / tall, y - h - hat + v + 0.26 * Math.sqrt(1 - u * u) * (v / tall)], { deep: tall, from: () => -1, to: () => 1, step: 0.28, each: 0.22, bare: 0.4, seed: 3 + x }, pal, eye);
  outline(ctx, [cone], pal, eye);
  press(ctx, [[x, y - h - hat, x + brim * 0.5, y - h - hat / 2 + 0.06, x + brim, y - h + 0.12], [x - brim * 0.5, y - h + 0.36, x + brim * 0.5, y - h + 0.36, x + brim, y - h + 0.12]], pal, eye, 1, 0.8);
  if (!near) return;
  ctx.beginPath();
  ctx.arc(x, y - h - hat - 0.1, 0.09, 0, 7);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = near;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A square one, whose roof has four sides.
function bastion(ctx, x, y, { lit = false } = {}, pal, eye) {
  if (!eye.near(x, y - 2, 4)) return;
  const [foot, half, back] = [y + 0.6, 0.85, 0.5];
  const top = foot - 3.6;
  shaft(ctx, { x, foot, half, tall: 3.6, back, seed: speck(x, y) * 999 }, pal, eye);
  windows(ctx, plane(x, foot, 1, 0, 0, -1), [[-0.12, 2.3, 0.24, 0.6]], { lit, sharp: true }, pal, eye);
  const tip = [x + back / 2, top - 1.9];
  const front = [x - 1.1, top + 0.1, ...tip, x + 1.1, top + 0.1];
  const right = [x + 1.1, top + 0.1, ...tip, x + 1.1 + back, top + 0.1 - back * LIFT];
  fill(ctx, right, tinted(pal.ink, tinted(pal.red, pal.land, 0.7), 0.25));
  roofing(ctx, front, (u, v) => [mix(tip[0], x, v / 2) + u, tip[1] + v], { cover: 'tiles', deep: 2, from: (v) => -0.55 * v, to: (v) => 0.55 * v, bare: 0.4, seed: 3 + x }, true, pal, eye);
  outline(ctx, [front, right], pal, eye);
  press(ctx, [[x - 1.1, top + 0.1, x, top + 0.1, x + 1.1, top + 0.1]], pal, eye);
}

// The top of a tower without a roof, with teeth all around.
function crown(ctx, x, y, w, pal, eye) {
  const tooth = (a, up) => [x + Math.sin(a) * w, y + 0.1 + Math.cos(a) * w * 0.3 - up];
  const high = 0.55 + 0.3 * eye.see(0.43, 1, 2.4);
  const wall = (from) => {
    const line = [...tooth(from, 0)];
    for (let i = 0; i < 6; i++) {
      const [a, b] = [from + (i * Math.PI) / 6, from + ((i + 0.6) * Math.PI) / 6];
      if (high > 0.55) line.push(...tooth(a, 0.42), ...tooth(a, high), ...tooth(b, high), ...tooth(b, 0.42));
      else line.push(...tooth(a, high));
    }
    return [...line, ...tooth(from + Math.PI, high > 0.55 ? 0.42 : high)];
  };
  const foot = (from) => Array.from({ length: 9 }, (_, i) => tooth(from + (i * Math.PI) / 8, 0)).flat();
  const [far, near, low] = [wall(Math.PI / 2), wall(-Math.PI / 2), foot(-Math.PI / 2)];
  band(ctx, far, foot(Math.PI / 2), tinted(pal.shade, pal.card, 2));
  band(ctx, near, low, pal.card);
  band(ctx, near.slice(high > 0.55 ? 26 : 8), low.slice(8), pal.shade);
  ctx.beginPath();
  for (const l of [far, near, low]) follow(ctx, l);
  follow(ctx, near, nib(0.5, eye));
  scratch(ctx, pal, eye);
}

// The steeple of the church, with bells, a clock and a cock. How it ends is up to the town.
const SPIRES = {
  spire: { tall: 5.4, tip: 4.8, line: [1.3, 0, 0, -4.8, -1.3, 0] },
  saddle: { tall: 6.9, tip: 2.1, line: [1.55, -0.27, 1.48, -2.1, -0.92, -2.1, -1.2, 0.1] },
  onion: { tall: 6.9, tip: 3.3, line: [1.1, 0, 0.85, -0.4, 1.3, -1.2, 0.85, -2, 0.1, -3.3, -0.85, -2, -1.3, -1.2, -0.85, -0.4, -1.1, 0] },
  battle: { tall: 7.4, line: [1.75, -0.1, 1.75, -1.1, 1.2, -0.85, -1.2, -0.85, -1.2, 0.1] },
};
function steeple(ctx, { x, y, lit, seed, spire }, pal, eye) {
  if (!eye.near(x, y - 5, 7)) return;
  const { tall, tip } = SPIRES[spire];
  const [foot, top] = [y + 0.8, y + 0.8 - tall];
  shaft(ctx, { x, foot, half: 1, tall, back: 0.55, seed: seed + 11 }, pal, eye);
  const at = plane(x, foot, 1, 0, 0, -1);
  const near = eye.see(1, 3, 6);
  // Bells behind two openings, and a slit below.
  const dark = eye.see(1, 1.2, 2.2);
  if (dark) {
    ctx.beginPath();
    arch(ctx, at, -0.62, tall - 1.3, 0.5, 0.98, 0.6);
    arch(ctx, at, 0.12, tall - 1.3, 0.5, 0.98, 0.6);
    arch(ctx, at, -0.14, 1.75, 0.28, 0.72, 0.6);
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = dark * 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (near) {
    if (lit) {
      ctx.beginPath();
      arch(ctx, at, -0.14, 1.75, 0.28, 0.72, 0.6);
      ctx.fillStyle = LIT;
      ctx.globalAlpha = near;
      ctx.fill();
    }
    ctx.beginPath();
    for (const u of [-0.37, 0.37]) {
      go(ctx, at(u - 0.13, tall - 1.02));
      bow(ctx, at(u - 0.06, tall - 0.6), at(u, tall - 0.6));
      bow(ctx, at(u + 0.06, tall - 0.6), at(u + 0.13, tall - 1.02));
    }
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = near;
    ctx.fill();
    ctx.beginPath();
    for (const v of [tall - 4, tall - 2.75, tall - 1.5]) beam(ctx, at, [-1.08, v, 1.08, v, 0.13]);
    quoins(ctx, at, 1, tall - 0.2);
    ctx.fill();
    scratch(ctx, pal, eye, near);
  }
  clock(ctx, x, top + 2.13, seed, pal, eye, eye.see(1, 2, 3.6));
  // Buttresses hold its corners.
  const prop = [x - 1.3, foot, x - 1.24, foot - 1, x - 1.12, foot - 1.15, x - 1.12, foot - 2.2, x - 0.84, foot - 2.5, x - 0.84, foot];
  fill(ctx, prop, pal.card, near);
  outline(ctx, [prop], pal, eye, { width: 0.4, alpha: near });
  CAPS[spire](ctx, x, top, pal, eye, near);
  if (!near) return;
  if (tip) {
    // What stands on top of it.
    const [a, b] = [x + (spire === 'saddle' ? 0.28 : 0), top - tip];
    ctx.beginPath();
    follow(ctx, [a, b + 0.1, a, b - 1.15]);
    follow(ctx, [a - 0.28, b - 0.5, a + 0.28, b - 0.5]);
    scratch(ctx, pal, eye, near);
    put(ctx, COCK, a, b - 1.1, pal, eye, { turn: seed % 2 ? 1 : -1 });
  }
  if (seed % 3 === 0) birds(ctx, x + 1.4, top - 4, 6, seed, pal, eye);
}

// Squared stones at both corners of a tower.
function quoins(ctx, at, half, tall) {
  for (let v = 0.02, i = 0; v < tall; v += 0.3, i++) for (const s of [-1, 1]) {
    const w = i % 2 ? 0.38 : 0.24;
    piece(ctx, at, s > 0 ? half - w : -half, v, w, 0.27);
  }
}

// A square tower up to where its roof begins. It goes back so far to the side.
const LIFT = UP / ASIDE;
function shaft(ctx, { x, foot, half, tall, back, seed }, pal, eye) {
  const [right, top] = [x + half, foot - tall];
  const body = [x - half, foot, x - half, top, right, top, right, foot];
  const flank = [right, foot, right, top, right + back, top - back * LIFT, right + back, foot - back * LIFT];
  fill(ctx, flank, tinted(pal.shade, pal.land, 1.8));
  hatching(ctx, tall - 0.2, 2.8, 0.75 * eye.see(1, 1.5, 3), pal, eye, (u) => follow(ctx, [right, foot - u, right + back, foot - u - back * LIFT]));
  outline(ctx, [flank], pal, eye);
  fill(ctx, body, pal.land);
  const at = plane(x, foot, 1, 0, 0, -1);
  courses(ctx, at, { deep: tall, from: () => -half, to: () => half, step: 0.3, each: 0.5, bare: -0.2, seed }, pal, eye);
  const small = sketch(eye, half, 1, 2, 5, 9);
  hatching(ctx, 0.8 * half, 1.9, 0.7 * small, pal, eye, (u) => {
    dash(ctx, at(half - u - 0.12, tall * (1 - 0.15 * speck(u, seed))), at(half - u - 0.12, (tall * 0.7 * u) / half + 0.5 * speck(seed, u)));
  });
  outline(ctx, [body], pal, eye);
}

// Teeth on a square tower.
function teeth(ctx, x, top, half, back, pal, eye) {
  const [wide, n] = [half + 0.2, Math.round(half * 3)];
  const edge = (ax, ay, bx, by, many) => {
    const line = [ax, ay + 0.15];
    for (let i = 0; i < many; i++) for (const [t, up] of [[i, 0.85], [i + 0.58, 0.85], [i + 0.58, 0.45], [i + 1, 0.45]]) {
      const k = Math.min(1, t / (many - 0.42));
      line.push(ax + (bx - ax) * k, ay + (by - ay) * k - up);
    }
    return [...line.slice(0, -2), bx, by + 0.15];
  };
  const side = edge(x + wide, top, x + wide + back, top - back * LIFT, 2);
  const front = edge(x - wide, top, x + wide, top, n);
  for (const [l, color] of [[side, tinted(pal.shade, pal.card, 2.4)], [front, pal.card]]) {
    ctx.beginPath();
    follow(ctx, l);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    scratch(ctx, pal, eye);
  }
  press(ctx, [[x - wide, top + 0.15, x, top + 0.15, x + wide, top + 0.15]], pal, eye, 1, 0.7);
}

// A flag on a pole.
function flag(ctx, x, y, pal, eye) {
  ctx.beginPath();
  follow(ctx, [x, y, x, y - 1.9]);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(hair(eye), 0.07);
  ctx.stroke();
  fill(ctx, [x, y - 1.9, x + 1.05, y - 1.62, x + 0.8, y - 1.42, x + 1, y - 1.18, x, y - 1.1], pal.red);
  outline(ctx, [[x, y - 1.9, x + 1.05, y - 1.62, x + 0.8, y - 1.42, x + 1, y - 1.18, x, y - 1.1]], pal, eye, { width: 0.3 });
}

const CAPS = {
  spire(ctx, x, top, pal, eye, near) {
    const spire = [x - 1.3, top, x, top - 4.8, x + 1.3, top];
    fill(ctx, spire, pal.red);
    const dark = [x + 0.45, top, x, top - 4.8, x + 1.65, top - 0.2, x + 1.3, top];
    fill(ctx, dark, tinted(pal.ink, pal.red, 0.3));
    courses(ctx, (u, v) => [x + u, top - 4.8 + v], { deep: 4.8, from: (v) => -v * 0.27, to: (v) => v * 0.29, step: 0.28, each: 0.22, bare: 0.3, seed: 8 }, pal, eye);
    outline(ctx, [spire], pal, eye);
    outline(ctx, [dark], pal, eye, { width: 0.4 });
    if (!near) return;
    // A small window.
    fill(ctx, [x - 0.62, top - 1, x - 0.62, top - 1.5, x - 0.36, top - 1.95, x - 0.1, top - 1.5, x - 0.1, top - 1], pal.card, near);
    outline(ctx, [[x - 0.62, top - 1, x - 0.62, top - 1.5, x - 0.36, top - 1.95, x - 0.1, top - 1.5, x - 0.1, top - 1]], pal, eye, { width: 0.4, alpha: near });
    ctx.beginPath();
    arch(ctx, plane(x - 0.36, top - 1.02, 1, 0, 0, -1), -0.14, 0, 0.28, 0.5, 0.5);
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = near;
    ctx.fill();
    ctx.globalAlpha = 1;
  },
  // A roof like that of a house, with a gable on the right.
  saddle(ctx, x, top, pal, eye) {
    const gable = [x + 1, top, x + 1.28, top - 2, x + 1.55, top - 0.27];
    fill(ctx, gable, tinted(pal.shade, pal.land, 1.8));
    outline(ctx, [gable], pal, eye, { width: 0.4 });
    const roof = [x - 1.2, top + 0.12, x - 0.92, top - 2.1, x + 1.48, top - 2.1, x + 1.2, top + 0.12];
    const [at, o] = [(u, v) => [x + 0.28 - v * 0.126 + u, top - 2.1 + v], { deep: 2.22, from: () => -1.2, to: () => 1.2, step: 0.28, each: 0.26, bare: 0.3, seed: 31 }];
    fill(ctx, roof, tinted(pal.red, pal.land, 0.88));
    slant(ctx, at, o, true, pal, eye);
    courses(ctx, at, o, pal, eye);
    outline(ctx, [roof], pal, eye);
    press(ctx, [[x - 1.2, top + 0.12, x, top + 0.12, x + 1.2, top + 0.12], [x + 1.2, top + 0.12, x + 1.34, top - 1, x + 1.48, top - 2.1]], pal, eye);
  },
  onion(ctx, x, top, pal, eye) {
    // How wide it is on the way up, and the same as a line around it.
    const bulb = [[1.1, 0], [1.05, 0.22], [0.78, 0.4], [1.02, 0.7], [1.28, 1.15], [1.16, 1.65], [0.72, 2.1], [0.3, 2.45], [0.1, 2.85], [0, 3.3]];
    const arc = (k) => bulb.flatMap(([w, v]) => [x + w * k, top + 0.1 - v]);
    const round = (k, off = 0) => {
      const line = arc(k);
      ctx.moveTo(line[0] + off, line[1] + off);
      for (let i = 2; i < line.length - 2; i += 2) ctx.quadraticCurveTo(line[i] + off, line[i + 1] + off, (line[i] + line[i + 2]) / 2 + off, (line[i + 1] + line[i + 3]) / 2 + off);
      ctx.lineTo(x + off, top - 3.2 + off);
    };
    band(ctx, arc(-1), arc(1), pal.red);
    band(ctx, arc(0.3), arc(1), tinted(pal.ink, pal.red, 0.3));
    // Ribs, and the ring it stands on.
    ctx.beginPath();
    for (const k of eye.see(1, 3, 3.1) ? [-0.72, -0.38, 0, 0.38, 0.72] : [-0.45, 0.3]) round(k);
    scratch(ctx, pal, eye, 0.8);
    ctx.beginPath();
    for (const k of [-1, 1]) for (const off of [0, nib(0.5, eye)]) round(k, off);
    follow(ctx, [x - 1.1, top + 0.1, x, top + 0.24, x + 1.1, top + 0.1]);
    follow(ctx, [x - 0.78, top - 0.3, x, top - 0.18, x + 0.78, top - 0.3]);
    scratch(ctx, pal, eye);
  },
  battle(ctx, x, top, pal, eye) {
    flag(ctx, x + 0.3, top - 0.4, pal, eye);
    teeth(ctx, x, top, 1, 0.55, pal, eye);
  },
};

// The strong tower of a town that was fought over. It stands where a house would.
const KEEP = { tall: 4.4, back: 0.95 };
const stout = ({ r }) => Math.min(1.5, 0.85 * r);
function keep(ctx, o, pal, eye) {
  const { x, y, lit, seed } = o;
  const half = stout(o);
  const { tall, back } = KEEP;
  cast(ctx, x + half, y, 2, ASIDE, pal, eye);
  shaft(ctx, { x, foot: y, half, tall, back, seed }, pal, eye);
  const at = plane(x, y, 1, 0, 0, -1);
  const seen = eye.see(0.3, 2.4, 4.5);
  if (seen) {
    ctx.beginPath();
    quoins(ctx, at, half, tall - 0.3);
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = seen;
    ctx.fill();
    scratch(ctx, pal, eye, seen);
  }
  windows(ctx, at, [[-0.55, tall - 1.5, 0.3, 0.7], [0.25, tall - 1.5, 0.3, 0.7], [-0.15, tall - 3, 0.3, 0.7]], { lit, sharp: true }, pal, eye);
  door(ctx, at, -0.35, 0.7, 1.2, { round: true, steps: 2 }, pal, eye);
  flag(ctx, x + 0.4, y - tall - 0.4, pal, eye);
  teeth(ctx, x, y - tall, half, back, pal, eye);
}

// The bell of a market hall hangs in a small turret on its roof.
function lantern(ctx, o, pal, eye) {
  const [a, b] = ridge(o, crest(o) * 0.45);
  const body = [a - 0.36, b + 0.3, a - 0.36, b - 0.72, a + 0.36, b - 0.72, a + 0.36, b + 0.1];
  const cap = [a - 0.55, b - 0.66, a, b - 1.6, a + 0.55, b - 0.66];
  fill(ctx, body, pal.land);
  ctx.beginPath();
  arch(ctx, plane(a, b, 1, 0, 0, -1), -0.2, 0.08, 0.4, 0.58, 0);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.8 * eye.see(0.4, 0.8, 1.6);
  ctx.fill();
  ctx.globalAlpha = 1;
  fill(ctx, cap, tinted(pal.red, pal.land, 0.8));
  fill(ctx, [a + 0.12, b - 0.66, a, b - 1.6, a + 0.55, b - 0.66], tinted(pal.ink, pal.red, 0.3));
  outline(ctx, [body, cap], pal, eye, { width: 0.4 });
}

const COCK = [['flat', 'ink', 6, [0.46, -0.42, 0.37, -0.47, 0.37, -0.58, 0.31, -0.53, 0.27, -0.61, 0.23, -0.53, 0.17, -0.55, 0.17, -0.42, 0.06, -0.27, -0.09, -0.25, -0.19, -0.35, -0.2, -0.55, -0.3, -0.66, -0.43, -0.64, -0.52, -0.5, -0.5, -0.34, -0.38, -0.46, -0.42, -0.24, -0.26, -0.05, 0, 0.04, 0.2, -0.04, 0.32, -0.22, 0.34, -0.38]]];

function clock(ctx, x, y, seed, pal, eye, seen) {
  if (!seen) return;
  const near = eye.see(1, 3, 6);
  ctx.beginPath();
  ctx.arc(x, y, 0.48, 0, 7);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  ctx.arc(x, y, 0.4, 0, 7);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    follow(ctx, [x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.34, x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4]);
  }
  scratch(ctx, pal, eye, near);
  const a = speck(seed, 1) * 6.28;
  const b = a + 1.6 + speck(1, seed) * 1.8;
  ctx.beginPath();
  follow(ctx, [x + Math.cos(a) * 0.32, y + Math.sin(a) * 0.32, x, y, x + Math.cos(b) * 0.2, y + Math.sin(b) * 0.2]);
  ctx.lineWidth = Math.max(hair(eye), 0.05);
  ctx.globalAlpha = seen;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The gate towards us, between two small towers of its own.
function gate(ctx, { x, y, lit, seed }, pal, eye) {
  if (!eye.near(x, y - 2, 4)) return;
  const box = [x - 0.9, y + 0.5, x - 0.9, y - 3, x + 0.9, y - 3, x + 0.9, y + 0.5];
  for (const s of [-1, 1]) tower(ctx, x + s * 1.42, y + 0.1, { w: 0.56, h: 2.9, hat: 1.5 }, pal, eye);
  fill(ctx, box, pal.card);
  const at = plane(x, y + 0.5, 1, 0, 0, -1);
  courses(ctx, at, { deep: 3.5, from: () => -0.9, to: () => 0.9, step: 0.31, each: 0.5, bare: -0.1, seed: 21 + seed }, pal, eye);
  outline(ctx, [box], pal, eye);
  const seen = eye.see(1, 2, 4);
  if (!seen) return;
  const stones = eye.see(0.3, 2.4, 4.5);
  const hole = () => {
    ctx.beginPath();
    arch(ctx, at, -0.6, 0, 1.2, 1.95, 0);
  };
  if (stones) {
    // A ring of long stones around the arch.
    ctx.beginPath();
    arch(ctx, at, -0.82, 0, 1.64, 2.2, 0);
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = stones;
    ctx.fill();
    for (let i = 0; i <= 10; i++) {
      const a = (i * Math.PI) / 10;
      dash(ctx, at(Math.cos(a) * 0.55, 1.35 + Math.sin(a) * 0.55), at(Math.cos(a) * 0.84, 1.35 + Math.sin(a) * 0.86));
    }
    for (const v of [0.35, 0.7, 1.05]) for (const s of [-1, 1]) dash(ctx, at(s * 0.6, v), at(s * 0.82, v));
    scratch(ctx, pal, eye, stones);
  }
  hole();
  ctx.fillStyle = tinted(pal.ink, pal.land, 0.85);
  ctx.globalAlpha = seen;
  ctx.fill();
  if (stones) {
    // The iron grate is drawn up, and the doors stand open.
    ctx.beginPath();
    for (let u = -0.45; u < 0.5; u += 0.15) dash(ctx, at(u, 1.93 - Math.abs(u) * 0.35), at(u, 1.12));
    for (const v of [1.3, 1.52, 1.72]) dash(ctx, at(-0.55 + (v - 1.3) * 0.3, v), at(0.55 - (v - 1.3) * 0.3, v));
    ctx.strokeStyle = pal.card;
    ctx.lineWidth = hair(eye);
    ctx.globalAlpha = 0.8 * stones;
    ctx.stroke();
    for (const s of [-1, 1]) {
      const leaf = [...at(s * 0.6, 0), ...at(s * 0.6, 1.3), ...at(s * 0.38, 1.12), ...at(s * 0.38, 0.12)];
      fill(ctx, leaf, tinted(pal.soft, pal.card, 0.85), stones);
      outline(ctx, [leaf], pal, eye, { width: 0.35, alpha: stones });
    }
  }
  hole();
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  for (const u of [-0.42, 0.18]) piece(ctx, at, u, 2.5, 0.24, 0.42);
  ctx.fillStyle = lit ? LIT : pal.ink;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
  const roof = [x - 1.05, y - 2.9, x - 0.6, y - 4, x + 0.6, y - 4, x + 1.05, y - 2.9];
  fill(ctx, roof, tinted(pal.red, pal.land, 0.66));
  courses(ctx, (u, v) => [x + u, y - 4 + v], { deep: 1.1, from: (v) => -0.6 - v * 0.41, to: (v) => 0.6 + v * 0.41, step: 0.27, each: 0.24, bare: 0.4, seed: 5 }, pal, eye);
  outline(ctx, [roof], pal, eye);
}

// The ruts of a path that loses itself in the grass after a while.
function ruts(ctx, line, wide, seed, pal, eye, alpha = 0.6) {
  const long = Math.hypot(line[2] - line[0], line[3] - line[1]) + Math.hypot(line[4] - line[2], line[5] - line[3]);
  const seen = alpha * eye.see(wide, 1.7, 2.3);
  if (seen < 0.03) return;
  const spot = (t, off) => {
    const [i, j, k] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
    return [i * line[0] + j * line[2] + k * line[4] + off, i * line[1] + j * line[3] + k * line[5] + off * 0.35];
  };
  const n = Math.round(long * 3);
  // From afar one only sees its edges.
  for (const [rows, much] of [[[0, 4], 1], [[1, 2, 3], eye.see(wide, 5, 9)]]) {
    if (!much) continue;
    ctx.beginPath();
    for (const r of rows) {
      const off = (r / 4 - 0.5) * wide;
      for (let i = 0; i < n; i++) {
        if (speck(seed + i, r * 1.3) < (r % 4 ? 0.5 : 0.25) + 0.7 * (i / n) ** 2) continue;
        follow(ctx, [...spot(i / n, off), ...spot((i + 0.45) / n, off), ...spot((i + 0.85) / n, off)]);
      }
    }
    scratch(ctx, pal, eye, seen * much);
  }
}

// Trodden earth from the gate to the square and on to every door.
function streets(ctx, { x, y, wide, deep, walled, own }, { square: [a, b], room }, ways, seen, pal, eye) {
  const path = () => {
    ctx.beginPath();
    for (const [p, q] of ways) {
      ctx.moveTo(p, q);
      ctx.quadraticCurveTo(p + (a - p) * 0.12, q + (b - q) * 0.65, a, b);
    }
    ctx.moveTo(a + room, b);
    ctx.ellipse(a, b, room, room * 0.5, 0, 0, 7);
  };
  ctx.lineCap = 'butt';
  path();
  ctx.strokeStyle = ctx.fillStyle = tinted(pal.road, pal.land, 0.13);
  ctx.lineWidth = 0.95;
  ctx.globalAlpha = seen;
  ctx.stroke();
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1;
  ways.forEach(([p, q], i) => ruts(ctx, [p, q, p + (a - p) * 0.12, q + (b - q) * 0.65, a, b], 0.8, own + i, pal, eye, 0.45));
  // An open town has roads on both sides that are lost in the grass.
  if (!walled) for (const s of [-1, 1]) ruts(ctx, [a + s * room * 0.8, b + 0.3, x + s * wide * 0.8, y + deep * 0.5, x + s * wide * 1.25, y + deep * (0.4 + 0.5 * speck(own, s))], 1.1, own + s, pal, eye);
  // Stones on the square.
  const cobbles = eye.see(0.3, 3, 5.5);
  if (!cobbles) return;
  ctx.beginPath();
  for (let v = -room * 0.5; v < room * 0.5; v += 0.15) {
    const half = room * Math.sqrt(Math.max(0, 1 - (v / room / 0.5) ** 2));
    for (let u = -half; u < half; u += 0.3) {
      const [p, q] = [a + u + 0.1 * speck(v, u + own), b + v];
      if (Math.sin(p * 2.1 + own) + Math.sin(q * 3.3 - p) < 0.35) continue;
      ctx.moveTo(p, q);
      ctx.quadraticCurveTo(p + 0.12, q - 0.13, p + 0.25, q);
    }
  }
  scratch(ctx, pal, eye, 0.7 * cobbles);
}

// What stands by the front of a house, and what hangs over its door.
const YARDS = {
  cottage: ['bush', 'skep', 'block', 'bench', 'bush'],
  townhouse: ['barrel', 'bench', 'bush', 'sacks'],
  workshop: ['logs', 'barrel', 'cart', 'trough'],
  inn: ['bench', 'barrel', 'trough'],
  barn: ['hay', 'cart', 'trough', 'hay'],
  merchant: ['sacks', 'barrel', 'sacks', 'bench'],
  lodge: ['bush', 'bench', 'bush'],
  church: ['bush'],
  hall: ['sacks', 'barrel'],
  keep: ['barrel', 'bench'],
};
// How wide to each side and how tall these are.
const ROOM = { well: [0.7, 1.6], stall: [1.1, 1.5], cart: [1.3, 1.2], hay: [0.8, 1.7], logs: [0.75, 0.6], washing: [1.4, 1.2], bush: [0.7, 0.8], tree: [0.9, 2.6], bench: [0.65, 0.3], trough: [0.6, 0.4], sacks: [0.45, 0.5], barrel: [0.3, 0.6], block: [0.35, 0.7], skep: [0.4, 0.8], dog: [0.35, 0.4], hen: [0.2, 0.3], goose: [0.3, 0.6], cat: [0.2, 0.3], pig: [0.5, 0.5], duck: [0.3, 0.3], horse: [0.9, 1.45], foal: [0.55, 0.9], cow: [0.8, 1.25], calf: [0.5, 0.75], sheep: [0.5, 0.7], lamb: [0.3, 0.4], anvil: [0.4, 0.5], nets: [1.15, 1.55], boat: [1.1, 0.6], keel: [1.25, 0.8], rack: [0.95, 1.4], baskets: [0.55, 0.5], casks: [0.75, 1], table: [1, 0.95], wheel: [0.42, 0.85], frame: [1.2, 1.15], sawbuck: [0.85, 1.15], stack: [0.95, 1.2], trunk: [1.2, 0.55], stump: [0.35, 0.35], grindstone: [0.45, 0.85], millstone: [0.5, 0.85], scarecrow: [0.65, 1.45], oven: [0.7, 1.2], shelter: [1.2, 1.5], wagon: [1.25, 1.6], bell: [0.7, 1.95], maypole: [1.35, 3.6], plough: [1, 0.75], sweep: [1.1, 2], shrine: [0.4, 1.95], column: [0.65, 2.2], pins: [1, 0.5], hearth: [1, 1.7], rear: [1, 1.3], canopy: [1.4, 1.9], booth: [1.1, 1.5], plank: [0.1, 0.5], gardener: [0.7, 1.2], monk: [0.3, 1.2] };

// Tufts, pebbles and scratches on the bare ground inside the walls.
function yard(ctx, { x, y, size, wide, deep, seed }, pal, eye) {
  const seen = eye.see(0.3, 2.2, 4.5);
  if (!seen) return;
  ctx.beginPath();
  for (let i = 0; i < size * 34; i++) {
    const [a, far] = [6.283 * speck(seed, i), Math.sqrt(spread(i)) * 0.95];
    const [u, v] = [x + Math.cos(a) * far * wide, y + Math.sin(a) * far * deep];
    if (Math.sin(u * 1.1 + seed) + Math.sin(v * 2.3 - u * 0.6) < -0.2) continue;
    const luck = speck(i, seed);
    if (luck < 0.5) {
      const tall = 0.14 + 0.3 * luck;
      for (const k of [-0.11, 0.02, 0.13]) {
        ctx.moveTo(u + k * 0.4, v);
        ctx.quadraticCurveTo(u + k * 0.5, v - tall * 0.6, u + k * 1.3, v - tall);
      }
    } else if (luck < 0.75) {
      ctx.moveTo(u, v);
      ctx.quadraticCurveTo(u + 0.06, v - 0.12, u + 0.15, v);
    } else follow(ctx, [u, v, u + 0.5 * luck, v]);
  }
  scratch(ctx, pal, eye, 0.75 * seen);
}

// The square is where a town has the most room.
function middle({ x, y, wide, deep }, houses) {
  let [square, room] = [[x, y + deep * 0.3], 0];
  for (let i = 0; i < 60; i++) {
    const [a, far] = [i * 2.4, Math.sqrt(i / 60) * 0.72];
    const [u, v] = [x + Math.cos(a) * far * wide, y + Math.sin(a) * far * deep];
    let open = (0.95 - far) * wide;
    for (const o of houses) open = Math.min(open, Math.hypot(Math.max(0, Math.abs(u - o.x) - o.r), Math.max(0, v - o.y, o.y - o.r * 1.5 - v) * 2));
    if (open > room) [square, room] = [[u, v], open];
  }
  return { square, room: Math.max(1, Math.min(2.6, room * 0.75)) };
}

// Where everything in a town stands. It is the same at every zoom.
function plan({ x, y, size, wide, deep, walled, own, orchard }, houses, { square: [a, b] }) {
  const roll = dice(own + 11);
  const out = [];
  const inside = (u, v, far) => Math.hypot((u - x) / wide, (v - y) / deep) < far;
  // Everything on the sheet that must not be covered: [left, top, right, low]. Nobody stands
  // right behind the gate either, where they could not be seen.
  const taken = houses.map(extent);
  if (walled) taken.push([x - 2, y + deep - 3.9, x + 2, y + deep + 0.5]);
  // Whether something so wide and so tall can stand there and be seen.
  const free = (u, v, w, h) => !taken.some((b) => u + w > b[0] && u - w < b[2] && v > b[1] && v - h * 0.75 < b[3]);
  const claim = (u, v, w, h) => taken.push([u - w, v - h, u + w, v + 0.1]);
  // How much room a tree takes up.
  const crowned = (size) => [0.5 * size, 1.45 * size];
  const add = (what, u, v, more = {}) => {
    const [w, h] = what === 'tree' ? crowned(more.size) : ROOM[what] ?? [0.22, 1];
    claim(u, v, w, h);
    out.push({ what, x: u, y: v, seed: Math.floor(roll() * 9999), turn: roll() < 0.5 ? -1 : 1, ...more });
  };
  const crowd = (u, v, many) => {
    for (let i = 0; i < many; i++) {
      const [p, q] = [u + (i - (many - 1) / 2) * 0.62 + 0.2 * (roll() - 0.5), v + 0.3 * (roll() - 0.5)];
      if (free(p, q, 0.1, 0.6)) add(roll() < 0.12 ? 'child' : 'person', p, q, { turn: i < many / 2 ? 1 : -1 });
    }
  };
  if (own % 5 === 1) add('tree', a, b, { size: 3.4 });
  else add(own % 5 === 2 ? 'cross' : 'well', a, b);
  crowd(a + 1.2, b + 0.35, 2);
  // Now and then somebody juggles for whoever passes.
  if (own % 3 === 0 && free(a - 1.3, b + 0.7, 0.2, 0.6)) {
    add('juggler', a - 1.3, b + 0.7);
    crowd(a - 2.2, b + 0.8, 1);
  }
  for (const [u, v] of [[-2.5, -0.3], [2.6, -0.4], [-1.4, 1.35], [1.7, 1.4], [0.2, -1.6]]) {
    const [p, q] = [a + u, b + v];
    if (out.length > 2 + size * 1.6 || !inside(p, q, 0.86) || !free(p, q, 1.1, 1.2)) continue;
    add('person', p + 0.2, q - 0.12);
    add('stall', p, q);
    crowd(p - 0.1, q + 0.45, 1 + Math.round(1.4 * roll()));
  }
  // Every house has something of its own by the door.
  for (const o of houses) {
    const what = pick(YARDS[o.kind], roll());
    const u = o.x - o.side * (o.r * 0.95 - ROOM[what][0] * 0.5);
    if (o.kind !== 'church') add(what, u, o.y + 0.16);
    if (o.kind === 'inn') crowd(o.x + o.side * o.r * 0.8, o.y + 0.5, 2);
  }
  // The rest goes wherever there is room left.
  const some = (many, w, h, make, far = walled ? 0.82 : 1.02) => {
    for (let i = 0, n = 0; i < 40 && n < many; i++) {
      const [t, d] = [roll() * 6.283, Math.sqrt(roll()) * far];
      const [u, v] = [x + Math.cos(t) * d * wide, y + Math.sin(t) * d * deep];
      if (!inside(u, v, far) || !free(u, v, w, h)) continue;
      make(u, v);
      n++;
    }
  };
  const plots = (many) => some(many, 1.9, 2.1, (u, v) => {
    claim(u, v, 1.9, 1.7);
    out.push({ what: 'garden', x: u - 1.7, y: v, seed: Math.floor(roll() * 9999) });
  }, walled ? 0.74 : 1.02);
  // A tree is as large as it can be without hiding anybody.
  const trees = (many) => some(many, 0.8, 2.4, (u, v) => {
    const most = 1.9 + 0.9 * roll();
    add('tree', u, v, { size: [most, 0.85 * most].find((size) => free(u, v, ...crowned(size))) ?? 1.7 });
  });
  plots(1);
  trees(2);
  plots(Math.round(size * 0.35));
  // People first, so that the rest leaves room for them.
  some(Math.round(size * 1.8), 0.5, 1, (u, v) => crowd(u, v, roll() < 0.5 ? 1 : 2));
  trees(Math.round(size * 1.2));
  some(1, 1.4, 1.2, (u, v) => add('washing', u, v));
  some(1, 0.9, 1.2, (u, v) => add('cart', u, v));
  some(1, 0.75, 0.6, (u, v) => add('logs', u, v));
  some(Math.round(size * 0.8), 0.6, 0.8, (u, v) => add('bush', u, v));
  // A child with geese.
  some(1, 1.3, 0.6, (u, v) => {
    add('child', u - 1.2, v, { turn: 1 });
    for (let i = 0; i < 4; i++) add('goose', u - 0.4 + i * 0.58, v + 0.3 * (roll() - 0.5), { turn: 1 });
  });
  some(2, 0.4, 0.3, (u, v) => add('dog', u, v));
  some(5, 0.2, 0.2, (u, v) => add('hen', u, v));
  // Fruit trees in two rows.
  if (orchard) some(1, 2.6, 2.6, (u, v) => {
    for (let i = 0; i < 6; i++) add('tree', u - 1.7 + (i % 3) * 1.5 + (i > 2 ? 0.5 : 0), v - (i > 2 ? 0 : 1.1), { size: 1.7 });
  });
  return out;
}

const GARDEN = 2.7; // how wide a garden is
const PEOPLE = { child, guard, juggler, smith, hewer, shepherd, carrier, gardener, fellow, monk };

function thing(ctx, t, pal, eye) {
  const { what, x, y, seed, turn, size = 1, scale = 1 } = t;
  if (what === 'tree') fruit(ctx, x, y, size, seed, pal, eye, t.form);
  else if (what === 'timber') timber(ctx, t, pal, eye);
  else if (what === 'poplar') poplar(ctx, x, y, size, seed, pal, eye);
  else if (what === 'willow') willow(ctx, x, y, size, seed, pal, eye);
  else if (what === 'bush') bush(ctx, x, y, 1 + 0.6 * speck(seed, 3), seed, pal, eye);
  else if (what === 'garden') garden(ctx, t.wide ? x - t.wide / 2 - t.lean * (0.2 * t.rows + 0.1) : x, y, t.wide ?? GARDEN, seed, pal, eye, t);
  else if (what === 'pond') pond(ctx, t, pal, eye);
  else if (what === 'railing') for (const l of t.lines) FENCES[t.made](ctx, l.map((v, i) => v + (i % 2 ? y : x)), pal, eye);
  else if (what === 'person' || PEOPLE[what]) put(ctx, PEOPLE[what] ?? someone(seed), x, y, pal, eye, { size: what === 'child' ? 0.75 : 1.1, turn, seed, shadow: 0.5 });
  else put(ctx, THINGS[what], x, y, pal, eye, { size: YOUNG[what] ? 0.6 : scale, turn, seed, shadow: ROOM[what]?.[0] ?? 0.4, high: ROOM[what]?.[1] });
}

// Whether all of it stands on land, if somebody knows where that is.
function firm({ what, x, y, wide = GARDEN, lines }, dry) {
  if (!dry) return true;
  const half = what === 'garden' ? wide / 2 : lines ? Math.max(...lines.flat().filter((_, i) => i % 2 === 0).map(Math.abs)) : ROOM[what]?.[0] ?? 0.2;
  return dry(x, y, half);
}

// Who can be found on a roof, in some towns.
const FINDS = [
  (ctx, o, pal, eye) => o.stack && put(ctx, THINGS.nest, ...smokestack(o), pal, eye, { size: 0.9, turn: o.side }),
  (ctx, o, pal, eye) => put(ctx, THINGS.cat, ...ridge(o, crest(o) * (o.stack * o.long > crest(o) / 2 ? 0.12 : 0.88)), pal, eye, { turn: o.side, seed: o.seed }),
  (ctx, o, pal, eye) => {
    for (const [i, u] of [0.1, 0.65, 1.6, 2.1, 2.6, 3.5].entries()) if (u < crest(o) && (!o.stack || Math.abs(u - o.stack * o.long) > 0.65)) put(ctx, THINGS.pigeon, ...ridge(o, u), pal, eye, { turn: i % 3 ? 1 : -1 });
  },
  roofer,
];

// A man on a ladder mends the roof.
function roofer(ctx, o, pal, eye) {
  const seen = eye.see(0.4, 3, 6);
  if (!seen) return;
  const [a, b] = [o.x + o.turn * (o.r + o.long * 0.55 * ASIDE), o.y - o.long * 0.55 * UP];
  const [foot, head] = [[a + o.turn * 0.9, b + 0.25], [a - o.turn * 0.35, b - o.high - 1.15]];
  const at = plane(...foot, 0.32, 0.05, head[0] - foot[0], head[1] - foot[1]);
  ctx.beginPath();
  for (const u of [0, 1]) beam(ctx, at, [u, 0, u, 1, 0.12]);
  for (let v = 0.06; v < 1; v += 0.08) dash(ctx, at(0, v), at(1, v));
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
  put(ctx, smith, ...at(0.5, 0.66), pal, eye, { turn: -o.turn });
}

// From afar there is room for the walls, the roof and one thin line around them.
const tiny = (eye) => !eye.see(1, 1.15);
function glimpse(ctx, o, pal, eye) {
  const { x, y, r, turn: s, high, top, long, roof } = o;
  const [a, b, c] = [s * ASIDE * long, UP * long, crest(o)];
  const w = 1.15 * r;
  const wall = [x - s * r, y, x - s * r, y - high, x, y - top, x + s * r, y - high, x + s * r + a, y - b - high, x + s * r + a, y - b, x + s * r, y];
  const slope = [x, y - top, x + s * ASIDE * c, y - top - UP * c, x + s * w + a, y - b - high, x + s * w, y - high + 0.1];
  const gable = [x - s * w, y - high + 0.1, x, y - top, x + s * w, y - high + 0.1];
  const lines = [wall, slope, roof === 'hip' ? [...gable, gable[0], gable[1]] : gable];
  if (o.wing) {
    // So far up the sheet the wing is behind the house.
    const [near, far, foot, up, rise] = [x - s * 0.5 * r, x - s * (r + o.wing), y - UP * 1.1, 0.88 * high, 0.85 * r + UP * 0.8 * r];
    const [part, ledge] = [[near, foot, far, foot, far, foot - up, near, foot - up], [near, foot - up, far - s * 0.1, foot - up, far + s * 0.4 * r, foot - up - rise, near, foot - up - rise]];
    flat(ctx, part, o.kind === 'barn' ? pal.soft : lime(pal));
    flat(ctx, ledge, washed(o, true, pal));
    lines.push(part, ledge);
  }
  flat(ctx, wall, lime(pal));
  if (s > 0) flat(ctx, [x + r, y, x + r, y - high, x + r + a, y - b - high, x + r + a, y - b], pal.shade);
  flat(ctx, slope, washed(o, s < 0, pal));
  if (roof === 'hip') flat(ctx, gable, washed(o, true, pal));
  ctx.beginPath();
  for (const l of lines) follow(ctx, l);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.42 * eye.px;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // A door, or a light.
  ctx.fillStyle = o.lit ? LIT : pal.ink;
  const big = o.lit ? 0.5 : 0.22;
  ctx.fillRect(x - big - 0.2 * o.side, y - 0.55 * high, 2 * big, 0.55 * high);
}
function flat(ctx, line, color) {
  ctx.beginPath();
  follow(ctx, line);
  ctx.fillStyle = color;
  ctx.fill();
}

// A house with all that belongs to it. The part further back is drawn sooner.
function build(list, o, pal, ctx, eye) {
  if (tiny(eye) && o.kind !== 'keep') return list.push([o.y, () => glimpse(ctx, o, pal, eye)]);
  if (o.kind === 'dovecote') return list.push([o.y, () => dovecote(ctx, o, pal, eye)]);
  if (o.kind === 'keep') return list.push([o.y, () => keep(ctx, o, pal, eye)]);
  if (o.kind === 'granary') list.push([o.y - o.long * UP, () => stilts(ctx, o, pal, eye)]);
  list.push([o.y - o.long * UP * 0.5, () => {
    if (o.stack && o.behind) chimney(ctx, o, pal, eye);
    side(ctx, o, pal, eye);
    if (o.stack && !o.behind) chimney(ctx, o, pal, eye);
  }]);
  if (o.kind === 'hall') list.push([o.y - o.long * UP * 0.5 + 0.01, () => lantern(ctx, o, pal, eye)]);
  else if (o.find) list.push([o.y - o.long * UP * 0.5 + 0.01, () => o.find(ctx, o, pal, eye)]);
  if (o.wing) list.push([o.y - 0.4, () => wing(ctx, o, pal, eye)]);
  list.push([o.y - 0.01, () => front(ctx, o, pal, eye)]);
  if (o.smoke) list.push([o.y, () => smoke(ctx, ...smokestack(o), o.seed, pal, eye)]);
  if (o.sign !== undefined) list.push([o.y, () => put(ctx, sign(o.sign), o.x - o.turn * (o.r + 0.02), o.y - o.high * 0.94, pal, eye, { size: 0.9, turn: -o.turn })]);
}

// Where the houses of a town stand, from the back to the front.
function spotsOf({ x, y, size, name }) {
  const roll = dice(name);
  const spots = [];
  for (let i = 0; i < Math.round(size * 2.3); i++) {
    const [a, far] = [roll() * 6.3, Math.sqrt(roll()) * 0.86];
    spots.push([x + Math.cos(a) * far * size * 3.5, y + Math.sin(a) * far * size * 1.75, 1.35 + roll() * 0.75, i]);
  }
  return spots.sort((p, q) => p[1] - q[1]);
}
const CHURCH = 2.1; // how large a town is that has one
const WALLED = 2.9;

// What a town is known for: how its church ends, its towers and its roofs, and what stands
// out among the houses.
function manner(own) {
  const luck = (i) => speck(own % 9973, i);
  return {
    spire: luck(21) < 0.4 ? 'spire' : pick(['saddle', 'onion', 'battle'], luck(22)),
    towers: own % 4 === 3 ? 'open' : luck(23) < 0.35 ? 'square' : 'round',
    roofs: luck(24) < 0.5 ? 'tiles' : pick(['thatch', 'slate', 'thatch'], luck(25)),
    pride: luck(26) < 0.35 ? 'keep' : luck(26) < 0.75 ? 'hall' : '',
    orchard: luck(27) < 0.5,
  };
}

// The houses themselves, and the church as the last of them.
function housesOf({ x, y, size, own, lit }, spots) {
  const [wide, deep] = [size * 3.5, size * 1.75];
  const kinds = ['cottage', 'townhouse', 'workshop', 'inn', 'barn', 'merchant', 'lodge', 'townhouse'];
  const houses = spots.map(([a, b, r, i]) => {
    const seed = (own + i * 7919) >>> 0;
    return home(a, b, r, seed, pick(kinds, dice(seed + 1)()), { turn: a < x + wide * 0.45 ? 1 : -1, lit });
  });
  // The keep stands at the back, where all see it, and the market hall at the front.
  const { roofs, pride } = manner(own);
  const first = { keep: size > WALLED ? 0 : -1, hall: size > 1.9 ? houses.length - (size > WALLED ? 2 : 1) : -1 }[pride] ?? -1;
  if (first >= 0) {
    const o = houses[first];
    houses[first] = { ...home(o.x, o.y, o.r, o.seed, pride, { turn: o.turn, lit }), ...(pride === 'keep' && { rise: KEEP.tall + 1, long: 1.5 }) };
  }
  // Most roofs are alike, and a few are not.
  houses.forEach((o, i) => {
    const odd = speck(own % 9973, 40 + i);
    if (o.cover === 'thatch') o.old = roofs === 'thatch' ? 0.75 : odd < 0.4 ? 0.6 : 0.1;
    else if (odd < (roofs === 'slate' ? 0.8 : 0.1)) o.slate = true;
    else o.old = 0.35 * speck(40 + i, own % 9973);
  });
  if (size > CHURCH) houses.push(home(x + 2.4, y + 0.8, 1.7, own + 77, 'church', { long: 4, lit }));
  // Where there is room, a house has a wing.
  for (const o of houses) {
    if (['church', 'cottage', 'hall', 'keep'].includes(o.kind) || o.luck < 0.3) continue;
    const [w, far] = [1.9 + 1.2 * o.luck, o.x - o.turn * (o.r + 1.3)];
    if (Math.hypot((far - x) / wide, (o.y - y) / deep) > 0.88) continue;
    if (houses.every((q) => q === o || Math.abs(q.x - far) > q.r * 1.2 + 1.4 || q.y < o.y - 2 || q.y > o.y + 3)) o.wing = w;
  }
  return houses;
}

// The outlines of all that stands in a town or a hamlet, for whatever passes behind it.
// Each has its foot on the ground at some height of the sheet.
export function outlines({ type, x, y, size, name, path = name, trade, side }) {
  const own = hash(path);
  const out = [];
  const house = (o) => {
    if (o.kind === 'keep') {
      const [half, { tall, back }] = [stout(o), KEEP];
      out.push({ foot: o.y, line: [o.x - half, o.y, o.x - half - 0.2, o.y - tall - 0.85, o.x + half + 0.2, o.y - tall - 0.85, o.x + half + back, o.y - tall - 0.9, o.x + half + back, o.y - back * LIFT, o.x + half, o.y] });
      return;
    }
    if (o.kind === 'hall') {
      const [u, v] = ridge(o, crest(o) * 0.45);
      out.push({ foot: o.y, line: [u - 0.36, v + 0.3, u - 0.36, v - 0.7, u, v - 1.6, u + 0.36, v - 0.7, u + 0.36, v + 0.3] });
    }
    const [s, a, b] = [o.turn, o.turn * ASIDE * o.long, UP * o.long];
    const back = o.roof === 'hip' ? 0.62 * o.r : 0;
    out.push({ foot: o.y, line: [
      o.x - s * o.r, o.y, o.x - s * 1.12 * o.r, o.y - o.high, o.x, o.y - o.top, o.x + a - s * ASIDE * back, o.y - o.top - b + UP * back,
      o.x + a + s * 1.12 * o.r, o.y - o.high - b, o.x + a + s * o.r, o.y - b, o.x + s * o.r, o.y,
    ] });
    if (!o.wing) return;
    const [p, q, foot] = [o.x - s * o.r, o.x - s * (o.r + o.wing), o.y - UP * 1.1];
    out.push({ foot, line: [p, foot, p, foot - 0.88 * o.high - 0.85 * o.r, q, foot - 0.88 * o.high - 0.85 * o.r, q, foot] });
  };
  // A tower as it is drawn by tower().
  const turret = (u, v, w, h, hat, brim = w + 0.28) => out.push({ foot: v + 0.5, line: [u - w, v + 0.5, u - w, v - h, u - brim, v - h, ...(hat ? [u, v - h - hat] : [u - brim, v - h - 0.7, u + brim, v - h - 0.7]), u + brim, v - h, u + w, v - h, u + w, v + 0.5] });
  if (type === 'hamlet') {
    for (const o of settle(own, side ?? (own % 2 ? 1 : -1), TRADES[trade] ? trade : pick(Object.keys(TRADES), dice(own)())).houses) {
      if (o.kind === 'dovecote') turret(x + o.x, y + o.y - 0.38, 0.6, 1.85, 1);
      else house({ ...o, x: x + o.x, y: y + o.y });
    }
    return out;
  }
  housesOf({ x, y, size, own }, spotsOf({ x, y, size, name })).forEach(house);
  const { spire, towers } = manner(own);
  if (size > CHURCH) {
    const { tall, line } = SPIRES[spire];
    const top = y + 0.8 - tall;
    out.push({ foot: y + 0.8, line: [x - 1, y + 0.8, x + 1, y + 0.8, x + 1.55, y + 0.5, x + 1.55, top - 0.27, ...line.map((v, i) => (i % 2 ? top : x) + v), x - 1, top] });
  }
  if (size <= WALLED) return out;
  const [wide, deep] = [size * 3.5, size * 1.75];
  for (const [u, v] of [[-1, 0], [1, 0], [Math.cos(1.35 * Math.PI), Math.sin(1.35 * Math.PI)], [Math.cos(1.65 * Math.PI), Math.sin(1.65 * Math.PI)]]) {
    const [a, b] = [x + u * wide, y + v * deep];
    if (towers === 'square') out.push({ foot: b + 0.6, line: [a - 0.85, b + 0.6, a - 0.85, b - 2.9, a - 1.1, b - 2.9, a + 0.25, b - 4.9, a + 1.6, b - 3.14, a + 1.35, b - 3.14, a + 1.35, b + 0.36, a + 0.85, b + 0.6] });
    else turret(a, b, 0.9, 3, towers === 'open' ? 0 : 2);
  }
  // The wall at the back, piece by piece, as its foot is not at one height.
  for (let i = 0; i < 16; i++) {
    const [[a, b], [c, d]] = [i, i + 1].map((n) => [x - Math.cos((Math.PI * n) / 16) * wide, y - Math.sin((Math.PI * n) / 16) * deep]);
    out.push({ foot: Math.max(b, d), line: [a, b, a, b - WALK - TOOTH, c, d - WALK - TOOTH, c, d] });
  }
  return out;
}

export function town(ctx, { x, y, size, name, path = name, lit, dry }, pal, eye) {
  if (!eye.near(x, y, 17)) return;
  const spots = spotsOf({ x, y, size, name });
  const own = hash(path);
  const place = { x, y, size, wide: size * 3.5, deep: size * 1.75, lit, own, walled: size > WALLED, church: size > CHURCH, seed: own % 997, ...manner(own) };
  const { wide, deep } = place;
  const houses = housesOf(place, spots);
  const list = [];
  if (place.church) list.push([y + 0.8, () => steeple(ctx, place, pal, eye)]);
  const [host, guest] = [0, 1].map((i) => houses[Math.floor(speck(own, 7 + i) * spots.length)]);
  if (own % 2) host.find = pick(FINDS, speck(own, 9));
  if (own % 3 && guest !== host) guest.find = pick(FINDS, speck(own, 10));
  // Smoke rises from some chimneys, unless a house in front hides them.
  if (lit) for (const o of houses) {
    const [a, b] = smokestack(o);
    const hides = ([left, top, right]) => a > left && a < right && b > top;
    o.smoke = o.stack && !o.find && o.luck < 0.4 && !houses.some((q) => q.y > o.y && hides(extent(q)));
  }
  for (const o of houses) if (eye.near(o.x, o.y - 4, 7)) build(list, o, pal, ctx, eye);
  if (place.walled) {
    ctx.beginPath();
    ctx.ellipse(x, y, wide, deep, 0, 0, 7);
    ctx.fillStyle = pal.turf;
    ctx.fill();
    yard(ctx, place, pal, eye);
  }
  const trodden = eye.see(1.2, 1.4, 3.2);
  if (trodden) {
    const core = middle(place, houses);
    const ways = houses.map((o) => [o.x + o.side * 0.6 * o.r, o.y]);
    if (place.walled) ways.push([x, y + deep]);
    streets(ctx, place, core, ways, trodden, pal, eye);
    for (const t of plan(place, houses, core)) if (firm(t, dry)) list.push([t.y, () => thing(ctx, t, pal, eye)]);
  }
  const corner = place.towers === 'square' ? bastion : tower;
  const stand = (a, up, out) => [x + Math.cos(a * Math.PI) * (wide + out), y + Math.sin(a * Math.PI) * (deep + out / 2) - up];
  if (place.walled) {
    rampart(ctx, place, false, pal, eye);
    for (const a of [1.35, 1.65]) corner(ctx, ...stand(a, 0, 0), { lit, open: place.towers === 'open' }, pal, eye);
    for (const i of [0, 1]) put(ctx, guard, ...stand(1.1 + 0.4 * i + 0.3 * speck(own, i), WALK, -0.3), pal, eye, { turn: i ? -1 : 1 });
  }
  list.sort((p, q) => p[0] - q[0]);
  for (const [, draw] of list) draw();
  if (!place.walled) return;
  for (const i of [0, 1]) put(ctx, guard, ...stand(0.14 + 0.52 * i + 0.2 * speck(i, own), WALK, -0.3), pal, eye, { turn: i ? -1 : 1 });
  rampart(ctx, place, true, pal, eye);
  for (const a of [0, 1]) corner(ctx, ...stand(a, 0, 0), { lit, open: place.towers === 'open' }, pal, eye);
  gate(ctx, { ...place, y: y + deep }, pal, eye);
  ruts(ctx, [x, y + deep + 0.55, x - 0.1, y + deep + 1.8, x + (speck(own, 5) - 0.5) * 5, y + deep + 3], 1.1, own, pal, eye);
  for (const s of [-1, 1]) put(ctx, guard, x + s * 1.15, y + deep + 0.95, pal, eye, { size: 1.1, turn: s, shadow: 0.5 });
}

// Things that stand together in a hamlet. Each says how far it reaches to both sides,
// up the sheet and to the back, and what it is made of: [what, aside, down, more].
const some = (roll, least, most) => least + Math.floor(roll() * (most - least + 1));
const row = (roll, what, many, w, d = 0, more = {}) => Array.from({ length: many }, (_, i) => [what, (((i + 0.3 + 0.4 * roll()) / many) * 2 - 1) * w, -d * roll(), { ...more }]);

// Both halves of a fence around a yard, behind what is in it and before, with a gap to
// go in and out.
function ring(roll, w, d, made) {
  const round = roll() < 0.5;
  const spot = (t) => {
    const a = t * Math.PI;
    if (round) return [Math.cos(a) * w, (Math.sin(a) - 1) * 0.5 * d];
    const [u, v] = [Math.cos(a), Math.sin(a)].map((k) => Math.max(-1, Math.min(1, k * 1.42)));
    return [u * (w - 0.3) + v * -0.3, (v - 1) * 0.5 * d];
  };
  const line = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => spot(from + ((to - from) * i) / n)).flat();
  const gap = 0.2 + 0.45 * roll();
  const behind = line(1, 2, 8).map((v, i) => v + (i % 2) * d);
  return [['railing', 0, -d, { made, lines: [behind] }], ['railing', 0, 0, { made, lines: [line(0, gap, 4), line(gap + 0.15, 1, 4)] }]];
}

const GROUPS = {
  talk: (roll) => ({ w: 0.8, h: 1.2, of: [['person', -0.34, 0, { turn: 1 }], ['person', 0.36, -0.08, { turn: -1 }], ...(roll() < 0.35 ? [['child', -0.02, 0.1]] : [])] }),
  children: (roll) => ({ w: 0.9, h: 0.9, d: 0.2, of: [['child', -0.6, 0, { turn: 1 }], ['child', 0.3, -0.15, { turn: 1 }], ...(roll() < 0.5 ? [['dog', 0.85, 0, { turn: 1 }]] : [])] }),
  washing: (roll) => (roll() < 0.5 ? { w: 1.4, h: 1.25, of: [['washing', 0, 0]] } : { w: 1.75, h: 1.25, of: [['washing', -0.35, 0], ['person', 1.4, 0.06, { turn: -1 }]] }),
  hens: (roll) => ({ w: 1.05, h: 0.9, d: 0.5, of: [...row(roll, 'hen', some(roll, 3, 5), 0.95, 0.5), ...(roll() < 0.4 ? [['person', -0.1, -0.5]] : [])] }),
  geese: (roll) => ({ w: 1.5, h: 0.9, d: 0.35, of: [['child', -1.25, -0.1, { turn: 1 }], ...row(roll, 'goose', some(roll, 3, 4), 1, 0.35, { turn: 1 }).map(([a, u, ...b]) => [a, u + 0.4, ...b])] }),
  garden: (roll) => {
    const [wide, rows, lean] = [1.9 + 1 * roll(), some(roll, 2, 3), roll() < 0.5 ? -1 : 1];
    const d = rows * 0.3 + 0.17;
    return { w: wide / 2 + 0.22 * rows + 0.1, h: d + 0.5, d, of: [['garden', 0, 0, { wide, rows, lean, made: pick(['pales', 'pales', 'hurdles', 'rails'], roll()), crops: 6 }]] };
  },
  well: (roll) => (roll() < 0.6 ? { w: 0.75, h: 1.7, of: [['well', 0, 0]] } : { w: 1.25, h: 2, of: [['sweep', -0.72, 0]] }),
  oven: (roll) => ({ w: 1.1, h: 1.2, of: [['oven', 0.3, 0], roll() < 0.6 ? ['person', -0.75, 0.08, { turn: 1 }] : ['baskets', -0.72, 0.05]] }),
  table: (roll) => ({ w: 1.15, h: 1.3, d: 0.2, of: [['table', 0, 0], ...row(roll, 'person', some(roll, 1, 3), 0.75, 0.05).map(([a, u, v, m]) => [a, u, v - 0.24, { ...m, turn: u > 0 ? -1 : 1 }]), ...(roll() < 0.4 ? [['dog', 0.5, 0.3]] : [])] }),
  pond: (roll) => {
    const [w, d, child] = [1.15 + 0.5 * roll(), 0.75 + 0.3 * roll(), roll() < 0.3 ? 0.35 : 0];
    return { w: w + 0.25 + child, h: d + 0.7, d, of: [['pond', -child, -d / 2, { wide: w, deep: d / 2 }], ...row(roll, 'duck', some(roll, 2, 4), w * 0.7, d * 0.5).map(([a, u, v, m]) => [a, u - child, v - d * 0.2, m]), ...(child ? [['child', w + child - 0.1, 0, { turn: 1 }]] : [])] };
  },
  // What a market is held around.
  square: (roll) => {
    const what = pick(['well', 'column', 'column'], roll());
    return { w: 1.05, h: 2, of: [[what, -0.2, 0], ['person', 0.75, 0.06, { turn: -1 }]] };
  },
  stall: (roll) => ({ w: 1.15, h: 2, d: 0.4, of: [['person', 0.15, -0.55], [roll() < 0.5 ? 'stall' : 'booth', 0, -0.4], ...row(roll, 'person', some(roll, 1, 2), 0.7)] }),
  cart: (roll) => (roll() < 0.5 ? { w: 1.1, h: 1.3, of: [['cart', -0.35, 0, { turn: 1 }]] } : { w: 2, h: 1.45, of: [['cart', -1.1, 0, { turn: 1 }], ['horse', 0.95, 0.05, { turn: 1 }], ...(roll() < 0.5 ? [['person', 0.1, 0.16, { turn: 1 }]] : [])] }),
  trough: (roll) => ({ w: 1.45, h: 1.4, of: [[roll() < 0.8 ? 'horse' : 'cow', -0.62, 0, { turn: 1 }], ['trough', 0.82, 0.05]] }),
  paddock: (roll) => {
    const [w, d] = [1.95 + 0.4 * roll(), 1.15 + 0.35 * roll()];
    const foal = roll() < 0.5;
    return { w, h: d + 1, d, of: [...ring(roll, w, d, pick(['rails', 'rails', 'pales', 'hurdles'], roll())), ['horse', -w * 0.4, -d * (0.45 + 0.25 * roll())], foal ? ['foal', w * 0.42, -d * 0.4] : ['horse', w * 0.42, -d * (0.25 + 0.25 * roll())]] };
  },
  fold: (roll) => {
    const [w, d] = [1.55 + 0.5 * roll(), 1.05 + 0.4 * roll()];
    return { w, h: d + 0.6, d, of: [...ring(roll, w, d, pick(['pales', 'hurdles', 'hurdles', 'drystone'], roll())), ...row(roll, 'sheep', some(roll, 3, 5), w * 0.72, d * 0.5).map(([a, u, v, m], i) => [i % 4 === 3 ? 'lamb' : a, u, v - d * 0.25, m])] };
  },
  flock: (roll) => ({ w: 1.5, h: 0.9, d: 0.45, of: [...row(roll, 'sheep', some(roll, 2, 3), 1.25, 0.45), ['lamb', 0.1, 0.08]] }),
  sty: (roll) => ({ w: 1.25, h: 1.4, d: 0.85, of: [...ring(roll, 1.2, 0.85, pick(['hurdles', 'pales', 'rails'], roll())), ...row(roll, 'pig', some(roll, 1, 3), 0.75, 0.3).map(([a, u, v, m]) => [a, u, v - 0.25, m])] }),
  cows: (roll) => ({ w: 1.7, h: 1.25, d: 0.35, of: [['cow', -0.8, 0], roll() < 0.6 ? ['cow', 0.85, -0.3] : ['calf', 0.75, -0.1]] }),
  hay: (roll) => [
    { w: 0.8, h: 1.8, of: [['hay', 0, 0, { scale: 1.1 }]] },
    { w: 1.35, h: 1.8, d: 0.35, of: [['hay', -0.6, -0.3, { scale: 1.1 }], ['hay', 0.65, 0, { scale: 0.85 }]] },
    { w: 1.5, h: 1.5, d: 0.3, of: [['hay', -0.75, 0, { scale: 0.85 }], ['hay', 0.1, -0.3, { scale: 0.95 }], ['fellow', 0.95, 0.05, { turn: -1 }]] },
  ][some(roll, 0, 2)],
  nets: (roll) => (roll() < 0.5 ? { w: 1.2, h: 1.6, of: [['nets', 0, 0]] } : { w: 2.2, h: 1.7, d: 0.3, of: [['nets', -1.05, -0.3], ['rack', 1.25, 0]] }),
  boat: (roll) => ({ w: 1.5, h: 1.1, d: 0.1, of: [[roll() < 0.5 ? 'boat' : 'keel', -0.25, 0], roll() < 0.6 ? ['person', 1.2, 0.08, { turn: -1 }] : ['barrel', 1.2, -0.05]] }),
  rack: (roll) => ({ w: 1, h: 1.4, of: [['rack', 0, 0], ...(roll() < 0.5 ? [['cat', 0.4, 0.14]] : [])] }),
  // A shed without walls for those who have no wing with an open side, and what is before it.
  forge: () => ({ w: 1.5, h: 2.4, d: 0.7, of: [['hearth', 0, -0.62, { turn: 1 }], ['anvil', 0.6, -0.22], ['smith', 0.12, -0.2, { turn: 1 }], ['canopy', 0, 0]] }),
  forgeTools: (roll) => ({ w: 1.1, h: 1.3, of: [['anvil', 0.3, 0], ['smith', -0.22, 0.02, { turn: 1 }], [roll() < 0.5 ? 'barrel' : 'grindstone', -0.85, -0.12]] }),
  wheelshop: (roll) => ({ w: 1.5, h: 2, d: 0.7, of: [['rear', 0, -0.62, { turn: 1 }], ['wheel', -0.72, -0.5], ['wheel', -0.3, -0.42, { scale: 0.85 }], ...(roll() < 0.6 ? [['person', 0.35, -0.25, { turn: -1 }]] : [['block', 0.3, -0.2]]), ['canopy', 0, 0]] }),
  wheelshopTools: () => ({ w: 1.1, h: 1.3, of: [['wheel', -0.8, -0.24], ['wheel', -0.34, -0.18, { scale: 0.85 }], ['wheel', 0.72, -0.22]] }),
  shelter: (roll) => ({ w: 1.2, h: 1.5, of: [['shelter', 0, 0], ...(roll() < 0.4 ? [['person', 0.3, 0.2, { turn: -1 }]] : [])] }),
  skeps: (roll) => {
    const n = some(roll, 3, 5);
    return { w: n * 0.39, h: 1.1, d: 0.35, of: row(roll, 'skep', n, n * 0.37, 0).map(([a, u, , m], i) => [a, u, -0.3 * Math.abs(Math.sin(i * 1.3 + n)), m]) };
  },
  harvest: (roll) => ({ w: 1, h: 1.2, of: [['baskets', 0.4, 0], roll() < 0.5 ? ['person', -0.5, 0, { turn: 1 }] : ['gardener', -0.45, 0.02]] }),
  logs: (roll) => [
    { w: 1.25, h: 1.1, d: 0.4, of: [['logs', -0.45, -0.4], ['logs', 0.45, 0]] },
    { w: 1.2, h: 1, d: 0.35, of: [['logs', 0.2, -0.38], ['trunk', 0, 0]] },
    { w: 1.55, h: 0.7, of: [['logs', -0.75, 0], ['stump', 0.45, -0.1], ['stump', 1.1, 0.1]] },
  ][some(roll, 0, 2)],
  chop: (roll) => ({ w: 0.95, h: 1.3, of: [['block', 0.35, 0], ['hewer', -0.42, 0.02, { turn: 1 }], ...(roll() < 0.5 ? [['stump', 0.85, -0.15]] : [])] }),
  saw: (roll) => ({ w: 1.3, h: 1.2, of: [['sawbuck', -0.3, 0], ['person', 0.95, 0.03, { turn: -1 }], ...(roll() < 0.4 ? [['dog', -0.3, 0.3]] : [])] }),
  frame: (roll) => ({ w: 1.45, h: 1.25, of: [['frame', -0.2, 0], ...(roll() < 0.7 ? [['person', -1.15, 0.08, { turn: 1 }]] : [['wheel', 1.1, 0.06]])] }),
  graves: (roll) => {
    const [w, d, walled] = [1.35 + 0.5 * roll(), 0.95, roll() < 0.5];
    const many = Array.from({ length: 9 }, (_, i) => ['grave', ((i % 3) - 1) * w * 0.55 + 0.25 * (roll() - 0.5) + 0.15 * Math.floor(i / 3), -0.12 - Math.floor(i / 3) * 0.34, { luck: roll() }]).filter((g) => g[3].luck < 0.68);
    return { w: w + 0.15, h: 1.9, d, of: [...(walled ? ring(roll, w + 0.1, d, 'drystone') : []), ...many, ...(roll() < 0.7 ? [['cross', w * (roll() - 0.5), -0.8]] : [])] };
  },
  bell: (roll) => ({ w: 0.9, h: 2, of: [['bell', 0, 0], ...(roll() < 0.6 ? [['monk', 0.5, 0.1, { turn: -1 }]] : [])] }),
  prayer: (roll) => ({ w: 0.7, h: 2, of: [['shrine', 0.2, 0], roll() < 0.5 ? ['monk', -0.45, 0.06, { turn: 1 }] : ['bush', -0.5, 0]] }),
  maypole: (roll) => ({ w: 1.75, h: 3.3, d: 0.1, of: [['maypole', 0, 0], ['child', -1.5, 0.08, { turn: 1 }], ['person', -0.62, -0.1, { turn: 1 }], ['person', 0.66, -0.08, { turn: -1 }], ['child', 1.48, 0.06, { turn: -1 }]].filter((_, i) => i < 2 || roll() < 0.8) }),
  pins: () => ({ w: 1.5, h: 1.1, d: 0.3, of: [['pins', 0.75, 0], ['person', -1, 0.02, { turn: 1 }], ['person', -0.5, -0.3, { turn: 1 }]] }),
  juggler: () => ({ w: 1.1, h: 1.4, of: [['juggler', -0.5, 0], ['child', 0.3, 0.1, { turn: -1 }], ['person', 0.8, 0, { turn: -1 }]] }),
  grinding: () => ({ w: 0.85, h: 1.2, of: [['grindstone', 0.3, 0], ['person', -0.5, 0.05, { turn: 1 }]] }),
  millstones: (roll) => ({ w: 0.9, h: 0.9, of: [['millstone', -0.35, 0], ...(roll() < 0.6 ? [['millstone', 0.42, 0.06]] : [])] }),
  ploughing: (roll) => ({ w: 1.2, h: 0.9, of: [['plough', 0, 0], ...(roll() < 0.4 ? [['hen', 1.05, 0.08]] : [])] }),
  shepherd: () => ({ w: 0.8, h: 1.2, of: [['shepherd', -0.3, 0, { turn: 1 }], ['dog', 0.45, 0.05]] }),
  carrier: () => ({ w: 0.9, h: 1.1, of: [['carrier', -0.5, 0.04, { turn: 1 }], ['sacks', 0.4, 0]] }),
};


// What the people of a hamlet live from: what their two houses may be, what may stand
// behind them, and which trees. Then what they cannot do without, what else they are
// likely to have, and what leans on their walls.
const TRADES = {
  neighbors: {
    homes: [['cottage', 'croft', 'lodge', 'farmhouse'], ['lodge', 'townhouse', 'cottage', 'croft']], sheds: ['shed', 'dovecote', 'croft'], trees: ['fruit', 'birch', 'oak', 'poplar'],
    needs: ['washing', 'talk'], likes: ['garden', 'well', 'oven', 'hens', 'table', 'children', 'pond', 'skeps', 'pins', 'maypole'], walls: ['bench', 'barrel', 'bush', 'stack', 'baskets'],
  },
  gardeners: {
    homes: [['townhouse', 'lodge', 'farmhouse'], ['cottage', 'croft', 'lodge']], sheds: ['shed', 'dovecote'], trees: ['fruit', 'fruit', 'poplar', 'birch'],
    needs: ['garden', 'garden'], likes: ['gardener', 'scarecrow', 'baskets', 'skeps', 'well', 'pond', 'bush', 'hens', 'talk', 'oven'], walls: ['barrel', 'bush', 'baskets', 'bench'],
  },
  farm: {
    homes: [['barn', 'byre', 'farmhouse'], ['farmhouse', 'cottage', 'croft']], sheds: ['granary', 'dovecote', 'byre', 'barn'], trees: ['fruit', 'oak', 'birch', 'fruit'], third: 0.8,
    needs: ['hay', 'cart'], likes: ['sty', 'hens', 'cows', 'geese', 'ploughing', 'pond', 'well', 'trough', 'garden'], walls: ['sacks', 'barrel', 'stack', 'wheel'],
  },
  horses: {
    homes: [['farmhouse', 'lodge', 'croft'], ['barn', 'byre']], sheds: ['barn', 'shed', 'granary'], trees: ['oak', 'birch', 'poplar', 'fruit'],
    needs: ['paddock', 'trough'], likes: ['hay', 'cart', 'talk', 'hens', 'well', 'logs', 'pond'], walls: ['barrel', 'sacks', 'bench', 'wheel'],
  },
  // Their boat is out of the water.
  fisher: {
    homes: [['cottage', 'croft', 'cabin'], ['workshop', 'shed', 'cottage']], sign: 4, sheds: ['shed', 'cabin'], trees: ['birch', 'pine', 'willow', 'willow'],
    needs: ['nets', 'boat'], likes: ['rack', 'boat', 'washing', 'table', 'talk', 'hens', 'pond', 'nets'], walls: ['barrel', 'baskets', 'cat', 'casks'],
  },
  // The forge is under an open roof.
  smith: {
    homes: [['workshop', 'townhouse'], ['cottage', 'croft', 'lodge']], sign: 2, shop: 'forge', sheds: ['shed', 'byre'], trees: ['oak', 'fruit', 'birch', 'poplar'],
    needs: ['trough'], likes: ['grinding', 'logs', 'cart', 'talk', 'well', 'hens', 'washing', 'ploughing'], walls: ['wheel', 'barrel', 'stack', 'bench'],
  },
  miller: {
    homes: [['workshop', 'townhouse', 'farmhouse'], ['lodge', 'cottage', 'croft']], brook: true, sheds: ['granary', 'shed'], trees: ['willow', 'willow', 'fruit', 'birch'],
    needs: ['carrier'], likes: ['cart', 'millstones', 'geese', 'garden', 'hens', 'talk', 'washing'], walls: ['sacks', 'millstone', 'barrel', 'bench'],
  },
  shepherd: {
    homes: [['cottage', 'croft', 'farmhouse'], ['barn', 'byre', 'shed']], sheds: ['shed', 'croft'], trees: ['oak', 'birch', 'pine', 'fruit'],
    needs: ['fold', 'shepherd'], likes: ['flock', 'wagon', 'hay', 'washing', 'well', 'pond', 'flock'], walls: ['bench', 'stack', 'bush', 'barrel'],
  },
  woodcutter: {
    homes: [['cabin', 'lodge', 'cabin'], ['cabin', 'cottage', 'shed']], sheds: ['shed', 'cabin'], trees: ['fir', 'pine', 'fir', 'oak'],
    needs: ['logs', 'chop'], likes: ['saw', 'trunk', 'logs', 'cart', 'hens', 'table', 'stump', 'washing', 'grinding'], walls: ['stack', 'stack', 'logs', 'bench'],
  },
  beekeeper: {
    homes: [['cottage', 'croft', 'farmhouse'], ['cottage', 'lodge', 'shed']], sheds: ['shed', 'dovecote'], trees: ['fruit'], grove: 3,
    needs: ['skeps', 'harvest'], likes: ['shelter', 'garden', 'talk', 'hens', 'well', 'skeps', 'table', 'geese'], walls: ['bench', 'baskets', 'casks', 'bush'],
  },
  chapel: {
    homes: [['lodge', 'croft', 'cottage'], ['chapel']], sheds: ['dovecote', 'shed'], trees: ['poplar', 'fir', 'oak', 'poplar'],
    needs: ['graves'], likes: ['bell', 'prayer', 'garden', 'well', 'geese', 'talk', 'monk', 'pond', 'skeps'], walls: ['bench', 'bush', 'barrel'],
  },
  inn: {
    homes: [['inn'], ['cottage', 'barn', 'croft', 'byre']], large: 0.2, sheds: ['barn', 'shed', 'dovecote'], trees: ['oak', 'fruit', 'poplar'],
    needs: ['table', 'trough'], likes: ['casks', 'cart', 'table', 'pins', 'well', 'maypole', 'juggler', 'hens', 'talk'], walls: ['barrel', 'casks', 'bench'],
  },
  market: {
    homes: [['merchant', 'townhouse'], ['cottage', 'lodge', 'townhouse']], sheds: ['dovecote', 'granary', 'croft'], trees: ['oak', 'fruit', 'poplar'],
    needs: ['stall', 'square'], likes: ['stall', 'cart', 'geese', 'juggler', 'talk', 'children', 'carrier', 'casks', 'cows', 'baskets'], walls: ['sacks', 'barrel', 'bench', 'baskets'],
  },
  wainwright: {
    homes: [['workshop', 'byre', 'workshop'], ['cottage', 'croft', 'lodge']], sign: 6, shop: 'wheelshop', sheds: ['shed', 'byre'], trees: ['oak', 'birch', 'pine', 'fruit', 'poplar'],
    needs: ['frame', 'saw'], likes: ['logs', 'trunk', 'cart', 'grinding', 'trough', 'talk', 'hens', 'chop'], walls: ['wheel', 'wheel', 'stack', 'barrel'],
  },
};

// The ground a house stands on, its door, and whether two boxes meet.
function floor(o) {
  const [back, out] = [o.turn * ASIDE * o.long, o.r + o.wing];
  return [o.x - (o.turn > 0 ? out : o.r) + Math.min(0, back), o.y - UP * o.long, o.x + (o.turn < 0 ? out : o.r) + Math.max(0, back), o.y];
}
const doorway = (o) => o.x + (['barn', 'byre', 'inn', 'chapel'].includes(o.kind) ? 0 : o.side * (0.225 + o.r / 2));
const meet = (p, q, gap = 0) => p[0] < q[2] + gap && q[0] < p[2] + gap && p[1] < q[3] + gap && q[1] < p[3] + gap;
// How much of the first box lies in the second.
const within = (p, q) => [0, 1].reduce((much, i) => (much * Math.max(0, Math.min(p[i + 2], q[i + 2]) - Math.max(p[i], q[i]))) / (p[i + 2] - p[i]), 1);

// How much of something so far to both sides is hidden by a house before it.
const hides = (o, x, y, half) => {
  const [left, , right] = extent(o);
  return o.y > y ? Math.max(0, Math.min(right, x + half) - Math.max(left, x - half)) / (2 * half) : 0;
};

// How far a hamlet reaches from its middle.
const EDGE = [-6.3, -4.5, 6.3, 2.3];
const inside = (p, q = EDGE) => p[0] > q[0] && p[1] > q[1] && p[2] < q[2] && p[3] < q[3];

// A house in a hamlet. Most of the thatch there is old.
function rustic(own, kind, x, y, r, turn, more) {
  const o = home(x, y, r, own, kind, { turn });
  const old = o.cover === 'thatch' ? (o.luck < 0.7 ? 0.8 : 0.3) : 0.4 * speck(o.seed, 3);
  return Object.assign(o, { own, old, dormer: 0, sign: kind === 'inn' ? 3 : undefined }, more);
}

// The two houses.
function couple(own, side, { homes, sign, shop, brook, large = 0 }, roll) {
  const kinds = homes.map((list) => pick(list, roll()));
  const [first, second] = kinds.map((kind) => (kind === 'workshop' ? { sign } : {}));
  const open = Boolean(shop) && roll() < 0.6;
  const wing = open || brook ? 2.1 + 0.4 * roll() : roll() < 0.35 && kinds[0] !== 'cottage' ? 1.4 + 0.8 * roll() : 0;
  const edge = brook ? [-5.3, -4.5, 5.3, 2.3] : EDGE;
  for (let i = 0; i < 60; i++) {
    const a = rustic(own, kinds[0], -side * (1.1 + roll()), 0.3 - 1.2 * roll(), 0.98 + 0.36 * roll() + large, wing || roll() < 0.5 ? side : -side, { ...first, wing, open });
    const b = rustic(own + 7919, kinds[1], side * (1 + 1.2 * roll()), 0.8 - 1.5 * roll(), 0.84 + 0.26 * roll(), roll() < 0.65 ? side : -side, second);
    if (meet(floor(a), floor(b), 0.25) || hides(a, b.x, b.y, b.r) > 0.3 || hides(b, a.x, a.y, a.r) > 0.3) continue;
    if ([a, b].every((o) => inside(extent(o), edge) && o.y - o.top - UP * o.long > -4.3)) return [a, b];
  }
  return [rustic(own, kinds[0], -1.5 * side, -0.3, 1, wing ? side : -side, { ...first, wing, open }), rustic(own + 7919, kinds[1], 1.4 * side, 0.6, 0.9, side, second)];
}

// The path that leads into a hamlet, and where the brook crosses it.
const track = (own, brook) => [-0.3, brook ? 0.2 : 0.9, -0.5, 1.8, (speck(own, 5) - 0.5) * 3, 3.4];
function ford(brook, way) {
  for (let i = 2; i < way.length; i += 2) for (let j = 2; j < brook.length; j += 2) {
    const [a, b, c, d, p, q, r, s] = [...way.slice(i - 2, i + 2), ...brook.slice(j - 2, j + 2)];
    const cut = (c - a) * (s - q) - (d - b) * (r - p);
    const [t, u] = [((p - a) * (s - q) - (q - b) * (r - p)) / cut, ((p - a) * (d - b) - (q - b) * (c - a)) / cut];
    if (t > 0 && t < 1 && u > 0 && u < 1) return [a + t * (c - a), b + t * (d - b)];
  }
  return null;
}

// Trees from the woods, and how high they are for each unit to both sides.
const BREEDS = { oak: [0, 2.3], pine: [1, 2.7], birch: [3, 3], fir: [4, 3.1] };

// Tries to find room in a hamlet for everything a trade cannot do without, and then for
// more. All of it is measured from the middle.
function laid(own, side, trade, roll) {
  const houses = couple(own, side, trade, roll);
  const [main] = houses;
  const things = [];
  // What must not be covered, and where nothing can stand.
  const fronts = [];
  const seen = [];
  const soil = [];
  const water = [];
  const stand = (o) => {
    fronts.push(extent(o));
    soil.push(floor(o), [doorway(o) - 0.35, o.y, doorway(o) + 0.35, o.y + 0.6]);
  };
  houses.forEach(stand);
  const covers = (u, v, { w, h, d = 0 }, list) => list.some((b) => u + w > b[0] && u - w < b[2] && v > b[1] && v - d - (h - d) * 0.75 < b[3]);
  const firm = (u, v, { w, d = 0 }) => ![...soil, ...water].some((b) => meet([u - w, v - d - 0.1, u + w, v + 0.1], b));
  const dry = (u, v, { w, h }) => !water.some((b) => meet([u - w, v - h * 0.5, u + w, v], b));
  const free = (u, v, g) => inside([u - g.w, v - g.h, u + g.w, v]) && !covers(u, v, g, fronts) && !covers(u, v, g, seen) && firm(u, v, g) && dry(u, v, g);
  const set = ({ w, h, of }, u, v, way = 1) => {
    seen.push([u - w, v - h - 0.1, u + w, v + 0.1]);
    for (const [what, a, b, { turn = roll() < 0.5 ? -1 : 1, lean, lines, ...more } = {}] of of) {
      things.push({ what, x: u + a * way, y: v + b, seed: Math.floor(roll() * 9999), turn: turn * way, lean: lean && lean * way, lines: lines?.map((l) => l.map((n, i) => (i % 2 ? n : n * way))), ...more });
    }
  };
  const single = (what) => ({ w: ROOM[what][0], h: ROOM[what][1], of: [[what, 0, 0]] });
  const place = (name, tries) => {
    const g = GROUPS[name]?.(roll) ?? single(name);
    for (let i = 0; i < tries; i++) {
      const [u, v] = [(2 * roll() - 1) * (6.3 - g.w), 2.3 - 3.2 * roll() ** 1.4];
      if (!free(u, v, g)) continue;
      set(g, u, v, roll() < 0.5 ? -1 : 1);
      return true;
    }
    return false;
  };

  const brook = trade.brook && course(main, pick(BROOKS, roll()));
  if (brook) for (let i = 2; i < brook.length; i += 2) {
    const [a, b, c, d] = brook.slice(i - 2);
    water.push([Math.min(a, c) - 0.2, Math.min(b, d) - 0.35, Math.max(a, c) + 0.2, Math.max(b, d) + 0.35]);
    if (i > 6 && roll() < 0.3) things.push({ what: 'duck', x: (a + c) / 2, y: (b + d) / 2 + 0.12, seed: i, turn: main.turn });
  }
  // Planks lie across it where one walks.
  const over = brook && ford(brook, track(own, brook));
  if (over) things.push({ what: 'plank', x: over[0], y: over[1], seed: 1, turn: 1 });
  // Those who work in an open wing have their tools before it.
  if (main.open) set(GROUPS[`${trade.shop}Tools`](roll), main.x - main.turn * (main.r + main.wing * 0.55), main.y + 0.62, -main.turn);
  const needs = trade.shop && !main.open ? [trade.shop, ...trade.needs] : trade.needs;
  if (!needs.every((name) => place(name, 150))) return { houses, things, brook };

  // Something leans on the wall, or stands around the corner if it would hide a window.
  for (const o of houses) {
    const g = single(pick(trade.walls, roll()));
    const u = o.x - o.side * (g.h > 0.7 || doorway(o) === o.x ? o.r + g.w * 0.9 : Math.max(0.1, o.r * 0.95 - g.w));
    const v = o.y + 0.12;
    const box = [u - g.w, v - g.h, u + g.w, v];
    const others = [...fronts.filter((b) => b[3] > v), ...seen, ...water, ...soil.filter((b) => b[1] >= o.y)];
    if (roll() < 0.85 && inside(box) && !others.some((b) => meet(box, b))) set(g, u, v);
  }

  // Now and then there is a third house, a small one, behind the others or beside them.
  const shed = pick(trade.sheds, roll());
  const tall = shed === 'dovecote' ? { rise: 3.4, long: 0.8 } : {};
  for (let i = roll() < (trade.third ?? 0.5) ? 0 : 40; i < 40; i++) {
    const o = rustic(own + 15838, shed, 9.4 * roll() - 4.7, 1.3 - 3.4 * roll(), 0.7 + 0.14 * roll(), roll() < 0.5 ? -1 : 1, tall);
    if (!inside(extent(o)) || houses.some((q) => meet(floor(q), floor(o), 0.2) || hides(o, q.x, q.y, q.r) > 0.15)) continue;
    const g = { w: 1.25 * o.r, h: o.rise ?? 2.3 * o.r };
    if (houses.reduce((sum, q) => sum + hides(q, o.x, o.y, o.r), 0) > 0.5 || covers(o.x, o.y, g, seen) || !firm(o.x, o.y, g)) continue;
    houses.push(o);
    stand(o);
    break;
  }

  // Trees stand behind the houses or beside them, where at least a good part can be seen.
  const grown = [];
  const many = 1 + (roll() < 0.6) + (roll() < 0.25) + (trade.grove ?? 0);
  for (let i = 0; i < many; i++) {
    const old = pick(trade.trees, roll());
    const name = BREEDS[old] && grown.some((t) => t.what === 'timber') && roll() < 0.6 ? 'fruit' : old;
    const [breed, tall] = BREEDS[name] ?? [];
    const form = some(roll, 0, 2);
    const what = breed === undefined ? (name === 'fruit' ? 'tree' : name) : 'timber';
    const size = (what === 'timber' ? 1.3 : what === 'poplar' || trade.grove ? 1.6 : 1.9) + 0.6 * roll();
    const g = { timber: { w: size, h: tall * size }, poplar: { w: 0.36 * size, h: 2.45 * size }, willow: { w: 0.68 * size, h: 1.45 * size }, tree: { w: 0.62 * size, h: [1.5, 1.75, 1.35][form] * size } }[what];
    for (let k = 0; k < 30; k++) {
      const [u, v] = [11 * roll() - 5.5, (what === 'timber' ? 1 : 1.8) - 3.4 * roll()];
      const crown = [u - 0.85 * g.w, v - g.h, u + 0.85 * g.w, v - 0.35 * g.h];
      if (v - g.h < -6 || !firm(u, v, { w: 0.35, d: 0.1 }) || seen.some((b) => b[3] < v + 0.2 && meet(crown, b))) continue;
      if (fronts.some((b) => (b[3] < v + 0.4 ? meet(crown, b, -0.2) : within(crown, b) > 0.45))) continue;
      if (grown.some((t) => Math.abs(t.x - u) < 0.7 * (t.w + g.w))) continue;
      const t = { what, x: u, y: v, seed: Math.floor(roll() * 9999), breed, size, form, w: g.w };
      grown.push(t);
      seen.push([u - 0.7 * g.w, v - g.h, u + 0.7 * g.w, v + 0.05]);
      soil.push([u - 0.35, v - 0.15, u + 0.35, v + 0.1]);
      break;
    }
  }
  things.push(...grown);
  if (roll() < 0.4) houses.at(-Math.ceil(2 * roll())).find = pick(FINDS, roll());

  // Whatever else there is room for.
  const likes = trade.likes.map((name) => [roll(), name]).sort((p, q) => p[0] - q[0]);
  let more = 2 + Math.floor(3 * roll());
  for (const [, name] of likes) if (more && place(name, 24)) more--;
  for (const name of ['bush', 'dog', 'bush', 'hen', 'cat']) if (roll() < 0.4) place(name, 12);
  return { houses, things, brook, whole: true };
}

// The same scene at every zoom: the first one that has room for all that is needed. Each
// is kept, as long as there are not too many of them.
const known = new Map();
function settle(own, side, name) {
  const key = `${own} ${side} ${name}`;
  if (known.size > 999) known.clear();
  for (let i = 0; !known.get(key)?.whole && i < 12; i++) known.set(key, laid(own, side, TRADES[name], dice(own + 5 + 101 * i)));
  return known.get(key);
}

export function hamlet(ctx, { x, y, path, trade, side, dry }, pal, eye) {
  if (!eye.near(x, y, 10)) return;
  const own = hash(path);
  const { houses, things, brook } = settle(own, side ?? (own % 2 ? 1 : -1), TRADES[trade] ? trade : pick(Object.keys(TRADES), dice(own)()));
  const list = [];
  for (const o of houses) build(list, { ...o, x: x + o.x, y: y + o.y }, pal, ctx, eye);
  const doors = houses.map((o) => [x + doorway(o), y + o.y + 0.1]);
  ruts(ctx, [...doors[0], x - 0.2, y + 1.3, ...doors[1]], 0.5, own, pal, eye);
  ruts(ctx, track(own, brook).map((v, i) => v + (i % 2 ? y : x)), 0.9, own + 3, pal, eye);
  if (brook) {
    stream(ctx, brook.map((v, i) => v + (i % 2 ? y : x)), own, pal, eye);
    const [a, b] = hub(houses[0]);
    list.push([y + b + 0.2, () => wheel(ctx, x + a, y + b, pal, eye)]);
  }
  for (const t of things.map((o) => ({ ...o, x: x + o.x, y: y + o.y }))) if (firm(t, dry)) list.push([t.y, () => thing(ctx, t, pal, eye)]);
  list.sort((p, q) => p[0] - q[0]);
  for (const [, draw] of list) draw();
}

// The wheel of a mill turns beside its wing, and a brook comes out of the grass, turns it
// and is gone again. It takes one of three ways, measured from the middle of the wheel.
const BROOKS = [
  [-2.3, -0.55, -1.5, 0.05, -0.5, 0.55, 0.5, 0.77, 1.3, 1.3, 2.3, 1.97, 3.5, 2.15, 4.7, 2.55, 6.1, 2.65],
  [-2.2, -0.75, -1.5, -0.05, -0.6, 0.5, 0.35, 0.72, 0.95, 1.15, 0.6, 1.7, -0.5, 2.1, -1.6, 2.4, -2.5, 2.5],
  [-2.2, -0.3, -1.3, 0.25, -0.3, 0.66, 0.9, 1, 2.4, 1.35, 4.2, 1.6, 6, 2.1, 7.6, 2.2, 9, 2.6],
];
const hub = (o) => [o.x - o.turn * (o.r + 1.2), o.y - 0.05];
const course = (o, line) => line.map((v, i) => (i % 2 ? hub(o)[1] + v : hub(o)[0] + o.turn * v));
function stream(ctx, line, seed, pal, eye) {
  const seen = eye.see(1, 1.75, 2.1);
  if (!seen) return;
  const mid = smooth(line, 2);
  const n = mid.length / 2 - 1;
  const across = Array.from({ length: n + 1 }, (_, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(n, i + 1)];
    const [u, v] = [mid[2 * b] - mid[2 * a], mid[2 * b + 1] - mid[2 * a + 1]];
    const half = (0.33 * Math.sin((Math.PI * i) / n) ** 0.6) / Math.hypot(u, v);
    return [-v * half, u * half];
  });
  const spot = (i, off) => [mid[2 * i] + off * across[i][0], mid[2 * i + 1] + off * across[i][1]];
  const bank = (off) => Array.from({ length: n + 1 }, (_, i) => spot(i, off)).flat();
  band(ctx, bank(-1), bank(1), tinted(pal.river, pal.land, 0.85), seen);
  ctx.beginPath();
  follow(ctx, bank(-1));
  follow(ctx, bank(1));
  // The bank towards the light is the darker one.
  const lee = (i) => (across[i][0] + across[i][1] > 0 ? -1 : 1);
  for (let i = 0; i < n; i++) if (lee(i) === lee(i + 1)) dash(ctx, ...[i, i + 1].map((j) => spot(j, lee(i)).map((v) => v + nib(0.4, eye))));
  for (const off of [-0.55, -0.1, 0.35, 0.7]) {
    for (let i = 1; i < n; i++) if (speck(i >> 1, off + seed) > 0.5) dash(ctx, spot(i, off), spot(i + 1, off));
  }
  for (const end of [0, n]) for (let i = 0; i < 9; i++) reed(ctx, spot(end, 0)[0] + (i - 4) * 0.1, spot(end, 0)[1] + 0.16 * (speck(i, end) - 0.3), seed + end, i);
  scratch(ctx, pal, eye, seen);
}

// The wheel of a mill.
function wheel(ctx, x, y, pal, eye) {
  const seen = eye.see(2, 3.7, 4.5);
  if (!seen) return;
  const rim = (r) => {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 7);
  };
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + 0.1;
    piece(ctx, plane(x, y, Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)), 0.78, -0.03, 0.34, 0.07);
  }
  ctx.fillStyle = tinted(pal.soft, pal.card, 0.7);
  ctx.globalAlpha = seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  rim(1);
  rim(0.86);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.3;
    follow(ctx, [x + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, x + Math.cos(a) * 0.86, y + Math.sin(a) * 0.86]);
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(hair(eye), 0.06);
  ctx.globalAlpha = seen;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 0.14, 0, 7);
  ctx.fillStyle = pal.ink;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A bridge of stone or of timber. From afar it is a bent band with four joints that
// lies the way the road goes. Up close it stands upright: one sees it from the side,
// or along it if the road is a steep one.
const STEEP = 0.15;
export function bridge(ctx, { x, y, turn, flow = Math.PI / 2 }, pal, eye) {
  if (!eye.near(x, y, 8)) return;
  const grow = eye.see(10.8, 28, 50);
  const tilt = Math.atan(Math.tan(turn));
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.55 * eye.pen;
  if (!grow) return bent(ctx, x, y, tilt);
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const [i, j] = [Math.round(x / 9), Math.round(y / 9)];
  const stone = speck(i, j) < 0.6;
  const steep = Math.abs(tilt) > STEEP;
  // So far along it, so far down from its upper edge, and so far up from there.
  const near = (steep ? along : beside)(x, y, c, s, stone);
  const at = (u, v, up = 0) => {
    const [a, b] = near(u, v, up);
    if (grow === 1) return [a, b];
    const off = bend(u) + v - up;
    return [mix(x + u * c - off * s, a, grow), mix(y + u * s + off * c, b, grow)];
  };
  if (steep) under(ctx, at, x, y, c, s, stone, grow, pal);
  const [above, below] = [0, steep && !stone ? mix(2.6, 1.7, grow) : 2.6].map((v) => sweep(at, v, -5.4, 5.4, 32));
  band(ctx, above, below, pal.card, 1);
  if (steep) {
    // Whoever looks along it sees no end of it.
    ctx.globalAlpha = 1 - grow;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (const l of [above, below]) follow(ctx, l);
  }
  ctx.stroke();
  ctx.globalAlpha = 1 - grow;
  ctx.beginPath();
  for (const u of JOINTS) dash(ctx, ...[-2.6, -0.4].map((v) => at(u, v + Math.abs(u) * 0.22 - bend(u))));
  if (grow < 1) ctx.stroke();
  ctx.globalAlpha = 1;
  (stone ? masonry : trestle)(ctx, at, i + j, grow, pal, eye);
  if (stone && !steep) holes(ctx, at, pal, eye);
  // Seen along, its side may look away from the light, and its walls end in pillars.
  if (steep && s < 0) band(ctx, sweep(at, stone ? 1.3 : 1.7), sweep(at, 2.6), pal.shade, grow);
  if (steep && stone) for (const u of s > 0 ? [-5.3, 5.3] : [5.3, -5.3]) for (const v of [0.06, 1.06]) pillar(ctx, ...at(u, v), grow, pal, eye);
  if (speck(Math.round(x), Math.round(y)) > 0.35) return;
  // Whoever sits there does so where the line ends in the river.
  const way = tilt > 0 ? -1 : 1;
  const seat = steep && !stone ? 1.5 : 1.1;
  const dry = (u) => {
    const [a, b] = near(u, seat);
    return Math.abs((a + 1.5 * way - x) * Math.sin(flow) - (b + 2.4 - y) * Math.cos(flow));
  };
  const u = Array.from({ length: 29 }, (_, n) => (n - 14) * 0.25).reduce((a, b) => (dry(b) < dry(a) ? b : a));
  put(ctx, angler, ...at(u, seat), pal, eye, { turn: way });
}

// The band from afar.
const JOINTS = [-3.2, -1.1, 1.1, 3.2];
function bent(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-5.4, 1.7);
  ctx.quadraticCurveTo(0, -2.4, 5.4, 1.7);
  ctx.lineTo(5.4, -0.9);
  ctx.quadraticCurveTo(0, -5, -5.4, -0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (const u of JOINTS) dash(ctx, [u, -2.6 + Math.abs(u) * 0.22], [u, -0.4 + Math.abs(u) * 0.22]);
  ctx.stroke();
  ctx.restore();
}

// How far the upper edge of a bridge lies below its middle, or above.
const bend = (u) => 2.05 * (u / 5.4) ** 2 - 2.95;
const sweep = (at, v, from = -5.4, to = 5.4, n = 20) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, v)).flat();

// From the side. At its ends it opens up to the road.
const beside = (x, y, c, s) => (u, v, up = 0) => {
  const open = Math.max(0, Math.abs(u) - 3.2) / 2.2;
  return [x + u * c - (v - 1.3) * s * open * open, y + u * s + bend(u) + v - up];
};

// Running away from us. What lies side by side on the band is across the road here:
// how far down the band, from the far side to the near one, and how high.
const STONE = [[0, -1.2, 0.42], [0.12, -1, 0.42], [0.4, -1, 0], [0.98, 1, 0.42], [1.14, 1.2, 0.42], [1.3, 1.2, 0]];
const TIMBER = [[0, -1.1, 0], [0.62, -1.1, 0], [1.52, 1.1, 0], [1.7, 1.1, -0.2]];
const high = (u) => 1 - (u / 5.4) ** 2; // 1 in the middle, and 0 at both ends
const wide = (u) => 1.45 - 0.3 * high(u);
const arched = (u) => 1.4 * Math.sqrt(Math.max(0, 1 - (u / 3.7) ** 2));
function along(x, y, c, s, stone) {
  const steps = stone ? STONE : TIMBER;
  const [last, edge, foot] = steps.at(-1);
  const rise = Math.min(2.05, 2.4 * Math.abs(s));
  return (u, v, up = 0) => {
    let [w, z] = [edge, foot];
    if (v < last) {
      const n = Math.max(1, steps.findIndex(([k]) => k > v));
      const [[k, a, b], [l, p, q]] = [steps[n - 1], steps[n]];
      const t = Math.max(0, (v - k) / (l - k));
      [w, z] = [mix(a, p, t), mix(b, q, t) * Math.min(1, (5.4 - Math.abs(u)) * 3)];
    // Down to the arch, or to the ground.
    } else z = mix(z, (stone ? arched(u) : 0) - rise * high(u) - 0.15, (v - last) / (2.6 - last));
    w *= wide(u);
    return [x + u * c - w * s, y + u * s + w * c - rise * high(u) - z - up];
  };
}

// Its shadow on the water, and the dark below it.
function under(ctx, at, x, y, c, s, stone, grow, pal) {
  const foot = (w, far, up = () => 0) => (u) => [x + u * c - w * wide(u) * s + far * high(u), y + u * s + w * wide(u) * c + 0.15 + 0.2 * far * high(u) - up(u)];
  const right = s > 0 ? -1.2 : 1.2;
  band(ctx, sweep(foot(right, 0), 0), sweep(foot(right, 1.5), 0), pal.shade, grow);
  if (stone) band(ctx, sweep(foot(1.2, 0, arched), 0, -3.7, 3.7, 32), sweep(foot(1.2, 0), 0, -3.7, 3.7), black(pal), 0.6 * grow);
  else band(ctx, sweep(at, 1.6), sweep(at, 2.6), black(pal), 0.45 * grow);
}

// The walls of a bridge end in a pillar with a slab on it.
function pillar(ctx, x, y, grow, pal, eye) {
  const body = [x - 0.2, y + 0.3, x - 0.2, y - 0.42, x + 0.2, y - 0.42, x + 0.2, y + 0.3];
  const flank = [x + 0.2, y + 0.3, x + 0.2, y - 0.42, x + 0.36, y - 0.5, x + 0.36, y + 0.22];
  const slab = [x - 0.27, y - 0.38, x - 0.27, y - 0.52, x - 0.1, y - 0.62, x + 0.43, y - 0.62, x + 0.43, y - 0.48, x + 0.27, y - 0.38];
  fill(ctx, flank, tinted(pal.shade, pal.card, 1.6), grow);
  fill(ctx, body, pal.card, grow);
  fill(ctx, slab, pal.card, grow);
  outline(ctx, [flank, body, slab], pal, eye, { width: 0.4, alpha: grow });
}

function masonry(ctx, at, seed, grow, pal, eye) {
  // The road between two low walls, and the side of the bridge.
  band(ctx, sweep(at, 0.4, -5.43, 5.43), sweep(at, 0.98, -5.43, 5.43), tinted(pal.road, pal.land, 0.18), grow);
  band(ctx, sweep(at, 0.4), sweep(at, 0.58), pal.shade, grow);
  band(ctx, sweep(at, 1.3), sweep(at, 2.12), pal.shade, 0.35 * grow);
  for (const u of [0.6, 1.9, 3.2, 4.4]) band(ctx, sweep(at, 1.3, u), sweep(at, 2.12, u), pal.shade, 0.22 * grow);
  ctx.beginPath();
  for (const v of [0.12, 0.4, 0.98, 1.14, 1.3, 2.12]) follow(ctx, sweep(at, v));
  scratch(ctx, pal, eye, grow);
  courses(ctx, (u, v) => at(u - 5.4, 1.3 + v), { deep: 0.82, from: () => 0, to: () => 10.8, step: 0.27, each: 0.55, bare: 0.1, seed }, pal, eye);
  const near = eye.see(0.3, 2, 4);
  if (!near) return;
  // Long stones stand along the arch, and slabs lie on the walls.
  ctx.beginPath();
  for (let u = -5.2; u < 5.3; u += 0.34) dash(ctx, at(u, 2.12), at(u * 0.985, 2.6));
  for (let u = -5; u < 5.2; u += 0.8) follow(ctx, [...at(u, 0.98), ...at(u, 1.14), ...at(u, 1.3)]);
  for (let u = -4.7; u < 5.2; u += 0.8) dash(ctx, at(u, 0), at(u, 0.12));
  scratch(ctx, pal, eye, near);
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const [u, v] = [-5.2 + 10.4 * spread(i), 0.52 + 0.4 * speck(seed, i)];
    if (Math.sin(u * 1.7 + seed) + 0.6 * Math.sin(u * 4.1) < 0) continue;
    const [a, b] = at(u, v);
    ctx.moveTo(a - 0.11, b);
    ctx.quadraticCurveTo(a, b - 0.11, a + 0.11, b);
  }
  scratch(ctx, pal, eye, 0.8 * near);
}

// Holes for high water.
function holes(ctx, at, pal, eye) {
  const seen = eye.see(0.3, 2, 4);
  ctx.beginPath();
  for (const u of [-3.7, 3.7]) for (let i = 0; i < 17; i++) (i ? on : go)(ctx, at(u + 0.24 * Math.cos((i * Math.PI) / 8), 1.72 + 0.24 * Math.sin((i * Math.PI) / 8)));
  ctx.fillStyle = black(pal);
  ctx.globalAlpha = 0.8 * seen;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

function trestle(ctx, at, seed, grow, pal, eye) {
  const wood = tinted(pal.soft, pal.card, 0.4);
  // Under the planks it is dark, darkest right below them.
  band(ctx, sweep(at, 1.7), sweep(at, 2.6), pal.shade, grow);
  for (const [gap, deep] of [[2.6, 0.42], [3.4, 0.86]]) hatching(ctx, 10.6, gap, 0.75 * eye.see(0.9, 5, 10), pal, eye, (u) => {
    dash(ctx, at(u - 5.3, 1.72), at(u - 5.3, 1.72 + deep * (0.7 + 0.3 * speck(u, gap))));
  });
  band(ctx, sweep(at, 0.62), sweep(at, 1.52), tinted(pal.soft, pal.card, 0.14), grow);
  band(ctx, sweep(at, 1.52), sweep(at, 1.7), wood, grow);
  const near = eye.see(0.3, 2, 4);
  ctx.beginPath();
  for (const v of [0.62, 1.52, 1.7]) follow(ctx, sweep(at, v));
  scratch(ctx, pal, eye, grow);
  if (near) {
    ctx.beginPath();
    for (let u = -5.2, i = 0; u < 5.3; u += 0.3, i++) if (speck(seed, i) > 0.2) dash(ctx, at(u, 0.64), at(u + 0.03, 1.5));
    scratch(ctx, pal, eye, 0.6 * near);
  }
  const wooden = (list, on = at) => {
    ctx.beginPath();
    for (const b of list) beam(ctx, on, b);
    ctx.fillStyle = wood;
    ctx.globalAlpha = grow;
    ctx.fill();
    scratch(ctx, pal, eye, grow);
  };
  const posts = [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8];
  // The posts it stands on, with braces between them.
  wooden([...posts.map((u) => [u, 1.7, u, 2.6, 0.2]), ...posts.slice(1).map((u) => [u - 1.6, 1.78, u, 2.5, 0.09])]);
  // The far rail stands against the sky, and the near one before the planks.
  const rail = [...posts.map((u) => [u, 0, u, 0.62, 0.15]), ...Array.from({ length: 12 }, (_, i) => [-5.4 + i * 0.9, 0.6, -4.5 + i * 0.9, 0.6, 0.1])];
  for (const v of [0.66, 1.56]) wooden(rail, (u, up) => at(u, v, up));
}
