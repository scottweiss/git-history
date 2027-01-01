import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Past, pace } from '../public/past.js';
import { node } from '../public/grid.js';
import { letter } from '../public/names.js';
import { build } from '../public/world.js';
import { survey } from '../src/survey.js';
import { Canvas } from './canvas.js';
import { files } from './helpers.js';

const DAY = 86400;
const START = Date.UTC(2026, 0, 1) / 1000;

// The scribe works away from the page. What goes from one to the other is copied.
const heard = [];
Object.assign(globalThis, { self: globalThis, fonts: { add() {} }, FontFace: class { load = async () => this; }, onmessage: null, postMessage: (news) => heard.push(structuredClone(news)) });
await import('../public/scribe.js');
const scribe = async (data) => {
  await globalThis.onmessage({ data });
  return heard.pop();
};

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

test('at the end every land has its name again', () => {
  // So many small ones that the names of most stand beside them, out on the water.
  const list = [...files(200, 'app/core'), ...Array.from({ length: 16 }, (_, i) => files(6, `part-number-${i}-of-it`)).flat()];
  const land = { name: 'Test', provinces: survey(list, null, 'Test').provinces };
  const world = build(land);
  const labels = letter(new Canvas().getContext(), world);
  const all = (from, to) => Array.from({ length: to - from }, (_, i) => [from + i, 90]).flat();
  const deeds = [[START, 0, all(0, 200)], [START + 9 * DAY, 0, all(200, list.length)]];
  const past = new Past(world, land, { paths: list.map((f) => f.path), kinds: 'r'.repeat(list.length), houses: ['Ada'], deeds }, labels);
  const named = (frame) => frame.labels.list.filter((l) => l.rows).map((l) => l.path);
  const today = labels.list.filter((l) => l.rows).map((l) => l.path);
  assert.equal(today.length, 17);
  assert.deepEqual(named(past.frame(START + 9 * DAY)), today);
  assert.deepEqual(named(past.frame(START)), ['app/core']);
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

test('the scribe draws every moment, and the names there are in the smoke once more', async () => {
  const { land, world, deeds, paths, past } = realm();
  // One mountain that everybody works on.
  const peak = world.features.find((f) => f.type === 'peak');
  const busy = Array.from({ length: 9 }, (_, i) => [START + (11 + i) * DAY, i % 2, [paths.indexOf(peak.path), 600]]);
  const annals = { ...past.annals, deeds: [...deeds, ...busy].sort((a, b) => a[0] - b[0]) };
  const labels = letter(new Canvas().getContext(), world);
  const { ready } = await scribe({ open: { land, annals, labels, trunk: 'main', tints: { day: ['#a63a2b', '#2f6f8f'], moon: ['#d98a7b', '#8fc7df'] } } });
  assert.equal(ready.x.length, annals.deeds.length);
  const how = { half: 5 * DAY, only: null, view: { k: 0.8, x: 0, y: 0 }, width: 1600, height: 1000, dpr: 2, fit: 0.8 };
  const draw = async (day, more) => (await scribe({ draw: { id: day, at: START + day * DAY, names: 1, moon: false, ...how, ...more } })).picture;
  const [early, late, night, bare] = [await draw(0), await draw(21), await draw(21, { moon: true }), await draw(21, { names: 0 })];
  for (const p of [early, late, night, bare]) assert.ok(p.picture.width === 3200 && p.picture.height === 2000 && p.picture.marks > 2000);
  assert.deepEqual([early.files, late.files], [130, 160]);
  assert.equal(new Set([early, late, night, bare].map((p) => p.picture.sum)).size, 4);
  // It burns by now, and the page draws the smoke, which hides names up close.
  assert.ok(!early.fires.length && late.fires.length);
  const view = { k: 8, x: 800 - 8 * peak.x, y: 500 - 8 * (peak.y - peak.h) };
  const [close, silent] = [await draw(21, { view }), await draw(21, { view, names: 0 })];
  assert.ok(close.above.length && !silent.above.length);
  for (const { picture, x, y, width, height } of close.above) assert.ok(picture.marks > 2 && picture.width === 2 * width && picture.height === 2 * height && x >= 0 && y >= 0 && x + width <= 1601 && y + height <= 1001);
  // What cannot be drawn is told of.
  assert.ok((await scribe({ draw: { id: 9, at: START, ...how, view: null } })).trouble);
});
