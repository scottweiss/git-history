import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numbered, pairs } from '../public/camps.js';
import { LIFE, Muster, blaze } from '../public/muster.js';
import { PALETTES } from '../public/pen.js';
import { encloses, node } from '../public/grid.js';
import { pave } from '../public/roads.js';
import { covers, crowded, shape } from '../public/standing.js';
import { outlines } from '../public/towns.js';
import { build } from '../public/world.js';
import { survey } from '../src/survey.js';
import { Canvas, tidy } from './canvas.js';
import { everything } from './helpers.js';

const world = build({ name: 'Test', provinces: survey(everything(), null, 'Test').provinces });

// Companies that fight over a file or work on it, and whoever else is about.
function muster(fights, works = [], more = {}) {
  const company = (id, path, i) => ({ id, house: id.split('/')[0], at: Date.now() - i * 36e5, files: [path], head: id, commits: 1 + i, behind: i, added: 1 + 300 * i, deleted: 1, clash: [], clashes: i % 2 });
  const m = new Muster();
  m.chart(world);
  m.apply({
    houses: ['Ada', 'Bob', 'Cleo'].map((name) => ({ name })), deeds: [], scouts: [], tense: [], heat: [],
    companies: [...fights.flatMap((path) => [company(`Ada/${path}`, path, 0), company(`Bob/${path}`, path, 1)]), ...works.map((path, i) => company(`Cleo/${path}`, path, 20 * i))],
    battles: fights.map((path) => ({ id: path, sides: [`Ada/${path}`, `Bob/${path}`], paths: [path] })), ...more,
  });
  return m;
}
const FIT = 0.6;
const arranged = (m, zoom) => {
  const view = { k: FIT * zoom, x: 40, y: -30, width: 1200, height: 750 };
  m.whole = FIT;
  m.arrange(view, 1);
  return m.armies.map((a) => ({ ...a, at: [(a.x - view.x) / view.k, (a.y - view.y) / view.k] }));
};
const wet = (x, y) => world.high[node(x, y)] <= 0;
const shore = Object.entries(world.spots).filter(([, [x, y]]) => !wet(x, y) && [[15, 0], [-15, 0], [0, 15], [0, -15]].some(([dx, dy]) => wet(x + dx, y + dy))).map(([path]) => path);

test('armies make room for a battle, and seldom stand in the water for it', () => {
  assert.ok(shore.length > 50, 'few files are near the shore');
  const swim = {};
  for (const path of shore) {
    const m = muster([path]);
    for (const zoom of [1, 3, 6, 14, 40]) {
      const armies = arranged(m, zoom);
      assert.equal(armies.length, 2);
      for (const { x, y, house, at } of armies) {
        assert.ok(Math.hypot(x - m.battles[0].x, y - 17 - m.battles[0].y) > 40, `${house} stands on the battle at ${zoom}x, fighting for ${path}`);
        swim[zoom] = (swim[zoom] ?? 0) + (wet(...at) ? 0.5 / shore.length : 0);
      }
      assert.ok(Math.hypot(armies[0].x - armies[1].x, armies[0].y - armies[1].y) > 36, `both armies stand on one spot at ${zoom}x, fighting for ${path}`);
    }
  }
  // Some of the land is smaller than an army when one looks at the whole map.
  assert.ok(swim[1] < 0.25 && swim[3] < 0.05 && !swim[6] && !swim[14] && !swim[40], JSON.stringify(swim));
});

test('armies stay on their side of a battle as one comes closer', () => {
  const hops = [];
  for (const path of shore) {
    const m = muster([path]);
    let before = null;
    for (let zoom = 1; zoom < 40; zoom *= 1.05) {
      const now = arranged(m, zoom).map((a) => [a.x - a.hx, a.y - a.hy]);
      now.forEach(([x, y], i) => before && Math.hypot(x - before[i][0], y - before[i][1]) > 6 && hops.push(`${path} at ${zoom.toFixed(1)}x`));
      before = now;
    }
  }
  assert.ok(hops.length < 4, hops.join(', '));
});

// Many battles next to each other, and who takes part in them.
const crowd = () => {
  const [x, y] = world.spots[shore[20]];
  const close = Object.entries(world.spots).map(([path, [a, b]]) => [Math.hypot(a - x, b - y), path]).sort((a, b) => a[0] - b[0]);
  return muster(close.filter((_, i) => i % 5 === 0).slice(0, 9).map(([, path]) => path), close.slice(1, 40).filter((_, i) => i % 6 === 0).map(([, path]) => path));
};

