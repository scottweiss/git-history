import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hash } from '../src/survey.js';
import { repo } from './helpers.js';

const root = new URL('../', import.meta.url);

test('the server hands out the realm and its libraries, and nothing else', async (t) => {
  const r = repo(t);
  r.commit('First', { 'a.js': 'one\n', 'b.js': 'one\n' });
  r.git('switch', '-q', '-c', 'ours');
  r.commit('Ours', { 'a.js': 'two\n' });
  r.git('switch', '-q', '-c', 'theirs', 'main');
  r.commit('Theirs', { 'a.js': 'three\n' });
  r.git('switch', '-q', 'main');
  const free = createServer().listen(0, '127.0.0.1');
  await once(free, 'listening');
  const { port } = free.address();
  free.close();
  const server = spawn(process.execPath, [fileURLToPath(new URL('server.js', root)), r.path], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => {
    server.kill();
    rmSync(new URL(`.atlas/${hash(r.path).toString(16)}.json`, root), { force: true });
  });
  for await (const line of server.stdout) if (String(line).includes('http://')) break;
  const get = (path) => fetch(`http://127.0.0.1:${port}${path}`);
  for (const path of ['/', '/watcher.js', '/realm.css', '/realm/realm.js', '/realm/tale.ink', '/lib/three/three.module.js', '/lib/addons/controls/PointerLockControls.js', '/lib/rapier.js', '/lib/yuka.js', '/lib/ink.js', '/lib/tone.js']) {
    assert.equal((await get(path)).status, 200, path);
  }
  for (const path of ['/lib/package.json', '/lib/other.js', '/lib/three/%2e%2e/package.js', '/realm/%2e%2e/server.js', '/node_modules/three/package.json']) {
    assert.equal((await get(path)).status, 404, path);
  }
  // It reads the repo before it knows who quarrels.
  while ((await get('/api/life')).status !== 200) await new Promise((done) => setTimeout(done, 50));
  const told = await (await get('/api/quarrel?path=a.js')).json();
  assert.deepEqual(new Set([told.ours.branch, told.theirs.branch]), new Set(['ours', 'theirs']));
  assert.deepEqual(new Set([...told.hunks[0].ours, ...told.hunks[0].theirs]), new Set(['two', 'three']));
  assert.equal(await (await get('/api/quarrel?path=b.js')).json(), null);
});
