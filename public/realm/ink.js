// What makes the realm look drawn: shade is hatched with the pen, and a last pass goes
// around everything with ink and lays it on paper.

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { channels, moonlit } from '../pen.js';

// Colors stay just as the map has them, so nothing is converted.
THREE.ColorManagement.enabled = false;

export const tint = (color) => new THREE.Color().fromArray(channels(color).slice(0, 3).map((v) => v / 255));

// What all drawings in the realm share.
export const shared = { ink: { value: new THREE.Color() }, moon: { value: 0 }, grain: { value: 0.001 }, clock: { value: 0 } };
export function dip(pal) {
  shared.ink.value.copy(tint(pal.ink));
  shared.moon.value = Number(moonlit(pal));
}

// Strokes as far apart on the screen wherever they are. As one comes closer there are
// new ones in between, and the old ones stay.
const STROKES = `
  uniform vec3 ink; uniform float moon; uniform float grain;
  varying vec3 vSpot; varying vec3 vUp;
  float press = 0.0; // how much harder than it has to the pen is pressed
  float wave(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 1.3)) * 0.5 + sin(p.y * 2.3 + p.x * 0.7) * 0.5; }
  float row(float at, float pixel, float much) {
    // Lines do not get any closer where one sees them from the side.
    pixel = clamp(fwidth(at), pixel, pixel * 9.0);
    float l = log2(pixel * 7.0), low = floor(l), part = l - low, gap = exp2(low);
    float n = floor(at / gap + 0.5);
    float odd = mod(n, 2.0) > 0.5 ? 1.0 - part : 1.0;
    float half_ = 0.21 * exp2(l) * much * odd;
    return 1.0 - smoothstep(half_ - 0.5 * pixel, half_ + 0.5 * pixel, abs(at - n * gap));
  }
  float hatch(vec3 p, vec3 up, float pixel, float tone) {
    vec3 a = abs(up);
    vec2 s = a.y > 0.75 ? p.xz : a.x > a.z ? p.zy : p.xy;
    s += wave(s * 0.9) * 0.05;
    float one = row(s.x * 0.8 + s.y * 0.6, pixel, smoothstep(0.08, 0.75, tone));
    float two = row(s.x * 0.75 - s.y * 0.66, pixel, smoothstep(0.55, 1.0, tone));
    return max(one * step(0.08, tone), two * step(0.55, tone));
  }`;

// Lets a material of three.js be shaded with the pen. `more` is GLSL that may change the color first.
export function hatched(material, { paint = '', head = '', uniforms = {}, much = 1, flat = 0 } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 spot = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
        #endif
        vSpot = (modelMatrix * spot).xyz;
        vUp = inverseTransformDirection(normalize(transformedNormal), viewMatrix);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${STROKES}\n${head}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${paint}`)
      .replace('#include <opaque_fragment>', `
        const vec3 WEIGH = vec3(0.3, 0.59, 0.11);
        float lit = clamp(dot(outgoingLight - totalEmissiveRadiance, WEIGH) / max(0.02, dot(diffuseColor.rgb, WEIGH)), 0.0, 1.25);
        float pixel = length(vViewPosition) * grain;
        float tone = moon > 0.5 ? clamp(lit - 0.42, 0.0, 1.0) * 0.8 : clamp(1.02 - lit + press, 0.0, 1.0);
        float line = hatch(vSpot, vUp, pixel, tone) * ${much.toFixed(2)};
        vec3 flatly = diffuseColor.rgb * (moon > 0.5 ? mix(0.55, 1.35, lit) : mix(0.7, 1.0, smoothstep(0.0, 1.0, lit)));
        outgoingLight = mix(flatly, ink, line * (moon > 0.5 ? 0.42 : 0.62)) * ${(1 - flat).toFixed(2)} + diffuseColor.rgb * ${flat.toFixed(2)} + totalEmissiveRadiance;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => paint + head + much + flat;
  return material;
}

const PAGE = {
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    varying vec2 at;
    uniform sampler2D scene, deep; uniform vec2 size; uniform vec3 ink, sheet, hurt; uniform float near, far, moon, clock, veil, pain, pen;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
    // One over the distance, which is even across anything flat.
    float close(vec2 p) { return (far - texture2D(deep, p).x * (far - near)) / (near * far); }
    float edge(vec2 p, float wide) {
      vec2 d = wide / size;
      float c = close(p);
      float a = abs(close(p + vec2(d.x, 0)) + close(p - vec2(d.x, 0)) - 2.0 * c);
      float b = abs(close(p + vec2(0, d.y)) + close(p - vec2(0, d.y)) - 2.0 * c);
      float away = 1.0 / max(c, 1e-5);
      float fades = 1.0 - smoothstep(90.0, 420.0, away);
      return smoothstep(0.012, 0.07, max(a, b) / c) * mix(0.25, 1.0, fades);
    }
    void main() {
      vec2 dots = at * size;
      // No hand draws a line that is quite straight, and the pen does not always press as hard.
      vec2 shake = (vec2(noise(dots / 26.0 / pen), noise(dots / 26.0 / pen + 40.0)) - 0.5) * 2.2 * pen / size;
      vec3 c = texture2D(scene, at).rgb;
      float line = edge(at + shake, (0.75 + 0.6 * noise(dots / 60.0 / pen)) * pen);
      c = mix(c, ink, line * (moon > 0.5 ? 0.75 : 0.85));
      float fiber = noise(dots / 1.7 / pen) * 0.6 + noise(dots / 7.0 / pen) * 0.4;
      c *= 1.0 + (fiber - 0.5) * (moon > 0.5 ? 0.12 : 0.055);
      vec2 m = at - 0.5;
      float rim = dot(m, m);
      c *= 1.0 - rim * (moon > 0.5 ? 0.7 : 0.28);
      float splash = smoothstep(0.1, 0.55, rim * 1.5 + 0.25 * noise(at * 9.0) * pain);
      c = mix(c, hurt, splash * pain * 0.75);
      c = mix(c, sheet, veil);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// Draws a scene to a picture first, and then that on paper.
export class Page {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(8, 8, { samples: 2, depthTexture: new THREE.DepthTexture(8, 8, THREE.FloatType) });
    const uniforms = { scene: { value: this.target.texture }, deep: { value: this.target.depthTexture }, size: { value: new THREE.Vector2() }, sheet: { value: new THREE.Color() }, hurt: { value: new THREE.Color() }, near: { value: 0.1 }, far: { value: 1 }, veil: { value: 0 }, pain: { value: 0 }, pen: { value: 1 }, ink: shared.ink, moon: shared.moon, clock: shared.clock };
    this.material = new THREE.ShaderMaterial({ ...PAGE, uniforms, depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.material);
  }
  get about() {
    return this.material.uniforms;
  }
  fit(width, height, dpr) {
    const [w, h] = [Math.round(width * dpr), Math.round(height * dpr)];
    this.target.setSize(w, h);
    this.about.size.value.set(w, h);
    this.about.pen.value = Math.max(1, dpr);
  }
  draw(scene, camera) {
    shared.grain.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / (this.about.size.value.y / this.about.pen.value);
    [this.about.near.value, this.about.far.value] = [camera.near, camera.far];
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.quad.render(this.renderer);
  }
  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}
