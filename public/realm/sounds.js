// What one hears: the weather, the woods and the sea, people and animals, steps and steel,
// and the music in `music.js`. All of it is made by Tone.js and none of it recorded.

import { clamp } from '../numbers.js';
import { Music } from './music.js';

const KEPT = 'realm sound';
const HEARD = ['all', 'no music', 'nothing'];
const any = (list) => list[Math.floor(Math.random() * list.length)];

export class Sounds {
  made = null;
  heard = 'all';

  constructor() {
    try {
      const kept = localStorage.getItem(KEPT);
      if (HEARD.includes(kept)) this.heard = kept;
    } catch {
      // Then one hears everything.
    }
  }

  // A browser only lets a page make sounds once somebody has pressed something.
  async begin() {
    if (this.asked) {
      if (globalThis.Tone?.getContext().state === 'suspended') globalThis.Tone.start();
      return;
    }
    this.asked = true;
    try {
      if (!globalThis.Tone) await new Promise((done, fail) => document.head.append(Object.assign(document.createElement('script'), { src: '/lib/tone.js', onload: done, onerror: fail })));
      const { Tone } = globalThis;
      // This waits until somebody has pressed something, if nobody has yet.
      await Tone.start();
      if (this.over) return;
      this.make(Tone);
      this.choose(this.heard);
    } catch (error) {
      console.warn(`There will be no sound: ${error?.message ?? 'Tone.js could not be loaded'}`);
    }
  }

  make(Tone) {
    const all = (this.all = []);
    const keep = (o) => (all.push(o), o);
    const limit = keep(new Tone.Limiter(-2).toDestination());
    const out = (this.out = keep(new Tone.Volume(0).connect(limit)));
    this.room = keep(new Tone.Reverb({ decay: 3.2, wet: 0.1 }).connect(out));
    this.songs = keep(new Tone.Volume(-5).connect(out));
    this.music = new Music(Tone, this.songs);

    // What never stops: one kind of noise, as it sounds through leaves, over water and so on.
    const noises = Object.fromEntries(['pink', 'brown'].map((type) => [type, keep(new Tone.Noise({ type })).start()]));
    const bed = (noise, filter, sway = null) => {
      const gain = keep(new Tone.Gain(0).connect(out));
      const through = keep(new Tone.Filter({ rolloff: -12, ...filter }).connect(gain));
      noises[noise].connect(through);
      if (sway) keep(new Tone.LFO(sway[0], ...sway[1])).connect(through.frequency).start();
      return gain;
    };
    this.beds = {
      wind: bed('pink', { type: 'bandpass', Q: 1.4, frequency: 420 }, [0.09, [240, 760]]),
      leaves: bed('pink', { type: 'highpass', frequency: 2600 }, [0.17, [1900, 4200]]),
      sea: bed('brown', { type: 'lowpass', frequency: 600 }, [0.11, [220, 1300]]),
      talk: bed('brown', { type: 'bandpass', Q: 3.5, frequency: 520 }, [2.7, [330, 820]]),
      fire: bed('brown', { type: 'bandpass', Q: 0.7, frequency: 300 }),
      deep: bed('brown', { type: 'lowpass', frequency: 120 }, [0.05, [70, 170]]),
    };

    // Whoever makes a sound somewhere is heard from there.
    const voice = (synth, to = this.room) => {
      const pan = keep(new Tone.Panner(0).connect(to));
      return { synth: keep(synth).connect(pan), pan };
    };
    const noise = (type, attack, decay, volume) => voice(new Tone.NoiseSynth({ noise: { type }, envelope: { attack, decay, sustain: 0 }, volume }));
    const steel = (decay, harmonicity, volume) => voice(new Tone.MetalSynth({ envelope: { attack: 0.001, decay, release: 0.1 }, harmonicity, modulationIndex: 22, resonance: 3200, octaves: 1.2, volume }));
    const pipe = (partials, attack, release, volume, portamento = 0.03) => voice(new Tone.Synth({ oscillator: { type: 'custom', partials }, envelope: { attack, decay: 0.05, sustain: 0.8, release }, portamento, volume }));
    this.made = {
      step: noise('pink', 0.004, 0.07, -15), splash: noise('white', 0.02, 0.22, -20), swish: noise('pink', 0.05, 0.14, -9), roar: noise('brown', 0.35, 1.5, 2), wing: noise('brown', 0.12, 0.4, -2), crack: noise('white', 0.001, 0.018, -16), page: noise('white', 0.03, 0.1, -30),
      steel: steel(0.28, 5.1, -13), ring: steel(1.1, 8.5, -12), far: steel(0.16, 5.6, -16), smith: steel(0.35, 7.1, -18),
      thud: voice(new Tone.MembraneSynth({ octaves: 4, volume: -5 })), knock: voice(new Tone.MembraneSynth({ octaves: 2, pitchDecay: 0.01, envelope: { decay: 0.09, sustain: 0 }, volume: -9 })),
      bell: voice(new Tone.PolySynth(Tone.FMSynth, { harmonicity: 3.01, modulationIndex: 7, envelope: { attack: 0.002, decay: 1.8, sustain: 0, release: 1.2 }, volume: -8 })),
      bird: pipe([1, 0.1], 0.01, 0.04, -20), owl: pipe([1, 0.2, 0.05], 0.06, 0.15, -14), gull: pipe([1, 0.6, 0.4, 0.3], 0.03, 0.1, -25, 0.12), cricket: pipe([1, 0, 0.3], 0.004, 0.01, -33), sheep: pipe([1, 0.8, 0.7, 0.5, 0.4], 0.03, 0.08, -27),
      voice: pipe([1, 0.7, 0.45, 0.2, 0.15], 0.02, 0.06, -19, 0.05),
    };
  }

