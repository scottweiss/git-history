// The pen: lines that swell and taper like ink, and the small drawings a map
// is made of. Everything is drawn in map units.

import { dice } from './noise.js';

// Ink on parchment, or silver on black, as moon letters are.
export const PALETTES = {
  day: {
    road: '#7c4a26', river: '#7f9aa0', water: '#3f6470', sheet: '#e6d5b0', sea: [126, 142, 134], land: '#efe2c3', ink: '#3a2a1c', soft: '#6d5439', red: '#8c2f1e', blood: '#b3231a', dragon: '#8c3322',
    glow: [255, 146, 42], paint: 'multiply', wash: 0.74, card: '#f4e8cb', shade: 'rgba(84, 56, 26, 0.16)',
    houses: ['#2c5f94', '#c07a12', '#4c7a3a', '#86407f', '#1f7f7d', '#a8502a', '#5c5f8a', '#7d6a2d'], plain: '#8a7a64',
  },
  moon: {
    road: '#a98a63', river: '#3b617f', water: '#86b4d6', sheet: '#05070a', sea: [46, 72, 98], land: '#0a0f15', ink: '#a9bccd', soft: '#6b8093', red: '#d8a878', blood: '#ff5a47', dragon: '#b04330',
    glow: [255, 150, 60], paint: 'screen', wash: 0.6, card: '#0e151d', shade: 'rgba(150, 185, 215, 0.10)',
    houses: ['#5aa0e6', '#e8a53a', '#7fbf62', '#c47bd0', '#4cc3bd', '#e2835a', '#969ae0', '#c9b45f'], plain: '#8b95a0',
  },
};

// A stroke through some points, thickest in the middle.
export function stroke(ctx, line, width, { taper = 0.75, from = 0.25 } = {}) {
  const n = line.length / 2;
  if (n < 2) return;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    const dx = line[2 * b] - line[2 * a];
    const dy = line[2 * b + 1] - line[2 * a + 1];
    const long = Math.hypot(dx, dy) || 1;
    const t = i / (n - 1);
    const w = (width / 2) * (1 - taper + taper * Math.sin(Math.PI * (from + (1 - from) * t)));
    left.push(line[2 * i] - (dy / long) * w, line[2 * i + 1] + (dx / long) * w);
    right.push(line[2 * i] + (dy / long) * w, line[2 * i + 1] - (dx / long) * w);
  }
  ctx.beginPath();
  ctx.moveTo(left[0], left[1]);
  for (let i = 2; i < left.length; i += 2) ctx.lineTo(left[i], left[i + 1]);
  for (let i = right.length - 2; i >= 0; i -= 2) ctx.lineTo(right[i], right[i + 1]);
  ctx.closePath();
  ctx.fill();
}

export function trace(ctx, line) {
  ctx.moveTo(line[0], line[1]);
  for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
}

// A line between two points with small shakes in it.
function shaky(ax, ay, bx, by, steps, much, roll) {
  const out = [ax, ay];
  const [dx, dy] = [bx - ax, by - ay];
  const long = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < steps; i++) {
    const t = i / steps + (roll() - 0.5) * (0.4 / steps);
    const k = (roll() - 0.5) * 2 * much;
    out.push(ax + dx * t - (dy / long) * k, ay + dy * t + (dx / long) * k);
  }
  out.push(bx, by);
  return out;
}

// Where a point some way down a line of points is.
function down(line, t) {
  const n = line.length / 2 - 1;
  const k = Math.min(n - 1, Math.floor(t * n));
  const f = t * n - k;
  return [line[2 * k] + (line[2 * k + 2] - line[2 * k]) * f, line[2 * k + 1] + (line[2 * k + 3] - line[2 * k + 1]) * f];
}

