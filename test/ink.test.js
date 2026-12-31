import test from 'node:test';
import assert from 'node:assert/strict';
import { Ink } from '../public/ink.js';

const NOW = 1.8e12;
const HOUR = 36e5;
const merge = (n, more) => ({ id: `m${n}`, line: `l${n}`, color: Math.abs(n % 5), at: NOW + n * HOUR, hours: 1 + Math.abs(n % 13) * 7, commits: 1 + Math.abs(n % 9), ...more });
const open = (n, more) => ({ id: `l${n}`, color: n % 4, pr: false, head: `h${n}`, commits: 3, ...more });
const past = (count) => Array.from({ length: count }, (_, i) => merge(-i));
const snap = (lines = [], merges = past(12), head = 't0', ahead = 0) => ({ lines, merges, trunk: { head, ahead } });

const seeded = (...args) => {
  const ink = new Ink();
  assert.equal(ink.apply(snap(...args), NOW), true);
  return ink;
};
const play = (s, seconds, each = () => {}) => {
  for (let i = 0; i < seconds * 20; i++) {
    s.tick(0.05);
    each();
  }
};
const area = (p) => {
  let sum = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    sum += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(sum) / 2;
};
const ids = (list) => list.map((o) => o.id);
const picture = (s) => JSON.stringify(s.drops.map((d) => [d.id, d.s, d.outlines.map((p) => p.map((v) => Math.round(v * 10)))]));

test('opens on the present state, finished and at rest', () => {
  const s = seeded([open(1), open(2, { pr: true })]);
  assert.equal(s.active, false);
  assert.deepEqual(ids(s.drops), ids(past(12)).reverse(), 'oldest first');
  assert.deepEqual(ids(s.floats), ['l1', 'l2']);
  const before = JSON.stringify([s.drops, s.floats, s.view]);
  play(s, 60);
  assert.equal(JSON.stringify([s.drops, s.floats, s.view]), before, 'and stays put');
});

test('a repo without merges shows its trunk as a dot, larger with each commit', () => {
  const few = seeded([], [], 't0', 1);
  const many = seeded([], [], 't0', 30);
  assert.equal(few.active, false);
  assert.ok(few.heart.r > 0 && many.heart.r > few.heart.r);
  assert.ok(Number.isFinite(few.view.zoom));
  few.apply(snap([], [merge(1)], 't1'), NOW + 5000);
  play(few, 20);
  assert.equal(few.heart.r, 0, 'until there is ink to show');
  assert.equal(few.active, false);
});

test('drops keep their area however far they are pushed and turned', () => {
  const s = seeded([], [merge(0)]);
  const [d] = s.drops;
  const before = d.outlines.map(area);
  for (let i = 1; i <= 15; i++) {
    s.apply(snap([], [...Array.from({ length: i }, (_, n) => merge(n + 1)), merge(0)], `t${i}`), NOW + i * 5000);
    play(s, 15);
  }
  assert.equal(s.drops.length, 16);
  assert.equal(s.drops[0], d);
  d.outlines.forEach((p, i) => assert.ok(Math.abs(area(p) / before[i] - 1) < 0.03, `${area(p)} from ${before[i]}`));
});

test('a merged branch glides to where it lands and spreads there', () => {
  const s = seeded([open(1), open(2)]);
  const l = s.floats.find((o) => o.id === 'l1');
  s.apply(snap([open(2)], [merge(1), ...past(12)], 't1'), NOW + 5000);
  let fastest = 0;
  let [x, y] = [l.x, l.y];
  play(s, 20, () => {
    fastest = Math.max(fastest, Math.hypot(l.x - x, l.y - y));
    [x, y] = [l.x, l.y];
    if (!l.wet) assert.ok(!ids(s.drops).includes('m1'), 'no ink before it arrives');
    if (!ids(s.floats).includes('l1')) assert.ok(ids(s.drops).includes('m1'), 'never missing from the print');
  });
  assert.ok(fastest < 12, 'smoothly');
  assert.deepEqual(ids(s.floats), ['l2']);
  assert.equal(s.drops.at(-1).id, 'm1');
  assert.equal(s.active, false);
});

test('a reload shows the same ink', () => {
  const live = seeded([open(1)]);
  live.apply(snap([], [merge(1), ...past(12)], 't1'), NOW + 5000);
  play(live, 20);
  live.apply(snap([], [merge(2), merge(1), ...past(12)], 't2'), NOW + 30000);
  play(live, 20);
  const reloaded = seeded([], [merge(2), merge(1), ...past(12)], 't2');
  assert.deepEqual(ids(live.drops), ids(reloaded.drops));
  live.drops.forEach((d, i) => {
    assert.equal(d.s, reloaded.drops[i].s);
    d.outlines.forEach((p, k) => assert.ok(Math.abs(area(p) / area(reloaded.drops[i].outlines[k]) - 1) < 0.03));
  });
  assert.ok(live.edge.every((v, i) => Math.abs(v - reloaded.edge[i]) < 1.5), 'with the same outline');
  assert.equal(picture(seeded([], past(12))), picture(seeded([], past(12))));
});