  // Everything, then no music, then nothing at all.
  turn() {
    this.choose(HEARD[(HEARD.indexOf(this.heard) + 1) % HEARD.length]);
    return this.heard;
  }
  choose(what) {
    this.heard = what;
    try {
      localStorage.setItem(KEPT, what);
    } catch {
      // It is only for now, then.
    }
    if (!this.made) return;
    this.out.mute = what === 'nothing';
    this.songs.mute = what !== 'all';
  }
  // While one rests it all goes on, but further away.
  hush(quiet, seconds = 0.6) {
    this.out?.volume.rampTo(quiet, seconds);
  }

  // What is around: how much of each from 0 to 1, and where from. See `Realm.hears`.
  around(dt, a) {
    if (!this.made) return;
    const { beds, music, room } = this;
    const indoors = a.deep || a.roof;
    const outside = a.deep ? 0 : a.roof ? 0.25 : 1;
    const to = {
      wind: outside * (0.3 + 0.9 * a.high + 2.4 * a.rush), leaves: outside * a.trees * 0.2, sea: outside * a.sea * 0.85,
      talk: outside * a.town * (a.night ? 0.1 : 0.34), fire: (a.fire?.near ?? 0) * 0.28, deep: a.deep ? 0.45 : 0,
    };
    for (const [name, much] of Object.entries(to)) beds[name].gain.rampTo(much, a.rush ? 0.3 : 1.2);
    if (indoors !== this.indoors) room.wet.rampTo(indoors ? 0.42 : 0.1, 0.8);
    this.indoors = indoors;
    music.mood = a.mood;

    // The rest comes now and then. `often` is about how many seconds lie between.
    const now = (often, much) => much > 0 && Math.random() < (dt * much) / often;
    const aside = () => Math.random() * 1.6 - 0.8;
    if (outside === 1 && !a.rush) {
      if (!a.night && now(2.6, a.trees)) this.call('bird', aside(), 0.3 + Math.random() * 0.7);
      if (a.night && now(1.1, 0.35 + a.trees)) this.call('cricket', aside(), 0.5);
      if (a.night && now(14, a.trees)) this.call('owl', aside(), 0.6);
      if (!a.night && now(7, a.sea)) this.call('gull', aside(), 0.7);
      if (now(75, a.castle)) this.call('toll', a.toCastle, a.castle);
    }
    for (const w of a.work) if (now(3.2, w.near)) this.call(w.what, w.pan, w.near);
    if (a.war && now(0.55, a.war.near)) this.call('clash', clamp(a.war.pan + aside() * 0.4, -1, 1), a.war.near);
    if (a.fire && now(0.16, a.fire.near)) this.call('crack', a.fire.pan, a.fire.near);
    if (a.wyrm) {
      if (now(1.7, a.wyrm.near)) this.call('wing', a.wyrm.pan, a.wyrm.near);
      if (now(17, a.wyrm.near)) this.call('roar', a.wyrm.pan, a.wyrm.near);
    }
  }

