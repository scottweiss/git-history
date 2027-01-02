// The open sea, and what is out there: ships, a serpent, and a few things that one
// has to look for. Its pen strokes are used along the shores as well.

import { dyed, sailor as hand, stand, warmth } from './folk.js';
import { CELL, COLS, HIGH, ROWS, WIDE } from './grid.js';
import { noise } from './noise.js';
import { TAU, clamp, mix } from './numbers.js';
import { back as turned, black, down, flick, lash, speck, swell, trace, white } from './pen.js';

const bow = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
export const lull = noise('lulls');

// The points of a curve, in so many steps.
export function along(many, spot) {
  const out = [];
  for (let i = 0; i <= many; i++) out.push(...spot(i / many));
  return out;
}

// A soft line through some points, in steps of about `least`.
export function bend(line, least) {
  const n = line.length / 2;
  const out = [line[0], line[1]];
  for (let i = 0; i < n - 1; i++) {
    const [z, a, b, c] = [Math.max(0, i - 1), i, i + 1, Math.min(n - 1, i + 2)];
    const steps = clamp(Math.ceil(Math.hypot(line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]) / least), 1, 24);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      for (const o of [0, 1]) {
        const [p, q, r, u] = [line[2 * z + o], line[2 * a + o], line[2 * b + o], line[2 * c + o]];
        out.push(q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p))));
      }
    }
  }
  return out;
}

// Puts a small drawing where it belongs, `s` times as large. A soft one is drawn
// with as few corners as one can see.
export const put = (line, x, y, s, turn = 1) => line.map((v, i) => (i % 2 ? y + v * s : x + v * s * turn));
export const soft = (eye, line, x = 0, y = 0, s = 1, turn = 1) => put(bend(line, (5 * eye.px) / s), x, y, s, turn);

// Strokes of one color are one path, as that is quicker.
export function ink(ctx, color, much, draw) {
  if (much <= 0) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = much;
  ctx.beginPath();
  draw();
  ctx.fill();
  ctx.globalAlpha = 1;
}

export const solid = (ctx, color, line, much = 1) => ink(ctx, color, much, () => trace(ctx, line));

// An outline that goes around its shape as a clock does, heavier on the side away
// from the light.
export function contour(ctx, line, width) {
  const n = line.length / 2;
  const back = [];
  // A shape that is turned over goes around the other way.
  let round = 0;
  if (line[0] === line[2 * n - 2] && line[1] === line[2 * n - 1]) for (let i = 0; i < n - 1; i++) round += line[2 * i] * line[2 * i + 3] - line[2 * i + 2] * line[2 * i + 1];
  const way = round < 0 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
    const long = Math.hypot(dx, dy) || 1;
    const [x, y] = [line[2 * i], line[2 * i + 1]];
    const dark = (way * (0.6 * dy - 0.8 * dx)) / long;
    const w = (width / 2) * (0.84 + 0.42 * dark + 0.22 * lull(x / 1.7, y / 1.7));
    ctx[i ? 'lineTo' : 'moveTo'](x + (dy / long) * w, y - (dx / long) * w);
    back.push(x - (dy / long) * w, y + (dx / long) * w);
  }
  for (let i = back.length - 2; i >= 0; i -= 2) ctx.lineTo(back[i], back[i + 1]);
  ctx.closePath();
}

// Of a row of marks the eighth, fourth and second ones are seen from farther away, by so
// many times as much, and the others come up between them.
const rank = (i) => (i % 2 ? 1 : i % 4 ? 2 : i % 8 ? 4 : 8);

// Places for even lines of shade, `least` pixels apart, along something so long. Every
// second one grows as one comes closer.
function shades(eye, least, long, draw) {
  const gap = eye.gap(least);
  const fresh = clamp((gap / (least * eye.dim * eye.px) - 1) * 1.5);
  for (let j = 1; j * gap < long; j++) if (j % 2 === 0 || fresh) draw((j * gap) / long, j % 2 ? fresh : 1);
}

// Thin ropes, all drawn at once: from, to, and how far they hang.
function ropes(ctx, list, width) {
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [ax, ay, bx, by, sag = 0] of list) {
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
  }
  ctx.stroke();
}

// The open sea: the lines of the winds from the rose, and small waves.
export function deep(ctx, world, labels, pal, eye) {
  const { pen } = eye;
  const rose = labels.list.find((l) => l.type === 'compass');
  ctx.strokeStyle = pal.soft;
  if (rose) {
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 0.6 * pen;
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * 2 * Math.PI;
      ctx.moveTo(rose.x + Math.cos(a) * rose.size * 1.25, rose.y + Math.sin(a) * rose.size * 1.25);
      ctx.lineTo(rose.x + Math.cos(a) * WIDE * 1.3, rose.y + Math.sin(a) * WIDE * 1.3);
    }
    ctx.save();
    ctx.clip(box(29, 29, WIDE - 58, HIGH - 58));
    ctx.stroke();
    ctx.restore();
  }
  const near = eye.box ? eye.see(12, 13, 26) : 0;
  ctx.globalAlpha = 0.42 * (1 - near);
  ctx.lineWidth = 0.6 * pen;
  ctx.beginPath();
  const large = [];
  for (let y = 50, j = 0; y < HIGH - 40; y += 27, j++) {
    for (let x = 50 + (j % 2) * 24; x < WIDE - 40; x += 48) {
      const [a, b] = [x + 17 * roll(x / 9, y / 9), y + 11 * roll(x / 9 + 50, y / 9)];
      if (!eye.near(a, b, 7) || (a < 470 && b < 205)) continue; // none behind the title
      const n = Math.round(b / CELL) * COLS + Math.round(a / CELL);
      if (!(world.offshore[n] > 36) || roll(x / 60, y / 60 + 7) < -0.12) continue;
      const luck = speck(a, b);
      const [kind, s] = [luck < 0.5 ? 0 : luck < 0.8 ? 1 : 2, mix(0.8, 1.15, speck(b, a))];
      large.push([a, b, kind, s]);
      if (near === 1) continue;
      for (const [from, to, low, high] of CRESTS[kind]) {
        ctx.moveTo(a + from * s, b + low * s);
        ctx.quadraticCurveTo(a + ((from + to) / 2) * s, b + (low - high) * s, a + to * s, b + low * s);
      }
    }
  }
  if (near < 1) ctx.stroke();
  ctx.globalAlpha = 1;
  if (!near) return;
  const free = room(labels, eye);
  ruffle(ctx, world, free, eye.see(12, 20, 44), pal, eye);
  chop(ctx, world, large, free, near, pal, eye);
}
const roll = noise('waves');
const box = (x, y, w, h) => {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
};
export const offshore = (world, x, y) => world.offshore[clamp(Math.round(y / CELL), 0, ROWS - 1) * COLS + clamp(Math.round(x / CELL), 0, COLS - 1)];

// How free the water is at a spot, from 0 to 1. Nothing is drawn behind the title and
// the rose, and whoever is out there brings waves of his own.
export function room({ list }, eye) {
  const taken = [];
  for (const { type, x, y, size: r } of list) {
    if (!r || !eye.near(x, y, 2 * r + 30)) continue;
    if (type === 'compass') taken.push([x, y, 1.35 * r, 1.35 * r]);
    if (type === 'ship') taken.push([x, y - 0.5 * r, 1.25 * r, 1.05 * r]);
    if (type === 'serpent') taken.push([x - 0.05 * r, y - 0.4 * r, 1.45 * r, 0.72 * r]);
  }
  return (x, y, far = 0) => {
    let least = x < 500 && y < 235 ? Math.max(x - 470, y - 205) / 15 : 2;
    for (const [a, b, w, h] of taken) {
      const [u, v] = [(x - a) / (w + far), (y - b) / (h + far)];
      if (Math.abs(u) < 1.5 && Math.abs(v) < 1.5) least = Math.min(least, 5 * (Math.sqrt(u * u + v * v) - 1));
    }
    return least < 1.7 ? clamp(least + 0.7 * lull(x / 5, y / 1.6)) : 1;
  };
}

// How much wind there is over the water. It blows in long stretches from left to
// right, with smaller ones in each of them.
const wind = (x, y) => 0.62 * roll(x / 70 + 3, y / 34) + 0.5 * roll(x / 19, y / 9 + 5) + 0.36 * roll(x / 6 + 9, y / 2.9);

// Waves of every size. As one comes closer smaller ones come up between the others.
function chop(ctx, world, large, free, near, pal, eye) {
  const { box: b } = eye;
  ink(ctx, pal.soft, 0.62, () => {
    for (const [x, y, kind, s] of large) wave(ctx, x, y, s, 0.5 * near * free(x, y), kind, speck(x, y), eye);
    for (let n = 1; n < 9; n++) {
      const [dx, dy] = [48 / 2 ** n, 27 / 2 ** n];
      const grown = eye.see(dx, 27, 48);
      if (!grown) return;
      const least = Math.max(9, 34 / 1.45 ** n);
      for (let j = Math.floor(b.top / dy) - 1; j * dy < b.low + dy; j++) {
        for (let i = Math.floor(b.left / dx) - 1; i * dx < b.right + dx; i++) {
          const luck = speck(i * 1.37 + n * 91, j * 2.11 - n * 57);
          const [x, y] = [(i + (j & 1) / 2 + 0.9 * speck(j, i + n)) * dx, (j + 0.8 * speck(i + n, j)) * dy];
          if (x < 34 || y < 34 || x > WIDE - 34 || y > HIGH - 34) continue;
          const much = wind(x, y);
          if (luck > Math.max(0.15, 0.44 + 0.8 * much)) continue;
          const full = grown * free(x, y) * clamp((offshore(world, x, y) - least) / 4 + 0.2) * mix(0.75, 1.15, speck(j + 0.5, i));
          if (full < 0.06) continue;
          // Where there is no wind there are only flat strokes.
          const kind = much < -0.3 ? 3 + (Math.floor(luck * 97) % 2) : Math.floor(luck * 97) % 6;
          wave(ctx, x, y, 2 ** -n * mix(0.75, 1.3, speck(i + 0.5, j + n)), full, kind, luck, eye);
        }
      }
    }
  });
}

// Where the wind touches the water it is dark with fine lines.
function ruffle(ctx, world, free, near, pal, eye) {
  const { box: b, px } = eye;
  const [gap, step] = [eye.gap(4.4), eye.gap(9)];
  const fresh = clamp((gap / px / eye.dim / 4.4 - 1) * 1.5);
  const from = Math.max(Math.ceil(34 / step), Math.floor(b.left / step)) * step;
  const to = Math.min(WIDE - 34, b.right + step);
  ink(ctx, pal.soft, 0.6 * near, () => {
    for (let j = Math.ceil(Math.max(34, b.top - gap) / gap); j * gap < Math.min(HIGH - 34, b.low + gap); j++) {
      const own = j % 2 ? fresh : 1; // new lines come up between the others
      const y = j * gap;
      let [lx, ly, last] = [0, 0, 0];
      for (let x = from; x < to; x += step) {
        const much = wind(x, y) + 0.45 * roll(x / 22, y * 7.7) + 0.2 * roll(x / 6, y * 13.3) - 0.36;
        const w = much > 0 ? 0.5 * px * Math.min(0.85, 0.2 + much * 1.7) * own * free(x, y, 2) * clamp((offshore(world, x, y) - 17) / 14) : 0;
        const v = y + 0.4 * px * roll(x / 9, y * 5.1);
        if (w + last > 0.1 * px && x > from) {
          ctx.moveTo(lx, ly - last);
          ctx.lineTo(x, v - w);
          ctx.lineTo(x, v + w);
          ctx.lineTo(lx, ly + last);
          ctx.closePath();
        }
        [lx, ly, last] = [x, v, w];
      }
    }
  });
}

// The crests of a wave, from the largest kind to the smallest: from where to where, how far
// down and how high.
const CRESTS = [[[-6, -1.2, 0, 3.2], [-1.2, 3.6, 0, 3.2], [-1, 3.4, 3, 2.6]], [[-4, 1, 0, 2.8], [0.6, 4.6, 0.3, 2.2]], [[-3.4, 3.4, 0, 3.4]]];

// One small wave. The large ones keep the shape they have on the whole map.
function wave(ctx, x, y, s, full, kind, luck, eye) {
  const w = full * eye.px * mix(1, 1.35, eye.see(12 * s, 30, 200));
  const hump = (from, to, low, high) => {
    const long = (to - from) * s;
    if (!eye.near(x + (from + to) * s * 0.5, y + low * s, long)) return;
    const many = clamp(Math.ceil((long * eye.k) / 6), 4, 20);
    const at = (t, up = 1) => [x + from * s + long * t, y + (low - high * 2 * up * t * (1 - t)) * s];
    swell(ctx, along(many, at), w, { taper: 0.9, from: 0.12 });
    // The side away from the light, in lines below the crest.
    const inner = eye.see(long, 24, 50);
    const lines = inner ? Math.min(7, Math.floor((high * s * eye.k) / 8)) : 0;
    for (let k = 1; k <= lines; k++) {
      const [a, b] = [0.4 + (0.34 * k) / lines + 0.12 * speck(k, luck), 0.99 - 0.12 * speck(luck, k)];
      swell(ctx, along(8, (t) => { const q = mix(a, b, t); const [p, r] = at(q, 1 - (0.8 * k) / lines); return [p, r + ((0.12 * k) / lines) * s * high]; }), w * 0.62 * inner, { taper: 0.95, from: 0 });
    }
    // Foam on its crest once it is large enough.
    const crest = eye.see(long, 70, 150);
    for (let k = 0; k < 7 && crest; k++) {
      const [p, r] = at(0.3 + 0.42 * speck(k + 7, luck));
      lash(ctx, p - 0.2 * s, r + (0.08 + 0.2 * speck(luck, k)) * s, p + 0.22 * s, r + (0.1 + 0.2 * speck(luck, k)) * s, w * 0.5 * crest, 0.35);
    }
  };
  if (kind < 3) for (const crest of CRESTS[kind]) hump(...crest);
  else {
    // Only a few flat strokes where there is less wind.
    for (let k = 0; k < kind - 1; k++) {
      const [a, l] = [(speck(k, luck) - 0.5) * 5 * s, (2.2 + 4 * speck(luck, k + 1)) * s];
      lash(ctx, x + a - l, y + k * 1.9 * s, x + a + l, y + k * 1.9 * s, w * 0.8, k % 2 ? 0.05 : -0.06);
    }
  }
}

