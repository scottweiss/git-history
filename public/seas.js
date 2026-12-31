// The open sea, and what is out there: ships, a serpent, and a few things that one
// has to look for. Its pen strokes are used along the shores as well.

import { noise } from './noise.js';
import { down, flick, lash, speck, swell, trace } from './pen.js';
import { CELL, COLS, HIGH, ROWS, WIDE } from './world.js';

export const TAU = 2 * Math.PI;
export const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
export const mix = (a, b, t) => a + (b - a) * t;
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
// from the light. From afar it is the same all around.
export function contour(ctx, line, width, live = 1) {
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
    const w = (width / 2) * (1 + live * (0.42 * dark - 0.16 + 0.22 * lull(x / 1.7, y / 1.7)));
    ctx[i ? 'lineTo' : 'moveTo'](x + (dy / long) * w, y - (dx / long) * w);
    back.push(x - (dy / long) * w, y + (dx / long) * w);
  }
  for (let i = back.length - 2; i >= 0; i -= 2) ctx.lineTo(back[i], back[i + 1]);
  ctx.closePath();
}

// From afar an outline is a plain stroke of the pen, as thick all the way around.
function around(ctx, line, width, pal) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  trace(ctx, line);
  ctx.closePath();
  ctx.stroke();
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
      large.push([a, b]);
      if (near === 1) continue;
      ctx.moveTo(a - 6, b);
      ctx.quadraticCurveTo(a - 3.6, b - 3.2, a - 1.2, b);
      ctx.quadraticCurveTo(a + 1.2, b - 3.2, a + 3.6, b);
      ctx.moveTo(a - 1, b + 3);
      ctx.quadraticCurveTo(a + 1.2, b + 0.4, a + 3.4, b + 3);
    }
  }
  if (near < 1) ctx.stroke();
  ctx.globalAlpha = 1;
  if (!near) return;
  const free = room(labels, eye);
  ruffle(ctx, world, free, eye.see(12, 20, 44), pal, eye);
  chop(ctx, world, large, free, near, pal, eye);
  finds(ctx, world, labels, free, pal, eye);
}
const roll = noise('waves');
const box = (x, y, w, h) => {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
};
const offshore = (world, x, y) => world.offshore[clamp(Math.round(y / CELL), 0, ROWS - 1) * COLS + clamp(Math.round(x / CELL), 0, COLS - 1)];

// How free the water is at a spot, from 0 to 1. Nothing is drawn behind the title and
// the rose, and whoever is out there brings waves of his own.
function room({ list }, eye) {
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
    for (const [x, y] of large) wave(ctx, x, y, 1, 0.5 * near * free(x, y), 0, speck(x, y), eye);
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

// One small wave. The large ones keep the shape they have on the whole map: two
// crests, and a third one in front.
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
  if (kind === 0) {
    hump(-6, -1.2, 0, 3.2);
    hump(-1.2, 3.6, 0, 3.2);
    hump(-1, 3.4, 3, 2.6);
  } else if (kind === 1) {
    hump(-4, 1, 0, 2.8);
    hump(0.6, 4.6, 0.3, 2.2);
  } else if (kind === 2) hump(-3.4, 3.4, 0, 3.4);
  else {
    // Only a few flat strokes where there is less wind.
    for (let k = 0; k < kind - 1; k++) {
      const [a, l] = [(speck(k, luck) - 0.5) * 5 * s, (2.2 + 4 * speck(luck, k + 1)) * s];
      lash(ctx, x + a - l, y + k * 1.9 * s, x + a + l, y + k * 1.9 * s, w * 0.8, k % 2 ? 0.05 : -0.06);
    }
  }
}

