// Draws the sheet: parchment, sea, land and lettering. It only changes when
// the repo or the view does, so it is drawn once and then kept.

import * as ink from './ink.js';
import { noise } from './noise.js';
import { CELL, HIGH, WIDE } from './world.js';

const COLS = WIDE / CELL + 1;
const ROWS = HIGH / CELL + 1;

function sheet(wide, high, paint) {
  const canvas = new OffscreenCanvas(wide, high);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(wide, high);
  paint(image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Stains and fibers, the same for every map.
export function parchment(moon) {
  const [w, h] = [640, 400];
  const n = noise('parchment');
  return sheet(w, h, (data) => {
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        const big = n(x / 150, y / 150, 4);
        const blot = Math.max(0, n(x / 62 + 30, y / 62, 3) - 0.16);
        const fiber = n(x / 34, y / 2.6 + 60, 2) * 0.5 + n(x / 2.2, y / 2.2) * 0.5;
        const v = 0.085 * big + 0.2 * blot + 0.045 * fiber;
        const dark = v > 0;
        const [r, g, b] = moon ? (dark ? [60, 90, 120] : [0, 0, 0]) : dark ? [122, 80, 34] : [255, 246, 218];
        data.set([r, g, b, Math.min(255, Math.abs(v) * 255 * (moon ? 0.9 : 1.5))], i);
      }
    }
  });
}

