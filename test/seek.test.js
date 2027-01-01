import assert from 'node:assert/strict';
import { test } from 'node:test';

const { places, seek } = await import('../public/seek.js');

const world = {
  trunk: 'main', capital: { x: 1, y: 2 },
  towns: [{ path: 'src/runs', name: 'runs', x: 10, y: 10 }], hamlets: [{ path: 'src/git', name: 'git', x: 20, y: 20 }],
  provinces: [{ id: 0, path: '', count: 1, x: 0, y: 0 }, { id: 1, path: 'src', count: 9, x: 5, y: 5 }, { id: 2, path: 'gone', count: 0, x: 6, y: 6 }],
  spots: { 'src/runs/titles.js': [11, 11, 1], 'src/git/runs.js': [21, 21, 1], 'src/a/outruns.js': [30, 30, 1], 'src/runs': [10, 10, 1] },
};
const list = places(world, new Map([[1, 'rock']]), [{ id: 'pip/faster-runs', house: 'Pip', x: 7, y: 8 }]);
const found = (text, most) => seek(list, text, most).map((p) => `${p.kind} ${p.path}`);

test('everything that can be seen has a place, and only once', () => {
  assert.deepEqual(list.map((p) => p.kind).sort(), ['branch', 'capital', 'file', 'file', 'file', 'hamlet', 'land', 'town']);
  for (const p of list) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.close > 1, p.path);
});

test('the best place for a name comes first', () => {
  assert.equal(found('runs')[0], 'town src/runs/');
  assert.equal(found('RUNS JS')[0], 'file src/git/runs.js');
  assert.equal(found('titles')[0], 'file src/runs/titles.js');
  assert.equal(found('castle')[0], 'capital the castle, and the trunk');
  assert.ok(found('runs').indexOf('file src/a/outruns.js') > found('runs').indexOf('file src/git/runs.js'));
  assert.equal(seek(list, 'pip')[0].name, 'pip/faster-runs');
});

test('all words have to fit, and nothing is found for none', () => {
  assert.deepEqual(found('runs nowhere'), []);
  assert.deepEqual(found('   '), []);
  assert.equal(found('r', 2).length, 2);
});