export function serpent(ctx, { x, y, size: r }, pal, eye) {
  const s = { r, pen: 0.9 * eye.pen, near: (a, b, far) => eye.near(x + a, y + b, far) };
  ctx.save();
  ctx.translate(x, y);
  // Three coils out of the water, each smaller than the last.
  const coils = [[0.98, 0.42], [0.42, 0.62], [-0.22, 0.8]].map(([at, k]) => coil(at * r, r * 0.34 * k, r * 0.58 * k, k));
  for (const c of coils) loop(ctx, s, c, pal, eye);
  harpoon(ctx, coils[1], pal, eye);
  head(ctx, s, pal, eye);
  churn(ctx, s, coils, pal, eye);
  ctx.restore();
}

const cube = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

// What is round meets the water in a bow: `sag` is how far down the middle of it goes, at
// the ends of a body where `u` is 0 or 1.
const sag = (u, v) => 2 * Math.sqrt(clamp(v * (1 - v))) * clamp(1 - Math.min(u, 1 - u) / 0.07) ** 2;

// A coil is an arch. A spot on it is told by how far along it is, from its left foot
// to the right one, and how far from its back to its belly.
function coil(at, a, b, k) {
  const low = 0.066 * a;
  const spot = (u, v) => {
    const [ox, oy] = [cube(-a, -a, a, a, u), cube(0, -b * 1.3, -b * 1.3, 0, u)];
    const [ix, iy] = [cube(-a * 0.45, -a * 0.42, a * 0.42, a * 0.45, u), cube(0, -b * 0.72, -b * 0.72, 0, u)];
    return [at + mix(ox, ix, v), mix(oy, iy, v) + low * sag(u, v)];
  };
  return { at, a, b, spot, long: 2.5 * b, wide: 0.62 * a, belly: 0.76, seed: Math.round(k * 100) };
}

function loop(ctx, s, c, pal, eye) {
  const { at, a, b, spot } = c;
  const { pen } = s;
  // Its fin: spines all along the back, with skin between them.
  const spine = (i) => {
    const t = Math.PI * (i / 6);
    return [at - Math.cos(t) * a * 0.96, -Math.sin(t) * b * 0.96, at - Math.cos(t) * a * 1.2, -Math.sin(t) * b * 1.26];
  };
  const spines = [1, 2, 3, 4, 5].map(spine);
  const skin = [...spine(0.55).slice(0, 2)];
  spines.forEach(([, , tx, ty], i) => {
    skin.push(tx, ty);
    if (i < 4) for (let k = 1; k < 16; k++) {
      const [px, py, qx, qy] = spine(i + 1 + k / 16);
      const deep = 1 - 0.66 * Math.sin((Math.PI * k) / 16) ** 0.7 - 0.07 * lull(i + k / 3, c.seed);
      skin.push(mix(px, qx, deep), mix(py, qy, deep));
    }
  });
  skin.push(...spine(5.45).slice(0, 2));
  const under = (from, to) => along(12, (t) => spot(mix(from, to, t), 0.1));
  solid(ctx, pal.card, [...skin, ...under(0.86, 0.14)]);
  solid(ctx, pal.shade, [...skin.slice(72), ...under(0.86, 0.56)]);
  ink(ctx, pal.ink, 0.8, () => {
    contour(ctx, skin, 0.62 * eye.pen);
    for (let i = 0; i < 4; i++) {
      for (let k = 1; k < 8; k++) {
        // The one in the middle of each is seen first.
        const seen = eye.see(0.06 * b * rank(k), 2.6, 6);
        if (!seen) continue;
        const [px, py, qx, qy] = spine(i + 1 + k / 8);
        const [fx, fy] = spine(i + 1 + 0.5 + (k / 8 - 0.5) * 0.7);
        const deep = (0.94 - 0.66 * Math.sin((Math.PI * k) / 8) ** 0.7) * (k % 2 ? 0.75 : 1) * (0.7 + 0.3 * speck(k, i));
        swell(ctx, [fx, fy, mix(px, qx, deep * 0.6), mix(py, qy, deep * 0.6), mix(px, qx, deep), mix(py, qy, deep)], eye.px * mix(0.4, 0.75, i / 3) * seen, { taper: 0.8, from: 0.5 });
      }
    }
  });
  ink(ctx, pal.ink, 1, () => {
    for (const [ax, ay, tx, ty] of spines) flick(ctx, ax, ay, tx + (tx - ax) * 0.06, ty + (ty - ay) * 0.06, Math.max(0.017 * b, 0.9 * pen), 0.09);
  });
  const many = 30;
  const [back, belly] = [along(many, (t) => spot(t, 0)), along(many, (t) => spot(1 - t, 1))];
  solid(ctx, pal.sheet, [...back, ...along(8, (t) => spot(1, t)), ...belly, ...along(8, (t) => spot(0, 1 - t))]);
  hide(ctx, s, c, pal, eye);
  ink(ctx, pal.ink, 1, () => {
    contour(ctx, back, pen);
    contour(ctx, belly, pen);
  });
}

// How dark it is at 17 places across a body, and from where to where at least so dark.
const across = (dark) => Array.from({ length: 17 }, (_, j) => dark(j / 16));
function shady(darks, least) {
  const out = [];
  let [from, last] = [darks[0] >= least ? 0 : -1, darks[0]];
  for (let j = 1; j <= 16; j++) {
    const d = darks[j];
    const cross = (j - 1 + (least - last) / (d - last)) / 16;
    if (from < 0 && d >= least) from = cross;
    else if (from >= 0 && d < least) {
      out.push([from, cross]);
      from = -1;
    }
    last = d;
  }
  if (from >= 0) out.push([from, 1]);
  return out;
}

// What covers its body: scales that overlap toward the tail, broad plates along the
// belly, and shade in lines around it.
function hide(ctx, { near: here }, { spot, long, wide, belly = 1, seed, size = 1.25, turn = 1 }, pal, eye) {
  const near = eye.see(wide, 2, 6);
  if (!near) return;
  // How dark it is around a body at one place along it.
  const round = (u) => {
    const [[ax, ay], [bx, by]] = [spot(u, 0), spot(u, 1)];
    const side = ((ax - bx) * -0.52 + (ay - by) * -0.62) / (Math.hypot(ax - bx, ay - by) || 1);
    return (v) => clamp(0.56 - 0.64 * (side * Math.cos(Math.PI * v * turn) + 0.59 * Math.sin(Math.PI * v * turn)));
  };
  // Soft shade first.
  const steps = long * eye.k > 90 ? 48 : 24;
  const all = Array.from({ length: steps + 1 }, (_, i) => across(round(i / steps)));
  for (const least of [0.6, 0.74, 0.86]) {
    ink(ctx, pal.shade, 0.7 * near, () => {
      let last = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const parts = shady(all[i], least);
        parts.forEach(([a, b], n) => {
          if (!last[n]) return;
          const [w, [c, d]] = [(i - 1) / steps, last[n]];
          trace(ctx, [...spot(w, c), ...spot(u, a), ...spot(u, b), ...spot(w, d)]);
          ctx.closePath();
        });
        last = parts;
      }
    });
  }
  const [rows, turns] = [Math.max(3, Math.round((wide * belly) / size / 0.85)), Math.round(long / size)];
  const seen = eye.see(size, 4, 8);
  const [keel, fine] = [eye.see(size, 10, 18), eye.see(size, 15, 26)];
  ink(ctx, pal.ink, 0.85 * near, () => {
    // Lines around the body, only where it is darkest once its scales can be seen.
    const close = eye.see(wide, 6, 30);
    shades(eye, mix(2, 3.4, close), long, (u, full) => {
      const [px, py] = spot(u, 0.5);
      if (!here(px, py, wide)) return;
      // From afar its right side is darker than it should be, so that it looks round.
      const [dark, [ax, ay], [bx, by]] = [round(u), spot(u, 0), spot(u, 1)];
      const more = (0.5 * (1 - 0.8 * seen) * Math.max(0, ax - bx)) / (Math.hypot(ax - bx, ay - by) || 1);
      for (const [a, b] of shady(across((v) => dark(v) + more * clamp(1 - 2 * v)), mix(0.4, 0.5, close) + 0.22 * seen + 0.2 * speck(u * 64, seed))) swell(ctx, along(close < 1 ? 3 : 5, (t) => spot(u, mix(a, b, t))), eye.px * mix(0.7, 0.5, seen) * full, { taper: 0.8 });
    });
    // The plates of the belly.
    if (belly < 1) {
      swell(ctx, along(40, (t) => spot(t, belly)), 0.55 * eye.pen * eye.see(wide * (1 - belly), 1, 4), { taper: 0.3 });
      const many = Math.round(long / 1.9);
      for (let i = 1; i < many; i++) {
        const u = i / many;
        const plate = eye.see(1.9 * rank(i), 4, 9);
        if (!plate) continue;
        const [px, py] = spot(u, 0.9);
        if (!here(px, py, 4)) continue;
        const dark = round(u)(0.92);
        swell(ctx, along(7, (t) => spot(u + 0.012 * Math.sin(Math.PI * t), mix(belly, 1, t))), eye.px * mix(0.6, 1.1, dark) * plate, { taper: 0.4 });
        for (let k = 1; k < 5 && keel; k++) {
          if (dark < 0.2 * k) continue;
          swell(ctx, along(3, (t) => spot(u - k * 0.006, mix(1, mix(1, belly, 0.4 + 0.5 * speck(i, k) * dark), t))), eye.px * 0.5 * keel, { taper: 0.9, from: 0.5 });
        }
      }
    }
    // A few scales are seen from afar.
    if (!eye.see(size, 1.6, 3)) return;
    for (let i = seen ? 0 : 1; i < turns; i += seen ? 1 : 2) {
      const u0 = (i + 0.5) / turns;
      const [px, py] = spot(u0, 0.4);
      if (!here(px, py, wide)) continue;
      const dark = round(u0);
      for (let j = 0; j < rows; j++) {
        const [dv, luck] = [belly / rows / 2, speck(i + seed, j)];
        const v = (2 * j + 1 + (i % 2)) * dv;
        const some = i % 2 && (j + (i >> 1)) % 2 ? eye.see(size, 1.6, 3) : seen;
        if (!some) continue;
        if (v + dv > belly + 0.001) continue;
        const d = dark(v);
        if (d < 0.05 + 0.3 * luck && luck < 0.9) continue;
        const [ax, ay] = spot(u0, v - dv * 0.94);
        const [bx, by] = spot(u0, v + dv * 0.94);
        const [tx, ty] = spot(u0 + 0.62 / turns, v);
        const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
        const w = (2 * eye.px * mix(0.35, 1.3, d) * some) / (Math.hypot(tx - mx, ty - my) || 1);
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(2 * tx - mx, 2 * ty - my, bx, by);
        ctx.quadraticCurveTo(2 * tx - mx - (tx - mx) * w, 2 * ty - my - (ty - my) * w, ax, ay);
        ctx.closePath();
        if (!keel) continue;
        // A ridge on each, and more lines the darker it is.
        const lines = Math.round(1 + 5 * clamp(d * 1.5 - 0.45) * Math.max(keel * 0.6, fine));
        for (let k = 0; k < lines; k++) {
          const o = k ? (((k + 1) >> 1) * (k % 2 ? 1 : -1) * dv) / 3.2 : 0;
          const l = (0.25 + 0.35 * speck(k + i, j + 3)) * mix(0.6, 1.2, d);
          flick(ctx, ...spot(u0 + (0.6 - 0.5 * (o / dv) ** 2) / turns, v + o), ...spot(u0 + (0.6 - 0.5 * (o / dv) ** 2 - l) / turns, v + o), eye.px * 0.6 * keel);
        }
      }
    }
  });
}