test('in a crowd, too, nobody goes back and forth between two sides', () => {
  const m = crowd();
  let [hops, before] = [0, new Map()];
  for (let zoom = 1; zoom < 40; zoom *= 1.02) {
    const now = new Map(arranged(m, zoom).map((a) => [a.list.map((c) => c.id).join(), [a.x - a.hx, a.y - a.hy]]));
    for (const [who, [x, y]] of now) if (before.has(who) && Math.hypot(x - before.get(who)[0], y - before.get(who)[1]) > 12) hops++;
    before = now;
  }
  // Battles that come apart push some of them aside. If all of them chose their place
  // anew each time, there would be 300.
  assert.ok(hops < 90, `${hops} hops`);
});

test('whoever has to camp elsewhere walks there', () => {
  const m = crowd();
  const view = (zoom) => ({ k: FIT * zoom, x: 40, y: -30, width: 1200, height: 750 });
  m.whole = FIT;
  const seen = (zoom) => {
    m.arrange(view(zoom), 1);
    m.walk(view(zoom), 1);
    return new Map(m.armies.map((a) => [a.list[0].id, [(a.x - 40) / view(zoom).k, (a.y + 30) / view(zoom).k]]));
  };
  // Zoomed in at once, and everybody is still where they were on the map, or beside
  // their spot as they were.
  const [far, near] = [seen(1), seen(6)];
  assert.ok(near.size > far.size, 'no army parts');
  assert.ok(m.active);
  for (const a of m.armies) assert.ok(a.stand.lag.every(Number.isFinite));
  for (let i = 0; i < 90; i++) m.tick(1 / 60);
  assert.ok(!m.active, 'they walk for ever');
  const there = seen(6);
  for (const a of m.armies) {
    const [x, y] = there.get(a.list[0].id);
    assert.ok(Math.hypot(x - (a.mx + a.stand.at[0] / (FIT * 6)), y - (a.my + a.stand.at[1] / (FIT * 6))) < 1e-6);
  }
  // Without moving pictures they are there at once.
  m.arrange(view(2), 1);
  m.walk(view(2), 1, true);
  assert.ok(!m.active);
});

test('the red cross of an army is not on the banner of the one beside it', () => {
  const near = Object.entries(world.spots).filter(([, [x, y]]) => !wet(x, y) && Math.hypot(x - world.capital.x, y - world.capital.y) < 120).map(([path]) => path);
  const touching = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  let close = 0;
  for (let i = 0; i + 1 < near.length; i += 2) for (const many of [1, 4, 12]) {
    const company = (house, path, n, clashes) => ({ id: `${house}/${n}`, house, at: Date.now(), files: [path], head: 'x', commits: 1, behind: 0, added: 1, deleted: 1, clash: [], clashes });
    const m = muster([], [], { companies: [...Array.from({ length: many }, (_, n) => company('Ada', near[i], n, 0)), company('Bob', near[i + 1], 0, 1)] });
    for (const zoom of [1.5, 3, 5, 8]) {
      const [a, b] = ['Ada', 'Bob'].map((house) => arranged(m, zoom).find((o) => o.house === house));
      const size = Math.min(1.7, 1 + 0.14 * Math.log2(many));
      if (Math.hypot(a.x - b.x, a.y - b.y) < 90) close++;
      const banner = [a.x, a.y - 35 * size, a.x + { 1: 24, 4: 36, 12: 42 }[many] * size, a.y - 20 * size];
      assert.ok(!touching(banner, [b.x - 13, b.y - 29, b.x - 5, b.y - 21]), `the cross of one is on the banner of ${many} at ${zoom}x`);
    }
  }
  assert.ok(close > 20, `only ${close} armies are close together`);
});

test('the number of those who fight is not written into the name of a land', () => {
  const [path] = Object.entries(world.spots).find(([, [x, y]]) => !wet(x, y));
  const [x, y] = world.spots[path];
  const name = (up) => ({ rows: ['Docs'], x, y: y + up, w: 60, h: 16 });
  const number = (names) => {
    const m = muster([path]);
    m.chart(world, names);
    arranged(m, 2);
    return numbered(m.battles[0]);
  };
  assert.deepEqual([number([]), number([name(-60)])], [[0, 25], [0, 25]]);
  assert.ok(number([name(22)])[0] > 20, 'it stands in the name');
});

