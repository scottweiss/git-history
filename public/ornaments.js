// What makes it a map: the rose of the winds, the frame and the title. Up close
// they turn out to be engraved: a rope, a vine, knots, and a scale in minutes.

import { HIGH, WIDE } from './grid.js';
import { TAU, clamp, mix } from './numbers.js';
import { inlay } from './inlay.js';
import { Eye, black, smooth, speck, stroke, swell, trace } from './pen.js';

// Fills what `draw` puts in the path.
function ink(ctx, color, alpha, draw) {
  if (alpha < 0.02) return;
  ctx.beginPath();
  draw();
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Follows it with a pen of some width. The finest one is ten times as fast as
// any other, so all engraving is done with it.
function line(ctx, color, wide, alpha, draw) {
  if (alpha < 0.02 || wide <= 0) return;
  ctx.beginPath();
  draw();
  ctx.strokeStyle = color;
  ctx.lineWidth = wide;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
const scratch = (ctx, color, alpha, eye, draw) => line(ctx, color, eye.px * 0.49, alpha, draw);

const go = (ctx, p) => ctx.moveTo(p[0], p[1]);
const on = (ctx, p) => ctx.lineTo(p[0], p[1]);
const bow = (ctx, by, p) => ctx.quadraticCurveTo(by[0], by[1], p[0], p[1]);
const dash = (ctx, a, b) => {
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
};
const ball = (ctx, x, y, r) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
};
const close = (ctx, points) => {
  trace(ctx, points);
  ctx.closePath();
};

// A soft line past some points: it runs halfway between them.
function flow(ctx, points) {
  go(ctx, points[0]);
  for (let i = 1; i < points.length - 1; i++) bow(ctx, points[i], [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2]);
  on(ctx, points[points.length - 1]);
}

// A leaf from one point to another, `wide` for its length.
function leaf(ctx, a, b, wide) {
  const [dx, dy] = [(b[0] - a[0]) * wide, (b[1] - a[1]) * wide];
  const at = (t, k) => [mix(a[0], b[0], t) - dy * k, mix(a[1], b[1], t) + dx * k];
  go(ctx, a);
  ctx.bezierCurveTo(...at(0.25, 0.9), ...at(0.65, 0.8), ...b);
  ctx.bezierCurveTo(...at(0.65, -0.8), ...at(0.25, -0.9), ...a);
}

// The same as a line, with a vein along the middle and smaller ones beside it
// from up close.
function veined(ctx, a, b, wide, eye) {
  leaf(ctx, a, b, wide);
  const at = (t, k) => [mix(a[0], b[0], t) - (b[1] - a[1]) * wide * k, mix(a[1], b[1], t) + (b[0] - a[0]) * wide * k];
  dash(ctx, a, at(0.82, 0));
  if (eye.see(Math.hypot(b[0] - a[0], b[1] - a[1]), 26, 27)) for (const t of [0.22, 0.4, 0.58]) for (const s of [-0.42, 0.42]) dash(ctx, at(t, 0), at(t + 0.16, s));
}

// Lines side by side, at least so many pixels apart. As one comes closer new
// ones grow in between, and `draw` is told how far they have grown.
function comb(from, to, pixels, eye, draw) {
  const gap = eye.gap(pixels);
  const fresh = clamp((gap / (pixels * eye.dim * eye.px) - 1) * 1.5);
  for (let j = Math.ceil(from / gap); j * gap < to; j++) {
    const grown = j % 2 ? fresh : 1;
    if (grown > 0.05) draw(j * gap, grown);
  }
}

// Cords that pass over and under each other. `spot` tells where one is at a time,
// and `over` whether it lies on top there. What lies low is drawn first, and
// what lies on top reaches a little further, so that no gap is left. A `closed` cord
// ends where it begins, and runs on there.
function weave(ctx, { cords = 1, spot, over, from = 0, to, steps, closed }, thick, pal, eye, seen) {
  const levels = [[], []];
  for (let k = 0; k < cords; k++) {
    const points = Array.from({ length: steps + 1 }, (_, i) => spot(mix(from, to, i / steps), k));
    const high = (i) => (over(mix(from, to, (i + 0.5) / steps), k) > 0 ? 1 : 0);
    for (let [i, j] = [0, 0]; i < steps; i = j) {
      const up = high(i);
      while (j < steps && high(j) === up) j++;
      if (!eye.near(...points[i], thick * 10)) continue;
      const run = [];
      for (let n = i - up; n <= j + up; n++) run.push(points[closed ? (n + steps) % steps : n]);
      levels[up].push(run.filter(Boolean));
    }
  }
  ctx.lineCap = 'butt';
  for (const level of levels) {
    line(ctx, pal.ink, thick, seen, () => level.forEach((run) => trace(ctx, run.flat())));
    // The light inside is a little longer than its edges, or its ends would show.
    line(ctx, pal.card, thick - 2.2 * eye.px - 0.1 * thick, seen, () => {
      for (const run of level) trace(ctx, [...past(run[1], run[0], eye.px), ...run.slice(1, -1).flat(), ...past(run[run.length - 2], run[run.length - 1], eye.px)]);
    });
  }
  ctx.lineCap = 'round';
}

// A spot a little further on, coming from `a` and past `b`.
function past(a, b, by) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [b[0] + ((b[0] - a[0]) * by) / long, b[1] + ((b[1] - a[1]) * by) / long];
}

// The lines of the plain drawing do not grow as much as the rest of it when one
// comes closer, as there is more and more between them.
const fine = (w, eye) => w / (1 + Math.max(0, eye.zoom - 1.5) / 14);

const WINDS = [['Tramon', 'tana'], ['Greco'], ['Le', 'vante'], ['Scirocco'], ['Os', 'tro'], ['Libeccio'], ['Po', 'nente'], ['Maestro']];
// Where something is by its direction, from the north on, and how far out it is.
const spoke = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
// Half the width of a petal at some distance: widest near the middle.
const girth = (r, far, base) => (d) => (d < 0.13 * r ? (base * d) / 0.13 : (base * r * (far * r - d)) / (far * r - 0.13 * r));

export function compass(ctx, { x, y, size: r }, pal, all) {
  const box = all.box && { left: all.box.left - x, right: all.box.right - x, top: all.box.top - y, low: all.box.low - y };
  const eye = Object.assign(new Eye(all.k), all, { box });
  const grown = clamp((eye.zoom - 1.4) / 1.2);
  // In a large window much of it is big enough to be seen long before that.
  eye.see = (...sizes) => Math.min(grown, all.see(...sizes));
  ctx.save();
  ctx.translate(x, y);
  if (grown) between(ctx, r, pal, eye, grown);
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.7;
  for (const k of [0.62, 0.66]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.lineWidth = fine(0.7, eye);
  for (let i = 0; i < 32; i++) {
    ctx.rotate(Math.PI / 16);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * (i % 2 ? 0.58 : 0.55));
    ctx.stroke();
  }
  if (grown) dial(ctx, r, pal, eye, grown);
  for (const [turn, far] of [[Math.PI / 4, 0.6], [0, 1]]) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(turn + (i * Math.PI) / 2);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = fine(0.7, eye);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * r * 0.115, -r * 0.13);
        ctx.lineTo(0, -r * far);
        ctx.closePath();
        ctx.fillStyle = side < 0 ? pal.card : turn ? pal.soft : pal.red;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      if (grown) petal(ctx, turn + (i * Math.PI) / 2, r, far, 0.115, pal, eye);
    }
  }
  ctx.fillStyle = pal.ink;
  ctx.font = `${r * 0.34}px Uncial`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r * 1.07);
  if (grown) {
    inlay(ctx, 'N', 0, -r * 1.07, r * 0.34, pal, eye);
    lily(ctx, r, pal, eye);
    tips(ctx, r, pal, eye);
    heart(ctx, r, pal, eye);
  }
  ctx.restore();
}