// Someone tried, long ago.
function harpoon(ctx, { spot }, pal, eye) {
  const near = eye.see(7, 34, 70);
  if (!near) return;
  const [ax, ay] = spot(0.64, 0.3);
  const [bx, by] = [ax + 5.2, ay - 6.4];
  const w = Math.max(0.2, 0.9 * eye.px);
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.85 * near;
  ctx.lineWidth = Math.max(0.09, 0.5 * eye.px);
  ctx.beginPath();
  ctx.moveTo(bx - 1.2, by + 1.5);
  ctx.bezierCurveTo(bx + 3, by + 3, bx - 1.5, by + 8, bx + 2.4, by + 12);
  ctx.bezierCurveTo(bx + 4, by + 14.5, bx + 2, by + 17, bx + 4.6, by + 18.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ink(ctx, pal.card, near, () => swell(ctx, [ax, ay, bx, by], w * 2.2, { taper: 0 }));
  ink(ctx, pal.ink, near, () => {
    swell(ctx, [ax - w * 0.7, ay - w * 0.6, bx - w * 0.7, by - w * 0.6], w * 0.5, { taper: 0.2 });
    swell(ctx, [ax + w * 0.8, ay + w * 0.7, bx + w * 0.8, by + w * 0.7], w * 0.8, { taper: 0.2 });
    for (let k = 0; k < 4; k++) lash(ctx, bx - 1.2 - 0.12 * k - 0.35, by + 1.4 + 0.15 * k - 0.2, bx - 1.2 - 0.12 * k + 0.4, by + 1.4 + 0.15 * k + 0.25, 0.08);
    for (const [a, b] of [[-0.55, 0.5], [0.05, 0.85], [0.6, 0.55], [-0.6, -0.1]]) lash(ctx, ax, ay, ax + a, ay + b, 0.06, 0.1);
  });
}

// The neck and head.
function head(ctx, s, pal, eye) {
  const { r, pen } = s;
  const spot = (u, v) => {
    const [bx, by] = [cube(-0.62, -0.6, -0.98, -0.86, u), cube(0, -0.4, -0.42, -0.76, u)];
    const [fx, fy] = [cube(-0.88, -0.86, -1.14, -1.06, u), cube(0, -0.3, -0.38, -0.64, u)];
    return [mix(bx, fx, v) * r, (mix(by, fy, v) + (u < 0.5 ? 0.031 * sag(u, v) : 0)) * r];
  };
  const at = (a, b) => [a * r, b * r];
  mane(ctx, s, spot, pal, eye);
  const skull = soft(eye, [
    -0.86, -0.76, -0.853, -0.81, -0.875, -0.853, -0.93, -0.887, -0.98, -0.895, -1.03, -0.884, -1.07, -0.876, -1.105, -0.853, -1.128, -0.822, -1.175, -0.8, -1.225, -0.783, -1.265, -0.778, -1.3, -0.776, -1.33, -0.753, -1.345, -0.722,
    -1.33, -0.705, -1.3, -0.708, -1.262, -0.714, -1.222, -0.703, -1.185, -0.692, -1.2, -0.672, -1.235, -0.647, -1.27, -0.624, -1.302, -0.604, -1.3, -0.586, -1.27, -0.576, -1.225, -0.573, -1.17, -0.579, -1.115, -0.594, -1.06, -0.64,
  ], 0, 0, r);
  const [back, front] = [along(40, (t) => spot(t, 0)), along(40, (t) => spot(1 - t, 1))];
  mouth(ctx, r, pal, eye);
  solid(ctx, pal.sheet, [...back, ...skull, ...front, ...along(8, (t) => spot(0, 1 - t))]);
  hide(ctx, s, { spot, long: 0.8 * r, wide: 0.22 * r, belly: 0.72, seed: 7 }, pal, eye);
  // The skull covers the end of the neck. It has smaller scales, and larger ones
  // along the jaw.
  solid(ctx, pal.sheet, skull);
  const between = (top, low) => (u, v) => {
    const [[ax, ay], [bx, by]] = [down(top, u), down(low, u)];
    return [mix(ax, bx, v) * r, mix(ay, by, v) * r];
  };
  const brow = between([-1.34, -0.74, -1.3, -0.776, -1.225, -0.783, -1.128, -0.822, -1.105, -0.853, -1.03, -0.884, -0.96, -0.893, -0.89, -0.865, -0.855, -0.8], [-1.34, -0.72, -1.3, -0.728, -1.24, -0.722, -1.18, -0.705, -1.13, -0.69, -1.07, -0.69, -1.0, -0.7, -0.93, -0.72, -0.87, -0.745]);
  const jaw = between([-1.3, -0.604, -1.245, -0.64, -1.195, -0.678, -1.13, -0.69, -1.06, -0.69, -0.99, -0.69], [-1.3, -0.586, -1.225, -0.573, -1.17, -0.579, -1.115, -0.594, -1.07, -0.625, -1.01, -0.66]);
  hide(ctx, s, { spot: brow, long: 0.55 * r, wide: 0.14 * r, seed: 3, size: 0.95, turn: 0.78 }, pal, eye);
  hide(ctx, s, { spot: jaw, long: 0.33 * r, wide: 0.09 * r, seed: 5, size: 1.1, turn: 0.9 }, pal, eye);
  ink(ctx, pal.ink, 1, () => {
    for (const line of [back, skull, front]) contour(ctx, turned(line), pen);
  });
  face(ctx, s, at, pal, eye);
}

// Teeth and tongue, behind the lips.
function mouth(ctx, r, pal, eye) {
  const at = (a, b) => [a * r, b * r];
  solid(ctx, black(pal), [...at(-1.18, -0.692), ...at(-1.3, -0.712), ...at(-1.29, -0.7), ...at(-1.215, -0.68), ...at(-1.29, -0.615), ...at(-1.18, -0.66)], 0.8);
  ink(ctx, pal.red, 1, () => {
    swell(ctx, soft(eye, [-1.2, -0.672, -1.25, -0.668, -1.3, -0.652, -1.35, -0.66, -1.385, -0.682], 0, 0, r), 0.018 * r, { taper: 0.3 });
    flick(ctx, ...at(-1.375, -0.674), ...at(-1.425, -0.692), 0.013 * r, 0.12);
    flick(ctx, ...at(-1.375, -0.676), ...at(-1.4, -0.722), 0.012 * r, 0.12);
  });
  const near = eye.see(0.02 * r, 1.4, 3);
  if (!near) return;
  const teeth = [];
  for (const [a, l] of [[-1.325, 0.034], [-1.3, 0.022], [-1.277, 0.018], [-1.254, 0.018], [-1.232, 0.014]]) teeth.push([a, -0.712, l]);
  for (const [t, l] of [[0.06, -0.034], [0.26, -0.022], [0.44, -0.018], [0.62, -0.014]]) teeth.push([mix(-1.297, -1.2, t), mix(-0.602, -0.672, t), l]);
  const shape = ([a, b, l]) => [...at(a - 0.0085, b), ...at(a - 0.003, b + l), ...at(a + 0.0085, b)];
  for (const t of teeth) solid(ctx, white(pal), shape(t), near);
  ink(ctx, pal.ink, near, () => { for (const t of teeth) swell(ctx, shape(t), Math.max(0.55 * eye.px, 0.02), { taper: 0.2 }); });
}

// The fin behind its head, and the crest down its neck.
function mane(ctx, { r, pen }, spot, pal, eye) {
  // Its rays from left to right, and the skin that sags between them.
  const rays = [[-0.95, -0.88], [-0.918, -0.962], [-0.86, -1.04], [-0.834, -0.96], [-0.822, -0.89], [-0.838, -0.835]];
  const root = [-0.888, -0.835];
  const fan = [];
  rays.forEach(([a, b], i) => {
    fan.push(a, b);
    if (i < 5) {
      const [c, d] = rays[i + 1];
      for (let k = 1; k < 10; k++) {
        const [t, sag] = [k / 10, 0.3 * Math.sin((Math.PI * k) / 10) ** 0.8];
        fan.push(mix(mix(a, c, t), root[0], sag), mix(mix(b, d, t), root[1], sag));
      }
    }
  });
  const shape = put(fan, 0, 0, r);
  solid(ctx, pal.card, [...shape, root[0] * r, root[1] * r]);
  solid(ctx, pal.shade, [...shape.slice(40), root[0] * r, root[1] * r]);
  ink(ctx, pal.ink, 1, () => {
    const seen = eye.see(0.13 * r, 6, 40);
    contour(ctx, shape, mix(0.5, 0.75, seen) * pen);
    for (const [i, w] of [[1, 0.9 * seen], [2, 1.3 * mix(0.5, 1, seen)], [3, 0.9 * seen], [4, 0.7 * seen]]) swell(ctx, soft(eye, [...root, mix(root[0], rays[i][0], 0.5) - 0.004, mix(root[1], rays[i][1], 0.5), ...rays[i]], 0, 0, r), w * pen, { taper: 0.8, from: 0.4 });
    const fine = eye.see(0.1 * r, 20, 44);
    for (let k = 1; k < 48 && fine; k++) {
      if (k % 10 === 0) continue;
      const to = 0.6 + 0.36 * speck(k, 6);
      swell(ctx, put([mix(root[0], fan[2 * k], 0.3), mix(root[1], fan[2 * k + 1], 0.3), mix(root[0], fan[2 * k], to), mix(root[1], fan[2 * k + 1], to)], 0, 0, r), 0.45 * eye.px * fine, { taper: 0.7 });
    }
  });
  // A crest of long spines runs down its neck.
  const many = 13;
  const grown = mix(0.55, 1, eye.see(r, 30, 90));
  const tips = [];
  const crest = [...spot(0.96, 0)];
  for (let i = 0; i < many; i++) {
    const at = (k) => 0.95 - (0.87 * (i + k)) / many;
    const long = (0.16 + 0.1 * Math.sin((Math.PI * (i + 1)) / many) + (i % 2 ? 0 : 0.06)) * grown;
    const tip = bend([...spot(at(0.1), 0), ...spot(at(0.45), -long * 0.6), ...spot(at(1.15) - 0.02, -long)], 5 * eye.px);
    crest.push(...tip.slice(2), ...bend([...spot(at(1.15) - 0.02, -long), ...spot(at(0.9), -long * 0.5), ...spot(at(1), -0.035)], 5 * eye.px).slice(2));
    tips.push(tip);
  }
  crest.push(...spot(0.06, 0));
  solid(ctx, pal.card, [...crest, ...along(12, (t) => spot(mix(0.06, 0.96, t), 0.05))]);
  ink(ctx, pal.ink, 1, () => {
    contour(ctx, crest, 0.62 * pen);
    for (const [i, tip] of tips.entries()) {
      swell(ctx, tip, eye.px * mix(0.5, 0.9, eye.see(r, 30, 90)), { taper: 0.7, from: 0.5 });
      const fine = eye.see(0.1 * r, 26, 50);
      for (let k = 1; k < 5 && fine; k++) {
        const u = 0.95 - (0.87 * (i + 0.2 + 0.16 * k)) / many;
        lash(ctx, ...spot(u, -0.005), ...spot(u - 0.03, -0.1 + 0.014 * k), 0.4 * eye.px * fine, 0.1);
      }
    }
  });
}

// Its eye under a heavy brow, nostrils, cheeks and beard.
function face(ctx, { pen, r }, at, pal, eye) {
  const near = eye.see(0.058 * r, 2.4, 7);
  const line = (list) => soft(eye, list, 0, 0, r);
  const eyeball = line([-1.108, -0.79, -1.092, -0.808, -1.07, -0.809, -1.05, -0.793, -1.068, -0.777, -1.092, -0.776, -1.108, -0.79]);
  const gill = line([-1.035, -0.735, -0.985, -0.76, -0.93, -0.762, -0.955, -0.735, -0.915, -0.712, -0.95, -0.7, -0.925, -0.665, -0.965, -0.667, -0.975, -0.628, -1.01, -0.648, -1.045, -0.672]);
  const socket = line([-1.14, -0.795, -1.105, -0.823, -1.06, -0.832, -1.015, -0.815, -1.0, -0.785, -1.03, -0.76, -1.08, -0.753, -1.125, -0.768, -1.14, -0.795]);
  solid(ctx, pal.sheet, socket);
  solid(ctx, pal.card, gill);
  solid(ctx, white(pal), eyeball, near);
  const fine = eye.see(0.1 * r, 18, 40);
  const px = eye.px * fine;
  ink(ctx, pal.ink, 1, () => {
    contour(ctx, gill, 0.75 * pen);
    if (near) contour(ctx, eyeball, 0.7 * pen * near);
    swell(ctx, line([-1.13, -0.795, -1.1, -0.822, -1.06, -0.832, -1.02, -0.818, -0.995, -0.79]), 1.35 * pen, { taper: 0.8 });
    // Nostril, lips and jaw.
    lash(ctx, ...at(-1.312, -0.748), ...at(-1.285, -0.752), 0.011 * r, 0.35);
    swell(ctx, line([-1.185, -0.692, -1.15, -0.686, -1.12, -0.664, -1.11, -0.64]), 0.9 * pen, { taper: 0.8, from: 0.4 });
    swell(ctx, line([-1.32, -0.722, -1.265, -0.73, -1.22, -0.72, -1.17, -0.708]), 0.55 * pen, { taper: 0.8 });
    // Its beard.
    for (const [a, b, c, d, w] of [[-1.285, -0.58, -1.3, -0.5, 1], [-1.255, -0.574, -1.25, -0.475, 1.2], [-1.215, -0.573, -1.205, -0.505, 0.9]]) swell(ctx, line([a, b, a - 0.012, mix(b, d, 0.35), mix(a, c, 0.6) + 0.012, mix(b, d, 0.7), c, d]), w * pen, { taper: 0.95, from: 0.5 });
    if (!fine) return;
    for (let k = 0; k < 11; k++) {
      // Lines around the eye, and rays in the fin on its cheek.
      const a = mix(-0.15, 1.2, k / 10) * Math.PI;
      const [u, v] = [Math.cos(a), Math.sin(a)];
      const l = 1.32 + 0.3 * speck(k, 2);
      lash(ctx, ...at(-1.079 + u * 0.036, -0.793 + v * 0.022), ...at(-1.079 + u * 0.036 * l + 0.004, -0.793 + v * 0.022 * l), 0.5 * px, 0.1);
      const [t, w] = [k / 10, speck(k, 9)];
      swell(ctx, [...at(mix(-1.03, -1.04, t), mix(-0.732, -0.675, t)), ...at(mix(-0.955, -0.985, t), mix(-0.755, -0.638, t) + 0.01 * w)], 0.55 * px, { taper: 0.8, from: 0.4 });
    }
    for (let k = 0; k < 7; k++) {
      // The skin is drawn tight at the corner of the mouth, and hangs below the brow.
      const t = k / 6;
      swell(ctx, line([mix(-1.165, -1.1, t), mix(-0.683, -0.65, t), mix(-1.15, -1.09, t), mix(-0.668, -0.632, t), mix(-1.15, -1.1, t) - 0.01, mix(-0.645, -0.61, t)]), 0.5 * px, { taper: 0.9 });
      lash(ctx, ...at(mix(-1.115, -1.01, t), mix(-0.813, -0.812, t) - 0.01 * Math.sin(Math.PI * t)), ...at(mix(-1.11, -1.012, t), mix(-0.803, -0.796, t) - 0.008 * Math.sin(Math.PI * t)), 0.55 * px, 0.05);
    }
  });
  ink(ctx, black(pal), 1, () => {
    lash(ctx, ...at(-1.083, -0.809), ...at(-1.077, -0.775), Math.max(0.012 * r, 1.1 * eye.px), 0.05);
    lash(ctx, ...at(-1.309, -0.7485), ...at(-1.288, -0.7525), 0.0075 * r, 0.3);
  });
  ink(ctx, white(pal), near, () => ctx.arc(-1.0855 * r, -0.7985 * r, 0.0035 * r, 0, TAU));
}

// The water around all this, and who else is there.
function churn(ctx, { r, near: here }, coils, pal, eye) {
  const lines = [[-0.75, 0.05, 0.4], [-0.2, 0.06, 0.5], [0.45, 0.05, 0.4], [1, 0.05, 0.26], [0.1, 0.15, 0.5], [-0.6, 0.14, 0.3]];
  ink(ctx, pal.soft, 1, () => {
    for (const [a, b, w] of lines) swell(ctx, along(16, (t) => [(a - w / 2 + w * t) * r, (b + 0.1 * t * (1 - t)) * r]), 0.8 * eye.pen, { taper: 0.95, from: 0 });
    // What one sees of it in the water, all in short lines.
    for (let k = 0; k < 170; k++) {
      const full = eye.see(r, 10 + k, 34 + k);
      if (!full) break;
      const [t, d] = [speck(k * 3, 11), speck(11, k * 5)];
      const [a, b] = [mix(-1.12, 1.24, t) * r, (0.035 + 0.24 * d * d) * r];
      if (!here(a, b, 4)) continue;
      const l = (0.8 + 2.6 * speck(k, 12)) * (1 - 0.4 * d);
      lash(ctx, a - l, b, a + l, b, eye.px * mix(1, 0.55, d) * full, k % 4 ? 0.06 : -0.16);
    }
  });
  collar(ctx, -0.75 * r, 0, 0.13 * r, 1, pal, eye, { here, from: 3 });
  for (const { at, a, seed } of coils) for (const way of [-1, 1]) collar(ctx, at + way * 0.725 * a, 0, 0.275 * a, seed + way, pal, eye, { here, from: 3 });
  barnacles(ctx, coils, pal, eye, here);
  perch(ctx, coils[0].at, -coils[0].b * 1.26 - 0.05, 0.95, -1, pal, eye);
  skiff(ctx, -1.3 * r, 0.2 * r, 1, pal, eye);
}

// White water: pale by day, and a faint blue by night.
function froth(ctx, line, near, pal) {
  const [color, much] = pal.paint === 'screen' ? [pal.water, 0.24] : [pal.card, 0.6];
  solid(ctx, pal.sheet, line, near);
  solid(ctx, color, line, much * near);
}

// Where something stands in the sea: foam around its foot and rings in the water.
// `deep` is how far the foam comes toward us, for what is long and narrow.
export function collar(ctx, x, y, half, seed, pal, eye, { here = () => true, deep = 0.2, rings = 4, from = 5 } = {}) {
  const near = eye.see(half, from, 2.4 * from);
  if (!near || !here(x, y, half * 3 + 4)) return;
  const lobes = Math.max(4, Math.round(half * 2));
  const at = (t, wide, far) => [x - Math.cos(Math.PI * t) * half * wide, y + Math.sin(Math.PI * t) * half * far * deep];
  const size = Math.min(1, 0.22 + half * 0.2);
  const full = (t) => Math.sin(Math.PI * t) ** 0.55;
  // Three rows, each in front of the last one and smaller. Both ends of a row are pointed,
  // and below it hangs over in small bows.
  const seen = eye.see(size, 4, 9);
  for (const [j, high] of [1, 0.62, 0.42].entries()) {
    const much = near * (j ? seen : 1);
    if (!much) break;
    const many = Math.round(lobes * (1 + 0.45 * j)) + j;
    const bows = (t, n) => Math.abs(Math.sin(Math.PI * n * (t + 0.06 * lull(t * 3 + 2 * j, seed)))) ** 0.7;
    const row = (t) => at(t, 1.2 + 0.09 * j, 1 + 0.35 * j);
    const top = along(many * 9, (t) => {
      const [a, b] = row(t);
      return [a, b + size * full(t) * (0.3 * j - high * (0.1 + 0.8 * bows(t, many) * (0.7 + 0.6 * lull(t * 4 + j, seed + 1))))];
    });
    const low = along(many * 9, (t) => {
      const [a, b] = row(1 - t);
      return [a, b + size * full(t) * (0.3 * j + 0.2 + 0.17 * bows(1 - t, many * 0.8) * (0.7 + 0.9 * lull(t * 5 + j, seed + 2)) + 0.16 * lull(t * 7 + j, seed + 3))];
    });
    froth(ctx, [...top, ...low], much, pal);
    ink(ctx, pal.ink, 0.75 * much, () => {
      contour(ctx, top, (0.6 - 0.11 * j) * eye.pen);
      // Each bow is round, and a few have bubbles on them.
      for (let k = 0; k < many; k++) {
        const t = (k + 0.5) / many;
        const [a, b] = row(t);
        const w = ((half * 2.1) / many) * full(t) * (0.3 + 0.3 * speck(k, seed + j));
        const c = b + size * full(t) * (0.3 * j - high * (0.1 + 0.3 * speck(seed + j, k)));
        lash(ctx, a - w, c, a + w, c, 0.5 * eye.px, 0.26);
        if (speck(k + 3, seed + j) < 0.5) lash(ctx, a - w * 0.2, c + 0.14 * size, a + w * 1.1, c + 0.14 * size, 0.5 * eye.px, k % 2 ? 0.24 : -0.2);
      }
    });
  }
  if (seen) {
    // What has come off it drifts on the water.
    const flecks = Array.from({ length: lobes * 3 }, (_, k) => {
      const [t, far, l] = [0.04 + 0.92 * speck(k, seed + 5), speck(seed + 5, k), size * (0.07 + 0.25 * speck(k, 6) ** 2)];
      const [a, b] = at(t, 1.34 + 0.3 * far, 1.5 + 1.2 * far);
      return [a, b + size * full(t) * (0.9 + 0.4 * far), l];
    });
    for (const [a, b, l] of flecks) froth(ctx, along(10, (t) => [a - Math.cos(t * TAU) * l, b + Math.sin(t * TAU) * l * 0.34]), near * seen, pal);
    ink(ctx, pal.ink, 0.7 * near * seen, () => { for (const [a, b, l] of flecks) lash(ctx, a - l, b, a + l, b, 0.5 * eye.px, -0.3); });
  }
  ink(ctx, pal.soft, 0.95 * near, () => {
    for (let j = 1; j <= rings; j++) {
      const wide = 1.35 + (0.9 * j * (1 + 0.12 * j)) / Math.sqrt(half + 0.6);
      let line = [];
      for (let i = 0; i <= 32; i++) {
        const t = mix(0.03, 0.97, i / 32);
        const on = i < 32 && lull(t * 4.4 + j * 3.1, seed + j) > -0.22 + 0.11 * j;
        if (on) line.push(...at(t, wide, wide * 1.3));
        if (!on && line.length > 5) swell(ctx, line, eye.px * mix(1.1, 0.55, j / 4), { taper: 0.95, from: 0 });
        if (!on) line = [];
      }
    }
  });
}

function barnacles(ctx, coils, pal, eye, here) {
  const near = eye.see(0.34, 5, 9);
  if (!near) return;
  for (const { spot, seed, a } of coils) {
    for (let k = 0; k < 16; k++) {
      const u = 0.045 + 0.09 * speck(k, seed) ** 1.5;
      const [x, y] = spot(k % 2 ? u : 1 - u, 0.12 + 0.55 * speck(seed, k));
      if (!here(x, y, 1)) continue;
      const w = (0.12 + 0.13 * speck(k, 4)) * Math.min(1, a / 8);
      const ring = along(8, (t) => [x + Math.cos(t * TAU) * w, y + Math.sin(t * TAU) * w * 0.85]);
      solid(ctx, pal.card, ring, near);
      ink(ctx, pal.ink, near, () => {
        contour(ctx, ring, 0.7 * eye.px);
        ctx.moveTo(x + w * 0.4, y);
        ctx.arc(x, y, w * 0.4, 0, TAU);
      });
    }
  }
}

// A gull that rests, wherever there is something to stand on.
export function perch(ctx, x, y, h, turn, pal, eye) {
  const near = eye.see(h, 6, 11);
  if (!near) return;
  const at = (list) => soft(eye, list, x, y, h, turn);
  const bird = at([0.42, -0.9, 0.3, -0.98, 0.16, -0.93, 0.12, -0.78, -0.02, -0.66, -0.3, -0.5, -0.72, -0.36, -0.36, -0.3, -0.05, -0.24, 0.16, -0.32, 0.27, -0.52, 0.31, -0.74, 0.42, -0.84]);
  const w = Math.min(0.8 * eye.px, 0.07 * h);
  ink(ctx, pal.ink, near, () => {
    for (const a of [-0.02, 0.08]) swell(ctx, put([a, -0.28, a + 0.02, 0], x, y, h, turn), w, { taper: 0 });
    flick(ctx, ...put([0.38, -0.88], x, y, h, turn), ...put([0.62, -0.82], x, y, h, turn), 0.1 * h);
  });
  solid(ctx, white(pal), bird, near);
  ink(ctx, pal.ink, near, () => contour(ctx, bird, w * 1.2));
  ink(ctx, black(pal), near, () => {
    trace(ctx, at([0.04, -0.62, -0.2, -0.5, -0.8, -0.34, -0.3, -0.36, 0, -0.42, 0.04, -0.62]));
    ctx.closePath();
    ctx.rect(x + turn * 0.27 * h, y - 0.9 * h, 0.05 * h, 0.05 * h);
  });
}

// A rowing boat with two men, who have seen it now.
function skiff(ctx, x, y, turn, pal, eye) {
  const near = eye.see(3.4, 14, 26);
  if (!near) return;
  sailor(ctx, x + 0.55 * turn, y + 0.05, 1.1, { arm: [0.34, -0.36], turn, cap: true }, pal, eye);
  sailor(ctx, x - 0.6 * turn, y + 0.28, 1.05, { arm: [0.42, 0.18], turn: -turn }, pal, eye);
  boat(ctx, x, y, 1.75, turn, near, pal, eye);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, put([-0.2, -0.36, -0.75, 0.42], x, y, 1, turn), 0.1, { taper: 0 });
    swell(ctx, put([-0.66, 0.28, -0.86, 0.56], x, y, 1, turn), 0.24, { taper: 0.6 });
  });
}

