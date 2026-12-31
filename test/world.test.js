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

test('the castle and its name hide no summit', () => {
  for (const many of [3, 6, 20]) {
    const w = build(land([...files(many, 'src', 30000).map((f) => ({ ...f, path: f.path.slice(4) })), ...files(60, 'app/pages'), ...files(60, 'test/unit')]));
    const peaks = w.features.filter((f) => f.type === 'peak');
    assert.ok(peaks.length > many);
    for (const { path, x, y, h } of peaks) {
      const [dx, dy] = [Math.abs(x - w.capital.x), y - h - w.capital.y];
      assert.ok(dx > 26 || dy > 30 || dy < -36, `${path} is behind the walls or the name`);
      assert.ok(w.high[node(x, y)] > 0, `${path} is at sea`);
    }
  }
});

test('hills keep away from the shore', () => {
  for (const f of build(land([...files(90, 'app/pages', 300), ...files(90, 'server/api', 500)])).features) {
    if (f.type === 'hill') assert.ok(f.inland > 0.5 * f.w, `${f.path} runs into the sea`);
  }
});

test('hamlets stand on open ground, out of the towns and off each other', () => {
  const crowd = (n) => Array.from({ length: 10 }, (_, a) => [files(60, `web/area${a}`), ...Array.from({ length: 20 }, (_, i) => files(2, `web/area${a}/part${i}`))]).flat(2).concat(files(n, 'app/parts'));
  for (const others of [60, 4000]) {
    const w = build(land(crowd(others)));
    assert.ok(w.hamlets.length > 20);
    w.hamlets.forEach((h, i) => {
      assert.ok(w.high[node(h.x, h.y)] > 0, `${h.path} is at sea`);
      assert.ok(!w.towns.some((t) => Math.hypot((t.x - h.x) / (3.5 * t.size), (t.y - h.y) / (1.75 * t.size)) < 1), `${h.path} is in a town`);
      assert.ok(!w.hamlets.some((o, j) => j > i && Math.abs(o.x - h.x) < 8 && Math.abs(o.y - h.y) < 5), `${h.path} stands on another`);
    });
  }
});

