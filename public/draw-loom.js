import { NOISE, pane, table } from './glass.js';
import { PLUCK, REPEAT, THREADS, fallen } from './loom.js';
import { ease } from './scene.js';

const LOOSE = 10;
const AREAS = 9;

const SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 color;

uniform vec2 screen;       // in pixels
uniform float light, clock, oled;
uniform float edge;        // where the cloth starts, in pixels from the top
uniform float slide;       // how far the threads have moved sideways, in threads
uniform float tall;        // the height of a row, in pixels
uniform float scroll, woven;
uniform int first;         // the oldest row there is
uniform int rowCount;
uniform sampler2D threads; // the area of each hanging thread
uniform sampler2D rows;    // color, kind, shade, which way it leans
uniform sampler2D lifts;   // for each row and area, how many of eight are covered
uniform vec4 loose[${LOOSE}];   // height in pixels above the cloth, size, strength, color
uniform vec4 looseMore[${LOOSE}]; // seed, how loose, how much is drawn, order
uniform float looseLift[${LOOSE * AREAS}];
uniform int looseCount;
uniform float pluck[${AREAS}];
uniform vec3 paper, ink;
uniform vec3 colors[5];

const float TAU = 6.2831853;
const float N = float(${THREADS});
${NOISE}

int thread(float x) { return int(mod(floor(x), N)); }

// The hanging threads are undyed, dark, or something between, by area.
vec3 hung(int area, int i) {
  vec3 day[5] = vec3[5](vec3(0.90, 0.85, 0.75), vec3(0.20, 0.19, 0.19), vec3(0.70, 0.63, 0.53), vec3(0.33, 0.34, 0.36), vec3(0.80, 0.74, 0.64));
  vec3 night[5] = vec3[5](vec3(0.20, 0.19, 0.17), vec3(0.03, 0.03, 0.035), vec3(0.12, 0.105, 0.09), vec3(0.055, 0.06, 0.075), vec3(0.16, 0.15, 0.13));
  int k = area % 5;
  vec3 c = mix(day[k], night[k], oled);
  // A finer stripe inside every area.
  int beside = (area + 1) % 5;
  if (i % 12 == 3 || i % 12 == 5) c = mix(c, mix(day[beside], night[beside], oled), 0.5);
  return c * (0.94 + 0.12 * hash(ivec2(i, 11)));
}

vec3 L, H;
vec2 slope; // of the cloth as a whole

// One visible stretch of thread: round across, and dipping at both ends.
vec3 strand(vec3 base, float across, float along, bool level, float gloss, float seed) {
  float dip = along * 0.5;
  vec3 T = level ? vec3(1.0, 0.0, -dip) : vec3(0.0, 1.0, -dip);
  vec3 M = level ? vec3(dip * 0.7, across * 0.95, 1.0) : vec3(across * 0.95, dip * 0.7, 1.0);
  T.z -= dot(T.xy, slope);
  M.xy += slope;
  T = normalize(T);
  M = normalize(M);
  float th = dot(T, H);
  float sheen = pow(max(0.0, 1.0 - th * th), 12.0) * smoothstep(-0.1, 0.5, dot(M, L));
  float shade = 0.60 + 0.50 * max(0.0, dot(M, L));
  shade *= 1.0 + 0.55 * dot(slope, L.xy);
  float hollow = (1.0 - 0.30 * pow(abs(across), 3.0)) * (1.0 - 0.24 * pow(abs(along), 5.0));
  vec3 c = base * shade * hollow * (0.95 + 0.1 * seed);
  return c + (base * 0.7 + 0.05 * (1.0 - oled)) * sheen * gloss * hollow;
}