test('companies of a house that are close together march as one', () => {
  const [path] = Object.entries(world.spots).find(([, [x, y]]) => Math.hypot(x - world.capital.x, y - world.capital.y) < 60);
  const [x, y] = world.spots[path];
  const other = Object.entries(world.spots).filter(([, [a, b]]) => Math.hypot(a - x, b - y) > 8 && Math.hypot(a - x, b - y) < 30)[0][0];
  const m = muster([], [path, other]);
  assert.deepEqual([1, 40].map((zoom) => arranged(m, zoom).length), [1, 2]);
});

// A path that can tell what is inside of it.
class Shape {
  all = [];
  rect = (a, b, w, h) => this.all.push([[a, b], [a + w, b], [a + w, b + h], [a, b + h]]);
  moveTo = (a, b) => this.all.push([[a, b]]);
  lineTo = (a, b) => this.all.at(-1).push([a, b]);
  closePath() {}
  quadraticCurveTo = (a, b, x, y) => this.bend([a, b], [a, b], [x, y]);
  bezierCurveTo = (a, b, c, d, x, y) => this.bend([a, b], [c, d], [x, y]);
  bend(p, q, to) {
    const from = this.all.at(-1).at(-1);
    for (let t = 0.125; t <= 1; t += 0.125) this.lineTo(...[0, 1].map((i) => (1 - t) ** 3 * from[i] + 3 * t * (1 - t) ** 2 * p[i] + 3 * t * t * (1 - t) * q[i] + t ** 3 * to[i]));
  }
  holds = (x, y) => this.all.reduce((n, s) => n + s.filter(([bx, by], i) => {
    const [ax, ay] = s.at(i - 1);
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay);
  }).length, 0) % 2 === 1;
}

test('whoever passes behind a mountain, a tree or a house is out of sight there', (t) => {
  const { Path2D } = globalThis;
  t.after(() => Object.assign(globalThis, { Path2D }));
  globalThis.Path2D = Shape;
  const m = muster([]);
  const view = { k: 3, x: 20, y: 10, width: 9000, height: 9000 };
  // Whether one sees, at a spot, somebody who stands at the same height or farther down.
  const shows = (x, y, feet = y, size = 5) => {
    let [free, drawn] = [true, 0];
    m.behind({ save() {}, restore() {}, translate() {}, scale() {}, getTransform() {}, setTransform() {}, clip: (path) => (free &&= path.holds(x, y)) }, x, feet, view, size, () => drawn++);
    assert.equal(drawn, 1);
    return free;
  };
  const peaks = m.large.filter((f) => f.type === 'peak');
  assert.ok(peaks.length > 20, 'there are few mountains');
  for (const p of peaks) {
    assert.ok(!shows(p.x, p.y - 0.4 * p.h), `one can look through the mountain of ${p.path}`);
    const alone = !peaks.some((o) => o !== p && o.y > p.y && o.y - o.h < p.y + 2 && Math.abs(o.x - p.x) < o.w / 2 + 2);
    if (alone) assert.ok(shows(p.x, p.y + 1, p.y + 1, 9), `the mountain of ${p.path} hides what is in front of it`);
  }
  const trees = world.features.filter((f) => f.type === 'tree' && !crowded(world, m.roads).has(f));
  assert.ok(new Set(trees.map((f) => f.breed)).size > 3, 'there are few kinds of trees');
  let alone = 0;
  for (const f of trees) {
    const [half, high] = shape(f);
    assert.ok(!shows(f.x, f.y - high / 2, f.y - 1), `one can look through the tree of ${f.path}`);
    if (trees.some((o) => o !== f && o.y > f.y - 2 && o.y < f.y + 1.3 * high && Math.abs(o.x - f.x) < 4 * half) || peaks.some((p) => p.y > f.y - 2 && Math.abs(p.x - f.x) < p.w)) continue;
    alone++;
    assert.ok(shows(f.x, f.y - high / 2, f.y + 1), `the tree of ${f.path} hides what is in front of it`);
    assert.ok(shows(f.x + 2 * half, f.y - high / 2, f.y - 1), `the tree of ${f.path} hides what is beside it`);
    // It does not cut holes into what is larger.
    assert.ok(shows(f.x, f.y - high / 2, f.y - 1, 9));
  }
  assert.ok(alone > 3, `only ${alone} trees stand alone`);
  // The same goes for what people have built, house by house.
  const built = [...world.towns.map((o) => ({ ...o, type: 'town' })), ...world.hamlets.map((o) => ({ ...o, type: 'hamlet' }))].map(outlines);
  for (const f of world.features) if (f.type === 'pyramid') built.push([{ foot: f.y, line: [f.x - f.w / 2, f.y, f.x, f.y - 0.72 * f.w, f.x + f.w / 2, f.y] }]);
  assert.ok(built.length > 20 && built.flat().length > 60, 'little is built');
  for (const { foot, line } of built.flat()) {
    const [xs, ys] = [0, 1].map((n) => line.filter((_, i) => i % 2 === n));
    const spot = [(Math.min(...xs) + Math.max(...xs)) / 2, foot - 0.25 * (foot - Math.min(...ys))];
    assert.ok(!shows(...spot, foot - 0.01, 4), `one can look through a house at ${spot}`);
  }
});

