import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Music, TUNE, sung } from '../public/realm/music.js';

test('every bar of the tune is six eighths long, in one scale', () => {
  for (const bar of TUNE) {
    assert.equal(bar.reduce((sum, [, long]) => sum + long, 0), 6);
    for (const [note] of bar) assert.match(note, /^[A-G]\d$/);
  }
  assert.deepEqual(sung(0, 3), { note: 'F4', long: 2 });
  assert.equal(sung(0, 4), null);
});

// An orchestra that only writes down what it is told to play.
function orchestra() {
  const played = [];
  class Thing {
    frequency = {};
    connect() { return this; }
    triggerAttackRelease(...note) { played.push(note); }
    dispose() {}
  }
  const clock = { bpm: {}, scheduleRepeat() {}, start() {}, stop() {}, clear() {} };
  const Tone = new Proxy({ getTransport: () => clock }, { get: (o, name) => o[name] ?? Thing });
  return { music: new Music(Tone, null), played, clock };
}

test('every place plays the tune in its own way, and turns to the next at a bar', () => {
  const pages = new Set();
  for (const mood of ['land', 'night', 'town', 'castle', 'war', 'battle', 'cellar', 'eye']) {
    const { music, played } = orchestra();
    music.mood = mood;
    for (let i = 0; i < 6 * 16; i++) music.next(i);
    assert.ok(played.length > 8, mood);
    for (const [note] of played) assert.ok(!String(note).includes('NaN') && !String(note).includes('undefined'), `${mood} ${note}`);
    pages.add(played.length);
  }
  assert.ok(pages.size > 4);
  const { music } = orchestra();
  for (let i = 0; i < 8; i++) music.next(i);
  music.mood = 'battle';
  music.next(8);
  assert.equal(music.plays, 'land');
  for (let i = 9; i < 13; i++) music.next(i);
  assert.equal(music.plays, 'battle');
});
