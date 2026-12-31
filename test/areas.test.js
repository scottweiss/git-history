import test from 'node:test';
import assert from 'node:assert/strict';
import { Areas } from '../src/areas.js';
import { Palette, shape } from '../src/snapshot.js';

const groups = [
  ['app/pages/a', 'app/pages/b', 'app/parts/c'],
  ['app/pages/a', 'server/api/d'],
  ['app/parts/c', 'server/api/d', 'docs/e'],
  ['server/jobs/f', 'server/api/d', 'readme'],
  ['app/parts/deep/g', 'docs/e'],
];

test('busy folders become areas, and every file belongs to one', () => {
  const areas = new Areas();
  areas.learn(groups);
  assert.ok(areas.folders.length > 3 && areas.folders.length <= 9, String(areas.folders));
  assert.equal(areas.sizes.length, areas.folders.length);
  assert.ok(areas.sizes.every((n) => n > 0));
  const of = (path) => areas.of([[path, 1, 0]])[0][0];
  assert.notEqual(of('app/pages/new'), of('server/api/new'));
  assert.ok(Number.isInteger(of('somewhere/else')));
});

test('areas stay put once they are known', () => {
  const areas = new Areas();
  areas.learn([[], []]);
  assert.equal(areas.folders, null, 'and wait until there are files');
  areas.learn(groups);
  const before = [...areas.folders];
  areas.learn([['other/x', 'other/y'], ['other/x']]);
  assert.deepEqual(areas.folders, before);
});

test('lines are added up by area, and an empty file still counts', () => {
  const areas = new Areas();
  areas.learn(groups);
  const found = areas.of([['app/pages/a', 5, 2], ['app/pages/b', 0, 0], ['docs/e', 1, 1]]);
  assert.deepEqual(found.map(([, lines]) => lines).sort(), [2, 8]);
});

test('paths never reach the page', () => {
  const at = Date.now();
  const merge = (n) => ({ key: `k${n}`, line: null, author: 'x', bot: false, openedAt: at, mergedAt: at, files: [['secret-folder/secret-file', 3, 1], ['b/c', 1, 0]] });
  const out = shape({ lines: [], merges: [merge(1), merge(2)] }, { palette: new Palette(null) });
  assert.ok(!/secret/.test(JSON.stringify(out)));
  assert.deepEqual([out.merges[0].added, out.merges[0].deleted, out.merges[0].files], [4, 1, 2]);
  assert.equal(out.areas.length, 2);
});