// A mountain, lit from the left. The tallest have snow, and the closer one
// looks the more lines there are. One that is on fire has lost its top.
export function peak(ctx, { x, y, w, h, seed, fire }, pal, pen, close = 1) {
  const roll = dice(seed);
  const tip = x + (roll() - 0.45) * w * 0.16;
  const top = y - h;
  const [l, r] = [x - w / 2, x + w / 2];
  const mouth = fire ? w * 0.1 : 0;
  const west = shaky(l, y, tip - mouth, top + mouth * 0.7, 7, w * 0.03, roll);
  const east = shaky(tip + mouth, top + mouth * 0.7, r, y + w * 0.02, 8, w * 0.034, roll);
  // The slopes flatten towards the foot.
  for (const side of [west, east]) for (let i = 2; i < side.length - 2; i += 2) side[i + 1] += w * 0.055 * Math.sin((Math.PI * (side[i + 1] - top)) / h);
  ctx.beginPath();
  trace(ctx, west);
  if (fire) ctx.quadraticCurveTo(tip, top + mouth * 1.7, east[0], east[1]);
  for (let i = 2; i < east.length; i += 2) ctx.lineTo(east[i], east[i + 1]);
  ctx.quadraticCurveTo(x, y + w * 0.07, l, y);
  ctx.fillStyle = pal.land;
  ctx.fill();

  // The ridge comes down toward us, and what is right of it lies in shade.
  const foot = x + w * (0.02 + 0.1 * roll());
  const ridge = [tip, top + mouth];
  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    ridge.push(tip + (foot - tip) * t + (i % 2 ? 1 : -1) * w * 0.04 * (0.6 + 0.6 * roll()) * (1 - t * 0.3), top + mouth + (h * 0.88 - mouth) * t);
  }
  ctx.beginPath();
  trace(ctx, ridge);
  for (let i = east.length - 2; i >= 0; i -= 2) ctx.lineTo(east[i], east[i + 1]);
  ctx.closePath();
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.fillStyle = pal.ink;
  stroke(ctx, ridge, 0.75 * pen, { taper: 0.6 });

  const snow = !fire && w > 40 ? 0.26 + 0.08 * roll() : 0;
  const many = Math.round((4 + w / 6) * (close > 2.2 ? 1.9 : 1.25));
  for (let i = 0; i < many; i++) {
    const t = (i + 0.3 + 0.5 * roll()) / many;
    if (t < snow) continue;
    const [sx, sy] = down(ridge, t);
    const [edge] = down(east, t);
    const reach = Math.max(0, edge - sx) * (0.5 + 0.42 * roll());
    const fall = Math.min(y - sy, reach * (h / w) * 1.55);
    stroke(ctx, [sx, sy, sx + reach * 0.45, sy + fall * 0.4, sx + reach, sy + fall], (i % 3 ? 0.5 : 0.7) * pen, { from: 0.5, taper: 0.8 });
  }
  // Spurs: one into the light with little shade of its own, one into the dark.
  for (const [side, from, far] of [[-1, 0.3 + 0.15 * roll(), 0.3], [1, 0.42 + 0.15 * roll(), 0.2]]) {
    const [sx, sy] = down(ridge, from);
    const line = [sx, sy];
    for (let i = 1; i <= 4; i++) line.push(sx + side * w * far * (i / 4) + (i % 2 ? 0.02 : -0.02) * w, sy + (y - sy) * 0.82 * (i / 4) + (roll() - 0.5) * w * 0.03);
    stroke(ctx, line, 0.6 * pen, { taper: 0.75 });
    if (side > 0) continue;
    for (let i = 1; i < 5; i++) {
      const [a, b] = down(line, i / 5);
      stroke(ctx, [a, b, a + w * 0.05, b + h * 0.09], 0.45 * pen, { from: 0.5 });
    }
  }
  for (let i = 0; i < Math.round(w / 14); i++) {
    const t = 0.35 + 0.5 * roll();
    const sx = tip + (l - tip) * t * (0.35 + 0.35 * roll());
    const sy = top + h * t;
    stroke(ctx, [sx, sy, sx - w * 0.05, sy + h * 0.09], 0.45 * pen);
  }
  if (snow) {
    // The edge of the snow, from one slope to the other.
    const line = [];
    const [[ax, ay], [bx, by]] = [down(west, 1 - snow), down(east, snow)];
    for (let i = 0; i <= 8; i++) line.push(ax + ((bx - ax) * i) / 8, ay + ((by - ay) * i) / 8 + (i % 2 ? 0.05 : -0.02) * h + roll() * 0.03 * h);
    stroke(ctx, line, 0.55 * pen, { taper: 0.4 });
  }
  stroke(ctx, west, 1.05 * pen, { taper: 0.5, from: 0.1 });
  stroke(ctx, east, 1.35 * pen, { taper: 0.5, from: 0.3 });
  // Rubble at the foot.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.42 * pen;
  ctx.beginPath();
  for (let i = 0; i < Math.round(w / 9); i++) {
    const [a, b, k] = [l + w * roll(), y + w * (0.02 + 0.07 * roll()), 0.6 + 0.9 * roll()];
    ctx.moveTo(a - k, b);
    ctx.quadraticCurveTo(a - k * 0.4, b - k * 1.5, a + k, b);
  }
  ctx.stroke();
  if (!fire) return;
  // Lava winds down from the mouth, brightest where it is fresh.
  const streams = [[-0.06, 0.5, -0.1], [0.055, 0.74, 0.13], [0.0, 0.42, 0.015], [0.075, 0.36, 0.17]].map(([dx, k, away]) => {
    const line = [];
    const turn = roll() * 6;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      line.push(tip + dx * w + away * w * t ** 1.3 + Math.sin(turn + t * 9) * w * 0.013 * Math.min(1, t * 4), top + mouth * 1.1 + h * k * t);
    }
    return line;
  });
  ctx.fillStyle = pal.blood;
  for (const line of streams) stroke(ctx, line, w * 0.032, { taper: 0.85, from: 0.6 });
  ctx.fillStyle = '#ffb347';
  for (const line of streams) stroke(ctx, line.slice(0, 20), w * 0.013, { taper: 0.95, from: 0.5 });
  ctx.strokeStyle = pal.blood;
  ctx.lineWidth = 1.3 * pen;
  ctx.beginPath();
  ctx.moveTo(tip - mouth, top + mouth * 0.7);
  ctx.quadraticCurveTo(tip, top + mouth * 1.7, tip + mouth, top + mouth * 0.7);
  ctx.stroke();
}

