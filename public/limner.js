// One of the hands that draw the land. The page asks for a piece of the sheet,
// as close as it is looked at, and gets it back as a finished picture.

import { drawLand } from './draw-land.js';
import { FONTS } from './fonts.js';
import { paper } from './paper.js';
import { PALETTES } from './pen.js';

// The graphics card draws fastest, and thin lines best. While it is out of reach
// it goes without.
const [card, plain] = [false, true].map((willReadFrequently) => new OffscreenCanvas(8, 8).getContext('2d', { alpha: false, willReadFrequently }));

let land = { world: null, labels: null, roads: [], stains: null };
let heard = 0; // the number of the last news from the one who shapes the land
const waiting = [];

function draw({ k, x, y, width, height, dpr, fit, look, ...how }) {
  const pal = PALETTES[look];
  const ctx = card.isContextLost?.() ? plain : card;
  Object.assign(ctx.canvas, { width, height });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawLand(ctx, land.world, { k, x: x / dpr, y: y / dpr }, {
    ...how, width: width / dpr, height: height / dpr, pal, fit, paper: paper(look), labels: land.labels, roads: land.roads,
    stains: land.stains && new Map([...land.stains].map(([i, field]) => [pal.houses[i] ?? pal.plain, field])),
  });
  return ctx.canvas.transferToImageBitmap();
}

// The first close look at a land takes far longer than any later one, as there is
// much to work out. One who has nothing to do takes it before anybody asks.
const CLOSER = [2, 5, 14];
let last = null; // what was drawn last
let looked = { world: null, times: 0 };
let rest = null;
function practice() {
  const { world } = land;
  if (looked.world !== world) looked = { world, times: 0 };
  if (!last || looked.times === CLOSER.length) return;
  const k = last.fit * CLOSER[looked.times++];
  const [x, y] = world.rivers[0]?.line.slice(-2) ?? [world.capital.x, world.capital.y];
  rest = setTimeout(practice, 50);
  try {
    draw({ ...last, k, x: 100 - x * k * last.dpr, y: 100 - y * k * last.dpr, width: 200, height: 200 }).close();
  } catch {
    // It will be told when someone asks for that piece.
  }
}

// What was asked for has to wait for the news that the page had when it asked.
function work() {
  while (waiting.length && waiting[0].heard <= heard) {
    const { id, heard: _, ...job } = waiting.shift();
    try {
      const picture = draw(job);
      postMessage({ id, picture }, [picture]);
      last = job;
    } catch (error) {
      postMessage({ id, trouble: error.stack });
    }
  }
  clearTimeout(rest);
  rest = setTimeout(practice, 300);
}

onmessage = async ({ data }) => {
  await FONTS;
  if (data.port) {
    data.port.onmessage = ({ data: { told, ...news } }) => {
      if (news.world) land = { roads: [], stains: null };
      Object.assign(land, news);
      heard = told;
      work();
    };
    postMessage({ ready: true });
    paper(data.look); // which is needed first, and takes a while
  } else {
    waiting.push(data);
    work();
  }
};
