import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Past, pace } from '../public/past.js';
import { build, node } from '../public/world.js';
import { survey } from '../src/survey.js';
import { files } from './helpers.js';

const DAY = 86400;
const START = Date.UTC(2026, 0, 1) / 1000;

// A realm of three folders that are still there and one that was lost. The
// first day brings app and old, the tenth server and docs, and on the 20th old
// is gone.
function realm() {
  const [app, server, docs, old] = [files(90, 'app/pages'), files(50, 'server/api'), files(20, 'docs'), files(40, 'old/things')];
  const land = { name: 'Test', provinces: survey([...app, ...server, ...docs], null, 'Test').provinces };
  const paths = [...app, ...server, ...docs, ...old].map((f) => f.path);
  const id = new Map(paths.map((p, i) => [p, i]));
  const all = (list, size) => list.flatMap((f) => [id.get(f.path), size ?? Math.round(f.bytes / 102.4)]);
  const deeds = [
    [START, 0, all([...app, ...old])],
    [START + 10 * DAY, 1, all([...server, ...docs])],
    [START + 20 * DAY, 0, all(old, -1)],
    [START + 21 * DAY, 1, all(app.slice(0, 1))],
  ];
  const kinds = paths.map((p) => (p.startsWith('docs') ? 'f' : 'r')).join('');
  const world = build(land);
  return { land, world, past: new Past(world, land, { paths, kinds, houses: ['Ada', 'Pip'], deeds }), deeds, paths };
}

const dry = (high) => high.reduce((n, h) => n + (h > 0), 0);

test('at the end the land is the land of today', () => {
  const { world, past, deeds } = realm();
  const last = past.frame(deeds.at(-1)[0]);
  assert.equal(last.files, 160);
  const [then, now] = [dry(last.world.high), dry(world.high)];
  assert.ok(Math.abs(then - now) < now * 0.01, `${then} cells of land against ${now}`);
});

test('land is where files are, and no larger than it was to be', () => {
  const { past, paths } = realm();
  let before = 0;
  for (const [day, count] of [[0, 130], [11, 200], [20.5, 160]]) {
    const { files: many, world } = past.frame(START + day * DAY);
    assert.equal(many, count);
    paths.forEach((p, i) => {
      if (past.size[i] < 0) return;
      const s = past.site[i];
      assert.ok(world.high[node(past.x[s], past.y[s])] > 0, `${p} is at sea on day ${day}`);
    });
    if (day === 11) assert.ok(dry(world.high) > before, 'the land did not grow');
    before = dry(world.high);
  }
});

test('a lost folder has an island clear of the land of today', () => {
  const { world, past } = realm();
  const isle = past.provinces.find((p) => p.lost);
  assert.equal(isle.path, 'old');
  const cells = [...past.owner.keys()].filter((i) => past.owner[i] === isle.id);
  assert.ok(cells.length > 0);
  assert.ok(cells.every((i) => world.high[i] <= 0));
  assert.equal(past.frame(START + DAY).counts[isle.id], 40);
  const gone = past.frame(START + 20.5 * DAY);
  assert.equal(gone.counts[isle.id], 0);
  assert.ok(cells.every((i) => gone.world.high[i] <= 0), 'the island is still there');
});

test('a moment looks the same whichever way it is reached', () => {
  const { past } = realm();
  const see = () => {
    const { world, heat, counts, fires } = past.frame(START + 12 * DAY);
    return { high: world.high, features: world.features, heat, counts, fires };
  };
  const first = see();
  past.frame(START + 21 * DAY);
  assert.deepEqual(see(), first);
});

test('the annals tell of lands that rise and sink', () => {
  const said = realm().past.events.map((e) => e.text);
  assert.ok(said.some((t) => /rose from the sea/.test(t)));
  assert.equal(said.filter((t) => /sank beneath the waves/.test(t)).length, 1);
});

test('what is gone within a day is not told', () => {
  const { land, world } = realm();
  const old = files(9, 'old/things').map((f) => f.path);
  const all = (size) => old.flatMap((_, i) => [i, size]);
  const deeds = [[START, 0, all(5)], [START + DAY / 2, 0, all(-1)]];
  const { events } = new Past(world, land, { paths: old, kinds: 'r'.repeat(9), houses: ['Ada'], deeds });
  assert.deepEqual(events, []);
});

test('the show goes through all of time, slower on busy days', () => {
  const deeds = Array.from({ length: 300 }, (_, i) => [START + (i < 200 ? i * 400 : i * DAY), 0, []]);
  const p = pace(deeds);
  assert.equal(p.at(0), p.from);
  assert.ok(Math.abs(p.at(p.long) - p.to) < 1);
  for (let s = 0; s < p.long; s += 0.7) assert.ok(Math.abs(p.when(p.at(s)) - s) < 1e-6);
  const spent = (day) => p.when(START + (day + 1) * DAY) - p.when(START + day * DAY);
  assert.ok(spent(0) > 3 * spent(150));
  // One commit is enough for a show.
  assert.ok(Number.isFinite(pace(deeds.slice(0, 1)).at(3)));
});