export function serpent(ctx, { x, y, size: r }, pal, eye) {
  const s = { r, live: clamp((eye.zoom - 1.7) / 4), pen: 0.9 * eye.pen, near: (a, b, far) => eye.near(x + a, y + b, far) };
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

// A coil is an arch. A spot on it is told by how far along it is, from its left foot
// to the right one, and how far from its back to its belly.
function coil(at, a, b, k) {
  const spot = (u, v) => {
    const [ox, oy] = [cube(-a, -a, a, a, u), cube(0, -b * 1.3, -b * 1.3, 0, u)];
    const [ix, iy] = [cube(-a * 0.45, -a * 0.42, a * 0.42, a * 0.45, u), cube(0, -b * 0.72, -b * 0.72, 0, u)];
    return [at + mix(ox, ix, v), mix(oy, iy, v)];
  };
  return { at, a, b, spot, long: 2.5 * b, wide: 0.62 * a, belly: 0.76, seed: Math.round(k * 100) };
}

function loop(ctx, s, c, pal, eye) {
  const { at, a, b, spot } = c;
  const { live, pen } = s;
  // Its fin: spines all along the back, with skin between them.
  const spine = (i) => {
    const t = Math.PI * (i / 6);
    return [at - Math.cos(t) * a * 0.96, -Math.sin(t) * b * 0.96, at - Math.cos(t) * a * 1.2, -Math.sin(t) * b * 1.26];
  };
  const spines = [1, 2, 3, 4, 5].map(spine);
  const near = eye.see(0.3 * b, 6, 16);
  if (near) {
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
    solid(ctx, pal.card, [...skin, ...under(0.86, 0.14)], near);
    solid(ctx, pal.shade, [...skin.slice(72), ...under(0.86, 0.56)], near);
    ink(ctx, pal.ink, 0.8 * near, () => {
      contour(ctx, skin, 0.62 * eye.pen);
      const rays = eye.see(0.3 * b, 14, 34);
      for (let i = 0; i < 4 && rays; i++) {
        for (let k = 1; k < 8; k++) {
          const [px, py, qx, qy] = spine(i + 1 + k / 8);
          const [fx, fy] = spine(i + 1 + 0.5 + (k / 8 - 0.5) * 0.7);
          const deep = (0.94 - 0.66 * Math.sin((Math.PI * k) / 8) ** 0.7) * (k % 2 ? 0.75 : 1) * (0.7 + 0.3 * speck(k, i));
          swell(ctx, [fx, fy, mix(px, qx, deep * 0.6), mix(py, qy, deep * 0.6), mix(px, qx, deep), mix(py, qy, deep)], eye.px * mix(0.4, 0.75, i / 3) * rays, { taper: 0.8, from: 0.5 });
        }
      }
    });
  }
  ink(ctx, pal.ink, near, () => {
    for (const [ax, ay, tx, ty] of spines) flick(ctx, ax, ay, tx + (tx - ax) * 0.06, ty + (ty - ay) * 0.06, Math.max(0.017 * b, 0.9 * pen), 0.09);
  });
  const many = 30;
  const [back, belly] = [along(many, (t) => spot(t, 0)), along(many, (t) => spot(1 - t, 1))];
  solid(ctx, pal.sheet, [...back, ...belly]);
  hide(ctx, s, c, pal, eye);
  if (live) ink(ctx, pal.ink, 1, () => {
    contour(ctx, back, pen, live);
    contour(ctx, belly, pen, live);
    // From afar one sees where it goes into the water.
    if (live < 1) for (const v of [0, 1]) contour(ctx, [...spot(v, 0), ...spot(v, 1)], pen * (1 - live), 0);
  });
  else around(ctx, [...back, ...belly], pen, pal);
  if (near === 1) return;
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 1 - near;
  ropes(ctx, spines, pen);
  ctx.globalAlpha = 1;
}

// From where to where it is at least so dark across a body.
function shady(dark, least) {
  const out = [];
  let [from, last] = [dark(0) >= least ? 0 : -1, dark(0)];
  for (let j = 1; j <= 16; j++) {
    const d = dark(j / 16);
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
  const near = eye.see(wide, 12, 26);
  if (!near) return;
  // How dark it is around a body at one place along it.
  const round = (u) => {
    const [[ax, ay], [bx, by]] = [spot(u, 0), spot(u, 1)];
    const side = ((ax - bx) * -0.52 + (ay - by) * -0.62) / (Math.hypot(ax - bx, ay - by) || 1);
    return (v) => clamp(0.56 - 0.64 * (side * Math.cos(Math.PI * v * turn) + 0.59 * Math.sin(Math.PI * v * turn)));
  };
  // Soft shade first.
  for (const least of [0.6, 0.74, 0.86]) {
    ink(ctx, pal.shade, 0.7 * near, () => {
      let last = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const parts = shady(round(u), least);
        parts.forEach(([a, b], n) => {
          if (!last[n]) return;
          const [w, [c, d]] = [(i - 1) / 48, last[n]];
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
    const gap = eye.gap(3.4) / long;
    for (let k = 1; k * gap < 1; k++) {
      const u = k * gap;
      const [px, py] = spot(u, 0.5);
      if (!here(px, py, wide)) continue;
      for (const [a, b] of shady(round(u), 0.5 + 0.22 * seen + 0.2 * speck(k * gap * 64, seed))) swell(ctx, along(5, (t) => spot(u, mix(a, b, t))), eye.px * mix(0.7, 0.5, seen), { taper: 0.8 });
    }
    // The plates of the belly.
    const plate = belly < 1 ? eye.see(1.9, 5, 10) : 0;
    if (plate) {
      swell(ctx, along(40, (t) => spot(t, belly)), 0.55 * eye.pen * plate, { taper: 0.3 });
      const many = Math.round(long / 1.9);
      for (let i = 1; i < many; i++) {
        const u = i / many;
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
    if (!seen) return;
    for (let i = 0; i < turns; i++) {
      const u0 = (i + 0.5) / turns;
      const [px, py] = spot(u0, 0.4);
      if (!here(px, py, wide)) continue;
      const dark = round(u0);
      for (let j = 0; j < rows; j++) {
        const [dv, luck] = [belly / rows / 2, speck(i + seed, j)];
        const v = (2 * j + 1 + (i % 2)) * dv;
        if (v + dv > belly + 0.001) continue;
        const d = dark(v);
        if (d < 0.05 + 0.3 * luck && luck < 0.9) continue;
        const [ax, ay] = spot(u0, v - dv * 0.94);
        const [bx, by] = spot(u0, v + dv * 0.94);
        const [tx, ty] = spot(u0 + 0.62 / turns, v);
        const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
        const w = (2 * eye.px * mix(0.35, 1.3, d) * seen) / (Math.hypot(tx - mx, ty - my) || 1);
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
  const { r, live, pen } = s;
  const spot = (u, v) => {
    const [bx, by] = [cube(-0.62, -0.6, -0.98, -0.86, u), cube(0, -0.4, -0.42, -0.76, u)];
    const [fx, fy] = [cube(-0.88, -0.86, -1.14, -1.06, u), cube(0, -0.3, -0.38, -0.64, u)];
    return [mix(bx, fx, v) * r, mix(by, fy, v) * r];
  };
  const at = (a, b) => [a * r, b * r];
  const near = eye.see(0.5 * r, 40, 90);
  mane(ctx, s, spot, near, pal, eye);
  // On the whole map it has a beak, and one can make out its jaws when one comes closer.
  const beak = [
    ...along(8, (t) => [cube(-0.86, -0.82, -1, -1.12, t), cube(-0.76, -0.9, -0.94, -0.82, t)]),
    ...along(6, (t) => [mix(-1.12, -1.34, t), mix(-0.82, -0.72, t)]).slice(2),
    ...along(5, (t) => [mix(-1.34, -1.18, t), mix(-0.72, -0.7, t)]).slice(2),
    ...along(4, (t) => [mix(-1.18, -1.3, t), mix(-0.7, -0.6, t)]).slice(2),
    ...along(6, (t) => [cube(-1.3, -1.16, -1.1, -1.06, t), cube(-0.6, -0.58, -0.6, -0.64, t)]).slice(2),
  ];
  const jaws = [
    -0.86, -0.76, -0.853, -0.81, -0.875, -0.853, -0.93, -0.887, -0.98, -0.895, -1.03, -0.884, -1.07, -0.876, -1.105, -0.853, -1.128, -0.822, -1.175, -0.8, -1.225, -0.783, -1.265, -0.778, -1.3, -0.776, -1.33, -0.753, -1.345, -0.722,
    -1.33, -0.705, -1.3, -0.708, -1.262, -0.714, -1.222, -0.703, -1.185, -0.692, -1.2, -0.672, -1.235, -0.647, -1.27, -0.624, -1.302, -0.604, -1.3, -0.586, -1.27, -0.576, -1.225, -0.573, -1.17, -0.579, -1.115, -0.594, -1.06, -0.64,
  ];
  const skull = soft(eye, beak.map((v, i) => mix(v, jaws[i], eye.see(0.5 * r, 24, 40))), 0, 0, r);
  const [back, front] = [along(40, (t) => spot(t, 0)), along(40, (t) => spot(1 - t, 1))];
  mouth(ctx, r, near, pal, eye);
  solid(ctx, pal.sheet, [...back, ...skull, ...front]);
  hide(ctx, s, { spot, long: 0.8 * r, wide: 0.22 * r, belly: 0.72, seed: 7 }, pal, eye);
  // The skull covers the end of the neck. It has smaller scales, and larger ones
  // along the jaw.
  solid(ctx, pal.sheet, skull, near);
  if (near) {
    const between = (top, low) => (u, v) => {
      const [[ax, ay], [bx, by]] = [down(top, u), down(low, u)];
      return [mix(ax, bx, v) * r, mix(ay, by, v) * r];
    };
    const brow = between([-1.34, -0.74, -1.3, -0.776, -1.225, -0.783, -1.128, -0.822, -1.105, -0.853, -1.03, -0.884, -0.96, -0.893, -0.89, -0.865, -0.855, -0.8], [-1.34, -0.72, -1.3, -0.728, -1.24, -0.722, -1.18, -0.705, -1.13, -0.69, -1.07, -0.69, -1.0, -0.7, -0.93, -0.72, -0.87, -0.745]);
    const jaw = between([-1.3, -0.604, -1.245, -0.64, -1.195, -0.678, -1.13, -0.69, -1.06, -0.69, -0.99, -0.69], [-1.3, -0.586, -1.225, -0.573, -1.17, -0.579, -1.115, -0.594, -1.07, -0.625, -1.01, -0.66]);
    hide(ctx, s, { spot: brow, long: 0.55 * r, wide: 0.14 * r, seed: 3, size: 0.95, turn: 0.78 }, pal, eye);
    hide(ctx, s, { spot: jaw, long: 0.33 * r, wide: 0.09 * r, seed: 5, size: 1.1, turn: 0.9 }, pal, eye);
  }
  if (live) ink(ctx, pal.ink, 1, () => {
    contour(ctx, back, pen, live);
    contour(ctx, skull, pen, live);
    contour(ctx, front, pen, live);
    if (live < 1) contour(ctx, [...spot(0, 1), ...spot(0, 0)], pen * (1 - live), 0);
  });
  else around(ctx, [...back, ...skull, ...front], pen, pal);
  face(ctx, s, at, near, pal, eye);
}

// Teeth and tongue, behind the lips.
function mouth(ctx, r, near, pal, eye) {
  if (!near) return;
  const at = (a, b) => [a * r, b * r];
  solid(ctx, pal.ink, [...at(-1.18, -0.692), ...at(-1.3, -0.712), ...at(-1.29, -0.7), ...at(-1.215, -0.68), ...at(-1.29, -0.615), ...at(-1.18, -0.66)], 0.8 * near);
  ink(ctx, pal.red, near, () => {
    swell(ctx, soft(eye, [-1.2, -0.672, -1.25, -0.668, -1.3, -0.652, -1.35, -0.66, -1.385, -0.682], 0, 0, r), 0.018 * r, { taper: 0.3 });
    flick(ctx, ...at(-1.375, -0.674), ...at(-1.425, -0.692), 0.013 * r, 0.12);
    flick(ctx, ...at(-1.375, -0.676), ...at(-1.4, -0.722), 0.012 * r, 0.12);
  });
  const teeth = [];
  for (const [a, l] of [[-1.325, 0.034], [-1.3, 0.022], [-1.277, 0.018], [-1.254, 0.018], [-1.232, 0.014]]) teeth.push([a, -0.712, l]);
  for (const [t, l] of [[0.06, -0.034], [0.26, -0.022], [0.44, -0.018], [0.62, -0.014]]) teeth.push([mix(-1.297, -1.2, t), mix(-0.602, -0.672, t), l]);
  const shape = ([a, b, l]) => [...at(a - 0.0085, b), ...at(a - 0.003, b + l), ...at(a + 0.0085, b)];
  for (const t of teeth) solid(ctx, white(pal), shape(t), near);
  ink(ctx, pal.ink, near, () => { for (const t of teeth) swell(ctx, shape(t), Math.max(0.55 * eye.px, 0.02), { taper: 0.2 }); });
}

// The fin behind its head, and the crest down its neck.
function mane(ctx, { r, live, pen }, spot, near, pal, eye) {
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
  if (near < 1) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = pen;
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    trace(ctx, put([-0.95, -0.88, -0.86, -1.04, -0.84, -0.84], 0, 0, r));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  const shape = put(fan, 0, 0, r);
  solid(ctx, pal.card, [...shape, root[0] * r, root[1] * r], near);
  solid(ctx, pal.shade, [...shape.slice(40), root[0] * r, root[1] * r], near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shape, 0.75 * pen, live);
    for (const [i, w] of [[1, 0.9], [2, 1.3], [3, 0.9], [4, 0.7]]) swell(ctx, soft(eye, [...root, mix(root[0], rays[i][0], 0.5) - 0.004, mix(root[1], rays[i][1], 0.5), ...rays[i]], 0, 0, r), w * pen, { taper: 0.8, from: 0.4 });
    const fine = eye.see(0.1 * r, 20, 44);
    for (let k = 1; k < 48 && fine; k++) {
      if (k % 10 === 0) continue;
      const to = 0.6 + 0.36 * speck(k, 6);
      swell(ctx, put([mix(root[0], fan[2 * k], 0.3), mix(root[1], fan[2 * k + 1], 0.3), mix(root[0], fan[2 * k], to), mix(root[1], fan[2 * k + 1], to)], 0, 0, r), 0.45 * eye.px * fine, { taper: 0.7 });
    }
  });
  // A crest of long spines runs down its neck.
  const many = 13;
  const tips = [];
  const crest = [...spot(0.96, 0)];
  for (let i = 0; i < many; i++) {
    const at = (k) => 0.95 - (0.87 * (i + k)) / many;
    const long = 0.16 + 0.1 * Math.sin((Math.PI * (i + 1)) / many) + (i % 2 ? 0 : 0.06);
    const tip = bend([...spot(at(0.1), 0), ...spot(at(0.45), -long * 0.6), ...spot(at(1.15) - 0.02, -long)], 5 * eye.px);
    crest.push(...tip.slice(2), ...bend([...spot(at(1.15) - 0.02, -long), ...spot(at(0.9), -long * 0.5), ...spot(at(1), -0.035)], 5 * eye.px).slice(2));
    tips.push(tip);
  }
  crest.push(...spot(0.06, 0));
  solid(ctx, pal.card, [...crest, ...along(12, (t) => spot(mix(0.06, 0.96, t), 0.05))], near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, crest, 0.62 * pen, live);
    for (const [i, tip] of tips.entries()) {
      swell(ctx, tip, eye.px * 0.9, { taper: 0.7, from: 0.5 });
      const fine = eye.see(0.1 * r, 26, 50);
      for (let k = 1; k < 5 && fine; k++) {
        const u = 0.95 - (0.87 * (i + 0.2 + 0.16 * k)) / many;
        lash(ctx, ...spot(u, -0.005), ...spot(u - 0.03, -0.1 + 0.014 * k), 0.4 * eye.px * fine, 0.1);
      }
    }
  });
}

// Its eye under a heavy brow, nostrils, cheeks and beard.
function face(ctx, { pen, r }, at, near, pal, eye) {
  if (near < 1) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = pen;
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    ctx.arc(-1.08 * r, -0.79 * r, r * 0.022, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  const line = (list) => soft(eye, list, 0, 0, r);
  const eyeball = line([-1.108, -0.79, -1.092, -0.808, -1.07, -0.809, -1.05, -0.793, -1.068, -0.777, -1.092, -0.776, -1.108, -0.79]);
  const gill = line([-1.035, -0.735, -0.985, -0.76, -0.93, -0.762, -0.955, -0.735, -0.915, -0.712, -0.95, -0.7, -0.925, -0.665, -0.965, -0.667, -0.975, -0.628, -1.01, -0.648, -1.045, -0.672]);
  const socket = line([-1.14, -0.795, -1.105, -0.823, -1.06, -0.832, -1.015, -0.815, -1.0, -0.785, -1.03, -0.76, -1.08, -0.753, -1.125, -0.768, -1.14, -0.795]);
  solid(ctx, pal.sheet, socket, near);
  solid(ctx, pal.card, gill, near);
  solid(ctx, white(pal), eyeball, near);
  const fine = eye.see(0.1 * r, 18, 40);
  const px = eye.px * fine;
  ink(ctx, pal.ink, near, () => {
    contour(ctx, gill, 0.75 * pen);
    contour(ctx, eyeball, 0.7 * pen);
    lash(ctx, ...at(-1.083, -0.809), ...at(-1.077, -0.775), 0.012 * r, 0.05);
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
  ink(ctx, white(pal), near, () => ctx.arc(-1.0855 * r, -0.7985 * r, 0.0035 * r, 0, TAU));
}

// The water around all this, and who else is there.
function churn(ctx, { r, near: here }, coils, pal, eye) {
  const near = eye.see(0.3 * r, 26, 60);
  const lines = [[-0.75, 0.05, 0.4], [-0.2, 0.06, 0.5], [0.45, 0.05, 0.4], [1, 0.05, 0.26], [0.1, 0.15, 0.5], [-0.6, 0.14, 0.3]];
  if (near < 1) {
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 0.9 * eye.pen;
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    for (const [a, b, w] of lines) {
      ctx.moveTo((a - w / 2) * r, b * r);
      ctx.quadraticCurveTo(a * r, (b + 0.05) * r, (a + w / 2) * r, b * r);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  ink(ctx, pal.soft, near, () => {
    for (const [a, b, w] of lines) swell(ctx, along(16, (t) => [(a - w / 2 + w * t) * r, (b + 0.1 * t * (1 - t)) * r]), 0.8 * eye.pen, { taper: 0.95, from: 0 });
    // What one sees of it in the water, all in short lines.
    for (let k = 0; k < 170; k++) {
      const [t, d] = [speck(k * 3, 11), speck(11, k * 5)];
      const [a, b] = [mix(-1.12, 1.24, t) * r, (0.035 + 0.24 * d * d) * r];
      if (!here(a, b, 4)) continue;
      const l = (0.8 + 2.6 * speck(k, 12)) * (1 - 0.4 * d);
      lash(ctx, a - l, b, a + l, b, eye.px * mix(1, 0.55, d), k % 4 ? 0.06 : -0.16);
    }
  });
  collar(ctx, -0.75 * r, 0, 0.13 * r, 1, pal, eye, { here });
  for (const { at, a, seed } of coils) for (const way of [-1, 1]) collar(ctx, at + way * 0.725 * a, 0, 0.275 * a, seed + way, pal, eye, { here });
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
export function collar(ctx, x, y, half, seed, pal, eye, { here = () => true, deep = 0.2, rings = 4 } = {}) {
  const near = eye.see(half, 5, 12);
  if (!near || !here(x, y, half * 3 + 4)) return;
  const lobes = Math.max(4, Math.round(half * 2));
  const many = lobes * 9;
  const at = (t, wide, far) => [x - Math.cos(Math.PI * t) * half * wide, y + Math.sin(Math.PI * t) * half * far * deep];
  const bows = (t) => Math.abs(Math.sin(Math.PI * lobes * (t + 0.06 * lull(t * 3, seed)))) ** 0.7;
  const size = Math.min(1, 0.22 + half * 0.2);
  const full = (t) => Math.sin(Math.PI * t) ** 0.4;
  const top = along(many, (t) => {
    const [a, b] = at(t, 1.2, 1);
    return [a, b - size * full(t) * (0.1 + 0.8 * bows(t) * (0.7 + 0.6 * lull(t * 4, seed + 1)))];
  });
  const low = along(many, (t) => {
    const [a, b] = at(1 - t, 1.32 + 0.2 * lull(t * 5, seed + 3), 1.5);
    return [a, b + size * full(t) * (0.5 + 0.5 * lull(t * 6, seed + 2))];
  });
  froth(ctx, [...top, ...low], near, pal);
  ink(ctx, pal.ink, 0.75 * near, () => {
    contour(ctx, top, 0.6 * eye.pen);
    for (let k = 0; k < lobes * 3; k++) {
      const [t, d] = [(k + speck(k, seed)) / lobes / 3, speck(seed, k)];
      const [[ax, ay], [bx, by]] = [at(t, 1.2, 1), at(t, 1.35, 1.5)];
      const l = size * (0.2 + 0.35 * speck(k, 8));
      lash(ctx, mix(ax, bx, d) - l, mix(ay, by, d) + 0.3 * d * size, mix(ax, bx, d) + l, mix(ay, by, d) + 0.3 * d * size, 0.55 * eye.px, k % 3 ? 0.32 : -0.2);
    }
  });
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
  ink(ctx, pal.ink, near, () => {
    contour(ctx, bird, w * 1.2);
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
  solid(ctx, pal.card, side, near);
  solid(ctx, pal.soft, side, 0.24 * near);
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

// A sail full of wind, between two heights. A spot on it is told by how far across
// it is and how far down.
function canvas(top, low, w, r) {
  return (u, v) => {
    const across = mix(bow(-0.62 * w, 0, 0.72 * w, u), bow(-0.7 * w, 0, 0.8 * w, u), v);
    const down = mix(bow(-0.62 * w, -0.2 * w, -0.7 * w, v), bow(0.72 * w, 1.3 * w, 0.8 * w, v), u);
    const flat = mix(mix(-0.62 * w, 0.72 * w, u), mix(-0.7 * w, 0.8 * w, u), v);
    return [(across + down - flat) * r, (mix(top, low, v) + 0.16 * u * (1 - u)) * r];
  };
}

// The side of the hull, from stern to bow and from the rail down to the keel.
function strakes(r) {
  return (s, v) => {
    const t = s < 0.5 ? 2 * s : 2 * s - 1;
    const [kx, ky] = s < 0.5 ? [bow(-0.78, -0.55, 0, t), bow(-0.22, 0.26, 0.26, t)] : [bow(0, 0.66, 0.86, t), bow(0.26, 0.26, -0.26, t)];
    return [mix(bow(-0.78, 0.3, 0.86, s), kx, v) * r, mix(bow(-0.22, 0.02, -0.26, s), ky, v) * r];
  };
}

export function ship(ctx, { x, y, size: r }, pal, eye) {
  const s = { r, seed: speck(x, y) * 900, live: clamp((eye.zoom - 1.7) / 4), pen: 0.8 * eye.pen, near: (a, b, far) => eye.near(x + a, y + b, far) };
  const sails = [canvas(-1.24, -0.76, 0.42, r), canvas(-0.72, -0.18, 0.58, r)];
  ctx.save();
  ctx.translate(x, y);
  mast(ctx, s, pal, eye);
  rigging(ctx, s, sails, pal, eye);
  sails.forEach((spot, i) => sail(ctx, s, spot, i, pal, eye));
  yards(ctx, s, sails, pal, eye);
  crew(ctx, s, pal, eye);
  castles(ctx, s, pal, eye);
  hull(ctx, s, pal, eye);
  prow(ctx, s, pal, eye);
  pennant(ctx, s, pal, eye);
  swash(ctx, s, pal, eye);
  ctx.restore();
}

function mast(ctx, { r, pen }, pal, eye) {
  spar(ctx, [0, -0.08 * r], [0, -1.35 * r], 0.68, 0.36, pen, pal, eye);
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

// Shrouds with ratlines to climb on, stays, and the ropes that hold the yards.
function rigging(ctx, { r }, [high, low], pal, eye) {
  const near = eye.see(r, 60, 120);
  if (!near) return;
  const at = (a, b) => [a * r, b * r];
  const lines = [];
  const feet = [[-0.5, -0.16], [-0.42, -0.145], [-0.34, -0.13], [-0.26, -0.12]];
  for (const [a, b] of feet) lines.push([...at(-0.012, -1.23), ...at(a, b)]);
  for (const [a, b] of [[0.62, -0.16], [0.7, -0.18]]) lines.push([...at(0.012, -1.23), ...at(a, b)]);
  lines.push([...at(0, -1.31), ...at(-0.76, -0.38)], [...at(0, -1.31), ...at(1.14, -0.49), 0.1], [...at(0, -0.74), ...at(0.98, -0.42), 0.1]);
  for (const [spot, top] of [[high, -1.31], [low, -0.79]]) {
    for (const u of [-0.06, 0.2, 0.8, 1.06]) lines.push([...spot(u, 0), ...at(0, top)]);
  }
  lines.push([...high(-0.06, 0), ...at(-0.74, -0.38), 0.9], [...low(-0.06, 0), ...at(-0.7, -0.36), 0.7]);
  lines.push([...low(0, 1), ...at(-0.52, -0.16), 0.3], [...low(1, 1), ...at(0.72, -0.2), 0.3], [...high(0, 1), ...low(0.02, 0)], [...high(1, 1), ...low(0.98, 0)]);
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.75 * near;
  ropes(ctx, lines, Math.max(0.49 * eye.px, 0.05));
  const rungs = eye.see(0.42, 2.4, 4.4);
  if (rungs) {
    const steps = [];
    for (let d = 0.05; d < 0.94; d += 0.021) {
      const side = ([a, b], t) => at(mix(a, -0.012, t), mix(b, -1.23, t));
      steps.push([...side(feet[0], d), ...side(feet[3], d), 0.03 + 0.05 * speck(d, 1)]);
    }
    ctx.globalAlpha = 0.6 * near * rungs;
    ropes(ctx, steps, 0.4 * eye.px);
  }
  ctx.globalAlpha = 1;
}

function sail(ctx, { r, seed, live, pen }, spot, i, pal, eye) {
  const many = 14;
  const edge = [...along(many, (t) => spot(t, 0)), ...along(many, (t) => spot(1, t)), ...along(many, (t) => spot(1 - t, 1)), ...along(many, (t) => spot(0, 1 - t))];
  solid(ctx, pal.card, edge);
  const wide = (i ? 0.84 : 0.6) * r;
  const [cloths, seams] = [i ? 8 : 6, eye.see(1.5, 7, 13)];
  // It is dark where it turns away from the light, and under its folds.
  const tone = eye.see(wide, 26, 60);
  for (let k = 0; k < 5 && tone; k++) {
    const from = 0.9 - 0.075 * k;
    solid(ctx, pal.shade, [...along(8, (t) => spot(1, t)), ...along(8, (t) => spot(Math.min(0.99, from + 0.14 * Math.sin(3 * t + i)), 1 - t))], tone * 0.42);
  }
  if (tone && i && speck(seed, 5) < 0.5) for (let c = 1; c < cloths; c += 2) solid(ctx, pal.shade, [...along(8, (t) => spot(c / cloths, t)), ...along(8, (t) => spot((c + 1) / cloths, 1 - t))], 0.85 * seams);
  ink(ctx, pal.ink, 0.62, () => {
    // Shade in lines that go around its belly.
    const gap = eye.gap(3.4) / (0.52 * r);
    const seen = eye.see(wide, 40, 90);
    if (seen) {
      for (let k = Math.ceil(0.03 / gap); k * gap < 0.99; k++) {
        const v = k * gap;
        const luck = speck(k * gap * 64, seed + i);
        const deep = (0.1 + 0.3 * luck + 0.16 * Math.sin(v * 5 + 1)) * seen;
        const line = along(7, (t) => spot(1 - deep * t, v));
        swell(ctx, line, 0.62 * eye.px, { taper: 0.9, from: 0.55 });
      }
      // Folds, where it hangs from the yard and where its corners are pulled.
      for (let k = 0; k < 26; k++) {
        const [u, l] = [(k + speck(k, seed)) / 26, (0.05 + 0.12 * speck(seed, k)) * seen];
        swell(ctx, along(4, (t) => spot(u + 0.03 * t * (speck(k, 2) - 0.3), 0.01 + l * t)), 0.7 * eye.px, { taper: 0.9, from: 0.5 });
      }
      for (const [u, v, way] of [[0, 1, 1], [1, 1, -1]]) {
        for (let k = 1; k < 6; k++) swell(ctx, along(5, (t) => spot(u + way * t * (0.06 + 0.06 * k), v - t * (0.32 - 0.05 * k))), 0.6 * eye.px * seen, { taper: 0.9, from: 0.5 });
      }
    }
    if (seams) for (let c = 1; c < cloths; c++) swell(ctx, along(12, (t) => spot(c / cloths, t)), 0.6 * eye.px * seams, { taper: 0.3 });
    // Two bands of short ropes, to make it smaller in a storm.
    const reef = eye.see(1.1, 8, 14);
    if (reef) {
      for (const v of [0.2, 0.36]) {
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
  if (i) charge(ctx, seed, spot, pal, eye);
  else patch(ctx, spot, pal, eye);
  if (live) ink(ctx, pal.ink, 1, () => contour(ctx, edge, pen, live));
  else around(ctx, edge, pen, pal);
}

// The sign on the large sail: a star, or a sun with a face.
function charge(ctx, seed, spot, pal, eye) {
  const near = eye.see(4, 16, 34);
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

function yards(ctx, { r, pen }, sails, pal, eye) {
  const grown = eye.see(0.6, 1.6, 5);
  if (!grown) return;
  sails.forEach((spot, i) => {
    const line = along(14, (t) => spot(mix(-0.09, 1.09, t), -0.012));
    const thick = 0.62 - 0.12 * (1 - i);
    ink(ctx, pal.card, grown, () => swell(ctx, line, thick, { taper: 0.5, from: 0 }));
    ink(ctx, pal.ink, grown, () => {
      swell(ctx, put(line, 0, -thick * 0.42, 1), 0.6 * pen, { taper: 0.4 });
      swell(ctx, put(line, 0, thick * 0.42, 1), 1.1 * pen, { taper: 0.4 });
      // Lashed to the sail all along.
      const tied = eye.see(0.6, 5, 9);
      if (tied) for (let k = 0; k < 17; k++) {
        const [ax, ay] = spot((k + 0.5) / 17, -0.012);
        lash(ctx, ax - 0.06, ay - thick * 0.5, ax + 0.06, ay + thick * 0.75, 0.5 * eye.px * tied, 0.2);
      }
    });
  });
  // The nest at the top of the mast.
  const near = eye.see(1.5, 6, 11);
  if (!near) return;
  const nest = put([-0.85, -0.95, 0.85, -0.95, 0.6, 0.15, -0.6, 0.15, -0.85, -0.95], 0, -1.24 * r, 1);
  sailor(ctx, -0.36, -1.24 * r - 0.3, 1.1, { arm: [0.42, -0.1], glass: true, turn: -1 }, pal, eye);
  solid(ctx, pal.card, nest, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, nest, 0.8 * eye.pen);
    for (const v of [-0.62, -0.25]) lash(ctx, -0.78 - v * 0.1, -1.24 * r + v, 0.78 + v * 0.1, -1.24 * r + v, 0.3 * eye.px);
    for (let k = -3; k <= 3; k++) lash(ctx, k * 0.24, -1.24 * r - 0.9, k * 0.18, -1.24 * r + 0.1, 0.3 * eye.px);
  });
}

function hull(ctx, { r, seed, live, pen, near }, pal, eye) {
  const spot = strakes(r);
  const edge = [...along(30, (t) => spot(t, 0)), ...along(40, (t) => spot(1 - t, 1))];
  const wood = eye.see(1.1, 3.4, 8);
  solid(ctx, pal.card, edge);
  solid(ctx, pal.soft, edge, mix(1, 0.3, wood));
  if (wood) {
    const rows = 7;
    solid(ctx, pal.shade, [...along(20, (t) => spot(t, 0.62 - 0.3 * t)), ...along(30, (t) => spot(1 - t, 1))], wood);
    ink(ctx, pal.ink, 0.8 * wood, () => {
      for (let i = 1; i < rows; i++) {
        const v = i / rows;
        swell(ctx, along(36, (t) => spot(mix(0.012, 0.988, t), v)), eye.px * mix(0.5, 0.85, wood), { taper: 0.4 });
      }
      // The wale, a stronger plank above the others.
      trace(ctx, [...along(30, (t) => spot(mix(0.02, 0.98, t), 2 / rows - 0.028)), ...along(30, (t) => spot(mix(0.98, 0.02, t), 2 / rows + 0.028))]);
      ctx.closePath();
      planks(ctx, spot, rows, seed, near, eye);
      // Shade gathers toward the bow and under the bilge.
      const gap = eye.gap(3.2) / (1.64 * r);
      for (let k = Math.ceil(0.05 / gap); k * gap < 0.97; k++) {
        const t = k * gap;
        const [px, py] = spot(t, 0.8);
        if (!near(px, py, 6)) continue;
        const deep = (0.1 + 0.34 * t + 0.26 * speck(t * 64, seed)) * (1 - 0.5 * speck(seed, t * 64) ** 3);
        swell(ctx, along(5, (q) => spot(t + 0.006 * q, 0.99 - deep * q)), eye.px * 0.62, { taper: 0.9, from: 0.5 });
      }
    });
  }
  if (live) ink(ctx, pal.ink, 1, () => contour(ctx, edge, pen, live));
  else around(ctx, edge, pen, pal);
  if (wood) {
    // The rail.
    const rail = [...along(26, (t) => { const [a, b] = spot(t, 0); return [a, b - 0.34]; }), ...along(26, (t) => { const [a, b] = spot(1 - t, 0); return [a, b + 0.14]; })];
    solid(ctx, pal.card, rail, wood);
    ink(ctx, pal.ink, wood, () => contour(ctx, [...rail, rail[0], rail[1]], 0.75 * pen));
  }
  (speck(seed, 5) < 0.5 ? shields : ports)(ctx, spot, seed, pal, eye);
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
    solid(ctx, pal.ink, hole, 0.7 * near);
    ink(ctx, pal.ink, near, () => {
      const [a, b] = spot(s, 0.17);
      swell(ctx, along(12, (t) => [a + Math.cos(t * TAU) * 0.42, b + Math.sin(t * TAU) * 0.45]), 0.5 * eye.pen, { taper: 0.2 });
    });
  }
}

// The high stern with its cabin, and the lower deck at the bow.
function castles(ctx, { r, seed, pen }, pal, eye) {
  const near = eye.see(0.16 * r, 9, 20);
  if (!near) return;
  const at = (list) => put(list, 0, 0, r);
  const [stern, front] = [at([-0.845, -0.36, -0.47, -0.3, -0.45, -0.12, -0.74, -0.15, -0.845, -0.36]), at([0.55, -0.235, 0.905, -0.335, 0.83, -0.2, 0.57, -0.12, 0.55, -0.235])];
  sailor(ctx, -0.62 * r, -0.325 * r, 1.15, { arm: [0.42, 0.28], cap: true, seed: seed + 1 }, pal, eye);
  if (speck(seed, 8) < 0.5) washing(ctx, r, pal, eye);
  lantern(ctx, -0.835 * r, -0.36 * r, pal, eye);
  for (const [k, shape] of [stern, front].entries()) {
    solid(ctx, pal.card, shape, near);
    solid(ctx, pal.soft, shape, 0.16 * near);
    ink(ctx, pal.ink, near, () => {
      contour(ctx, shape, 0.9 * pen);
      const [ax, ay, bx, by] = shape;
      const boards = Math.round((bx - ax) / 0.55);
      for (let i = 1; i < boards; i++) {
        const t = i / boards;
        const [px, py] = [mix(ax, bx, t), mix(ay, by, t)];
        const [qx, qy] = [mix(shape[6], shape[4], t), mix(shape[7], shape[5], t)];
        swell(ctx, [px, py, qx, qy], 0.45 * eye.px * eye.see(0.55, 3, 7), { taper: 0.4 });
      }
      // The parapet: posts and a rail.
      const posts = eye.see(0.8, 4, 9);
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
function prow(ctx, { r, seed, pen }, pal, eye) {
  const long = eye.see(0.16 * r, 9, 14); // not before the deck it stands on
  if (long) spar(ctx, [0.76 * r, -0.275 * r], [1.16 * r, -0.5 * r], 0.5, 0.2, pen * long, pal, eye);
  const near = eye.see(0.13 * r, 9, 18);
  if (!near) return;
  const at = (a, b) => [a * r, b * r];
  const fine = eye.see(0.13 * r, 26, 50);
  (speck(seed, 5) < 0.5 ? dragon : swan)(ctx, r, at, near, fine, pen, pal, eye);
  ink(ctx, pal.ink, near, () => {
    // The anchor, made fast at the bow.
    const hook = eye.see(1.8, 12, 24);
    if (!hook) return;
    const [ax, ay] = at(0.71, -0.07);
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

function pennant(ctx, { r }, pal, eye) {
  const near = eye.see(0.8, 1.6, 4);
  if (near < 1) {
    ctx.strokeStyle = pal.red;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.quadraticCurveTo(r * 0.16, -r * 1.46, r * 0.34, -r * 1.36);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  const line = (side) => along(16, (t) => {
    const w = mix(0.62, 0.3, t) * side;
    return [bow(0, 0.16, 0.34, t) * r - w * 0.1 * Math.cos(t * 9), bow(-1.35, -1.46, -1.36, t) * r + w + 0.2 * near * Math.sin(t * 9) * t];
  });
  const [top, low] = [line(-1), line(1)];
  const back = [];
  for (let i = low.length - 2; i >= 0; i -= 2) back.push(low[i], low[i + 1]);
  const [tx, ty] = [top.at(-2), (top.at(-1) + low.at(-1)) / 2];
  const shape = [...top, tx + 0.9, top.at(-1) - 0.3, tx - 0.1, ty, tx + 0.8, low.at(-1) + 0.3, ...back, top[0], top[1]];
  solid(ctx, pal.red, shape, near);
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
export function sailor(ctx, x, y, h, { arm = [0.2, 0.4], cap = false, glass = false, turn = 1, seed = 0 }, pal, eye) {
  const near = eye.see(h, 5, 9);
  if (!near) return;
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
function crew(ctx, { r, seed }, pal, eye) {
  if (!eye.see(1.1, 5, 9)) return;
  const t = 0.12 + 0.12 * speck(seed, 31);
  sailor(ctx, mix(-0.415, -0.012, t) * r, mix(-0.145, -1.23, t) * r, 1.1, { arm: [0.12, -0.36], seed }, pal, eye);
  [[-0.41, -0.135], [-0.17, -0.115], [0.06, -0.103], [0.3, -0.108], [0.49, -0.13]].forEach(([a, b], i) => {
    if (speck(seed + i, 21) < 0.2) return;
    const [out, up] = [speck(i, seed), speck(seed, i + 4)];
    sailor(ctx, (a + 0.04 * out) * r, b * r, 1.1, { arm: [0.36 - 0.2 * up, 0.32 - 0.75 * up * out], cap: up > 0.8, turn: speck(seed, i) < 0.5 ? -1 : 1, seed: seed + i }, pal, eye);
  });
}

// By moonlight foam is what shines.
export const white = (pal) => (pal.paint === 'screen' ? pal.ink : pal.card);

// The water breaks at the bow, runs along the side and closes behind the stern.
function swash(ctx, { r, seed, near: here }, pal, eye) {
  const near = eye.see(r, 60, 130);
  if (near < 1) {
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 0.8 * eye.pen;
    ctx.globalAlpha = 1 - near;
    ctx.beginPath();
    for (const [a, b] of [[-0.6, 0.34], [0.2, 0.4], [0.9, 0.3]]) {
      ctx.moveTo((a - 0.25) * r, b * r);
      ctx.quadraticCurveTo(a * r, (b + 0.08) * r, (a + 0.25) * r, b * r);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!near) return;
  // Foam laps at the hull in small bows, high at the stem.
  const [many, crest] = [132, 0.79];
  const long = (t) => mix(-0.64, 0.72, t) * r;
  const full = (t) => 1 - Math.abs(2 * t - 1) ** 3;
  const bows = (t, n) => Math.abs(Math.sin(Math.PI * n * (t + 0.02 * lull(t * 9, seed)))) ** 0.7;
  const hump = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));
  const top = along(many, (t) => [long(t), 0.2 * r - full(t) * (0.25 + 0.65 * bows(t, 19) * (0.7 + 0.8 * lull(t * 9, seed + 2))) - 1.5 * hump(t, crest, 0.05) - 0.5 * hump(t, 0.17, 0.05)]);
  const low = along(many, (t) => [long(1 - t), 0.2 * r + full(1 - t) * (1.75 + 0.7 * lull((1 - t) * 7, seed + 4) + 0.3 * lull((1 - t) * 26, seed + 5))]);
  froth(ctx, [...top, ...low], near, pal);
  ink(ctx, pal.ink, 0.7 * near, () => {
    contour(ctx, top, 0.62 * eye.pen);
    for (let k = 0; k < 58; k++) {
      const [i, d] = [Math.floor(((k + speck(k, seed)) / 58) * many), 0.12 + 0.95 * speck(seed, k)];
      const [a, b] = [mix(top[2 * i], low[2 * (many - i)], d), mix(top[2 * i + 1], low[2 * (many - i) + 1], d)];
      const l = (0.25 + 0.6 * speck(k, 8)) * full(i / many);
      lash(ctx, a - l, b, a + l, b, 0.55 * eye.px, k % 3 ? 0.3 : -0.2);
    }
    // The wave at the stem curls over and breaks into drops.
    const [cx, cy] = [long(crest) + 0.3, 0.2 * r - 0.6];
    for (let k = 0; k < 5; k++) swell(ctx, soft(eye, [-2.6 + 0.4 * k, 0.5, -1.4 + 0.2 * k, -0.5, 0, -1.15, 1.1, -0.95, 1.7, -0.2, 1.75, 0.5], cx, cy + 0.22 * k, 1 - 0.13 * k), 0.55 * eye.pen * (1 - 0.13 * k), { taper: 0.85 });
  });
  ink(ctx, white(pal), 0.9 * near, () => {
    const [cx, cy] = [long(crest) + 0.7, 0.2 * r - 1.3];
    for (let k = 0; k < 16; k++) {
      const [d, a, w] = [0.6 + 1.7 * speck(k, seed + 1), -0.2 - 1.7 * speck(k, 4), 0.05 + 0.08 * speck(seed + 1, k) ** 2];
      ctx.moveTo(cx + Math.cos(a) * d + w, cy + Math.sin(a) * d * 0.8);
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, w, 0, TAU);
    }
  });
  ink(ctx, pal.soft, near, () => {
    // Its own waves, longer below the hull where they mirror it.
    for (let k = 0; k < 74; k++) {
      const [t, d] = [speck(k * 3, seed), speck(seed, k * 5)];
      const [a, b] = [mix(-1.02, 1.12, t), 0.27 + 0.3 * d * d + 0.05 * Math.abs(t - 0.45)];
      if (!here(a * r, b * r, 5)) continue;
      const l = (0.03 + 0.07 * speck(k, 12)) * r * (1 - 0.5 * d);
      lash(ctx, a * r - l, b * r, a * r + l, b * r, eye.px * mix(1.1, 0.55, d) * (k % 3 ? 0.7 : 1), k % 4 ? 0.07 : -0.16);
    }
    for (let k = 0; k < 40; k++) {
      const t = speck(k, seed + 7);
      const [a, b] = [-0.5 - 0.95 * t, 0.17 + (speck(seed + 7, k) - 0.5) * (0.1 + 0.26 * t)];
      const l = (0.04 + 0.08 * speck(k, 13)) * r;
      lash(ctx, a * r - l, b * r, a * r + l, b * r + 0.1, eye.px * mix(1, 0.5, t), 0.05);
    }
  });
  gulls(ctx, r, seed, pal, eye);
}

// They follow every ship for what falls overboard.
function gulls(ctx, r, seed, pal, eye) {
  for (let i = 0; i < 4; i++) gull(ctx, (-1.4 + 0.3 * speck(seed, i + 40) + 0.1 * i) * r, (-1.15 + 0.62 * speck(i + 40, seed)) * r, 0.7 + 0.25 * speck(i, 5), seed + i, pal, eye);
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

// What else there is at sea: in large squares of water, and rarely. Each square has
// its size, how often there is something in it, and how large that may be.
const SQUARES = [
  [92, 0.42, 9, (luck) => [whale, smack, whale, arms][Math.floor(luck * 4)]],
  [31, 0.2, 3, (luck) => [dolphins, flock, turtle, raft, dolphins][Math.floor(luck * 5)]],
  [11.5, 0.12, 0.8, (luck) => [fish, barrel, fish, bottle, afloat][Math.floor(luck * 5)]],
];

function finds(ctx, world, labels, free, pal, eye) {
  const { left, top, right, low } = eye.box;
  const names = labels.list.filter((l) => l.type === 'sea').map(({ x, y, text, size, w = 0.42 * size * text.length }) => [x, y, w / 2, size / 2]);
  SQUARES.forEach(([size, often, r, kind], n) => {
    if (!eye.see(r, 4, 5)) return;
    // Nobody swims behind a name. The smaller they are, the later one sees them, and
    // the less of the sea it covers by then.
    const part = 1.35 * Math.max(2, 7 / r) ** -0.74;
    const named = (x, y) => names.some(([a, b, w, h]) => Math.abs(x - a) < w * part + 1.7 * r && Math.abs(y - b) < h * part + 1.2 * r);
    for (let j = Math.floor(top / size) - 1; j * size < low + size; j++) {
      for (let i = Math.floor(left / size) - 1; i * size < right + size; i++) {
        const luck = speck(i * 3.1 + n, j * 5.3 + n * 7);
        const [x, y] = [(i + 0.2 + 0.6 * speck(j, i + n)) * size, (j + 0.2 + 0.6 * speck(i + n, j)) * size];
        if (luck > often || !eye.near(x, y, r * 2.4 + 2) || free(x, y, r * 2) < 1 || named(x, y) || x < 60 || y < 60 || x > WIDE - 60 || y > HIGH - 60 || offshore(world, x, y) < 12 + r * 2) continue;
        kind(luck / often)(ctx, x, y, luck * 9000, speck(j, i) < 0.5 ? -1 : 1, pal, eye);
      }
    }
  });
}

function whale(ctx, x, y, seed, turn, pal, eye) {
  const s = mix(5.4, 8, speck(seed, 1));
  const near = eye.see(2 * s, 14, 30);
  if (!near) return;
  const outline = [-1.02, 0.06, -0.72, -0.07, -0.42, -0.18, -0.34, -0.205, -0.385, -0.3, -0.26, -0.235, -0.1, -0.265, 0.2, -0.3, 0.48, -0.31, 0.6, -0.325, 0.68, -0.29, 0.86, -0.17, 0.97, 0.06];
  const back = soft(eye, outline, x, y, s, turn);
  const tail = soft(eye, [-1.36, 0.05, -1.4, -0.12, -1.41, -0.26, -1.55, -0.38, -1.74, -0.36, -1.62, -0.44, -1.46, -0.43, -1.375, -0.35, -1.27, -0.46, -1.13, -0.5, -1.05, -0.42, -1.22, -0.36, -1.32, -0.25, -1.28, -0.1, -1.2, 0.05], x, y, s, turn);
  const top = (u) => y - s * (0.31 * Math.sin(Math.PI * clamp(0.08 + 0.86 * u ** 1.15)) ** 0.8 - 0.02);
  const spot = (u, v) => [x + turn * s * mix(-0.98, 0.95, u), mix(top(u), y + 0.05 * s, v)];
  for (const shape of [back, tail]) solid(ctx, pal.sheet, shape, near);
  solid(ctx, pal.shade, [...along(16, (t) => spot(t, 0.6)), ...along(4, (t) => spot(1 - t, 1))], near);
  solid(ctx, pal.shade, tail.slice(Math.round(tail.length / 4) * 2), near);
  ink(ctx, pal.ink, 0.85 * near, () => {
    contour(ctx, back, 0.95 * eye.pen);
    contour(ctx, tail, 0.95 * eye.pen);
    // Shade in long lines from head to tail, more of them near the water.
    const gap = eye.gap(3.2) / (0.34 * s);
    for (let v = Math.ceil(0.3 / gap) * gap; v < 0.98; v += gap) {
      for (let k = 0; k < 5; k++) {
        const luck = speck(v * 64 + k, seed);
        if (luck > 0.15 + 0.85 * v) continue;
        const from = (k + 0.5 * luck) / 5;
        const to = Math.min(0.98, from + (0.08 + 0.2 * speck(seed, v * 64 + k)) * (0.4 + v));
        swell(ctx, along(8, (t) => spot(mix(from, to, t), v)), 0.6 * eye.px, { taper: 0.9 });
      }
    }
    const fine = eye.see(0.3 * s, 14, 28);
    if (!fine) return;
    // The eye, the mouth, and what has settled on its head.
    const at = (a, b) => [x + turn * a * s, y + b * s];
    swell(ctx, soft(eye, [0.96, -0.03, 0.8, -0.075, 0.62, -0.03, 0.55, 0.03], x, y, s, turn), 0.7 * eye.pen * fine, { taper: 0.8 });
    lash(ctx, ...at(0.52, -0.045), ...at(0.565, -0.05), 0.016 * s * fine, 0.3);
    lash(ctx, ...at(0.505, -0.066), ...at(0.58, -0.075), 0.5 * eye.pen * fine, turn * 0.25);
    for (let k = 0; k < 9; k++) {
      const [a, b] = at(0.62 + 0.24 * speck(k, seed), -0.13 - 0.1 * speck(seed, k));
      const w = (0.008 + 0.008 * speck(k, 3)) * s;
      swell(ctx, along(8, (t) => [a + Math.cos(t * TAU) * w, b + Math.sin(t * TAU) * w]), 0.5 * eye.px * fine, { taper: 0 });
    }
    for (let k = 0; k < 7; k++) swell(ctx, soft(eye, [mix(-1.35, -1.28, k / 6), -0.3 + 0.02 * k, mix(-1.5, -1.24, k / 6), -0.37, mix(-1.62, -1.12, k / 6), -0.39 - 0.04 * speck(k, 4)], x, y, s, turn), 0.5 * eye.px * fine, { taper: 0.9 });
  });
  blow(ctx, x + turn * 0.6 * s, y - 0.32 * s, 0.6 * s, seed, near, pal, eye);
  collar(ctx, x - turn * 0.02 * s, y, 0.82 * s, seed, pal, eye, { deep: 0.05 });
  collar(ctx, x - turn * 1.29 * s, y, 0.1 * s, seed + 1, pal, eye);
}

// Its breath: water that shoots up and falls to both sides.
function blow(ctx, x, y, h, seed, near, pal, eye) {
  const jets = [];
  for (let k = 0; k < 9; k++) {
    const [way, up, out] = [k % 2 ? 1 : -1, h * (0.7 + 0.5 * speck(k, seed)), h * (0.08 + 0.42 * speck(seed, k))];
    jets.push([x, y, x + way * out * 0.35, y - up * 0.8, x + way * out * 0.8, y - up, x + way * out * 1.2, y - up * (0.86 - 0.3 * speck(k, 5))]);
  }
  ink(ctx, white(pal), 0.8 * near, () => { for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.09 * h, { taper: 0.6 }); });
  ink(ctx, pal.ink, 0.7 * near, () => {
    for (const j of jets) swell(ctx, bend(j, 6 * eye.px), 0.6 * eye.pen, { taper: 0.9 });
    for (let k = 0; k < 12; k++) {
      const [a, b] = [x + (speck(k, seed + 3) - 0.5) * 1.3 * h, y - (0.45 + 0.75 * speck(seed + 3, k)) * h];
      lash(ctx, a, b, a + 0.01 * h, b + 0.06 * h, 0.014 * h);
    }
  });
}

// Arms, and nobody knows what they belong to.
function arms(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(9, 14, 30);
  if (!near) return;
  const all = [
    [[-3.4, 0.2, -3.7, -2.2, -2.6, -4.6, -2.9, -6.6, -4.4, -7, -4.9, -5.9, -4.2, -5.3, -3.7, -5.8], 0.85],
    [[3, 0.2, 3.7, -1.9, 2.8, -3.8, 3.6, -5.6, 5.1, -5.7, 5.3, -4.6, 4.5, -4.4], 0.75],
    [[0, 0.2, -0.5, -3.2, 0.9, -5.6, 0.4, -8.4, 1.4, -9.8, 2.6, -9.2, 2.3, -8.2, 1.7, -8.6], 1.05],
    [[5.8, 0.2, 6.2, -1.1, 7.2, -1.7, 7.8, -1, 7.3, -0.5], 0.45],
  ];
  for (const [list, thick] of all) {
    const line = soft(eye, list, x, y, 1, turn);
    const n = line.length / 2 - 1;
    const edge = (way) => along(n, (t) => {
      const i = Math.round(t * n);
      const [a, b] = [Math.max(0, i - 1), Math.min(n, i + 1)];
      const [dx, dy] = [line[2 * b] - line[2 * a], line[2 * b + 1] - line[2 * a + 1]];
      const w = (way * thick * (1 - 0.97 * t ** 0.9)) / (Math.hypot(dx, dy) || 1);
      return [line[2 * i] + dy * w, line[2 * i + 1] - dx * w];
    });
    const [left, right] = [edge(-1), edge(1)];
    const back = [];
    for (let i = right.length - 2; i >= 0; i -= 2) back.push(right[i], right[i + 1]);
    solid(ctx, pal.sheet, [...left, ...back], near);
    const spot = (t, v) => { const [[ax, ay], [bx, by]] = [down(left, t), down(right, t)]; return [mix(ax, bx, v), mix(ay, by, v)]; };
    ink(ctx, pal.ink, 0.85 * near, () => {
      contour(ctx, left, 0.8 * eye.pen);
      contour(ctx, back, 0.8 * eye.pen);
      const long = 1.15 * thick * 11;
      const gap = eye.gap(3.4) / long;
      for (let t = gap; t < 0.93; t += gap) swell(ctx, along(4, (q) => spot(t + 0.01 * Math.sin(Math.PI * q), mix(0.98, 0.5 + 0.25 * speck(t * 64, seed), q))), 0.55 * eye.px, { taper: 0.8, from: 0.4 });
      const cups = eye.see(0.5 * thick, 5, 10);
      for (let k = 0; k < 16 && cups; k++) {
        const t = 0.12 + (0.8 * k) / 16;
        const [a, b] = spot(t, 0.2 + 0.06 * (k % 2));
        const w = 0.2 * thick * (1 - 0.8 * t) * cups;
        for (const o of [1, 0.45]) swell(ctx, along(9, (q) => [a + Math.cos(q * TAU) * w * o, b + Math.sin(q * TAU) * w * o]), 0.6 * eye.px, { taper: 0 });
      }
    });
    collar(ctx, x + turn * list[0], y, thick * 1.1, seed + thick, pal, eye);
  }
}

// A fishing boat with a patched sail and a net over its side.
function smack(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(5, 12, 24);
  if (!near) return;
  const at = (list) => put(list, x, y, 1, turn);
  const canvas = soft(eye, [0.1, -5, 0.9, -3.6, 1.5, -2.2, 1.75, -0.9, 0.6, -0.75, -0.9, -0.95, -1.75, -1.35, -0.9, -2.9, 0.1, -5], x, y, 1, turn);
  spar(ctx, at([0.25, 0]), at([0.05, -4.6]), 0.24, 0.14, 0.8 * eye.pen, pal, eye);
  solid(ctx, pal.card, canvas, near);
  solid(ctx, pal.shade, soft(eye, [0.1, -5, 0.9, -3.6, 1.5, -2.2, 1.75, -0.9, 1, -0.8, 0.9, -2.2, 0.1, -5], x, y, 1, turn), near);
  ink(ctx, pal.ink, 0.9 * near, () => {
    contour(ctx, canvas, 0.8 * eye.pen);
    swell(ctx, at([0.4, -5.4, -2, -0.95]), 0.16, { taper: 0.4 });
    for (const t of [0.2, 0.4, 0.6, 0.8]) swell(ctx, soft(eye, [mix(0.1, -1.75, t), mix(-5, -1.35, t), mix(0.9, 0.2, t), mix(-3.4, -1.5, t), mix(1.7, 0.6, t), mix(-1.2, -0.78, t)], x, y, 1, turn), 0.5 * eye.px * eye.see(1, 5, 10), { taper: 0.4 });
  });
  sailor(ctx, x - turn * 1.45, y + 0.12, 1.1, { arm: [0.38, 0.16], turn, cap: true }, pal, eye);
  sailor(ctx, x + turn * 1.3, y + 0.12, 1.1, { arm: [0.45, 0.3], turn }, pal, eye);
  boat(ctx, x, y, 2.35, turn, near, pal, eye);
  // The net, held up by corks.
  const net = eye.see(2, 16, 30);
  if (!net) return;
  ink(ctx, pal.ink, 0.7 * net, () => {
    for (let k = 0; k < 5; k++) lash(ctx, ...at([1.6 + 0.12 * k, -0.45]), ...at([2.1 + 0.5 * k, 0.5]), 0.45 * eye.px, 0.12);
    for (let k = 1; k < 5; k++) swell(ctx, soft(eye, [1.62 + 0.08 * k, -0.45 + 0.18 * k, 2 + 0.16 * k, -0.4 + 0.2 * k, 2.3 + 0.36 * k, -0.2 + 0.18 * k], x, y, 1, turn), 0.4 * eye.px);
    for (let k = 0; k < 9; k++) {
      const [a, b] = at([2 + 0.42 * k, 0.55 + 0.35 * Math.sin(k * 0.5)]);
      ctx.moveTo(a + 0.11, b);
      ctx.ellipse(a, b, 0.11, 0.08, 0, 0, TAU);
    }
  });
}

const turned = (list, a) => list.map((v, i) => (i % 2 ? list[i - 1] * Math.sin(a) + v * Math.cos(a) : v * Math.cos(a) - list[i + 1] * Math.sin(a)));

// Three of them in a row: one comes up, one flies, one goes down.
function dolphins(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(2.5, 9, 18);
  if (!near) return;
  const outline = [
    0.52, 0.1, 0.45, 0.02, 0.36, -0.075, 0.2, -0.17, 0.06, -0.21, -0.03, -0.28, -0.1, -0.33, -0.085, -0.2, -0.25, -0.14, -0.41, 0,
    -0.58, -0.02, -0.5, 0.07, -0.51, 0.2, -0.4, 0.075, -0.2, -0.02, 0, -0.055, 0.09, -0.045, 0.05, 0.09, 0.17, -0.03, 0.3, 0.02,
    0.42, 0.09, 0.52, 0.1,
  ];
  for (let i = 0; i < 3; i++) {
    const s = 2.3 + 0.5 * speck(seed, i);
    const [a, b, lean] = [x + turn * (i - 1) * 2.5, y + (i - 1) * 0.7 - 0.9, [-0.55, 0.05, 0.6][i]];
    collar(ctx, a - turn * [0.2, 0.9, -0.8][i], b + 1.15, [0.5, 0.3, 0.42][i], seed + i, pal, eye);
    const shape = soft(eye, turned(outline, lean), a, b, s, turn);
    solid(ctx, pal.sheet, shape, near);
    ink(ctx, pal.ink, 0.9 * near, () => {
      contour(ctx, shape, Math.min(0.9 * eye.pen, 0.05 * s));
      const fine = eye.see(0.2 * s, 6, 12);
      if (!fine) return;
      for (let k = 0; k < 14; k++) {
        const t = k / 13;
        lash(ctx, ...put(turned([mix(0.34, -0.36, t), -0.02 - 0.09 * Math.sin(Math.PI * (0.15 + 0.7 * t)), mix(0.28, -0.4, t), 0.02 - 0.075 * Math.sin(Math.PI * (0.15 + 0.7 * t))], lean), a, b, s, turn), 0.5 * eye.px * fine);
      }
      const [ex, ey] = put(turned([0.33, -0.015], lean), a, b, s, turn);
      ctx.moveTo(ex + 0.013 * s, ey);
      ctx.arc(ex, ey, 0.013 * s, 0, TAU);
      swell(ctx, soft(eye, turned([0.52, 0.09, 0.44, 0.055, 0.37, 0.05], lean), a, b, s, turn), 0.5 * eye.px * fine);
    });
  }
}

function flock(ctx, x, y, seed, turn, pal, eye) {
  for (let i = 0; i < 6; i++) {
    const a = x + turn * (1.5 * i - 3) + 1.4 * speck(seed, i);
    if (i % 3 === 2) afloat(ctx, a, y + 1.2 + speck(i, seed), seed + i, turn, pal, eye);
    else gull(ctx, a, y - 1 - 1.6 * Math.abs(i - 2) + 1.2 * speck(i, seed), 0.55 + 0.15 * speck(i, 7), seed + i, pal, eye);
  }
}

// A gull that rests on the water.
function afloat(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.8, 6, 11);
  if (!near) return;
  const bird = soft(eye, [0.5, -0.5, 0.36, -0.6, 0.2, -0.55, 0.17, -0.38, 0.02, -0.26, -0.3, -0.24, -0.72, -0.34, -0.5, -0.08, -0.2, 0.04, 0.2, 0.04, 0.42, -0.1, 0.4, -0.34, 0.5, -0.44, 0.5, -0.5], x, y, 0.62, turn);
  solid(ctx, white(pal), bird, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, bird, Math.min(0.8 * eye.px, 0.06));
    flick(ctx, x + turn * 0.29, y - 0.3, x + turn * 0.42, y - 0.26, 0.05);
    trace(ctx, soft(eye, [0.08, -0.2, -0.3, -0.2, -0.76, -0.33, -0.35, -0.07, 0.08, -0.2], x, y, 0.62, turn));
    ctx.closePath();
    ctx.rect(x + turn * 0.2, y - 0.33, 0.03, 0.03);
  });
  collar(ctx, x - turn * 0.05, y + 0.02, 0.3, seed, pal, eye);
}

function turtle(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(1.6, 9, 17);
  if (!near) return;
  const shell = soft(eye, [-0.92, 0.08, -0.72, -0.24, -0.3, -0.46, 0.16, -0.46, 0.56, -0.22, 0.7, 0.08], x, y, 1, turn);
  const skin = [[0.62, -0.02, 0.78, -0.26, 1.04, -0.34, 1.16, -0.2, 1.02, -0.06, 0.7, 0.1], [0.36, 0.02, 0.62, 0.22, 0.5, 0.42, 0.24, 0.34, 0.1, 0.08], [-0.74, 0.02, -0.98, 0.14, -0.94, 0.26, -0.66, 0.14]];
  for (const part of skin) solid(ctx, pal.card, soft(eye, part, x, y, 1, turn), near);
  ink(ctx, pal.ink, near, () => { for (const part of skin) contour(ctx, soft(eye, part, x, y, 1, turn), 0.7 * eye.pen); });
  solid(ctx, pal.sheet, shell, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shell, 0.85 * eye.pen);
    const fine = eye.see(0.4, 6, 12);
    for (const part of [[-0.8, 0.02, -0.3, -0.1, 0.2, -0.1, 0.62, 0], [-0.36, -0.44, -0.42, -0.24, -0.34, -0.1], [0.14, -0.46, 0.16, -0.26, 0.1, -0.1], [-0.42, -0.24, -0.7, -0.22], [0.16, -0.26, 0.5, -0.24], [-0.34, -0.1, -0.4, 0.06], [0.1, -0.1, 0.14, 0.06]]) swell(ctx, soft(eye, part, x, y, 1, turn), 0.55 * eye.pen * fine, { taper: 0.6 });
    if (fine) ctx.rect(x + turn * 0.98, y - 0.23, 0.045, 0.045);
  });
  collar(ctx, x - turn * 0.1, y + 0.06, 0.7, seed, pal, eye, { deep: 0.1 });
}

// Someone who will be found. Or so he hopes.
function raft(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(2.6, 11, 20);
  if (!near) return;
  const at = (list) => put(list, x, y, 1, turn);
  collar(ctx, x, y + 0.2, 1.4, seed, pal, eye, { deep: 0.12 });
  for (let k = 0; k < 5; k++) {
    const log = at([-1.3 + 0.13 * k, -0.34 + 0.12 * k, 1.12 + 0.13 * k + 0.1 * speck(k, seed), -0.36 + 0.12 * k, 1.14 + 0.13 * k, -0.22 + 0.12 * k, -1.32 + 0.13 * k, -0.2 + 0.12 * k, -1.3 + 0.13 * k, -0.34 + 0.12 * k]);
    solid(ctx, pal.card, log, near);
    ink(ctx, pal.ink, near, () => contour(ctx, log, 0.7 * eye.pen));
  }
  const shirt = soft(eye, [-0.72, -2.5, -0.3, -2.62, 0.12, -2.44, 0.42, -2.52, 0.36, -1.98, 0.02, -1.92, -0.36, -2.06, -0.72, -1.96, -0.72, -2.5], x, y, 1, turn);
  solid(ctx, pal.card, shirt, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shirt, 0.7 * eye.pen);
    swell(ctx, at([-0.72, -0.1, -0.74, -2.62]), 0.11, { taper: 0.2 });
    for (const a of [-0.9, 0.9]) swell(ctx, at([a - 0.12, -0.36, a + 0.42, 0.26]), 0.09, { taper: 0.2 });
  });
  sailor(ctx, x + turn * 0.35, y - 0.02, 1.1, { arm: [0.2, -0.42], turn }, pal, eye);
}

function fish(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.9, 8, 15);
  if (!near) return;
  const lean = mix(-0.6, 0.6, speck(seed, 3));
  const outline = [0.5, 0.02, 0.36, -0.1, 0.14, -0.17, 0.02, -0.26, -0.1, -0.15, -0.34, -0.05, -0.54, -0.18, -0.47, 0, -0.54, 0.16, -0.34, 0.05, -0.08, 0.1, 0.02, 0.18, 0.1, 0.1, 0.34, 0.08, 0.5, 0.02];
  const shape = soft(eye, turned(outline, lean), x, y - 0.65, 0.9, turn);
  solid(ctx, pal.card, shape, near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, shape, Math.min(0.8 * eye.pen, 0.05));
    for (const [a, b, c, d] of [[0.28, -0.1, 0.27, 0.06], [0.1, -0.1, 0.04, 0.04], [-0.05, -0.08, -0.1, 0.03], [-0.2, -0.05, -0.24, 0.02]]) lash(ctx, ...put(turned([a, b, c, d], lean), x, y - 0.65, 0.9, turn), 0.5 * eye.px, 0.2);
    const [ex, ey] = put(turned([0.37, -0.02], lean), x, y - 0.65, 0.9, turn);
    ctx.moveTo(ex + 0.025, ey);
    ctx.arc(ex, ey, 0.025, 0, TAU);
  });
  collar(ctx, x - turn * 0.5, y, 0.26, seed, pal, eye);
}

function barrel(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(1.1, 8, 15);
  if (!near) return;
  const lean = 0.35 * (speck(seed, 4) - 0.3);
  const at = (list) => soft(eye, turned(list, lean), x, y - 0.1, 1, turn);
  const body = at([-0.55, 0.12, -0.6, -0.14, -0.5, -0.4, -0.2, -0.5, 0.16, -0.5, 0.42, -0.4]).concat(at([0.42, -0.4, 0.54, -0.16, 0.44, 0.14]));
  solid(ctx, pal.card, body, near);
  solid(ctx, pal.soft, body, 0.22 * near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, body, 0.85 * eye.pen);
    swell(ctx, at([0.42, -0.4, 0.32, -0.14, 0.4, 0.14]), 0.6 * eye.pen);
    for (const a of [-0.36, 0.14]) for (const o of [0, 0.1]) swell(ctx, at([a + o, -0.49 + 0.03 * o, a + o - 0.08, -0.16, a + o - 0.02, 0.14]), 0.6 * eye.pen, { taper: 0.2 });
    const fine = eye.see(0.2, 4, 8);
    for (const v of [-0.34, -0.2, -0.05]) swell(ctx, at([-0.56, v, -0.1, v - 0.03, 0.36, v]), 0.45 * eye.px * fine, { taper: 0.5 });
  });
  collar(ctx, x, y, 0.55, seed, pal, eye);
}

// With a letter in it.
function bottle(ctx, x, y, seed, turn, pal, eye) {
  const near = eye.see(0.8, 9, 16);
  if (!near) return;
  const lean = -0.5;
  const at = (list) => soft(eye, turned(list, lean), x, y - 0.12, 0.85, turn);
  const glass = at([-0.4, 0.13, -0.42, -0.1, -0.3, -0.15, 0.02, -0.15, 0.14, -0.06, 0.4, -0.055, 0.4, 0.055, 0.14, 0.06, 0.02, 0.15, -0.3, 0.15, -0.4, 0.13]);
  solid(ctx, pal.water, glass, 0.25 * near);
  solid(ctx, pal.card, at([-0.32, -0.07, 0.02, -0.08, 0.02, 0.05, -0.32, 0.06]), near);
  ink(ctx, pal.ink, near, () => {
    contour(ctx, glass, 0.75 * eye.pen);
    trace(ctx, at([0.4, -0.05, 0.5, -0.045, 0.5, 0.045, 0.4, 0.05]));
    ctx.closePath();
    for (const v of [-0.045, 0, 0.035]) swell(ctx, at([-0.27, v, -0.04, v]), 0.4 * eye.px);
  });
  collar(ctx, x - turn * 0.08, y + 0.06, 0.34, seed, pal, eye);
}
