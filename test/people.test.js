import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AFIELD, YARD } from '../public/beasts.js';
import { sight } from '../public/figures.js';
import { FIGURE, WITH, campfire, clad, sailor, scarecrow, stand } from '../public/folk.js';
import { encloses } from '../public/grid.js';
import { CLOSEST } from '../public/letters.js';
import { man } from '../public/people.js';
import { Eye, PALETTES } from '../public/pen.js';
import { outlines, town } from '../public/towns.js';
import { Canvas, Witness, tidy } from './canvas.js';

const FIT = 0.6;
const drawn = (look, paint) => {
  const pen = new Canvas().getContext();
  paint(pen, PALETTES[look]);
  tidy(pen);
  return { marks: pen.marks, sum: pen.sum };
};
const SEEDS = [1, 7, 23, 104, 977];

// How people stand on the land, in some of the clothes they wear, and their animals.
const CLOTHES = [{ hat: 'bare', over: 'straw', sleeves: 'card' }, { gown: true, over: 'scarf', skin: 3 }, { hat: 'hood', beard: 'grey', hose: 'card', sleeves: 'linen' }, { hat: 'kettle', cloth: 'madder' }];
const still = {
  ...Object.fromEntries(Object.entries(YARD).map(([name, full]) => [`${name} in a yard`, full])),
  ...Object.fromEntries(Object.entries(AFIELD).map(([name, full]) => [`${name} out on the land`, full])),
  ...Object.fromEntries(Object.entries(WITH).map(([name, pose], i) => [`one with ${name || 'nothing'}`, clad(CLOTHES[i % CLOTHES.length], ['woad', 'weld', 'moss'][i % 3], pose)])),
  sailor: sailor([0.3, -0.2]), 'sailor with a spyglass': sailor([0.3, -0.2], { glass: true }), captain: sailor([0.2, 0.1], { cap: true }), 'ship\'s boy': sailor([0.2, 0.1], { tall: 0.7 }), scarecrow, campfire,
};

test('whoever stands on the land can be drawn in full by day and by night, and always the same way', () => {
  assert.ok(Object.keys(still).length > 40, `only ${Object.keys(still).length} kinds`);
  for (const [name, full] of Object.entries(still)) for (const seed of SEEDS) for (const zoom of [40, CLOSEST]) {
    const paint = (pen, pal) => assert.ok(stand(pen, full, 3, 4, pal, new Eye(FIT * zoom, FIT), { seed }), `there is no ${name} at ${zoom}x`);
    try {
      assert.deepEqual(drawn('day', paint), drawn('day', paint), 'it changes');
      assert.ok(drawn('moon', paint).marks > 20, 'there is nearly nothing');
    } catch (e) {
      e.message = `${name}, number ${seed}, at ${zoom}x: ${e.message}`;
      throw e;
    }
  }
  // From afar they are only a part of the drawing that they belong to.
  const pen = new Canvas().getContext();
  assert.equal(stand(pen, still.sailor, 3, 4, PALETTES.day, new Eye(FIT * 12, FIT)), false);
  assert.equal(pen.marks, 0);
});

test('the closer one comes, the more there is to see of somebody', () => {
  const pose = { hands: [[-0.86, -3.1], [1.4, -3.5]] };
  for (const [i, who] of CLOTHES.entries()) for (const look of ['day', 'moon']) {
    const marks = [2, 5, 7, 11.6].map((scale) => drawn(look, (pen, pal) => man(pen, who, pose, pal.houses[i], pal, sight(scale))).marks);
    assert.ok(marks.every((n, j) => !j || n > marks[j - 1]), `number ${i} by ${look}: ${marks}`);
    assert.ok(marks.at(-1) > 3 * marks[0], `number ${i} by ${look}: ${marks}`);
  }
});

test('people of one trade are not all the same person', () => {
  for (const name of ['sailor', 'captain']) {
    const all = new Set(Array.from({ length: 40 }, (_, seed) => drawn('day', (pen, pal) => stand(pen, still[name], 3, 4, pal, new Eye(FIT * CLOSEST, FIT), { seed })).sum));
    assert.ok(all.size > 12, `there are only ${all.size} who could be a ${name}`);
  }
});

test('in a town one can see nearly everybody, and nobody is right behind the gate', () => {
  let [all, hidden] = [0, 0];
  for (let i = 0; i < 30; i++) {
    const t = { x: 300, y: 200, size: 1.5 + 0.1 * i, name: `town ${i}` };
    const walled = t.size > 2.9;
    const pen = new Witness(FIGURE);
    town(pen, t, PALETTES.day, new Eye(FIT * CLOSEST, FIT));
    tidy(pen);
    const people = pen.met.filter(({ size }) => [1.1, 0.75].some((tall) => Math.abs(size - tall) < 1e-6));
    const houses = outlines({ ...t, type: 'town' });
    const low = t.y + t.size * 1.75;
    for (const { x, y, size } of people) {
      all++;
      hidden += houses.some(({ foot, line }) => foot > y && encloses(line, x, y - 0.85 * size));
      assert.ok(!walled || Math.abs(x - t.x) > 2 || y > low || y < low - 3.9, `somebody in ${t.name} is behind the gate`);
    }
  }
  assert.ok(all > 180, `only ${all} people live in 30 towns`);
  assert.ok(hidden < 0.04 * all, `${hidden} of ${all} are behind a house`);
});