export function hill(ctx, { x, y, w, kb = 4, seed }, pal, pen) {
  const roll = dice(seed);
  const r = Math.min(9.5, w * 0.42) * (0.7 + 0.12 * Math.log2(1 + kb));
  const h = r * (0.55 + 0.3 * roll());
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.bezierCurveTo(x - r * 0.6, y - h * 1.25, x + r * 0.5, y - h * 1.3, x + r, y + r * 0.08);
  ctx.fillStyle = pal.land;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.62 * pen;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const t = 0.42 + i * 0.17;
    const sx = x - r + 2 * r * t;
    const sy = y - h * 0.95 * Math.sin(Math.PI * Math.min(0.95, t)) + r * 0.06;
    ctx.moveTo(sx, sy + 0.5);
    ctx.lineTo(sx + r * 0.16, sy + h * (0.5 - 0.1 * i));
  }
  // Grass, and now and then a stone or a tree standing by itself.
  for (let i = 0; i < 3; i++) {
    const [a, b] = [x - r + 2.2 * r * roll(), y + r * (0.12 + 0.28 * roll())];
    ctx.moveTo(a, b);
    ctx.lineTo(a - 0.4, b - 1.3);
    ctx.moveTo(a + 0.5, b);
    ctx.lineTo(a + 1, b - 1.1);
  }
  ctx.lineWidth = 0.42 * pen;
  ctx.stroke();
  const odd = roll();
  if (odd < 0.07) tree(ctx, { x: x + r * 0.9, y: y + r * 0.2, w: 11, seed, breed: Math.floor(odd * 70) }, pal, pen);
  else if (odd < 0.1) {
    ctx.beginPath();
    for (const [dx, tall] of [[-2.4, 3.6], [0, 4.6], [2.4, 3.4]]) ctx.rect(x + dx - 0.7, y - h * 0.5 - tall, 1.4, tall);
    ctx.fillStyle = pal.land;
    ctx.fill();
    ctx.stroke();
  }
}