test('one knows where the smoke of a mountain is', () => {
  const [width, height] = [900, 700];
  Object.assign(globalThis, { innerWidth: width, innerHeight: height });
  const m = muster([]);
  m.fires = world.features.filter((f) => f.type === 'peak').slice(0, 4);
  const [f] = m.fires;
  const draw = (zoom, clock, x, y) => {
    const view = { k: FIT * zoom, x: width / 2 - x * FIT * zoom, y: height / 2 - y * FIT * zoom, width, height };
    const told = [];
    m.draw(new Canvas(width, height).getContext(), view, { pal: PALETTES.day, scale: 1, clock, zoom, atop: (ctx, boxes) => told.push(...boxes) });
    const smokes = m.fires.map((f) => {
      const pen = new Canvas(width, height).getContext();
      return blaze(pen, f, view, PALETTES.day, clock) && pen.ink;
    }).filter(Boolean);
    return [told, smokes];
  };
  for (const zoom of [1, 2.9, 3.4, 7, 20, 40]) for (const clock of [0, 3.3, 20, 47.1]) {
    const [told, smokes] = draw(zoom, clock, f.x, f.y - f.h);
    assert.ok(smokes.length > 0 && told.length === smokes.length, `${told.length} of ${smokes.length} at ${zoom}x`);
    told.forEach((box, i) => box.forEach((v, j) => assert.ok(j < 2 ? v <= smokes[i][j] + 1 : v >= smokes[i][j] - 1, `the smoke goes on to ${smokes[i]} at ${zoom}x after ${clock} s, and not only to ${box}`)));
  }
  assert.deepEqual(draw(40, 1, 0, 0), [[], []]);
});

// A muster with work of all ages on the land, and something that has just landed.
const HOUR = 36e5;
const busy = (more = {}) => {
  const paths = Object.keys(world.spots).filter((_, i) => i % 9 === 0);
  const ages = (i) => Date.now() - ((i % 40) + 0.5) * HOUR;
  const heat = paths.map((path, i) => [path, 1, i % 2 ? 'Ada' : 'Bob', ages(i), i % 2 ? 'Ada' : 'Bob', 1, 0]);
  const deeds = paths.slice(0, 9).map((path, i) => ({ id: `d${i}`, house: i % 2 ? 'Ada' : 'Bob', at: Date.now() - i * 2 * HOUR, branch: null, subject: 'Done', touched: 1, path }));
  return [muster([], [], { heat, deeds, ...more }), heat, deeds];
};

test('people are at work where files were changed in the last day, on dry land', () => {
  const [m, heat] = busy();
  const ages = new Map(heat.map((h) => [h[0], h[3]]));
  assert.ok(m.workers.length > 20 && new Set(m.workers.map((w) => w.kind)).size > 3, 'few are at work');
  for (const w of m.workers) {
    assert.ok(ages.get(w.path) > Date.now() - 24 * HOUR, `${w.path} has been left alone for long`);
    assert.ok(!wet(w.mx + w.side * 8, w.my), `whoever works on ${w.path} stands in the water`);
  }
  m.show('Ada');
  assert.ok(m.workers.length > 5 && m.workers.every((w) => w.house === 'Ada') && m.riders.every((r) => r.house === 'Ada'));
});

