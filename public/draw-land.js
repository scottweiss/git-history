// Draws the sheet: sea, land and everything that stands on it. How much of it
// there is to see depends on how closely one looks.

import { capital } from './castle.js';
import { field, mill, pyramid, ruin, tuft } from './country.js';
import { dune } from './desert.js';
import { CELL, COLS, ROWS, level, node } from './grid.js';
import { cover } from './ground.js';
import { outskirts, peak } from './heights.js';
import { hill } from './hills.js';
import { ROOMY, covered, place, stepAt, write } from './letters.js';
import { compass, frame, title, trimmings } from './ornaments.js';
import { brushful, lay, sea as water, soil, wash } from './paper.js';
import { Eye } from './pen.js';
import { deep, serpent, ship } from './seas.js';
import { cliffs, coast, coastline, rim, surf } from './shores.js';
import { HAMLETS, LARGE, crowded, shape as figure, taken, within } from './standing.js';
import { swimmers } from './swimmers.js';
import { hamlet, town } from './towns.js';
import { borders, rivers, roads, wayside } from './ways.js';
import { screen, tree } from './woods.js';

const DRAW = { peak, hill, tree, field, mill, tuft, dune, pyramid, ruin, hamlet, town, compass, serpent, ship };

// From how close on the color is on the ground alone, and what is ground itself.
const GROUND = 24;
const EARTH = new Set(['peak', 'hill', 'dune']);

// Whether there is any land and any sea in a part of the map, and as far around it
// as the shore can be seen.
const SHORE = 17;
function lie(world, box) {
  let [land, sea] = [false, box.left < 0 || box.top < 0 || box.right > (COLS - 1) * CELL || box.low > (ROWS - 1) * CELL];
  for (let y = box.top - SHORE; y < box.low + SHORE + CELL; y += CELL) {
    for (let x = box.left - SHORE; x < box.right + SHORE + CELL; x += CELL) {
      if (world.high[node(x, y)] > 0) land = true;
      else sea = true;
      if (land && sea) return { land, sea };
    }
  }
  return { land, sea };
}

// Adds to the outline of the land the trees and mountains that rise above the shore
// behind them, so that color does not end halfway up.
export function rising(land, world, all) {
  for (const f of all) {
    if (f.type !== 'tree' && f.type !== 'peak') continue;
    const [half, up] = figure(f);
    if ([[0, 1], [-0.6, 0.5], [0.6, 0.5]].every(([a, b]) => level(world, f.x + a * half, f.y - b * up) > 0)) continue;
    if (f.type === 'tree') screen(land, f);
    else {
      const line = outskirts(f);
      for (let i = line.length - 2, first = i; i >= 0; i -= 2) land[i < first ? 'lineTo' : 'moveTo'](line[i], line[i + 1]);
      land.closePath();
    }
  }
}

// All that stands on the land, from the back to the front.
export function upright(world, ways, eye, hidden) {
  const all = within(world, eye.box).filter((f) => !hidden.has(f));
  const small = wayside(world, ways, eye).filter((o) => !taken(world, o.x, o.y, hidden));
  return small.length ? [...all, ...small].sort((a, b) => a.y - b.y) : all;
}

