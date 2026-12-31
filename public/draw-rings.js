import { NOISE, pane, table } from './glass.js';
import { PULSE, SIDES, SIZE } from './rings.js';
import { ease } from './scene.js';

const KNOTS = 32;

const SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 color;

uniform vec2 screen;      // in pixels
uniform vec2 shift;       // where the middle is, in pixels from the screen's
uniform vec2 middle;      // the point of the wood shown there
uniform float zoom;       // pixels for each unit
uniform float spin, light, clock, oled;
uniform sampler2D bounds; // how far out each ring reaches, by direction
uniform sampler2D rings;  // two cells for each ring
uniform int count;
uniform vec4 knots[${KNOTS}];  // x, y, size, commits
uniform vec4 marks[${KNOTS}];  // color, strength, seed, 1 if healed
uniform int knotCount;
uniform vec4 pulses[4];   // x, y, how far it has come, strength
uniform vec3 paper, ink;
uniform vec3 colors[5];

const float TAU = 6.2831853;
${NOISE}

mat2 turned(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

float reach(int row, float side) {
  int a = int(side) % ${SIDES};
  return mix(texelFetch(bounds, ivec2(a, row), 0).r,
             texelFetch(bounds, ivec2((a + 1) % ${SIDES}, row), 0).r, fract(side));
}

// A fine line at the end of every cell. Lines too fine to draw become a tone.
float hairs(float cell, float wide, float px) {
  float c = fract(cell);
  float line = smoothstep(1.0 - wide - px, 1.0 - wide + px, c) + (1.0 - smoothstep(0.0, px, c)) * 0.5;
  return mix(min(1.0, line), wide, smoothstep(0.3, 0.8, px));
}

// Fibers shine across their length. The light turns, so the shine travels.
float shine(vec2 along, vec2 to, float tight) {
  float c = dot(along, to);
  return pow(max(0.0, 1.0 - c * c), tight);
}

// The colors of wood: early growth is pale, late growth and lines are dark.
// On black it is the lines that glow.
vec3 early(vec3 hue, float k) { return mix(mix(paper, hue, 0.24 + 0.52 * k), hue * (0.035 + 0.05 * k), oled); }
vec3 late(vec3 hue, float k) { return mix(mix(hue, ink, 0.22 + 0.45 * k), hue * (0.75 - 0.25 * k), oled); }

void main() {
  float px = 1.0 / zoom;
  vec2 p = (gl_FragCoord.xy - 0.5 * screen - shift) * px;
  vec2 to = vec2(cos(light), sin(light));
  mat2 back = turned(-spin);
  p = back * p + middle;
  to = back * to;

  // Commits pass through as a swell.
  float swell = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 v = p - pulses[i].xy;
    float d = length(v) + 1e-4;
    float w = pulses[i].w * exp(-pow((d - pulses[i].z) / 15.0, 2.0));
    p -= v / d * w * 2.6;
    swell += w;
  }

  // Nothing grows perfectly round.
  vec2 q = p + 3.4 * (vec2(noise(p * 0.021 + 7.0), noise(p * 0.021 + 31.0)) - 0.5)
             + 0.9 * (vec2(noise(p * 0.11 + 3.0), noise(p * 0.11 + 57.0)) - 0.5);

  // The grain parts around knots.
  int inside = -1;
  float deep = 0.0;
  vec2 from = vec2(0.0);
  for (int i = 0; i < knotCount; i++) {
    float k = knots[i].z;
    if (k < 0.05) continue;
    vec2 v = q - knots[i].xy;
    if (dot(v, v) > 60.0 * k * k) continue; // too far away to feel it
    // A little longer than wide, pointing out from the middle.
    vec2 way = normalize(knots[i].xy + 1e-4);
    vec2 w = vec2(dot(v, way) / 1.28, dot(v, vec2(-way.y, way.x)));
    float bend = atan(w.y, w.x);
    float d = length(w) * (1.0 + 0.045 * sin(bend * 2.0 + float(i)) + 0.03 * sin(bend * 3.0 + float(i) * 2.7)) + 1e-4;
    if (d < k + px && inside < 0) { inside = i; deep = d; from = w; }
    q = knots[i].xy + v * sqrt(max(0.0, 1.0 - k * k / (d * d) * exp(-(d * d - k * k) / (k * k * 9.0))));
  }

  float r = length(q);
  float side = fract(atan(q.y, q.x) / TAU + 1.0) * float(${SIDES});
  float u = side / float(${SIDES});
  float outer = reach(count, side);
  float bark = 2.6 + 1.6 * around(vec2(u * 90.0, 1.0), 90);

  // The table, and the shadow that swings around as the light does.
  vec2 out2 = q / max(r, 1e-3);
  float off = max(0.0, r - outer - bark);
  float away = 0.5 - 0.5 * dot(out2, to);
  vec3 ground = paper * (1.0 - (1.0 - oled) * (0.26 * away * exp(-off / (3.0 + 13.0 * away)) + 0.10 * exp(-off / 2.5)));

  // Most of the screen is bare table, and needs nothing more.
  float tooth = (hash(ivec2(gl_FragCoord.xy)) - 0.5) * 0.014 * (1.0 - oled); // as paper has
  if (inside < 0 && r > outer + bark + px) {
    color = vec4(ground + tooth, 1.0);
    return;
  }

  // Which ring this is.
  int low = 0, high = max(count, 1);
  for (int i = 0; i < 7 && high - low > 1; i++) {
    int mid = (low + high) / 2;
    if (reach(mid, side) <= r) low = mid; else high = mid;
  }
  float r0 = reach(low, side), r1 = count > 0 ? reach(low + 1, side) : r0;
  float pith = reach(0, side);
  vec4 a = texelFetch(rings, ivec2(0, low), 0); // color, fine lines, quiet, cut
  vec4 b = texelFetch(rings, ivec2(1, low), 0); // seed, fresh
  vec3 hue = colors[int(a.x + 0.5)];
  // Old wood in the heart is darker than the living wood around it.
  float heart = smoothstep(0.80, 0.42, r / max(outer, 1.0) + 0.10 * (noise(p * 0.03 + 90.0) - 0.5));
  hue = mix(hue, mix(hue * hue, ink, 0.25), (0.42 - 0.12 * oled) * heart);

  float h = max(r1 - r0, 0.02);
  float f = clamp((r - r0) / h, 0.0, 1.0);
  float vary = around(vec2(u * 60.0, r * 0.05), 60);
  float pores = around(vec2(u * 1400.0, r * 0.9), 1400);
  float rays = smoothstep(0.80, 0.97, around(vec2(u * 520.0, r * 0.028), 520));

  float line = hairs(f * a.y, 0.17 + 0.16 * vary, px * a.y / h);
  float rim = 0.3 + 1.9 * a.z;
  float dark = 1.0 - smoothstep(rim - px, rim + px, r1 - r);
  vec3 pale = early(hue, clamp(b.x * b.x * 0.9 + 0.45 * heart, 0.0, 1.0));
  vec3 deepTone = late(hue, a.w);
  vec3 wood = mix(pale, deepTone, 0.42 * pow(f, 2.4) * (1.0 - 0.55 * oled));
  wood = mix(wood, deepTone, line * (0.62 + 0.3 * vary));
  wood = mix(wood, mix(mix(deepTone, ink, 0.55), hue * 0.95, oled), dark * (0.75 + 0.25 * a.z));
  wood *= 1.0 - (0.10 + 0.25 * oled) * smoothstep(0.55, 0.95, pores);
  wood = mix(wood, pale * (1.05 + 0.6 * oled), 0.30 * rays * (1.0 - dark));

  // Each ring leans a little differently, and the figure drifts, so the light
  // runs along the grain in bands.
  float figure = noise(p * 0.017 + vec2(clock * 0.010, 4.0)) + 0.5 * noise(p * 0.043 - vec2(0.0, clock * 0.014));
  float lean = 1.5 * (figure - 0.75) + 0.55 * (b.x - 0.5);
  vec2 grain = turned(lean) * vec2(-out2.y, out2.x);
  float gleam = shine(grain, to, 7.0) * 0.75 + shine(grain, to, 60.0) * 0.6;
  float relief = dot(out2, to) * (line - 0.3);
  // Sap: a slow swell that never stops rising from the middle.
  float sap = pow(0.5 + 0.5 * cos((r - clock * 9.0) * 0.045), 6.0);
  vec3 lit = mix(mix(hue, vec3(1.0, 0.97, 0.9), 0.66), hue * 1.25 + 0.08, oled);
  wood = mix(wood, lit, clamp(gleam * mix(0.30, 0.42 * (0.25 + line + dark), oled), 0.0, 1.0));
  wood *= 1.0 + 0.09 * relief + (gleam - 0.45) * 0.10;
  wood = mix(wood, lit, 0.10 * sap * (0.3 + 0.7 * line) + 0.35 * swell * (0.35 + 0.65 * line));
  wood = mix(wood, mix(hue, lit, 0.35), 0.5 * b.y * (1.0 - 0.5 * oled * (1.0 - line)));

  // The pith at the very middle.
  float core = 1.0 - smoothstep(pith - 1.2, pith + px, r);
  float star = 0.5 + 0.5 * cos(u * TAU * 5.0 + 1.0);
  wood = mix(wood, mix(ink * (0.85 + 0.3 * star * r / pith), ink * 0.35, oled), core);

  // Bark.
  float skin = smoothstep(outer - px, outer + px, r);
  float rough = around(vec2(u * 260.0, r * 0.35), 260);
  vec3 crust = mix(ink * (0.75 + 0.7 * rough + 0.25 * gleam), ink * (0.10 + 0.35 * rough * gleam), oled);
  wood = mix(wood, crust, skin);
  vec3 all = mix(wood, ground, smoothstep(outer + bark - px, outer + bark + px, r));

  if (inside >= 0) {
    vec4 m = marks[inside];
    float k = knots[inside].z;
    float d = deep / k;
    float angle = atan(from.y, from.x);
    float wave = d + 0.05 * sin(angle * 2.0 + m.z * 9.0) * d + 0.03 * sin(angle * 5.0 + m.z * 40.0) * d;
    float loops = clamp(knots[inside].w, 1.0, 9.0) + 1.0;
    vec3 own = colors[int(m.x + 0.5)];
    vec3 full = mix(own, paper, 0.08 * (1.0 - oled));
    vec3 thin = mix(mix(paper, own, 0.45), own * 0.35, oled);
    vec3 body = mix(thin, full, m.y);
    body = mix(body, mix(mix(own, ink, 0.45), own * 0.4, oled), m.w * 0.8);
    float turns = hairs(wave * loops, 0.14 + 0.12 * noise(from * 0.5 + m.z * 50.0), px * loops / k);
    vec3 cut = mix(mix(own, ink, 0.18 + 0.5 * m.w), own * mix(0.12, 1.0, 1.0 - m.y), oled);
    body = mix(body, cut, turns * 0.8);
    // Shaded towards the rim, so it sits in the wood and not on it.
    body *= 1.0 - 0.30 * d * d * (1.0 - 0.5 * oled);
    body = mix(body, mix(mix(own, ink, 0.6), own * 0.1, oled), 1.0 - smoothstep(0.03, 0.12, d));
    vec2 round2 = from / max(deep, 1e-3);
    float glint = shine(turned(0.8 * (figure - 0.75)) * vec2(-round2.y, round2.x), to, 9.0);
    body = mix(body, mix(vec3(1.0, 0.97, 0.9), own * 1.3, oled), 0.32 * glint);
    float band = smoothstep(k - 0.75 - px, k - 0.1, deep);
    body = mix(body, mix(mix(own, ink, 0.72), own * 0.12, oled), band);
    all = mix(all, body, 1.0 - smoothstep(k - px, k + px, deep));
  }

  color = vec4(all + tooth, 1.0);
}`;

export function drawRings(gl) {
  const paint = pane(gl, SHADER);
  const bounds = table(gl, 1);
  const about = table(gl, 4);
  let shown = null;
  let turn = -1;

  return (scene, { width, height, clock, light, spin, shift, colors, paper, ink, oled }) => {
    if (scene !== shown || scene.turn !== turn) {
      bounds.fill(SIDES, scene.bounds.length / SIDES, scene.bounds);
      [shown, turn] = [scene, scene.turn];
    }
    const cells = new Float32Array(Math.max(1, scene.rings.length) * 8);
    scene.rings.forEach((r, i) => cells.set([r.color, r.grain, r.quiet, r.cut, r.seed, ease(r.fresh)], i * 8));
    about.fill(2, cells.length / 8, cells);

    const knots = new Float32Array(KNOTS * 4);
    const marks = new Float32Array(KNOTS * 4);
    // Open branches first, so none is left out if there are very many scars.
    const list = [...scene.knots].sort((a, b) => Boolean(a.ring) - Boolean(b.ring)).slice(0, KNOTS);
    list.forEach((k, i) => {
      const { x, y } = scene.spot(k);
      knots.set([x, y, k.r, k.commits], i * 4);
      marks.set([k.color, ease(k.p), (k.angle * 7) % 1, 1 - ease(k.out)], i * 4);
    });
    const pulses = new Float32Array(16);
    scene.pulses.forEach((p, i) => {
      const k = p.t / PULSE;
      pulses.set([p.x, p.y, 420 * (1 - (1 - k) ** 1.6), Math.min(1, k * 10) * (1 - k) ** 1.5], i * 4);
    });
    paint({
      screen: [width, height],
      shift,
      middle: [scene.view.x, scene.view.y],
      zoom: (scene.view.zoom * Math.min(width, height)) / SIZE,
      spin,
      light,
      clock,
      oled,
      bounds,
      rings: about,
      count: scene.rings.length,
      knots,
      marks,
      knotCount: list.length,
      pulses,
      paper,
      ink,
      colors,
    });
  };
}
