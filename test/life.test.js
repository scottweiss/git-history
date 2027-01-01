import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { open } from '../src/git.js';
import { houses, mergedBranch } from '../src/houses.js';
import { gather, heat, quarrels, roads, watch } from '../src/life.js';
import { repo } from './helpers.js';

const config = { trunk: null, days: 2, most: 60, fade: 36, ignore: [], author: 'Ada Lovelace' };
const provinces = [{ path: '', r: 1 }, { path: 'app', r: 1 }, { path: 'docs', r: 1 }];
const text = (word) => Array.from({ length: 12 }, (_, i) => `${word} ${i}`).join('\n');

async function look(t, r, more = {}) {
  const git = await open(r.path);
  t.after(git.close);
  return watch(git, { ...config, ...more });
}

test('conflicts are found before anyone merges', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a'), 'app/b.js': text('b') });
  for (const [branch, change] of [['pip/one', 'ONE'], ['pip/two', 'TWO'], ['pip/far', null]]) {
    r.git('switch', '-q', '-c', branch, 'main');
    r.commit(branch, change ? { 'app/a.js': text('a').replace('a 5', change) } : { 'app/b.js': text('b').replace('b 11', 'far') });
  }
  r.git('switch', '-q', 'main');
  const life = await (await look(t, r))(provinces);
  assert.deepEqual(life.companies.map((c) => c.id).sort(), ['pip/far', 'pip/one', 'pip/two']);
  assert.equal(life.battles.length, 1);
  assert.deepEqual(life.battles[0].sides.sort(), ['pip/one', 'pip/two']);
  assert.deepEqual(life.battles[0].paths, ['app/a.js']);
  assert.ok(life.companies.every((c) => c.house === 'Pip' && c.clashes === 0));
});

test('the same file without a conflict is only tense', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a') });
  for (const [branch, line] of [['one', 'a 0'], ['two', 'a 11']]) {
    r.git('switch', '-q', '-c', branch, 'main');
    r.commit(branch, { 'app/a.js': text('a').replace(new RegExp(`${line}$`, 'm'), 'changed') });
  }
  r.git('switch', '-q', 'main');
  const life = await (await look(t, r))(provinces);
  assert.equal(life.battles.length, 0);
  assert.equal(life.tense.length, 1);
});

test('a branch that no longer merges into the trunk is cut off', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a') });
  r.git('switch', '-q', '-c', 'late');
  r.commit('late', { 'app/a.js': text('a').replace('a 5', 'late') });
  r.git('switch', '-q', 'main');
  r.commit('early', { 'app/a.js': text('a').replace('a 5', 'early') });
  const [c] = (await (await look(t, r))(provinces)).companies;
  assert.deepEqual([c.clashes, c.clash, c.behind, c.commits], [1, ['app/a.js'], 1, 1]);
});

test('work that has landed is not in the field, even if it was squashed', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a') });
  r.git('switch', '-q', '-c', 'pip/done');
  r.commit('one', { 'app/a.js': `${text('a')}\nmore` });
  r.commit('two', { 'docs/x.md': 'x' });
  r.git('switch', '-q', 'main');
  r.git('merge', '-q', '--squash', 'pip/done');
  r.git('commit', '-q', '-m', 'Done (#4)');
  const life = await (await look(t, r))(provinces);
  assert.equal(life.companies.length, 0);
  assert.equal(life.deeds[0].touched, 2);
});

test('a merge belongs to the house of its branch', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': 'a' });
  for (const n of ['a', 'b', 'c']) r.git('branch', `pip/${n}`);
  r.git('switch', '-q', 'pip/a');
  r.commit('work', { 'app/a.js': 'b' });
  r.git('switch', '-q', 'main');
  r.git('merge', '-q', '--no-ff', '-m', 'A subject that says nothing', 'pip/a');
  const life = await (await look(t, r))(provinces);
  assert.deepEqual([life.deeds[0].house, life.deeds[0].branch], ['Pip', 'pip/a']);
});

test('uncommitted work is seen, in every working folder', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': 'a' });
  r.git('worktree', 'add', '-q', '-b', 'side', join(r.path, '.trees', 'side'));
  r.write('.trees/side/app/a.js', 'edited');
  r.write('.git/info/exclude', '.trees\n');
  const again = await look(t, r);
  let life = await again(provinces);
  for (let i = 0; i < 40 && !life.scouts.length; i++) {
    await new Promise((done) => setTimeout(done, 50));
    life = await again(provinces);
  }
  assert.deepEqual(life.scouts.map((s) => [s.id, s.branch, s.files]), [['side', 'side', ['app/a.js']]]);
});

