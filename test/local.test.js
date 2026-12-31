import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { local } from '../src/local.js';

const config = { trunk: null, staleDays: 14, maxLines: 5, ignore: ['develop'] };

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'mgv-repo-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const commit = (subject, who = 'ann', daysAgo = 0) => {
    const date = new Date(Date.now() - daysAgo * 864e5).toISOString();
    execFileSync('git', ['-C', dir, '-c', `user.name=${who}`, '-c', `user.email=${who}@example.com`, '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', subject], {
      env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
    });
  };
  const merge = (branch) => git('-c', 'user.name=ann', '-c', 'user.email=ann@example.com', '-c', 'commit.gpgsign=false', 'merge', '-q', '--no-ff', '--no-edit', branch);
  git('init', '-q', '-b', 'main');
  return { dir, git, commit, merge };
}

test('open, merged, squashed, stale and ignored branches', async (t) => {
  const { dir, git, commit, merge } = repo(t);
  commit('first', 'ann', 60);
  git('switch', '-qc', 'landed');
  commit('work', 'ben', 1);
  git('switch', '-q', 'main');
  merge('landed');
  commit('Add a thing (#12)', 'cy');
  commit('plain work');
  for (const [name, days] of [['active', 0], ['stale', 40], ['develop', 0]]) {
    git('switch', '-qc', name, 'main');
    commit('wip', 'dot', days);
  }
  git('switch', '-q', 'main');
  git('branch', 'untouched');

  const out = await local(dir, config)();
  assert.deepEqual(out.lines.map((l) => [l.key, l.author, l.pr]), [['branch:active', 'dot@example.com', false]]);
  assert.deepEqual(out.merges.map((m) => [m.line, m.author]), [[null, 'cy@example.com'], ['branch:landed', 'ben@example.com']]);
  assert.ok(out.merges[1].mergedAt - out.merges[1].openedAt > 20 * 36e5);
  assert.deepEqual(out.trunk, { head: git('rev-parse', 'main'), ahead: 1 });
  assert.equal(out.lines[0].head, git('rev-parse', 'active'));
});

test('a merge is noticed on the next read', async (t) => {
  const { dir, git, commit, merge } = repo(t);
  commit('first');
  git('switch', '-qc', 'feat/x');
  commit('work');
  git('switch', '-q', 'main');
  const read = local(dir, config);
  const first = await read();
  assert.equal(first.lines[0].key, 'branch:feat/x');
  assert.equal(first.lines[0].commits, 1);
  git('switch', '-q', 'feat/x');
  commit('more work');
  git('switch', '-q', 'main');
  const second = await read();
  assert.equal(second.lines[0].commits, 2);
  assert.notEqual(second.lines[0].head, first.lines[0].head);
  merge('feat/x');
  const after = await read();
  assert.equal(after.lines.length, 0);
  assert.equal(after.merges[0].line, 'branch:feat/x');
});

test('reading leaves the repo untouched, and an empty repo is fine', async (t) => {
  const { dir, git, commit } = repo(t);
  assert.deepEqual(await local(dir, config)(), { lines: [], merges: [], trunk: { head: null, ahead: 0 } });
  commit('first');
  const state = () => git('for-each-ref') + git('status', '--porcelain=v2', '--branch');
  const before = state();
  await local(dir, config)();
  assert.equal(state(), before);
});

test('a wrong trunk name is reported', async (t) => {
  const { dir, commit } = repo(t);
  commit('first');
  await assert.rejects(local(dir, { ...config, trunk: 'nope' })(), /"nope" is not in/);
});

test('the size of a merge and of an open branch, by file', async (t) => {
  const { dir, git, commit, merge } = repo(t);
  const write = (name, text) => {
    writeFileSync(join(dir, name), text);
    git('add', name);
  };
  write('a', 'one\ntwo\n');
  commit('first');
  git('switch', '-qc', 'landed');
  write('a', 'one\n');
  write('b', '1\n2\n3\n');
  commit('work');
  git('switch', '-q', 'main');
  merge('landed');
  git('switch', '-qc', 'active');
  write('c', 'x\n');
  commit('wip');
  git('switch', '-q', 'main');
  commit('plain work');
  const out = await local(dir, config)();
  assert.deepEqual(out.merges[0].files, [['a', 0, 1], ['b', 3, 0]]);
  assert.deepEqual(out.lines[0].files, [['c', 1, 0]]);
});