// `names` tells how large the small ones are. Without it there are none, as the page
// writes its own. The answer is what was written.
export function drawLand(ctx, world, view, { width, height, pal, paper, stains, labels, roads: ways, bare, names, fit, made, fires, lit, quick = false, flat = false }) {
  const box = { left: -view.x / view.k, top: -view.y / view.k, right: (width - view.x) / view.k, low: (height - view.y) / view.k };
  const eye = new Eye(view.k, fit, { box, dim: quick ? 1.4 : 1 });
  const { zoom } = eye;
  const { land, sea } = lie(world, box);
  ctx.fillStyle = pal.sheet;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.k, view.k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const shape = land && sea ? coast(world, eye) : null;
  if (sea) {
    water(ctx, world, eye, pal);
    deep(ctx, world, labels, pal, eye);
    swimmers(ctx, world, labels, pal, eye);
    surf(ctx, world, pal, eye);
    if (land) cliffs(ctx, world, pal, eye);
  }
  if (land) {
    ctx.fillStyle = pal.land;
    if (shape) {
      ctx.fill(shape, 'evenodd');
      rim(ctx, world, shape, pal, eye);
    } else ctx.fillRect(box.left, box.top, box.right - box.left, box.low - box.top);
  }
  // From afar the paper is under the ink. Up close it is over it, or whatever is
  // filled would stand out from the stains around it.
  const over = Math.max(0, Math.min(1, (zoom - 1.6) / 2.4));
  lay(ctx, paper, box, 1 - over);
  // From afar the color of a land is over all that is on it. Up close it is on the ground,
  // and on what grows there. People, animals and what somebody has made keep colors of their
  // own, so those who are out on the land or at the water come after it.
  const ground = zoom > GROUND && !flat;
  const visitors = ground ? [] : null;
  if (land) {
    cover(ctx, world, pal, eye, ways, visitors);
    rivers(ctx, world, pal, eye, visitors);
    if (shape) coastline(ctx, world, shape, pal, eye, visitors);
    borders(ctx, world, pal, eye);
  }
  roads(ctx, ways, pal, eye);

  // Behind a name there is nothing small either, as long as it is large.
  const clear = bare || zoom > ROOMY ? [] : labels.list.filter((l) => l.rows).map((l) => covered(l, zoom, [3, 1, 7]));
  const close = zoom > HAMLETS;
  const hidden = close ? crowded(world, ways) : new Set();
  const later = [];
  const gates = ways.flatMap((r) => r.gates ?? []);
  // Whether there is land below something so wide, and around it.
  const dry = (x, y, wide) => [[-wide - 1, 0], [wide + 1, 0], [0, -1], [0, 1]].every(([a, b]) => level(world, x + a, y + b) > 0);
  // One who walks on it needs the ground alone, as all else stands up around them.
  const all = flat ? within(world, box).filter((f) => f.type === 'field' && !hidden.has(f)) : upright(world, ways, eye, hidden);
  const color = (above) => {
    if (!stains || !land) return null;
    ctx.save();
    if (shape) {
      rising(shape, world, above);
      ctx.clip(shape);
    }
    const washed = wash(ctx, stains, eye, pal, { coarse: quick ? 4 : 2 });
    ctx.restore();
    return washed;
  };
  const washed = ground && color([]);
  const earth = washed ? soil(ctx, washed, pal) : pal.land;
  const own = (f) => {
    if (!ground || !stains) return pal;
    const turf = brushful(stains, f.x, f.y, pal);
    return { ...pal, turf, land: EARTH.has(f.type) ? earth : f.type === 'town' || f.type === 'hamlet' ? pal.land : turf };
  };
  for (const draw of visitors ?? []) draw(own);
  for (const f of all) {
    if (f.type === 'town' || f.type === 'hamlet') Object.assign(f, { lit: lit.has(f.path), dry });
    if (f.type === 'peak') Object.assign(f, { fire: fires.has(f.path), gates: gates.filter((g) => g.peak === f.path) });
    if (!LARGE.has(f.type) && clear.some((b) => f.x > b[0] && f.x < b[2] && f.y > b[1] && f.y < b[3])) continue;
    if (f.type === 'hamlet' && !close) continue;
    // From afar towns stand out from everything around them.
    if (f.type === 'town' && !close) later.push(f);
    else if (f.draw) f.draw(ctx, own(f));
    else DRAW[f.type](ctx, f, own(f), eye);
  }
  for (const t of later) town(ctx, t, pal, eye);

  if (!ground) color(all);
  if (flat) {
    lay(ctx, paper, box, over);
    ctx.restore();
    return [];
  }
  capital(ctx, world.capital, pal, eye);
  for (const l of labels.list) if (DRAW[l.type] && eye.near(l.x, l.y, l.size * 1.6)) DRAW[l.type](ctx, l, pal, eye);
  frame(ctx, pal, eye);
  trimmings(ctx, pal, eye);
  if (!bare) title(ctx, world, pal, made, eye);
  lay(ctx, paper, box, over);
  ctx.restore();
  const marks = names ? place(ctx, world, labels, { roads: ways, only: stepAt(zoom), scale: Number(names) }) : [];
  write(ctx, marks, { view, fit, width, height, pal, trunk: world.trunk });
  return marks;
}