// What can be in front of somebody: its foot, and whether a spot is behind it.
const front = [
  ...world.features.filter((f) => ['tree', 'peak', 'pyramid', 'mill'].includes(f.type) && !crowded(world).has(f)).map((f) => [f.y, (x, y) => covers(f, x, y)]),
  ...[...world.towns.map((o) => ({ ...o, type: 'town' })), ...world.hamlets.map((o) => ({ ...o, type: 'hamlet' }))].flatMap(outlines).map(({ foot, line }) => [foot, (x, y) => encloses(line, x, y)]),
];
const behind = (x, y, high) => front.some(([foot, over]) => foot > y && over(x, y - high));

test('whoever is at work can be seen, even in a wood', () => {
  const heat = Object.keys(world.spots).map((path) => [path, 1, 'Ada', Date.now() - HOUR, 'Ada', 1, 0]);
  const [m] = busy({ heat });
  assert.ok(m.workers.length > 200, `only ${m.workers.length} are at work`);
  // Up close they stand where they work, and not as far from it as on a sign.
  const hidden = m.workers.filter((w) => behind(w.mx + w.side * 8 * LIFE, w.my + 2 * LIFE, 5.6 * LIFE));
  assert.ok(hidden.length < 0.04 * m.workers.length, `${hidden.length} of ${m.workers.length} are behind something`);
});

test('as one comes closer there are more at work, and never two on one spot', () => {
  const [m] = busy();
  let before = new Set();
  for (const zoom of [1, 2, 2.5, 4, 7, 12, 25, 40, 90]) {
    arranged(m, zoom);
    const now = m.workers.filter((w) => w.wanted);
    if (zoom < 2.4) assert.equal(now.length, 0);
    for (const a of now) for (const b of now) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 28, `${a.path} and ${b.path} at ${zoom}x`);
    const paths = new Set(now.map((w) => w.path));
    for (const path of before) assert.ok(paths.has(path), `nobody works on ${path} any more at ${zoom}x`);
    before = paths;
  }
  assert.ok(before.size > 20);
  // Moving the map changes nothing about it.
  const shown = () => m.workers.filter((w) => w.wanted).length;
  m.arrange({ k: FIT * 5, x: 0, y: 0, width: 1200, height: 750 }, 1);
  const many = shown();
  m.arrange({ k: FIT * 5, x: -900, y: -700, width: 1200, height: 750 }, 1);
  assert.equal(shown(), many);
});

test('a rider sets out when something lands, and nobody rides for old news', () => {
  const [m, , deeds] = busy();
  const ids = m.riders.map((r) => r.id);
  assert.ok(ids.length > 2 && ids.length <= 5, `${ids.length} riders`);
  for (const r of m.riders) assert.ok(r.at > Date.now() - 12 * HOUR);
  const under = m.riders[0];
  m.rode = 1234;
  const fresh = { ...deeds[0], id: 'new', at: Date.now(), path: shore[3] };
  m.apply({ ...m.life, deeds: [fresh, ...deeds] });
  const rider = m.riders.find((r) => r.id === 'new');
  assert.ok(rider && rider.since === 1234, 'the new one starts from where it landed');
  assert.equal(m.riders.find((r) => r.id === under.id), under);
});

