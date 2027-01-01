import assert from 'node:assert/strict';

// There is no canvas here. This one only adds up what it is told and how far its ink
// goes, and does not let anything pass that a real one would silently leave out.
const VERBS = ['arc', 'arcTo', 'beginPath', 'bezierCurveTo', 'clearRect', 'clip', 'closePath', 'createLinearGradient', 'createRadialGradient', 'drawImage', 'ellipse', 'fill', 'fillRect', 'fillText', 'lineTo', 'moveTo', 'putImageData', 'quadraticCurveTo', 'rect', 'resetTransform', 'rotate', 'roundRect', 'scale', 'setTransform', 'stroke', 'strokeRect', 'strokeText', 'transform', 'translate'];
const STATE = { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, font: '10px serif', textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px', lineDashOffset: 0, imageSmoothingEnabled: true, imageSmoothingQuality: 'low', shadowBlur: 0, shadowColor: '#000', filter: 'none' };
class Pen {
  constructor(canvas) {
    this.canvas = canvas;
    this.wipe();
  }
  wipe() {
    const ink = [Infinity, Infinity, -Infinity, -Infinity]; // left, top, right and low
    Object.assign(this, { sum: 7, marks: 0, clips: 0, dash: [], saved: [], state: { ...STATE }, matrix: [1, 0, 0, 1, 0, 0], ink });
  }
  touch(x, y) {
    if (this.clips) return;
    const [a, b, c, d, e, f] = this.matrix;
    const [u, v] = [a * x + c * y + e, b * x + d * y + f];
    this.ink = [u, v, u, v].map((at, i) => (i < 2 ? Math.min : Math.max)(at, this.ink[i]));
  }
  note(what, about) {
    let h = Math.imul(this.sum ^ what, 16777619);
    for (const v of about) {
      if (typeof v === 'number') {
        if (!Number.isFinite(v)) throw new Error(`${VERBS[what] ?? Object.keys(STATE)[what - 100]}(${about}) goes nowhere`);
        h = Math.imul(h ^ (v * 4096), 16777619);
      } else if (typeof v === 'string') for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
    }
    this.sum = h;
    this.marks++;
  }
  save() {
    this.saved.push([{ ...this.state }, this.clips, this.dash, this.matrix]);
  }
  restore() {
    assert.ok(this.saved.length, 'restored more than was saved');
    [this.state, this.clips, this.dash, this.matrix] = this.saved.pop();
  }
  getTransform() {
    return Object.fromEntries([...'abcdef'].map((key, i) => [key, this.matrix[i]]));
  }
  move(...[a, b, c, d, e, f]) {
    const [A, B, C, D, E, F] = this.matrix;
    this.matrix = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  setLineDash(dash) {
    this.dash = dash;
    this.note(200, dash);
  }
  getLineDash() {
    return this.dash;
  }
  measureText(text) {
    const size = parseFloat(this.state.font.match(/[\d.]+px/));
    const width = text.length * size * 0.45;
    return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, actualBoundingBoxAscent: 0.8 * size, actualBoundingBoxDescent: 0.2 * size };
  }
  createImageData(width, height) {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) };
  }
}
const MOVES = {
  translate: (x, y) => [1, 0, 0, 1, x, y], scale: (x, y) => [x, 0, 0, y, 0, 0],
  rotate: (a) => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0], transform: (...m) => m, setTransform: (...m) => (m.length === 1 ? [...'abcdef'].map((key) => m[0][key]) : m), resetTransform: () => [1, 0, 0, 1, 0, 0],
};
const box = (x, y, w, h) => [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
const whole = (path) => (path instanceof Line && path.marks ? box(path.ink[0], path.ink[1], path.ink[2] - path.ink[0], path.ink[3] - path.ink[1]) : []);
const TOUCHES = {
  moveTo: (x, y) => [[x, y]], lineTo: (x, y) => [[x, y]], quadraticCurveTo: (a, b, x, y) => [[x, y]], bezierCurveTo: (a, b, c, d, x, y) => [[x, y]],
  rect: box, fillRect: box, strokeRect: box, roundRect: box, fill: whole, stroke: whole,
  arc: (x, y, r) => [[x - r, y], [x + r, y], [x, y - r], [x, y + r]],
  ellipse(x, y, a, b, turn) {
    const [w, h] = [Math.hypot(a * Math.cos(turn), b * Math.sin(turn)), Math.hypot(a * Math.sin(turn), b * Math.cos(turn))];
    return [[x - w, y - h], [x + w, y + h]];
  },
};
VERBS.forEach((verb, i) => {
  Pen.prototype[verb] = function (...about) {
    this.note(i, about);
    for (const at of TOUCHES[verb]?.(...about) ?? []) this.touch(...at);
    if (verb === 'clip') this.clips++;
    if (verb.endsWith('tTransform')) this.matrix = [1, 0, 0, 1, 0, 0];
    if (MOVES[verb]) this.move(...MOVES[verb](...about));
    if (verb.startsWith('create')) return { addColorStop: (at, color) => this.note(201, [at, color]) };
  };
});
Object.keys(STATE).forEach((name, i) => Object.defineProperty(Pen.prototype, name, {
  get() {
    return this.state[name];
  },
  set(value) {
    if (value === undefined || value === null || (typeof value === 'string' && /undefined|NaN/.test(value))) throw new Error(`${name} is ${value}`);
    this.state[name] = value;
    this.note(100 + i, [value]);
  },
}));
export class Canvas {
  constructor(width = 300, height = 150) {
    this.size = { width, height };
  }
  getContext() {
    return (this.pen ??= new Pen(this));
  }
  transferToImageBitmap() {
    const { marks, sum } = this.getContext();
    return Object.assign(new Picture(), { ...this.size, marks, sum });
  }
}
// One that gets a size is empty, and its pen is as good as new.
for (const side of ['width', 'height']) Object.defineProperty(Canvas.prototype, side, {
  get() {
    return this.size[side];
  },
  set(value) {
    this.size[side] = value;
    this.pen?.wipe();
  },
});
class Picture {
  close() {}
}
class Line extends Pen {
  addPath() {}
}
Object.assign(globalThis, { OffscreenCanvas: Canvas, Path2D: Line });

// A pen that remembers where its lines go, to see whether two pictures go together.
export class Trail extends Pen {
  lines = [];
  path = [];
  constructor() {
    super({ width: 300, height: 150 });
  }
  on(x, y, fresh = false) {
    const [a, b, c, d, e, f] = this.matrix;
    if (fresh || !this.path.length) this.path.push([]);
    this.path.at(-1).push([a * x + c * y + e, b * x + d * y + f]);
    this.spot = [x, y];
  }
  curve(...points) {
    const from = this.spot ?? points[0];
    for (let i = 1; i <= 6; i++) {
      let list = [from, ...points];
      while (list.length > 1) list = list.slice(1).map(([x, y], n) => [list[n][0] + ((x - list[n][0]) * i) / 6, list[n][1] + ((y - list[n][1]) * i) / 6]);
      this.on(...list[0]);
    }
  }
  beginPath() {
    this.path = [];
  }
  moveTo(x, y) {
    this.on(x, y, true);
  }
  lineTo(x, y) {
    this.on(x, y);
  }
  quadraticCurveTo(a, b, x, y) {
    this.curve([a, b], [x, y]);
  }
  bezierCurveTo(a, b, c, d, x, y) {
    this.curve([a, b], [c, d], [x, y]);
  }
  ellipse(x, y, a, b, turn, from, to) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i <= 12; i++) {
      const at = from + ((to - from) * i) / 12;
      this.on(x + a * Math.cos(at) * c - b * Math.sin(at) * s, y + a * Math.cos(at) * s + b * Math.sin(at) * c);
    }
  }
  arc(x, y, r, from, to) {
    this.ellipse(x, y, r, r, 0, from, to);
  }
  rect(x, y, w, h) {
    [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]].forEach(([a, b], i) => this.on(a, b, !i));
  }
  // What follows begins where this line did.
  closePath() {
    const own = this.path.at(-1);
    if (!own?.length) return;
    own.push(own[0]);
    this.path.push([own[0]]);
  }
  keep(path, color, closed) {
    for (const own of path instanceof Line ? [] : this.path) if (own.length > 1) this.lines.push({ color: `${color} ${this.globalAlpha.toFixed(3)}`, own: closed ? [...own, own[0]] : own });
  }
  fill(path) {
    this.keep(path, this.fillStyle, true);
  }
  stroke(path) {
    this.keep(path, this.strokeStyle, false);
  }
  // Where lines go over an edge, from one spot of it to another: at x if `way` is 0, or
  // at y. What only just reaches it does not count.
  over(way, edge, from, to, least) {
    const out = [];
    for (const { color, own } of this.lines) {
      const across = own.map((p) => p[way] - edge);
      if (Math.min(...across) > -least || Math.max(...across) < least) continue;
      for (let i = 1; i < own.length; i++) {
        if (across[i - 1] > 0 === across[i] > 0) continue;
        const at = own[i - 1][1 - way] + ((own[i][1 - way] - own[i - 1][1 - way]) * across[i - 1]) / (across[i - 1] - across[i]);
        if (at > from && at < to) out.push({ color, at });
      }
    }
    return out.sort((a, b) => a.at - b.at || (a.color < b.color ? -1 : 1));
  }
}

// Whoever draws has to put the pen back as it was.
export function tidy({ saved, clips, dash, globalAlpha, globalCompositeOperation }) {
  assert.deepEqual([saved.length, clips, dash.length, globalAlpha, globalCompositeOperation], [0, 0, 0, 1, 'source-over'], 'the pen is not put back');
}