// A small open boat. `s` is half its length.
export function boat(ctx, x, y, s, turn, near, pal, eye, afloat = true) {
  const side = soft(eye, [-1, -0.3, -0.55, -0.19, 0, -0.15, 0.55, -0.2, 1.06, -0.4, 0.9, -0.06, 0.6, 0.1, 0.1, 0.16, -0.5, 0.13, -0.84, 0.02, -1, -0.3], x, y, s, turn);
  const warm = warmth(eye, s);
  solid(ctx, dyed(pal.card, 'pale', warm, pal), side, near);
  solid(ctx, pal.soft, side, (0.24 - 0.1 * warm) * near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, side, Math.min(0.9 * eye.pen, 0.09 * s));
    const fine = eye.see(0.3 * s, 6, 12);
    if (!fine) return;
    for (const v of [0.35, 0.68]) swell(ctx, soft(eye, [-0.95 + 0.1 * v, mix(-0.3, 0.05, v), -0.5, mix(-0.19, 0.13, v), 0, mix(-0.15, 0.16, v), 0.55, mix(-0.2, 0.1, v), 1 - 0.08 * v, mix(-0.4, -0.05, v)], x, y, s, turn), 0.5 * eye.px * fine, { taper: 0.5 });
    for (let k = 0; k < 12; k++) {
      const t = mix(-0.7, 0.9, (k + 0.5) / 12);
      lash(ctx, x + turn * t * s, y + 0.12 * s, x + turn * (t + 0.05) * s, y - (0.02 + 0.09 * speck(k, 6)) * s, 0.4 * eye.px * fine);
    }
  });
  if (afloat) collar(ctx, x, y + 0.12 * s, 0.72 * s, 5, pal, eye, { deep: 0.08 });
}

