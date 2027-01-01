import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lay, name, plain } from '../public/names.js';
import { CELL, HIGH, WIDE, along, contour, flood, level, measured, node, spot as point } from '../public/grid.js';
import { sole, visible } from '../public/heights.js';
import { dice } from '../public/noise.js';
import { path, pave } from '../public/roads.js';
import { covers, crowded, found, shape, thin, within } from '../public/standing.js';
import { TRADES, build, finder } from '../public/world.js';
import { survey } from '../src/survey.js';
import { everything, files } from './helpers.js';

const land = (list, name = 'Test') => ({ name, provinces: survey(list, null, name).provinces });
const big = () => land([
  ...files(90, 'app/pages'), ...files(60, 'app/parts'), ...files(50, 'server/api'), ...files(40, 'test/unit'), ...files(20, 'docs'), { path: 'a.md', bytes: 5 },
]);

const points = (line) => line.flatMap((v, i) => (i % 2 ? [] : [[v, line[i + 1]]]));
// A road from every province to every other.
const joined = (w) => pave(w, w.provinces.flatMap((a, i) => w.provinces.slice(i + 1).map((b) => [a.path, b.path, 0.5])));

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

test('a river rises at the foot of a mountain or behind it, and runs into none', () => {
  // In the first two of them a mountain would stand in the way of a river.
  for (const [n, many] of [[19, 26], [28, 12], [1, 20], [2, 20]]) {
    const w = build(land(['app', 'server', 'web'].flatMap((d) => [...files(many, `${d}${n}/main`, 40000), ...files(40, `${d}${n}/main/parts`, 2000)])));
    assert.ok(w.rivers.length > 2);
    for (const { line } of w.rivers) {
      const { parts } = visible(line, w.features.filter((f) => f.type === 'peak'));
      const [x, y] = line;
      assert.ok(parts.length && !parts[0].out, `the river at ${x}, ${y} comes out of the rock`);
      assert.ok(parts.every((p) => !p.into), `the river at ${x}, ${y} runs into the rock`);
    }
  }
});