test('a commit sends a ripple that leaves the ink where it was', () => {
  const s = seeded([open(1)]);
  const before = picture(s);
  const { size } = s.floats[0];
  s.apply(snap([open(1, { head: 'new', commits: 6 })]), NOW + 5000);
  let moved = false;
  play(s, 1, () => (moved ||= s.drops.some((d) => s.outlines(d)[1].some((v, i) => Math.abs(v - d.outlines[1][i]) > 0.5))));
  assert.ok(moved, 'the ink rocks');
  play(s, 20);
  assert.equal(picture(s), before);
  assert.ok(s.floats[0].r > size, 'and the branch is a little larger');
  assert.equal(s.active, false);

  s.apply(snap([open(1, { head: 'new', commits: 6 })], past(12), 't1', 1), NOW + 40000);
  s.tick(0.05);
  assert.equal(s.moves[0].type, 'ripple');
  assert.equal(s.moves[0].x, 0, 'from the middle, for the trunk');
  play(s, 20);
  assert.equal(picture(s), before);
});

test('a pull request deepens the color, and a closed branch fades away', () => {
  const s = seeded([open(1), open(2)]);
  s.apply(snap([open(1, { pr: true })]), NOW + 5000);
  play(s, 15);
  assert.deepEqual(ids(s.floats), ['l1']);
  assert.equal(s.floats[0].p, 1);
  assert.equal(s.drops.length, 12);
  assert.equal(s.active, false);
});

test('old ink pales before it goes, so nothing vanishes at once', () => {
  const s = seeded([], past(40));
  assert.equal(s.drops.length, 40);
  assert.ok(s.drops[0].s < 0.1);
  assert.equal(s.drops.at(-1).s, 1);
  let merges = past(40);
  for (let i = 1; i <= 5; i++) {
    merges = [merge(i), ...merges].slice(0, 40);
    s.apply(snap([], merges, `t${i}`), NOW + i * 5000);
    const was = new Map(s.drops.map((d) => [d, d.s]));
    play(s, 15, () => {
      for (const [d, v] of was) if (!s.drops.includes(d)) assert.ok(v < 0.1);
      s.drops.forEach((d) => was.set(d, d.s));
    });
  }
  assert.deepEqual(ids(s.drops), ids(merges).reverse());
});

test('open branches keep clear of the ink and of each other, all in view', () => {
  const s = seeded([1, 2, 3, 4, 5, 6].map((n) => open(n, { commits: n * 6 })), past(40));
  for (const [n, l] of s.floats.entries()) {
    for (const o of s.floats.slice(n + 1)) assert.ok(Math.hypot(l.x - o.x, l.y - o.y) > l.r + o.r);
    for (const d of s.drops.filter((o) => o.s > 0.1)) {
      const p = d.outlines[1];
      for (let i = 0; i < p.length; i += 2) assert.ok(Math.hypot(p[i] - l.x, p[i + 1] - l.y) > l.r, 'dry');
    }
    const far = Math.max(Math.abs(l.x - s.view.x), Math.abs(l.y - s.view.y)) + l.r;
    assert.ok(far * s.view.zoom < 300);
  }
});

test('hours of random activity miss nothing and stay light', () => {
  const s = seeded();
  let seed = 7;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  let lines = [];
  let merges = past(12);
  let [head, n, jumps] = [0, 100, 0];
  const wanted = new Set();
  const landed = new Set();
  const note = () => s.drops.forEach((d) => landed.add(d.id));
  for (let i = 1; i <= 250; i++) {
    const roll = rnd();
    const l = lines[Math.floor(rnd() * lines.length)];
    if (!l || (roll < 0.25 && lines.length < 6)) lines = [...lines, open(++n)];
    else if (roll < 0.6) lines = lines.map((o) => (o === l ? { ...l, head: `x${i}`, commits: l.commits + 1 } : o));
    else if (roll < 0.7) head++;
    else {
      lines = lines.filter((o) => o !== l);
      if (rnd() < 0.85) {
        const m = merge(Number(l.id.slice(1)), { at: NOW + i * 1000 });
        wanted.add(m.id);
        merges = [m, ...merges].slice(0, 40);
        head++;
      }
    }
    if (s.apply(snap(lines, merges, `t${head}`), NOW + i * 5000)) jumps++;
    play(s, 4 + rnd() * 16, note);
  }
  play(s, 120, note);
  assert.ok(wanted.size > 40);
  assert.deepEqual([...wanted].filter((id) => !landed.has(id)), []);
  assert.equal(jumps, 0);
  assert.deepEqual(ids(s.floats).sort(), ids(lines).sort());
  assert.equal(s.active, false);
  const points = s.drops.flatMap((d) => d.outlines).reduce((sum, p) => sum + p.length / 2, 0);
  assert.ok(points < 80000, `${points} points`);
  for (const d of s.drops) for (const p of d.outlines) assert.ok(p.every(Number.isFinite));
});
