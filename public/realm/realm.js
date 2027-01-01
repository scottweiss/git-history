// The realm from the ground. Whoever is put down on the map wakes up in here, and comes
// back up to the same map when they have had enough. The pictures are three.js's work,
// walls and steps are Rapier's, and the way people walk is Yuka's.

import * as THREE from 'three';
import { hash } from '../noise.js';
import { TAU, clamp, ease, mix } from '../numbers.js';
import { PALETTES, moonlit } from '../pen.js';
import { covers, shape, within } from '../standing.js';
import { wyrm } from '../wyrm.js';
import { Ground } from './body.js';
import { Album, Crowd, flame } from './cutouts.js';
import { Folk } from './folk.js';
import { Hero } from './hero.js';
import { Hollow } from './hollow.js';
import { Hud } from './hud.js';
import { Page, dip, shared, tint } from './ink.js';
import { CELLAR, HALL, PLACES, SHELF, TOP, TORCHES } from './keep.js';
import { Country, Floor, Painter, sea, sky, stands } from './land.js';
import { Skins, cloak, joined, menhir, slab } from './masonry.js';
import { ago, camps, circle, fields, forgotten, spines } from './places.js';
import { Relief } from './relief.js';
import { Sounds } from './sounds.js';
import { DROPS, Strife } from './strife.js';
import { Tale } from './tale.js';

const SUN = new THREE.Vector3(-0.62, 0.62, 0.48).normalize();
const SEEN = 46; // how far around one shadows fall
const FALL = 3.6; // seconds from the map to the ground
const SPINES = [[3.9, -27.9], [4.8, -27.9], [5.7, -27.9]]; // where the three books stand out
const WORK = { mason: 'smith', miner: 'smith', woodcutter: 'chop', shepherd: 'bleat', farmer: 'dig', digger: 'dig' }; // what one hears of each
const last = (path) => path.slice(path.lastIndexOf('/') + 1);
const nap = () => new Promise((done) => setTimeout(done));

export class Realm {
  keys = new Set();
  clock = 0;
  sharp = 1;
  talking = false;

  // `onleave` gets the spot where one was.
  static async begin(about) {
    const realm = new Realm(about);
    try {
      await realm.raise();
    } catch (error) {
      realm.dispose();
      throw error;
    }
    return realm;
  }
  constructor(about) {
    Object.assign(this, about);
    this.pal = PALETTES[this.look];
    this.hud = new Hud(DROPS);
    // The map stays in sight until there is something to see.
    this.hud.root.style.visibility = 'hidden';
    this.sounds = new Sounds();
    this.key = `realm ${this.world.name}`;
  }

  // ---- Making it ----

  async raise() {
    const { world, life, muster, roads, pal, hud } = this;
    dip(pal);
    const tale = fetch('/realm/tale.ink', { cache: 'no-store' }).then((r) => r.text());
    this.renderer = new THREE.WebGLRenderer({ canvas: hud.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.page = new Page(this.renderer);
    this.page.about.sheet.value.copy(tint(pal.sheet));
    this.page.about.hurt.value.copy(tint(pal.blood));
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(tint(pal.sheet), 60, 560);
    this.skins = new Skins(pal);
    this.painter = new Painter(this.surveyor, this.look);

    await nap();
    const relief = (this.relief = new Relief(world));
    const find = (path) => muster.find(path);
    this.fields = fields(relief, world, life, find);
    this.circle = circle(relief, world, life, this.fields);
    const taken = [...this.fields, ...(this.circle ? [this.circle] : [])];
    this.camps = camps(relief, world, life, find, (house) => muster.color(house, pal), taken);
    await nap();
    const stood = (this.stood = stands(world, roads));
    const clear = [...taken, ...this.camps];
    const open = (o) => clear.every((c) => Math.hypot(c.x - o.x, c.y - o.y) > c.room);
    stood.trees = stood.trees.filter(open);
    stood.trunks = stood.trunks.filter(open);
    const wells = world.towns.map(({ x, y }) => ({ x, y, turn: 0, wide: 1.6, deep: 1.6, high: 0.85 }));
    this.ground = await Ground.make(relief, { trunks: stood.trunks, houses: [...stood.houses, ...stood.walls, ...wells], capital: world.capital });
    this.home = this.ground.home;
    await nap();

    this.grove = new Album(this.renderer);
    this.album = new Album(this.renderer);
    this.plants = new Crowd(this.grove, 9000, SUN);
    this.crowd = new Crowd(this.album, 700, SUN);
    this.scene.add(this.plants.mesh, this.crowd.mesh);
    const lit = new Set(this.lit);
    this.country = new Country(this.scene, { world, relief, skins: this.skins, stood, crowd: this.plants, album: this.grove, pal, lit, camps: this.camps });
    this.floor = new Floor(this.scene, relief, this.painter, pal);
    this.scene.add(sea(this.floor, pal, this.home), (this.sky = sky(pal, SUN)));
    this.light();
    this.furnish();

    this.tale = new Tale(await tale, { land: world.name, trunk: life.trunk.name, battles: this.fields.length > 0, stones: Boolean(this.circle), saved: this.saved?.tale });
    const [x, z] = this.landing(...this.at);
    this.hero = new Hero(this, x, z);
    this.hero.face(world.capital.x, world.capital.y);
    this.folk = new Folk(this);
    this.strifes = this.fields.map((f) => new Strife(this, f));
    this.hollow = new Hollow(forgotten(life));
    if (this.tale.get('silence')) {
      this.hollow.calm = true;
      this.swingShelf(true);
    }
    this.raiseForgotten();
    this.listen();
    this.fit();
    // What is close is drawn while one still falls.
    await this.floor.spread();
    this.floor.follow(x, z);
    this.country.show(x, z);
    this.fell = this.still ? 1 : 0;
    this.above = this.over();
    this.before = performance.now();
    this.renderer.setAnimationLoop((now) => this.frame(now));
    hud.root.style.visibility = '';
    // The map is silent, and there is only something to hear once one falls.
    this.sounds.begin();
    hud.root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease' });
    setTimeout(() => this.arrive(), this.still ? 300 : FALL * 1000 + 300);
  }

  // Nobody is put down in the sea if there is a shore, or on the roof of the castle.
  landing(x, y) {
    const { capital } = this.world;
    if (Math.abs(x - capital.x) < 23 && y > capital.y - 48 && y < capital.y + 17) return [capital.x, capital.y + 15];
    for (let n = 0; n < 900; n++) {
      const [a, b] = [x + Math.cos(n * 2.4) * Math.sqrt(n) * 2.2, y + Math.sin(n * 2.4) * Math.sqrt(n) * 2.2];
      if (this.relief.height(a, b) < 0.5 || a < 10 || b < 10 || a > 1990 || b > 1240) continue;
      if (this.stood.houses.some((h) => Math.hypot(h.x - a, h.y - b) < 4) || this.stood.trunks.some((t) => Math.hypot(t.x - a, t.y - b) < 1.4)) continue;
      return [a, b];
    }
    return [capital.x, capital.y + 15];
  }

  light() {
    const night = moonlit(this.pal);
    this.sun = new THREE.DirectionalLight(0xffffff, Math.PI * (night ? 0.62 : 0.72));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -SEEN, right: SEEN, top: SEEN, bottom: -SEEN, near: 1, far: 260 });
    [this.sun.shadow.bias, this.sun.shadow.normalBias] = [-0.0006, 0.05];
    this.air = new THREE.AmbientLight(0xffffff, Math.PI * 0.45);
    this.scene.add(this.sun, this.sun.target, this.air);
    // Only the nearest torches give light.
    this.lamps = Array.from({ length: 4 }, () => new THREE.PointLight(0xffffff, 0, 9, 1.3));
    this.scene.add(...this.lamps);
  }