// A square sail full of wind, between two heights. A spot on it is told by how far across
// it is and how far down. `dusk` is a spot so far from its dark side, and so far along it.
function canvas(top, low, w, r) {
  const spot = (u, v) => {
    const across = mix(bow(-0.62 * w, 0, 0.72 * w, u), bow(-0.7 * w, 0, 0.8 * w, u), v);
    const down = mix(bow(-0.62 * w, -0.2 * w, -0.7 * w, v), bow(0.72 * w, 1.3 * w, 0.8 * w, v), u);
    const flat = mix(mix(-0.62 * w, 0.72 * w, u), mix(-0.7 * w, 0.8 * w, u), v);
    return [(across + down - flat) * r, (mix(top, low, v) + 0.16 * u * (1 - u)) * r];
  };
  return { spot, dusk: (d, t) => spot(1 - d, t), wide: 1.45 * w * r, tall: (low - top) * r, corners: [[0, 1, 1], [1, 1, -1]], reefs: [0.2, 0.36] };
}

// A sail with three corners below a long slanting yard: its peak, the corner at the bow and
// the one that is pulled aft.
function lateen([px, py], [tx, ty], [cx, cy], r) {
  const spot = (u, v) => {
    const belly = 4 * v * (1 - v) * (1 - u) * 0.07;
    const [ax, ay] = [mix(px, tx, u), mix(py, ty, u) + 0.12 * u * (1 - u)];
    const [bx, by] = [mix(cx, tx, u), mix(cy, ty, u) + 0.24 * u * (1 - u)];
    return [(mix(ax, bx, v) + belly) * r, mix(ay, by, v) * r];
  };
  return { spot, dusk: (d, t) => spot(0.97 * t, 1 - d), wide: (tx - px) * r, tall: (tx - px) * r, corners: [[0, 1, 1]], reefs: [] };
}

// The side of the hull, from stern to bow and from the rail down to the keel. Two points
// tell how full it is below the stern and the bow.
function strakes(r, [[ax, ay], [bx, by], deep]) {
  return (s, v) => {
    const t = s < 0.5 ? 2 * s : 2 * s - 1;
    const [kx, ky] = s < 0.5 ? [bow(-0.78, ax, 0, t), bow(-0.22, ay, deep, t)] : [bow(0, bx, 0.86, t), bow(deep, by, -0.26, t)];
    return [mix(bow(-0.78, 0.3, 0.86, s), kx, v) * r, mix(bow(-0.22, 0.02, -0.26, s), ky, v) * r];
  };
}

// The kinds of ships. Everything is told in parts of their size: masts from foot to top,
// decks from their upper left corner around, and ropes, of which the stays are seen from the
// start, then what holds the mast, and then all the others.
const FEET = [[-0.5, -0.16], [-0.42, -0.145], [-0.34, -0.13], [-0.26, -0.12]];
const HELD = [...FEET.map((f) => [-0.012, -1.23, ...f]), [0.012, -1.23, 0.62, -0.16], [0.012, -1.23, 0.7, -0.18]];
const KINDS = [
  // Two sails, a carved beast at the bow, and a sign on the large sail.
  (r) => {
    const [high, low] = [canvas(-1.24, -0.76, 0.42, r), canvas(-0.72, -0.18, 0.58, r)];
    return {
      keel: [[-0.55, 0.26], [0.66, 0.26], 0.26], masts: [[0, -0.08, 0, -1.35]], flag: [0, 0], nest: true, birds: [-1.4, -1.15, 0.3, 0.62],
      sails: [{ ...high, cloths: 6, patched: true }, { ...low, cloths: 8, sign: true }],
      decks: [[-0.845, -0.36, -0.47, -0.3, -0.45, -0.12, -0.74, -0.15], [0.55, -0.235, 0.905, -0.335, 0.83, -0.2, 0.57, -0.12]],
      stays: [[0, -1.31, -0.76, -0.38], [0, -1.31, 1.14, -0.49, 0.1]], holds: [[0, -0.74, 0.98, -0.42, 0.1], ...HELD],
      lines: [...slings(high, r, 0, -1.31), ...slings(low, r, 0, -0.79), [...high.spot(-0.06, 0), -0.74 * r, -0.38 * r, 0.9], [...low.spot(-0.06, 0), -0.7 * r, -0.36 * r, 0.7], ...sheets(low, r), [...high.spot(0, 1), ...low.spot(0.02, 0)], [...high.spot(1, 1), ...low.spot(0.98, 0)]],
    };
  },
  // A cog: round and heavy, with one broad striped sail and battlements.
  (r) => {
    const broad = canvas(-1.17, -0.25, 0.64, r);
    return {
      keel: [[-0.76, 0.3], [0.72, 0.33], 0.25], masts: [[0, -0.08, 0, -1.35]], flag: [0, 0], nest: true, cog: true, birds: [-1.4, -1.15, 0.3, 0.62],
      sails: [{ ...broad, cloths: 7, striped: true, patched: true }],
      decks: [[-0.87, -0.44, -0.44, -0.39, -0.45, -0.12, -0.75, -0.16], [0.56, -0.33, 0.93, -0.41, 0.84, -0.21, 0.57, -0.12]],
      stays: [[0, -1.31, -0.82, -0.47], [0, -1.31, 1.14, -0.49, 0.1]], holds: HELD,
      lines: [...slings(broad, r, 0, -1.31), [...broad.spot(-0.06, 0), -0.78 * r, -0.47 * r, 0.9], ...sheets(broad, r)],
    };
  },
  // A caravel, quick and slender: slanting yards, a long deck aft and an eye at the bow.
  (r) => {
    const [aft, main] = [lateen([-0.95, -1.1], [-0.36, -0.43], [-0.95, -0.6], r), lateen([-0.33, -1.36], [0.76, -0.33], [-0.3, -0.24], r)];
    return {
      keel: [[-0.62, 0.2], [0.58, 0.28], 0.25], masts: [[-0.8, -0.34, -1.05, -0.43, 0.4], [-0.59, -0.3, -0.59, -0.88], [0.14, -0.08, 0.14, -1.12]], flag: [0.14, 0.23], eyed: true, birds: [0.62, -1.3, 0.25, 0.34],
      sails: [{ ...aft, cloths: 5, patched: true }, { ...main, cloths: 8 }],
      decks: [[-0.86, -0.42, -0.28, -0.25, -0.28, -0.1, -0.74, -0.15]],
      stays: [[0.14, -1.1, 1.14, -0.49, 0.1], [-0.3, -1.33, -0.84, -0.42, 0.3]], holds: [[0.14, -1.06, 0.36, -0.12], [0.14, -1.06, 0.45, -0.13], [0.14, -1.06, -0.2, -0.14], [-0.59, -0.86, -0.76, -0.38], [-0.59, -0.86, -0.42, -0.3]],
      lines: [[...aft.spot(0, 1), -1.04 * r, -0.425 * r], [...main.spot(0, 1), -0.42 * r, -0.28 * r], [...main.spot(0.56, 0), 0.14 * r, -1.1 * r], [...main.spot(0.4, 0), 0.14 * r, -1.1 * r], [...aft.spot(0.42, 0), -0.59 * r, -0.87 * r], [0.14 * r, -1.1 * r, -0.28 * r, -0.28 * r]],
    };
  },
];

// The ropes that hold a yard, and those that hold the lower corners of a sail.
const slings = ({ spot }, r, x, top) => [-0.06, 0.2, 0.8, 1.06].map((u) => [...spot(u, 0), x * r, top * r]);
const sheets = ({ spot }, r) => [[...spot(0, 1), -0.52 * r, -0.16 * r, 0.3], [...spot(1, 1), 0.72 * r, -0.2 * r, 0.3]];

export function ship(ctx, { x, y, size: r }, pal, eye) {
  const seed = speck(x, y) * 900;
  const plan = KINDS[Math.floor(speck(seed, 41) * KINDS.length)](r);
  const s = { ...plan, r, seed, pen: 0.8 * eye.pen, near: (a, b, far) => eye.near(x + a, y + b, far) };
  ctx.save();
  ctx.translate(x, y);
  for (const [a, b, c, d, wide = 0.68] of s.masts) spar(ctx, [a * r, b * r], [c * r, d * r], wide, wide * 0.53, s.pen, pal, eye);
  rigging(ctx, s, pal, eye);
  s.sails.forEach((one, i) => sail(ctx, s, one, i, pal, eye));
  yards(ctx, s, pal, eye);
  crew(ctx, s, pal, eye);
  castles(ctx, s, pal, eye);
  hull(ctx, s, pal, eye);
  prow(ctx, s, pal, eye);
  pennant(ctx, s, pal, eye);
  swash(ctx, s, pal, eye);
  ctx.restore();
}

// Round wood, so its right side is dark. From afar it is a stroke of the pen.
export function spar(ctx, [ax, ay], [bx, by], wide, thin, pen, pal, eye) {
  const near = eye.see(wide, 1.6, 4);
  if (near < 1) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = pen * mix(1, 0.8, near);
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  const long = Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
  const edge = (side) => along(10, (t) => {
    const w = (mix(wide, thin, t) / 2) * side;
    return [mix(ax, bx, t) + nx * w, mix(ay, by, t) + ny * w];
  });
  // Its two sides, the one in the light first.
  const [lit, dark] = nx * 0.6 + ny * 0.8 < 0 ? [edge(1), edge(-1)] : [edge(-1), edge(1)];
  const back = [];
  for (let i = dark.length - 2; i >= 0; i -= 2) back.push(dark[i], dark[i + 1]);
  solid(ctx, pal.card, [...lit, ...back], near);
  ink(ctx, pal.ink, near, () => {
    swell(ctx, lit, 0.6 * pen, { taper: 0.3 });
    swell(ctx, dark, 1.05 * pen, { taper: 0.3 });
    const grain = eye.see(wide, 5, 12);
    if (!grain) return;
    const many = Math.ceil(long / 0.5);
    for (let i = 0; i < many; i++) {
      const t = (i + speck(i, ax)) / many;
      const [w, l] = [mix(wide, thin, t), 0.3 + 0.5 * speck(ay, i)];
      const [px, py] = [dark[0] + (bx - ax) * t * 0.995, dark[1] + (by - ay) * t * 0.995];
      const k = 0.1 + 0.42 * speck(i, 3) ** 1.6;
      const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
      const way = nx * 0.6 + ny * 0.8 < 0 ? 1 : -1;
      lash(ctx, px + nx * w * k * way, py + ny * w * k * way, px + nx * w * k * way + ux * l, py + ny * w * k * way + uy * l, eye.px * 0.3 * grain, 0.02);
    }
  });
}

// Stays, shrouds with ratlines to climb on, and the ropes that hold the yards.
function rigging(ctx, { r, stays, holds, lines, nest }, pal, eye) {
  const real = (list) => list.map(([a, b, c, d, sag]) => [a * r, b * r, c * r, d * r, sag]);
  ctx.strokeStyle = pal.ink;
  for (const [list, full] of [[real(stays), eye.see(r, 5, 30)], [real(holds), eye.see(r, 24, 60)], [lines, eye.see(r, 45, 90)]]) {
    ctx.globalAlpha = 0.75 * full;
    if (full) ropes(ctx, list, Math.max(0.49 * eye.px, 0.05));
  }
  const rungs = nest ? eye.see(0.42, 2.4, 4.4) : 0;
  if (rungs) {
    const steps = [];
    for (let d = 0.05; d < 0.94; d += 0.021) {
      const side = ([a, b]) => [mix(a, -0.012, d) * r, mix(b, -1.23, d) * r];
      steps.push([...side(FEET[0]), ...side(FEET[3]), 0.03 + 0.05 * speck(d, 1)]);
    }
    ctx.globalAlpha = 0.6 * rungs;
    ropes(ctx, steps, 0.4 * eye.px);
  }
  ctx.globalAlpha = 1;
}