  // Something that somebody else does, over there.
  call(what, pan, near) {
    const { made } = this;
    const loud = clamp(near) ** 1.3;
    const t = globalThis.Tone.now() + 0.02;
    const on = (name) => (made[name].pan.pan.rampTo(pan, 0.02), made[name].synth);
    const notes = (name, list) => list.reduce((at, [pitch, long, gap = 0]) => (on(name).triggerAttackRelease(pitch, long, at, loud), at + long + gap), t);
    try {
      ({
        bird: () => {
          const f = 2300 + Math.random() * 1900;
          notes('bird', any([
            [[f, 0.06, 0.05], [f * 1.2, 0.06, 0.05], [f, 0.06, 0.05], [f * 1.2, 0.09]],
            [[f * 1.3, 0.09, 0.02], [f * 0.9, 0.16]],
            [[f, 0.04, 0.03], [f, 0.04, 0.03], [f, 0.04, 0.03], [f * 1.35, 0.04, 0.03], [f * 1.1, 0.14]],
          ]));
        },
        owl: () => notes('owl', [[392, 0.28, 0.35], [370, 0.12, 0.08], [392, 0.5]]),
        cricket: () => notes('cricket', Array.from({ length: 9 }, () => [4300, 0.018, 0.022])),
        gull: () => notes('gull', [[1150, 0.1], [820, 0.2, 0.08], [1080, 0.08], [780, 0.24]]),
        bleat: () => notes('sheep', Array.from({ length: 6 }, (_, i) => [330 - i * 6, 0.05, 0.018])),
        smith: () => [0, 0.34, 0.68].forEach((d, i) => on('smith').triggerAttackRelease(i === 1 ? 'E5' : 'D5', 0.1, t + d, loud * 0.8)),
        chop: () => [0, 0.7].forEach((d) => on('knock').triggerAttackRelease('G2', 0.08, t + d, loud)),
        dig: () => on('step').triggerAttackRelease(0.16, t, loud),
        clash: () => on('far').triggerAttackRelease(any(['A3', 'C4', 'E4', 'G4']), 0.06, t, loud * (0.4 + Math.random() * 0.6)),
        crack: () => on('crack').triggerAttackRelease(0.015, t, loud * Math.random()),
        wing: () => on('wing').triggerAttackRelease(0.35, t, loud),
        roar: () => on('roar').triggerAttackRelease(1.5, t, loud),
        toll: () => [0, 2.1, 4.2].forEach((d) => on('bell').triggerAttackRelease('D3', 2, t + d, loud * 0.5)),
      })[what]?.();
    } catch {
      // Two at the same moment are more than some of them can do.
    }
  }

  // What the one with the hood does, or what is done to them.
  play(what, n = 0) {
    const { made } = this;
    if (!made) return;
    const note = ['D4', 'F4', 'G4', 'A4', 'C5', 'D5'][n % 6];
    const hit = (name, ...how) => (made[name].pan.pan.rampTo(0, 0.01), made[name].synth.triggerAttackRelease(...how));
    const t = globalThis.Tone.now();
    const light = 0.75 + Math.random() * 0.25;
    try {
      ({
        grass: () => hit('step', 0.06, t, light * 0.75),
        stone: () => { hit('step', 0.03, t, light * 0.5); hit('knock', 'C4', 0.03, t, light * 0.3); },
        wood: () => { hit('step', 0.03, t, light * 0.4); hit('knock', 'D2', 0.06, t, light * 0.75); },
        water: () => hit('splash', 0.2, t, light),
        land: () => hit('thud', 'G1', 0.12, t, 0.6),
        scrape: () => hit('roar', 0.35, t, 0.14),
        page: () => hit('page', 0.1),
        // Everybody has a voice of their own, if no words in it.
        voice: () => {
          const low = 110 + (n % 9) * 17;
          let at = t;
          for (let i = 0; i < 3 + (n % 3); i++) at += 0.05 + (made.voice.synth.triggerAttackRelease(low * (1 + Math.random() * 0.35), 0.07, at, 0.7), Math.random() * 0.06 + 0.04);
        },
        swing: () => hit('swish', 0.12),
        raise: () => hit('swish', 0.2, t, 0.45),
        clash: () => hit('steel', 'C4', 0.1),
        parry: () => hit('ring', 'G4', 0.3),
        hit: () => { hit('steel', 'A3', 0.05); hit('thud', 'A1', 0.1); },
        hurt: () => hit('thud', 'D1', 0.25),
        bell: () => hit('bell', note, 1),
        shard: () => ['D4', 'A4', 'D5', 'F5'].forEach((v, i) => hit('bell', v, 1.4, t + 0.02 + i * 0.16)),
        wrong: () => hit('bell', ['D3', 'Eb3'], 0.8),
        shelf: () => hit('roar', 1),
        breath: () => hit('roar', 1.4),
      })[what]?.();
    } catch {
      // Two at the same moment are more than some of them can do.
    }
  }
  end() {
    this.over = true;
    if (!this.made) return;
    this.made = null;
    this.music.end();
    for (const o of this.all.toReversed()) o.dispose();
  }
}
