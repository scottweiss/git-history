// The music of the realm. There is one tune, the Watcher's, in six eighths, and every
// place plays it in its own way. It is played note by note with Tone.js.

// Eight bars, each as [note, how many eighths].
export const TUNE = [
  [['D4', 3], ['F4', 2], ['E4', 1]], [['D4', 2], ['C4', 1], ['A3', 3]], [['C4', 2], ['D4', 1], ['E4', 2], ['F4', 1]], [['E4', 6]],
  [['A4', 3], ['G4', 2], ['F4', 1]], [['E4', 2], ['F4', 1], ['G4', 3]], [['F4', 2], ['E4', 1], ['D4', 2], ['C4', 1]], [['D4', 6]],
];
const CHORDS = [['D3', 'A3', 'F4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['C3', 'G3', 'E4'], ['D3', 'A3', 'F4'], ['C3', 'G3', 'E4'], ['F2', 'C3', 'A3'], ['D3', 'A3', 'D4']];
const PACE = { land: 88, night: 70, town: 160, castle: 74, war: 132, battle: 156, cellar: 54, eye: 62 }; // quarters a minute

const up = (note, by = 1) => note.slice(0, -1) + (Number(note.at(-1)) + by);
// What begins on an eighth of a bar of the tune.
export function sung(bar, eighth) {
  let at = 0;
  for (const [note, long] of TUNE[bar % TUNE.length]) {
    if (at === eighth) return { note, long };
    at += long;
  }
  return null;
}

export class Music {
  mood = 'land';
  bar = -1;
  eighth = -1;

  constructor(Tone, out) {
    this.Tone = Tone;
    const room = new Tone.Reverb({ decay: 4.5, wet: 0.38 }).connect(out);
    const soft = new Tone.Filter(2600, 'lowpass').connect(room);
    const warm = new Tone.Filter(900, 'lowpass').connect(room);
    const shiver = new Tone.Vibrato(4.6, 0.07).connect(room);
    const many = (voice, options) => new Tone.PolySynth(voice, options);
    this.made = {
      lute: many(Tone.Synth, { oscillator: { type: 'triangle8' }, envelope: { attack: 0.004, decay: 0.9, sustain: 0, release: 0.5 }, volume: -9 }).connect(soft),
      flute: new Tone.Synth({ oscillator: { type: 'custom', partials: [1, 0.3, 0.12, 0.04] }, envelope: { attack: 0.09, decay: 0.15, sustain: 0.75, release: 0.35 }, portamento: 0.02, volume: -13 }).connect(shiver),
      strings: many(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 16 }, envelope: { attack: 0.9, decay: 0.4, sustain: 0.8, release: 1.8 }, volume: -11 }).connect(warm),
      glass: many(Tone.FMSynth, { harmonicity: 3.01, modulationIndex: 5, envelope: { attack: 0.003, decay: 2.2, sustain: 0, release: 1.5 }, volume: -10 }).connect(room),
      bass: new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.01, decay: 0.5, sustain: 0.2, release: 0.3 }, volume: -10 }).connect(out),
      drum: new Tone.MembraneSynth({ octaves: 3, pitchDecay: 0.04, volume: -8 }).connect(room),
      rattle: new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.05, sustain: 0 }, volume: -25 }).connect(soft),
    };
    this.rooms = [room, soft, warm, shiver];
    const clock = Tone.getTransport();
    clock.bpm.value = PACE.land;
    this.beat = clock.scheduleRepeat((time) => this.next(time), '8n', 0.3);
    clock.start();
  }

  // The music turns to another place at the next bar, so that it never stumbles.
  next(time) {
    this.eighth = (this.eighth + 1) % 6;
    if (!this.eighth) {
      this.bar++;
      if (this.mood !== this.plays) {
        this.plays = this.mood;
        this.bar = 0;
        this.Tone.getTransport().bpm.value = PACE[this.mood];
      }
    }
    this.long = 30 / PACE[this.plays];
    try {
      this[this.plays]?.(this.bar, this.eighth, time);
    } catch {
      // A note that comes too late is left out.
    }
  }
  say(who, note, eighths, time, loud = 0.7) {
    // Nobody plays every note the same.
    this.made[who].triggerAttackRelease(note, eighths * this.long * 0.95, time + Math.random() * 0.012, loud * (0.85 + Math.random() * 0.25));
  }
  // The tune, or nothing where it holds a note.
  sing(who, bar, eighth, time, loud, octave = 0) {
    const s = sung(bar, eighth);
    if (s) this.say(who, octave ? up(s.note, octave) : s.note, s.long, time, loud);
  }

  // A lute on the road, and now and then somebody with a flute.
  land(bar, e, time) {
    const chord = CHORDS[bar % 8];
    const which = [0, 1, 2, 1, 2, 1][e];
    if (e === 0 || e === 3 || Math.random() < 0.62) this.say('lute', chord[which], 2, time, e ? 0.4 : 0.65);
    const part = Math.floor(bar / 8) % 3;
    if (part === 0 && bar >= 2) this.sing('flute', bar, e, time, 0.6, 1);
    if (part === 1) this.sing('lute', bar, e, time, 0.7, 1);
    if (!e && bar % 2 === 0) this.say('strings', chord.slice(0, 2), 11, time, 0.2);
  }
  // The same by night: fewer notes, and higher.
  night(bar, e, time) {
    const chord = CHORDS[bar % 8];
    if (e === 0) this.say('lute', chord[0], 4, time, 0.5);
    if (e === 3 && Math.random() < 0.8) this.say('lute', chord[1 + (bar % 2)], 3, time, 0.35);
    if (Math.floor(bar / 8) % 2 === 0) this.sing('glass', bar, e, time, 0.45, 1);
    if (!e) this.say('strings', chord.slice(0, 2), 6, time, 0.18);
  }
  // In town one could dance to it.
  town(bar, e, time) {
    const chord = CHORDS[bar % 8];
    if (e === 0) this.say('bass', chord[0], 2, time, 0.7);
    if (e === 3) this.say('bass', chord[1], 2, time, 0.5);
    if (e === 2 || e === 5) this.say('lute', chord.slice(1), 1, time, 0.38);
    if (e % 3 === 0) this.say('drum', e ? 'A2' : 'D2', 1, time, 0.3);
    this.made.rattle.triggerAttackRelease(0.04, time, e % 3 ? 0.25 : 0.6);
    const part = Math.floor(bar / 8) % 4;
    if (part !== 3) this.sing(part === 1 ? 'flute' : 'lute', bar, e, time, 0.75, 1);
  }
  castle(bar, e, time) {
    const chord = CHORDS[bar % 8];
    if (!e) this.say('strings', [...chord, up(chord[0])], 6.4, time, 0.62);
    if (Math.floor(bar / 8) % 2) this.sing('glass', bar, e, time, 0.4);
    else if (e % 2 === 0) this.say('lute', up(chord[e / 2]), 3, time, 0.3);
  }
  // Drums over the hill, before one has stepped in.
  war(bar, e, time) {
    if ([0, 3, 5].includes(e)) this.say('drum', e ? 'F1' : 'D1', 1, time, e ? 0.45 : 0.75);
    if (!e && bar % 2 === 0) this.say('strings', ['D2', 'A2'], 11, time, 0.5);
    if (Math.floor(bar / 4) % 2) this.sing('lute', bar, e, time, 0.4);
  }
  battle(bar, e, time) {
    this.say('drum', [0, 3].includes(e) ? 'D1' : 'A1', 1, time, [1, 0.25, 0.5, 0.85, 0.25, 0.6][e]);
    this.say('bass', e === 5 ? 'C2' : e === 2 ? 'F2' : 'D2', 1, time, e % 3 ? 0.5 : 0.85);
    if (e % 3 === 2) this.made.rattle.triggerAttackRelease(0.05, time, 0.7);
    if (!e) this.say('strings', CHORDS[bar % 8], 5.5, time, 0.5);
    if (bar >= 4) this.sing('lute', bar, e, time, 0.85, 1);
  }
  // Below the castle the tune has come apart.
  cellar(bar, e, time) {
    if (!e && bar % 2 === 0) this.say('strings', bar % 4 ? ['D2', 'Eb3'] : ['D2', 'A2'], 12, time, 0.6);
    if (Math.random() < 0.1) {
      const [note] = TUNE[7 - (bar % 8)][0];
      this.say('glass', up(note, Math.random() < 0.5 ? 1 : 0), 4, time, 0.4);
    }
    if (e === 0 && bar % 3 === 2) this.say('drum', 'A0', 2, time, 0.4);
  }
  eye(bar, e, time) {
    if (!e) this.say('strings', [...CHORDS[bar % 8], up(CHORDS[bar % 8][2])], 6.6, time, 0.9);
    this.sing('glass', bar, e, time, 0.6, 1);
    if (bar >= 4) this.sing('flute', bar, e, time, 0.5, 1);
    if (!e) this.say('drum', 'D1', 2, time, 0.5);
  }

  end() {
    const clock = this.Tone.getTransport();
    clock.clear(this.beat);
    clock.stop();
    for (const o of [...Object.values(this.made), ...this.rooms]) o.dispose();
  }
}
