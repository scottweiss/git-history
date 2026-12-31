import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { complaint, open } from '../src/git.js';
import { watch } from '../src/life.js';
import { mirror } from '../src/mirror.js';
import { repo } from './helpers.js';

const config = { trunk: 'main', days: 2, most: 60, fade: 36, ignore: [], author: 'Ada' };
const provinces = [{ path: '', r: 1 }];

// A remote, a clone of it, and a mirror beside the clone.
async function setting(t) {
  const far = repo(t);
  far.commit('start', { 'a.js': 'one\n', 'b.js': 'two\n' });
  const home = mkdtempSync(join(tmpdir(), 'realm-home-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const clone = join(home, 'clone');
  execFileSync('git', ['clone', '-q', far.path, clone], { stdio: 'pipe' });
  const plain = await open(clone);
  plain.close();
  const beside = mirror(join(home, 'mirror.git'), far.path, plain.objects);
  const near = await open(clone, beside.objects);
  t.after(near.close);
  return { far, clone, beside, look: watch(near, config, beside) };
}

test('work pushed by others shows, and the clone is left alone', async (t) => {
  const { far, clone, beside, look } = await setting(t);
  const every = () => readdirSync(join(clone, '.git'), { recursive: true }).sort().map((f) => {
    const file = join(clone, '.git', f);
    return statSync(file).isDirectory() ? f : `${f} ${readFileSync(file, 'base64')}`;
  });
  const before = every();
  await beside.fetch();
  assert.equal((await look(provinces)).companies.length, 0);

  far.git('switch', '-q', '-c', 'far/work');
  far.commit('elsewhere', { 'a.js': 'ONE\n' });
  far.git('switch', '-q', 'main');
  far.commit('on the trunk', { 'a.js': 'uno\n' });
  await beside.fetch();
  const life = await look(provinces);
  assert.deepEqual(life.companies.map((c) => [c.id, c.clash]), [['far/work', ['a.js']]]);
  assert.equal(life.deeds[0].subject, 'on the trunk');
  assert.ok(Date.now() - life.fetched < 5000);
  assert.deepEqual(every(), before);

  far.git('branch', '-q', '-D', 'far/work');
  await beside.fetch();
  assert.equal((await look(provinces)).companies.length, 0);
});

test('the mirror borrows what the clone already has', async (t) => {
  const { beside } = await setting(t);
  await beside.fetch();
  const own = readdirSync(beside.objects, { recursive: true }).filter((f) => /^(pack\/.*\.pack|[0-9a-f]{2}\/.+)$/.test(f));
  assert.deepEqual(own, []);
  assert.equal(await beside.head(), 'main');
});

test('a remote that does not answer is said once and forgotten when it does', async (t) => {
  const { far, beside } = await setting(t);
  const lost = mirror(`${beside.folder}.lost`, `${far.path}/nowhere`);
  await assert.rejects(lost.fetch());
  assert.ok(lost.trouble);
  assert.equal(lost.at, null);
});

test('passwords in addresses are never shown', () => {
  assert.equal(complaint("fatal: could not read 'https://ada:secret@example.com/x.git'"), "fatal: could not read 'https://example.com/x.git'");
});