function sail(ctx, { seed, pen }, { spot, dusk, wide, tall, cloths, corners, reefs, striped, sign, patched }, i, pal, eye) {
  const many = 14;
  const edge = [...along(many, (t) => spot(t, 0)), ...along(many, (t) => spot(1, t)), ...along(many, (t) => spot(1 - t, 1)), ...along(many, (t) => spot(0, 1 - t))];
  const stripes = (color, much) => { for (let c = 1; c < cloths; c += 2) solid(ctx, color, [...along(12, (t) => spot(c / cloths, t)), ...along(12, (t) => spot((c + 1) / cloths, 1 - t))], much); };
  solid(ctx, pal.card, edge);
  if (striped) stripes(pal.red, 0.55);
  // It is dark where it turns away from the light, and under its folds.
  for (let k = 0; k < 5; k++) {
    const deep = 0.1 + 0.075 * k;
    solid(ctx, pal.shade, [...along(8, (t) => dusk(0, t)), ...along(8, (t) => dusk(Math.max(0.01, deep - 0.14 * Math.sin(3 * t + i)), 1 - t))], 0.42);
  }
  if (sign && speck(seed, 5) < 0.5) stripes(pal.shade, 0.85 * eye.see(1.5, 2, 7));
  ink(ctx, pal.ink, 0.62, () => {
    // Shade in lines that go around its belly.
    const near = eye.see(wide, 10, 70);
    shades(eye, mix(2, 3.4, near), tall, (v, full) => {
      const deep = 0.08 + mix(0.38, 0.3, near) * speck(v * tall * 64, seed + i) + 0.16 * Math.sin(v * 5 + 1);
      swell(ctx, along(7, (t) => dusk(deep * t, v)), 0.62 * eye.px * full, { taper: 0.9, from: 0.55 });
    });
    // Folds, where it hangs from the yard and where its corners are pulled.
    for (let k = 0; k < 26; k++) {
      const full = eye.see((wide / 26) * rank(k), 1.6, 4);
      const [u, l] = [(k + speck(k, seed)) / 26, 0.05 + 0.12 * speck(seed, k)];
      if (full) swell(ctx, along(4, (t) => spot(u + 0.03 * t * (speck(k, 2) - 0.3), 0.01 + l * t)), 0.7 * eye.px * full, { taper: 0.9, from: 0.5 });
    }
    const pull = eye.see(wide, 22, 60);
    if (pull) for (const [u, v, way] of corners) {
      for (let k = 1; k < 6; k++) swell(ctx, along(5, (t) => spot(u + way * t * (0.06 + 0.06 * k), v - t * (0.32 - 0.05 * k))), 0.6 * eye.px * pull, { taper: 0.9, from: 0.5 });
    }
    // A stripe is sewn from two cloths.
    const sewn = striped ? 2 * cloths : cloths;
    for (let c = 1; c < sewn; c++) {
      const full = eye.see((wide / sewn) * rank(c), 3.5, 9);
      if (full) swell(ctx, along(12, (t) => spot(c / sewn, t)), 0.6 * eye.px * full, { taper: 0.3 });
    }
    // Two bands of short ropes, to make it smaller in a storm.
    const reef = eye.see(1.1, 8, 14);
    if (reef) {
      for (const v of reefs) {
        swell(ctx, along(14, (t) => spot(t, v)), 0.5 * eye.px, { taper: 0.2 });
        for (let c = 0; c < cloths * 2; c++) {
          const [ax, ay] = spot((c + 0.5) / cloths / 2, v);
          const [sway, l] = [0.25 + 0.3 * speck(c, v), 0.75 + 0.5 * speck(v, c)];
          flick(ctx, ax, ay, ax + sway * reef, ay + l * reef, 0.09, -0.12);
          flick(ctx, ax, ay, ax + sway * 0.4 * reef, ay + l * 0.8 * reef, 0.07, 0.1);
        }
      }
    }
  });
  if (sign) charge(ctx, seed, spot, pal, eye);
  if (patched) patch(ctx, spot, pal, eye);
  ink(ctx, pal.ink, 1, () => contour(ctx, edge, pen));
}

// The sign on the large sail: a star, or a sun with a face.
function charge(ctx, seed, spot, pal, eye) {
  const near = eye.see(4, 4, 11);
  if (!near) return;
  const at = (a, d) => spot(0.47 + Math.cos(a) * d, 0.62 + Math.sin(a) * d * 1.1);
  const points = speck(seed, 5) < 0.5 ? 8 : 12;
  ink(ctx, pal.ink, 0.72 * near, () => {
    for (let k = 0; k < points; k++) {
      const [a, far] = [(k / points) * TAU - Math.PI / 2, k % 2 ? 0.17 : 0.27];
      const [tip, left, right] = [at(a, far), at(a - Math.PI / points, 0.085), at(a + Math.PI / points, 0.085)];
      const mid = at(a, 0.05);
      trace(ctx, [...tip, ...right, ...mid]);
      ctx.closePath();
      swell(ctx, [...left, ...tip], 0.8 * eye.px, { taper: 0.2 });
      swell(ctx, [...tip, ...right], 0.8 * eye.px, { taper: 0.2 });
    }
    const ring = along(24, (t) => at(t * TAU, 0.05));
    swell(ctx, ring, 0.8 * eye.px, { taper: 0 });
  });
}

// Mended more than once.
function patch(ctx, spot, pal, eye) {
  const near = eye.see(1.4, 12, 22);
  if (!near) return;
  for (const [u, v, w, h] of [[0.24, 0.6, 0.13, 0.15], [0.62, 0.74, 0.1, 0.1]]) {
    const line = [...spot(u, v), ...spot(u + w, v + 0.02), ...spot(u + w * 0.95, v + h), ...spot(u - 0.01, v + h * 0.94), ...spot(u, v)];
    solid(ctx, pal.shade, line, near);
    ink(ctx, pal.ink, 0.7 * near, () => {
      contour(ctx, line, 0.6 * eye.px);
      for (let k = 0; k < 20; k++) {
        const t = k / 20;
        const e = Math.floor(t * 4);
        const f = t * 4 - e;
        const [px, py] = [mix(line[2 * e], line[2 * e + 2], f), mix(line[2 * e + 1], line[2 * e + 3], f)];
        lash(ctx, px - 0.09, py - 0.07, px + 0.09, py + 0.07, 0.35 * eye.px);
      }
    });
  }
}

function yards(ctx, { r, pen, sails, nest: watched }, pal, eye) {
  const grown = mix(0.6, 1, eye.see(0.6, 0.6, 2.4));
  sails.forEach(({ spot }, i) => {
    const line = along(14, (t) => spot(mix(-0.09, 1.09, t), -0.012));
    const thick = i || sails.length < 2 ? 0.62 : 0.5;
    ink(ctx, pal.card, 1, () => swell(ctx, line, thick, { taper: 0.5, from: 0 }));
    ink(ctx, pal.ink, 1, () => {
      swell(ctx, put(line, 0, -thick * 0.42, 1), 0.6 * pen * grown, { taper: 0.4 });
      swell(ctx, put(line, 0, thick * 0.42, 1), 1.1 * pen * grown, { taper: 0.4 });
      // Lashed to the sail all along.
      const tied = eye.see(0.6, 5, 9);
      if (tied) for (let k = 0; k < 17; k++) {
        const [ax, ay] = spot((k + 0.5) / 17, -0.012);
        lash(ctx, ax - 0.06, ay - thick * 0.5, ax + 0.06, ay + thick * 0.75, 0.5 * eye.px * tied, 0.2);
      }
    });
  });
  // The nest at the top of the mast.
  const near = watched ? eye.see(1.5, 1.2, 3) : 0;
  if (!near) return;
  const nest = put([-0.85, -0.95, 0.85, -0.95, 0.6, 0.15, -0.6, 0.15, -0.85, -0.95], 0, -1.24 * r, 1);
  sailor(ctx, -0.36, -1.24 * r - 0.3, 1.1, { arm: [0.42, -0.1], glass: true, turn: -1 }, pal, eye);
  solid(ctx, pal.card, nest, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, nest, 0.8 * eye.pen);
    const fine = 0.3 * eye.px * eye.see(0.24, 1, 2);
    if (!fine) return;
    for (const v of [-0.62, -0.25]) lash(ctx, -0.78 - v * 0.1, -1.24 * r + v, 0.78 + v * 0.1, -1.24 * r + v, fine);
    for (let k = -3; k <= 3; k++) lash(ctx, k * 0.24, -1.24 * r - 0.9, k * 0.18, -1.24 * r + 0.1, fine);
  });
}

function hull(ctx, { r, seed, pen, near, keel, cog, eyed }, pal, eye) {
  const spot = strakes(r, keel);
  const edge = [...along(30, (t) => spot(t, 0)), ...along(40, (t) => spot(1 - t, 1))];
  const [rows, wood] = [7, eye.see(1.1, 0.8, 8)];
  solid(ctx, pal.card, edge);
  solid(ctx, pal.soft, edge, mix(0.5, 0.3, wood));
  solid(ctx, pal.shade, [...along(20, (t) => spot(t, 0.62 - 0.3 * t)), ...along(30, (t) => spot(1 - t, 1))]);
  ink(ctx, pal.ink, 0.8, () => {
    // Every other plank is seen first.
    for (let i = 1; i < rows; i++) swell(ctx, along(36, (t) => spot(mix(0.012, 0.988, t), i / rows)), eye.px * mix(0.5, 0.85, wood) * eye.see(1.1 * rank(i), 1.4, 4), { taper: 0.4 });
    // The wale, a stronger plank above the others.
    trace(ctx, [...along(30, (t) => spot(mix(0.02, 0.98, t), 2 / rows - 0.028)), ...along(30, (t) => spot(mix(0.98, 0.02, t), 2 / rows + 0.028))]);
    ctx.closePath();
    planks(ctx, spot, rows, seed, near, eye);
    // Shade gathers toward the bow and under the bilge.
    shades(eye, mix(2, 3.2, wood), 1.64 * r, (t, full) => {
      if (t < 0.05 || t > 0.97) return;
      const [px, py] = spot(t, 0.8);
      if (!near(px, py, 6)) return;
      const deep = (0.1 + 0.34 * t + 0.26 * speck(t * 64, seed)) * (1 - 0.5 * speck(seed, t * 64) ** 3);
      swell(ctx, along(5, (q) => spot(t + 0.006 * q, 0.99 - deep * q)), eye.px * 0.62 * full, { taper: 0.9, from: 0.5 });
    });
  });
  // The rail.
  const rail = [...along(26, (t) => { const [a, b] = spot(t, 0); return [a, b - 0.34]; }), ...along(26, (t) => { const [a, b] = spot(1 - t, 0); return [a, b + 0.14]; })];
  ink(ctx, pal.ink, 1, () => contour(ctx, edge, pen));
  solid(ctx, pal.card, rail);
  ink(ctx, pal.ink, 1, () => contour(ctx, [...rail, rail[0], rail[1]], 0.75 * pen));
  (cog ? beams : eyed || speck(seed, 5) >= 0.5 ? ports : shields)(ctx, spot, seed, pal, eye);
  if (eyed) watchful(ctx, spot, pal, eye);
}

// Each plank ends somewhere, and is held by nails.
function planks(ctx, spot, rows, seed, near, eye) {
  const [ends, nails] = [eye.see(1.1, 7, 12), eye.see(1.1, 13, 22)];
  if (!ends) return;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < 6; j++) {
      const s = 0.06 + (0.88 * (j + 0.15 + 0.7 * speck(seed + i, j))) / 6;
      const [ax, ay] = spot(s, i / rows);
      if (!near(ax, ay, 6)) continue;
      const [bx, by] = spot(s, (i + 1) / rows);
      lash(ctx, ax, ay, bx, by, 0.4 * eye.px * ends);
      for (let k = 0; k < 3 && nails; k++) {
        const v = (i + 0.24 + 0.52 * speck(k, i + j)) / rows;
        const l = 0.02 + 0.045 * speck(i + k, j);
        const from = s + 0.012 + 0.03 * k;
        lash(ctx, ...spot(from, v), ...spot(from + l, v + 0.004), 0.32 * eye.px * nails);
      }
    }
    for (let k = 1; k < 26 && nails; k++) {
      const [a, b] = spot(0.03 + (k / 26) * 0.94, (i + 0.2) / rows);
      ctx.rect(a - 0.045 * nails, b - 0.045 * nails, 0.09 * nails, 0.09 * nails);
    }
  }
}

// Shields hang along the rail, no two of them painted the same.
function shields(ctx, spot, seed, pal, eye) {
  const near = eye.see(1.3, 7, 13);
  if (!near) return;
  for (let i = 0; i < 8; i++) {
    const [a, b] = spot(0.31 + i * 0.056, 0.075);
    const [w, k] = [0.62, Math.floor(speck(seed + i * 3, 9) * 5)];
    const at = (t, d) => [a + Math.cos(t * TAU) * w * d, b + Math.sin(t * TAU) * w * d];
    const ring = along(18, (t) => at(t, 1));
    solid(ctx, pal.card, ring, near);
    ink(ctx, pal.soft, 0.7 * near, () => {
      // Shaded with lines, as in a book of arms.
      const part = (from, to) => {
        for (let j = 0; j < 9; j++) {
          const t = mix(from, to, (j + 0.5) / 9);
          swell(ctx, [...at(t, 0.2), ...at(t, 0.88)], 0.09, { taper: 0 });
        }
      };
      if (k === 0) part(0, 0.25), part(0.5, 0.75);
      if (k === 1) part(-0.25, 0.25);
      if (k === 2) for (let j = 0; j < 6; j += 2) part(j / 6, (j + 1) / 6);
      if (k === 3) for (let j = 0; j < 4; j++) swell(ctx, [...at(j / 4, 0.1), ...at(j / 4, 0.92)], 0.17, { taper: 0 });
      if (k === 4) swell(ctx, along(14, (t) => at(t, 0.6)), 0.13, { taper: 0 });
    });
    const boss = along(8, (t) => at(t, 0.24));
    solid(ctx, pal.card, boss, near);
    ink(ctx, pal.ink, near, () => {
      contour(ctx, ring, 0.7 * eye.pen);
      contour(ctx, boss, 0.5 * eye.pen);
    });
  }
}

