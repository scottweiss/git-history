import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CELLAR, NICHES, PLACES } from '../public/realm/keep.js';
import { Hollow, maze, route } from '../public/realm/hollow.js';
import { circle, deeds, spines } from '../public/realm/places.js';
import { Relief } from '../public/realm/relief.js';
import { DROPS, Foe, Strife, warning } from '../public/realm/strife.js';
import { Tale } from '../public/realm/tale.js';
import { build } from '../public/world.js';
import { survey } from '../src/survey.js';
import { everything } from './helpers.js';

const ink = readFileSync(new URL('../public/realm/tale.ink', import.meta.url), 'utf8');
const tale = (about) => new Tale(ink, { land: 'here', trunk: 'main', ...about });
// Hears a part out, and always gives the same answer.
function hear(t, part, answer = 0) {
  const said = [];
  for (let line = t.open(part, { who: 'A miner' }); line; line = line.choices.length ? t.choose(Math.min(answer, line.choices.length - 1)) : t.next()) said.push(line);
  return said;
}

test('the tale leads from the fall to the Eye', () => {
  const t = tale();
  const tasks = [t.task];
  for (const part of ['woke', 'somebody', 'chronicler', 'settled', 'remembered', 'hushed', 'eye']) {
    assert.ok(hear(t, part).length, part);
    if (t.task !== tasks.at(-1)) tasks.push(t.task);
  }
  assert.deepEqual(tasks, ['Find somebody to talk to', 'Find the Chronicler in the castle', 'Find the three shards of the lens', 'Climb the great tower of the castle', '']);
  assert.equal(t.stage, 'done');
});

test('the tale ends in three ways', () => {
  const ends = [0, 1, 2].map((answer) => {
    const t = tale();
    for (const part of ['somebody', 'chronicler', 'settled', 'remembered', 'hushed']) hear(t, part);
    hear(t, 'eye', answer);
    return t.get('ending');
  });
  assert.deepEqual(ends.sort(), ['closed', 'looked', 'stayed']);
});

test('the tale goes on where one left it', () => {
  const t = tale();
  for (const part of ['somebody', 'chronicler', 'settled']) hear(t, part);
  const later = tale({ saved: t.saved() });
  assert.deepEqual([later.stage, later.shards], ['shards', ['strife']]);
  assert.equal(tale({ saved: '{"from":"another edition"}' }).stage, 'fallen');
});

test('where nobody quarrels and little has happened the tale can still be finished', () => {
  const t = tale({ battles: false, stones: false });
  hear(t, 'somebody');
  hear(t, 'chronicler');
  assert.deepEqual(t.shards, ['strife', 'memory']);
  hear(t, 'hushed');
  assert.equal(t.shards.length, 3);
});

test('the stones hold what happened, and the oldest has sunk the deepest', () => {
  const world = build({ name: 'here', ...survey(everything(), null, 'here') });
  const life = { deeds: Array.from({ length: 12 }, (_, i) => ({ subject: `Deed ${i}`, at: 1e12 - i * 1e7 })), companies: [] };
  const { stones } = circle(new Relief(world), world, life, []);
  assert.equal(stones.length, 5);
  const old = stones.toSorted((a, b) => a.deed.at - b.deed.at);
  for (let i = 1; i < old.length; i++) assert.ok(old[i].sunk < old[i - 1].sunk);
  assert.deepEqual(deeds({ deeds: life.deeds.slice(0, 2) }), []);
});

test('one of three books is named like the trunk', () => {
  for (const companies of [[], [{ id: 'a' }], [{ id: 'a' }, { id: 'main' }, { id: 'b' }, { id: 'c' }]]) {
    const names = spines('main', { companies });
    assert.equal(new Set(names).size, 3);
    assert.ok(names.includes('main'));
  }
});

test('those in the cellar find everybody, but only move while nobody looks', () => {
  const graph = maze();
  const door = [PLACES.stair[0] - 3.4, -12.3];
  for (const [x, z] of NICHES) assert.ok(route(graph, [x, z], door).length, `${[x, z]}`);
  const feet = [door[0], CELLAR, door[1]];
  const hollow = new Hollow([]);
  for (let t = 0; t < 300; t++) assert.equal(hollow.act(1 / 30, feet, () => true), null);
  assert.ok(hollow.all.every((o) => o.x === o.home[0] && o.z === o.home[1]));
  let caught = null;
  for (let t = 0; t < 1800 && !caught; t++) caught = hollow.act(1 / 30, feet, () => false);
  assert.ok(caught);
  hollow.reset();
  for (let t = 0; t < 300; t++) assert.equal(hollow.act(1 / 30, feet, () => false, true), null);
});

// A duel without anything to see.
function duel(hero = {}) {
  const told = [];
  const realm = {
    pal: { red: 'red' }, muster: { color: () => 'blue' }, sounds: { play() {} },
    hero: { blocks: false, guarded: 0, hits: 0, faces: () => true, push() {}, hurt() { this.hits++; }, ...hero },
    hud: { tell: (text) => told.push(text), title() {}, settle: async () => 0 }, settled: (s) => told.push(s.takes),
  };
  const strife = new Strife(realm, { x: 0, y: 0, paths: ['a.js'], sides: new Set(['a', 'b']), houses: ['Ada', 'Bob'] });
  return { realm, strife, told };
}
async function step(strife) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ path: 'a.js', ours: { branch: 'a', house: 'Ada' }, theirs: { branch: 'b', house: 'Bob' }, hunks: [{ ours: ['1'], theirs: ['2'] }, { ours: ['3'], theirs: ['4'] }] }) });
  try {
    await strife.step();
  } finally {
    globalThis.fetch = real;
  }
}

test('both champions turn on whoever steps between them', async () => {
  const { realm, strife } = duel();
  strife.act(0.1, [0, 0, 5]);
  assert.equal(strife.state, 'ready');
  await step(strife);
  for (let t = 0; t < 60 * 12; t++) strife.act(1 / 60, [0, 0, 5]);
  assert.ok(realm.hero.hits >= 3 && realm.hero.hits < DROPS * 2, `${realm.hero.hits}`);
  strife.act(0.1, [0, 0, 60]);
  strife.act(0.1, [0, 0, 60]);
  assert.equal(strife.state, 'far');
});

test('a guard holds, and just in time it is a parry', async () => {
  for (const [guarded, parried] of [[2, false], [0.1, true]]) {
    const { realm, strife, told } = duel({ blocks: true, guarded });
    await step(strife);
    for (let t = 0; t < 60 * 6; t++) strife.act(1 / 60, [0, 0, 3]);
    assert.equal(realm.hero.hits, 0);
    assert.equal(told.includes('Parried'), parried);
  }
  const foe = new Foe(0, { branch: 'a', house: 'Ada' }, 'blue', 0, 0);
  Object.assign(foe, { does: 'reel', open: true });
  foe.hurt();
  assert.equal(foe.life, foe.most - 2);
  assert.ok(warning(0) > warning(2));
});

test('once both are on their knees one decides, quarrel by quarrel', async () => {
  const { strife, told } = duel();
  await step(strife);
  for (let n = 0; n < 400 && strife.state !== 'peace'; n++) {
    const f = strife.foes.find((o) => !o.down);
    if (strife.state === 'fight' && f) strife.strike([f.x - 1, 0, f.y], [1, 0]);
    strife.act(1 / 30, [0, 0, 3]);
    await null;
  }
  assert.equal(strife.state, 'peace');
  assert.deepEqual(told.at(-1), [0, 0]);
});
