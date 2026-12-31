import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, BOT, TOP, W, X0 } from '../public/scene.js';

const NOW = 1.8e12;
const merge = (n, more) => ({ id: `m${n}`, line: `l${n}`, color: Math.abs(n % 4), at: NOW + n * 1000, hours: 1 + Math.abs(n % 13) * 7, commits: 1 + Math.abs(n % 9), ...more });
const open = (n, more) => ({ id: `l${n}`, color: n % 4, pr: false, head: `h${n}`, commits: 3, ...more });
const past = (count) => Array.from({ length: count }, (_, i) => merge(-i));
const snap = (lines = [], merges = past(20), head = 't0') => ({ lines, merges, trunk: { head, ahead: 0 } });

const seeded = (...args) => {
  const scene = new Scene();
  assert.equal(scene.apply(snap(...args), NOW), true);
  return scene;
};
const openIds = (s) => s.lines.filter((l) => l.m === null && !l.closed).map((l) => l.id);
const has = (s, id) => s.circles.some((c) => c.id === id);

function check(s) {
  for (const [n, a] of s.circles.entries()) {
    for (const b of s.circles.slice(n + 1)) assert.ok(Math.abs(a.u - b.u) >= a.r + b.r, 'circles never touch');
  }
  for (const [n, a] of s.lines.entries()) {
    assert.ok(X0 + a.x > 40 && X0 + a.x < W - 40, 'branches keep a margin');
    assert.ok(a.m === null || a.m - a.f >= 2 * a.swing - 1e-6, 'room for both curves');
    for (const b of s.lines.slice(n + 1)) {
      if (a.x !== b.x) continue;
      assert.ok((a.m ?? Infinity) <= b.f + 8 || (b.m ?? Infinity) <= a.f + 8, 'one branch per lane');
    }
  }
}

// Runs the scene, checking the layout and the smoothness of every step.
function play(s, seconds, each = () => {}) {
  for (let i = 0; i < seconds * 20; i++) {
    const cam = s.cam;
    const tips = new Map(s.lines.map((l) => [l, l.tip]));
    s.tick(0.05);
    assert.ok(s.cam >= cam - 1e-9 && s.cam - cam < 6, 'the print glides, one way only');
    for (const l of s.lines) {
      if (tips.has(l)) assert.ok(l.tip >= tips.get(l) - 1e-9 && l.tip - tips.get(l) < 8, 'branches grow smoothly');
    }
    check(s);
    each();
  }
}

test('opens on the present state, finished and at rest', () => {
  const s = seeded([open(1), open(2, { pr: true })]);
  check(s);
  assert.equal(s.active, false);
  assert.ok(s.circles.length >= 5);
  assert.deepEqual(openIds(s), ['l1', 'l2']);
  assert.equal(s.y(s.circles.find((c) => c.id === 'm0').u), 118, 'the newest merge is at the head');
  const before = JSON.stringify([s.lines, s.circles]);
  play(s, 600);
  assert.equal(JSON.stringify([s.lines, s.circles]), before, 'and stays put: nothing replays');
});

test('an empty repo is just the trunk', () => {
  const s = seeded([], []);
  assert.equal(s.lines.length + s.circles.length, 0);
  assert.equal(s.active, false);
});

test('the same state again changes nothing', () => {
  const s = seeded([open(1)]);
  assert.equal(s.apply(snap([open(1)]), NOW + 5000), false);
  assert.equal(s.active, false);
});

test('every branch leaves the trunk and every merged one returns to it', () => {
  const s = seeded([open(1), open(2)]);
  for (const l of s.lines) {
    assert.ok(Math.abs(s.x(l, l.f)) < 1e-9);
    if (l.m !== null) {
      assert.ok(Math.abs(s.x(l, l.m)) < 1e-9);
      assert.ok(s.circles.some((c) => c.u === l.m), 'at a circle');
    }
    for (let u = l.f; u < l.tip; u += 1) {
      assert.ok(Math.abs(s.x(l, u + 1) - s.x(l, u)) < 2.4, 'without a corner');
    }
  }
});

test('a commit on a branch moves the print once and puts that branch in front', () => {
  const s = seeded([open(1), open(2)]);
  const [one, two] = ['l1', 'l2'].map((id) => s.lines.find((l) => l.id === id));
  assert.ok(one.tip > two.tip);
  s.apply(snap([open(1), open(2, { head: 'new', commits: 4 })]), NOW + 5000);
  play(s, 15);
  assert.equal(s.cam, 14);
  assert.ok(two.tip > one.tip);
  assert.equal(s.active, false, 'then it rests');
});