// Others have a row of holes for oars, for when there is no wind.
function ports(ctx, spot, seed, pal, eye) {
  const near = eye.see(0.8, 5, 10);
  if (!near) return;
  for (let i = 0; i < 11; i++) {
    const s = 0.24 + i * 0.05;
    const hole = along(10, (t) => { const [a, b] = spot(s, 0.17); return [a + Math.cos(t * TAU) * 0.27, b + Math.sin(t * TAU) * 0.3]; });
    solid(ctx, black(pal), hole, 0.7 * near);
    ink(ctx, pal.ink, near, () => {
      const [a, b] = spot(s, 0.17);
      swell(ctx, along(12, (t) => [a + Math.cos(t * TAU) * 0.42, b + Math.sin(t * TAU) * 0.45]), 0.5 * eye.pen, { taper: 0.2 });
    });
  }
}

// The beams of a cog go through its side.
function beams(ctx, spot, seed, pal, eye) {
  const near = eye.see(0.8, 1.6, 5);
  if (!near) return;
  for (let i = 0; i < 6; i++) {
    const [a, b] = spot(0.25 + 0.1 * i, 0.19);
    const end = put([-0.42, -0.4, 0.38, -0.44, 0.42, 0.38, -0.38, 0.42, -0.42, -0.4], a, b, 1);
    solid(ctx, pal.card, end, near);
    ink(ctx, pal.ink, near, () => {
      contour(ctx, end, 0.6 * eye.pen);
      // Its rings, and the shade below it.
      const fine = eye.see(0.8, 9, 16);
      for (const w of [0.12, 0.25]) if (fine) swell(ctx, along(10, (t) => [a + Math.cos(t * TAU) * w, b + Math.sin(t * TAU) * w * 0.9]), 0.4 * eye.px * fine, { taper: 0.5 });
      for (let k = 0; k < 3; k++) lash(ctx, a - 0.3 + 0.25 * k, b + 0.5, a - 0.15 + 0.25 * k, b + 0.95, 0.4 * eye.px);
    });
  }
}

// An eye at the bow, so that the ship finds its way.
function watchful(ctx, spot, pal, eye) {
  const near = eye.see(1.4, 2.4, 7);
  if (!near) return;
  const [a, b] = spot(0.86, 0.3);
  const shape = soft(eye, [-0.95, 0.2, -0.4, -0.38, 0.25, -0.45, 0.95, -0.2, 0.4, 0.3, -0.25, 0.42, -0.95, 0.2], a, b);
  solid(ctx, white(pal), shape, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shape, 0.7 * eye.pen);
    swell(ctx, soft(eye, [-1.05, -0.2, -0.4, -0.78, 0.35, -0.82, 1.05, -0.6], a, b), 0.8 * eye.pen, { taper: 0.8 });
  });
  ink(ctx, black(pal), near, () => ctx.arc(a + 0.05, b - 0.05, 0.27, 0, TAU));
}

// The high stern with its cabin, and the lower deck at the bow.
function castles(ctx, { r, seed, pen, decks, cog, sails }, pal, eye) {
  const shapes = decks.map((d) => put([...d, d[0], d[1]], 0, 0, r));
  const [stern] = shapes;
  const [left, top] = stern;
  sailor(ctx, -0.62 * r, mix(top, stern[3], (-0.62 * r - left) / (stern[2] - left)), 1.15, { arm: [0.42, 0.28], cap: true }, pal, eye);
  if (sails.some((one) => one.sign) && speck(seed, 8) < 0.5) washing(ctx, r, pal, eye);
  lantern(ctx, left + 0.2, top, pal, eye);
  for (const [k, shape] of shapes.entries()) {
    solid(ctx, pal.card, shape);
    solid(ctx, pal.soft, shape, 0.16);
    ink(ctx, pal.ink, 1, () => {
      contour(ctx, shape, 0.9 * pen);
      const [ax, ay, bx, by] = shape;
      const boards = Math.round((bx - ax) / 0.55);
      for (let i = 1; i < boards; i++) {
        const t = i / boards;
        const [px, py] = [mix(ax, bx, t), mix(ay, by, t)];
        const [qx, qy] = [mix(shape[6], shape[4], t), mix(shape[7], shape[5], t)];
        swell(ctx, [px, py, qx, qy], 0.45 * eye.px * eye.see(0.55 * rank(i), 2.4, 6), { taper: 0.4 });
      }
      // The parapet: battlements, or posts and a rail.
      if (cog) {
        const teeth = Math.round((bx - ax) / 1.7);
        for (let i = 0; i < teeth; i++) {
          const at = (t, up) => { const q = (i + t) / (teeth - 0.42); return [mix(ax, bx, q), mix(ay, by, q) - up]; };
          contour(ctx, [...at(0, 0), ...at(0, 1), ...at(0.58, 1), ...at(0.58, 0), ...at(0, 0)], 0.6 * pen * eye.see(1.7, 1.2, 4));
        }
      }
      const posts = cog ? 0 : eye.see(0.8, 4, 9);
      if (posts) {
        for (let i = 0; i <= boards / 2; i++) {
          const [px, py] = [mix(ax, bx, (2 * i) / boards), mix(ay, by, (2 * i) / boards)];
          flick(ctx, px, py, px, py - 0.72, 0.16 * posts);
        }
        swell(ctx, [ax - 0.2, ay - 0.66, (ax + bx) / 2, (ay + by) / 2 - 0.68, bx + 0.2, by - 0.66], 0.2 * posts, { taper: 0.2 });
        swell(ctx, along(6, (t) => [mix(ax, bx, t), mix(ay, by, t) + 0.5]), 0.12, { taper: 0.2 });
      }
    });
    if (!k) for (const t of [0.24, 0.52, 0.8]) pane(ctx, mix(stern[0], stern[2], t) + 0.32, mix(stern[1], stern[3], t) + 1.75, pal, eye);
  }
}

function pane(ctx, x, y, pal, eye) {
  const near = eye.see(0.8, 5, 10);
  if (!near) return;
  const shape = put([-0.34, 0.5, -0.34, -0.2, -0.24, -0.44, 0, -0.55, 0.24, -0.44, 0.34, -0.2, 0.34, 0.5, -0.34, 0.5], x, y, 1);
  solid(ctx, pal.ink, shape, 0.72 * near);
  ink(ctx, pal.card, near, () => {
    swell(ctx, [x, y - 0.5, x, y + 0.48], 0.07, { taper: 0 });
    for (const v of [-0.15, 0.15]) swell(ctx, [x - 0.32, y + v, x + 0.32, y + v], 0.06, { taper: 0 });
  });
  ink(ctx, pal.ink, near, () => contour(ctx, shape, 0.6 * eye.pen));
}

function lantern(ctx, x, y, pal, eye) {
  const near = eye.see(1.4, 8, 15);
  if (!near) return;
  const glass = put([-0.3, -1.7, 0.3, -1.7, 0.22, -0.95, -0.22, -0.95, -0.3, -1.7], x, y, 1);
  solid(ctx, pal.card, glass, near);
  ink(ctx, pal.ink, near, () => {
    flick(ctx, x + 0.05, y, x, y - 0.95, 0.2);
    contour(ctx, glass, 0.6 * eye.pen);
    trace(ctx, soft(eye, [-0.4, -1.7, -0.2, -2, 0, -2.25, 0.2, -2, 0.4, -1.7], x, y));
    ctx.closePath();
    lash(ctx, x, y - 1.7, x, y - 0.95, 0.35 * eye.px);
  });
}

// Shirts on a line. The wind has them dry in no time.
function washing(ctx, r, pal, eye) {
  const near = eye.see(1, 9, 17);
  if (!near) return;
  const [ax, ay, bx, by] = [-0.64 * r, -0.535 * r, -0.36 * r, -0.76 * r];
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.8 * near;
  ropes(ctx, [[ax, ay, bx, by, 0.5]], 0.45 * eye.px);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4; i++) {
    const t = 0.16 + i * 0.22;
    const [px, py] = [mix(ax, bx, t), mix(ay, by, t) + 0.5 * 2 * t * (1 - t)];
    const shape = put(i % 2 ? [0, 0, 0.62, -0.3, 0.86, 0.5, 0.3, 0.72, 0, 0] : [0, 0, 0.5, -0.24, 0.8, 0.02, 0.62, 0.2, 0.84, 0.86, 0.36, 0.98, 0.1, 0.3, -0.08, 0.26, 0, 0], px, py, 1);
    solid(ctx, pal.card, shape, near);
    ink(ctx, pal.ink, near, () => {
      contour(ctx, shape, 0.6 * eye.px * 1.4);
      lash(ctx, px + 0.3, py + 0.05, px + 0.5, py + 0.7, 0.3 * eye.px, 0.1);
    });
  }
}

// The bowsprit, the carved beast below it, and the anchor.
function prow(ctx, { r, seed, pen, sails, eyed }, pal, eye) {
  spar(ctx, [0.76 * r, -0.275 * r], [1.16 * r, -0.5 * r], 0.5, 0.2, pen, pal, eye);
  const near = eye.see(0.13 * r, 2, 6);
  if (!near) return;
  const at = (a, b) => [a * r, b * r];
  const fine = eye.see(0.13 * r, 26, 50);
  if (sails.some((one) => one.sign)) (speck(seed, 5) < 0.5 ? dragon : swan)(ctx, r, at, near, fine, pen, pal, eye);
  ink(ctx, pal.ink, near, () => {
    // The anchor, made fast at the bow.
    const hook = eye.see(1.8, 12, 24);
    if (!hook) return;
    const [ax, ay] = eyed ? at(0.56, -0.03) : at(0.71, -0.07);
    swell(ctx, [ax, ay - 1.2, ax, ay + 0.7], 0.17 * hook, { taper: 0.1 });
    swell(ctx, soft(eye, [-0.75, 0.2, -0.45, 0.62, 0, 0.78, 0.45, 0.62, 0.75, 0.2], ax, ay), 0.2 * hook, { taper: 0.5 });
    for (const way of [-1, 1]) flick(ctx, ax + way * 0.75, ay + 0.12, ax + way * 0.42, ay + 0.34, 0.26 * hook);
    swell(ctx, [ax - 0.42, ay - 0.95, ax + 0.42, ay - 0.95], 0.15 * hook, { taper: 0 });
    swell(ctx, along(10, (t) => [ax + Math.cos(t * TAU) * 0.18, ay - 1.36 + Math.sin(t * TAU) * 0.18]), 0.08 * hook, { taper: 0 });
  });
}

function dragon(ctx, r, at, near, fine, pen, pal, eye) {
  const beast = soft(eye, [
    0.8, -0.225, 0.86, -0.252, 0.905, -0.275, 0.925, -0.315, 0.912, -0.365, 0.918, -0.41, 0.95, -0.437, 0.985, -0.432, 1.0, -0.418, 1.035, -0.414, 1.066, -0.402, 1.07, -0.388, 1.035, -0.383, 1.005, -0.378,
    1.02, -0.366, 1.044, -0.358, 1.036, -0.346, 1.0, -0.348, 0.972, -0.352, 0.966, -0.32, 0.972, -0.28, 0.95, -0.235, 0.905, -0.2, 0.835, -0.168, 0.8, -0.225,
  ], 0, 0, r);
  ink(ctx, pal.ink, near, () => {
    // Its horns and mane, behind the neck.
    for (const [a, b, c, d, w] of [[0.95, -0.43, 0.9, -0.475, 0.3], [0.965, -0.435, 0.925, -0.492, 0.26]]) flick(ctx, ...at(a, b), ...at(c, d), w, -0.25);
    for (let k = 0; k < 6; k++) flick(ctx, ...at(mix(0.922, 0.9, k / 5), mix(-0.4, -0.27, k / 5)), ...at(mix(0.88, 0.855, k / 5), mix(-0.392, -0.28, k / 5) + 0.01 * (k % 2)), 0.17, 0.3);
  });
  solid(ctx, pal.card, beast, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, beast, 0.8 * pen);
    if (!fine) return;
    lash(ctx, ...at(0.975, -0.415), ...at(1.0, -0.404), 0.13 * fine, -0.3);
    ctx.rect(1.052 * r, -0.4 * r, 0.07 * fine, 0.06 * fine);
    for (let k = 0; k < 4; k++) flick(ctx, ...at(1.012 + k * 0.013, -0.383), ...at(1.013 + k * 0.013, -0.373), 0.1 * fine);
    for (let k = 0; k < 9; k++) lash(ctx, ...at(mix(0.968, 0.93, (k / 8) ** 1.6), mix(-0.35, -0.21, k / 8)), ...at(mix(0.94, 0.885, (k / 8) ** 1.6), mix(-0.343, -0.226, k / 8)), 0.45 * eye.px * fine, 0.15);
  });
}