test('looking leaves no trace in the repo', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a') });
  for (const n of ['one', 'two']) {
    r.git('switch', '-q', '-c', n, 'main');
    r.commit(n, { 'app/a.js': text('a').replace('a 5', n) });
  }
  // Git may renew the date of an object it already has, but nothing else.
  const every = () =>
    readdirSync(join(r.path, '.git'), { recursive: true }).sort().map((f) => {
      const file = join(r.path, '.git', f);
      if (statSync(file).isDirectory()) return f;
      return [f, readFileSync(file, 'base64'), f.startsWith('objects') ? 0 : statSync(file).mtimeMs].join(' ');
    });
  const before = every();
  const life = await (await look(t, r))(provinces);
  await new Promise((done) => setTimeout(done, 300));
  assert.equal(life.battles.length, 1);
  assert.deepEqual(every(), before);
});

test('it only reads again when something changed', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': 'a' });
  const again = await look(t, r);
  const first = await again(provinces);
  assert.equal(await again(provinces), first);
  r.commit('more', { 'app/a.js': 'b' });
  assert.notEqual(await again(provinces), first);
});

test('prefixes used often are houses, but kinds of work and tickets are not', () => {
  const names = ['pip/a', 'pip/b', 'pip/c', 'fix/a', 'fix/b', 'fix/c', 'crew12/a', 'crew12/b', 'crew12/c', 'once/a'];
  const of = houses(names);
  assert.equal(of('pip/z', 'Ada'), 'Pip');
  for (const n of ['fix/a', 'crew12/a', 'once/a', 'plain', null]) assert.equal(of(n, 'Ada Lovelace'), 'Ada');
  assert.equal(of(null, ''), 'Wanderers');
});

test('an agent that signed the work gets it, and one person is one house', () => {
  const of = houses(['pip/a', 'pip/b', 'pip/c'], ['Ada Lovelace', 'adalovelace']);
  assert.equal(of('fix/a', 'Ada Lovelace', 'Grace <g@example.com>\x03Claude Opus <c@example.com>'), 'Claude');
  assert.equal(of('pip/a', 'Ada Lovelace', 'Claude <c@example.com>'), 'Pip');
  assert.equal(of(null, 'copilot-swe-agent[bot]'), 'Copilot');
  assert.equal(of(null, 'Ada Lovelace', 'Claudette <c@example.com>'), 'Ada');
  assert.equal(of(null, 'adalovelace'), 'Ada');
});

test('branch names are read from merge subjects', () => {
  assert.equal(mergedBranch("Merge branch 'a/b' into main"), 'a/b');
  assert.equal(mergedBranch('Merge pull request #3 from org/pip/x'), 'pip/x');
  assert.equal(mergedBranch('Fix it'), null);
});

test('files fought over by the same branches are one battle', () => {
  const out = gather(new Map([['x', new Set(['a', 'b'])], ['y', new Set(['b', 'a'])], ['z', new Set(['a', 'b', 'c'])]]));
  assert.deepEqual(out.map((b) => [b.sides.length, b.paths]), [[3, ['z']], [2, ['x', 'y']]]);
});

test('heat fades with time and roads join what changes together', () => {
  const now = Date.now();
  const deed = (house, hours, ...paths) => ({ house, at: now - hours * 36e5, files: paths.map((p) => [p, 1, 1]) });
  const met = new Map(heat([], [deed('Pip', 0, 'a'), deed('Ada', 72, 'b')], now, 36 * 36e5).map((h) => [h[0], h]));
  assert.ok(met.get('a')[1] > met.get('b')[1]);
  assert.equal(met.get('b')[2], 'Ada');
  assert.deepEqual(roads([deed('Pip', 0, 'app/a', 'docs/b')], provinces), [['app', 'docs', 1]]);
});

test('one can read what a battle is about', async (t) => {
  const r = repo(t);
  r.commit('start', { 'app/a.js': text('a') });
  for (const [branch, change] of [['pip/one', 'ONE'], ['ann/two', 'TWO']]) {
    r.git('switch', '-q', '-c', branch, 'main');
    r.commit(branch, { 'app/a.js': text('a').replace('a 5', change) });
  }
  r.git('switch', '-q', 'main');
  const watching = await look(t, r);
  assert.equal(await watching.quarrel('app/a.js'), null);
  await watching(provinces);
  const told = await watching.quarrel('app/a.js');
  assert.deepEqual([told.ours.branch, told.theirs.branch].sort(), ['ann/two', 'pip/one']);
  assert.equal(told.hunks.length, 1);
  const [{ ours, theirs }] = told.hunks;
  assert.deepEqual([ours, theirs].flat().sort(), ['ONE', 'TWO']);
  assert.equal(await watching.quarrel('app/b.js'), null);
  assert.equal(await watching.quarrel('../../etc/passwd'), null);
});

test('marks in the text are told apart from a quarrel', () => {
  const told = quarrels(['a', '<<<<<<< one', 'mine', '||||||| base', 'old', '=======', 'yours', '>>>>>>> two', '=======', 'b'].join('\n'));
  assert.deepEqual(told, [{ ours: ['mine'], theirs: ['yours'] }]);
  const long = Array.from({ length: 30 }, (_, i) => `l${i}`).join('\n');
  assert.equal(quarrels(`<<<<<<< a\n${long}\n=======\n>>>>>>> b`)[0].ours.length, 13);
});