// Where work was done lately, as watercolor in the colors of the houses.
export function wash(world, heat, find, colorOf, pal) {
  const colors = new Map();
  const fields = new Map();
  for (const [path, much, house] of heat) {
    const [x, y] = find(path);
    const color = colorOf(house);
    if (!fields.has(color)) {
      fields.set(color, new Float32Array(COLS * ROWS));
      colors.set(color, [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
    }
    const field = fields.get(color);
    const [cx, cy] = [x / CELL, y / CELL];
    for (let j = Math.max(0, Math.floor(cy - 6)); j <= Math.min(ROWS - 1, cy + 6); j++) {
      for (let i = Math.max(0, Math.floor(cx - 6)); i <= Math.min(COLS - 1, cx + 6); i++) {
        field[j * COLS + i] += much * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / 5.5);
      }
    }
  }
  const grain = noise('wash');
  const list = [...fields].map(([c, f]) => [colors.get(c), f]);
  return sheet(COLS, ROWS, (data) => {
    for (let n = 0, i = 0; n < COLS * ROWS; n++, i += 4) {
      if (world.high[n] <= -1) continue;
      let [all, best, r, g, b, k] = [0, 0, 0, 0, 0, 0];
      for (const [c, f] of list) {
        const v = f[n];
        if (!v) continue;
        all += v;
        best = Math.max(best, v);
        const w = v * v * v;
        r += c[0] * w;
        g += c[1] * w;
        b += c[2] * w;
        k += w;
      }
      if (all < 0.02) continue;
      const [x, y] = [n % COLS, Math.floor(n / COLS)];
      const wet = all * (1 + 0.45 * grain(x / 11, y / 11, 3));
      // Pigment gathers at the edge of a wash as it dries.
      const body = Math.min(1, Math.max(0, (wet - 0.1) / 0.22));
      const rim = Math.exp(-(((wet - 0.3) / 0.16) ** 2)) * 0.2;
      const deep = 0.34 + 0.5 * (1 - Math.exp(-wet * 0.55));
      const alpha = Math.min(1, body * deep + rim * body) * pal.wash * (1 + 0.16 * grain(x / 2.3, y / 2.3));
      data.set([r / k, g / k, b / k, 255 * Math.min(0.92, alpha)], i);
    }
  });
}

// The shallows, darker toward the shore.
export function shallows(world, pal) {
  const grain = noise('sea');
  return sheet(COLS, ROWS, (data) => {
    for (let n = 0, i = 0; n < COLS * ROWS; n++, i += 4) {
      const d = world.offshore[n];
      const [x, y] = [n % COLS, Math.floor(n / COLS)];
      const a = 0.5 * Math.exp(-d / 26) + 0.13 * Math.exp(-d / 120) + 0.035 * grain(x / 14, y / 7, 2);
      data.set([...pal.sea, 255 * Math.max(0, a)], i);
    }
  });
}

export function drawLand(ctx, world, view, { width, height, pal, paper, water, paint, labels, roads, names, fit, made }) {
  const zoom = view.k / fit;
  const pen = zoom ** -0.42;
  ctx.fillStyle = pal.sheet;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.k, view.k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const seen = { left: -view.x / view.k - 60, top: -view.y / view.k - 30, right: (width - view.x) / view.k + 60, low: (height - view.y) / view.k + 80 };
  const shown = (o) => o.x > seen.left && o.x < seen.right && o.y > seen.top && o.y < seen.low;

  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(water, -CELL / 2, -CELL / 2, COLS * CELL, ROWS * CELL);
  ctx.strokeStyle = pal.ink;
  world.waves.forEach((lines, i) => {
    ctx.globalAlpha = [0.5, 0.34, 0.22, 0.13][i];
    ctx.lineWidth = [0.6, 0.55, 0.5, 0.45][i] * pen;
    ctx.setLineDash([46, 3, 21, 4, 70, 5]);
    ctx.beginPath();
    for (const l of lines) ink.trace(ctx, l);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const coast = new Path2D();
  for (const l of world.coast) {
    coast.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) coast.lineTo(l[i], l[i + 1]);
    coast.closePath();
  }
  ctx.fillStyle = pal.land;
  ctx.fill(coast, 'evenodd');
  // The rim of the land, colored by hand as old maps are.
  ctx.save();
  ctx.clip(coast, 'evenodd');
  ctx.strokeStyle = pal.soft;
  for (const [w, a] of [[22, 0.05], [13, 0.07], [6, 0.1]]) {
    ctx.lineWidth = w;
    ctx.globalAlpha = a;
    ctx.stroke(coast);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.drawImage(paper, -WIDE * 0.25, -HIGH * 0.25, WIDE * 1.5, HIGH * 1.5);

  // Rivers, wider the more of them have joined.
  for (const { line, size } of world.rivers) {
    for (const [extra, color] of [[1.5, pal.ink], [0, pal.river]]) {
      ctx.strokeStyle = color;
      const n = line.length / 2;
      for (let i = 1; i < n; i++) {
        ctx.beginPath();
        ctx.moveTo(line[2 * i - 2], line[2 * i - 1]);
        ctx.lineTo(line[2 * i], line[2 * i + 1]);
        ctx.lineWidth = 0.5 + Math.min(1.6, (i / n) * 1.3) + 0.5 * Math.sqrt(size[i]) + extra * 0.55 * pen;
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.25 * pen;
  ctx.stroke(coast);

  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.6 * pen;
  ctx.setLineDash([0.4, 3.2]);
  ctx.beginPath();
  for (const l of world.bounds) ink.trace(ctx, l);
  ctx.stroke();
  ctx.strokeStyle = pal.red;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.15 * pen;
  ctx.setLineDash([7, 3.4, 0.5, 3.4]);
  ctx.beginPath();
  for (const l of world.frontiers) ink.trace(ctx, l);
  ctx.stroke();

  for (const r of roads) {
    for (const { sea, line } of r.parts) {
      ctx.globalAlpha = sea ? 0.5 : 0.35 + 0.5 * r.worn;
      ctx.strokeStyle = sea ? pal.ink : pal.road;
      ctx.lineWidth = (sea ? 0.9 : 1 + 1.7 * r.worn * r.worn) * pen;
      ctx.setLineDash(sea ? [0.5, 4] : [5.2, 2.8]);
      ctx.beginPath();
      ink.trace(ctx, line);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const clear = names ? labels.list.filter((l) => l.rows).map((l) => [l.x - l.w / 2 - 3, l.y - l.h / 2 - 1, l.x + l.w / 2 + 3, l.y + l.h / 2 + 7]) : [];
  const pines = new Map(world.provinces.map((p) => [p.id, (p.path.length + p.id) % 5 < 2]));
  for (const f of world.features) {
    if (!shown(f)) continue;
    if (f.type !== 'peak' && clear.some((b) => f.x > b[0] && f.x < b[2] && f.y > b[1] && f.y < b[3])) continue;
    if (f.type === 'tree') f.pine = pines.get(f.province);
    ink[f.type](ctx, f, pal, pen);
  }
  for (const t of world.towns) if (shown(t)) ink.town(ctx, t, pal, pen);

  if (paint) {
    ctx.save();
    ctx.clip(coast, 'evenodd');
    ctx.globalCompositeOperation = pal.paint;
    ctx.drawImage(paint, -CELL / 2, -CELL / 2, COLS * CELL, ROWS * CELL);
    ctx.restore();
  }
  ink.capital(ctx, world.capital, pal, pen);

  for (const l of labels.list) {
    if (l.type === 'compass') ink.compass(ctx, l.x, l.y, l.size, pal);
    if (l.type === 'serpent') ink.serpent(ctx, l.x, l.y, l.size, pal);
    if (l.type === 'ship') ink.ship(ctx, l.x, l.y, l.size, pal);
  }
  if (names) letters(ctx, world, labels, pal, zoom, shown);
  frame(ctx, pal);
  if (names) title(ctx, world, pal, made);
  ctx.restore();
}

function halo(ctx, text, x, y, size, pal, color, much = 0.26) {
  ctx.strokeStyle = pal.land;
  ctx.lineWidth = size * much;
  ctx.globalAlpha = 0.82;
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function letters(ctx, world, labels, pal, zoom, shown) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // Up close the great names step back, so what is under them can be read.
  const fade = Math.max(0.12, Math.min(1, 1.5 - zoom / 3.2));
  for (const l of labels.list) {
    if (l.type === 'realm') {
      ctx.font = `${l.size}px Uncial`;
      let at = -l.w / 2;
      const marks = [...l.text].map((c) => {
        const w = ctx.measureText(c).width;
        const u = at + w / 2;
        at += w + l.space;
        return [c, u, l.bend * (1 - (2 * u / l.w) ** 2), Math.atan(-4 * l.bend * (2 * u / l.w) / l.w * 1)];
      });
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      for (const pass of [0, 1]) {
        for (const [c, u, v, a] of marks) {
          ctx.save();
          ctx.translate(u, v);
          ctx.rotate(a);
          if (pass) {
            ctx.globalAlpha = 0.9 * fade;
            ctx.fillStyle = pal.red;
            ctx.fillText(c, 0, 0);
          } else {
            ctx.globalAlpha = 0.7 * fade;
            ctx.strokeStyle = pal.land;
            ctx.lineWidth = l.size * 0.2;
            ctx.strokeText(c, 0, 0);
          }
          ctx.restore();
        }
      }
      ctx.restore();
    } else if (l.type === 'sea') {
      ctx.font = `${l.size}px Fell Italic`;
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = pal.soft;
      ctx.fillText(l.text, l.x, l.y);
    } else if (l.rows && shown(l)) {
      const size = l.size * Math.max(0.55, zoom ** -0.3);
      ctx.font = `${size}px ${l.type === 'alone' ? 'Fell Caps' : 'Fell Italic'}`;
      l.rows.forEach((t, i) => halo(ctx, t, l.x, l.y + (i - (l.rows.length - 1) / 2) * size * 0.98, size, pal, l.type === 'alone' ? pal.red : pal.ink));
    }
    ctx.globalAlpha = 1;
  }
  const size = 15 / zoom ** 0.92;
  halo2(ctx, world.trunk ?? '', world.capital, 11.5 * Math.max(0.6, zoom ** -0.3), pal);
  if (zoom > 1.55) {
    ctx.font = `${size}px Fell`;
    for (const t of world.towns) if (shown(t)) halo(ctx, t.name, t.x, t.y + 5 + size * 0.75, size, pal, pal.ink);
  }
  if (zoom > 3.6) {
    ctx.font = `${size * 0.86}px Fell Italic`;
    for (const f of world.features) if (f.type === 'peak' && shown(f)) halo(ctx, f.path.split('/').at(-1), f.x, f.y + size * 0.7, size, pal, pal.soft);
  }
}

function halo2(ctx, text, { x, y }, size, pal) {
  ctx.font = `${size}px Uncial`;
  halo(ctx, text, x, y + 9 + size * 0.7, size, pal, pal.ink, 0.36);
}

function frame(ctx, pal) {
  ctx.strokeStyle = pal.ink;
  for (const [inset, w] of [[14, 2.2], [19, 0.7], [29, 0.7]]) {
    ctx.lineWidth = w;
    ctx.strokeRect(inset, inset, WIDE - 2 * inset, HIGH - 2 * inset);
  }
  ctx.fillStyle = pal.ink;
  const [across, down] = [40, 25];
  for (let i = 0; i < across; i += 2) {
    const w = (WIDE - 58) / across;
    ctx.fillRect(29 + i * w, 21.5, w, 5);
    ctx.fillRect(29 + (i + 1) * w, HIGH - 26.5, w, 5);
  }
  for (let i = 0; i < down; i += 2) {
    const h = (HIGH - 58) / down;
    ctx.fillRect(21.5, 29 + i * h, 5, h);
    ctx.fillRect(WIDE - 26.5, 29 + (i + 1) * h, 5, h);
  }
}

function title(ctx, world, pal, made) {
  const [x, y] = [54, 52];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.soft;
  ctx.font = '19px Fell Italic';
  ctx.fillText('A Map of the Realm of', x + 3, y + 18);
  ctx.fillStyle = pal.red;
  ctx.font = '58px Uncial';
  ctx.fillText(world.name, x, y + 74);
  const w = Math.max(270, ctx.measureText(world.name).width);
  ctx.fillStyle = pal.ink;
  ink.stroke(ctx, [x, y + 88, x + w * 0.3, y + 86.5, x + w * 0.7, y + 89, x + w, y + 87], 2, { taper: 0.8, from: 0 });
  ctx.fillStyle = pal.soft;
  ctx.font = '15px Fell Italic';
  made.forEach((row, i) => ctx.fillText(row, x + 3, y + 107 + i * 18));
}
