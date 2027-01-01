// The little one in the corner of the map. One picks them up and puts them down
// somewhere, and wakes up there.

import { bend, form, path, sight, soft } from './figures.js';
import { TAU } from './numbers.js';

// With a hood, and nothing in it but the dark. `swing` is how far their feet hang to one side.
export function hooded(ctx, pal, k, swing = 0, hangs = false) {
  const eye = sight(k, k);
  const s = swing * 1.6;
  ctx.lineJoin = ctx.lineCap = 'round';
  const shape = (line, color, width = 0.5) => form(ctx, path(soft, line), color, pal, eye, width);
  for (const x of [-0.75, 0.65]) shape([x - 0.4 + s, -0.9, x + 0.4 + s, -0.9, x + 0.45 + s * 1.2, hangs ? 0.5 : 0, x + 0.95 + s * 1.2, hangs ? 0.7 : 0.1, x - 0.4 + s * 1.2, hangs ? 0.6 : 0.1], pal.ink);
  const hem = -0.7;
  shape([-0.9, -5.2, -1.55, -3.6, -2.1 + s * 0.6, -1.9, -2.3 + s, hem, -1.3 + s, hem + 0.34, -0.4 + s, hem, 0.5 + s, hem + 0.34, 1.4 + s, hem, 2.35 + s, hem + 0.14, 2.1 + s * 0.6, -1.9, 1.55, -3.6, 0.9, -5.2], pal.soft);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.13;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (const [a, b] of [[-0.5, -1.2], [-0.15, -0.3], [0.25, 0.6], [0.6, 1.5]]) bend(ctx, [a, -4.5, (a + b) / 2 + s * 0.3, -2.7, b + s, -1]);
  ctx.stroke();
  ctx.globalAlpha = 1;
  shape([0, -8.5, -1.15, -7.9, -1.55, -6.5, -1.3, -5.3, -0.6, -4.9, 0, -4.8, 0.6, -4.9, 1.3, -5.3, 1.55, -6.5, 1.15, -7.9], pal.soft);
  shape([0, -7.7, -0.8, -7.2, -0.95, -6.3, -0.6, -5.5, 0, -5.3, 0.6, -5.5, 0.95, -6.3, 0.8, -7.2], pal.paint === 'screen' ? pal.sheet : pal.ink, 0.3);
  // Two eyes, and the clasp, which looks like a third.
  ctx.fillStyle = pal.paint === 'screen' ? pal.ink : pal.card;
  ctx.beginPath();
  for (const x of [-0.33, 0.33]) {
    ctx.moveTo(x + 0.15, -6.45);
    ctx.arc(x, -6.45, 0.15, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = `rgb(${pal.glow})`;
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.ellipse(0, -4.6, 0.34, 0.2, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

const SIZE = [72, 94]; // of the one who dangles

export class Watcher {
  carried = null;

  // `may` tells whether the land is there to go to, `dry` whether there is land below a
  // point of the window, and `down` takes them there.
  constructor(button, { pal, may, dry, down }) {
    Object.assign(this, { button, pal, may, dry, down });
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    button.addEventListener('pointerdown', (e) => {
      if (e.button || !may()) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      this.from = [e.clientX, e.clientY];
      this.lift(e.clientX, e.clientY);
    });
    addEventListener('pointermove', (e) => this.carried && this.carry(e.clientX, e.clientY));
    addEventListener('pointerup', (e) => {
      if (!this.carried) return;
      e.stopPropagation();
      // Whoever only clicked carries them until the next click.
      const moved = this.from && Math.hypot(e.clientX - this.from[0], e.clientY - this.from[1]) > 8;
      if (this.from && !moved) return (this.from = null);
      this.drop(e.clientX, e.clientY);
    }, true);
    addEventListener('pointercancel', () => this.back());
    // The click that puts them down is not for the map.
    addEventListener('pointerdown', (e) => this.carried && !this.from && e.target !== button && e.stopPropagation(), true);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.carried) return;
      e.stopImmediatePropagation();
      this.back();
    }, true);
    // With the keys alone one goes to the middle of what one sees.
    button.addEventListener('keydown', (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || !may()) return;
      e.preventDefault();
      down(innerWidth / 2, innerHeight / 2);
    });
  }

  picture(width, height, swing = 0, hangs = false, canvas = document.createElement('canvas')) {
    const dpr = Math.max(2, devicePixelRatio || 1);
    Object.assign(canvas, { width: width * dpr, height: height * dpr });
    const ctx = canvas.getContext('2d');
    const k = (height * dpr) / 10.6;
    ctx.setTransform(k, 0, 0, k, (width * dpr) / 2, 9.3 * k);
    hooded(ctx, this.pal(), k, swing, hangs);
    return canvas;
  }
  // Draws the one in the corner, in the light of the map.
  dress() {
    this.button.replaceChildren(this.picture(58, 76));
  }

  // Why nobody can go down, below the one in the corner.
  tell(why) {
    this.button.dataset.why = why;
    clearTimeout(this.telling);
    this.telling = setTimeout(() => delete this.button.dataset.why, 9000);
  }

  lift(x, y) {
    delete this.button.dataset.why;
    this.carried = { x, y, swing: 0, pace: 0, canvas: this.picture(...SIZE, 0, true), ring: document.createElement('i') };
    this.carried.canvas.id = 'dangling';
    this.carried.ring.id = 'landing';
    document.body.append(this.carried.ring, this.carried.canvas);
    this.button.classList.add('out');
    this.carry(x, y);
    this.hang();
  }
  carry(x, y) {
    const c = this.carried;
    c.pace += (x - c.x) * 0.02;
    Object.assign(c, { x, y });
    for (const [o, down] of [[c.canvas, 0], [c.ring, SIZE[1] - 18]]) [o.style.left, o.style.top] = [`${x}px`, `${y + down}px`];
    c.ring.classList.toggle('no', !this.dry(x, y + SIZE[1] - 18));
  }
  // They swing below the pointer like something on a string.
  hang() {
    const c = this.carried;
    if (!c || this.still.matches) return;
    c.pace = (c.pace - c.swing * 0.09) * 0.93;
    c.swing = Math.max(-1, Math.min(1, c.swing - c.pace * 0.35));
    c.canvas.style.transform = `rotate(${c.swing * 24}deg)`;
    this.picture(...SIZE, c.swing * 0.6, true, c.canvas);
    requestAnimationFrame(() => this.hang());
  }
  back() {
    this.carried?.canvas.remove();
    this.carried?.ring.remove();
    this.carried = this.from = null;
    this.button.classList.remove('out');
  }
  drop(x, y) {
    const foot = y + SIZE[1] - 18;
    const { left, top, right, bottom } = this.button.getBoundingClientRect();
    // Back in the corner they just stay there.
    const corner = x > left - 10 && x < right + 10 && y > top - 10 && y < bottom + 10;
    if (corner || !this.dry(x, foot)) return this.back();
    // They stand where they were put until the ground opens.
    const { canvas, ring } = this.carried;
    this.carried = this.from = null;
    canvas.style.transform = '';
    this.picture(...SIZE, 0, false, canvas);
    ring.classList.add('opens');
    this.down(x, foot).finally(() => {
      for (const o of [canvas, ring]) o.remove();
      this.button.classList.remove('out');
    });
  }
}
