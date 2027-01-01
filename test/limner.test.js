import assert from 'node:assert/strict';
import { test } from 'node:test';
import { survey } from '../src/survey.js';
import './canvas.js';
import { everything } from './helpers.js';

// What goes from one to the other is copied, as in a browser, where nothing gets
// through that cannot be.
const ear = () => {
  const heard = [];
  return { heard, postMessage: (news) => heard.push(structuredClone(news)) };
};
const page = ear();
Object.assign(globalThis, { self: globalThis, fonts: { add() {} }, FontFace: class { load = async () => this; }, onmessage: null, postMessage: page.postMessage });
const calm = (ms = 0) => new Promise((done) => setTimeout(done, ms));
const until = async (is) => {
  const began = Date.now();
  while (!is()) {
    assert.ok(Date.now() - began < 5000, 'nothing comes of it');
    await calm(5);
  }
};

await import('../public/worker.js');
const surveyor = globalThis.onmessage;
await import('../public/limner.js');
const limner = globalThis.onmessage;
const land = { name: 'Test', provinces: survey(everything(), null, 'Test').provinces };
const last = (ears) => ears.heard.at(-1);

test('whoever comes later hears of the whole land', async () => {
  const [early, late] = [ear(), ear()];
  surveyor({ data: { hand: { id: 1, port: early } } });
  surveyor({ data: { land, roads: [] } });
  await until(() => last(page)?.marks?.length);
  // The names come after the roads, and only the page needs them.
  const [{ world, marks, labels }, { roads: none }] = page.heard;
  assert.ok(labels.list.length && world.spots && !marks.length && !none.length);
  const [a, b] = world.provinces.filter((p) => p.path);
  surveyor({ data: { roads: [[a.path, b.path, 0.5]], spots: [[world.capital.x + 9, world.capital.y, 1, 0]] } });
  await until(() => page.heard.some((news) => news.prints) && last(page).marks);
  const roads = page.heard.findLast((news) => news.roads);
  assert.ok(roads.roads[0].parts.length && last(page).marks.length);
  assert.ok(early.heard.every((news) => !news.marks && !news.prints));
  surveyor({ data: { hand: { id: 2, port: late } } });
  await until(() => late.heard.length);
  const all = Object.assign({}, ...early.heard);
  assert.deepEqual(late.heard, [all]);
  assert.equal(all.told, last(page).told);
  // Who has left hears nothing any more.
  const many = early.heard.length;
  surveyor({ data: { leave: 1 } });
  surveyor({ data: { grain: 'day' } });
  await until(() => last(page).grain);
  assert.equal(early.heard.length, many);
  assert.deepEqual(last(late), { told: all.told + 1 });
});

test('small names are written anew for a small window', async () => {
  const before = page.heard.findLast((news) => news.marks).marks;
  const hand = ear();
  surveyor({ data: { hand: { id: 3, port: hand } } });
  const many = page.heard.length;
  surveyor({ data: { lettering: 1.5 } });
  await until(() => page.heard.length > many);
  surveyor({ data: { leave: 3 } });
  const { marks, ...rest } = last(page);
  assert.deepEqual(Object.keys(rest), ['told']);
  const size = (list, kind) => list.find((m) => m.kind === kind).size;
  for (const kind of ['town', 'hamlet', 'file']) assert.ok(Math.abs(size(marks, kind) / size(before, kind) - 1.5) < 1e-9, kind);
  for (const kind of ['capital', 'province']) assert.equal(size(marks, kind), size(before, kind));
  // No one has to draw the land again for that.
  assert.ok(hand.heard.every((news) => !news.marks));
});

test('what goes wrong does not stop the one who shapes the land', async () => {
  surveyor({ data: { roads: null } });
  surveyor({ data: { grain: 'moon' } });
  await until(() => last(page).grain?.look === 'moon');
  assert.ok(page.heard.at(-2).trouble);
});

test('nobody draws before they have heard what the page had heard', async () => {
  const port = {};
  const answers = ear();
  const back = globalThis.postMessage;
  globalThis.postMessage = answers.postMessage;
  const news = structuredClone(Object.assign({}, ...page.heard.slice(0, 3)));
  const { told } = news;
  delete news.told;
  const { x, y } = news.world.capital;
  const job = (id, k, look = 'day') => ({ id, k, x: 200 - x * k, y: 150 - y * k, width: 400, height: 300, dpr: 1, fit: 0.6, look, made: [], fires: new Set(), lit: new Set(), bare: false, heard: told });
  limner({ data: { port, look: 'day' } });
  await until(() => answers.heard.length);
  assert.deepEqual(answers.heard.splice(0), [{ ready: true }]);
  limner({ data: job(1, 3) });
  await calm(20);
  assert.deepEqual(answers.heard, []);
  port.onmessage({ data: { world: news.world, labels: news.labels, told: told - 1 } });
  await calm(20);
  assert.deepEqual(answers.heard, []);
  port.onmessage({ data: { roads: news.roads, stains: null, told } });
  await until(() => answers.heard.length);
  const [first] = answers.heard;
  assert.deepEqual([first.id, first.picture.width, first.picture.height], [1, 400, 300]);
  assert.ok(first.picture.marks > 500);
  // One that cannot be drawn is told of, and the next one is drawn all the same.
  limner({ data: job(2, 3, 'no such light') });
  limner({ data: job(3, 3) });
  await until(() => answers.heard.length > 2);
  assert.ok(answers.heard[1].id === 2 && answers.heard[1].trouble);
  // While nobody asks for anything it gets to know the land, which changes nothing.
  await calm(900);
  limner({ data: job(4, 3) });
  await until(() => answers.heard.length > 3);
  for (const { picture } of answers.heard.slice(2)) assert.deepEqual(picture, first.picture);
  globalThis.postMessage = back;
});