test('all that moves can be drawn from near and far, at any moment', () => {
  const [width, height] = [360, 240];
  Object.assign(globalThis, { innerWidth: width, innerHeight: height });
  const by = ([x, y], path) => Math.hypot(world.spots[path][0] - x, world.spots[path][1] - y);
  const inland = Object.keys(world.spots).filter((path) => !shore.includes(path));
  const [field] = inland;
  const around = inland.toSorted((a, b) => by(world.spots[field], a) - by(world.spots[field], b));
  const at = Date.now();
  // One army comes from far away.
  const far = around.at(-1);
  const m = muster([field], [...around.slice(1, 8), far], {
    battles: [{ id: field, sides: [`Ada/${field}`, `Bob/${field}`, `Cleo/${far}`], paths: [field] }],
    scouts: [{ id: 'Ada/x', branch: 'Ada/x', house: 'Ada', at, touched: 2, files: [around[9]] }, { id: 'Bob/y', branch: 'Bob/y', house: 'Bob', at, touched: 1, files: [around[9]] }],
    deeds: [0, 30].map((hours) => ({ id: `d${hours}`, house: 'Cleo', at: at - hours * 36e5, branch: 'Cleo/z', subject: 'Done', touched: 1, path: around[10] })),
    tense: [{ sides: [`Ada/${field}`, `Cleo/${around[1]}`], path: around[11], more: 0 }],
    heat: around.filter((_, i) => i % 3 === 0).map((path, i) => [path, 1, 'Ada', at - i * 6e4, 'Ada', 1, 0]),
  });
  const lands = world.provinces.filter((p) => p.path).map((p) => p.path);
  m.roads = pave(world, lands.slice(1).map((p, i) => [lands[0], p, 1 - i * 0.05])).flatMap((r) => r.parts.map((part) => ({ worn: r.worn, line: part.line, parts: [part], ferries: part.sea ? [[0, Infinity]] : [] })));
  m.fires = world.features.filter((f) => f.type === 'peak').slice(0, 3);
  m.burst(...world.spots[field].slice(0, 2), 'Ada', 1);
  m.tick(0.3);
  const spots = { 'the battle': world.spots[field], 'a fire': [m.fires[0].x, m.fires[0].y - m.fires[0].h], 'a road': m.roads[0].line.slice(0, 2), 'some work': [m.workers[0].mx, m.workers[0].my], 'the whole map': [1000, 625] };
  let most = 0;
  for (const look of ['day', 'moon']) for (const [zoom, scale] of [[1, 0.88], [2.5, 1.18], [5, 1.5], [14, 2.1], [40, 5.6], [90, 11.6]]) for (const clock of [0, 8.9, 61.37]) {
    for (const [name, [x, y]] of Object.entries(spots)) {
      const pen = new Canvas(width, height).getContext();
      const k = (name === 'the whole map' ? 0.18 : FIT) * zoom;
      const view = { k, x: width / 2 - x * k, y: height / 2 - y * k, width, height };
      try {
        m.draw(pen, view, { pal: PALETTES[look], scale, clock, zoom, over: m.armies[0] && { type: 'army', of: m.armies[0] } });
        tidy(pen);
      } catch (e) {
        e.message = `${name}, ${zoom} times as close, at ${clock} s: ${e.message}`;
        throw e;
      }
      most = Math.max(most, pen.marks);
    }
  }
  // Whoever can be seen can also be pointed at.
  const k = FIT * 12;
  const look = (w) => {
    const view = { k, x: width / 2 - w.mx * k, y: height / 2 - w.my * k, width, height };
    for (let i = 0; i < 6; i++, m.tick(0.1)) m.draw(new Canvas(width, height).getContext(), view, { pal: PALETTES.day, scale: 2, clock: 3, zoom: 12 });
  };
  const met = m.workers.slice(0, 12).map((w) => {
    look(w);
    return w.up && m.hit(w.x, w.y - 8, 2)?.type;
  });
  assert.ok(met.filter((type) => type === 'worker').length > 3, met.join());
  assert.ok(m.scouts.length === 2 && m.flags.length === 1 && m.armies.length > 2, 'somebody is missing');
  assert.deepEqual(m.battles.map((b) => m.sides(b)), [{ houses: ['Ada', 'Bob', 'Cleo'], many: 3 }]);
  assert.ok(most > 1000, `there are only ${most} marks`);
});

test('whoever is looked at for too long looks back, and goes on once one looks away', () => {
  const [m] = busy();
  const him = { x: 600, y: 400 };
  const view = { k: 100, x: 0, y: 0, width: 1200, height: 750 };
  let clock = 0;
  const watch = (seconds, { scale = 20, pull = 0, ...to } = {}) => {
    const looks = new Set();
    for (let i = 0; i < seconds * 20; i++) {
      view.x += pull;
      m.watch({ ...view, ...to }, scale, (clock += 0.05));
      looks.add(m.mood('him', him, 4, { type: 'worker', scale, clock, still: false }).look);
    }
    return looks;
  };
  assert.deepEqual([...watch(60, { scale: 4 })], [undefined], 'nobody minds if one is far away');
  assert.deepEqual([...watch(60, { width: 4000 })], [undefined], 'nobody minds if one looks elsewhere');
  assert.deepEqual([...watch(60, { pull: 1 })], [undefined], 'nobody minds if one only passes');
  assert.deepEqual([...watch(5)], [undefined], 'a short look is fine');
  assert.equal(m.moods.get('him').lost, 0);
  watch(1, { pull: 1 });
  assert.deepEqual([...watch(11)], [undefined, 'back', 'us']);
  assert.deepEqual([m.caught.key, m.caught.type, m.caught.of], ['him', 'worker', him]);
  const { lost } = m.moods.get('him');
  assert.ok(lost > 1, 'the work has stopped');
  watch(3, { pull: 1 });
  assert.equal(m.caught, null);
  const after = m.moods.get('him').lost;
  assert.deepEqual([...watch(20, { pull: 1 })], [undefined]);
  assert.equal(m.moods.get('him').lost, after, 'the work goes on');
  // Who travels along looks at them all the time, though the map moves.
  m.mate = him;
  assert.ok(watch(11, { pull: 1 }).has('us'));
});

