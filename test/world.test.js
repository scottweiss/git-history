import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lay, name, plain } from '../public/names.js';
import { CELL, HIGH, WIDE, along, build, contour, finder, node, path, pave } from '../public/world.js';
import { survey } from '../src/survey.js';
import { files } from './helpers.js';

const land = (list) => ({ name: 'Test', provinces: survey(list, null, 'Test').provinces });
const big = () => land([
  ...files(90, 'app/pages'), ...files(60, 'app/parts'), ...files(50, 'server/api'), ...files(40, 'test/unit'), ...files(20, 'docs'), { path: 'a.md', bytes: 5 },
]);

test('every file stands on dry land in its own province', () => {
  const l = big();
  const w = build(l);
  for (const p of l.provinces) {
    for (const [file] of p.files) {
      const [x, y, id] = w.spots[file];
      assert.ok(w.high[node(x, y)] > 0, `${file} is at sea`);
      assert.equal(w.provinces[id].path, p.path);
    }
  }
});

test('the same survey always makes the same world', () => {
  assert.deepEqual(build(big()).spots, build(big()).spots);
});

test('coasts close and stay on the sheet', () => {
  for (const line of build(big()).coast) {
    assert.ok(Math.hypot(line[0] - line.at(-2), line[1] - line.at(-1)) < 0.01);
    line.forEach((v, i) => assert.ok(v > 0 && v < (i % 2 ? HIGH : WIDE)));
  }
});

test('rivers reach water, or another river', () => {
  const { rivers, high } = build(big());
  assert.ok(rivers.length);
  const beds = rivers.map((r) => r.line);
  for (const line of beds) {
    const [x, y] = line.slice(-2);
    const joins = beds.some((o) => o !== line && o.some((v, i) => i % 2 === 0 && Math.hypot(v - x, o[i + 1] - y) < 3 * CELL));
    assert.ok(high[node(x, y)] <= 0 || joins);
  }
});

test('all roads from the capital lead back to it', () => {
  const w = build(big());
  for (const [x, y] of Object.values(w.spots).slice(0, 50)) {
    const line = path(w.home, x, y);
    assert.ok(Math.hypot(line.at(-2) - w.capital.x, line.at(-1) - w.capital.y) < 15);
  }
  const [road] = pave(w, [['app/pages', 'server', 1], ['app/pages', 'nowhere', 1]].map((r) => r.map((v) => (v === 'server' ? w.provinces.find((p) => p.path.startsWith('server')).path : v))));
  assert.ok(road.parts.length);
});

test('tiny and empty repos have a map too', () => {
  assert.ok(build(land([{ path: 'a.js', bytes: 10 }])).coast.length);
  assert.ok(build(land([])).coast.length);
});

test('a file that is not on the trunk is placed beside its neighbors', () => {
  const w = build(big());
  const find = finder(w);
  assert.equal(w.provinces[find('app/pages/brand-new.js')[2]].path, 'app/pages');
  assert.equal(find('zzz/unknown.js').length, 3);
});

test('a contour goes around what is high', () => {
  const f = Float32Array.from([0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0]);
  const [line, ...more] = contour(f, 5, 4, 1);
  assert.equal(more.length, 0);
  assert.deepEqual(line.slice(0, 2), line.slice(-2));
});

test('a point along a line', () => {
  assert.deepEqual(along([0, 0, 10, 0, 10, 10], 0.75), [10, 5]);
});

test('names suit the land', () => {
  assert.equal(plain('delivery_runtime'), 'Delivery Runtime');
  assert.equal(plain('.github'), 'Github');
  assert.match(name({ path: 'tests/unit' }, 'wood'), /Unit/);
  assert.equal(lay([{ type: 'tree', province: 1 }, { type: 'peak', province: 1 }]).get(1), 'rock');
});
