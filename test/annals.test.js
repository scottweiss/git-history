import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { annals } from '../src/annals.js';
import { open } from '../src/git.js';
import { repo } from './helpers.js';

// What is there once everything in the annals has happened.
const after = (told) => {
  const alive = new Map();
  for (const [, , list] of told.deeds) {
    for (let i = 0; i < list.length; i += 2) {
      if (list[i + 1] < 0) alive.delete(told.paths[list[i]]);
      else alive.set(told.paths[list[i]], list[i + 1]);
    }
  }
  return alive;
};

test('the annals lead to exactly the files on the trunk', async (t) => {
  const r = repo(t);
  r.commit('one', { 'b.js': 'b\n'.repeat(1000), 'a.js': 'a\n', 'docs/a b.md': 'words\n', 'old/x.js': 'x\n', 'old/y.js': 'y\n' });
  r.commit('a name with an é and a tab', { 'src/é\tq.js': 'q\n' });
  rmSync(join(r.path, 'old'), { recursive: true });
  r.commit('two', { 'a.js': 'a\n'.repeat(5000) });
  r.git('switch', '-q', '-c', 'pip/work');
  r.commit('side one', { 'side/one.js': '1\n' });
  r.commit('side two', { 'side/two.js': '2\n' });
  r.git('switch', '-q', 'main');
  r.commit('meanwhile', { 'b.js': 'less\n' });
  r.git('merge', '-q', '--no-ff', '-m', "Merge branch 'pip/work'", 'pip/work');
  const own = await open(r.path);
  t.after(own.close);
  const told = await annals(own, 'main');
  const alive = after(told);
  assert.deepEqual([...alive.keys()].sort(), r.git('ls-tree', '-r', '-z', '--name-only', 'main').split('\0').filter(Boolean).sort());
  assert.equal(alive.get('a.js'), Math.round(10000 / 102.4));
  assert.equal(alive.get('b.js'), 0);
  assert.equal(told.deeds.length, 5);
  assert.equal(told.kinds[told.paths.indexOf('docs/a b.md')], 'f');
  assert.ok(told.deeds.every((d, i) => !i || d[0] >= told.deeds[i - 1][0]));
});

test('work that was merged belongs to the house of its branch', async (t) => {
  const r = repo(t);
  r.commit('start', { 'a.js': 'a\n' });
  for (const name of ['pip/one', 'pip/two', 'pip/three']) {
    r.git('switch', '-q', '-c', name, 'main');
    r.commit(name, { [`${name}.js`]: 'x\n' });
    r.git('switch', '-q', 'main');
    r.git('merge', '-q', '--no-ff', '-m', `Merge branch '${name}'`, name);
  }
  writeFileSync(join(r.path, 'a.js'), 'again\n');
  r.commit('by hand', {});
  const own = await open(r.path);
  t.after(own.close);
  const told = await annals(own, 'main');
  assert.deepEqual(told.deeds.map((d) => told.houses[d[1]]), ['Ada', 'Pip', 'Pip', 'Pip', 'Ada']);
});
