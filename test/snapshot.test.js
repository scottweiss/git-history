import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from '../src/github.js';
import { mergedBranch } from '../src/run.js';
import { Palette, shape } from '../src/snapshot.js';

const NOW = Date.parse('2026-12-27T12:00:00Z');
const HOUR = 36e5;
const line = (author, n, more) => ({ key: `branch:${author}${n}`, author, bot: false, pr: true, openedAt: NOW - 9 * HOUR, updatedAt: NOW - HOUR, ...more });
const landed = (author, n, more) => ({ key: `pr:${author}${n}`, line: null, author, bot: false, openedAt: NOW - 9 * HOUR, mergedAt: NOW - n * HOUR, ...more });

test('names never reach the page', () => {
  const raw = { trunk: { head: 'secret-sha', ahead: 1 }, lines: [line('secret-ann', 1, { head: 'secret-tip' })], merges: [landed('secret-bob', 1)] };
  const text = JSON.stringify(shape(raw, { palette: new Palette(null), now: NOW }));
  assert.ok(!/secret|branch|ann|bob/.test(text), text);
});

test('the four most active people get colors, the rest and bots are gray', () => {
  const merges = ['a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 'd', 'd', 'e'].map((p, i) => landed(p, i));
  const p = new Palette(null);
  shape({ lines: [], merges }, { palette: p, now: NOW });
  const color = (author, bot) => p.color({ author, bot }, 'ffffffff');
  assert.equal(new Set(['a', 'b', 'c', 'd'].map((x) => color(x))).size, 4);
  assert.equal(color('e'), 4);
  assert.equal(color('a', true), 4);
});

test('colors survive a restart and a change in who is busiest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mgv-'));
  const file = join(dir, 'state', 'x.json');
  const one = new Palette(file);
  one.learn([{ author: 'a' }, { author: 'a' }, { author: 'b' }]);
  const two = new Palette(file);
  two.learn([{ author: 'b' }, { author: 'b' }, { author: 'c' }]);
  assert.equal(two.color({ author: 'a' }, 'f'), one.color({ author: 'a' }, 'f'));
  assert.equal(two.color({ author: 'b' }, 'f'), one.color({ author: 'b' }, 'f'));
  rmSync(dir, { recursive: true });
});

test('a lone author gets varied colors', () => {
  const merges = Array.from({ length: 20 }, (_, i) => landed('solo', i));
  const out = shape({ lines: [], merges }, { palette: new Palette(null), now: NOW });
  assert.ok(new Set(out.merges.map((m) => m.color)).size > 1);
});

test('stale lines are left out and the freshest are kept', () => {
  const lines = [line('a', 1, { updatedAt: NOW - 40 * 24 * HOUR }), ...[5, 2, 3].map((h) => line('b', h, { updatedAt: NOW - h * HOUR }))];
  const out = shape({ lines, merges: [] }, { palette: new Palette(null), maxLines: 2, now: NOW });
  assert.equal(out.lines.length, 2);
});

test('branch names are read from merge subjects', () => {
  assert.equal(mergedBranch("Merge branch 'feat/x' into main"), 'feat/x');
  assert.equal(mergedBranch("Merge remote-tracking branch 'origin/y'"), 'y');
  assert.equal(mergedBranch('Merge pull request #12 from someone/feat/z'), 'feat/z');
  assert.equal(mergedBranch('Merge the thing'), null);
});

test('GitHub answers become lines and merges', () => {
  const iso = (h) => new Date(NOW - h * HOUR).toISOString();
  const pr = (number, more) => ({ number, createdAt: iso(30), updatedAt: iso(2), mergedAt: null, isDraft: false, isCrossRepository: false, headRefOid: `o${number}`, commits: { totalCount: number }, headRefName: `b${number}`, baseRefName: 'main', author: { __typename: 'User', login: 'a' }, ...more });
  const commit = (oid, headline, parents, prs) => ({ oid, committedDate: iso(3), messageHeadline: headline, parents: { totalCount: parents }, author: { name: 'a', user: null }, associatedPullRequests: { totalCount: prs } });
  const ref = (name, h) => ({ name, target: { oid: `o-${name}`, committedDate: iso(h), author: { name: 'a', user: { login: 'a' } } } });
  const repo = {
    open: { nodes: [pr(1), pr(2, { isDraft: true }), pr(3, { isCrossRepository: true })] },
    merged: { nodes: [pr(4, { mergedAt: iso(1) }), pr(5, { mergedAt: iso(1), baseRefName: 'other' })] },
    trunk: { target: { history: { nodes: [
      commit('x1', "Merge branch 'direct'", 2, 0),
      commit('x2', "Merge branch 'main' of github.com:o/r", 2, 0),
      commit('x3', 'Merge pull request #4 from o/b4', 2, 1),
      commit('x4', 'Plain work', 1, 0),
    ] } } },
  };
  const refs = [ref('main', 1), ref('develop', 1), ref('b1', 1), ref('b4', 2), ref('new', 5), ref('old', 900), ref('direct', 4)];
  const out = parse(repo, refs, { trunk: 'main', ignore: ['develop'], staleDays: 14 }, NOW);
  assert.deepEqual(out.lines.map((l) => [l.key, l.pr]), [['branch:b1', true], ['branch:b2', false], ['pr:3', true]]);
  assert.deepEqual(out.merges.map((m) => [m.key, m.line]), [['pr:4', 'branch:b4'], ['commit:x1', 'branch:direct']]);
  assert.deepEqual(out.bare.map((b) => [b.name, b.head]), [['new', 'o-new']]);
  assert.deepEqual(out.lines.map((l) => [l.head, l.commits]), [['o1', 1], ['o2', 2], ['o3', 3]]);
  assert.deepEqual(out.trunk, { head: 'x1', ahead: 0 });
});