// Five kinds: oak, pine, poplar, birch and fir.
export function tree(ctx, { x, y, w, kb = 4, seed, breed = 0 }, pal, pen, close = 1) {
  const roll = dice(seed);
  const r = Math.min(5.6, w * 0.36) * (0.78 + 0.1 * Math.log2(1 + kb)) * (0.85 + 0.3 * roll());
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.land;
  ctx.lineWidth = 0.55 * pen;
  // Its shadow, and grass around the foot.
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(x + r * 0.15, y + 0.25 + i * 0.5);
    ctx.lineTo(x + r * (1.25 - i * 0.28), y + 0.25 + i * 0.5);
  }
  if (close > 1.6) {
    for (let i = 0; i < 3; i++) {
      const a = x + (roll() - 0.5) * r * 3.4;
      const b = y + roll() * r * 0.7;
      ctx.moveTo(a, b);
      ctx.lineTo(a - 0.35, b - 1.2);
      ctx.moveTo(a + 0.45, b);
      ctx.lineTo(a + 0.9, b - 1);
    }
  }
  ctx.lineWidth = 0.3 * pen;
  ctx.stroke();
  ctx.lineWidth = 0.55 * pen;

  if (breed === 1 || breed === 4) {
    const h = r * (breed === 1 ? 2.7 : 3.1);
    const wide = breed === 1 ? 1 : 0.72;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - r * 0.6);
    ctx.stroke();
    const steps = breed === 1
      ? [[0.42, 0.6], [0.24, 0.6], [0.72, 0.34], [0.4, 0.34], [0.95, 0.1]]
      : [[0.34, 0.74], [0.16, 0.71], [0.56, 0.52], [0.26, 0.49], [0.78, 0.3], [0.36, 0.27], [0.98, 0.08]];
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    for (const [a, b] of steps) ctx.lineTo(x + r * a * wide, y - h * b);
    for (const [a, b] of [...steps].reverse()) ctx.lineTo(x - r * a * wide, y - h * b);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (const b of [0.16, 0.26, 0.4, 0.5, 0.64]) {
      ctx.moveTo(x + r * 0.06, y - h * b);
      ctx.lineTo(x + r * wide * (0.72 - b * 0.7), y - h * (b - 0.02));
    }
    ctx.lineWidth = 0.42 * pen;
    ctx.stroke();
    return;
  }
  if (breed === 2) {
    const h = r * 3.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - r * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.bezierCurveTo(x + r * 0.85, y - h * 0.72, x + r * 0.7, y - h * 0.2, x, y - h * 0.14);
    ctx.bezierCurveTo(x - r * 0.7, y - h * 0.2, x - r * 0.85, y - h * 0.72, x, y - h);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const b = 0.26 + i * 0.12;
      ctx.moveTo(x + r * 0.05, y - h * b);
      ctx.quadraticCurveTo(x + r * 0.25, y - h * (b + 0.03), x + r * 0.46 * Math.sin(Math.PI * (b + 0.12)), y - h * (b + 0.08));
    }
    ctx.lineWidth = 0.4 * pen;
    ctx.stroke();
    return;
  }
  // Round crowns made of small puffs. A birch is slimmer, on a long pale trunk.
  const birch = breed === 3;
  const [rx, ry] = birch ? [r * 0.78, r * 0.95] : [r, r * 0.86];
  const up = y - r * (birch ? 2.05 : 1.45);
  ctx.beginPath();
  if (birch) ctx.rect(x - r * 0.1, y - r * 1.4, r * 0.2, r * 1.4);
  else {
    ctx.moveTo(x - r * 0.12, y);
    ctx.lineTo(x - r * 0.08, y - r * 0.8);
    ctx.moveTo(x + r * 0.14, y);
    ctx.lineTo(x + r * 0.08, y - r * 0.8);
  }
  ctx.stroke();
  ctx.beginPath();
  const puffs = birch ? 5 : 7;
  const turn = roll() * 6;
  for (let i = 0; i <= puffs; i++) {
    const a = turn + (i / puffs) * 2 * Math.PI;
    const [px, py] = [x + Math.cos(a) * rx, up + Math.sin(a) * ry];
    if (!i) ctx.moveTo(px, py);
    else {
      const m = a - Math.PI / puffs;
      ctx.quadraticCurveTo(x + Math.cos(m) * rx * 1.42, up + Math.sin(m) * ry * 1.42, px, py);
    }
  }
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(x + rx * (0.05 + 0.24 * i), up - ry * 0.4 + ry * 0.14 * i);
    ctx.lineTo(x + rx * (-0.02 + 0.24 * i), up + ry * 0.74 - ry * 0.18 * i);
  }
  // Leaves on the bright side.
  for (let i = 0; i < 2; i++) {
    const [a, b] = [x - rx * (0.25 + 0.35 * roll()), up - ry * 0.4 * roll()];
    ctx.moveTo(a - 0.7, b);
    ctx.quadraticCurveTo(a, b - 0.9, a + 0.7, b);
  }
  ctx.lineWidth = 0.4 * pen;
  ctx.stroke();
}

