// Draws the land as it was, away from the page. Each moment is sent back as a
// finished picture, and the page fades from one to the next.

import { drawLand } from './draw-land.js';
import { letter } from './names.js';
import { parchment, shallows, wash } from './paper.js';
import { Past } from './past.js';
import { PALETTES } from './pen.js';
import { build } from './world.js';

const FONTS = { Fell: 'fell', 'Fell Italic': 'fell-italic', 'Fell Caps': 'fell-caps', Uncial: 'uncial' };

let past = null;
let colors = null;
const papers = {};
const canvas = new OffscreenCanvas(8, 8);
// Drawn without the graphics card, which the page needs for itself.
const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });

async function open({ land, annals, labels, trunk, tints }) {
  await Promise.all(Object.entries(FONTS).map(async ([name, file]) => {
    const font = new FontFace(name, `url(/fonts/${file}.ttf)`);
    self.fonts.add(await font.load());
  }));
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
  drawLand(ctx, f.world, view, {
    width, height, pal, fit, names, quick: true, labels: f.labels, roads: [], made: [], fires: new Set(f.fires.map((p) => p.path)), lit: new Set(),
    paper: (papers[look] ??= parchment(moon)),
    water: shallows(f.world, pal),
    paint: wash(f.world, f.heat, (s) => [past.x[s], past.y[s]], (h) => colors[look][h], pal),
  });
  const picture = canvas.transferToImageBitmap();
  const fires = f.fires.map(({ x, y, w, h }) => ({ x, y, w, h }));
  postMessage({ picture: { id, picture, fires, counts: f.counts, files: f.files, lands: f.lands, took: performance.now() - began } }, [picture]);
}

onmessage = async ({ data }) => {
  try {
    if (data.open) await open(data.open);
    if (data.draw) draw(data.draw);
  } catch (error) {
    postMessage({ trouble: error.message });
  }
};
