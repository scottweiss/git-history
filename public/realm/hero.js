// The one with the hood: how they look, move and fight, and the eyes one sees with.

import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { TAU, clamp, ease, mix } from '../numbers.js';
import { Body, PACE, TALL } from './body.js';
import { blade, cloak, joined } from './masonry.js';
import { DROPS } from './strife.js';

const SWING = 0.34; // seconds
const turned = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class Hero {
  drops = DROPS;
  blocks = false;
  guarded = 0; // for how long already
  swing = 1; // how far the sword has come, from 0 to 1
  back = 4.2; // how far behind them one is, and 0 is their own eyes
  behind = 4.2;
  turn = 0;
  shove = [0, 0];
  walked = 0;
  healed = 0;

  constructor(realm, x, z, y) {
    this.realm = realm;
    this.body = new Body(realm.ground, x, z, y);
    const mesh = (parts) => {
      const { geometry, skins } = joined(parts);
      const m = new THREE.Mesh(geometry, skins.map((s) => realm.skins.get(s)));
      m.castShadow = true;
      return m;
    };
    this.cloak = mesh(cloak());
    this.sword = mesh(blade());
    realm.scene.add(this.cloak, this.sword);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.08, 4200);
    // The head turns with the mouse, and the camera is put wherever it has to be.
    this.head = new THREE.Object3D();
    this.head.rotation.order = 'YXZ';
    this.controls = new PointerLockControls(this.head, realm.hud.canvas);
    [this.controls.minPolarAngle, this.controls.maxPolarAngle] = [0.25, 2.75];
  }

  // Which way one looks, in all and along the ground.
  get way() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.head.quaternion);
  }
  get flat() {
    const { x, z } = this.way;
    const long = Math.hypot(x, z) || 1;
    return [x / long, z / long];
  }
  get yaw() {
    const [x, z] = this.flat;
    return Math.atan2(x, -z);
  }
  face(x, z, pitch = -0.08) {
    const [fx, , fz] = this.body.feet;
    this.head.rotation.set(pitch, Math.atan2(fx - x, fz - z), 0);
    this.turn = Math.atan2(x - fx, z - fz);
  }
  // For one whose browser does not catch the mouse.
  drag(dx, dy) {
    const { rotation } = this.head;
    rotation.setFromQuaternion(this.head.quaternion, 'YXZ');
    rotation.set(clamp(rotation.x - dy * 0.004, -1.3, 1.3), rotation.y - dx * 0.004, 0);
  }

  faces(x, y) {
    const [fx, , fz] = this.body.feet;
    const [vx, vz] = this.flat;
    return ((x - fx) * vx + (y - fz) * vz) / (Math.hypot(x - fx, y - fz) || 1) > 0.25;
  }
  push([x, z], much) {
    this.shove = [x * much, z * much];
  }
  hurt(way) {
    const { realm } = this;
    if (this.drops <= 0 || realm.clock < (this.safe ?? 0)) return;
    this.drops--;
    this.healed = 0;
    this.safe = realm.clock + 0.5;
    realm.page.about.pain.value = 1;
    realm.sounds.play('hurt');
    this.push(way, 6);
    if (!this.drops) realm.fall();
  }
  strike() {
    if (this.swing < 1 || this.blocks) return;
    this.swing = 0;
    this.struck = false;
  }
  guard(on) {
    if (on && !this.blocks) this.guarded = 0;
    this.blocks = on;
  }

  // `keys` are those held down, and `free` is false while somebody talks.
  act(dt, keys, free, jump) {
    const { body, realm } = this;
    const [vx, vz] = this.flat;
    const has = (...names) => free && names.some((n) => keys.has(n));
    const ahead = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown');
    const aside = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    const long = Math.hypot(ahead, aside) || 1;
    const pace = this.blocks ? PACE.walk * 0.45 : has('ShiftLeft', 'ShiftRight') ? PACE.run : PACE.walk;
    const [x, z] = [(vx * ahead - vz * aside) / long, (vz * ahead + vx * aside) / long];
    const gone = body.go([x * pace + this.shove[0], z * pace + this.shove[1]], dt, free && jump);
    this.shove = this.shove.map((v) => v * Math.exp(-7 * dt));
    this.going = (ahead || aside) && gone > 0.002;
    if (this.going && body.grounded) {
      const before = Math.floor(this.walked / 1.15);
      this.walked += gone;
      if (Math.floor(this.walked / 1.15) > before) realm.sounds.play(realm.under);
    }
    // One is heard coming down from a jump, but not from every stone.
    if (body.grounded && this.aloft > 0.35) realm.sounds.play('land');
    this.aloft = body.grounded ? 0 : (this.aloft ?? 0) + dt;
    this.guarded += dt;
    const fights = this.blocks || this.swing < 1 || realm.fighting;
    if (fights) this.turn = turned(this.turn, Math.atan2(vx, vz), 1 - Math.exp(-16 * dt));
    else if (this.going) this.turn = turned(this.turn, Math.atan2(x, z), 1 - Math.exp(-10 * dt));
    if (this.swing < 1) {
      this.swing = Math.min(1, this.swing + dt / SWING);
      if (!this.struck && this.swing > 0.35) {
        this.struck = true;
        realm.strike();
      }
    }
    // Ink comes back to whoever rests.
    this.healed += dt;
    if (!realm.fighting && this.healed > 4 && this.drops < DROPS && this.drops > 0) {
      this.drops++;
      this.healed = 2;
    }
  }

  // Puts the cloak, the sword and the camera where they belong.
  see(dt) {
    const { camera, body, cloak, sword, realm } = this;
    const [x, y, z] = body.feet;
    this.y = this.y === undefined || Math.abs(this.y - y) > 2 ? y : mix(this.y, y, 1 - Math.exp(-18 * dt));
    const bob = this.going && body.grounded && !realm.still ? Math.sin((this.walked / 1.15) * TAU) : 0;
    const way = this.way;
    const head = new THREE.Vector3(x, this.y + TALL * 0.9, z);
    this.behind += (this.back - this.behind) * (1 - Math.exp(-10 * dt));
    const own = this.back < 0.8;
    if (own) {
      const [vx, vz] = this.flat;
      camera.position.set(x + vx * 0.12, head.y + bob * 0.025, z + vz * 0.12);
    } else {
      // A little over the right shoulder, and never behind a wall.
      const [vx, vz] = this.flat;
      const from = head.clone().add(new THREE.Vector3(-vz * 0.72, 0.3, vx * 0.72));
      const far = realm.ground.clear(from.toArray(), [-way.x, -way.y, -way.z], this.behind, body.collider);
      this.room = Math.min(far, mix(this.room ?? far, far, 1 - Math.exp(-7 * dt)));
      camera.position.copy(from).addScaledVector(way, -Math.max(0.3, this.room - 0.1));
      camera.position.y = Math.max(camera.position.y, body.home ? -1e3 : realm.relief.height(camera.position.x, camera.position.z) + 0.25, body.home ? -1e3 : 0.25);
    }
    camera.quaternion.copy(this.head.quaternion);
    cloak.visible = !own;
    cloak.position.set(x, this.y + Math.abs(bob) * 0.035, z);
    cloak.rotation.set(this.going ? 0.1 : 0, this.turn, bob * 0.035, 'YXZ');
    this.wield(own, bob);
    camera.updateMatrixWorld();
  }

  wield(own, bob) {
    const { sword, camera, cloak } = this;
    const t = this.swing;
    const cut = t < 1 ? ease(clamp((t - 0.12) / 0.5)) * (1 - ease(clamp((t - 0.7) / 0.3))) : 0;
    const lift = t < 1 ? ease(clamp(t / 0.2)) * (1 - ease(clamp((t - 0.25) / 0.25))) : 0;
    const shut = (this.shut = mix(this.shut ?? 0, Number(this.blocks), 0.3));
    const drawn = this.realm.fighting || t < 1 || this.blocks;
    this.drawn = mix(this.drawn ?? 0, Number(drawn), 0.15);
    const base = own ? camera : cloak;
    const place = own
      ? [mix(0.34, 0.02, shut) - cut * 0.5, mix(-0.5 - 0.35 * (1 - this.drawn), -0.18, shut) + lift * 0.3 + bob * 0.012, -0.72 - cut * 0.2]
      : [mix(0.36, 0.12, shut) - cut * 0.45, mix(0.68, 0.95, shut) + lift * 0.45, 0.16 + cut * 0.4 + shut * 0.24];
    const s = own ? -1 : 1;
    const spin = own
      ? [mix(-0.35, -0.1, shut) - cut * 1.5 + lift * 0.5, 0, mix(-0.2, 1.25, shut) + cut * 1.3 - lift * 0.5]
      : [mix(mix(2.6, 0.55, this.drawn), 0.1, shut) + cut * 1.3 - lift * 0.9, 0, mix(-0.15, 1.35, shut) + cut * 0.9 - lift * 0.3];
    sword.position.set(...place);
    sword.rotation.set(spin[0], spin[1] * s, spin[2]);
    sword.scale.setScalar(own ? 0.62 : 0.95);
    sword.updateMatrix();
    base.updateMatrixWorld();
    sword.matrix.premultiply(base.matrixWorld);
    sword.matrixAutoUpdate = false;
    sword.matrixWorldNeedsUpdate = true;
  }

  dispose() {
    this.controls.dispose();
    this.cloak.geometry.dispose();
    this.sword.geometry.dispose();
  }
}