export function field(ctx, { x, y, w, seed }, pal, pen) {
  const roll = dice(seed);
  const r = Math.min(9, w * 0.44);
  const lean = (roll() - 0.5) * 0.9;
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.42 * pen;
  ctx.beginPath();
  if (roll() < 0.24) {
    // Tufts of grass between the fields.
    for (const [a, b] of [[-0.3, -0.35], [0, -0.55], [0.3, -0.35]]) {
      ctx.moveTo(x + r * a * 0.4, y);
      ctx.quadraticCurveTo(x + r * a * 0.5, y + r * b * 0.6, x + r * a, y + r * b);
    }
    ctx.stroke();
    return;
  }
  // Furrows, inside a hedge or a fence more often than not.
  const rows = 5;
  const at = (u, v) => [x + u * r * 0.85 + v * r * 0.6 * lean, y + v * r * 0.55 + u * r * lean * 0.14];
  for (let i = 0; i < rows; i++) {
    const v = (i / (rows - 1)) * 1.5 - 0.75;
    ctx.moveTo(...at(-0.82, v));
    ctx.quadraticCurveTo(...at(0, v - 0.14), ...at(0.82, v));
  }
  ctx.stroke();
  const kind = roll();
  if (kind < 0.6) {
    ctx.beginPath();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => ctx[i ? 'lineTo' : 'moveTo'](...at(u, v)));
    ctx.closePath();
    ctx.setLineDash(kind < 0.3 ? [0.9, 0.9] : []);
    ctx.lineWidth = (kind < 0.3 ? 0.9 : 0.4) * pen;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind > 0.88) {
    // Haystacks.
    ctx.fillStyle = pal.land;
    ctx.lineWidth = 0.5 * pen;
    for (const [u, v] of [[-0.4, 0.2], [0.35, -0.2]]) {
      const [a, b] = at(u, v);
      ctx.beginPath();
      ctx.moveTo(a - 1.7, b + 1);
      ctx.quadraticCurveTo(a - 1.4, b - 2.6, a, b - 2.9);
      ctx.quadraticCurveTo(a + 1.4, b - 2.6, a + 1.7, b + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

export function mill(ctx, { x, y, w, seed }, pal, pen) {
  const r = w / 2;
  ctx.lineWidth = 0.6 * pen;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.42, y);
  ctx.lineTo(x - r * 0.26, y - r * 1.2);
  ctx.lineTo(x + r * 0.26, y - r * 1.2);
  ctx.lineTo(x + r * 0.42, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.34, y - r * 1.2);
  ctx.quadraticCurveTo(x, y - r * 1.85, x + r * 0.34, y - r * 1.2);
  ctx.closePath();
  ctx.fillStyle = pal.red;
  ctx.fill();
  ctx.stroke();
  const turn = (seed % 90) * (Math.PI / 180);
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2;
    const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
    const top = y - r * 1.25;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + c * 1.15, top + s * 1.15);
    ctx.lineTo(x + c * 1.15 - s * 0.26, top + s * 1.15 + c * 0.26);
    ctx.lineTo(x + c * 0.25 - s * 0.26, top + s * 0.25 + c * 0.26);
    ctx.stroke();
  }
}

