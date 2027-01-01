import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, Ground, PACE, TALL } from '../public/realm/body.js';
import { CELLAR, PLACES, SHELF, TOP, plan } from '../public/realm/keep.js';
import { Relief } from '../public/realm/relief.js';
import { level } from '../public/grid.js';
import { build } from '../public/world.js';
import { survey } from '../src/survey.js';
import { everything } from './helpers.js';

const world = build({ name: 'here', ...survey(everything(), null, 'here') });
const relief = new Relief(world);
const ground = await Ground.make(relief, { capital: world.capital });
const shelf = ground.box(SHELF);

// Walks from one spot to the next, as the castle measures them, and says where it got to.
function walk(body, spots, seconds = 12) {
  const { x, z } = ground.home;
  for (const [a, b] of spots) {
    for (let t = 0; t < seconds; t += 1 / 60) {
      const [fx, , fz] = body.feet;
      const [dx, dz] = [x + a - fx, z + b - fz];
      const far = Math.hypot(dx, dz);
      if (far < 0.25) break;
      body.go([(dx / far) * PACE.walk, (dz / far) * PACE.walk], 1 / 60);
    }
  }
  const [fx, fy, fz] = body.feet;
  return [fx - x, fy - ground.home.y, fz - z];
}
const near = ([x, y, z], [a, b, c], far = 0.6) => assert.ok(Math.hypot(x - a, y - b, z - c) < far, `${[x, y, z].map((v) => v.toFixed(2))} is not ${[a, b, c]}`);

test('the land one walks on is the land on the map', () => {
  let [land, wrong] = [0, 0];
  for (let y = 20; y < 1230; y += 13) for (let x = 20; x < 1980; x += 13) {
    const h = level(world, x, y);
    if (Math.abs(h) < 4 || Math.hypot(x - world.capital.x, y - world.capital.y) < 60) continue;
    land++;
    if (h > 0 !== relief.height(x, y) > 0) wrong++;
  }
  assert.ok(land > 5000);
  assert.ok(wrong / land < 0.01, `${wrong} of ${land}`);
  const peak = world.features.filter((f) => f.type === 'peak').sort((a, b) => b.h - a.h)[0];
  assert.ok(relief.height(peak.x, peak.y) > peak.h * 0.6);
});

test('one stands on the ground that one sees', () => {
  for (const f of world.features.filter((f) => f.type === 'tree').slice(0, 200)) {
    const gap = ground.floor(f.x + 3, f.y) - relief.height(f.x + 3, f.y);
    assert.ok(Math.abs(gap) < 0.15, `${gap}`);
  }
});

test('the gate leads through the yard and the hall to the throne and the library', () => {
  const { x, z } = ground.home;
  const body = new Body(ground, x, z + 14);
  near(walk(body, [[0, 2], [-3.5, -7], [-3.5, -12], [-3.4, -24]]), [-3.4, 0.25, -24]);
  near(walk(body, [[-4, -12], [1.5, -14], [5, -14], [5, -19.5]]), [5, 0, -19.5]);
  // Nobody walks through a wall.
  const [far] = walk(body, [[30, -19.5]], 4);
  assert.ok(far < 7.5, `${far}`);
});

test('the great tower can be climbed to its top', () => {
  const { x, z } = ground.home;
  const body = new Body(ground, x - 9, z - 22, ground.home.y + 0.1);
  const round = [[-12.95, -21.95], [-12.95, -26.05], [-17.05, -26.05], [-17.05, -21.95]];
  const at = walk(body, [...Array.from({ length: 5 }, () => round).flat(), round[0], [-13, -24], [PLACES.lens[0], PLACES.lens[2]]]);
  near(at, [PLACES.lens[0], TOP, PLACES.lens[2]]);
});

test('the shelf hides the only way to the altar in the cellar', () => {
  const { x, z } = ground.home;
  const way = [[9, -28.4], [9, -12.3], [6.5, -12.3], [3.5, -15], [3.2, -22.8], [0, -23.2], [-3, -22], [-6, -18], [-8.2, -16], [-8.2, -13.2]];
  const body = new Body(ground, x + 6.5, z - 28.3, ground.home.y + 0.1);
  assert.ok(walk(body, way.slice(0, 1), 3)[0] < 7.5);
  ground.remove(shelf);
  near(walk(body, way), [-8.2, CELLAR, -13.2]);
});

test('the cellar is dry even where the castle stands low', async () => {
  const by = relief.ground - 2;
  const low = Object.create(relief, { at: { value: relief.at.map((h) => h - by) }, ground: { value: 2 } });
  const there = await Ground.make(low, { capital: world.capital });
  const body = new Body(there, there.home.x - 3, there.home.z - 18, there.home.y + CELLAR + 0.5);
  for (let t = 0; t < 120; t++) body.go([0, 0], 1 / 60);
  assert.ok(Math.abs(body.feet[1] - there.home.y - CELLAR) < 0.1, `${body.feet}`);
});

test('every part of the castle has a size, and a person fits under every door', () => {
  for (const { from, to } of plan) for (const i of [0, 1, 2]) assert.ok(to[i] - from[i] > 0.01, JSON.stringify([from, to]));
  assert.ok(TALL < 2.5);
});
