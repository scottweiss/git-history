import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finder, ground, survey } from '../src/survey.js';
import { files } from './helpers.js';

const some = () => [
  ...files(60, 'app/pages'), ...files(40, 'app/parts'), ...files(30, 'server/api'), ...files(12, 'server/jobs'),
  ...files(25, 'test/unit'), { path: 'README.md', bytes: 900 }, { path: 'package.json', bytes: 400 },
];

test('files are told apart by the ground they make', () => {
  assert.equal(ground('src/app.ts'), 'rock');
  assert.equal(ground('src/app.test.ts'), 'wood');
  assert.equal(ground('tests/core/test_api.py'), 'wood');
  assert.equal(ground('docs/plan.md'), 'field');
  assert.equal(ground('config/app.yaml'), 'moor');
  assert.equal(ground('web/generated/types.ts'), 'waste');
  assert.equal(ground('package-lock.json'), 'waste');
  assert.equal(ground('logo.png'), 'waste');
});

test('every file has a province and provinces do not overlap', () => {
  const { provinces } = survey(some(), null, 'x');
  assert.equal(provinces.reduce((n, p) => n + p.files.length, 0), some().length);
  provinces.forEach((a, i) => {
    for (const b of provinces.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.9 * (a.r + b.r), `${a.path} and ${b.path}`);
  });
});

test('the same repo gives the same land', () => {
  assert.deepEqual(survey(some(), null, 'x'), survey(some().reverse(), null, 'x'));
});

test('nothing moves when files come and go', () => {
  const first = survey(some(), null, 'x');
  const later = survey([...some().filter((f) => !f.path.endsWith('pages/file003.js')), { path: 'app/pages/new.js', bytes: 9000 }], first.memory, 'x');
  const at = (s) => s.provinces.map(({ path, x, y, r }) => ({ path, x, y, r }));
  assert.deepEqual(at(later), at(first));
  for (const [path, t] of Object.entries(later.memory.places)) {
    if (path in first.memory.places) assert.equal(t, first.memory.places[path], path);
  }
  const t = later.memory.places['app/pages/new.js'];
  assert.ok(t > 0 && t < 1);
});

test('a new folder rises from the sea and leaves the rest alone', () => {
  const first = survey(some(), null, 'x');
  const later = survey([...some(), ...files(8, 'mobile/app')], first.memory, 'x');
  assert.equal(later.provinces.length, first.provinces.length + 1);
  const fresh = later.provinces.find((p) => p.path === 'mobile');
  assert.equal(fresh.files.length, 8);
  for (const p of first.provinces) assert.ok(Math.hypot(p.x - fresh.x, p.y - fresh.y) > p.r + fresh.r);
});

test('a folder that is gone keeps its land, empty', () => {
  const first = survey(some(), null, 'x');
  const gone = survey(some().filter((f) => !f.path.startsWith('test/')), first.memory, 'x').provinces.filter((p) => !p.files.length);
  assert.ok(gone.some((p) => p.path.startsWith('test')));
});

test('a file outside every known folder still finds a province', () => {
  const find = finder([{ path: '', r: 5 }, { path: 'app/a', r: 9 }, { path: 'app/b', r: 3 }]);
  assert.equal(find('app/a/x/y.js'), 'app/a');
  assert.equal(find('app/loose.js'), 'app/a');
  assert.equal(find('elsewhere/x.js'), '');
  assert.equal(find('README.md'), '');
});

test('a new folder never covers land that is there, however full the sheet is', () => {
  // The land around the capital is as large as a sheet full of files.
  const old = [...files(60, 'app'), ...files(9, 'lib')];
  const { memory } = survey(old, null, 'x');
  memory.provinces[0].r = 400;
  const more = ['one', 'two', 'three', 'four'].flatMap((name) => files(40, name, 60000));
  const { provinces } = survey([...old, ...more], memory, 'x');
  for (const [i, a] of provinces.entries()) {
    if (memory.provinces.some((p) => p.path === a.path)) continue;
    for (const b of provinces.slice(0, i)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.9 * (a.r + b.r), `${a.path} covers ${b.path || 'the capital'}`);
  }
  assert.equal(provinces.reduce((n, p) => n + p.files.length, 0), old.length + more.length);
});

test('a map made when the repo was nearly empty is drawn anew', () => {
  const { memory } = survey([{ path: 'README.md', bytes: 900 }], null, 'x');
  const all = [{ path: 'README.md', bytes: 900 }, ...files(12, 'public'), ...files(6, 'src'), ...files(6, 'test')];
  assert.deepEqual(survey(all, memory, 'x').provinces, survey(all, null, 'x').provinces);
});