export function pyramid(ctx, { x, y, w, seed }, pal, pen, close = 1) {
  const roll = dice(seed);
  const [h, foot] = [w * 0.72, x + w * (0.12 + 0.1 * roll())];
  ctx.fillStyle = pal.land;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w / 2, y - w * 0.05);
  ctx.lineTo(foot, y + w * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.75 * pen;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(foot, y + w * 0.05);
  ctx.lineTo(x + w / 2, y - w * 0.05);
  ctx.closePath();
  ctx.fillStyle = pal.shade;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  const rows = close > 2 ? 9 : 6;
  for (let i = 1; i < rows; i++) {
    const t = i / rows;
    const [ax, ay] = [x - (w / 2) * t, y - h * (1 - t)];
    const [bx, by] = [x + (foot - x) * t, y - h + (h + w * 0.05) * t];
    ctx.moveTo(ax + (bx - ax) * 0.08 * roll(), ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(x + (w / 2) * t, y - h + (h - w * 0.05) * t);
  }
  ctx.lineWidth = 0.32 * pen;
  ctx.stroke();
}

export function tuft(ctx, { x, y, w, seed }, pal, pen) {
  const roll = dice(seed);
  const r = Math.min(5, w * 0.3);
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.5 * pen;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(x + i * r * 0.18, y);
    ctx.quadraticCurveTo(x + i * r * 0.2, y - r * 0.6, x + i * r * 0.46, y - r * (1.15 - 0.18 * Math.abs(i)) * (0.8 + 0.4 * roll()));
  }
  ctx.moveTo(x - r, y + r * 0.2);
  ctx.lineTo(x + r * 1.1, y + r * 0.2);
  ctx.stroke();
}

export function dune(ctx, { x, y, w, seed }, pal, pen) {
  const roll = dice(seed);
  const r = Math.min(10, w * 0.8) * (0.7 + 0.6 * roll());
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.46 * pen;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.62, x + r * 0.35, y - r * 0.12);
  ctx.quadraticCurveTo(x + r * 0.6, y + r * 0.1, x + r, y - r * 0.05);
  ctx.stroke();
  ctx.fillStyle = pal.soft;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [x + (roll() - 0.2) * r * 1.2, y + roll() * r * 0.5];
    ctx.fillRect(a, b, 0.6 * pen, 0.6 * pen);
  }
}

// Broken walls, where a folder used to be.
export function ruin(ctx, { x, y, w }, pal, pen) {
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.8 * pen;
  ctx.beginPath();
  for (const [a, h] of [[-0.45, 0.5], [-0.15, 0.8], [0.2, 0.35], [0.45, 0.65]]) ctx.rect(x + a * w, y - h * w, w * 0.12, h * w);
  ctx.moveTo(x - w * 0.7, y);
  ctx.lineTo(x + w * 0.8, y);
  ctx.stroke();
}

function house(ctx, x, y, r, pal, tall = 1) {
  ctx.beginPath();
  ctx.rect(x - r, y - r * 1.1 * tall, r * 2, r * 1.1 * tall);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 1.25, y - r * 1.1 * tall);
  ctx.lineTo(x, y - r * 1.1 * tall - r * 1.25);
  ctx.lineTo(x + r * 1.25, y - r * 1.1 * tall);
  ctx.closePath();
  ctx.fillStyle = pal.red;
  ctx.globalAlpha = 0.72;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.fillStyle = pal.land;
}