test('rivers leave hills and fields dry', () => {
  for (const many of [5, 16]) {
    const texts = files(60, 'docs', 400).map((f) => ({ ...f, path: f.path.replace('.js', '.md') }));
    const w = build(land([...files(many, 'app/pages', 30000), ...files(90, 'app/parts'), ...files(many, 'server/api', 50000), ...files(90, 'test/unit'), ...texts]));
    const water = w.rivers.flatMap(({ line }) => points(line));
    const wet = w.features.filter((f) => ['hill', 'dune', 'field'].includes(f.type)).filter((f) => {
      const [half, , low] = shape(f);
      const [wide, high, down] = f.type === 'field' ? [half * 1.1, half * 0.6, 0] : [half, low * 0.6, low * 0.5];
      return water.some(([x, y]) => Math.hypot((x - f.x) / wide, (y - f.y - down) / high) < 1);
    });
    assert.deepEqual(wet.map((f) => `${f.type} ${f.path}`), []);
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

test('the people of a hamlet live from what suits their files, and not from what their neighbors do', () => {
  const w = build(land(everything()));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const next = (h, list) => list.filter((o) => o !== h).reduce((a, b) => (far(a, h) <= far(b, h) ? a : b));
  assert.deepEqual(new Set(w.hamlets.map((h) => h.trade)), new Set(Object.keys(TRADES)));
  let [turned, pairs] = [0, 0];
  for (const h of w.hamlets) {
    assert.notEqual(next(h, w.hamlets).trade, h.trade, `${h.path} is like the hamlet beside it`);
    const like = next(h, [...w.hamlets.filter((o) => o.trade === h.trade), { x: 1e9, y: 0 }]);
    if (far(like, h) < 75) {
      pairs++;
      if (like.side !== h.side) turned++;
    }
    const water = Array.from({ length: 24 }, (_, i) => [4, 8, 12, 16, 20, 24, 28].map((r) => [h.x + r * Math.cos(i), h.y + r * Math.sin(i)])).flat();
    const close = water.some(([x, y]) => w.high[node(x, y)] <= 0 || w.rivers.some(({ line }) => points(line).some(([a, b]) => Math.hypot(a - x, b - y) < 5)));
    if (h.trade === 'fisher') assert.ok(close, `there is no water near the fishers of ${h.path}`);
  }
  assert.ok(turned > 0.7 * pairs, `${turned} of ${pairs} are laid out like the next one of their kind`);
  // Tests are woods, and code is rock.
  const share = (folder, ...trades) => {
    const own = w.hamlets.filter((h) => h.path.startsWith(folder));
    return own.filter((h) => trades.includes(h.trade)).length / own.length;
  };
  assert.ok(share('test', 'woodcutter', 'beekeeper', 'shepherd') > share('app', 'woodcutter', 'beekeeper', 'shepherd'));
  assert.ok(share('app', 'smith', 'inn', 'chapel') > share('test', 'smith', 'inn', 'chapel'));
});

test('a new folder changes what is near it, and leaves the rest as it was', () => {
  const tops = ['app/pages', 'app/parts', 'server/api', 'server/jobs', 'web/forms', 'web/views', 'test/unit', 'test/whole'];
  const list = tops.flatMap((top) => Array.from({ length: 24 }, (_, i) => files(3, `${top}/part${i}`))).flat();
  const { provinces, memory } = survey(list, null, 'Test');
  const before = build({ name: 'Test', provinces });
  const was = new Map(before.hamlets.map((h) => [h.path, h]));
  for (const top of ['app/pages', 'server/api', 'web/forms', 'test/unit']) {
    const { hamlets } = build({ name: 'Test', provinces: survey([...list, ...files(3, `${top}/annex`)], memory, 'Test').provinces });
    const added = hamlets.find((h) => h.path === `${top}/annex`);
    assert.ok(added && hamlets.length > 180);
    for (const h of hamlets.filter((o) => Math.hypot(o.x - added.x, o.y - added.y) > 120)) assert.deepEqual(h, was.get(h.path), `${added.path} changes ${h.path}`);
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
    const line = path(w, x, y);
    assert.ok(Math.hypot(line.at(-2) - w.capital.x, line.at(-1) - w.capital.y) < 15);
  }
  const [road] = pave(w, [['app/pages', 'server', 1], ['app/pages', 'nowhere', 1]].map((r) => r.map((v) => (v === 'server' ? w.provinces.find((p) => p.path.startsWith('server')).path : v))));
  assert.ok(road.parts.length);
});

const sides = (line) => points(line).slice(1).map((p, i) => [[line[2 * i], line[2 * i + 1]], p]);
const spot = ([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`;
// With 26 files in each province two roads share a bridge, with 28 one goes by ferry, and
// with 23, 32 and 46 roads meet right beside a river.
const paved = (many) => {
  const w = build(land(['app', 'server', 'test', 'docs', 'tools'].flatMap((f) => files(many, `${f}/main`))));
  return [w, joined(w)];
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
  const roads = joined(w);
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

test('roads lead to the gates of towns and to hamlets, and through nothing else', () => {
  const w = build(land([...everything(), ...['web', 'kit', 'lib'].flatMap((d) => ['pages', 'parts', 'forms'].flatMap((name) => files(6, `${d}/${name}`)))]));
  const roads = joined(w);
  assert.ok(roads.length > 9 && w.towns.length > 6 && w.hamlets.length > 9);
  const within = ({ x, y, size }, [a, b], air) => Math.hypot((a - x) / (3.5 * size + air), (b - y) / (1.75 * size + air)) < 1;
  let arrived = 0;
  for (const { from, to, line } of roads) {
    assert.ok(!points(line).some((p) => w.towns.some((t) => within(t, p, -1.5))), `the road from ${from} to ${to} runs through a town`);
    for (const [path, end] of [[from, line.slice(0, 2)], [to, line.slice(-2)]]) {
      const { id } = w.provinces.find((p) => p.path === path);
      const [towns, hamlets] = [w.towns, w.hamlets].map((list) => list.filter((h) => h.province === id));
      if (!id || !(towns.length + hamlets.length)) continue;
      arrived++;
      assert.ok((towns.length ? towns.map((t) => [t.x, t.y + 1.75 * t.size + 2]) : hamlets.map((h) => [h.x, h.y + 3.4])).some(([x, y]) => Math.hypot(x - end[0], y - end[1]) < 1), `the road from ${from} to ${to} ends nowhere`);
    }
  }
  assert.ok(arrived > 9);
  // What still is in the way is not drawn.
  const gone = crowded(w, roads);
  const way = roads.flatMap((r) => r.parts).filter((p) => !p.sea).flatMap(({ line, worn }) => {
    const run = measured(line);
    return Array.from({ length: Math.ceil(2 * run.long) }, (_, i) => [...point(run, i / 2), worn]);
  });
  const left = Object.groupBy(w.features.filter((f) => !gone.has(f)), (f) => f.type);
  assert.ok(left.tree.length > 50 && left.hill.length > 50 && left.field.length > 9);
  for (const { path, type, x, y } of [...left.tree, ...(left.tuft ?? [])]) assert.ok(!way.some(([a, b, worn]) => Math.hypot(a - x, b - y) < 0.75 + 0.55 * Math.min(1, worn)), `the ${type} ${path} stands on a road`);
  for (const f of [...left.hill, ...left.field]) {
    const [half, , low] = shape(f);
    assert.ok(!way.some(([x, y]) => Math.abs(x - f.x) < 0.6 * half && y < f.y + 0.6 * low && y > f.y - (f.type === 'field' ? 0.6 * low : 0.5)), `a road goes across the ${f.type} ${f.path}`);
  }
});

test('nothing hides what there is to see, and nothing stands in something else', () => {
  const parts = (...folders) => folders.flatMap((d) => ['pages', 'parts', 'forms'].flatMap((name) => files(6, `${d}/${name}`)));
  const lands = [
    [...everything(), ...parts('tests', 'spec', 'e2e', '__tests__')],
    [...everything(), ...parts('web/test', 'kit/test', 'lib/test')],
    ['app', 'server', 'web'].flatMap((d) => [...files(30, `${d}1/main`, 40000), ...files(40, `${d}1/main/parts`, 2000)]),
    [...files(300, 'docs/main').map((f) => ({ ...f, path: f.path.replace('.js', '.md') })), ...files(40, 'app/core')],
    [...files(400, 'generated/a'), ...files(400, 'generated/b'), ...['web', 'kit', 'lib', 'app', 'api', 'cli'].flatMap((d) => files(20, `${d}/core`))],
  ];
  const met = {};
  const none = (what, all, bad) => {
    met[what] = (met[what] ?? 0) + all.length;
    assert.deepEqual(all.filter(bad).map((f) => f.path ?? f), [], what);
  };
  // In a land of this name a road goes by a hamlet in the woods.
  const woods = land([...everything(), ...parts('web', 'kit', 'lib')], 'T');
  for (const w of [...lands.map((list) => land(list)), woods].map((l) => build(l))) {
    const roads = joined(w);
    const gone = crowded(w, roads);
    const of = (type) => w.features.filter((f) => f.type === type && !gone.has(f));
    const [trees, peaks, dunes, fields] = ['tree', 'peak', 'dune', 'field'].map(of);
    const veiled = (x, y, half) => trees.some((f) => f.y > y && [-half, 0, half].some((d) => covers(f, x + d, y)));
    none('hamlets behind a tree', w.hamlets, (h) => veiled(h.x, h.y - 1, 3));
    none('gates of towns behind a tree', w.towns, (t) => veiled(t.x, t.y + 1.75 * t.size + 0.4, 1.5));
    none('bridges behind a mountain', roads.flatMap((r) => r.bridges), ([x, y]) => !visible([x - 1, y, x + 1, y], peaks).parts.length);
    none('mountains with a foot in the sea', peaks, (f) => [-1, 1].some((side) => level(w, f.x + (side * f.w) / 2, f.y) <= 0));
    none('dunes that run into the sea', dunes, (f) => f.inland < 0.55 * f.w);
    const way = roads.flatMap((r) => r.parts).filter((p) => !p.sea).flatMap(({ line }) => {
      const run = measured(line);
      return Array.from({ length: Math.ceil(run.long) }, (_, i) => point(run, i));
    });
    const ends = roads.flatMap((r) => [r.line.slice(0, 2), r.line.slice(-2)]);
    none('roads through the yards of a hamlet', w.hamlets, (h) => way.some(([x, y]) => Math.hypot((x - h.x) / 5, (y - h.y) / 2.2) < 1) && !ends.some(([x, y]) => Math.hypot(x - h.x, y - h.y) < 6));
    none('dunes on a road', dunes, (f) => way.some(([x, y]) => Math.abs(x - f.x) < shape(f)[0] && y > f.y - 0.5 && y < f.y + 0.7 * shape(f)[2]));
    none('fields over each other', fields, (f) => {
      const over = (o, both = shape(f)[0] + shape(o)[0]) => Math.max(0, 1.1 * both - Math.abs(o.x - f.x)) * Math.max(0, 0.6 * both - Math.abs(o.y - f.y));
      return fields.some((o) => o !== f && over(o) > 0.5 * Math.min(shape(f)[0], shape(o)[0]) ** 2);
    });
    const old = w.features.filter((f) => f.bears === 'stones');
    none('old stones beside each other', old, (f) => old.some((o) => o !== f && Math.hypot(o.x - f.x, o.y - f.y) < 80));
  }
  for (const [what, many] of Object.entries(met)) assert.ok(many > 9, `only ${many} for ${what}`);
});

test('of two dunes close together only one has something large on it', () => {
  const large = (f) => found(f)?.[4] >= 0.8;
  const seeds = Array.from({ length: 4000 }, (_, seed) => seed).filter((seed) => large({ seed })).slice(0, 48);
  const dunes = seeds.map((seed, i) => ({ type: 'dune', x: 300 + 6 * (i % 8), y: 300 + 4 * Math.floor(i / 8), w: 8, seed }));
  thin(dunes);
  const rich = dunes.filter(large);
  assert.ok(seeds.length === 48 && rich.length > 5);
  const alone = (some) => some.forEach((a, i) => assert.ok(!some.some((b, j) => j > i && Math.abs(a.x - b.x) < 9 && Math.abs(a.y - b.y) < 6.5), `there are two at ${a.x}, ${a.y}`));
  alone(rich);
  const sand = build(land(files(900, 'generated'))).features.filter((f) => f.type === 'dune');
  assert.ok(sand.some((f) => f.bare));
  alone(sand.filter(large));
});

test('the way from one place is the same for whoever looks no further', () => {
  const [cols, rows, end] = [40, 30, 615];
  const roll = dice('ways');
  const cost = Float32Array.from({ length: cols * rows }, () => 1 + 5 * roll());
  const way = (next, i) => (i < 0 ? [] : [i, ...way(next, next[i])]);
  const all = flood(cols, rows, [end], cost);
  for (let i = 0; i < cost.length; i += 37) {
    assert.equal(way(all, i).at(-1), end);
    assert.deepEqual(way(flood(cols, rows, [end], cost, i), i), way(all, i));
  }
});

test('a road goes into a mountain through a gate at its foot', () => {
  const w = build(land(['app', 'server', 'web'].flatMap((d) => [...files(30, `${d}1/main`, 40000), ...files(40, `${d}1/main/parts`, 2000)])));
  const roads = joined(w);
  const peaks = w.features.filter((f) => f.type === 'peak');
  const gates = roads.flatMap((r) => r.gates);
  const dry = roads.flatMap((r) => r.parts).filter((p) => !p.sea);
  assert.ok(gates.length > 6);
  gates.forEach((g, i) => {
    const f = peaks.find((p) => p.path === g.peak);
    assert.ok(Math.abs(g.y - sole(f, g.x)) < 0.01 && Math.abs(g.x - f.x) < f.w / 2, `the gate at ${g.x}, ${g.y} is not at the foot of ${g.peak}`);
    assert.ok(dry.some(({ line }) => points(line).some(([x, y], n) => n && Math.hypot(x - g.x, y - g.y) < 4)), `no road goes to the gate at ${g.x}, ${g.y}`);
    assert.ok(!gates.slice(i + 1).some((o) => o.peak === g.peak && Math.hypot(o.x - g.x, o.y - g.y) < 4), `there are two gates at ${g.x}, ${g.y}`);
  });
  // Roads that only pass beside or behind a mountain need none.
  let many = 0;
  for (const { line } of dry) {
    const { run, parts } = visible(line, peaks);
    for (const [peak, at] of parts.flatMap(({ from, to, out, into }) => [[out, from], [into, to]])) {
      const [[ax, ay], [x, y], [bx, by]] = [at - 1.5, at, at + 1.5].map((s) => point(run, s));
      if (!peak || Math.abs(by - ay) < 0.4 * Math.hypot(bx - ax, by - ay)) continue;
      assert.ok(gates.some((g) => g.peak === peak.path && Math.hypot(g.x - x, g.y - y) < 5), `a road runs against ${peak.path} at ${x}, ${y}`);
      many++;
    }
  }
  assert.ok(many >= gates.length);
  // Where nobody lives, roads lead into the largest mountain there is.
  let bare = 0;
  for (const { from, to, line } of roads) for (const [path, end] of [[from, line.slice(0, 2)], [to, line.slice(-2)]]) {
    const { id } = w.provinces.find((p) => p.path === path);
    if (!id || [...w.towns, ...w.hamlets, ...w.features.filter((f) => ['mill', 'pyramid', 'ruin'].includes(f.type))].some((o) => o.province === id)) continue;
    const f = peaks.filter((p) => p.province === id).reduce((a, b) => (b.w > a.w ? b : a));
    assert.ok(Math.hypot(end[0] - f.x, end[1] - sole(f, f.x) + 1) < 0.01, `the road from ${from} to ${to} does not lead into ${f.path}`);
    bare++;
  }
  assert.ok(bare > 6, `only ${bare} roads end where nobody lives`);
});

test('roads cross rivers on bridges, and the sea by ferry', () => {
  let ships = 0;
  for (const many of [23, 26, 28, 32, 46]) {
    const [w, roads] = paved(many);
    const bridges = roads.flatMap((r) => r.bridges);
    const [dry, sea] = [false, true].map((at) => roads.flatMap((r) => r.parts.filter((p) => p.sea === at)));
    assert.ok(bridges.length);
    for (const { line } of sea) assert.ok(w.high[node(...along(line, 0.5))] <= 0, 'a ferry on land');
    // Whoever travels there takes a ship over the same water.
    for (const { line, ferries } of roads) {
      const run = measured(line);
      for (const [from, to] of ferries) {
        ships++;
        assert.ok(from >= 0 && to <= run.long + 0.01 && to > from);
        const [x, y] = point(run, (from + to) / 2);
        assert.ok(sea.some((p) => points(p.line).some(([a, b]) => Math.hypot(a - x, b - y) < 12)), `a ship on land at ${x}, ${y}`);
      }
    }
    const left = ([[ax, ay], [bx, by]], [x, y]) => (bx - ax) * (y - ay) > (by - ay) * (x - ax);
    const cross = (p, q) => left(p, q[0]) !== left(p, q[1]) && left(q, p[0]) !== left(q, p[1]);
    const near = (x, y, r) => bridges.filter(([a, b]) => Math.hypot(a - x, b - y) < r).length;
    const rivers = w.rivers.flatMap((r) => sides(r.line));
    const met = dry.flatMap((p) => sides(p.line)).filter((side) => rivers.some((r) => cross(side, r)));
    const ends = dry.flatMap((p) => [p.line.slice(0, 2), p.line.slice(-2)]);
    const forks = [...Map.groupBy(ends, spot).values()].filter((list) => list.length > 2).map(([at]) => at);
    for (const [[x, y]] of met) assert.ok(near(x, y, 12), `no bridge at ${x}, ${y}`);
    const hidden = crowded(w, roads);
    const trees = w.features.filter((f) => f.type === 'tree' && !hidden.has(f));
    for (const [x, y] of bridges) {
      assert.ok(!trees.some((f) => f.y > y && covers(f, x, y)), `a tree hides the bridge at ${x}, ${y}`);
      assert.equal(near(x, y, 8), 1);
      assert.ok(met.some(([[a, b]]) => Math.hypot(a - x, b - y) < 12), `a bridge on dry land at ${x}, ${y}`);
      assert.ok(w.rivers.every(({ line: [a, b] }) => Math.hypot(a - x, b - y) > 5), 'a bridge over a spring');
      assert.ok(!forks.some(([a, b]) => Math.hypot(a - x, b - y) < 5.4), `roads meet on the bridge at ${x}, ${y}`);
    }
  }
  assert.ok(ships > 2);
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
  assert.match(name({ path: 'web/$$' }, 'rock'), /\$\$/);
  assert.match(name({ path: 'tests/unit' }, 'wood'), /Unit/);
  assert.equal(lay([{ type: 'tree', province: 1 }, { type: 'peak', province: 1 }]).get(1), 'rock');
});