// Eight thin petals for the winds between the others.
function between(ctx, r, pal, eye, grown) {
  const [far, base] = [0.5, 0.055];
  for (const side of [-1, 1]) {
    const draw = () => {
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) * Math.PI) / 4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        close(ctx, [0, 0, side * base * r * c + 0.13 * r * s, side * base * r * s - 0.13 * r * c, ...spoke(a, far * r)]);
      }
    };
    ink(ctx, side < 0 ? pal.card : pal.soft, (side < 0 ? 1 : 0.55) * grown, draw);
    line(ctx, pal.ink, fine(0.4, eye), grown, draw);
  }
  for (let i = 0; i < 8; i++) petal(ctx, ((i + 0.5) * Math.PI) / 4, r, far, base, pal, eye);
}

// Engraves a petal. Lines run from the ridge into its dark half and from the
// edge into the light one. Then there is a frame in both, with a chain of cut
// stones in the dark one and a vine in the light one.
function petal(ctx, a, r, far, base, pal, eye) {
  const [mx, my] = spoke(a, (far * r) / 2);
  if (!eye.near(mx, my, (far * r) / 2 + 4)) return;
  const wide = girth(r, far, base);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // A spot by the part of the width it is away from the ridge, and how far out.
  const at = (k, d) => [k * wide(d) * c + d * s, k * wide(d) * s - d * c];
  const most = base * r;
  const seen = eye.see(most, 7, 14);
  const across = (from, to, pixels, much) => comb(0.05 * r, far * r * 0.985, pixels, eye, (d, fresh) => {
    if (!eye.near(...at(0, d), most)) return;
    const k = much(speck(d * 7.7, a), d / (far * r)) * fresh;
    if (k < 0.04) return;
    go(ctx, at(from, d));
    bow(ctx, at(mix(from, to, k * 0.6), d), at(mix(from, to, k), d + 0.35 * wide(d) * k));
  });
  scratch(ctx, black(pal), 0.62 * seen, eye, () => across(0, 1, 2.3, (luck, d) => 0.62 + 0.38 * luck - 0.3 * d));
  scratch(ctx, pal.ink, 0.5 * seen, eye, () => {
    across(-1, 0, 3.4, (luck) => 0.1 + 0.28 * luck * luck);
    across(0, -1, 5, (luck) => (luck > 0.6 ? 0.16 * luck : 0));
  });
  if (base < 0.1) return;
  const near = eye.see(most, 30, 48);
  if (!near) return;
  const [low, high] = [0.17 * r, far * r * 0.9];
  const frame = (k) => close(ctx, [...at(0.13 * k, low), ...at(0.86 * k, low), ...at(0.86 * k, high), ...at(0.13 * k, high)]);
  scratch(ctx, pal.card, 0.8 * near, eye, () => frame(1));
  scratch(ctx, pal.soft, 0.8 * near, eye, () => frame(-1));
  // Everything gets smaller towards the tip.
  const along = (step) => {
    const out = [];
    for (let d = low + 0.55 * wide(low); d < high - 0.6 * wide(high); d += step * wide(d)) out.push(d);
    return out;
  };
  const visible = (d) => eye.near(...at(0, d), 2 * most);
  stones(ctx, along(1.05).filter(visible), at, wide, pal, eye, near);
  tendril(ctx, [low, ...along(0.78)], visible, at, wide, pal, eye, near);
}

// Cut stones with a pearl between each two of them. Two of their sides are dark.
function stones(ctx, spots, at, wide, pal, eye, seen) {
  const gem = (d, k, long) => [at(0.49, d - long * wide(d)), at(0.49 + k, d), at(0.49, d + long * wide(d)), at(0.49 - k, d)];
  scratch(ctx, pal.card, 0.8 * seen, eye, () => spots.forEach((d) => close(ctx, gem(d, 0.24, 0.42).flat())));
  ink(ctx, pal.card, seen, () => {
    for (const d of spots) {
      close(ctx, gem(d, 0.16, 0.29).flat());
      ball(ctx, ...at(0.49, d + 0.5 * wide(d)), 0.055 * wide(d));
    }
  });
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const d of spots) {
      const [rim, top] = [gem(d, 0.16, 0.29), gem(d, 0.075, 0.14)];
      close(ctx, top.flat());
      rim.forEach((p, i) => dash(ctx, p, top[i]));
      const shade = (i, many) => {
        for (let j = 1; j < many; j++) {
          const t = j / many;
          dash(ctx, [mix(rim[i][0], rim[i + 1][0], t), mix(rim[i][1], rim[i + 1][1], t)], [mix(top[i][0], top[i + 1][0], t), mix(top[i][1], top[i + 1][1], t)]);
        }
      };
      shade(0, 9);
      shade(1, 4);
    }
  });
}

// A vine that grows from the foot of the petal and swings from side to side. In
// every bend it has a curl on the inside and two leaves on the outside.
function tendril(ctx, [foot, ...spots], visible, at, wide, pal, eye, seen) {
  // A spot in a bend: how far to its inside it is, and how far on.
  const bends = spots.map((d, i) => (k, v) => at(-0.5 + (i % 2 ? k : -k), d + v * wide(d)));
  line(ctx, pal.soft, Math.max(0.49 * eye.px, 0.1), seen, () => flow(ctx, [at(-0.5, foot), ...bends.map((put) => put(-0.36, 0))]));
  const [leaves, curls, berries] = [[], [], []];
  spots.forEach((d, i) => {
    if (!visible(d)) return;
    const put = bends[i];
    const curl = Array.from({ length: 11 }, (_, j) => {
      const [b, q] = [0.58 * j - 1.9, 0.23 * (1 - j / 13)];
      return put(0.1 + q * Math.cos(b), q * Math.sin(b));
    });
    curls.push([put(0, -0.39), ...curl]);
    berries.push([...curl[10], 0.02 * wide(d)]);
    leaves.push([put(-0.18, 0), put(-0.34, 0.27), 0.36], [put(-0.17, 0.1), put(-0.2, 0.44), 0.32]);
  });
  scratch(ctx, pal.soft, seen, eye, () => curls.forEach((c) => flow(ctx, c)));
  ink(ctx, pal.soft, 0.8 * seen, () => {
    leaves.forEach((l) => leaf(ctx, ...l));
    berries.forEach((b) => ball(ctx, ...b));
  });
  scratch(ctx, pal.card, seen, eye, () => {
    for (const [a, b] of leaves) dash(ctx, a, [mix(a[0], b[0], 0.8), mix(a[1], b[1], 0.8)]);
  });
}

// The ring with its degrees, and around it the names of the winds.
function dial(ctx, r, pal, eye, grown) {
  const [low, mid, high] = [0.62 * r, 0.64 * r, 0.66 * r];
  // Five degrees are dark and five are light, as they are on the frame.
  ink(ctx, pal.soft, 0.9 * grown, () => {
    for (let i = 0; i < 36; i++) {
      const [a, b] = [(i * TAU) / 36, ((i + 0.5) * TAU) / 36].map((v) => v - Math.PI / 2);
      ctx.moveTo(Math.cos(a) * mid, Math.sin(a) * mid);
      ctx.arc(0, 0, mid, a, b);
      ctx.arc(0, 0, high, b, a, true);
      ctx.closePath();
    }
  });
  scratch(ctx, pal.card, 0.5 * eye.see(0.02 * r, 14, 26), eye, () => {
    for (let i = 0; i < 36; i++) {
      const [a, b] = [((i + 0.04) * TAU) / 36 - Math.PI / 2, ((i + 0.46) * TAU) / 36 - Math.PI / 2];
      if (!eye.near(Math.cos(a) * mid, Math.sin(a) * mid, 5)) continue;
      for (const k of [0.2, 0.4, 0.6, 0.8]) {
        const d = mix(mid, high, k);
        ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
        ctx.arc(0, 0, d, a, b);
      }
    }
  });
  const degree = (TAU * low) / 360;
  for (const [every, long, pixels] of [[5, 1, 2.6], [1, 0.75, 2.6], [0.5, 0.5, 4.5], [0.25, 0.32, 4]]) scratch(ctx, pal.soft, eye.see(degree * every, pixels, pixels * 1.7), eye, () => {
    for (let i = 0; i < 360 / every; i++) {
      const a = (i * every * TAU) / 360;
      if (eye.near(...spoke(a, low), 4)) dash(ctx, spoke(a, low), spoke(a, mix(low, mid, long)));
    }
  });
  // The two rings turn out to be double lines.
  const core = eye.see(0.7, 4, 9);
  line(ctx, pal.card, 0.26, core, () => {
    for (const d of [low, high]) ball(ctx, 0, 0, d);
  });
  band(ctx, r, pal, eye);
}