export function town(ctx, { x, y, size, name, lit }, pal, pen) {
  const roll = dice(name);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.5 * pen;
  ctx.fillStyle = pal.land;
  const walled = size > 2.9;
  const [wide, deep] = [size * 3.5, size * 1.75];
  const wall = (from, to) => {
    ctx.beginPath();
    ctx.ellipse(x, y, wide, deep, 0, from, to);
    ctx.lineWidth = 1.9 * pen;
    ctx.stroke();
    ctx.strokeStyle = pal.card;
    ctx.lineWidth = 0.9 * pen;
    ctx.setLineDash([1.1, 0.7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.5 * pen;
  };
  if (walled) wall(Math.PI, 2 * Math.PI);
  const many = Math.round(size * 2.3);
  const list = [];
  for (let i = 0; i < many; i++) {
    const [a, far] = [roll() * 6.3, Math.sqrt(roll()) * 0.86];
    list.push([x + Math.cos(a) * far * wide, y + Math.sin(a) * far * deep, 1.35 + roll() * 0.75]);
  }
  list.sort((p, q) => p[1] - q[1]);
  let church = size > 2.1 ? list.length >> 1 : -1;
  for (const [a, b, r] of list) {
    house(ctx, a, b, r, pal);
    if (lit) {
      ctx.fillStyle = '#ffc94d';
      ctx.fillRect(a - 0.35, b - r * 0.75, 0.7, 0.7);
      ctx.fillStyle = pal.land;
    }
    if (church-- !== 0) continue;
    // A church with a steeple.
    house(ctx, x + 2.4, y + 0.8, 1.7, pal);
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
  }
  if (!walled) return;
  wall(0, Math.PI);
  for (const a of [0, 0.5, 1, 1.35, 1.65]) {
    const [tx, ty] = [x + Math.cos(a * Math.PI) * wide, y + Math.sin(a * Math.PI) * deep];
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.rect(tx - 0.9, ty - 3, 1.8, 3.5);
    ctx.fill();
    ctx.stroke();
  }
}

export function hamlet(ctx, { x, y }, pal, pen) {
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.4 * pen;
  ctx.fillStyle = pal.land;
  house(ctx, x - 1.5, y - 0.3, 1, pal);
  house(ctx, x + 1.4, y + 0.6, 0.9, pal);
}

export function bridge(ctx, x, y, turn, pal, pen) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.cos(turn) < 0 ? turn + Math.PI : turn);
  ctx.fillStyle = pal.card;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.55 * pen;
  ctx.beginPath();
  ctx.moveTo(-5.4, 1.7);
  ctx.quadraticCurveTo(0, -2.4, 5.4, 1.7);
  ctx.lineTo(5.4, -0.9);
  ctx.quadraticCurveTo(0, -5, -5.4, -0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (const dx of [-3.2, -1.1, 1.1, 3.2]) {
    ctx.moveTo(dx, -2.6 + Math.abs(dx) * 0.22);
    ctx.lineTo(dx, -0.4 + Math.abs(dx) * 0.22);
  }
  ctx.stroke();
  ctx.restore();
}

// The seat of the trunk: walls, gate and towers.
export function capital(ctx, { x, y }, pal, pen) {
  ctx.lineWidth = 0.8 * pen;
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.card;
  const tower = (dx, w, h, roof) => {
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.rect(x + dx - w / 2, y - h, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + dx - w * 0.72, y - h);
    ctx.lineTo(x + dx, y - h - roof);
    ctx.lineTo(x + dx + w * 0.72, y - h);
    ctx.closePath();
    ctx.fillStyle = pal.red;
    ctx.fill();
    ctx.stroke();
  };
  tower(-6, 5, 21, 9);
  tower(7, 5, 18, 8);
  tower(0, 7, 27, 13);
  tower(-15, 5, 13, 7);
  tower(16, 5, 12, 7);
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.moveTo(x - 21, y + 4);
  ctx.lineTo(x - 21, y - 7);
  for (let i = 0; i < 14; i++) {
    const at = x - 21 + i * 3;
    ctx.lineTo(at, y - (i % 2 ? 5.4 : 7.4));
    ctx.lineTo(at + 3, y - (i % 2 ? 5.4 : 7.4));
  }
  ctx.lineTo(x + 21, y + 4);
  ctx.quadraticCurveTo(x, y + 9, x - 21, y + 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 3, y + 6);
  ctx.lineTo(x - 3, y);
  ctx.arc(x, y, 3, Math.PI, 0);
  ctx.lineTo(x + 3, y + 6);
  ctx.closePath();
  ctx.fillStyle = pal.ink;
  ctx.fill();
}

export function compass(ctx, x, y, r, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.7;
  for (const k of [0.62, 0.66]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, 2 * Math.PI);
    ctx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    ctx.rotate(Math.PI / 16);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * (i % 2 ? 0.58 : 0.55));
    ctx.stroke();
  }
  ctx.strokeStyle = pal.ink;
  for (const [turn, far] of [[Math.PI / 4, 0.6], [0, 1]]) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(turn + (i * Math.PI) / 2);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * r * 0.115, -r * 0.13);
        ctx.lineTo(0, -r * far);
        ctx.closePath();
        ctx.fillStyle = side < 0 ? pal.card : turn ? pal.soft : pal.red;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.fillStyle = pal.ink;
  ctx.font = `${r * 0.34}px Uncial`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r * 1.07);
  ctx.restore();
}