void main() {
  vec2 P = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y);
  float wide = screen.x / N;
  L = normalize(vec3(cos(light), sin(light), 0.85));
  H = normalize(L + vec3(0.0, 0.0, 1.0));

  // The cloth hangs, and air moves it.
  vec2 s = P / screen.y;
  float t = clock * 0.11;
  slope = 0.24 * vec2(cos(s.x * 5.1 + s.y * 1.7 + t) + 0.6 * cos(s.x * 11.3 - s.y * 2.9 - t * 1.4),
                      0.8 * sin(s.y * 4.3 - s.x * 1.9 + t * 0.8) + 0.5 * cos(s.y * 9.1 + s.x * 3.7 + t * 1.2));
  float up = (edge - P.y) / edge;             // 0 at the cloth, 1 at the top
  float x = P.x / wide + slide + 0.35 * sin(s.y * 9.0 + s.x * 3.0 + t) * step(up, 0.0);
  int i = thread(x);
  int area = int(texelFetch(threads, ivec2(i, 0), 0).r + 0.5);
  // A commit plucks the threads it touched.
  if (up > 0.0) x += pluck[area] * sin(3.14159 * min(1.0, up)) * sin(clock * 34.0 + float(i) * 0.25);
  i = thread(x);
  area = int(texelFetch(threads, ivec2(i, 0), 0).r + 0.5);
  float fx = fract(x);

  float v = scroll - (P.y - edge) / tall;
  v += 0.25 * sin(s.x * 13.0 + t) * step(up, 0.0);
  int n = int(floor(v));
  float fy = fract(v);
  int done = int(floor(woven));
  bool dense = n < done && n >= first;
  bool passing = false;
  if (n == done && n - first < rowCount) {
    float front = fract(woven);
    float at = P.x / screen.x;
    passing = (n % 2 == 0 ? at : 1.0 - at) < front;
  }

  vec3 thin = hung(area, i);
  vec3 c;
  if (dense || passing) {
    ivec2 row = ivec2(0, n - first);
    vec4 a = texelFetch(rows, row, 0);
    float lift = texelFetch(lifts, ivec2(area, n - first), 0).r;
    int kind = int(a.y + 0.5);
    int repeat = ${REPEAT};
    int k;
    if (kind == 2) { repeat = 2; lift = 1.0; k = (i + n) % 2; }
    else k = ((i * int(a.w) + n) % repeat + repeat) % repeat;
    float K = float(k), rest = float(repeat) - lift;
    vec3 own = colors[int(a.x + 0.5)];
    vec3 dyed = mix(own * (0.88 + 0.26 * a.z), own * (0.75 + 0.35 * a.z), oled);
    if (kind == 1) dyed = mix(mix(ink, own, 0.28), own * 0.28, oled);
    if (kind == 2) dyed = mix(vec3(0.95, 0.91, 0.83), vec3(0.24, 0.22, 0.19), oled);
    float tone = hash(ivec2(n, 5));
    if (K < lift) {
      float along = a.w > 0.0 || kind == 2 ? (K + fx) / lift : (K + 1.0 - fx) / lift;
      c = strand(dyed, fy * 2.0 - 1.0, along * 2.0 - 1.0, true, kind == 0 ? 0.42 : 0.26, tone);
    } else {
      float along = (K - lift + fy) / rest;
      c = strand(thin, fx * 2.0 - 1.0, along * 2.0 - 1.0, false, 0.28, tone);
    }
    // On black only the folds that face the light are lit, and they move.
    c *= mix(1.0, 0.19 + 0.89 * smoothstep(-0.10, 0.34, dot(slope, L.xy)), oled);
    // The newest rows are still settling into the rest.
    c *= 1.0 - 0.10 * smoothstep(4.0, 0.0, woven - v) * (1.0 - oled);
  } else {
    // Bare threads, with the wall and their shadows behind them.
    vec3 wall = mix(paper * (0.97 - 0.05 * max(0.0, up)), paper, oled);
    float half2 = mix(0.36, 0.27, smoothstep(0.0, 0.25, up));
    float px = 1.0 / wide;
    float fall = 0.32 * cos(light);
    float behind = abs(fract(x - fall) - 0.5);
    c = wall * (1.0 - 0.13 * (1.0 - oled) * (1.0 - smoothstep(half2 - 0.12, half2 + 0.22, behind)));
    float across = (fx - 0.5) / half2;
    float cover = 1.0 - smoothstep(half2 - 0.5 * px, half2 + 0.5 * px, abs(fx - 0.5));
    slope *= 0.4;
    vec3 line = strand(thin, clamp(across, -1.0, 1.0), 0.0, false, 0.22, hash(ivec2(i, 3)));
    c = mix(c, line, cover);
    c *= 1.0 - 0.22 * (1.0 - oled) * exp(-max(0.0, up) * edge / (tall * 2.5));

    // Loose threads, farthest first.
    for (int j = 0; j < looseCount; j++) {
      vec4 a = loose[j];
      vec4 b = looseMore[j];
      float at = P.x / screen.x;
      float slack = b.y;
      float sway = sin(at * (5.0 + 3.0 * b.x) + b.x * TAU + clock * (0.16 + 0.1 * b.x))
                 + 0.45 * sin(at * (12.0 + 5.0 * b.x) - clock * 0.23 + b.x * 40.0);
      float y = edge - a.x - slack * edge * 0.052 * sway;
      float size = a.y * tall;
      float d = (P.y - y) / size;
      float drawn = (int(b.w) % 2 == 0 ? at : 1.0 - at) - b.z * 1.02;
      if (drawn > 0.0) continue;
      vec3 own = colors[int(a.w + 0.5)];
      float lift = looseLift[j * ${AREAS} + area];
      int k = (i + int(b.w) * 3) % ${REPEAT};
      bool over = float(k) < lift;
      // Its shadow on the threads it passes over, and on the wall.
      float drop = d - 0.8 - 0.4 * sin(light);
      c *= 1.0 - 0.30 * (1.0 - oled) * a.z * exp(-drop * drop * 0.9) * (over ? 1.0 : 1.0 - cover);
      float body = 1.0 - smoothstep(1.0 - 1.0 / size, 1.0 + 1.0 / size, abs(d));
      float strength = min(1.0, a.z);
      vec3 full = mix(own, own * 0.95, oled);
      vec3 dye = mix(mix(mix(paper, own, 0.5), own * 0.6, oled), full, clamp(a.z - 1.0, 0.0, 1.0));
      float twist = 0.86 + 0.14 * sin((P.x / size + d * 1.3) * 2.2);
      float along = over ? ((float(k) + fx) / lift) * 2.0 - 1.0 : 0.0;
      vec3 yarn = strand(dye * twist, clamp(d, -1.0, 1.0), along * 0.6, true, 0.16, b.x);
      c = mix(c, yarn, body * strength * (over ? 1.0 : 1.0 - cover));
    }
  }
  c -= 0.6 * max(c - 0.76, 0.0); // keeps the brightest threads from washing out
  c += (hash(ivec2(gl_FragCoord.xy)) - 0.5) * 0.012 * (1.0 - oled);
  color = vec4(c, 1.0);
}`;

export function drawLoom(gl) {
  const paint = pane(gl, SHADER);
  const threads = table(gl, 1);
  const rows = table(gl, 4);
  const lifts = table(gl, 1);
  let shown = null;
  let turn = -1;
  let count = 0;

  return (scene, { width, height, clock, light, fell, slide, shift, colors, paper, ink, oled }) => {
    if (scene !== shown || scene.turn !== turn) {
      const list = scene.cloth.flatMap((m) => m.rows.map((kind) => ({ m, kind })));
      count = list.length;
      const about = new Float32Array(Math.max(1, count) * 4);
      const lift = new Float32Array(Math.max(1, count) * AREAS);
      list.forEach(({ m, kind }, i) => {
        about.set([m.color, kind, m.shade, m.way], i * 4);
        lift.set(m.lift, i * AREAS);
      });
      rows.fill(1, about.length / 4, about);
      lifts.fill(AREAS, lift.length / AREAS, lift);
      [shown, turn] = [scene, scene.turn];
    }
    threads.fill(THREADS, 1, Float32Array.from(scene.threads));

    const edge = height * fell + shift[1];
    const loose = new Float32Array(LOOSE * 4);
    const more = new Float32Array(LOOSE * 4);
    const lift = new Float32Array(LOOSE * AREAS).fill(1);
    const list = scene.loose.slice(-LOOSE).sort((a, b) => b.y - a.y);
    list.forEach((l, i) => {
      const left = 1 - fallen(l);
      loose.set([edge * l.y * left, l.size * (0.4 + 0.6 * left), ease(l.fade) * (1 + ease(l.p)), l.color], i * 4);
      more.set([l.seed, left, ease(l.across), l.order], i * 4);
      lift.set(l.lift, i * AREAS);
    });
    const pluck = new Float32Array(AREAS);
    for (const p of scene.plucks) {
      p.lift.forEach((n, a) => {
        if (n > 1) pluck[a] += 0.42 * Math.min(1, p.t * 12) * (1 - p.t / PLUCK) ** 3;
      });
    }
    paint({
      screen: [width, height],
      light,
      clock,
      oled,
      edge,
      slide,
      tall: height / 330,
      scroll: scene.scroll,
      woven: scene.woven,
      first: scene.cloth[0]?.at ?? 0,
      rowCount: count,
      threads,
      rows,
      lifts,
      loose,
      looseMore: more,
      looseLift: lift,
      looseCount: list.length,
      pluck,
      paper,
      ink,
      colors,
    });
  };
}