// Pearls of about some size, lit from the upper left.
function gems(ctx, spots, size, pal, eye, seen) {
  ink(ctx, pal.card, seen, () => spots.forEach((p) => ball(ctx, ...p)));
  scratch(ctx, pal.ink, 0.8 * seen, eye, () => spots.forEach((p) => ball(ctx, ...p)));
  scratch(ctx, pal.ink, 0.8 * eye.see(size, 5, 10), eye, () => {
    for (const [x, y, r] of spots) for (const k of [0.4, 0.6, 0.8]) {
      ctx.moveTo(x + k * r * Math.cos(-0.5), y + k * r * Math.sin(-0.5));
      ctx.arc(x, y, k * r, -0.5, 1.9);
    }
  });
}

// Writes along a ring. The letters stand on it, and hang from it in the south.
function around(ctx, text, middle, d, space, eye) {
  const wide = [...text].map((c) => ctx.measureText(c).width + space);
  const down = Math.cos(middle) < -0.2 ? -1 : 1;
  const half = wide.reduce((sum, w) => sum + w, 0) / 2 / d;
  let a = middle - down * half;
  [...text].forEach((c, i) => {
    a += (down * wide[i]) / 2 / d;
    const [x, y] = spoke(a, d);
    if (eye.near(x, y, 4)) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(down > 0 ? a : a + Math.PI);
      ctx.fillText(c, 0, 0);
      ctx.restore();
    }
    a += (down * wide[i]) / 2 / d;
  });
}

// Numbers, names and a string of pearls around the ring.
function band(ctx, r, pal, eye) {
  const seen = eye.see(0.05 * r, 5, 9);
  if (!seen) return;
  const [inner, outer, middle] = [0.775 * r, 0.8 * r, 0.732 * r];
  line(ctx, pal.soft, Math.max(eye.px * 0.49, 0.18), 0.9 * seen, () => {
    for (const d of [inner, outer]) ball(ctx, 0, 0, d);
  });
  const string = Array.from({ length: 180 }, (_, i) => [...spoke((i * TAU) / 180, (inner + outer) / 2), i % 5 ? 0.42 : 0.68]);
  gems(ctx, string.filter(([x, y]) => eye.near(x, y, 2)), 0.42, pal, eye, eye.see(0.02 * r, 4, 8));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = seen;
  ctx.font = `${0.056 * r}px Fell Caps`;
  WINDS.forEach((halves, i) => {
    const a = (i * Math.PI) / 4;
    if (halves.length < 2) return around(ctx, halves[0], a, middle, 0.9, eye);
    // A petal lies between the two halves of these names.
    const down = Math.cos(a) < -0.2 ? -1 : 1;
    halves.forEach((text, j) => {
      const half = [...text].reduce((sum, c) => sum + ctx.measureText(c).width + 0.6, 0) / 2 / middle;
      around(ctx, text, a + down * (j ? 1 : -1) * (half + 0.062), middle, 0.6, eye);
    });
  });
  ctx.fillStyle = pal.soft;
  ctx.globalAlpha = eye.see(0.03 * r, 6, 10);
  ctx.font = `${0.028 * r}px Fell`;
  if (ctx.globalAlpha > 0) for (let i = 1; i < 36; i++) if (i % 9) around(ctx, `${i % 18 < 9 ? i % 9 : 9 - (i % 9)}0`, (i * TAU) / 36, 0.682 * r, 0, eye);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
}

// The petal of the north is the middle leaf of a lily.
function lily(ctx, r, pal, eye) {
  const seen = eye.see(0.18 * r, 16, 30);
  if (!seen || !eye.near(0, -0.86 * r, 0.16 * r)) return;
  const u = 0.01 * r;
  const at = (p, q) => [p * u, -(80 + q) * u];
  const side = (s) => {
    const p = (...l) => at(s * l[0], l[1]);
    go(ctx, p(2.3, 1.4));
    ctx.bezierCurveTo(...p(2, 6.5), ...p(4.4, 12.9), ...p(8.8, 12.7));
    ctx.bezierCurveTo(...p(12.6, 12.5), ...p(13.4, 8), ...p(11.4, 5));
    ctx.bezierCurveTo(...p(11, 4.4), ...p(10.2, 4.8), ...p(10.4, 5.5));
    ctx.bezierCurveTo(...p(11, 7.8), ...p(9.6, 9), ...p(8.2, 8.4));
    ctx.bezierCurveTo(...p(6, 7.4), ...p(5, 4.6), ...p(4.9, 1.4));
    ctx.closePath();
  };
  const foot = (s) => {
    const p = (...l) => at(s * l[0], l[1]);
    go(ctx, p(0.7, -0.6));
    ctx.bezierCurveTo(...p(1, -2.6), ...p(3, -3.8), ...p(5.4, -3.6));
    ctx.bezierCurveTo(...p(7, -3.4), ...p(7, -1.8), ...p(5.9, -1.7));
    ctx.bezierCurveTo(...p(4.8, -1.6), ...p(4, -1.8), ...p(3.4, -0.6));
    ctx.closePath();
  };
  for (const s of [-1, 1]) {
    ink(ctx, s < 0 ? pal.card : pal.red, seen, () => {
      side(s);
      foot(s);
    });
    line(ctx, pal.ink, fine(0.5, eye), seen, () => {
      side(s);
      foot(s);
    });
  }
  const clasp = () => ctx.roundRect(-5.8 * u, -81.5 * u, 11.6 * u, 2 * u, u);
  ink(ctx, pal.card, seen, clasp);
  line(ctx, pal.ink, fine(0.5, eye), seen, clasp);
  const near = eye.see(0.02 * r, 9, 18);
  scratch(ctx, pal.ink, 0.8 * near, eye, () => {
    for (const s of [-1, 1]) {
      const p = (...l) => at(s * l[0], l[1]);
      for (const k of [0.2, 0.4, 0.6, 0.8]) {
        go(ctx, p(mix(2.3, 4.9, k), 1.6));
        ctx.bezierCurveTo(...p(mix(2, 5, k), mix(6.5, 4.6, k)), ...p(mix(4.4, 6, k), mix(12.9, 7.4, k)), ...p(mix(8.8, 8.4, k), mix(12.7, 8.6, k)));
        if (k > 0.5) ctx.bezierCurveTo(...p(mix(12.6, 9.6, k), mix(12.5, 9, k)), ...p(mix(13.4, 10.9, k), mix(8, 7.6, k)), ...p(mix(11.4, 10.5, k), 6.6));
      }
      for (let i = 0; i < 7; i++) dash(ctx, p(0.8 * i, -0.3), p(0.8 * i, 1.2));
    }
  });
}

// The other tips: a cross in the east, where the sun rises, and pearls.
function tips(ctx, r, pal, eye) {
  const seen = eye.see(0.05 * r, 6, 12);
  const u = 0.01 * r;
  if (!seen) return;
  if (eye.near(1.055 * r, 0, 0.06 * r)) {
    const x = 1.055 * r;
    const cross = () => {
      for (let i = 0; i < 4; i++) {
        const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i];
        const at = (p, q) => [x + (p * c - q * s) * u, (p * s + q * c) * u];
        go(ctx, at(0.5, -0.5));
        bow(ctx, at(2, -0.6), at(4, -1.9));
        bow(ctx, at(3.5, 0), at(4, 1.9));
        bow(ctx, at(2, 0.6), at(0.5, 0.5));
      }
    };
    ink(ctx, pal.red, seen, cross);
    scratch(ctx, pal.ink, seen, eye, cross);
  }
  const pearls = () => {
    for (const a of [Math.PI, 1.5 * Math.PI]) for (const [d, side, size] of [[1.022, 0, 1.3], [1.05, 0, 0.8], [1.015, 1, 0.6], [1.015, -1, 0.6]]) {
      const [px, py] = spoke(a, d * r);
      ball(ctx, px + side * 2.3 * u * Math.cos(a), py + side * 2.3 * u * Math.sin(a), size * u);
    }
  };
  ink(ctx, pal.card, seen, pearls);
  scratch(ctx, pal.ink, seen, eye, pearls);
}