test('nobody looks back at us from behind something', () => {
  const [m] = busy();
  const k = FIT * 90;
  const alone = world.features.find((f) => f.type === 'tree' && !crowded(world).has(f) && behind(f.x, f.y - 1, 5.6 * LIFE) && !behind(f.x, f.y + 1, 5.6 * LIFE));
  let clock = 0;
  const looks = (type, x, y) => {
    const view = { k, x: 600 - x * k, y: 375 - y * k, width: 1200, height: 750 };
    const met = new Set();
    for (let i = 0; i < 250; i++) {
      m.watch(view, k * LIFE, (clock += 0.05));
      met.add(m.mood(`${type} ${y}`, { x: 600, y: 375 }, 2, { type, scale: k * LIFE, clock, still: false }).look);
    }
    return met;
  };
  assert.ok(looks('worker', alone.x, alone.y + 1).has('us'), 'nobody before a tree minds');
  assert.deepEqual([...looks('worker', alone.x, alone.y - 1)], [undefined], 'somebody behind a tree looks back');
  // An army is never behind anything.
  assert.ok(looks('army', alone.x, alone.y - 1).has('us'));
});

test('whoever looks back can be drawn, and there is always one who does so first', () => {
  const [width, height] = [360, 240];
  Object.assign(globalThis, { innerWidth: width, innerHeight: height });
  const inland = Object.keys(world.spots).filter((path) => !shore.includes(path));
  const [field, camp] = [inland[0], inland.at(-1)];
  const m = muster([field], [camp], { heat: inland.slice(40, 60).map((path) => [path, 1, 'Ada', Date.now() - HOUR, 'Ada', 1, 0]) });
  const k = FIT * 90;
  const scale = k * LIFE;
  const over = ([x, y]) => ({ k, x: width / 2 - x * k, y: height / 2 - y * k, width, height });
  const w = m.workers.find((o) => !behind(o.mx + o.side * 8 * LIFE, o.my + 2 * LIFE, 5.6 * LIFE));
  arranged(m, 90);
  const army = () => m.armies.find((a) => a.house === 'Cleo');
  // Where each of them is on the screen, a little above their feet.
  const sights = {
    battle: [world.spots[field], () => pairs(m.battles[0], scale, () => 1)[0]],
    worker: [[w.mx, w.my], () => w],
    army: [[army().list[0].x, army().list[0].y], () => ({ x: army().x, y: army().y + 10 * scale })],
  };
  for (const [type, [near, who]] of Object.entries(sights)) for (const look of ['day', 'moon']) {
    const caught = new Set();
    let [view, clock] = [over(near), look === 'day' ? 100 : 200];
    for (let i = 0; i < 56; i++) {
      // Once they are in their places, the map is held still with one of them in the middle.
      if (i === 8) view = (({ x, y }) => over([(x - view.x) / k, (y - 4 * scale - view.y) / k]))(who());
      const pen = new Canvas(width, height).getContext();
      m.tick(0.25);
      m.draw(pen, view, { pal: PALETTES[look], scale, clock: (clock += 0.25), zoom: 90 });
      tidy(pen);
      if (m.caught) caught.add(`${m.caught.type} ${m.caught.key}`);
    }
    assert.equal(caught.size, 1, `in front of the ${type} by ${look}: ${[...caught].join() || 'nobody'}`);
    assert.ok([...caught][0].startsWith(type), `${[...caught]} looks back, and not the ${type}`);
  }
});
