// Draws the land as it was, away from the page. Each moment is sent back as a
// finished picture, and the page fades from one to the next.

import { drawLand } from './draw-land.js';
import { FONTS } from './fonts.js';
import { smoke } from './heights.js';
import { cutting } from './letters.js';
import { letter } from './names.js';
import { paper, soak } from './paper.js';
import { Past } from './past.js';
import { PALETTES } from './pen.js';
import { build } from './world.js';

let past = null;
let colors = null;
const canvas = new OffscreenCanvas(8, 8);
// Drawn without the graphics card, which the page needs for itself.
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });

async function open({ land, annals, labels, trunk, tints }) {
  await FONTS;
  colors = tints;
  const world = Object.assign(build(land), { trunk });
  past = new Past(world, land, annals, labels, (away) => letter(ctx, away));
  // Where each deed was done: at the file that is touched the least, since the
  // ones that nearly every deed touches tell nothing about it.
  const { deeds, paths } = annals;
  const often = new Int32Array(paths.length);
  for (const [, , list] of deeds) for (let i = 0; i < list.length; i += 2) often[list[i]]++;
  const [x, y] = [new Float32Array(deeds.length), new Float32Array(deeds.length)];
  deeds.forEach(([, , list], d) => {
    let best = -1;
    for (let i = 0; i < list.length; i += 2) if (best < 0 || often[list[i]] < often[best]) best = list[i];
    const site = best < 0 ? -1 : past.site[best];
    [x[d], y[d]] = site < 0 ? [world.capital.x, world.capital.y] : [past.x[site], past.y[site]];
  });
  const names = past.provinces.map((p) => ({ path: p.path, kind: past.kinds.get(p.id), lost: Boolean(p.lost) }));
  postMessage({ ready: { x, y, events: past.events, names, owner: past.owner } }, [x.buffer, y.buffer]);
}

function draw({ id, at, half, only, view, width, height, dpr, fit, moon, names }) {
  const began = performance.now();
  const f = past.frame(at, half, only);
  const look = moon ? 'moon' : 'day';
  const pal = PALETTES[look];
  Object.assign(canvas, { width: Math.round(width * dpr), height: Math.round(height * dpr) });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // The page writes the date itself, as two dates would blur while they fade.
  const marks = drawLand(ctx, f.world, view, {
    width, height, pal, fit, names, bare: !names, quick: true, labels: f.labels, roads: [], made: [], fires: new Set(f.fires.map((p) => p.path)), lit: new Set(),
    paper: paper(look),
    stains: soak(f.heat.map(([s, much, h]) => [past.x[s], past.y[s], much, colors[look][h]])),
  });
  const picture = canvas.transferToImageBitmap();
  // The page lets smoke rise over it, and shows the names there once more.
  const fires = f.fires.map(({ x, y, w, h, seed }) => ({ x, y, w, h, seed }));
  const above = fires.flatMap((p) => cutting(marks, smoke(p, view).box, { view, fit, width, height, pal, trunk: f.world.trunk }, dpr) ?? []);
  postMessage({ picture: { id, picture, above, fires, counts: f.counts, files: f.files, lands: f.lands, took: performance.now() - began } }, [picture, ...above.map((o) => o.picture)]);
}

onmessage = async ({ data }) => {
  try {
    if (data.open) await open(data.open);
    if (data.draw) draw(data.draw);
  } catch (error) {
    postMessage({ trouble: error.message });
  }
};
