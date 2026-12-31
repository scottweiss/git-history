// Shapes the land away from the page, so the map never stutters.
import { build, pave } from './world.js';

let world = null;
onmessage = ({ data }) => {
  if (data.land) {
    world = build(data.land);
    postMessage({ world });
  }
  if (data.roads && world) postMessage({ roads: pave(world, data.roads) });
};