// In the middle day and night share one face.
function heart(ctx, r, pal, eye) {
  const seen = eye.see(0.2 * r, 18, 34);
  if (!seen || !eye.near(0, 0, 0.12 * r)) return;
  const u = 0.01 * r;
  const near = eye.see(0.02 * r, 4, 9);
  // By moonlight the moon and its stars shine.
  const [moon, light] = pal.paint === 'screen' ? [pal.river, pal.ink] : [pal.card, pal.card];
  const half = (d, side) => ctx.arc(0, 0, d * u, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : 1.5 * Math.PI);
  ink(ctx, pal.card, seen, () => ball(ctx, 0, 0, 10.4 * u));
  line(ctx, pal.ink, fine(0.9, eye), seen, () => ball(ctx, 0, 0, 10.4 * u));
  ink(ctx, black(pal), seen, () => half(8.6, -1));
  ink(ctx, pal.red, seen, () => rays(ctx, u));
  ink(ctx, light, near, () => stars(ctx, u));
  ink(ctx, moon, seen, () => half(5.6, -1));
  ink(ctx, pal.card, seen, () => half(3.9, 1));
  scratch(ctx, pal.ink, seen, eye, () => {
    half(3.9, 1);
    ctx.moveTo(0, 5.6 * u);
    half(5.6, -1);
    ball(ctx, 0, 0, 8.6 * u);
    dash(ctx, [0, -5.6 * u], [0, -1.6 * u]);
  });
  face(ctx, u, pal, eye, near);
}

// Every other ray of the sun is a flame.
function rays(ctx, u) {
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) * Math.PI) / 9;
    const [from, tip, to] = [spoke(a - 0.15, 4.2 * u), spoke(a, (i % 2 ? 7 : 8.1) * u), spoke(a + 0.15, 4.2 * u)];
    if (i % 2) {
      go(ctx, from);
      bow(ctx, spoke(a - 0.2, 5.8 * u), tip);
      bow(ctx, spoke(a - 0.02, 5.8 * u), to);
    } else trace(ctx, [...from, ...tip, ...to]);
    ctx.closePath();
  }
}

function stars(ctx, u) {
  for (const [a, d, size] of [[-0.35, 7.3, 0.5], [-0.9, 7, 0.36], [-1.45, 7.5, 0.55], [-2.05, 6.9, 0.36], [-2.6, 7.4, 0.5]]) {
    const [x, y] = spoke(a, d * u);
    close(ctx, Array.from({ length: 10 }, (_, i) => spoke((i * TAU) / 10, (i % 2 ? 0.42 : 1) * size * u)).flatMap(([p, q]) => [x + p, y + q]));
  }
}

// The moon sleeps while the sun is awake.
function face(ctx, u, pal, eye, seen) {
  const at = (p, q) => [p * u, q * u];
  line(ctx, pal.ink, 0.16, seen, () => {
    go(ctx, at(0, -1.7));
    ctx.bezierCurveTo(...at(-0.1, 0), ...at(-0.75, 0.55), ...at(-0.1, 0.8));
    go(ctx, at(-1.35, 1.9));
    bow(ctx, at(0, 2.9), at(1.4, 1.75));
    go(ctx, at(-0.55, 2.75));
    bow(ctx, at(0, 3), at(0.55, 2.7));
    go(ctx, at(-2.6, -0.9));
    bow(ctx, at(-1.7, -0.1), at(-0.8, -0.95));
    go(ctx, at(0.75, -1));
    bow(ctx, at(1.6, -1.75), at(2.45, -1));
    bow(ctx, at(1.6, -0.45), at(0.75, -1));
    for (const s of [-1, 1]) {
      go(ctx, at(s * 0.6, -1.9));
      bow(ctx, at(s * 1.7, -2.7), at(s * 2.7, -1.8));
    }
  });
  ink(ctx, pal.ink, seen, () => ball(ctx, 1.6 * u, -1.02 * u, 0.36 * u));
  // Lashes, and shade on both cheeks.
  scratch(ctx, pal.ink, 0.7 * seen, eye, () => {
    for (let i = 0; i < 6; i++) {
      const low = 0.1 * Math.min(i, 5 - i);
      dash(ctx, at(-2.4 + 0.27 * i, low - 0.72), at(-2.55 + 0.27 * i, low - 0.3));
      go(ctx, spoke(-1.2 - 0.17 * i, 5.4 * u));
      bow(ctx, spoke(-1.3 - 0.17 * i, 4.6 * u), spoke(-1.5 - 0.17 * i, 3.9 * u));
      dash(ctx, spoke(2 + 0.16 * i, 3.7 * u), spoke(2.1 + 0.16 * i, 2.9 * u));
    }
  });
}

// Every side runs from corner to corner of the inner line. `at` tells where a
// spot is by the way along it and by how far from the edge of the sheet it is.
// There are 200 degrees across and 60 down, so they are not as long on all.
const EDGE = 29;
const [ACROSS, DOWN] = [WIDE - 2 * EDGE, HIGH - 2 * EDGE];
const SIDES = [
  { long: ACROSS, bars: 40, first: 0, degree: ACROSS / 200, at: (u, v) => [EDGE + u, v] },
  { long: ACROSS, bars: 40, first: 1, degree: ACROSS / 200, at: (u, v) => [EDGE + u, HIGH - v] },
  { long: DOWN, bars: 25, first: 0, degree: DOWN / 60, at: (u, v) => [v, EDGE + u] },
  { long: DOWN, bars: 25, first: 1, degree: DOWN / 60, at: (u, v) => [WIDE - v, EDGE + u] },
];

// The part of a side that is being drawn, if any of it is, and a bit more, or
// things would be cut off there. The outer lines begin before the inner one does.
function stretch({ long, at }, { box }) {
  if (!box) return [-EDGE, long + EDGE];
  const [[ax, ay], [bx, by]] = [at(-EDGE, 0), at(long + EDGE, 45)];
  if (box.left > Math.max(ax, bx) || box.right < Math.min(ax, bx) || box.top > Math.max(ay, by) || box.low < Math.min(ay, by)) return null;
  const [low, high] = long === ACROSS ? [box.left, box.right] : [box.top, box.low];
  return [Math.max(0, low - 1) - EDGE, Math.min(long + 2 * EDGE, high + 1) - EDGE];
}

// Three lines around the sheet, with a scale between them.
export function frame(ctx, pal, eye) {
  ctx.strokeStyle = pal.ink;
  for (const [inset, w] of [[14, 2.2], [19, 0.7], [29, 0.7]]) {
    ctx.lineWidth = w;
    ctx.strokeRect(inset, inset, WIDE - 2 * inset, HIGH - 2 * inset);
  }
  const grown = clamp((eye.zoom - 1.4) / 1.2);
  for (const side of SIDES) {
    const near = stretch(side, eye);
    if (!near) continue;
    const { long, bars, first, at } = side;
    const w = long / bars;
    ctx.fillStyle = pal.ink;
    for (let i = first; i < bars; i += 2) {
      const [[ax, ay], [bx, by]] = [at(i * w, 21.5), at((i + 1) * w, 26.5)];
      ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
    }
    if (!grown) continue;
    scale(ctx, side, near, pal, eye, grown);
    rope(ctx, side, near, pal, eye);
    pearls(ctx, side, near, pal, eye);
    vine(ctx, side, near, pal, eye);
    for (let i = 0; i < bars; i++) if ((i + 1) * w > near[0] && i * w < near[1]) pattern(ctx, i, i % 2 === first, (u, v) => at(i * w + u, 24 + v), w, pal, eye);
  }
}

