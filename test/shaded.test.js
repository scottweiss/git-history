import test from 'node:test';
import assert from 'node:assert/strict';
import { KEEP, Rings, SIDES } from '../public/rings.js';
import { Loom, THREADS } from '../public/loom.js';
import { drift, palette } from '../public/palette.js';

const NOW = 1.8e12;
const HOUR = 36e5;
const size = (n) => ({ added: 10 + (n % 7) * 90, deleted: (n % 5) * 30, files: 1 + (n % 8), areas: [[n % 4, 40 + n], [(n + 1) % 4, 10]] });
const merge = (n, more) => ({ id: `m${n}`, line: `l${n}`, color: Math.abs(n % 5), at: NOW + n * HOUR, hours: Math.abs(n % 6) * 3, commits: 1 + Math.abs(n % 9), ...size(Math.abs(n)), ...more });
const open = (n, more) => ({ id: `l${n}`, color: n % 4, pr: false, head: `h${n}`, commits: 3, ...size(n), ...more });
const past = (count) => Array.from({ length: count }, (_, i) => merge(-i));
const snap = (lines = [], merges = past(12), head = 't0') => ({ lines, merges, trunk: { head, ahead: 2 }, areas: [9, 4, 6, 2] });
const play = (s, seconds) => {
  for (let i = 0; i < seconds * 20; i++) s.tick(0.05);
};
const settled = (s) => {
  for (let i = 0; s.active && i < 8000; i++) s.tick(0.05);
  assert.equal(s.active, false, 'it comes to rest');
};
const sound = (list) => assert.ok(list.every(Number.isFinite));

for (const View of [Rings, Loom]) {
  const seeded = (...args) => {
    const s = new View();
    assert.equal(s.apply(snap(...args), NOW), true);
    return s;
  };
  const made = (s) => (s.rings ?? s.cloth).map((m) => m.id);

  test(`${View.name}: opens at rest, the same after a reload`, () => {
    const [a, b] = [seeded([open(1), open(2)]), seeded([open(1), open(2)])];
    assert.equal(a.active, false);
    assert.deepEqual(made(a), past(12).map((m) => m.id).reverse());
    const text = JSON.stringify(a);
    assert.equal(text, JSON.stringify(b));
    play(a, 30);
    assert.equal(JSON.stringify(a), text, 'and stays put');
  });

  test(`${View.name}: a branch opens, grows and merges`, () => {
    const s = seeded();
    s.apply(snap([open(5)]), NOW + 5000);
    settled(s);
    assert.deepEqual(s.open().map((l) => l.id), ['l5']);
    s.apply(snap([open(5, { head: 'h5b', commits: 6 })]), NOW + 10000);
    play(s, 2);
    assert.ok((s.pulses ?? s.plucks).length, 'a commit shows');
    settled(s);
    s.apply(snap([], [merge(5), ...past(12)], 't1'), NOW + 15000);
    settled(s);
    assert.equal(s.open().length, 0);
    assert.equal(made(s).at(-1), 'm5');
  });

  test(`${View.name}: a closed branch goes, and an empty or bare repo is fine`, () => {
    const s = seeded([open(1)]);
    s.apply(snap(), NOW + 5000);
    settled(s);
    assert.equal(s.open().length, 0);
    const bare = new View();
    bare.apply({ lines: [], merges: [], trunk: { head: null, ahead: 0 } }, NOW);
    play(bare, 5);
    assert.equal(bare.active, false);
    const plain = new View(); // from a source that knows nothing of files
    const old = ({ id, line, color, at, hours, commits }) => ({ id, line, color, at, hours, commits });
    plain.apply({ lines: [], merges: past(5).map(old), trunk: { head: 'a', ahead: 0 } }, NOW);
    assert.equal(made(plain).length, 5);
    if (plain.bounds) sound([...plain.bounds]);
  });
}

test('Rings: each lies outside the last, and old ones make room', () => {
  const s = new Rings();
  s.apply(snap([], past(KEEP)), NOW);
  for (let i = 1; i <= 3; i++) {
    s.apply(snap([], [...Array.from({ length: i }, (_, k) => merge(i - k)), ...past(KEEP)], `t${i}`), NOW + i * 5000);
    settled(s);
    assert.equal(s.rings.length, KEEP);
    for (let j = SIDES; j < s.bounds.length; j++) assert.ok(s.bounds[j] > s.bounds[j - SIDES]);
  }
  sound(Object.values(s.view));
});

test('Rings: a merge is thickest towards what it changed', () => {
  const s = new Rings();
  s.apply(snap([], [merge(0, { areas: [[2, 500]] })]), NOW);
  const { angle } = s.places[2];
  const at = (a) => s.rings[0].profile[Math.round((((a / (2 * Math.PI)) % 1) + 1) * SIDES) % SIDES];
  assert.ok(at(angle) > 2 * at(angle + Math.PI));
});

test('Loom: every thread hangs for an area, and a merge covers what it changed', () => {
  const s = new Loom();
  s.apply(snap([], [merge(0, { areas: [[1, 300]] })]), NOW);
  assert.equal(s.threads.length, THREADS);
  assert.equal(new Set(s.threads).size, 4);
  const [{ lift }] = s.cloth;
  assert.ok(lift[1] > 4 && lift[0] === 1 && lift[3] === 1);
});

test('on black, colors and place keep changing, and people stay apart', () => {
  assert.deepEqual(drift(false, 1e6), [0, 0]);
  assert.deepEqual(palette(true).paper, [0, 0, 0]);
  for (let t = 0; t < 7200; t += 60) {
    const { colors } = palette(true, t);
    for (const [i, a] of colors.entries()) {
      sound(a);
      for (const b of colors.slice(i + 1)) assert.ok(Math.hypot(...a.map((v, k) => v - b[k])) > 20, `at ${t}`);
    }
    const later = palette(true, t + 960).colors;
    assert.ok(Math.hypot(...colors[0].map((v, k) => v - later[0][k])) > 15, `at ${t}`);
  }
});
