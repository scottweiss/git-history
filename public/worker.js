// Shapes the land away from the page, so the map never stutters, and tells the
// page and the hands that draw.

import { FONTS } from './fonts.js';
import { place } from './letters.js';
import { letter } from './names.js';
import { grain, prints, soak } from './paper.js';
import { pave } from './roads.js';
import { build } from './world.js';

const ctx = new OffscreenCanvas(8, 8).getContext('2d');
const hands = new Map();
let world = null;
let land = {}; // what the hands know of it
let told = 0;
let lettering = 1; // how large the small names are, which is more in a small window

// All news is numbered, so that a hand knows whether it has heard as much as the
// page. `more` is only for the page.
function tell(news, more) {
  told++;
  for (const port of hands.values()) port.postMessage({ ...news, told });
  postMessage({ ...news, ...more, told });
}

const marks = () => place(ctx, world, land.labels, { roads: land.roads, scale: lettering });

const does = {
  // One that comes later hears all of it at once.
  hand({ id, port }) {
    hands.set(id, port);
    port.postMessage({ ...land, told });
  },
  leave: (id) => hands.delete(id),
  // The page lays it over all that the hands have drawn.
  grain(look) {
    tell({}, { grain: { look, fibers: grain(look === 'moon').transferToImageBitmap() } });
  },
  async land(survey) {
    await FONTS;
    world = build(survey);
    const { spots, travel, home, ...shape } = world;
    const labels = letter(ctx, world);
    land = { world: shape, labels, roads: [], stains: null };
    // Its roads are next, and only they show where there is room for the names.
    tell({ world: shape, labels }, { world, marks: [] });
  },
  lettering(much) {
    lettering = much;
    if (world) tell({}, { marks: marks() });
  },
  // A tree in the middle of a road goes, and its name with it. But nobody has to wait for
  // the names to draw the land, so the colors go first.
  roads(list) {
    land.roads = pave(world, list);
    tell({ roads: land.roads });
    setTimeout(() => next(() => tell({}, { marks: marks() })));
  },
  // Where work was done: [x, y, how much, which color].
  spots(list) {
    land.stains = soak(list, land.stains);
    tell({ stains: land.stains }, { stains: null, prints: prints(land.stains) });
  },
};

// One thing after the other, in the order they came.
let busy = Promise.resolve();
const next = (work) => {
  busy = busy.then(work).catch((error) => postMessage({ trouble: error.stack }));
};
onmessage = ({ data }) => next(async () => {
  for (const [what, about] of Object.entries(data)) await does[what](about);
});