// Degrees, minutes, and a number at every degree that has no large one yet.
function scale(ctx, { long, degree, at }, [from, to], pal, eye, grown) {
  for (const [parts, high] of [[1, 1.9], [2, 1.5], [6, 1.15], [12, 0.8], [60, 0.5]]) {
    const step = degree / parts;
    scratch(ctx, pal.ink, Math.min(grown, eye.see(step, 3, 5.5)), eye, () => {
      for (let i = Math.max(0, Math.floor(from / step)); i * step <= Math.min(long, to); i++) dash(ctx, at(i * step, 28.7), at(i * step, 28.7 - high));
    });
  }
  const small = eye.see(2.4, 7, 12);
  if (!small) return;
  const across = long === ACROSS;
  ctx.fillStyle = pal.soft;
  ctx.globalAlpha = small;
  ctx.font = '2.5px Fell';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // The corners have no room for them.
  for (let i = Math.ceil(Math.max(33, from - 3) / degree); i * degree < Math.min(long - 33, to + 3); i++) {
    if (i % (across ? 10 : 5)) ctx.fillText(across ? Math.abs(i - 100) : 80 - i, ...at(i * degree, across ? 31.6 : 32));
  }
  ctx.globalAlpha = 1;
}

// The heavy line turns out to be a rope, with fibers in its strands.
function rope(ctx, { long, at }, [from, to], pal, eye) {
  for (const [k, much, far] of [[0, 0.95, 7], [0.32, 0.4, 16], [0.68, 0.4, 16], [0.5, 0.35, 30], [0.16, 0.3, 40], [0.84, 0.3, 40]]) scratch(ctx, pal.card, much * eye.see(2.2, far, far * 1.7), eye, () => {
    for (let u = Math.max(-14, Math.floor(from) - 1); u < Math.min(long + 13, to + 1); u++) {
      go(ctx, at(u + k - 0.65, 13));
      ctx.bezierCurveTo(...at(u + k + 0.4, 13.1), ...at(u + k - 0.4, 14.9), ...at(u + k + 0.65, 15));
    }
  });
}

// And the thin ones are strings of pearls.
function pearls(ctx, { long, at }, [from, to], pal, eye) {
  ink(ctx, pal.card, eye.see(0.7, 7, 13), () => {
    // On the inner line they stop at the fans in the corners.
    for (const [v, start] of [[19, -10], [29, 31.5]]) {
      for (let i = Math.ceil(Math.max(start, from) * 2); i <= 2 * Math.min(long - start, to); i++) ball(ctx, ...at(i / 2, v), i % 5 ? 0.11 : 0.19);
    }
  });
}

// A vine grows between the outer lines, with leaves in every bend.
function vine(ctx, { long, at }, [from, to], pal, eye) {
  const seen = eye.see(3.4, 12, 24);
  if (!seen) return;
  const step = long / (2 * Math.round(long / 9.8)); // from bend to bend
  const stem = (u) => 16.88 + 0.85 * Math.sin((u / step) * Math.PI);
  const first = Math.max(-2, Math.floor(from / step) - 1);
  const last = Math.min(Math.round(long / step) + 2, Math.ceil(to / step) + 1);
  if (last <= first) return;
  line(ctx, pal.ink, Math.max(eye.px * 0.49, 0.13), seen, () => {
    flow(ctx, Array.from({ length: 8 * (last - first) + 1 }, (_, i) => at((first + i / 8) * step, stem((first + i / 8) * step))));
  });
  const [leaves, curls, berries] = [[], [], []];
  for (let i = first; i < last; i++) {
    const up = i % 2 ? -1 : 1;
    // Everything in a bend grows from one spot into the hollow of the stem.
    const [u, v] = [(i + 0.12) * step, stem((i + 0.12) * step)];
    const put = (p, q) => at(u + p, v - up * q);
    leaves.push([put(0, 0), put(1.9, 1.35), 0.34], [put(0.75, 0.62), put(1.05, 1.75), 0.36], [put(0.95, 0.7), put(2.75, 0.75), 0.3]);
    curls.push([at((i + 0.55) * step, stem((i + 0.55) * step)), put(2.7, -0.6), put(3.6, 0.1), put(3.35, 0.95), put(2.75, 0.62), put(3, 0.25)]);
    berries.push(put(2.1, -0.42), put(2.55, -0.05));
  }
  const near = eye.see(1, 5, 10);
  ink(ctx, pal.card, near, () => leaves.forEach((l) => leaf(ctx, ...l)));
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const l of leaves) veined(ctx, ...l, eye);
    curls.forEach((c) => flow(ctx, c));
  });
  ink(ctx, pal.red, near, () => berries.forEach((b) => ball(ctx, ...b, 0.2)));
}

// Fine lines that swing around each other.
function waves(ctx, at, long, pal, eye, seen, dark) {
  const color = dark ? pal.card : pal.ink;
  const turns = 6;
  const height = (u) => 2.05 * Math.min(1, 9 * u, 9 * (1 - u));
  const lines = [[0, 2], [0.5, 2], [0.25, 3.4], [0.75, 3.4], [0.125, 7], [0.375, 7], [0.625, 7], [0.875, 7]];
  for (const [phase, far] of lines) scratch(ctx, color, 0.85 * seen * eye.see(0.8, far, far * 1.6), eye, () => {
    flow(ctx, Array.from({ length: turns * 12 + 1 }, (_, i) => {
      const u = i / (turns * 12);
      return at(u * long, height(u) * Math.sin((u * turns + phase) * TAU) * (0.62 + 0.38 * Math.cos((u * 3 + phase) * TAU)));
    }));
  });
}

// Rings, each linked with the next, and a pearl in every link.
function rings(ctx, at, long, pal, eye, seen, dark) {
  const color = dark ? pal.card : pal.ink;
  const n = 24;
  const step = long / n;
  const each = (many, much, draw) => scratch(ctx, color, much, eye, () => {
    for (let i = 1; i < many; i++) draw(...at(i * step, 0), i);
  });
  each(n, 0.9 * seen, (x, y) => ball(ctx, x, y, 2.02));
  each(n, 0.9 * eye.see(step, 16, 28), (x, y) => ball(ctx, x, y, 1.72));
  each(n, 0.6 * eye.see(step, 30, 46), (x, y) => ball(ctx, x, y, 1.2));
  ink(ctx, color, 0.9 * eye.see(step, 8, 14), () => {
    for (let i = 1; i < n - 1; i++) ball(ctx, ...at((i + 0.5) * step, 0), 0.24);
  });
}

// A plait of three.
function plait(ctx, at, long, pal, eye, seen) {
  const turns = 5;
  const phase = (u, k) => (u / long) * turns * TAU + (k * TAU) / 3;
  weave(ctx, { cords: 3, spot: (u, k) => at(u, 1.55 * Math.sin(phase(u, k))), over: (u, k) => Math.sin(2 * phase(u, k)), from: 0.6, to: long - 0.6, steps: turns * 24 }, 0.78, pal, eye, seen);
  for (const end of [0.6, long - 0.6]) cuff(ctx, at(end - 0.28, -2.1), at(end + 0.28, 2.1), pal, eye, seen);
}

// Holds the ends of a plait.
function cuff(ctx, a, b, pal, eye, seen) {
  const box = () => ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  ink(ctx, pal.card, seen, box);
  scratch(ctx, pal.ink, seen, eye, () => {
    box();
    const flat = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
    for (let i = 1; i < 9; i++) {
      const [x, y] = [mix(a[0], b[0], i / 9), mix(a[1], b[1], i / 9)];
      dash(ctx, flat ? [x, a[1]] : [a[0], y], flat ? [x, b[1]] : [b[0], y]);
    }
  });
}

// A twig of laurel with its berries.
function laurel(ctx, at, long, pal, eye, seen, dark) {
  const color = dark ? pal.card : pal.ink;
  const n = 18;
  const step = (long - 4) / n;
  const leaves = [[at(long - 2.4, 0), at(long - 0.6, 0), 0.3]];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) leaves.push([at(2 + i * step, 0), at(2 + (i + 1.15) * step, s * 1.75), 0.3]);
  ink(ctx, pal.card, (dark ? 0.92 : 0.7) * seen, () => leaves.forEach((l) => leaf(ctx, ...l)));
  scratch(ctx, pal.ink, seen, eye, () => leaves.forEach((l) => veined(ctx, ...l, eye)));
  scratch(ctx, color, seen, eye, () => dash(ctx, at(0.8, 0), at(long - 2.4, 0)));
  ink(ctx, color, eye.see(step, 7, 13), () => {
    for (let i = 1; i < n; i++) for (const s of [-1, 1]) ball(ctx, ...at(2 + (i + 0.1) * step, s * 1.15), 0.22);
  });
}