function swan(ctx, r, at, near, fine, pen, pal, eye) {
  const beast = soft(eye, [
    0.79, -0.225, 0.855, -0.262, 0.915, -0.27, 0.962, -0.295, 0.968, -0.335, 0.935, -0.372, 0.915, -0.415, 0.932, -0.458, 0.968, -0.472, 0.998, -0.456, 1.012, -0.438, 1.05, -0.424, 1.052, -0.416, 1.008, -0.42, 0.985, -0.424,
    0.962, -0.43, 0.95, -0.41, 0.972, -0.375, 1.005, -0.33, 1.0, -0.275, 0.955, -0.225, 0.9, -0.19, 0.83, -0.168, 0.79, -0.225,
  ], 0, 0, r);
  solid(ctx, pal.card, beast, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, beast, 0.8 * pen);
    if (!fine) return;
    trace(ctx, [...at(0.998, -0.452), ...at(1.05, -0.421), ...at(1.004, -0.424)]);
    ctx.closePath();
    ctx.rect(0.976 * r, -0.453 * r, 0.09 * fine, 0.08 * fine);
    // The feathers of its breast, carved one above the other.
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 4 - (j > 3); k++) {
        const [a, b] = [0.968 - j * 0.028 + k * 0.004 - 0.01 * j * (k / 3), -0.312 + j * 0.026 + k * 0.016 - j * 0.004 * k];
        lash(ctx, ...at(a - 0.012, b - 0.004), ...at(a + 0.008, b + 0.006), 0.4 * eye.px * fine, 0.5);
      }
    }
  });
}

function pennant(ctx, { r, flag: [x, y] }, pal, eye) {
  const near = eye.see(0.8, 0.6, 4);
  const line = (side) => along(16, (t) => {
    const w = mix(0.62, 0.3, t) * mix(1.15, 1, near) * side;
    return [(x + bow(0, 0.16, 0.34, t)) * r - w * 0.1 * Math.cos(t * 9), (y + bow(-1.35, -1.46, -1.36, t)) * r + w + 0.2 * near * Math.sin(t * 9) * t];
  });
  const [top, low] = [line(-1), line(1)];
  const back = [];
  for (let i = low.length - 2; i >= 0; i -= 2) back.push(low[i], low[i + 1]);
  const [tx, ty] = [top.at(-2), (top.at(-1) + low.at(-1)) / 2];
  const shape = [...top, tx + 0.9, top.at(-1) - 0.3, tx - 0.1, ty, tx + 0.8, low.at(-1) + 0.3, ...back, top[0], top[1]];
  solid(ctx, pal.red, shape);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shape, 0.55 * eye.pen);
    const folds = eye.see(1.2, 9, 18);
    for (let k = 1; k < 9 && folds; k++) {
      const i = 2 * Math.round(k * 1.7);
      lash(ctx, top[i], top[i + 1] + 0.1, low[i] + 0.12, low[i + 1] - 0.1, 0.4 * eye.px * folds, 0.12);
    }
  });
}

// A tiny man. `arm` is where his hand is, seen from his shoulder.
export function sailor(ctx, x, y, h, { arm = [0.2, 0.4], cap = false, glass = false, turn = 1, seed }, pal, eye) {
  const near = eye.see(h, 5, 9);
  if (!near || stand(ctx, hand(arm, { cap, glass, tall: h }), x, y, pal, eye, { size: h, turn, seed, wide: 0 })) return;
  const coat = soft(eye, [-0.1, -0.76, 0, -0.8, 0.1, -0.76, 0.13, -0.5, 0.18, -0.3, 0, -0.27, -0.17, -0.3, -0.12, -0.5, -0.1, -0.76], x, y, h, turn);
  const head = along(10, (t) => [x + turn * h * (0.02 + Math.cos(t * TAU) * 0.085), y - h * (0.89 + Math.sin(t * TAU) * -0.1)]);
  ink(ctx, pal.ink, near, () => {
    for (const way of [-1, 1]) flick(ctx, x + way * 0.05 * h, y - 0.32 * h, x + way * 0.09 * h, y, 0.1 * h);
  });
  solid(ctx, cap ? pal.red : pal.card, coat, near);
  solid(ctx, pal.card, head, near);
  ink(ctx, pal.ink, near, () => {
    const w = Math.min(0.055 * h, 0.8 * eye.px);
    contour(ctx, coat, w);
    contour(ctx, head, w);
    const [sx, sy] = [x + turn * 0.06 * h, y - 0.72 * h];
    const [hx, hy] = [sx + turn * arm[0] * h, sy + arm[1] * h];
    swell(ctx, [sx, sy, (sx + hx) / 2, (sy + hy) / 2 + 0.05 * h, hx, hy], 0.09 * h, { taper: 0.3 });
    if (glass) swell(ctx, [x + turn * 0.1 * h, y - 0.9 * h, x + turn * 0.62 * h, y - 0.98 * h], 0.07 * h, { taper: 0 });
    // Hair or a hood.
    trace(ctx, soft(eye, cap ? [-0.09, -0.92, -0.05, -1.03, 0.05, -1.04, 0.12, -0.95, 0.02, -0.96] : [0.06, -0.99, -0.04, -1.01, -0.1, -0.93, -0.09, -0.82, -0.04, -0.86, -0.02, -0.95], x, y, h, turn));
    ctx.closePath();
    const fine = eye.see(h, 14, 26);
    if (!fine) return;
    lash(ctx, x - turn * 0.13 * h, y - 0.5 * h, x + turn * 0.13 * h, y - 0.49 * h, 0.03 * h * fine);
    for (let k = 0; k < 4; k++) lash(ctx, x + (0.02 + k * 0.035) * h, y - 0.7 * h, x + (0.04 + k * 0.04) * h, y - 0.34 * h, 0.35 * eye.px * fine);
    ctx.rect(x + turn * h * 0.06 - 0.012 * h, y - 0.91 * h, 0.024 * h, 0.03 * h);
  });
}

// Hands on deck, half hidden behind the rail, one on his way up, and one who
// would rather fish.
function crew(ctx, { r, seed, nest }, pal, eye) {
  if (!eye.see(1.1, 5, 9)) return;
  const t = 0.12 + 0.12 * speck(seed, 31);
  if (nest) sailor(ctx, mix(-0.415, -0.012, t) * r, mix(-0.145, -1.23, t) * r, 1.1, { arm: [0.12, -0.36] }, pal, eye);
  [[-0.41, -0.135], [-0.17, -0.115], [0.06, -0.103], [0.3, -0.108], [0.49, -0.13]].forEach(([a, b], i) => {
    if (speck(seed + i, 21) < 0.2) return;
    const [out, up] = [speck(i, seed), speck(seed, i + 4)];
    sailor(ctx, (a + 0.04 * out) * r, b * r, 1.1, { arm: [0.36 - 0.2 * up, 0.32 - 0.75 * up * out], cap: up > 0.8, turn: speck(seed, i) < 0.5 ? -1 : 1, seed: seed + i }, pal, eye);
  });
}

// The water breaks at the bow, runs along the side and closes behind the stern.
function swash(ctx, { r, seed, birds, near: here }, pal, eye) {
  const [near, large] = [eye.see(r, 15, 60), eye.see(r, 40, 130)];
  // Foam laps at the hull in small bows, high at the stem.
  const [many, crest] = [132, 0.79];
  const long = (t) => mix(-0.64, 0.72, t) * r;
  const full = (t) => 1 - Math.abs(2 * t - 1) ** 3;
  const bows = (t, n) => Math.abs(Math.sin(Math.PI * n * (t + 0.02 * lull(t * 9, seed)))) ** 0.7;
  const hump = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));
  const top = along(many, (t) => [long(t), 0.2 * r - full(t) * (0.25 + 0.65 * bows(t, 19) * (0.7 + 0.8 * lull(t * 9, seed + 2))) - 1.5 * hump(t, crest, 0.05) - 0.5 * hump(t, 0.17, 0.05)]);
  const low = along(many, (t) => [long(1 - t), 0.2 * r + full(1 - t) * (1.75 + 0.7 * lull((1 - t) * 7, seed + 4) + 0.3 * lull((1 - t) * 26, seed + 5))]);
  froth(ctx, [...top, ...low], mix(0.5, 1, near), pal);
  ink(ctx, pal.ink, 0.7 * mix(0.5, 1, near), () => {
    contour(ctx, top, 0.62 * eye.pen);
    for (let k = 0; k < 58; k++) {
      const seen = eye.see(r, 20 + k, 50 + k);
      if (!seen) break;
      const [i, d] = [Math.floor(((k + speck(k, seed)) / 58) * many), 0.12 + 0.95 * speck(seed, k)];
      const [a, b] = [mix(top[2 * i], low[2 * (many - i)], d), mix(top[2 * i + 1], low[2 * (many - i) + 1], d)];
      const l = (0.25 + 0.6 * speck(k, 8)) * full(i / many);
      lash(ctx, a - l, b, a + l, b, 0.55 * eye.px * seen, k % 3 ? 0.3 : -0.2);
    }
    // The wave at the stem curls over and breaks into drops.
    const [cx, cy] = [long(crest) + 0.3, 0.2 * r - 0.6];
    for (let k = 0; k < 5; k++) swell(ctx, soft(eye, [-2.6 + 0.4 * k, 0.5, -1.4 + 0.2 * k, -0.5, 0, -1.15, 1.1, -0.95, 1.7, -0.2, 1.75, 0.5], cx, cy + 0.22 * k, 1 - 0.13 * k), 0.55 * eye.pen * (1 - 0.13 * k) * (k ? eye.see(r, 30, 60) : 1), { taper: 0.85 });
  });
  ink(ctx, white(pal), 0.9 * near, () => {
    const [cx, cy] = [long(crest) + 0.7, 0.2 * r - 1.3];
    for (let k = 0; k < 16; k++) {
      const [d, a, w] = [0.6 + 1.7 * speck(k, seed + 1), -0.2 - 1.7 * speck(k, 4), 0.05 + 0.08 * speck(seed + 1, k) ** 2];
      ctx.moveTo(cx + Math.cos(a) * d + w, cy + Math.sin(a) * d * 0.8);
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, w, 0, TAU);
    }
  });
  ink(ctx, pal.soft, 1, () => {
    // Its own waves, longer below the hull where they mirror it.
    for (let k = 0; k < 74; k++) {
      const seen = eye.see(r, 1.1 * k, 12 + 1.1 * k);
      if (!seen) break;
      const [t, d] = [speck(k * 3, seed), speck(seed, k * 5)];
      const [a, b] = [mix(-1.02, 1.12, t), 0.27 + 0.3 * d * d + 0.05 * Math.abs(t - 0.45)];
      if (!here(a * r, b * r, 5)) continue;
      const l = (0.03 + 0.07 * speck(k, 12)) * r * (1 - 0.5 * d) * mix(2, 1, large);
      lash(ctx, a * r - l, b * r, a * r + l, b * r, eye.px * mix(1.1, 0.55, d) * (k % 3 ? 0.7 : 1) * mix(0.6, 1, large) * seen, k % 4 ? 0.07 : -0.16);
    }
    for (let k = 0; k < 40; k++) {
      const seen = eye.see(r, 2 * k, 20 + 2 * k);
      if (!seen) break;
      const t = speck(k, seed + 7);
      const [a, b] = [-0.5 - 0.95 * t, 0.17 + (speck(seed + 7, k) - 0.5) * (0.1 + 0.26 * t)];
      const l = (0.04 + 0.08 * speck(k, 13)) * r;
      lash(ctx, a * r - l, b * r, a * r + l, b * r + 0.1, eye.px * mix(1, 0.5, t) * seen, 0.05);
    }
  });
  gulls(ctx, r, seed, birds, pal, eye);
}

// They follow every ship for what falls overboard.
function gulls(ctx, r, seed, [x, y, wide, high], pal, eye) {
  for (let i = 0; i < 4; i++) gull(ctx, (x + wide * speck(seed, i + 40) + 0.1 * i) * r, (y + high * speck(i + 40, seed)) * r, 0.7 + 0.25 * speck(i, 5), seed + i, pal, eye);
}

// A gull on the wing. `s` is how far one wing reaches.
export function gull(ctx, x, y, s, seed, pal, eye) {
  const near = eye.see(2 * s, 6, 11);
  if (!near) return;
  const [up, tilt, flip] = [0.35 + 0.5 * speck(seed, 1), 0.3 * (speck(seed, 2) - 0.5), speck(seed, 3) < 0.5 ? -1 : 1];
  const wing = (way) => soft(eye, [0, -0.06, way * 0.36, -up - 0.04, way * 0.72, -up * 0.9, way * 1.05, -up * 0.5 + tilt * way], x, y, s, flip);
  const under = (way) => soft(eye, [way * 1.05, -up * 0.5 + tilt * way, way * 0.7, -up * 0.72, way * 0.34, -up * 0.66, 0.06, 0.12], x, y, s, flip);
  const body = soft(eye, [-0.42, 0.1, -0.2, -0.02, 0.05, -0.08, 0.24, -0.1, 0.36, -0.03, 0.22, 0.05, 0, 0.13, -0.22, 0.12, -0.42, 0.1], x, y, s, flip);
  for (const way of [-1, 1]) solid(ctx, white(pal), [...wing(way), ...under(way)], near);
  solid(ctx, white(pal), body, near);
  ink(ctx, pal.ink, near, () => {
    const w = Math.min(0.8 * eye.px, 0.12 * s);
    for (const way of [-1, 1]) {
      swell(ctx, wing(way), w * 1.2, { taper: 0.5 });
      swell(ctx, under(way), w * 0.7, { taper: 0.4 });
      flick(ctx, ...put([way * 1.05, -up * 0.5 + tilt * way], x, y, s, flip), ...put([way * 0.72, -up * 0.84], x, y, s, flip), 0.16 * s, 0.05);
    }
    contour(ctx, body, w * 0.9);
  });
}