export function serpent(ctx, x, y, r, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.sheet;
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  // Three coils out of the water, each smaller than the last.
  for (const [cx, k] of [[0.98, 0.42], [0.42, 0.62], [-0.22, 0.8]]) {
    const [a, b] = [r * 0.34 * k, r * 0.58 * k];
    ctx.beginPath();
    ctx.moveTo(cx * r - a, 0);
    ctx.bezierCurveTo(cx * r - a, -b * 1.3, cx * r + a, -b * 1.3, cx * r + a, 0);
    ctx.lineTo(cx * r + a * 0.45, 0);
    ctx.bezierCurveTo(cx * r + a * 0.42, -b * 0.72, cx * r - a * 0.42, -b * 0.72, cx * r - a * 0.45, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = 1; i < 6; i++) {
      const t = Math.PI * (i / 6);
      ctx.beginPath();
      ctx.moveTo(cx * r - Math.cos(t) * a * 0.96, -Math.sin(t) * b * 0.96);
      ctx.lineTo(cx * r - Math.cos(t) * a * 1.2, -Math.sin(t) * b * 1.26);
      ctx.stroke();
    }
  }
  // The neck and head.
  ctx.beginPath();
  ctx.moveTo(-0.62 * r, 0);
  ctx.bezierCurveTo(-0.6 * r, -0.4 * r, -0.98 * r, -0.42 * r, -0.86 * r, -0.76 * r);
  ctx.bezierCurveTo(-0.82 * r, -0.9 * r, -1.0 * r, -0.94 * r, -1.12 * r, -0.82 * r);
  ctx.lineTo(-1.34 * r, -0.72 * r);
  ctx.lineTo(-1.18 * r, -0.7 * r);
  ctx.lineTo(-1.3 * r, -0.6 * r);
  ctx.bezierCurveTo(-1.16 * r, -0.58 * r, -1.1 * r, -0.6 * r, -1.06 * r, -0.64 * r);
  ctx.bezierCurveTo(-1.14 * r, -0.38 * r, -0.86 * r, -0.3 * r, -0.88 * r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-1.08 * r, -0.79 * r, r * 0.022, 0, 7);
  ctx.moveTo(-0.95 * r, -0.88 * r);
  ctx.lineTo(-0.86 * r, -1.04 * r);
  ctx.lineTo(-0.84 * r, -0.84 * r);
  ctx.stroke();
  ctx.strokeStyle = pal.soft;
  ctx.beginPath();
  for (const [a, b, w] of [[-0.75, 0.05, 0.4], [-0.2, 0.06, 0.5], [0.45, 0.05, 0.4], [1, 0.05, 0.26], [0.1, 0.15, 0.5], [-0.6, 0.14, 0.3]]) {
    ctx.moveTo((a - w / 2) * r, b * r);
    ctx.quadraticCurveTo(a * r, (b + 0.05) * r, (a + w / 2) * r, b * r);
  }
  ctx.stroke();
  ctx.restore();
}

export function ship(ctx, x, y, r, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = pal.ink;
  ctx.fillStyle = pal.card;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.1);
  ctx.lineTo(0, -r * 1.35);
  ctx.stroke();
  for (const [top, low, w] of [[-1.24, -0.76, 0.42], [-0.72, -0.18, 0.58]]) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.62 * r, top * r);
    ctx.quadraticCurveTo(0, (top + 0.08) * r, w * 0.72 * r, top * r);
    ctx.quadraticCurveTo(w * 1.3 * r, ((top + low) / 2) * r, w * 0.8 * r, low * r);
    ctx.quadraticCurveTo(0, (low + 0.08) * r, -w * 0.7 * r, low * r);
    ctx.quadraticCurveTo(-w * 0.2 * r, ((top + low) / 2) * r, -w * 0.62 * r, top * r);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-r * 0.78, -r * 0.22);
  ctx.quadraticCurveTo(-r * 0.55, r * 0.26, 0, r * 0.26);
  ctx.quadraticCurveTo(r * 0.66, r * 0.26, r * 0.86, -r * 0.26);
  ctx.quadraticCurveTo(r * 0.3, r * 0.02, -r * 0.78, -r * 0.22);
  ctx.fillStyle = pal.soft;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.35);
  ctx.quadraticCurveTo(r * 0.16, -r * 1.46, r * 0.34, -r * 1.36);
  ctx.strokeStyle = pal.red;
  ctx.stroke();
  ctx.strokeStyle = pal.soft;
  ctx.beginPath();
  for (const [a, b] of [[-0.6, 0.34], [0.2, 0.4], [0.9, 0.3]]) {
    ctx.moveTo((a - 0.25) * r, b * r);
    ctx.quadraticCurveTo(a * r, (b + 0.08) * r, (a + 0.25) * r, b * r);
  }
  ctx.stroke();
  ctx.restore();
}