// Each bar is engraved in its own way: light lines on a dark one, and dark lines
// on a light one.
const KINDS = [waves, laurel, rings, plait];
function pattern(ctx, i, dark, at, long, pal, eye) {
  const seen = eye.see(5, 15, 30);
  if (!seen) return;
  const color = dark ? pal.card : pal.ink;
  const inset = dark ? 0.3 : 0;
  scratch(ctx, color, 0.9 * seen, eye, () => {
    close(ctx, [...at(inset, inset - 2.5), ...at(long - inset, inset - 2.5), ...at(long - inset, 2.5 - inset), ...at(inset, 2.5 - inset)]);
  });
  KINDS[(i + (i >> 2)) % 4](ctx, at, long, pal, eye, seen, dark);
}

const CORNERS = [[EDGE, EDGE, 1, 1], [WIDE - EDGE, EDGE, -1, 1], [EDGE, HIGH - EDGE, 1, -1], [WIDE - EDGE, HIGH - EDGE, -1, -1]];

// A knot in each corner, and the degrees along the edges.
export function trimmings(ctx, pal, eye) {
  CORNERS.forEach(([cx, cy, sx, sy], i) => {
    if (!eye.near(cx, cy, 32)) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    // No waves come in here. From afar there are none yet.
    ink(ctx, pal.sheet, clamp(eye.zoom - 3), () => {
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 30, 0, Math.PI / 2);
    });
    ctx.strokeStyle = pal.ink;
    for (const [r, w] of [[30, 1.3], [25.5, 0.6], [12, 0.6]]) {
      ctx.lineWidth = fine(w, eye);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI / 2);
      ctx.stroke();
    }
    ctx.lineWidth = fine(0.9, eye);
    ctx.beginPath();
    for (let j = 0; j < 4; j++) {
      const [a, b] = [(j / 4) * (Math.PI / 2), ((j + 1) / 4) * (Math.PI / 2)];
      const m = (a + b) / 2;
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.quadraticCurveTo(Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(m) * 24.5, Math.sin(m) * 24.5);
      ctx.quadraticCurveTo(Math.cos(b) * 21, Math.sin(b) * 21, Math.cos(b) * 12, Math.sin(b) * 12);
    }
    ctx.stroke();
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 7, 0, Math.PI / 2);
    ctx.fill();
    fan(ctx, sx, sy, pal, Object.assign(new Eye(eye.k), eye, { box: null }));
    ctx.restore();
    const beads = Array.from({ length: 8 }, (_, j) => round(((j + 0.5) * QUARTER) / 8, 9.5));
    gems(ctx, beads.map(([p, q]) => [cx + sx * p, cy + sy * q, 0.82]), 0.82, pal, eye, eye.see(1.6, 5, 10));
    knot(ctx, cx - sx * 5, cy - sy * 5, pal, eye);
    flower(ctx, cx - sx * 12.1, cy - sy * 12.1, pal, eye);
    beast(ctx, BEASTS[i], cx + sx * 2.75, cy + sy * 2.75, pal, eye);
  });
  ctx.fillStyle = pal.soft;
  ctx.font = '9.5px Fell';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 1; i < 20; i++) {
    const x = 29 + (i * (WIDE - 58)) / 20;
    ctx.fillText(`${Math.abs(i - 10) * 10}°`, x, 37);
    ctx.fillText(`${Math.abs(i - 10) * 10}°`, x, HIGH - 36);
  }
  for (let i = 1; i < 12; i++) {
    const y = 29 + (i * (HIGH - 58)) / 12;
    ctx.fillText(`${80 - i * 5}°`, 41, y);
    ctx.fillText(`${80 - i * 5}°`, WIDE - 41, y);
  }
}

// The fan in a corner, drawn as if it were the first one: a plait along its rim,
// veins in its leaves, and dark lines behind them.
const round = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
const QUARTER = Math.PI / 2;
function fan(ctx, sx, sy, pal, eye) {
  const seen = eye.see(3.4, 9, 18);
  if (seen) {
    const turns = 7;
    const phase = (u, k) => u * turns * TAU + (k * TAU) / 3;
    weave(ctx, { cords: 3, spot: (u, k) => round(u * QUARTER, 27.6 + 1.12 * Math.sin(phase(u, k))), over: (u, k) => Math.sin(2 * phase(u, k)), from: 0.02, to: 0.98, steps: turns * 22 }, 0.68, pal, eye, seen);
    cuff(ctx, [26.1, 0.35], [29.1, 0.95], pal, eye, seen);
    cuff(ctx, [0.35, 26.1], [0.95, 29.1], pal, eye, seen);
  }
  const veins = eye.see(4, 10, 20);
  // The light comes from the upper left in every corner.
  if (veins) for (let i = 0; i < 4; i++) blade(ctx, i, (m) => sx * Math.sin(m) > sy * Math.cos(m), pal, eye, veins);
  behind(ctx, pal, eye);
  scratch(ctx, pal.ink, eye.see(1.6, 5, 10), eye, () => {
    for (const d of [7, 7.9, 11.1]) {
      ctx.moveTo(d, 0);
      ctx.arc(0, 0, d, 0, QUARTER);
    }
  });
}

// Where the edge of a leaf in the fan is. It runs from the foot at one angle to
// the tip at another.
const rim = (a, m, t) => [0, 1].map((i) => (1 - t) ** 2 * round(a, 12)[i] + 2 * t * (1 - t) * round(a, 21)[i] + t * t * round(m, 24.5)[i]);

// Veins in one of its leaves. Half of it is in the shade.
function blade(ctx, i, turned, pal, eye, seen) {
  const [a, b] = [(i * QUARTER) / 4, ((i + 1) * QUARTER) / 4];
  const m = (a + b) / 2;
  scratch(ctx, pal.ink, 0.85 * seen, eye, () => {
    dash(ctx, round(m, 12.4), round(m, 23.6));
    for (let t = 0.1; t < 0.8; t += 0.1) for (const s of [a, b]) {
      const [p, q] = [round(m, mix(12.8, 22, t)), rim(s, m, t + 0.12)];
      go(ctx, p);
      bow(ctx, [mix(p[0], q[0], 0.6) + 0.25 * Math.cos(m), mix(p[1], q[1], 0.6) + 0.25 * Math.sin(m)], [mix(p[0], q[0], 0.88), mix(p[1], q[1], 0.88)]);
    }
    comb(12.6, 23, 2.6, eye, (d, fresh) => {
      const [p, q] = [rim(turned(m) ? a : b, m, clamp((d - 12) / 12.5)), round(m, d)];
      const k = 0.1 + 0.7 * (0.35 + 0.65 * speck(d, i)) * fresh;
      dash(ctx, [mix(p[0], q[0], 0.1), mix(p[1], q[1], 0.1)], [mix(p[0], q[0], k), mix(p[1], q[1], k)]);
    });
  });
}

// What is behind the leaves is dark.
function behind(ctx, pal, eye) {
  const step = eye.gap(2.6) / 13;
  scratch(ctx, pal.ink, 0.9 * eye.see(3, 10, 20), eye, () => {
    for (let i = 0; i < 5; i++) {
      const a = (i * QUARTER) / 4;
      for (let t = Math.ceil(0.42 / step) * step; t < 0.97; t += step) dash(ctx, i ? rim(a, a - QUARTER / 8, t) : [12 + 13 * t, 0], i < 4 ? rim(a, a + QUARTER / 8, t) : [0, 12 + 13 * t]);
    }
  });
}