  // What can be touched: the shelf that is a door, the stones, and the pieces of the lens.
  furnish() {
    const { skins, scene, home, relief } = this;
    const mesh = (parts) => {
      const { geometry, skins: names } = joined(parts);
      const m = new THREE.Mesh(geometry, names.map((n) => skins.get(n)));
      m.castShadow = m.receiveShadow = true;
      return m;
    };
    this.mesh = mesh;
    const { from, to } = SHELF;
    this.shelf = mesh([['books', slab(from, to)]]);
    this.shelf.position.set(home.x, home.y, home.z);
    this.shelfWall = this.ground.box(SHELF);
    const books = mesh(SPINES.map(([x, z], i) => [['red', 'slate', 'dusk'][i], slab([x - 0.11, 1.1, z - 0.4], [x + 0.11, 1.72, z])]));
    books.position.copy(this.shelf.position);
    scene.add(this.shelf, books);
    this.names = spines(this.life.trunk.name, this.life);

    const glass = new THREE.OctahedronGeometry(0.16, 0).scale(1, 1.7, 0.45);
    this.glass = ['strife', 'memory', 'silence'].map(() => {
      const m = new THREE.Mesh(glass, skins.get('glow'));
      m.visible = false;
      scene.add(m);
      return m;
    });
    // The iron ring on the tower, which waits for a lens.
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 30), skins.get('beam'));
    const post = mesh([['stone', slab([-0.6, 0, -0.6], [0.6, 0.5, 0.6])], ['beam', slab([-0.08, 0.5, -0.08], [0.08, 1.2, 0.08])]]);
    const [lx, ly, lz] = PLACES.lens;
    post.position.set(home.x + lx, home.y + ly, home.z + lz);
    this.ring.position.set(home.x + lx, home.y + ly + 1.95, home.z + lz);
    scene.add(post, this.ring);

    if (this.circle) {
      this.stones = this.circle.stones.map((s, i) => {
        const m = mesh(menhir(i * 3 + 1));
        m.position.set(s.x, relief.height(s.x, s.y) - s.sunk, s.y);
        m.rotation.y = s.turn;
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), skins.get('glow'));
        spark.position.set(s.x, m.position.y + 3.15, s.y);
        spark.visible = false;
        scene.add(m, spark);
        this.ground.still(Ground.pillar(2, 0.5), s.x, m.position.y + 1, s.y);
        return { ...s, mesh: m, spark };
      });
      this.touched = [];
    }
    const dragon = this.fields.find((f) => f.dragon);
    if (dragon) {
      this.skin = new OffscreenCanvas(384, 384);
      const map = new THREE.CanvasTexture(this.skin);
      this.dragon = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, fog: false }));
      this.dragon.castShadow = true;
      this.dragon.over = dragon;
      scene.add(this.dragon);
    }
  }
  raiseForgotten() {
    this.figures = this.hollow.all.map(() => {
      const m = this.mesh(cloak('stone'));
      this.scene.add(m);
      return m;
    });
  }

  // ---- What one does ----

  listen() {
    const { hud, hero } = this;
    const ear = (this.ear = new AbortController());
    const on = (target, what, does, more) => target.addEventListener(what, does, { signal: ear.signal, ...more });
    on(window, 'resize', () => this.fit());
    on(window, 'blur', () => this.keys.clear());
    on(window, 'keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.stopImmediatePropagation();
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code) && !this.paused) e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'Escape') return this.rest(!this.paused);
      if (this.paused) return;
      if (hud.press(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return;
      this.keys.add(e.code);
      ({
        Space: () => (this.jump = true), KeyE: () => this.action?.do(), KeyQ: () => hero.guard(true),
        KeyV: () => (hero.back = hero.back < 0.8 ? 4.2 : 0),
        KeyU: () => {
          hud.tell({ all: 'You can hear it all again', 'no music': 'The music stops', nothing: 'It goes quiet' }[this.sounds.turn()]);
        },
      })[e.code]?.();
    }, { capture: true });
    on(window, 'keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyQ') hero.guard(false);
    });
    let held = null;
    on(hud.canvas, 'pointerdown', (e) => {
      this.sounds.begin();
      if (this.paused) return;
      const locked = hero.controls.isLocked;
      if (!locked) {
        held = [e.clientX, e.clientY];
        this.catch();
      }
      if (this.talking) return hud.press('click');
      if (e.button === 2) hero.guard(true);
      else if (locked || this.unlockable) hero.strike();
    });
    on(window, 'pointerup', (e) => {
      held = null;
      if (e.button === 2) hero.guard(false);
    });
    on(window, 'pointermove', (e) => {
      if (!held || hero.controls.isLocked) return;
      hero.drag(e.clientX - held[0], e.clientY - held[1]);
      held = [e.clientX, e.clientY];
    });
    on(hud.canvas, 'contextmenu', (e) => e.preventDefault());
    on(hud.canvas, 'wheel', (e) => {
      e.preventDefault();
      const to = hero.back + clamp(e.deltaY, -60, 60) * 0.02;
      hero.back = to < 1.2 ? (e.deltaY > 0 ? 1.6 : 0) : Math.min(9, to);
    }, { passive: false });
    on(hero.controls, 'unlock', () => !this.leaving && !this.talking && this.rest(true));
  }
  // Takes hold of the mouse. Where that is not allowed one drags instead.
  catch() {
    Promise.resolve(this.hud.canvas.requestPointerLock?.()).catch(() => (this.unlockable = true));
  }

  rest(on) {
    if (this.leaving || this.paused === on) return;
    this.paused = on;
    this.sounds.hush(on ? -14 : 0);
    this.keys.clear();
    this.hero.guard(false);
    if (on) document.exitPointerLock?.();
    this.hud.pause(on, {
      sound: this.sounds.heard, onleave: () => this.leave(),
      onstay: () => {
        this.rest(false);
        this.catch();
      },
    });
  }

  async talk(part, about = {}, person = null) {
    if (this.talking) return;
    this.talking = true;
    this.keys.clear();
    this.hero.guard(false);
    if (person) person.talks = true;
    const was = this.tale.shards;
    for (let line = this.tale.open(part, about); line && !this.gone; ) {
      // Who says nothing aloud only turns a page.
      if (line.text) this.sounds.play(line.who && line.who !== 'You' ? 'voice' : 'page', hash(line.who));
      const n = await this.hud.say(line);
      line = n < 0 ? this.tale.next() : this.tale.choose(n);
    }
    if (person) person.talks = false;
    this.talking = false;
    if (this.gone) return;
    const { shards } = this.tale;
    const gained = shards.filter((x) => !was.includes(x)).map((x) => `${x[0].toUpperCase()}${x.slice(1)}`);
    if (gained.length) {
      this.sounds.play('shard');
      this.hud.title(`The Shard${gained.length > 1 ? 's' : ''} of ${gained.join(' and ')}`, `${['One', 'Two', 'All three'][shards.length - 1]} of three`);
    }
    this.save();
  }
  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify({ tale: this.tale.saved() }));
    } catch {
      // Then it is forgotten when one leaves.
    }
  }
  get saved() {
    try {
      return JSON.parse(localStorage.getItem(this.key));
    } catch {
      return null;
    }
  }

  async arrive() {
    if (this.gone) return;
    const { hud, tale, world } = this;
    hud.title(world.name, tale.stage === 'fallen' ? 'from below' : 'You are back');
    if (!tale.get('met') && tale.stage === 'fallen') {
      await new Promise((done) => setTimeout(done, this.still ? 200 : 1800));
      if (!this.gone) await this.talk('woke');
    }
  }

  // Everything that E could be for, and how near it is.
  *chances() {
    const { hero, home, tale, folk } = this;
    const [x, y, z] = hero.body.feet;
    const [cx, cy, cz] = [x - home.x, y - home.y, z - home.z];
    const near = (a, b, c) => (Math.abs(cy - b) < 2 ? Math.hypot(cx - a, cz - c) : 1e9);
    for (const s of this.strifes) {
      if (s.state === 'ready') yield { far: 1.5, text: 'Step between them', do: () => s.step() };
    }
    for (const p of folk.people ?? []) {
      if (p.far > 2.9 || Math.abs(folk.foot(p) - y) > 2 || (folk.eyed !== p && p.far > 1.6)) continue;
      yield {
        far: p.far * (folk.eyed === p ? 0.4 : 1), text: `Talk to ${p.who[0].toLowerCase()}${p.who.slice(1)}`,
        do: () => this.talk(p.part ?? 'somebody', { who: p.part === 'chronicler' ? 'Chronicler' : p.who, house: p.house ?? '', deed: p.deed ?? '', trade: p.trade ?? '' }, p),
      };
    }
    if (!this.opened && tale.get('riddle')) {
      for (const [i, [a, c]] of SPINES.entries()) {
        const far = near(a, 0, c + 0.7);
        if (far < 0.9) yield { far, text: `Pull the book “${this.names[i]}”`, do: () => this.pull(i) };
      }
    }
    const altar = near(...PLACES.altar);
    if (!tale.get('silence') && altar < 2) yield { far: altar, text: 'Take the piece of glass', do: () => this.take() };
    const lens = near(...PLACES.lens);
    if (lens < 2.2) yield { far: lens, text: tale.shards.length === 3 && tale.stage !== 'done' ? 'Put the pieces together' : 'Look up', do: () => this.gaze() };
    for (const s of this.stones ?? []) {
      const far = Math.hypot(s.x - x, s.y - z);
      if (far < 2 && !tale.get('memory') && !this.touched.includes(s)) yield { far, text: 'Lay a hand on the stone', do: () => this.touch(s) };
    }
  }

  pull(i) {
    const right = this.names[i] === this.life.trunk.name;
    this.sounds.play(right ? 'shelf' : 'wrong');
    if (right) this.swingShelf();
    return this.talk(right ? 'shelf_right' : 'shelf_wrong');
  }
  swingShelf(now = false) {
    if (this.opened) return;
    this.opened = true;
    this.ground.remove(this.shelfWall);
    this.slid = now ? 1 : 0;
  }
  async take() {
    this.hollow.calm = true;
    await this.talk('hushed');
  }
  // The stones have to be touched in the order in which it all happened.
  touch(s) {
    if (s.age !== this.touched.length) {
      this.sounds.play('wrong');
      for (const t of this.touched) t.spark.visible = false;
      const any = this.touched.length;
      this.touched = [];
      return this.hud.tell(any ? 'They fall silent. Something happened before that' : 'It stays cold. Something happened before that');
    }
    this.touched.push(s);
    s.spark.visible = true;
    this.sounds.play('bell', s.age);
    if (this.touched.length < this.stones.length) return this.hud.tell('It hums');
    return this.talk('remembered');
  }
  async gaze() {
    const end = this.tale.shards.length === 3 && this.tale.stage !== 'done';
    this.looking = true;
    if (end) this.sounds.play('shard');
    await new Promise((done) => setTimeout(done, 1400));
    await this.talk('eye');
    this.looking = false;
    if (end && !this.gone) {
      const ending = this.tale.get('ending');
      this.hud.title({ looked: 'The Watcher looked back', closed: 'Nobody is watching', stayed: 'The Watcher stayed' }[ending], 'You can walk on, or go back up to the map');
    }
  }

  // A battle is over.
  async settled(strife) {
    const { told } = strife;
    const first = !this.tale.get('strife');
    this.hud.title('They put down their swords', told.path);
    this.sounds.play('bell', 2);
    await new Promise((done) => setTimeout(done, 1600));
    if (!this.gone) await this.talk(first ? 'settled' : 'settled_again', { ours: told.ours.branch, theirs: told.theirs.branch, file: last(told.path) });
  }
  strike() {
    const { hero } = this;
    if (!this.fighting) return this.sounds.play('swing');
    for (const s of this.strifes) s.strike(hero.body.feet, hero.flat);
  }
  get fighting() {
    return this.strifes?.some((s) => s.state === 'fight' || s.state === 'choosing') ?? false;
  }

  // All ink is gone. One comes to a little way off.
  fall() {
    if (this.fading) return;
    const field = this.strifes.find((s) => s.state === 'fight');
    this.fading = {
      t: 0, text: 'You come to. Somebody has carried you out of the way',
      do: () => {
        field?.lost();
        this.hero.drops = DROPS;
        if (!field) return;
        const { x, y } = field.field;
        const a = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * TAU) / 8).find((t) => this.relief.height(x + Math.cos(t) * 19, y + Math.sin(t) * 19) > 0.5) ?? 0;
        this.hero.body.put(x + Math.cos(a) * 19, y + Math.sin(a) * 19);
        this.hero.face(x, y);
      },
    };
  }
  caught(who) {
    if (this.fading) return;
    this.sounds.play('wrong');
    this.fading = {
      t: 0, text: `“${who.name}” put you back on the stairs`,
      do: () => {
        const [x, y, z] = this.hollow.door;
        this.hollow.reset();
        this.hero.body.put(this.home.x + x, this.home.z + z, this.home.y + y);
        this.hero.face(this.home.x, this.home.z + z);
      },
    };
  }

  // ---- What one sees ----

  // Whether there is nothing in the way of one's view.
  sees(long) {
    const { camera, way, body } = this.hero;
    return long < 1 || this.ground.clear(camera.position.toArray(), way.toArray(), long, body.collider) > long - 1;
  }
  // Whether the one with the hood sees a spot of the castle, in the middle of their view or at its rim.
  watched([a, b, c]) {
    const { camera, body } = this.hero;
    const { home } = this;
    const spot = new THREE.Vector3(home.x + a, home.y + b, home.z + c);
    const to = spot.clone().sub(camera.position);
    const far = to.length();
    const seen = spot.clone().project(camera);
    if (seen.z > 1 || Math.abs(seen.x) > 1.06 || Math.abs(seen.y) > 1.3) return false;
    return this.ground.clear(camera.position.toArray(), to.divideScalar(far).toArray(), far, body.collider) > far - 0.5;
  }

  // What stands in the middle of one's view, as the map knows it.
  about() {
    const { hero, world, tale } = this;
    const at = hero.camera.position;
    const way = hero.way;
    const person = this.folk.eyed;
    if (person) return [person.who, person.sign ?? '', person.stares && !person.talks ? person.aside : ''];
    for (const s of this.stones ?? []) {
      if (Math.hypot(s.x - hero.body.feet[0], s.y - hero.body.feet[2]) < 6 && this.centred(s.x, s.mesh.position.y + 1.6, s.y, 0.9)) return [s.deed.subject, '', `House ${s.deed.house}`];
    }
    if (hero.body.home) {
      const who = this.hollow.all.find((o) => hero.body.feet[1] < this.home.y + CELLAR + 2 && this.centred(this.home.x + o.x, this.home.y + CELLAR + 1, this.home.z + o.z, 0.5));
      if (who) return [who.name, '', 'Nobody has looked for it in a while'];
      if (!this.opened && tale.get('riddle')) {
        const i = SPINES.findIndex(([a, c]) => this.centred(this.home.x + a, this.home.y + 1.4, this.home.z + c, 0.16, 5));
        if (i >= 0) return [this.names[i]];
      }
      return [];
    }
    // Along one's view, until it ends at something or in the ground.
    for (let far = 1.5; far < 74; far += 1.1) {
      const [x, y, z] = [at.x + way.x * far, at.y + way.y * far, at.z + way.z * far];
      const h = this.relief.height(x, z);
      const house = this.stood.houses.find((o) => Math.abs(o.x - x) < 3 && Math.abs(o.y - z) < 3 && y < h + o.high + 2);
      if (house) return [last(house.path), house.path];
      const up = y - h;
      for (const f of within(world, { left: x - 1, right: x + 1, top: z - 1, low: z + 1 })) {
        if (!f.path || f.type === 'town' || f.type === 'hamlet') continue;
        const [half, high] = shape(f);
        const wide = f.type === 'peak' ? half * 1.15 : f.type === 'tree' ? half * 0.9 : half;
        if (Math.hypot(f.x - x, f.y - z) > wide || (up > high && f.type !== 'peak') || (f.type === 'field' && !covers(f, x, z))) continue;
        if (f.type !== 'peak' && f.type !== 'tree' && up > 1.2 * high) continue;
        const touched = this.heat.get(f.path);
        return [last(f.path), f.path, touched ? `House ${touched[4]}, ${ago(touched[3])}` : ''];
      }
      if (up < 0) break;
    }
    return [];
  }
  centred(x, y, z, wide, most = 12) {
    const { camera, way } = this.hero;
    const to = new THREE.Vector3(x, y, z).sub(camera.position);
    const far = to.length();
    return far < most && to.dot(way) / far > Math.cos(Math.atan2(wide, far));
  }

  // Where the strip on top points to.
  marks() {
    const { tale, world, hero } = this;
    const [x, , z] = hero.body.feet;
    const way = (a, b) => Math.atan2(a - x, z - b);
    const far = (o) => Math.hypot(o.x - x, o.y - z);
    const out = [];
    const nearest = (list) => list.toSorted((a, b) => far(a) - far(b))[0];
    const castle = { x: world.capital.x, y: world.capital.y - 10 };
    const { stage } = tale;
    const hunts = stage === 'shards' && tale.shards.length < 3;
    if (!hero.body.home) out.push({ key: 'castle', name: `Castle of ${world.trunk ?? this.life.trunk.name}`, turn: way(castle.x, castle.y), kind: stage === 'seek' || (stage === 'shards' && (tale.shards.length === 3 || !tale.get('silence'))) ? 'goal' : 'place' });
    const battle = nearest(this.strifes.filter((s) => !s.settled).map((s) => s.field));
    if (battle && far(battle) > 12 && (far(battle) < 300 || (hunts && !tale.get('strife')))) out.push({ key: 'battle', name: '⚔', turn: way(battle.x, battle.y), kind: hunts && !tale.get('strife') ? 'goal' : 'battle' });
    if (this.circle && hunts && !tale.get('memory')) out.push({ key: 'stones', name: 'The standing stones', turn: way(this.circle.x, this.circle.y), kind: 'goal' });
    const town = nearest(world.towns);
    if (town && far(town) > 20 && far(town) < 260) out.push({ key: `town ${town.path}`, name: town.name, turn: way(town.x, town.y), kind: 'place' });
    return out;
  }

  fit() {
    const dpr = Math.min(devicePixelRatio || 1, Math.max(1, Math.sqrt(3.2e6 / (innerWidth * innerHeight)))) * this.sharp;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.page.fit(innerWidth, innerHeight, dpr);
    this.hero.camera.aspect = innerWidth / innerHeight;
    this.hero.camera.updateProjectionMatrix();
  }

  // Draws with fewer dots where the computer does not keep up.
  keepUp(ms) {
    this.slow = (this.slow ?? 16) * 0.96 + Math.min(ms, 100) * 0.04;
    this.waited = (this.waited ?? 0) + 1;
    if (this.waited < 50 || this.slow < 21 || this.renderer.getPixelRatio() < 0.95) return;
    this.sharp *= 0.86;
    this.waited = 0;
    this.slow = 16;
    this.fit();
  }

  // Where the camera has to be for the land to look just like the map did.
  over() {
    const { view, hero } = this;
    const high = innerHeight / view.k / 2 / Math.tan((hero.camera.fov * Math.PI) / 360);
    return { at: new THREE.Vector3((innerWidth / 2 - view.x) / view.k, high, (innerHeight / 2 - view.y) / view.k), way: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)) };
  }

  frame(now) {
    const dt = clamp((now - this.before) / 1000, 0, 0.05);
    const took = now - this.before;
    this.before = now;
    if (this.paused) return;
    if (this.fell >= 1 && !this.leaving) this.keepUp(took);
    const { hero, hud } = this;
    this.clock += dt;
    shared.clock.value = this.clock;
    const falls = this.fell < 1;
    const free = !this.talking && !falls && !this.leaving && !this.fading && !this.looking;
    hero.act(dt, this.keys, free, this.jump);
    this.jump = false;
    hero.see(dt);
    if (falls || this.leaving) this.drop(dt);
    if (this.looking) hero.head.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.56, 0, 0)), 1 - Math.exp(-3 * dt));

    const [x, y, z] = hero.body.feet;
    const view = { at: hero.camera.position.toArray(), way: hero.way.toArray(), flat: hero.flat };
    this.folk.act(dt, [x, y, z], view);
    for (const s of this.strifes) s.act(dt, [x, y, z]);
    this.below(dt, [x - this.home.x, y - this.home.y, z - this.home.z]);
    this.show(dt, view, [x, y, z]);
    this.hears(dt, [x, y, z], view);

    this.tick = (this.tick ?? 0) + 1;
    if (this.tick % 4 === 0) {
      this.action = free && !this.fighting ? ([...this.chances()].sort((a, b) => a.far - b.far)[0] ?? null) : null;
      hud.prompt(this.action?.text ?? null);
      hud.label(...(free && !this.fighting ? this.about() : []));
    }
    hud.drops(hero.drops, this.fighting);
    hud.write(hud.goal, this.tale.task);
    hud.root.classList.toggle('falls', falls || Boolean(this.leaving));
    hud.face(hero.yaw, falls ? [] : this.marks());
    if (this.fading) this.fade(dt);
    const { pain } = this.page.about;
    pain.value = Math.max(0, pain.value - dt * 1.4);
    this.page.draw(this.scene, hero.camera);
  }

  // What one stands on, by the sound of it.
  get under() {
    const [x, y, z] = this.hero.body.feet;
    if (this.hero.body.home) return this.inside === 'roof' ? 'wood' : 'stone';
    return y < 0.1 && this.relief.height(x, z) < 0.1 ? 'water' : 'grass';
  }
  // Tells the sounds what is around, a few times a second.
  hears(dt, [x, y, z], { flat: [vx, vz] }) {
    this.unheard = (this.unheard ?? 0) + dt;
    if (this.unheard < 0.2) return;
    const { relief, home, tale, dragon } = this;
    const { capital, towns } = this.world;
    // Where something is: how near, from 0 at `far` to 1, and on which side.
    const from = (a, b, far) => {
      const [dx, dz] = [a - x, b - z];
      const off = Math.hypot(dx, dz);
      return { near: clamp(1 - off / far), pan: off < 1 ? 0 : clamp(((-dx * vz + dz * vx) / off) * 0.8, -1, 1) };
    };
    const nearest = (list) => list.reduce((best, o) => (o && o.near > (best?.near ?? 0) ? o : best), null);
    let sea = 0;
    for (const far of [70, 45, 22, 6]) for (let a = 0; a < 6.2; a += 0.785) if (relief.height(x + Math.cos(a) * far, z + Math.sin(a) * far) < 0) sea = Math.max(sea, 1 - far / 90);
    const fires = [...TORCHES.filter(([, b]) => Math.abs(home.y + b - y) < 6).map(([a, , c]) => from(home.x + a, home.z + c, 13)), ...this.camps.filter((c) => Date.now() - c.at < 36e5 * 6).map((c) => from(c.x + 0.9, c.y + 0.9, 16))];
    const town = nearest(towns.map((t) => from(t.x, t.y, 24 + t.size * 7)));
    const fields = this.strifes.filter((s) => !s.settled).map((s) => from(s.field.x, s.field.y, 75));
    const castle = from(capital.x, capital.y, 320);
    const high = clamp(Math.max(y - 12, relief.height(x, z) - 8) / 30);
    const trees = clamp(this.country.trees.reduce((n, t) => n + (Math.hypot(t.at[0] - x, t.at[2] - z) < 32), 0) / 14);
    const night = moonlit(this.pal);
    const war = nearest(fields);
    const gazes = this.looking || (tale.shards.length === 3 && y > home.y + TOP - 2 && this.hero.body.home);
    this.sounds.around(this.unheard, {
      night, trees, sea, high, war, town: town?.near ?? 0, fire: nearest(fires), castle: castle.near, toCastle: castle.pan,
      deep: this.inside === 'deep', roof: this.inside === 'roof', rush: this.fell < 1 || this.leaving ? Math.sin(Math.PI * this.fell) : 0,
      work: (this.folk.people ?? []).filter((p) => WORK[p.trade]).map((p) => ({ what: WORK[p.trade], ...from(p.x, p.y, 34) })).filter((w) => w.near > 0),
      wyrm: dragon ? from(dragon.position.x, dragon.position.z, 130) : null,
      mood: this.fighting ? 'battle' : this.inside === 'deep' ? 'cellar' : gazes ? 'eye' : this.inside === 'roof' ? 'castle' : war?.near > Math.max(0.45, town?.near ?? 0) ? 'war' : town?.near > 0.4 ? 'town' : night ? 'night' : 'land',
    });
    this.unheard = 0;
  }

  // The way down from the map, and the way back up.
  drop(dt) {
    const { camera } = this.hero;
    this.fell = clamp(this.fell + (this.leaving ? -dt / 2.2 : dt / FALL));
    const t = ease(this.fell) ** 0.8;
    const [at, way] = [camera.position.clone(), camera.quaternion.clone()];
    // First straight down, and only then one sees where one is.
    camera.position.lerpVectors(this.above.at, at, t);
    camera.position.y = at.y + (this.above.at.y - at.y) * (1 - t) ** 1.7;
    camera.quaternion.slerpQuaternions(this.above.way, way, ease(clamp((this.fell - 0.45) / 0.55)));
    camera.updateMatrixWorld();
    if (this.leaving && this.fell <= 0) this.end();
  }
  leave() {
    if (this.leaving) return;
    this.hud.pause(false);
    this.paused = false;
    this.leaving = true;
    this.sounds.hush(-50, 2);
    this.save();
    // One comes out above where one was, as close as when one went down.
    const [x, , z] = this.hero.body.feet;
    const { k } = this.view;
    this.view = this.onleave.view({ k, x: innerWidth / 2 - x * k, y: innerHeight / 2 - z * k });
    this.above = this.over();
    document.exitPointerLock?.();
    this.fell = this.still ? 0 : 1;
  }
  async end() {
    if (this.gone) return;
    this.gone = true;
    this.renderer.setAnimationLoop(null);
    this.onleave.done(this.view);
    await this.hud.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease', fill: 'forwards' }).finished;
    this.dispose();
  }

  // Everything goes blank for a moment, and one is somewhere else.
  fade(dt) {
    const { fading, hud } = this;
    const { veil } = this.page.about;
    fading.t += dt;
    if (fading.t < 0.7) veil.value = fading.t / 0.7;
    else if (!fading.done) {
      fading.done = true;
      fading.do();
      hud.tell(fading.text);
    } else {
      veil.value = 1 - clamp((fading.t - 0.9) / 0.9);
      if (!veil.value) this.fading = null;
    }
  }

  // The cellar, and how dark it is indoors.
  below(dt, feet) {
    const { hollow, hero, home } = this;
    const deep = feet[1] < -2.5 && hero.body.home;
    const roof = hero.body.home && feet[1] < HALL - 1 && feet[2] < -10 && Math.abs(feet[0]) < 10.5;
    const shaft = hero.body.home && feet[0] < -11.5 && feet[2] < -20 && feet[2] > -28 && feet[1] < TOP - 2;
    this.inside = deep ? 'deep' : roof || shaft ? 'roof' : null;
    const night = moonlit(this.pal);
    const air = Math.PI * (deep ? 0.1 : roof || shaft ? 0.27 : night ? 0.36 : 0.46);
    this.air.intensity = mix(this.air.intensity, air, 1 - Math.exp(-2.5 * dt));
    if (deep && !this.warned && !hollow.calm) {
      this.warned = true;
      this.talk('cellar');
    }
    if (deep && !this.talking && !this.fading) {
      const who = hollow.act(dt, feet, (spot) => this.watched(spot), hollow.calm);
      if (who) this.caught(who);
      if (hollow.moving && this.clock > (this.scraped ?? 0)) {
        this.scraped = this.clock + 0.6;
        this.sounds.play('scrape');
      }
    }
    for (const [i, o] of hollow.all.entries()) {
      const m = this.figures[i];
      m.visible = deep;
      m.position.set(home.x + o.x, home.y + CELLAR, home.z + o.z);
      m.rotation.y = hollow.calm ? o.turn + Math.PI : o.turn;
    }
    if (this.slid !== undefined) {
      this.slid = Math.min(1, this.slid + dt / 1.8);
      this.shelf.position.y = home.y - 3.7 * ease(this.slid);
      this.shelf.visible = this.slid < 1;
    }
  }

  show(dt, view, [x, y, z]) {
    const { hero, sun, crowd, album, pal, home, tale, clock } = this;
    this.floor.follow(x, z);
    this.country.show(x, z);
    this.country.turn(dt);
    const high = Math.max(0, hero.camera.position.y - y);
    [this.scene.fog.near, this.scene.fog.far] = [60 + high * 4, 560 + high * 8];

    // The light goes along, in steps as large as its dots, so that shadows do not crawl.
    const dot = (2 * SEEN) / 1024;
    const [vx, vz] = view.flat;
    const at = [x + vx * SEEN * 0.55, z + vz * SEEN * 0.55].map((v) => Math.round(v / dot) * dot);
    sun.target.position.set(at[0], y, at[1]);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 120);

    // People, and the fires that they have lit.
    crowd.look(hero.way);
    this.plants.look(hero.way);
    crowd.clear();
    this.folk.draw(crowd, album, view);
    for (const s of this.strifes) s.draw(crowd, album, view);
    const torches = TORCHES.map(([a, b, c, far]) => ({ at: [home.x + a, home.y + b, home.z + c], far })).map((t) => ({ ...t, off: Math.hypot(t.at[0] - x, (t.at[1] - y) * 1.6, t.at[2] - z) })).sort((a, b) => a.off - b.off);
    for (const [i, t] of torches.entries()) {
      if (t.off < 70) crowd.add(flame(album, clock, pal, i * 3), t.at, 0.13);
      const lamp = this.lamps[i];
      if (!lamp) continue;
      lamp.position.set(...t.at);
      lamp.distance = t.far;
      lamp.intensity = t.off < 40 ? 5.5 + 0.7 * Math.sin(clock * 11 + i * 3) + 0.5 * Math.sin(clock * 23 + i) : 0;
    }
    for (const c of this.camps) {
      if (Math.abs(c.x - x) > 120 || Math.abs(c.y - z) > 120 || Date.now() - c.at > 36e5 * 6) continue;
      crowd.add(flame(album, clock, pal, c.x), [c.x + 0.9, this.relief.height(c.x + 0.9, c.y + 0.9), c.y + 0.9], 0.16);
    }
    crowd.done();

    // The pieces of the lens: on the altar, and in the ring once all are there.
    const own = tale.shards.length;
    const whole = own === 3 && (this.looking || tale.stage === 'done');
    const altar = this.glass[2];
    altar.visible = whole || !tale.get('silence');
    for (const [i, g] of this.glass.entries()) {
      if (i < 2) g.visible = whole;
      g.rotation.y = clock * 1.2 + i;
      const a = clock * 0.8 + (i * TAU) / 3;
      const [lx, ly, lz] = PLACES.lens;
      if (whole) g.position.set(home.x + lx + Math.cos(a) * 0.36, home.y + ly + 1.95, home.z + lz + Math.sin(a) * 0.36);
      else g.position.set(home.x + PLACES.altar[0], home.y + CELLAR + 1.35 + 0.06 * Math.sin(clock * 2), home.z + PLACES.altar[2]);
    }
    this.ring.rotation.x = mix(this.ring.rotation.x, whole ? Math.PI / 2 : 0.2, 0.03);

    // The Eye opens wider the nearer one is to it.
    const { open, at: eye, near } = this.sky.material.uniforms;
    const ending = tale.get('ending');
    const wide = tale.stage === 'done' ? (ending === 'closed' ? 0 : 0.55) : tale.stage === 'fallen' ? 0.16 : 0.26 + 0.18 * own;
    // Now and then it blinks.
    const blink = clock % 9 < 0.22 ? 0.1 : 1;
    open.value = mix(open.value, (this.looking && ending !== 'closed' ? 1 : wide) * blink, 1 - Math.exp(-(blink < 1 ? 22 : 2.4) * dt));
    near.value = mix(near.value, this.looking ? 1 : 0, 1 - Math.exp(-1.5 * dt));
    eye.value.set(mix(eye.value.x, clamp(-vx, -1, 1) * 0.25 + 0.5 * Math.sin(clock * 0.23), 0.02), mix(eye.value.y, this.looking ? 0 : -0.75 + 0.2 * Math.sin(clock * 0.37), 0.02));
    if (this.dragon) this.soar();
  }

  soar() {
    const { dragon, clock, pal } = this;
    const { x, y } = dragon.over;
    const [turn, far] = [clock * 0.34, 15];
    const [dx, dz] = [-Math.sin(turn), Math.cos(turn)];
    dragon.position.set(x + Math.cos(turn) * far, this.relief.height(x, y) + 15 + 1.5 * Math.sin(clock * 0.9), y + Math.sin(turn) * far);
    dragon.rotation.set(0.12, Math.atan2(-dx, -dz), -0.4, 'YXZ');
    const [hx, , hz] = this.hero.body.feet;
    dragon.visible = Math.hypot(hx - x, hz - y) < 420;
    // It is not drawn anew while nobody sees it.
    if (!dragon.visible || clock < (this.drawnAt ?? 0) || dragon.position.clone().sub(this.hero.camera.position).dot(this.hero.way) < 0) return;
    this.drawnAt = clock + 1 / 14;
    const ctx = this.skin.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 384, 384);
    wyrm(ctx, 192, 192, -Math.PI / 2, 2.8, clock, clock, pal.dragon, pal);
    dragon.material.map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.ear?.abort();
    this.sounds.end();
    for (const o of [this.painter, this.country, this.floor, this.plants, this.crowd, this.grove, this.album, this.skins, this.hero, this.page]) o?.dispose();
    this.ground?.world.free();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.hud.dispose();
  }
}
