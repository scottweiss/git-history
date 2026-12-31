// Towns and hamlets: folders. And the bridges on the way there.

import { dice, hash } from './noise.js';
import { smooth, speck, spread, swell } from './pen.js';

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
};

// Lines this thin are drawn ten times as fast as wider ones, so all texture is.
const hair = (eye) => eye.px * 0.5;

const channels = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number));
const mixed = new Map();

// A wash of one color over another, so that nothing shows through.
function mix(over, under, much = 1) {
  const key = `${over} ${under} ${much}`;
  if (!mixed.has(key)) {
    const [r, g, b, a = 1] = channels(over);
    const base = channels(under);
    mixed.set(key, `rgb(${[r, g, b].map((v, i) => Math.round(v * a * much + base[i] * (1 - a * much))).join(', ')})`);
  }
  return mixed.get(key);
}

// From afar a house is as it always was. Then it grows solid.
const grown = (eye) => eye.see(28, 28, 50);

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
function band(ctx, above, below, color, alpha) {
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

// A roof is washed twice, and the second wash runs down from the ridge.
function roofing(ctx, line, at, o, sunny, pal, eye) {
  const { deep, from, to, seed, grow = 1 } = o;
  const tone = 0.52 + 0.02 * Math.floor(10 * speck(seed, 2)); // some roofs are older than others
  fill(ctx, line, sunny ? mix(pal.red, pal.land, tone) : mix(pal.shade, mix(pal.red, pal.land, tone + 0.08), 0.8), grow);
  const wet = eye.see(deep, 12, 22);
  if (wet) {
    const low = [];
    for (let i = 0; i <= 6; i++) {
      const v = deep * (0.3 + 0.4 * speck(seed + i, 7));
      low.push(...at(from(v) + ((to(v) - from(v)) * i) / 6, v));
    }
    for (let i = 6; i >= 0; i--) low.push(...at(from(deep) + ((to(deep) - from(deep)) * i) / 6, deep));
    fill(ctx, low, pal.red, 0.28 * wet);
  }
  (o.cover === 'thatch' ? thatch : courses)(ctx, at, o, pal, eye);
}

// Windows on one side of a house: [along, up, width, height].
function windows(ctx, at, list, { lit = false, shutters = 0, sharp = false } = {}, pal, eye) {
  const seen = eye.see(0.5, 2, 3.6);
  if (!seen || !list.length) return;
  const holes = () => {
    ctx.beginPath();
    for (const [u, v, w, h] of list) sharp ? arch(ctx, at, u, v, w, h) : piece(ctx, at, u, v, w, h);
  };
  holes();
  ctx.fillStyle = lit ? LIT : pal.ink;
  ctx.globalAlpha = seen * (lit ? 1 : 0.72);
  ctx.fill();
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
      ctx.fillStyle = mix(shutters > 1 ? pal.red : pal.soft, pal.card, 0.6);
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
  holes();
  scratch(ctx, pal, eye, seen);
  ctx.beginPath();
  for (const [u, v, w] of list) beam(ctx, at, [u - 0.06, v - 0.03, u + w + 0.06, v - 0.03, 0.07]);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = seen;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function door(ctx, at, u, w, h, { round = false, open = false, lit = false, steps = 1 } = {}, pal, eye) {
  const seen = eye.see(w, 1.8, 3.4);
  if (!seen) return;
  const path = () => {
    ctx.beginPath();
    round ? arch(ctx, at, u, 0, w, h, round === 'sharp' ? 0.7 : 0) : piece(ctx, at, u, 0, w, h);
  };
  path();
  ctx.fillStyle = open ? (lit ? LIT : pal.ink) : mix(pal.soft, pal.card, 0.85);
  ctx.globalAlpha = seen * (open && !lit ? 0.85 : 1);
  ctx.fill();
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
  scratch(ctx, pal, eye, seen);
  // Worn steps.
  ctx.beginPath();
  for (let i = 0; i < steps; i++) beam(ctx, at, [u - 0.1 - i * 0.12, -0.03 - i * 0.09, u + w + 0.1 + i * 0.12, -0.03 - i * 0.09, 0.09]);
  ctx.fillStyle = pal.card;
  ctx.fill();
  scratch(ctx, pal, eye, seen);
}

// Everything about a house that has to be settled once.
function home(x, y, r, seed, kind, { turn = 1, long, lit = false, grow = 1 } = {}) {
  const roll = dice(seed);
  const high = 1.1 * r;
  return {
    x, y, r, kind, turn, lit, grow, seed: seed % 9973, high, top: high + 1.25 * r, ...KINDS[kind],
    long: long ?? r * (1.6 + 0.8 * roll()),
    side: roll() < 0.5 ? -1 : 1, // where the door is
    stack: ['barn', 'church', 'chapel'].includes(kind) || roll() < 0.12 ? 0 : 0.15 + 0.6 * roll(), // where the chimney is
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
}

// Spots on a house that others need: along the ridge, and the chimney's top.
const ridge = ({ x, y, top, turn, sag, long }, u) => [x + turn * ASIDE * u, y - top - UP * u + (sag * 4 * u * (long - u)) / long ** 2];
const smokestack = (o) => [o.x + o.turn * ASIDE * o.long * o.stack + 0.08, o.y - o.top - UP * o.long * o.stack - o.tall - 0.1];

// The room it takes on the sheet: left, top, right and low.
function extent(o) {
  const [back, away] = [o.long * ASIDE, o.wing && o.wing + 0.2 - 0.25 * o.r];
  return [o.x - 1.25 * o.r - (o.turn < 0 ? back : away), o.y - 2.3 * o.r, o.x + 1.25 * o.r + (o.turn < 0 ? away : back), o.y + 0.1];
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

function beams(ctx, at, list, pal, eye) {
  const seen = eye.see(0.8, 3.4, 6.5);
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

// The shadow a building throws on the ground, in level lines.
function cast(ctx, x, y, long, seen, pal, eye) {
  const at = plane(x, y, ASIDE, -UP, 1, 0);
  fill(ctx, [...at(0, -0.05), ...at(0.15, 0.7), ...at(long, 0.95), ...at(long, 0)], pal.shade, 0.8 * seen);
  hatching(ctx, long, 2.2 / UP, 0.6 * eye.see(long, 14, 26), pal, eye, (u) => {
    go(ctx, at(u, 0));
    on(ctx, at(u, 0.5 + 0.7 * speck(u, x)));
  });
}

// The long side of a house, going back from us, with its roof.
function side(ctx, o, pal, eye) {
  const { x, y, r, turn, long, high, top, roof, seed, wall, kind, grow } = o;
  const at = plane(x + turn * r, y, ASIDE * turn, -UP, 0, -1);
  const deep = 1.768 * r;
  const slope = (u, v) => {
    const t = u / long;
    return [x + turn * (u * ASIDE + v * 0.707), y - top - u * UP + v * 0.707 + o.sag * 4 * t * (1 - t) * (1 - (v / deep) * 0.5)];
  };
  const back = roof === 'hip' ? 0.62 * r : 0;
  const end = (v) => long - back * (1 - v / deep);
  const face = [...at(0, 0), ...at(0, high + 0.1 * r), ...at(long, high + 0.1 * r), ...at(long, 0)];
  const near = eye.see(r, 9, 18);
  if (turn > 0) cast(ctx, x + r, y, long, grow, pal, eye);
  fill(ctx, face, turn > 0 ? mix(pal.shade, pal.land, 0.8) : pal.land, grow);
  if (turn > 0) hatching(ctx, long, 3.6, 0.45 * eye.see(r, 16, 30), pal, eye, (u) => {
    go(ctx, at(u, high));
    on(ctx, at(u, high * 0.45 * speck(u + 1, seed)));
  });
  if (wall === 'timber') {
    const list = [[0.08, 0, 0.08, high], [long - 0.08, 0, long - 0.08, high], [0, high * 0.52, long, high * 0.52]];
    const n = Math.max(2, Math.round(long / 1.1));
    for (let i = 1; i < n; i++) list.push([(long * i) / n, 0, (long * i) / n, high]);
    if (o.frame) list.push([0.1, high * 0.52, 0.55, high, 0.1], [long - 0.1, high * 0.52, long - 0.55, high, 0.1]);
    beams(ctx, at, list, pal, eye);
  } else if (wall === 'stone') courses(ctx, at, { deep: high, from: () => 0, to: () => long, step: 0.3, each: 0.55, bare: 0.1, sight: 0.8, seed }, pal, eye);
  else if (wall === 'boards') planks(ctx, at, 0, long, () => high, seed, pal, eye);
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
  outline(ctx, [face], pal, eye, { alpha: grow });
  const line = [];
  for (let i = 0; i <= 4; i++) line.push(...slope((end(0) * i) / 4, 0));
  for (let i = 4; i >= 0; i--) line.push(...slope((long * i) / 4, deep));
  roofing(ctx, line, slope, { cover: o.cover, deep, from: () => 0, to: end, sight: 0.72, bare: turn > 0 ? 0.75 : 0.35, seed, grow }, turn < 0, pal, eye);
  outline(ctx, [line], pal, eye, { alpha: grow });
  const eaves = [...slope(0, deep), ...slope(long * 0.5, deep), ...slope(long, deep)];
  const foot = [...at(0, 0), ...at(long, 0)];
  press(ctx, turn > 0 ? [eaves, foot, [...slope(end(0), 0), ...slope(end(deep / 2), deep / 2), ...slope(long, deep)], [...at(long, high * 0.8), ...at(long, 0)]] : [eaves, foot], pal, eye, grow);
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
function dormer(ctx, { turn, long, dormer: where, lit, seed }, slope, deep, pal, eye) {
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
  fill(ctx, face, turn > 0 ? mix(pal.shade, pal.land) : pal.card, seen);
  windows(ctx, plane(a, b, ASIDE * turn, -UP, 0, -1), [[-w * 0.36, 0.12, w * 0.72, 0.36]], { lit }, pal, eye);
  fill(ctx, roof, mix(pal.red, pal.land, 0.62), seen);
  courses(ctx, (u, v) => [a - turn * peak * (1 - u) + (p - a) * v + (v * turn * (peak - h)) * (1 - u), b - peak + (q - h - b + peak) * v], { deep: 1, from: () => 0, to: () => 1, step: 0.34, each: 0.3, bare: 0.8, sight: 0.6, seed }, pal, eye);
  outline(ctx, [cheek, face, roof], pal, eye, { width: 0.38, alpha: seen });
}

// The front of a house, where it always stood.
function front(ctx, o, pal, eye) {
  const { x, y, r, high, top, roof, seed, kind, grow } = o;
  const at = plane(x, y, 1, 0, 0, -1);
  const body = [x - r, y, x - r, y - high, x + r, y - high, x + r, y];
  const cap = [x - 1.25 * r, y - high, x, y - top, x + 1.25 * r, y - high];
  const near = eye.see(r, 9, 18);
  fill(ctx, body, pal.land);
  if (kind === 'church') fill(ctx, body, pal.card, grow);
  // From afar the whole gable is roof, and what is behind it shows through.
  if (grow < 1) fill(ctx, cap, pal.red, 0.72 * (1 - grow));
  const lines = [[x - r, y, x, y, x + r, y], [x + r, y - high, x + r, y]];
  if (roof === 'hip') {
    hatching(ctx, 2 * r, 3, 0.6 * near, pal, eye, (u) => {
      ctx.moveTo(x - r + u, y - high);
      ctx.lineTo(x - r + u, y - high + 0.24 + 0.2 * (u / r / 2) + 0.12 * speck(u, seed));
    });
    footing(ctx, at, o, pal, eye);
    openings(ctx, at, o, pal, eye);
    outline(ctx, [body], pal, eye);
    roofing(ctx, cap, (u, v) => [x + u, y - top + v], { cover: o.cover, deep: top - high, from: (v) => -v, to: (v) => v, bare: 0.3, seed: seed + 5, grow }, true, pal, eye);
    outline(ctx, [cap], pal, eye);
    if (o.cover === 'thatch') fringe(ctx, x, y - high, 1.25 * r, seed, pal, eye);
    else lines.push([cap[0], cap[1], x, y - high, cap[4], cap[5]]);
    press(ctx, lines, pal, eye, grow);
    return;
  }
  // The gable is a part of the wall, under boards that keep the rain out.
  const under = 0.2 + 0.02 * r;
  const wide = [x - r, y, x - r, y - high - 0.25 * r + under, x, y - top + under, x + r, y - high - 0.25 * r + under, x + r, y];
  fill(ctx, wide, pal.land, grow);
  walls(ctx, at, o, pal, eye);
  openings(ctx, at, o, pal, eye);
  if (grow < 1) outline(ctx, [body, cap], pal, eye, { alpha: 1 - grow });
  outline(ctx, [wide], pal, eye, { alpha: grow });
  if (roof === 'steps') {
    steps(ctx, o, pal, eye);
    press(ctx, lines, pal, eye, grow);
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
  fill(ctx, verge, mix(pal.red, pal.land, 0.8), grow);
  outline(ctx, [verge], pal, eye, { alpha: grow * eye.see(r, 5, 9) });
  if (roof === 'half') {
    const deep = 0.6 * r;
    const hood = [x - deep * 1.12, y - top + deep, x, y - top, x + deep * 1.12, y - top + deep];
    roofing(ctx, hood, (u, v) => [x + u, y - top + v], { cover: o.cover, deep, from: (v) => -v * 1.1, to: (v) => v * 1.1, bare: 0.4, seed, grow }, true, pal, eye);
    outline(ctx, [hood], pal, eye, { alpha: grow });
  }
  lines.push([x, y - top + under * 1.3, cap[4], cap[5] + under]);
  press(ctx, lines, pal, eye, grow);
}

// The cut ends of the straw along the eaves.
function fringe(ctx, x, y, half, seed, pal, eye) {
  const seen = eye.see(0.2, 1.6, 3.2);
  if (!seen) return;
  const band = [x - half, y, x + half, y, x + half - 0.08, y + 0.17, x, y + 0.2, x - half + 0.08, y + 0.17];
  fill(ctx, band, mix(pal.red, pal.card, 0.45), seen);
  outline(ctx, [band], pal, eye, { width: 0.35, alpha: seen });
  hatching(ctx, 2 * half - 0.1, 2.4, 0.7 * seen, pal, eye, (u) => {
    ctx.moveTo(x - half + 0.05 + u, y + 0.02);
    ctx.lineTo(x - half + 0.05 + u + (speck(u, seed) - 0.5) * 0.06, y + 0.17);
  });
}

// A front of stone that climbs in steps past its roof.
function steps(ctx, { x, y, r, high, top, grow }, pal, eye) {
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
  ctx.globalAlpha = grow;
  ctx.fill();
  ctx.beginPath();
  for (const off of [0, nib(0.5, eye)]) {
    ctx.moveTo(x - r + off, y - high + 0.32 + off);
    for (let i = 0; i < line.length; i += 2) ctx.lineTo(line[i] + off, line[i + 1] + off);
    ctx.lineTo(x + r + off, y - high + 0.32 + off);
  }
  scratch(ctx, pal, eye, grow);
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
  if (wall !== 'stone') footing(ctx, at, o, pal, eye);
  if (wall === 'timber') return beams(ctx, at, timbers(o), pal, eye);
  if (wall === 'boards') return planks(ctx, at, -r, r, (u) => Math.min(top - 0.3 - Math.abs(u), top), seed, pal, eye);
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
  if (kind === 'chapel') {
    door(ctx, at, -0.3, 0.6, 1.05, { round: 'sharp', steps: 2 }, pal, eye);
    rose(ctx, ...at(0, high + 0.32), 0.24, lit, pal, eye);
    return cross(ctx, at, top, pal, eye);
  }
  if (kind === 'barn') {
    door(ctx, at, -0.8, 1.6, Math.min(1.35, high * 0.9), { open: lit, lit }, pal, eye);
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
  ctx.fillStyle = mix(pal.soft, pal.card, 0.8);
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
  const seen = eye.see(w, 5, 9);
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
  const { x, r, turn, high, wing: w, seed, kind, lit, grow } = o;
  const y = o.y - UP * 1.1;
  const s = -turn;
  const [up, rise] = [high * 0.88, 0.85 * r];
  const at = plane(x + s * r, y, s, 0, 0, -1);
  const [tilt, lift] = [turn * ASIDE * 0.8 * r, rise + UP * 0.8 * r];
  const wall = [...at(-0.6 * r, 0), ...at(-0.6 * r, up), ...at(w, up), ...at(w, 0)];
  fill(ctx, wall, pal.land, grow);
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
    ctx.globalAlpha = 0.6 * grow;
    ctx.fill();
    ctx.globalAlpha = 1;
    beams(ctx, at, [[0.1, 0, 0.1, up], [w * 0.5, 0, w * 0.5, up], [w - 0.2, 0, w - 0.2, up], [w * 0.5, up * 0.45, w * 0.5 + 0.4, up * 0.8, 0.09]], pal, eye);
  } else windows(ctx, at, Array.from({ length: Math.round(w / 1.1) }, (_, i, n = Math.round(w / 1.1)) => [((i + 0.5) * w) / n - 0.24, up * 0.36, 0.48, Math.min(0.55, up * 0.42)]), { lit, shutters: o.wall === 'plaster' && o.shutters }, pal, eye);
  hatching(ctx, w, 2.8, 0.6 * eye.see(r, 9, 18), pal, eye, (u) => {
    go(ctx, at(u, up));
    on(ctx, at(u, up - 0.25 - 0.12 * speck(u, seed)));
  });
  outline(ctx, [wall], pal, eye, { alpha: grow });
  const [a, b] = at(w + 0.16, up - 0.1);
  const [c] = at(-0.6 * r, 0);
  const roof = [a, b, a + tilt, b - lift, c + tilt, b - lift, c, b];
  const long = Math.abs(a - c);
  roofing(ctx, roof, (u, v) => [a - s * u + tilt * (1 - v / 2), b - lift * (1 - v / 2)], { cover: o.cover, deep: 2, from: () => 0, to: () => long, sight: lift / 2, bare: 0.3, seed: seed + 9, grow }, true, pal, eye);
  outline(ctx, [roof], pal, eye, { alpha: grow });
  press(ctx, [[a, b, (a + c) / 2, b, c, b], [...at(0, 0), ...at(w, 0)]], pal, eye, grow);
}

function chimney(ctx, o, pal, eye) {
  const seen = eye.see(0.9, 1.8, 3.4);
  if (!seen) return;
  const { x, y, top, turn, long, stack, behind, tall: h } = o;
  const [a, b] = [x + turn * ASIDE * long * stack, y - top - UP * long * stack];
  const w = 0.4;
  const low = behind ? 0.1 : 0.6;
  const lean = behind ? 0 : 0.2 * turn;
  const face = [a - w / 2, b + low - lean, a - w / 2, b - h, a + w / 2, b - h, a + w / 2, b + low + lean];
  const flank = [a + w / 2, b + low + lean, a + w / 2, b - h, a + w / 2 + 0.2, b - h - 0.1, a + w / 2 + 0.2, b + low - 0.1];
  fill(ctx, flank, mix(pal.shade, mix(pal.red, pal.land, 0.3), 2.2), seen);
  fill(ctx, face, mix(pal.red, pal.land, 0.26), seen);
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
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = 0.6 * seen;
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
  basket: [['soft', 'soft', 7, [0.1, -0.46, 0.2, -0.47, 0.34, -0.46, 0.3, -0.32, 0.14, -0.32]], ['line', 'hair', 12, [[0.12, -0.42, 0.18, -0.53, 0.26, -0.53, 0.31, -0.42], [0.12, -0.39, 0.31, -0.39]]]],
  staff: [['line', 'hair', 6, [[0.25, -0.95, 0.24, 0]]]],
  sack: [['soft', 'card', 5, [-0.08, -0.84, -0.02, -0.62, -0.12, -0.46, -0.32, -0.5, -0.36, -0.74, -0.2, -0.9]]],
  spear: [['line', 'hair', 5, [[0.25, -1.35, 0.25, 0]]], ['flat', 'card', 8, [0.25, -1.4, 0.2, -1.2, 0.25, -1.16, 0.3, -1.2]]],
  barrow: [['line', 'hair', 6, [[0.12, -0.5, 0.62, -0.38], [0.55, -0.4, 0.55, -0.05]]], ['soft', 'card', 6, [0.3, -0.42, 0.3, -0.62, 0.55, -0.66, 0.75, -0.5, 0.7, -0.34, 0.4, -0.3]], ['soft', 'card', 6, oval(0.72, -0.12, 0.12)]],
  fork: [['line', 'hair', 6, [[0.25, -1.15, 0.24, 0]]], ['line', 'hair', 9, [[0.18, -1.32, 0.19, -1.17, 0.31, -1.17, 0.33, -1.32], [0.25, -1.34, 0.25, -1.15]]]],
  hoop: [['line', 'hair', 7, [[0.2, -0.5, 0.42, -0.42]]], ['soft', '', 7, oval(0.5, -0.3, 0.3)]],
};
const DRESS = [-0.06, -0.8, 0.07, -0.8, 0.12, -0.66, 0.06, -0.52, 0.17, -0.25, 0.22, 0.01, 0, 0.03, -0.21, 0.01, -0.14, -0.25, -0.07, -0.52, -0.12, -0.66];
const TUNIC = [-0.08, -0.8, 0.07, -0.8, 0.14, -0.66, 0.1, -0.5, 0.16, -0.3, 0, -0.28, -0.16, -0.3, -0.1, -0.5, -0.14, -0.66];

const person = ({ skirt, hat, hold, dress }) => [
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
];

const pick = (list, t) => list[Math.floor(t * list.length)];

// Somebody, by a number of their own.
function someone(seed) {
  const roll = dice(seed);
  const skirt = roll() < 0.45;
  return person({
    skirt,
    hat: pick(skirt ? [2, 3, 0, 2] : [1, 4, 0, 4], roll()),
    hold: pick(skirt ? ['basket', 'basket', '', 'staff'] : ['', 'staff', 'sack', 'barrow', '', 'fork'], roll()),
    dress: pick(['card', 'soft', 'red', 'soft', 'card'], roll()),
  });
}
const guard = person({ hat: 5, hold: 'spear', dress: 'red' });
const child = person({ hat: 1, hold: 'hoop', dress: 'card' });
// Three balls in the air, and one in each hand.
const juggler = [
  ...person({ hat: 0, dress: 'red' }),
  ['line', 'hair', 7, [[-0.05, -0.72, -0.18, -0.56, -0.26, -0.72]]],
  ...[[0.24, -0.6], [-0.28, -0.8], [0.18, -1.12], [-0.02, -1.3], [-0.22, -1.1]].map(([x, y]) => ['soft', 'card', 8, oval(x, y, 0.055)]),
];

// Somebody who sits on a bridge and hopes for a fish.
const angler = [
  ['line', 'leg', 5, [[-0.04, -0.3, 0.17, -0.28, 0.2, 0.02]]],
  ['soft', 'soft', 4.5, [-0.13, -0.26, -0.14, -0.55, -0.08, -0.78, 0.07, -0.78, 0.12, -0.55, 0.12, -0.26]],
  ['line', 'hair', 7, [[0, -0.66, 0.14, -0.52, 0.28, -0.56], [0.2, -0.5, 1.5, -1.15], [1.5, -1.15, 1.54, 0.6, 1.5, 2.3]]],
  ['line', 'hair', 12, [[1.36, 2.32, 1.5, 2.38, 1.66, 2.31], [1.28, 2.4, 1.5, 2.48, 1.74, 2.39]]],
  ['soft', 'card', 4.5, oval(0.02, -0.87, 0.085)],
  ...HATS[1],
];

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
    ['soft', 'soft', 12, [0.1, -0.16, 0.16, -0.12, 0.09, -0.04, -0.04, 0, -0.2, 0.02, -0.08, -0.08, 0.02, -0.11]],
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
    ['soft', 'ink', 4, oval(0, -0.52, 0.4, 0.14)],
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
    ['soft', 'card', 7, [-0.4, 0, -0.1, 0.02, -0.04, -0.24, -0.16, -0.46, -0.26, -0.54, -0.36, -0.44, -0.46, -0.24]],
    ['soft', 'card', 7, [0.02, 0.04, 0.32, 0.02, 0.38, -0.2, 0.26, -0.42, 0.16, -0.5, 0.06, -0.4, -0.04, -0.2]],
    ['line', 'hair', 13, [[-0.32, -0.42, -0.2, -0.42], [0.1, -0.38, 0.22, -0.38], [-0.3, -0.3, -0.34, -0.1], [0.18, -0.3, 0.2, -0.06]]],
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
    ['soft', 'ink', 12, oval(0, -0.33, 0.06, 0.04)],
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
  boat: [
    ['soft', 'soft', 4, [-1.1, -0.2, -1.1, -0.2, -0.7, -0.52, 0, -0.62, 0.7, -0.52, 1.1, -0.2, 1.1, -0.2, 0.6, -0.04, 0, 0, -0.6, -0.04]],
    ['line', 'hair', 6, [[-1.1, -0.22, -0.5, -0.44, 0, -0.5, 0.5, -0.44, 1.1, -0.22]]],
    ['line', 'hair', 9, [[-0.95, -0.2, -0.4, -0.3, 0.1, -0.33, 0.9, -0.2], [-0.8, -0.12, -0.3, -0.17, 0.2, -0.18, 0.75, -0.12], [-0.4, -0.5, -0.42, -0.06], [0.42, -0.5, 0.44, -0.06]]],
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
  nest: [
    ['line', 'hair', 6, [[0.02, -0.1, 0.02, -0.34], [0.1, -0.1, 0.09, -0.32]]],
    ['soft', 'card', 6, [-0.2, -0.36, -0.02, -0.3, 0.2, -0.34, 0.26, -0.48, 0.2, -0.62, 0.28, -0.68, 0.5, -0.56, 0.26, -0.58, 0.16, -0.5, 0, -0.5, -0.12, -0.44]],
    ['soft', 'ink', 9, [-0.26, -0.38, -0.02, -0.34, 0, -0.42, -0.12, -0.44]],
    ['soft', 'soft', 5, [-0.4, -0.12, -0.36, 0.06, 0.4, 0.06, 0.44, -0.12, 0.2, -0.16, -0.2, -0.16]],
    ['line', 'hair', 10, [[-0.46, -0.08, 0.3, -0.02], [-0.34, 0.02, 0.48, -0.1], [-0.4, -0.02, 0.1, -0.12], [-0.1, 0.04, 0.44, -0.02]]],
  ],
};

// Boards that hang over a door: a boot, a key, a horseshoe, a mug, a fish and a star.
const SIGNS = [
  [['flat', 'ink', 12, [-0.09, -0.15, 0.03, -0.15, 0.04, -0.01, 0.15, 0.06, 0.15, 0.13, -0.09, 0.13]]],
  [['line', 'hair', 12, [[-0.02, 0, 0.15, 0, 0.15, 0.08], [0.09, 0, 0.09, 0.06]]], ['soft', '', 12, oval(-0.09, 0, 0.065)]],
  [['line', 'post', 12, [[-0.07, 0.12, -0.11, 0, -0.07, -0.1, 0.07, -0.1, 0.11, 0, 0.07, 0.12]]]],
  [['flat', 'ink', 12, [-0.1, -0.09, 0.05, -0.09, 0.04, 0.12, -0.09, 0.12]], ['line', 'hair', 12, [[0.05, -0.05, 0.12, -0.03, 0.11, 0.05, 0.04, 0.07]]]],
  [['flat', 'ink', 12, [-0.15, 0, -0.04, -0.08, 0.07, -0.01, 0.15, -0.08, 0.15, 0.08, 0.07, 0.01, -0.04, 0.08]]],
  [['flat', 'ink', 12, [0, -0.15, 0.04, -0.04, 0.15, -0.04, 0.06, 0.03, 0.1, 0.14, 0, 0.08, -0.1, 0.14, -0.06, 0.03, -0.15, -0.04, -0.04, -0.04]]],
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
function put(ctx, parts, x, y, pal, eye, { size = 1, turn = 1, shadow = 0 } = {}) {
  if (!eye.near(x, y, 2.6 * size)) return;
  const run = (line, close) => {
    ctx.moveTo(x + line[0] * size * turn, y + line[1] * size);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(x + line[i] * size * turn, y + line[i + 1] * size);
    if (close) ctx.closePath();
  };
  // Runs halfway between the points, so the line is soft.
  const soft = (line) => {
    const n = line.length;
    for (let i = 0; i <= n; i += 2) {
      const [a, b, c, d] = [x + line[i % n] * size * turn, y + line[(i + 1) % n] * size, x + line[(i + 2) % n] * size * turn, y + line[(i + 3) % n] * size];
      if (i) ctx.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      else ctx.moveTo((a + c) / 2, (b + d) / 2);
    }
    ctx.closePath();
  };
  if (shadow) shaded(ctx, x, y, shadow, pal, eye);
  const wide = { hair: hair(eye), post: Math.max(hair(eye), 0.07 * size), leg: 0.085 * size };
  ctx.strokeStyle = pal.ink;
  for (const [how, color, from, line] of parts) {
    const seen = eye.see(size, from, from * 1.5);
    if (!seen) continue;
    ctx.globalAlpha = seen;
    ctx.beginPath();
    if (how === 'line') {
      for (const l of line) run(l);
      ctx.lineWidth = wide[color];
      ctx.stroke();
      continue;
    }
    if (how === 'soft') soft(line);
    else run(line, true);
    if (color) {
      ctx.fillStyle = color === 'shade' ? pal.shade : color === 'card' ? pal.card : color === 'ink' ? pal.ink : mix(pal[color], pal.card, color === 'soft' ? 0.6 : 0.75);
      ctx.fill();
    }
    if (color === 'shade') continue;
    ctx.lineWidth = wide.hair;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// The shadow at the foot of something, in a few level lines.
function shaded(ctx, x, y, wide, pal, eye) {
  const seen = eye.see(wide, 4, 8);
  if (!seen) return;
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
  const rim = (off) => {
    ctx.moveTo(edge[0][0] + off, edge[0][1] + off);
    for (let i = 1; i <= m; i++) {
      const [[ax, ay], [bx, by]] = [edge[i - 1], edge[i % m]];
      const round = 0.45 + 0.35 * speck(i, seed + 2);
      ctx.quadraticCurveTo((ax + bx) / 2 + (by - ay) * round + off, (ay + by) / 2 - (bx - ax) * round + off, bx + off, by + off);
    }
  };
  ctx.beginPath();
  rim(0);
  ctx.fillStyle = pal.land;
  ctx.globalAlpha = seen;
  ctx.fill();
  // The side that is turned from the light.
  const dark = edge.slice(0, Math.round(m * 0.42));
  const depth = dark.map((_, i) => 1 - (0.3 + 0.14 * speck(i, seed)) * Math.sin((Math.PI * i) / (dark.length - 1)));
  band(ctx, dark.flat(), dark.flatMap(([x, y], i) => [mid[0] + (x - mid[0]) * depth[i], mid[1] + (y - mid[1]) * depth[i]]), pal.shade, seen);
  ctx.beginPath();
  rim(0);
  rim(-nib(0.35, eye));
  scratch(ctx, pal, eye, seen);
  const [left, top] = [0, 1].map((i) => Math.min(...heaps.map((h) => h[i] - h[2])));
  const [wide, tall] = [0, 1].map((i) => Math.max(...heaps.map((h) => h[i] + h[2])) - [left, top][i]);
  const leaf = Math.max(2.2 * eye.px * eye.dim, 0.07);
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
    if (luck > 0.14 + 0.75 * (u * 0.8 + v) + 0.8 * ((x - mid[0]) / wide) + 0.8 * (1 - gap) + 0.9 * ((y - mid[1]) / tall)) continue;
    // Two lobes side by side, bent the way the heap is.
    const a = Math.atan2(v, u) + (speck(luck, i) - 0.5) * 1.3;
    const long = leaf * (0.75 + 0.6 * speck(i, luck));
    const [c, d, p, q] = [-Math.sin(a) * long, Math.cos(a) * long, Math.cos(a) * long * 1.1, Math.sin(a) * long * 1.1];
    ctx.moveTo(x - c, y - d);
    ctx.quadraticCurveTo(x - c * 0.6 + p, y - d * 0.6 + q, x, y);
    ctx.quadraticCurveTo(x + c * 0.6 + p, y + d * 0.6 + q, x + c, y + d);
  }
  scratch(ctx, pal, eye, seen);
}

function bush(ctx, x, y, w, seed, pal, eye) {
  const seen = eye.see(w, 5, 9);
  if (!seen || !eye.near(x, y - w * 0.4, w * 1.5)) return;
  shaded(ctx, x, y, w * 0.8, pal, eye);
  leaves(ctx, [[-0.2, 0.36, 0.3], [0.24, 0.3, 0.26], [-0.02, 0.24, 0.24]].map(([u, v, r], i) => [x + (u + 0.12 * (speck(seed, i) - 0.5)) * w, y - v * w, r * w * (0.85 + 0.3 * speck(i, seed))]), 19, seed, pal, eye, seen);
}

// A fruit tree, small enough for a garden.
function fruit(ctx, x, y, w, seed, pal, eye) {
  const seen = eye.see(w, 5, 9);
  if (!seen || !eye.near(x, y - w * 0.8, w * 1.4)) return;
  const near = eye.see(w, 14, 28);
  const lean = (speck(seed, 9) - 0.5) * 0.2 * w;
  const tall = 0.9 + 0.35 * speck(seed, 4);
  const at = (u, v) => [x + u * w + lean * Math.min(1, v * 1.6), y - v * w * tall];
  shaded(ctx, x, y, w * 0.75, pal, eye);
  // The trunk stands on its roots, and forks below the leaves.
  const trunk = [[-0.17, -0.01], [-0.08, 0.05], [-0.055, 0.2], [-0.06, 0.4], [-0.16, 0.62], [0, 0.52], [0.18, 0.64], [0.065, 0.4], [0.05, 0.2], [0.07, 0.06], [0.16, -0.02], [0.03, 0.02]].flatMap(([u, v]) => at(u, v));
  fill(ctx, trunk, pal.land, seen);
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
  const heaps = [[-0.02, 1.12, 0.31], [-0.29, 0.93, 0.27], [0.28, 0.98, 0.27], [-0.14, 0.72, 0.24], [0.2, 0.7, 0.24]]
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
}

// Pales on two rails, along a line of points. From afar only some of the
// pales can be told apart.
function fence(ctx, line, pal, eye, high = 0.45) {
  const seen = eye.see(high, 2.2, 4.5);
  if (!seen) return;
  const pales = [[], [], []];
  ctx.beginPath();
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    const n = 4 * Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 1.1));
    for (const h of [0.3, 0.7]) {
      ctx.moveTo(ax, ay - high * h);
      ctx.lineTo(bx, by - high * h);
    }
    for (let j = 0; j <= n; j++) pales[j % 4 ? 1 + (j % 2) : 0].push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  scratch(ctx, pal, eye, 0.8 * seen);
  for (const [i, gap] of [1.1, 0.28, 0.55].entries()) {
    const much = seen * eye.see(gap, 3, 5);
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

// Beds of vegetables, one behind the other, with a fence around them.
function garden(ctx, x, y, w, seed, pal, eye) {
  const seen = eye.see(w, 9, 16);
  if (!seen || !eye.near(x + w / 2, y, w + 2)) return;
  const deep = 3.4;
  const near = eye.see(0.3, 2.6, 5);
  const at = plane(x, y, 1, 0, ASIDE * 0.7, -UP);
  fence(ctx, [...at(0, deep), ...at(w, deep)], pal, eye);
  for (const [row, v] of [2.55, 1.6, 0.65].entries()) {
    fill(ctx, [...at(0.15, v - 0.3), ...at(w - 0.15, v - 0.3), ...at(w - 0.15, v + 0.3), ...at(0.15, v + 0.3)], pal.shade, seen);
    if (!near) continue;
    const crop = Math.floor(speck(seed, row) * 4);
    const n = Math.round(w / [0.34, 0.26, 0.4, 0.42][crop]);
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
      } else {
        // Pumpkins.
        ctx.moveTo(a + 0.1, b - 0.09);
        ctx.ellipse(a, b - 0.09, 0.12, 0.09, 0, 0, 7);
        ctx.moveTo(a, b - 0.17);
        ctx.quadraticCurveTo(a + 0.05, b - 0.27, a + 0.16, b - 0.22);
      }
    }
    scratch(ctx, pal, eye, near);
  }
  fence(ctx, [...at(0, deep), ...at(0, 0), ...at(w * 0.4, 0)], pal, eye);
  fence(ctx, [...at(w * 0.62, 0), ...at(w, 0), ...at(w, deep)], pal, eye);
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

const hut = (ctx, x, y, r, pal) => {
  ctx.beginPath();
  ctx.rect(x - r, y - r * 1.1, r * 2, r * 1.1);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 1.25, y - r * 1.1);
  ctx.lineTo(x, y - r * 1.1 - r * 1.25);
  ctx.lineTo(x + r * 1.25, y - r * 1.1);
  ctx.closePath();
  ctx.fillStyle = pal.red;
  ctx.globalAlpha = 0.72;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.fillStyle = pal.land;
};

// From afar a town is a handful of roofs, in a ring if it has a wall.
function afar(ctx, { x, y, wide, deep, walled, lit, church }, spots, pal, eye) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.5 * eye.pen;
  ctx.fillStyle = pal.land;
  if (walled) chain(ctx, x, y, wide, deep, Math.PI, 2 * Math.PI, pal, eye);
  spots.forEach(([a, b, r], i) => {
    hut(ctx, a, b, r, pal);
    if (lit) {
      ctx.fillStyle = LIT;
      ctx.fillRect(a - 0.35, b - r * 0.75, 0.7, 0.7);
      ctx.fillStyle = pal.land;
    }
    if (!church || i !== spots.length >> 1) return;
    hut(ctx, x + 2.4, y + 0.8, 1.7, pal);
    ctx.beginPath();
    ctx.rect(x - 1, y - 4.6, 2, 5.4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 1.3, y - 4.6);
    ctx.lineTo(x, y - 9.4);
    ctx.lineTo(x + 1.3, y - 4.6);
    ctx.closePath();
    ctx.fillStyle = pal.red;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.land;
  });
  if (!walled) return;
  chain(ctx, x, y, wide, deep, 0, Math.PI, pal, eye);
  ctx.fillStyle = pal.card;
  for (const a of [0, 0.5, 1, 1.35, 1.65]) {
    ctx.beginPath();
    ctx.rect(x + Math.cos(a * Math.PI) * wide - 0.9, y + Math.sin(a * Math.PI) * deep - 3, 1.8, 3.5);
    ctx.fill();
    ctx.stroke();
  }
}

// A wall from afar: a line with a pattern in it.
function chain(ctx, x, y, wide, deep, from, to, pal, { pen }, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x, y, wide, deep, 0, from, to);
  ctx.lineWidth = 1.9 * pen;
  ctx.strokeStyle = pal.ink;
  ctx.stroke();
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = 0.9 * pen;
  ctx.setLineDash([1.1, 0.7]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.5 * pen;
  ctx.globalAlpha = 1;
}

const follow = (ctx, line, off = 0) => {
  ctx.moveTo(line[0] + off, line[1] + off);
  for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] + off, line[i + 1] + off);
};

// Half of the town wall. The far half shows its inner side with the walk, and
// is drawn before the houses. The near half comes after them. The wall is a
// ring seen from above, so equal turns are equal steps.
function rampart(ctx, { x, y, wide, deep, seed }, ours, pal, eye) {
  if (!eye.near(x, y + (ours ? wide - 2 : 2 - wide), wide + 1)) return;
  const grow = grown(eye);
  const from = ours ? 0 : Math.PI;
  if (grow < 1) chain(ctx, x, y, wide, deep, from, from + Math.PI, pal, eye, 1 - grow);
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
    band(ctx, line, walk, pal.card, grow);
    ctx.beginPath();
    follow(ctx, line);
    if (block) follow(ctx, run(WALK, edge));
    scratch(ctx, pal, eye, grow);
  }
  band(ctx, ours ? line : walk, foot, pal.card, grow);
  // It bends away from the light.
  const dark = ours ? [0, 1.55] : [Math.PI, 4.6];
  for (let i = 1; i <= 4; i++) {
    const to = dark[0] + ((dark[1] - dark[0]) * i) / 4;
    band(ctx, run(ours ? low : WALK, face, dark[0], to, 12), run(-0.4, face + 0.1, dark[0], to, 12), pal.shade, grow * (ours ? 0.45 : 0.33));
  }
  const spot = (u, v) => at(from + u / wide, WALK - v, face + 0.05 * v);
  courses(ctx, spot, { deep: WALK + 0.38, from: () => 0, to: () => Math.PI * wide, step: 0.31, each: 0.6, bare: 0, seed }, pal, eye);
  const long = (dark[1] - dark[0]) * wide * 0.85;
  hatching(ctx, long, 2.6, 0.6 * eye.see(1, 5, 9), pal, eye, (u) => {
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
  scratch(ctx, pal, eye, grow);
  if (ours) foundations(ctx, at, wide, seed, n, pal, eye);
}

// Slits to shoot through, ivy, and the grass along the foot of the wall.
function foundations(ctx, at, wide, seed, n, pal, eye) {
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
function tower(ctx, x, y, { w = 0.9, h = 3, hat = 2, lit = false, grow = 1, open = false } = {}, pal, eye) {
  if (!eye.near(x, y - 2, 4)) return;
  const bulge = 0.3 * grow;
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
    ctx.globalAlpha = 0.6 * grow;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  courses(ctx, round, { deep: h + 0.4, from: () => -1.5, to: () => 1.5, step: 0.31, each: 0.42, bare: 0.1, sight: 0.9, seed: speck(x, y) * 999 }, pal, eye);
  const near = eye.see(w, 5, 9);
  hatching(ctx, 0.95, 2.4, 0.55 * near, pal, eye, (u) => {
    dash(ctx, round(1.52 - u, 0.1), round(1.52 - u, 0.1 + (h + 0.2) * (1 - u) * (0.7 + 0.3 * speck(u, x))));
  });
  const off = nib(0.5, eye);
  ctx.beginPath();
  body();
  if (off) body(off);
  scratch(ctx, pal, eye);
  if (!grow) return;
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
  press(ctx, [[x + w, y - h, x + w, y + 0.35]], pal, eye, grow, 0.9);
  if (open) return crown(ctx, x, y - h, w + 0.16, grow, pal, eye);
  const brim = w + 0.28;
  const cone = [x - brim, y - h + 0.12, x, y - h - hat, x + brim, y - h + 0.12, x + brim * 0.5, y - h + 0.36, x - brim * 0.5, y - h + 0.36];
  fill(ctx, cone, mix(pal.red, pal.land, 0.66), grow);
  for (const t of [0.1, 0.5]) fill(ctx, [x, y - h - hat, x + brim, y - h + 0.12, x + brim * 0.5, y - h + 0.36, x + brim * t, y - h + 0.38], pal.shade, 0.75 * grow);
  const tall = hat + 0.3;
  courses(ctx, (u, v) => [x + (u * brim * v) / tall, y - h - hat + v + 0.26 * Math.sqrt(1 - u * u) * (v / tall)], { deep: tall, from: () => -1, to: () => 1, step: 0.28, each: 0.22, bare: 0.4, seed: 3 + x }, pal, eye);
  outline(ctx, [cone], pal, eye, { alpha: grow });
  press(ctx, [[x, y - h - hat, x + brim * 0.5, y - h - hat / 2 + 0.06, x + brim, y - h + 0.12], [x - brim * 0.5, y - h + 0.36, x + brim * 0.5, y - h + 0.36, x + brim, y - h + 0.12]], pal, eye, grow, 0.8);
  if (!near) return;
  ctx.beginPath();
  ctx.arc(x, y - h - hat - 0.1, 0.09, 0, 7);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = near;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// The top of a tower without a roof, with teeth all around.
function crown(ctx, x, y, w, grow, pal, eye) {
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
  band(ctx, far, foot(Math.PI / 2), mix(pal.shade, pal.card, 2), grow);
  band(ctx, near, low, pal.card, grow);
  band(ctx, near.slice(high > 0.55 ? 26 : 8), low.slice(8), pal.shade, grow);
  ctx.beginPath();
  for (const l of [far, near, low]) follow(ctx, l);
  follow(ctx, near, nib(0.5, eye));
  scratch(ctx, pal, eye, grow);
}

// The steeple of the church, with bells, a clock and a cock.
function steeple(ctx, { x, y, lit, seed, grow }, pal, eye) {
  if (!eye.near(x, y - 5, 7)) return;
  const [foot, top] = [y + 0.8, y - 4.6];
  const body = [x - 1, foot, x - 1, top, x + 1, top, x + 1, foot];
  const flank = [x + 1, foot, x + 1, top, x + 1.55, top - 0.27, x + 1.55, foot - 0.27];
  fill(ctx, flank, mix(pal.shade, pal.land, 1.8), grow);
  hatching(ctx, 5.2, 2.8, 0.6 * eye.see(1, 5, 9), pal, eye, (u) => follow(ctx, [x + 1, foot - u, x + 1.55, foot - u - 0.27]));
  outline(ctx, [flank], pal, eye, { alpha: grow });
  fill(ctx, body, pal.land);
  const at = plane(x, foot, 1, 0, 0, -1);
  courses(ctx, at, { deep: 5.4, from: () => -1, to: () => 1, step: 0.3, each: 0.5, bare: -0.2, seed: seed + 11 }, pal, eye);
  outline(ctx, [body], pal, eye);
  const near = eye.see(1, 3, 6);
  if (near) {
    // Bells behind two openings, and a slit below.
    ctx.beginPath();
    arch(ctx, at, -0.62, 4.1, 0.5, 0.98, 0.6);
    arch(ctx, at, 0.12, 4.1, 0.5, 0.98, 0.6);
    arch(ctx, at, -0.14, 1.75, 0.28, 0.72, 0.6);
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = near * 0.85;
    ctx.fill();
    if (lit) {
      ctx.beginPath();
      arch(ctx, at, -0.14, 1.75, 0.28, 0.72, 0.6);
      ctx.fillStyle = LIT;
      ctx.fill();
    }
    ctx.beginPath();
    for (const u of [-0.37, 0.37]) {
      go(ctx, at(u - 0.13, 4.38));
      bow(ctx, at(u - 0.06, 4.8), at(u, 4.8));
      bow(ctx, at(u + 0.06, 4.8), at(u + 0.13, 4.38));
    }
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = near;
    ctx.fill();
    ctx.beginPath();
    for (const v of [1.4, 2.65, 3.9]) beam(ctx, at, [-1.08, v, 1.08, v, 0.13]);
    for (let v = 0.02, i = 0; v < 5.2; v += 0.3, i++) for (const s of [-1, 1]) piece(ctx, at, s > 0 ? 1 - (i % 2 ? 0.38 : 0.24) : -1, v, i % 2 ? 0.38 : 0.24, 0.27);
    ctx.fill();
    scratch(ctx, pal, eye, near);
    clock(ctx, x, foot - 3.27, seed, pal, eye, near);
  }
  // Buttresses hold its corners.
  const prop = [x - 1.3, foot, x - 1.24, foot - 1, x - 1.12, foot - 1.15, x - 1.12, foot - 2.2, x - 0.84, foot - 2.5, x - 0.84, foot];
  fill(ctx, prop, pal.card, near);
  outline(ctx, [prop], pal, eye, { width: 0.4, alpha: near });
  const spire = [x - 1.3, top, x, top - 4.8, x + 1.3, top];
  fill(ctx, spire, pal.red);
  const dark = [x + 0.45, top, x, top - 4.8, x + 1.3 + 0.35 * grow, top - 0.2 * grow, x + 1.3, top];
  fill(ctx, dark, mix(pal.ink, pal.red, 0.3), grow);
  courses(ctx, (u, v) => [x + u, top - 4.8 + v], { deep: 4.8, from: (v) => -v * 0.27, to: (v) => v * 0.29, step: 0.28, each: 0.22, bare: 0.3, seed: 8 }, pal, eye);
  outline(ctx, [spire], pal, eye);
  outline(ctx, [dark], pal, eye, { width: 0.4, alpha: grow });
  if (!near) return;
  // A small window in the spire, and what stands on top of it.
  fill(ctx, [x - 0.62, top - 1, x - 0.62, top - 1.5, x - 0.36, top - 1.95, x - 0.1, top - 1.5, x - 0.1, top - 1], pal.card, near);
  outline(ctx, [[x - 0.62, top - 1, x - 0.62, top - 1.5, x - 0.36, top - 1.95, x - 0.1, top - 1.5, x - 0.1, top - 1]], pal, eye, { width: 0.4, alpha: near });
  ctx.beginPath();
  arch(ctx, plane(x - 0.36, top - 1.02, 1, 0, 0, -1), -0.14, 0, 0.28, 0.5, 0.5);
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = near;
  ctx.fill();
  ctx.beginPath();
  follow(ctx, [x, top - 4.7, x, top - 5.95]);
  follow(ctx, [x - 0.28, top - 5.3, x + 0.28, top - 5.3]);
  scratch(ctx, pal, eye, near);
  put(ctx, COCK, x, top - 5.9, pal, eye, { turn: seed % 2 ? 1 : -1 });
  if (seed % 3 === 0) birds(ctx, x + 1.4, top - 4, 6, seed, pal, eye);
}

const COCK = [['flat', 'ink', 6, [0.46, -0.42, 0.37, -0.47, 0.37, -0.58, 0.31, -0.53, 0.27, -0.61, 0.23, -0.53, 0.17, -0.55, 0.17, -0.42, 0.06, -0.27, -0.09, -0.25, -0.19, -0.35, -0.2, -0.55, -0.3, -0.66, -0.43, -0.64, -0.52, -0.5, -0.5, -0.34, -0.38, -0.46, -0.42, -0.24, -0.26, -0.05, 0, 0.04, 0.2, -0.04, 0.32, -0.22, 0.34, -0.38]]];

function clock(ctx, x, y, seed, pal, eye, seen) {
  ctx.beginPath();
  ctx.arc(x, y, 0.48, 0, 7);
  ctx.fillStyle = pal.card;
  ctx.globalAlpha = seen;
  ctx.fill();
  ctx.moveTo(x + 0.4, y);
  ctx.arc(x, y, 0.4, 0, 7);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    follow(ctx, [x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.34, x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4]);
  }
  scratch(ctx, pal, eye, seen);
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
function gate(ctx, { x, y, lit, grow, seed }, pal, eye) {
  if (!eye.near(x, y - 2, 4)) return;
  const box = [x - 0.9, y + 0.5, x - 0.9, y - 3, x + 0.9, y - 3, x + 0.9, y + 0.5];
  if (grow) for (const s of [-1, 1]) tower(ctx, x + s * 1.42, y + 0.1, { w: 0.56, h: 2.9, hat: 1.5, grow }, pal, eye);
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
  ctx.fillStyle = mix(pal.ink, pal.land, 0.85);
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
      fill(ctx, leaf, mix(pal.soft, pal.card, 0.85), stones);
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
  fill(ctx, roof, mix(pal.red, pal.land, 0.66), grow);
  courses(ctx, (u, v) => [x + u, y - 4 + v], { deep: 1.1, from: (v) => -0.6 - v * 0.41, to: (v) => 0.6 + v * 0.41, step: 0.27, each: 0.24, bare: 0.4, seed: 5 }, pal, eye);
  outline(ctx, [roof], pal, eye, { alpha: grow });
}

// The ruts of a path that loses itself in the grass after a while.
function ruts(ctx, line, wide, seed, pal, eye, alpha = 0.6) {
  const long = Math.hypot(line[2] - line[0], line[3] - line[1]) + Math.hypot(line[4] - line[2], line[5] - line[3]);
  const seen = alpha * eye.see(wide, 5, 9);
  if (seen < 0.03) return;
  const spot = (t, off) => {
    const [i, j, k] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
    return [i * line[0] + j * line[2] + k * line[4] + off, i * line[1] + j * line[3] + k * line[5] + off * 0.35];
  };
  const n = Math.round(long * 3);
  ctx.beginPath();
  for (let r = 0; r < 5; r++) {
    const off = (r / 4 - 0.5) * wide;
    for (let i = 0; i < n; i++) {
      if (speck(seed + i, r * 1.3) < (r % 4 ? 0.5 : 0.25) + 0.7 * (i / n) ** 2) continue;
      follow(ctx, [...spot(i / n, off), ...spot((i + 0.45) / n, off), ...spot((i + 0.85) / n, off)]);
    }
  }
  scratch(ctx, pal, eye, seen);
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
  ctx.strokeStyle = ctx.fillStyle = mix(pal.road, pal.land, 0.13);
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
};
// How wide to each side and how tall these are.
const ROOM = { well: [0.7, 1.6], stall: [1.1, 1.5], cart: [1.3, 1.2], hay: [0.8, 1.7], logs: [0.75, 0.6], washing: [1.4, 1.2], bush: [0.7, 0.8], tree: [0.9, 2.6], bench: [0.65, 0.3], trough: [0.6, 0.4], sacks: [0.45, 0.5], barrel: [0.3, 0.6], block: [0.35, 0.7], skep: [0.4, 0.8], dog: [0.35, 0.4], hen: [0.2, 0.3], goose: [0.3, 0.6], cat: [0.2, 0.3], pig: [0.5, 0.5] };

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
function plan({ x, y, size, wide, deep, walled, own }, houses, { square: [a, b], room }) {
  const roll = dice(own + 11);
  const out = [];
  const inside = (u, v, far) => Math.hypot((u - x) / wide, (v - y) / deep) < far;
  // Everything on the sheet that must not be covered: [left, top, right, low].
  const taken = houses.map(extent);
  // Whether something so wide and so tall can stand there and be seen.
  const free = (u, v, w, h) => !taken.some((b) => u + w > b[0] && u - w < b[2] && v > b[1] && v - h * 0.75 < b[3]);
  const claim = (u, v, w, h) => taken.push([u - w, v - h, u + w, v + 0.1]);
  const add = (what, u, v, more = {}) => {
    const [w, h] = ROOM[what] ?? [0.22, 1];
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
  const trees = (many) => some(many, 0.8, 2.4, (u, v) => add('tree', u, v, { size: 1.9 + 0.9 * roll() }));
  plots(1);
  trees(2);
  plots(Math.round(size * 0.35));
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
  some(Math.round(size * 1.8), 0.5, 1, (u, v) => crowd(u, v, roll() < 0.5 ? 1 : 2));
  some(2, 0.4, 0.3, (u, v) => add('dog', u, v));
  some(5, 0.2, 0.2, (u, v) => add('hen', u, v));
  return out;
}

const GARDEN = 2.7; // how wide a garden is
const PEOPLE = { person: 1.1, child: 0.75, guard: 1.1, juggler: 1.1 };

function thing(ctx, t, pal, eye) {
  const { what, x, y, seed, turn, size = 1 } = t;
  if (what === 'tree') fruit(ctx, x, y, size, seed, pal, eye);
  else if (what === 'bush') bush(ctx, x, y, 1 + 0.6 * speck(seed, 3), seed, pal, eye);
  else if (what === 'garden') garden(ctx, x, y, GARDEN, seed, pal, eye);
  else if (PEOPLE[what]) put(ctx, what === 'person' ? someone(seed) : { child, guard, juggler }[what], x, y, pal, eye, { size: PEOPLE[what], turn, shadow: 0.5 });
  else put(ctx, THINGS[what], x, y, pal, eye, { turn, shadow: ROOM[what]?.[0] ?? 0.4 });
}

// Who can be found on a roof, in some towns.
const FINDS = [
  (ctx, o, pal, eye) => o.stack && put(ctx, THINGS.nest, ...smokestack(o), pal, eye, { size: 0.9, turn: o.side }),
  (ctx, o, pal, eye) => put(ctx, THINGS.cat, ...ridge(o, o.long * 0.85), pal, eye, { turn: o.side }),
  (ctx, o, pal, eye) => {
    for (let i = 0; i < 5; i++) if (i !== 2) put(ctx, THINGS.pigeon, ...ridge(o, o.long * (0.2 + 0.12 * i)), pal, eye, { turn: i % 3 ? 1 : -1 });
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
  put(ctx, someone(o.seed * 2 + 1), ...at(0.5, 0.66), pal, eye, { turn: -o.turn });
}

// A house with all that belongs to it. The part further back is drawn sooner.
function build(list, o, pal, ctx, eye) {
  list.push([o.y - o.long * UP * 0.5, () => {
    if (o.stack && o.behind) chimney(ctx, o, pal, eye);
    side(ctx, o, pal, eye);
    if (o.stack && !o.behind) chimney(ctx, o, pal, eye);
  }]);
  if (o.find) list.push([o.y - o.long * UP * 0.5 + 0.01, () => o.find(ctx, o, pal, eye)]);
  if (o.wing) list.push([o.y - 0.4, () => wing(ctx, o, pal, eye)]);
  list.push([o.y - 0.01, () => front(ctx, o, pal, eye)]);
  if (o.smoke) list.push([o.y, () => smoke(ctx, ...smokestack(o), o.seed, pal, eye)]);
  if (o.sign !== undefined) list.push([o.y, () => put(ctx, sign(o.sign), o.x - o.turn * (o.r + 0.02), o.y - o.high * 0.94, pal, eye, { size: 0.9, turn: -o.turn })]);
}

export function town(ctx, { x, y, size, name, path = name, lit }, pal, eye) {
  if (!eye.near(x, y, 17)) return;
  const roll = dice(name);
  const [wide, deep] = [size * 3.5, size * 1.75];
  const spots = [];
  for (let i = 0; i < Math.round(size * 2.3); i++) {
    const [a, far] = [roll() * 6.3, Math.sqrt(roll()) * 0.86];
    spots.push([x + Math.cos(a) * far * wide, y + Math.sin(a) * far * deep, 1.35 + roll() * 0.75, i]);
  }
  spots.sort((p, q) => p[1] - q[1]);
  const own = hash(path);
  const grow = grown(eye);
  const place = { x, y, size, wide, deep, lit, own, grow, walled: size > 2.9, church: size > 2.1, seed: own % 997 };
  if (!grow) return afar(ctx, place, spots, pal, eye);
  const kinds = ['cottage', 'townhouse', 'workshop', 'inn', 'barn', 'merchant', 'lodge', 'townhouse'];
  const houses = spots.map(([a, b, r, i]) => {
    const seed = (own + i * 7919) >>> 0;
    return home(a, b, r, seed, pick(kinds, dice(seed + 1)()), { turn: a < x + wide * 0.45 ? 1 : -1, lit, grow });
  });
  const list = [];
  if (place.church) {
    houses.push(home(x + 2.4, y + 0.8, 1.7, own + 77, 'church', { long: 4, lit, grow }));
    list.push([y + 0.8, () => steeple(ctx, place, pal, eye)]);
  }
  // Where there is room, a house has a wing.
  for (const o of houses) {
    if (o.kind === 'church' || o.kind === 'cottage' || o.luck < 0.3) continue;
    const [w, far] = [1.9 + 1.2 * o.luck, o.x - o.turn * (o.r + 1.3)];
    if (Math.hypot((far - x) / wide, (o.y - y) / deep) > 0.88) continue;
    if (houses.every((q) => q === o || Math.abs(q.x - far) > q.r * 1.2 + 1.4 || q.y < o.y - 2 || q.y > o.y + 3)) o.wing = w;
  }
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
    ctx.fillStyle = pal.land;
    ctx.globalAlpha = grow;
    ctx.fill();
    ctx.globalAlpha = 1;
    yard(ctx, place, pal, eye);
  }
  const trodden = eye.see(1.2, 2.6, 5);
  if (trodden) {
    const core = middle(place, houses);
    const ways = houses.map((o) => [o.x + o.side * 0.6 * o.r, o.y]);
    if (place.walled) ways.push([x, y + deep]);
    streets(ctx, place, core, ways, trodden, pal, eye);
    if (eye.see(2.4, 5)) for (const t of plan(place, houses, core)) list.push([t.y, () => thing(ctx, t, pal, eye)]);
  }
  const stand = (a, up, out) => [x + Math.cos(a * Math.PI) * (wide + out), y + Math.sin(a * Math.PI) * (deep + out / 2) - up];
  if (place.walled) {
    rampart(ctx, place, false, pal, eye);
    for (const a of [1.35, 1.65]) tower(ctx, ...stand(a, 0, 0), { lit, grow, open: own % 4 === 3 }, pal, eye);
    for (const i of [0, 1]) put(ctx, guard, ...stand(1.1 + 0.4 * i + 0.3 * speck(own, i), WALK, -0.3), pal, eye, { turn: i ? -1 : 1 });
  }
  list.sort((p, q) => p[0] - q[0]);
  for (const [, draw] of list) draw();
  if (!place.walled) return;
  for (const i of [0, 1]) put(ctx, guard, ...stand(0.14 + 0.52 * i + 0.2 * speck(i, own), WALK, -0.3), pal, eye, { turn: i ? -1 : 1 });
  rampart(ctx, place, true, pal, eye);
  for (const a of [0, 1]) tower(ctx, ...stand(a, 0, 0), { lit, grow, open: own % 4 === 3 }, pal, eye);
  gate(ctx, { ...place, y: y + deep }, pal, eye);
  ruts(ctx, [x, y + deep + 0.55, x - 0.1, y + deep + 1.8, x + (speck(own, 5) - 0.5) * 5, y + deep + 3], 1.1, own, pal, eye);
  for (const s of [-1, 1]) put(ctx, guard, x + s * 1.15, y + deep + 0.95, pal, eye, { size: 1.1, turn: s, shadow: 0.5 });
}

// What the people of a hamlet live from: the two houses, and what stands
// around them.
const TRADES = [
  // Neighbors with a garden.
  { homes: ['cottage', 'lodge'], things: [['garden', -5, 1.9], ['tree', 0.1, -1.3], ['washing', 4.2, 1.5], ['person', 2.9, 1.9], ['hen', 0.2, 1.3], ['hen', -0.4, 1.7], ['bench', -0.3, 0], ['bush', -3.9, -0.6]] },
  { homes: ['townhouse', 'cottage'], things: [['garden', 2.4, 2], ['tree', -4.7, 0.2], ['tree', 0.2, -1.4], ['person', -0.4, 1.4], ['child', 0.3, 1.5], ['dog', -1.2, 1.5], ['skep', -3.6, 0.7], ['bush', 0.1, 0.3]] },
  // A farm.
  { homes: ['barn', 'cottage'], long: [3, 0], things: [['hay', -4.5, 1.3], ['hay', -5.3, 0.5], ['cart', -2.2, 1.7], ['trough', 3.9, 1.1], ['pig', 3.6, 1.8], ['pig', 4.9, 1.6], ['hen', 0.2, 1.2], ['hen', 0.7, 1.7], ['hen', -0.4, 1.8], ['person', 2.7, 1.7], ['tree', 0.4, -1.6]] },
  { homes: ['cottage', 'barn'], long: [0, 2.6], things: [['hay', 4.7, 1.6], ['horse', -3.9, 1.7], ['trough', -4.8, 1.3], ['person', -2.6, 1.8], ['goose', 0, 1.5], ['goose', 0.6, 1.7], ['goose', -0.6, 1.8], ['tree', -4.8, -0.5], ['logs', 0.1, 0.1]] },
  // A fisherman, with his boat out of the water.
  { homes: ['cottage', 'workshop'], sign: 4, things: [['nets', -4.1, 1.2], ['boat', 4, 1.7], ['nets', 4.6, 0.3], ['barrel', -2.3, 0.85], ['barrel', -2.65, 1], ['person', -2.4, 1.6], ['cat', 0.1, 1.3], ['bush', -4.2, -0.8]] },
  // A smith, who works under an open roof.
  { homes: ['workshop', 'cottage'], sign: 2, forge: true, things: [['anvil', -3.5, 0.2], ['person', -3, 0.3], ['horse', -3.6, 1.7], ['trough', 0, 1.4], ['barrel', -4.7, 0.1], ['logs', 3.9, 1.3], ['person', 3, 1.8], ['tree', 4.4, -0.7]] },
  // A miller by a brook.
  { homes: ['workshop', 'lodge'], brook: true, things: [['sacks', 0, 0.2], ['person', 0.2, 1.1], ['cart', 4.2, 1.7], ['tree', 4.7, -0.4], ['goose', -4.7, 1.5], ['bush', 0.2, -0.9]] },
  // A shepherd.
  { homes: ['cottage', 'barn'], fold: true, things: [['sheep', -4.3, 1.1], ['sheep', -3, 1], ['sheep', -3.7, 1.5], ['sheep', 3.6, 1.7], ['sheep', 4.7, 1.2], ['dog', 2.7, 1.6], ['person', -1.5, 1.6], ['tree', 0.3, -1.4]] },
  // A woodcutter.
  { homes: ['lodge', 'cottage'], things: [['logs', -4.2, 1.1], ['logs', -4.7, 1.8], ['logs', 4.1, 1.3], ['block', 0, 1.6], ['person', -0.7, 1.6], ['tree', -4.8, -0.3], ['tree', 0.3, -1.4], ['bush', 4.4, -0.2], ['dog', 1.2, 1.7]] },
  // A beekeeper in an orchard.
  { homes: ['cottage', 'cottage'], things: [['skep', -4.8, 1.2], ['skep', -3.9, 1], ['skep', -3, 1.2], ['tree', -4.4, -0.4], ['tree', 0.2, -1.3], ['tree', 4.6, 0.3], ['tree', 4.1, 1.9], ['person', -1.8, 1.6], ['bench', 0, 0.3]] },
  // A chapel.
  { homes: ['lodge', 'chapel'], things: [['grave', 3.3, 1.5], ['grave', 4.1, 1.2], ['grave', 4.8, 1.6], ['grave', 4, 1.9], ['cross', -3.7, 1.4], ['tree', 4.9, -0.3], ['person', -0.1, 1.5], ['bush', -4.3, 0], ['bench', -0.2, 0]] },
];

export function hamlet(ctx, { x, y, path }, pal, eye) {
  if (!eye.near(x, y, 10)) return;
  const grow = eye.see(6, 15, 28);
  const places = [[x - 1.5, y - 0.3, 1], [x + 1.4, y + 0.6, 0.9]];
  if (!grow) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.4 * eye.pen;
    ctx.fillStyle = pal.land;
    for (const p of places) hut(ctx, ...p, pal);
    return;
  }
  const own = hash(path);
  const { homes, long, sign: trade, things, forge, brook, fold } = pick(TRADES, dice(own)());
  // Every other hamlet is laid out the other way around.
  const flip = !forge && !brook && speck(own, 40) < 0.5 ? -1 : 1;
  const list = [];
  const houses = places.map(([a, b, r], j) => {
    const i = flip < 0 ? 1 - j : j;
    const o = home(a, b, r, own + i * 7919, homes[i], { turn: j || forge || brook ? 1 : -1, long: long?.[i] || undefined, grow });
    if (!i && (forge || brook)) o.wing = 2.3;
    Object.assign(o, { open: forge, dormer: 0, sign: homes[i] === 'workshop' ? trade : undefined });
    build(list, o, pal, ctx, eye);
    return o;
  });
  const doors = houses.map((o) => [o.x + o.side * 0.6 * o.r, o.y + 0.1]);
  ruts(ctx, [...doors[0], x - 0.2, y + 1.3, ...doors[1]], 0.5, own, pal, eye);
  ruts(ctx, [x - 0.3, y + 0.9, x - 0.5, y + 1.8, x + (speck(own, 5) - 0.5) * 6, y + 3.4], 0.9, own + 3, pal, eye);
  if (brook) stream(ctx, x, y, own, pal, eye);
  if (brook) list.push([y - 0.1, () => wheel(ctx, x - 3.7, y - 0.35, pal, eye)]);
  if (fold) {
    const ring = Array.from({ length: 13 }, (_, i) => [x - 3.7 * flip + Math.cos(i * 0.5236) * 2, y + 1.25 + Math.sin(i * 0.5236) * 0.8]);
    list.push([y + 0.5, () => fence(ctx, ring.slice(6).flat(), pal, eye)], [y + 1.7, () => fence(ctx, ring.slice(0, 7).flat(), pal, eye)]);
  }
  things.forEach(([what, dx, dy], i) => {
    const left = flip < 0 && what === 'garden' ? GARDEN : 0;
    const t = { what, x: x + dx * flip - left + 0.3 * (speck(own, i) - 0.5), y: y + dy, seed: (own + i * 31) % 9973, turn: speck(i, own) < 0.5 ? -1 : 1, size: 2.2 + 1.1 * speck(own + i, 7) };
    list.push([t.y, () => thing(ctx, t, pal, eye)]);
  });
  list.sort((p, q) => p[0] - q[0]);
  for (const [, draw] of list) draw();
}

// A brook that comes out of the grass, turns a wheel and is gone again.
function stream(ctx, x, y, seed, pal, eye) {
  const seen = eye.see(1, 4, 8);
  if (!seen) return;
  const mid = smooth([-6, -0.9, -5.2, -0.3, -4.2, 0.2, -3.2, 0.42, -2.4, 0.95, -1.4, 1.62, -0.2, 1.8, 1, 2.2, 2.4, 2.3], 2);
  const n = mid.length / 2 - 1;
  const spot = (i, off) => [x + mid[2 * i] + off * 0.12, y + mid[2 * i + 1] + off * 0.36 * Math.sin((Math.PI * i) / n) ** 0.6];
  const bank = (off) => Array.from({ length: n + 1 }, (_, i) => spot(i, off)).flat();
  band(ctx, bank(-1), bank(1), mix(pal.river, pal.land, 0.85), seen);
  ctx.beginPath();
  follow(ctx, bank(-1));
  follow(ctx, bank(1));
  follow(ctx, bank(-1), nib(0.4, eye));
  for (const off of [-0.55, -0.1, 0.35, 0.7]) {
    for (let i = 1; i < n; i++) if (speck(i >> 1, off + seed) > 0.5) dash(ctx, spot(i, off), spot(i + 1, off));
  }
  scratch(ctx, pal, eye, seen);
}

// The wheel of a mill.
function wheel(ctx, x, y, pal, eye) {
  const seen = eye.see(2, 6, 12);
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
  ctx.fillStyle = mix(pal.soft, pal.card, 0.7);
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

// A bridge of stone or of timber. From afar it is a bent band with four joints.
export function bridge(ctx, { x, y, turn }, pal, eye) {
  if (!eye.near(x, y, 8)) return;
  const grow = eye.see(10.8, 28, 50);
  const tilt = Math.cos(turn) < 0 ? turn + Math.PI : turn;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.55 * eye.pen;
  ctx.beginPath();
  ctx.moveTo(-5.4, 1.7);
  ctx.quadraticCurveTo(0, -2.4, 5.4, 1.7);
  ctx.lineTo(5.4, -0.9);
  ctx.quadraticCurveTo(0, -5, -5.4, -0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (grow < 1) {
    ctx.beginPath();
    for (const dx of [-3.2, -1.1, 1.1, 3.2]) {
      ctx.moveTo(dx, -2.6 + Math.abs(dx) * 0.22);
      ctx.lineTo(dx, -0.4 + Math.abs(dx) * 0.22);
    }
    ctx.globalAlpha = 1 - grow;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // From the upper edge of the band down to the lower one.
  const at = (u, v) => [u, 0.4 - 2.05 * (1 - (u / 5.4) ** 2) - 1.3 + v];
  const [i, j] = [Math.round(x / 9), Math.round(y / 9)];
  if (grow) (speck(i, j) < 0.6 ? masonry : trestle)(ctx, at, i + j, grow, pal, eye);
  ctx.restore();
  if (speck(Math.round(x), Math.round(y)) > 0.35) return;
  const way = tilt > 0 ? -1 : 1;
  const [u, v] = at(way * -0.6, 1.1);
  put(ctx, angler, x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt), pal, eye, { turn: way });
}

const sweep = (at, v, from = -5.4, to = 5.4, n = 20) => Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, v)).flat();

function masonry(ctx, at, seed, grow, pal, eye) {
  // The road between two low walls, and the side of the bridge.
  band(ctx, sweep(at, 0.4), sweep(at, 0.98), mix(pal.road, pal.land, 0.18), grow);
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
  // Holes for high water.
  ctx.beginPath();
  for (const u of [-3.7, 3.7]) {
    const [a, b] = at(u, 1.72);
    ctx.moveTo(a + 0.24, b);
    ctx.arc(a, b, 0.24, 0, 7);
  }
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.8 * near;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function trestle(ctx, at, seed, grow, pal, eye) {
  const wood = mix(pal.soft, pal.card, 0.4);
  // Under the planks it is dark, darkest right below them.
  band(ctx, sweep(at, 1.7), sweep(at, 2.6), pal.shade, grow);
  for (const [gap, deep] of [[2.6, 0.42], [3.4, 0.86]]) hatching(ctx, 10.6, gap, 0.75 * eye.see(0.9, 5, 10), pal, eye, (u) => {
    dash(ctx, at(u - 5.3, 1.72), at(u - 5.3, 1.72 + deep * (0.7 + 0.3 * speck(u, gap))));
  });
  band(ctx, sweep(at, 0.62), sweep(at, 1.52), mix(pal.soft, pal.card, 0.14), grow);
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
  const wooden = (list) => {
    ctx.beginPath();
    for (const b of list) beam(ctx, at, b);
    ctx.fillStyle = wood;
    ctx.globalAlpha = grow;
    ctx.fill();
    scratch(ctx, pal, eye, grow);
  };
  const posts = [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8];
  // The posts it stands on, with braces between them.
  wooden([...posts.map((u) => [u, 1.7, u, 2.6, 0.2]), ...posts.slice(1).map((u) => [u - 1.6, 1.78, u, 2.5, 0.09])]);
  // The far rail stands against the sky, and the near one before the planks.
  const rail = (v) => [...posts.map((u) => [u, v, u, v - 0.62, 0.15]), ...Array.from({ length: 12 }, (_, i) => [-5.4 + i * 0.9, v - 0.6, -4.5 + i * 0.9, v - 0.6, 0.1])];
  wooden(rail(0.66));
  wooden(rail(1.56));
}