// A star of `points` that is one cord without an end.
const endless = (x, y, points, size, swing) => ({
  spot: (t) => {
    const d = size + swing * Math.cos((points * t) / 3);
    return [x + Math.cos(t) * d, y + Math.sin(t) * d];
  },
  over: (t) => Math.sin((points * t) / 3),
  to: 3 * TAU,
  steps: points * 33,
  closed: true,
});

// Where two sides of the frame meet there is a knot.
function knot(ctx, x, y, pal, eye) {
  const seen = eye.see(8, 18, 36);
  if (!seen || !eye.near(x, y, 6)) return;
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const k of [4.5, 4.25]) ctx.rect(x - k, y - k, 2 * k, 2 * k);
  });
  weave(ctx, endless(x, y, 8, 2.75, 1.35), 0.62, pal, eye, seen);
  ink(ctx, pal.red, seen, () => {
    for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ball(ctx, x + 3.75 * p, y + 3.75 * q, 0.32);
    ball(ctx, x, y, 0.55);
  });
}

// A flower where the vines meet.
function flower(ctx, x, y, pal, eye) {
  const seen = eye.see(3.4, 12, 24);
  if (!seen || !eye.near(x, y, 2)) return;
  const petals = Array.from({ length: 8 }, (_, i) => {
    const [p, q] = round((i * TAU) / 8, 1);
    return [[x + 0.4 * p, y + 0.4 * q], [x + 1.55 * p, y + 1.55 * q], 0.4];
  });
  ink(ctx, pal.card, seen, () => petals.forEach((p) => leaf(ctx, ...p)));
  scratch(ctx, pal.ink, seen, eye, () => {
    petals.forEach((p) => veined(ctx, ...p, eye));
    ball(ctx, x, y, 0.42);
  });
  ink(ctx, pal.red, seen, () => ball(ctx, x, y, 0.34));
}

// An owl, a snail, a hare and a fish: the points of their shapes, lines and dots
// on them, and where they have feathers or fur, and how much. A dot is filled if
// it ends in a 1.
const BEASTS = [
  { shape: [-1.6, -2.15, -0.95, -1.6, 0, -1.65, 0.95, -1.6, 1.6, -2.15, 1.7, -0.7, 1.75, 0.6, 1, 1.75, 0, 2.05, -1, 1.75, -1.75, 0.6, -1.7, -0.7],
    lines: [
      [-1.5, -0.35, -1.15, 0.7, -0.75, 1.75], [1.5, -0.35, 1.15, 0.7, 0.75, 1.75], [-1.5, 0.3, -1.3, 0.9, -0.95, 1.6], [1.5, 0.3, 1.3, 0.9, 0.95, 1.6],
      [-0.13, -0.55, 0, -0.12, 0.13, -0.55, -0.13, -0.55], [-0.6, 1.9, -0.65, 2.3], [-0.4, 1.95, -0.4, 2.35], [0.6, 1.9, 0.65, 2.3],
      [0.4, 1.95, 0.4, 2.35], [-1.35, -1.75, -0.7, -1.4, 0, -1.05, 0.7, -1.4, 1.35, -1.75],
    ],
    dots: [[-0.62, -0.8, 0.52, 0], [0.62, -0.8, 0.52, 0], [-0.62, -0.8, 0.38, 0], [0.62, -0.8, 0.38, 0], [-0.57, -0.8, 0.22, 1], [0.57, -0.8, 0.22, 1]],
    fur: [0, 0.85, 0.7, 0.85, 26, 1.57] },
  { shape: [-2.5, 1.6, -2.65, 0.9, -2.05, 0.5, -1.8, -0.5, -1.35, -0.65, -1.2, 0.3, -0.6, 0.9, 1.6, 0.9, 2.8, 1.75, 1.8, 1.85, -1.6, 1.85],
    lines: [[-1.75, -0.4, -2, -0.9, -2.15, -1.25], [-1.45, -0.5, -1.3, -1, -1.25, -1.4], [-1.6, 1.4, 0, 1.55, 2, 1.55], [-2.2, 1.1, -2, 1.2, -1.8, 1.1]],
    dots: [[-2.18, -1.32, 0.12, 1], [-1.24, -1.48, 0.12, 1]],
    shell: [0.45, -0.2, 1.6] },
  { shape: [-1.7, 1.9, -1.9, 1.2, -1.2, 0.2, -0.3, -0.1, 0.2, -0.6, 0, -1.5, 0.15, -2.4, 0.5, -1.7, 0.7, -2.4, 0.95, -1.6, 0.9, -0.95, 1.5, -0.6, 1.8, -0.15, 1.4, 0.2, 0.9, 0.3, 1.1, 1, 1.5, 1.9, 0.6, 1.9, 0.3, 1.4, -0.2, 1.9],
    lines: [
      [-1.1, 1.75, -0.9, 0.9, -0.2, 0.7, 0.1, 1.3], [0.3, -1.6, 0.35, -2.1], [0.75, -1.6, 0.75, -2.1], [1.55, -0.15, 2.1, -0.3], [1.55, -0.1, 2.1, 0],
      [1.55, -0.05, 2, 0.25],
    ],
    dots: [[1, -0.5, 0.15, 1]],
    tail: [-1.8, 1.25, 0.36],
    fur: [-0.5, 0.75, 0.85, 0.6, 30, 2.4] },
  { shape: [-2.3, 0, -1.5, -0.95, -0.6, -1.15, -0.3, -1.95, 0.95, -1.75, 0.65, -0.85, 1.1, -0.6, 2.35, -1.3, 1.95, 0, 2.35, 1.3, 1.1, 0.6, 0, 1.25, -1.4, 0.95],
    lines: [
      [-1.2, -0.8, -0.85, 0, -1.2, 0.8], [-0.5, -0.85, -0.2, -0.42, -0.5, 0, -0.2, 0.42, -0.5, 0.85],
      [-0.2, -0.85, 0.1, -0.42, -0.2, 0, 0.1, 0.42, -0.2, 0.85], [0.1, -0.75, 0.4, -0.35, 0.1, 0, 0.4, 0.35, 0.1, 0.75],
      [0.4, -0.55, 0.65, -0.3, 0.4, 0, 0.65, 0.3, 0.4, 0.55], [0.75, -0.35, 0.9, 0, 0.75, 0.35], [1.4, -0.35, 2.1, -0.9], [1.4, -0.15, 1.95, -0.4],
      [1.4, 0, 1.9, 0], [1.4, 0.15, 1.95, 0.4], [1.4, 0.35, 2.1, 0.9], [-0.55, -1.05, 0, -1, 0.6, -0.8], [-0.15, -1.1, 0, -1.6],
      [0.15, -1, 0.35, -1.55], [0.4, -0.95, 0.6, -1.45], [-2.1, 0.15, -1.85, 0.2, -1.7, 0.1],
    ],
    dots: [[-1.6, -0.28, 0.2, 1], [-1.6, -0.28, 0.32, 0]] },
];

