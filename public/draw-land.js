// Draws the sheet: parchment, sea, land and lettering. How much of it depends
// on how closely one looks.

import { capital } from './castle.js';
import { dune, field, mill, pyramid, ruin, tuft } from './country.js';
import { cover } from './ground.js';
import { hill, peak } from './heights.js';
import { letters } from './letters.js';
import { compass, frame, title, trimmings } from './ornaments.js';
import { Eye } from './pen.js';
import { deep, serpent, ship } from './seas.js';
import { cliffs, coast, coastline, rim, surf } from './shores.js';
import { hamlet, town } from './towns.js';
import { borders, rivers, roads } from './ways.js';
import { tree } from './woods.js';
import { CELL, COLS, HIGH, ROWS, WIDE } from './world.js';

const DRAW = { peak, hill, tree, field, mill, tuft, dune, pyramid, ruin, compass, serpent, ship };
const TALL = new Set(['peak', 'pyramid', 'mill', 'ruin']);

// How far a drawing reaches from its spot: to the sides, up and down.
const reach = (f) => {
  if (f.type === 'peak') return [f.w * 0.75, f.h * 1.15, f.w * 0.2];
  if (TALL.has(f.type)) return [f.w * 1.1, f.w * 1.6, f.w * 0.3];
  return [16, 24, 8];
};

export function drawLand(ctx, world, view, { width, height, pal, paper, water, paint, labels, roads: ways, names, fit, made, fires, lit, quick = false }) {
  const box = { left: -view.x / view.k, top: -view.y / view.k, right: (width - view.x) / view.k, low: (height - view.y) / view.k };
  const eye = new Eye(view.k, fit, { box, dim: quick ? 1.4 : 1 });
  const { zoom } = eye;
  const shown = (o, [side, up, low]) => o.x + side > box.left && o.x - side < box.right && o.y + low > box.top && o.y - up < box.low;
  ctx.fillStyle = pal.sheet;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.k, view.k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.imageSmoothingQuality = quick ? 'low' : 'high';
  ctx.drawImage(water, -CELL / 2, -CELL / 2, COLS * CELL, ROWS * CELL);
  deep(ctx, world, labels, pal, eye);
  surf(ctx, world, pal, eye);
  cliffs(ctx, world, pal, eye);
  const shape = coast(world, eye);
  ctx.fillStyle = pal.land;
  ctx.fill(shape, 'evenodd');
  rim(ctx, world, shape, pal, eye);
  ctx.drawImage(paper, -WIDE * 0.25, -HIGH * 0.25, WIDE * 1.5, HIGH * 1.5);

  cover(ctx, world, pal, eye);
  rivers(ctx, world, pal, eye);
  coastline(ctx, world, shape, pal, eye);
  borders(ctx, world, pal, eye);
  roads(ctx, ways, pal, eye);

  // Nothing small stands where a hamlet does, or behind a name.
  const near = zoom > 2.4 ? world.hamlets.filter((h) => shown(h, [16, 16, 12])) : [];
  const clear = names === false || zoom > 3 ? [] : labels.list.filter((l) => l.rows).map((l) => [l.x - l.w / 2 - 3, l.y - l.h / 2 - 1, l.x + l.w / 2 + 3, l.y + l.h / 2 + 7]);
  for (const f of world.features) {
    if (!shown(f, reach(f))) continue;
    if (!TALL.has(f.type) && near.some((h) => Math.abs(h.x - f.x) < 5.5 && f.y > h.y - 4 && f.y < h.y + 7)) continue;
    if (!TALL.has(f.type) && clear.some((b) => f.x > b[0] && f.x < b[2] && f.y > b[1] && f.y < b[3])) continue;
    if (f.type === 'peak') f.fire = fires.has(f.path);
    DRAW[f.type](ctx, f, pal, eye);
  }
  for (const h of near) hamlet(ctx, h, pal, eye);
  for (const t of world.towns) if (shown(t, [24, 24, 14])) town(ctx, { ...t, lit: lit.has(t.path) }, pal, eye);

  if (paint) {
    ctx.save();
    ctx.clip(shape, 'evenodd');
    ctx.globalCompositeOperation = pal.paint;
    ctx.drawImage(paint, -CELL / 2, -CELL / 2, COLS * CELL, ROWS * CELL);
    ctx.restore();
  }
  capital(ctx, world.capital, pal, eye);
  for (const l of labels.list) if (DRAW[l.type] && shown(l, [l.size * 1.6, l.size * 1.6, l.size])) DRAW[l.type](ctx, l, pal, eye);
  if (names) letters(ctx, world, labels, pal, eye);
  frame(ctx, pal, eye);
  trimmings(ctx, pal, eye);
  if (names) title(ctx, world, pal, made);
  ctx.restore();
}