test('a commit on the trunk moves the print once', () => {
  const s = seeded([open(1)]);
  s.apply(snap([open(1)], past(20), 't1'), NOW + 5000);
  play(s, 15);
  assert.equal(s.cam, 14);
  assert.equal(s.active, false);
});

test('a pull request being opened changes the color but not the position', () => {
  const s = seeded([open(1)]);
  s.apply(snap([open(1, { pr: true })]), NOW + 5000);
  play(s, 5);
  assert.equal(s.lines.find((l) => l.id === 'l1').p, 1);
  assert.equal(s.cam, 0);
  assert.equal(s.active, false);
});

test('a new branch grows out of the trunk', () => {
  const s = seeded();
  s.apply(snap([open(1)]), NOW + 5000);
  s.tick(0.05);
  const l = s.lines.find((o) => o.id === 'l1');
  assert.ok(Math.abs(s.x(l, l.tip)) < 1, 'it starts at the trunk');
  assert.ok(s.y(l.f) > TOP && s.y(l.f) < BOT);
  play(s, 15);
  assert.ok(Math.abs(s.x(l, l.tip) - l.x) < 1e-9, 'and reaches its lane');
  assert.equal(s.active, false);
});

test('a merge curves back into the trunk and leaves a circle', () => {
  const s = seeded([open(1), open(2)]);
  s.apply(snap([open(2)], [merge(1), ...past(20)], 't1'), NOW + 5000);
  let early = false;
  const l = s.lines.find((o) => o.id === 'l1');
  play(s, 20, () => (early ||= has(s, 'm1') && l.tip < l.m - 2.01));
  assert.equal(early, false, 'the circle waits for the branch to arrive');
  const c = s.circles.find((o) => o.id === 'm1');
  assert.equal(c.u, l.m);
  assert.ok(s.y(c.u) >= TOP + c.r, 'it lands in view');
  assert.deepEqual(openIds(s), ['l2']);
  assert.equal(l.k, 1);
  assert.equal(s.active, false);
});

test('a merge never seen as a branch is still drawn whole', () => {
  const s = seeded();
  s.apply(snap([], [merge(1, { line: null }), ...past(20)], 't1'), NOW + 5000);
  play(s, 25);
  assert.ok(has(s, 'm1'));
  assert.ok(s.lines.some((l) => l.id === 'm1' && l.landed));
  assert.equal(s.active, false);
});

test('a closed branch fades away without a circle', () => {
  const s = seeded([open(1)]);
  const circles = s.circles.length;
  s.apply(snap(), NOW + 5000);
  play(s, 6);
  assert.ok(!s.lines.some((l) => l.id === 'l1'));
  assert.equal(s.circles.length, circles);
  assert.equal(s.active, false);
});

test('after a long absence, or with a lot to show, it jumps to the present', () => {
  const s = seeded([open(1)]);
  assert.equal(s.apply(snap([], [merge(1), ...past(20)]), NOW + 36e5), true);
  assert.equal(s.active, false);
  assert.ok(has(s, 'm1'));

  const many = Array.from({ length: 9 }, (_, i) => merge(i + 2));
  assert.equal(s.apply(snap([], [...many, ...past(20)]), NOW + 36e5 + 5000), true);
  assert.equal(s.active, false);
  assert.ok(has(s, 'm10'));
});

test('an old merge that resurfaces is not treated as new', () => {
  const s = seeded();
  s.apply(snap([], [merge(1, { at: NOW - 30 * 864e5 }), ...past(20)]), NOW + 5000);
  assert.equal(s.queue.length, 0);
});

test('open branches stay in view however long the others are busy', () => {
  const s = seeded([open(1), open(2)]);
  for (let i = 1; i <= 40; i++) {
    s.apply(snap([open(1), open(2, { head: `h2-${i}`, commits: 3 + i })]), NOW + i * 5000);
    play(s, 6);
    for (const l of s.lines.filter((o) => o.m === null)) {
      assert.ok(s.y(l.tip) > TOP && s.y(l.tip) < 260);
    }
  }
});

test('hours of random activity keep the layout sound and miss nothing', () => {
  const s = seeded();
  let seed = 5;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  let lines = [];
  let merges = past(20);
  let head = 0;
  let n = 100;
  let jumps = 0;
  const wanted = new Set();
  const landed = new Set();
  const note = () => s.circles.forEach((c) => landed.add(c.id));
  for (let i = 1; i <= 600; i++) {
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
    play(s, rnd() * 20, note);
  }
  play(s, 120, note);
  assert.ok(wanted.size > 100);
  assert.deepEqual([...wanted].filter((id) => !landed.has(id)), []);
  assert.equal(jumps, 0);
  assert.deepEqual(openIds(s).sort(), lines.map((l) => l.id).sort());
  assert.equal(s.active, false);
});