test('pyramids and mills stand on firm ground, out of the rivers and the towns', () => {
  const as = (end, list) => list.map((f, i) => ({ ...f, path: f.path.replace('.js', end), bytes: i % 9 ? f.bytes : 3e5 * (1 + i) }));
  let [all, bad] = [0, []];
  for (const n of [20, 60, 150, 400]) {
    const w = build(land([...files(90, 'app/pages'), ...files(50, 'server/api'), ...files(n, 'web/pages'), ...as('.json', files(n, 'fixtures/api')), ...as('.md', files(n, 'handbook')), ...as('.json', files(12, 'web/pages'))]));
    for (const f of w.features.filter((o) => o.type === 'pyramid' || o.type === 'mill')) {
      const base = [-0.45, -0.2, 0, 0.2, 0.45].map((k) => [f.x + k * f.w, f.y]);
      const town = w.towns.some((t) => Math.abs(t.x - f.x) < f.w * 0.4 && Math.abs(t.y - f.y) < 4);
      const river = w.rivers.some(({ line }) => base.some(([x, y]) => line.some((v, i) => i % 2 === 0 && Math.hypot(v - x, line[i + 1] - y) < 2.5)));
      all++;
      if (town || river || base.some(([x, y]) => w.high[node(x, y)] <= 0)) bad.push(`${f.type} ${f.path}`);
    }
  }
  assert.ok(all > 20, 'there are hardly any');
  assert.deepEqual(bad, []);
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

const points = (line) => line.flatMap((v, i) => (i % 2 ? [] : [[v, line[i + 1]]]));
const sides = (line) => points(line).slice(1).map((p, i) => [[line[2 * i], line[2 * i + 1]], p]);
const spot = ([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`;
// A land where every province has a road to every other. With 40 files in each there
// is a spring in the way and a fork at a river, and with 72 two roads share a bridge.
const paved = (many) => {
  const w = build(land(['app', 'server', 'test', 'docs', 'tools'].flatMap((f) => files(many, `${f}/main`))));
  return [w, pave(w, w.provinces.flatMap((a, i) => w.provinces.slice(i + 1).map((b) => [a.path, b.path, 0.5])))];
};

test('where many go the same way there is one road', () => {
  const [w, roads] = paved(40);
  assert.equal(roads.length, 15);
  const parts = roads.flatMap((r) => r.parts);
  const all = parts.flatMap((p) => sides(p.line).map((side) => side.map(spot).sort().join(' to ')));
  assert.equal(new Set(all).size, all.length);
  // Who travels from one end to the other never leaves it.
  const on = new Set(parts.flatMap((p) => points(p.line).map(spot)));
  for (const { from, to, line } of roads) {
    assert.ok(points(line).every((p) => on.has(spot(p))), `${from} to ${to} leaves the road`);
    assert.ok(sides(line).every(([[a, b], [c, d]]) => Math.hypot(c - a, d - b) < 16), `${from} to ${to} has a hole`);
  }
  // The more of them there are, the more it is worn.
  const [a, b] = w.provinces.map((p) => p.path);
  assert.deepEqual([[0.6], [0.6, 0.8]].map((list) => pave(w, list.map((worn) => [a, b, worn])).flatMap((r) => r.parts)[0].worn.toFixed(2)), ['0.60', '1.00']);
});

test('roads go around trees and fields', () => {
  const w = build(land(['test/app', 'test/server', 'docs/main', 'docs/tools'].flatMap((f) => files(200, f))));
  const roads = pave(w, w.provinces.flatMap((a, i) => w.provinces.slice(i + 1).map((b) => [a.path, b.path, 0.5])));
  const way = roads.flatMap((r) => r.parts).filter((p) => !p.sea).flatMap((p) => sides(p.line));
  // They stay where they are at a bridge, at the shore and where they end.
  const fixed = [...roads.flatMap((r) => [r.line.slice(0, 2), r.line.slice(-2), ...r.bridges])];
  const met = w.features.filter((f) => (f.type === 'tree' || f.type === 'field') && f.inland > 12 && !fixed.some(([x, y]) => Math.hypot(x - f.x, y - f.y) < 14));
  assert.ok(met.length > 300);
  for (const { path, type, x, y } of met) {
    const far = Math.min(...way.map(([[a, b], [c, d]]) => {
      const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
      return Math.hypot(a + (c - a) * t - x, b + (d - b) * t - y);
    }));
    assert.ok(far > 1.4, `the ${type} ${path} stands on a road`);
  }
});

test('roads cross rivers on bridges, and the sea by ferry', () => {
  for (const many of [40, 72]) {
    const [w, roads] = paved(many);
    const bridges = roads.flatMap((r) => r.bridges);
    const [dry, sea] = [false, true].map((at) => roads.flatMap((r) => r.parts.filter((p) => p.sea === at)));
    assert.ok(bridges.length && sea.length);
    for (const { line } of sea) assert.ok(w.high[node(...along(line, 0.5))] <= 0, 'a ferry on land');
    const left = ([[ax, ay], [bx, by]], [x, y]) => (bx - ax) * (y - ay) > (by - ay) * (x - ax);
    const cross = (p, q) => left(p, q[0]) !== left(p, q[1]) && left(q, p[0]) !== left(q, p[1]);
    const near = (x, y, r) => bridges.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
    const rivers = w.rivers.flatMap((r) => sides(r.line));
    const met = dry.flatMap((p) => sides(p.line)).filter((side) => rivers.some((r) => cross(side, r)));
    const ends = dry.flatMap((p) => [p.line.slice(0, 2), p.line.slice(-2)]);
    for (const [[x, y]] of met) assert.ok(near(x, y, 12), `no bridge at ${x}, ${y}`);
    for (const [x, y] of bridges) {
      assert.equal(near(x, y, 8), 1);
      assert.ok(met.some(([[a, b]]) => Math.hypot(a - x, b - y) < 12), `a bridge on dry land at ${x}, ${y}`);
      assert.ok(w.rivers.every(({ line: [a, b] }) => Math.hypot(a - x, b - y) > 5), 'a bridge over a spring');
      assert.ok(ends.filter(([a, b]) => Math.hypot(a - x, b - y) < 3).length < 3, 'a fork on a bridge');
    }
  }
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