// Each corner has its beast.
function beast(ctx, { shape, lines, dots, tail, shell, fur }, x, y, pal, eye) {
  const seen = eye.see(4, 11, 22);
  if (!seen || !eye.near(x, y, 4)) return;
  const pairs = (l) => Array.from({ length: l.length / 2 }, (_, i) => [x + l[2 * i], y + l[2 * i + 1]]);
  const corners = pairs(shape);
  const half = (i) => {
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const body = () => {
    go(ctx, half(corners.length - 1));
    corners.forEach((p, i) => bow(ctx, p, half(i)));
    ctx.closePath();
  };
  const cut = (draw) => {
    ink(ctx, pal.card, seen, draw);
    scratch(ctx, pal.ink, seen, eye, draw);
  };
  if (tail) cut(() => ball(ctx, x + tail[0], y + tail[1], tail[2]));
  cut(body);
  if (shell) {
    const [u, v, r] = shell;
    cut(() => ball(ctx, x + u, y + v, r));
    scratch(ctx, pal.ink, seen, eye, () => {
      const turn = (i) => {
        const [p, q] = round(2.2 + i * 0.42, 0.98 * r * (1 - i / 38));
        return [x + u + p, y + v + q];
      };
      flow(ctx, Array.from({ length: 36 }, (_, i) => turn(i)));
      // Stripes from one turn of the shell towards the next.
      if (eye.see(r, 24, 25)) for (let i = 0; i < 20; i += 0.5) dash(ctx, turn(i), turn(i + 14.96).map((c, j) => mix(turn(i)[j], c, 0.45)));
    });
  }
  scratch(ctx, pal.ink, seen, eye, () => {
    for (const l of lines) flow(ctx, pairs(l));
    for (const [u, v, r, full] of dots) if (!full) ball(ctx, x + u, y + v, r);
  });
  ink(ctx, pal.ink, seen, () => {
    for (const [u, v, r, full] of dots) if (full) ball(ctx, x + u, y + v, r);
  });
  if (!fur) return;
  const [u, v, ru, rv, many, angle] = fur;
  scratch(ctx, pal.ink, 0.8 * eye.see(0.2, 2.5, 5), eye, () => {
    for (let i = 0; i < many; i++) {
      const [p, q] = round(i * 2.4, Math.sqrt((i + 0.5) / many));
      const [a, b] = round(angle + 0.8 * (speck(i, 3) - 0.5), 0.22);
      flow(ctx, [[x + u + p * ru, y + v + q * rv], [x + u + p * ru + 0.6 * a + 0.06, y + v + q * rv + 0.4 * b], [x + u + p * ru + a, y + v + q * rv + b]]);
    }
  });
}

// The words, and what the pen has played around them. That can only be seen
// with an eye, so without one there are just the words.
export function title(ctx, world, pal, made, eye) {
  const [x, y] = [66, 60];
  if (eye?.box && (eye.box.top > 180 + 18 * made.length || eye.box.low < 40)) return;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.soft;
  ctx.font = '19px Fell Italic';
  ctx.fillText('A Map of the Realm of', x + 3, y + 18);
  ctx.fillStyle = pal.red;
  ctx.font = '58px Uncial';
  ctx.fillText(world.name, x, y + 74);
  if (eye) inlay(ctx, world.name, x, y + 74, 58, pal, eye);
  const w = Math.max(270, ctx.measureText(world.name).width);
  ctx.fillStyle = pal.ink;
  stroke(ctx, [x, y + 88, x + w * 0.3, y + 86.5, x + w * 0.7, y + 89, x + w, y + 87], 2, { taper: 0.8, from: 0 });
  dateline(ctx, pal, made);
  const seen = eye ? Math.min(eye.see(9, 16, 30), clamp((eye.zoom - 1.6) / 1.4)) : 0;
  if (!seen) return;
  rule(ctx, x, y + 88, w, pal, eye, seen);
  curl(ctx, x, y + 88, -0.62, pal, seen);
  curl(ctx, x + w, y + 87, 1.5, pal, seen);
  initial(ctx, x, y + 88, pal, eye, seen);
}

// The line under the name: two threads twist in it, a small knot sits halfway,
// and twigs grow to either side of that.
function rule(ctx, x, y, w, pal, eye, seen) {
  const height = (t) => (t < 0.3 ? mix(0, -1.5, t / 0.3) : t < 0.7 ? mix(-1.5, 1, (t - 0.3) / 0.4) : mix(1, -1, (t - 0.7) / 0.3));
  const at = (u, v) => [x + u, y + height(u / w) + v];
  const middle = w / 2;
  scratch(ctx, pal.card, 0.9 * eye.see(2, 9, 18), eye, () => {
    const [from, to] = eye.box ? [Math.max(0.12 * w, eye.box.left - x - 3), Math.min(0.88 * w, eye.box.right - x + 3)] : [0.12 * w, 0.88 * w];
    for (const s of [-1, 1]) {
      const spots = [];
      for (let u = Math.floor(from * 2) / 2; u < to; u += 0.5) spots.push(at(u, s * 0.62 * Math.sin((Math.PI * u) / w) * Math.sin((u * Math.PI) / 3)));
      if (spots.length > 2) flow(ctx, spots);
    }
  });
  for (const s of [-1, 1]) twig(ctx, (u, v) => at(middle + s * u, v), pal, eye, seen);
  const [mx, my] = at(middle, 0);
  if (!eye.near(mx, my, 6)) return;
  ink(ctx, pal.card, seen, () => ball(ctx, mx, my, 4.35));
  scratch(ctx, pal.ink, seen, eye, () => ball(ctx, mx, my, 4.35));
  weave(ctx, endless(mx, my, 7, 2.6, 1.25), 0.6, pal, eye, seen);
  ink(ctx, pal.red, seen, () => ball(ctx, mx, my, 0.6));
}

// Leaves on one half of the line, smaller towards its end.
function twig(ctx, at, pal, eye, seen) {
  const [leaves, stems] = [[], []];
  for (let i = 0; i < 9; i++) {
    const size = 1 - i * 0.075;
    const up = i % 2 ? 1 : -1;
    const put = (u, v) => at(6.5 + i * 5.6 + u * size, up * v * size);
    stems.push([put(0, 0.4), put(1.6, 2.4), put(3.4, 2.9), put(3.9, 1.7), put(3, 1.5)]);
    leaves.push([put(0.5, 0.9), put(-1.7, 3.1), 0.34], [put(2, 2.6), put(3.4, 4.4), 0.34]);
  }
  ink(ctx, pal.card, eye.see(2, 6, 12), () => leaves.forEach((l) => leaf(ctx, ...l)));
  scratch(ctx, pal.ink, 0.9 * seen, eye, () => {
    stems.forEach((l) => flow(ctx, l));
    leaves.forEach((l) => veined(ctx, ...l, eye));
  });
}

// The pen leaves the end of the line in two loops, to the left if `long` is less
// than nothing.
function curl(ctx, x, y, long, pal, seen) {
  const loops = [
    [[-1, 0, 4, -0.4, 9, -3.4, 12.5, -3.2, 13, -0.6, 10.5, 0.4, 9.4, -1.2, 10.6, -2], 0.55],
    [[0, 0.1, 5, 1, 9, 3.6, 15, 3.4, 19, 0.4, 21.5, 0.2, 22, 2, 20.6, 2.4], 0.5],
  ];
  ink(ctx, pal.ink, seen, () => {
    for (const [points, wide] of loops) swell(ctx, smooth(points, 3).map((v, i) => (i % 2 ? y + v : x + long * v)), wide);
  });
}

// Fine lines run down the margin beside the first letter, as in old books.
function initial(ctx, x, y, pal, eye, seen) {
  if (!eye.near(x - 6, y - 34, 48)) return;
  scratch(ctx, pal.red, 0.9 * seen, eye, () => {
    for (const k of [0, 1, 2]) {
      const down = [[x - 3 - k, y - 62 + 2 * k], [x - 4.2 - k, y - 46], [x - 3.3 - k, y - 28], [x - 4.4 - k, y - 13 - k]];
      flow(ctx, [...down, [x - 7.4 - 0.7 * k, y - 7 - 1.4 * k], [x - 10.2 - 0.3 * k, y - 8.6 - k], [x - 9.7 - 0.2 * k, y - 11.4 - 0.6 * k], [x - 8.2, y - 10.8 - 0.4 * k]]);
    }
  });
  scratch(ctx, pal.soft, 0.9 * seen, eye, () => {
    for (let i = 0; i < 8; i++) {
      const v = y - 57 + i * 5.4;
      flow(ctx, [[x - 5, v], [x - 8, v - 1.6], [x - 9.6, v + 0.4], [x - 8.3, v + 1.7], [x - 7.4, v + 0.7]]);
      ball(ctx, x - 10.6, v + 0.6, 0.35);
    }
    // Two of the threads go on above it.
    for (const k of [0, 1]) flow(ctx, [[x - 3 - k, y - 62 + 2 * k], [x - 3 - k, y - 67 - k], [x - 5.6, y - 70.4 - k], [x - 8.4, y - 69], [x - 7.8, y - 66.4], [x - 6.2, y - 67]]);
  });
}

// When the map was made and how much is on it, below the title.
export function dateline(ctx, pal, made) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.soft;
  ctx.font = '15px Fell Italic';
  made.forEach((row, i) => ctx.fillText(row, 69, 167 + i * 18));
}
