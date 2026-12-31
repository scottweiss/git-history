// The little WebGL that the drawn-by-shader prints share.

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

// Noise for use in shaders. `across` makes it repeat, for going round a circle.
export const NOISE = `
float hash(ivec2 p) {
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n * 2246822519u) / 4294967296.0;
}
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x),
             mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
}
float around(vec2 p, int across) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  int a = i.x % across, b = (i.x + 1) % across;
  return mix(mix(hash(ivec2(a, i.y)), hash(ivec2(b, i.y)), f.x),
             mix(hash(ivec2(a, i.y + 1)), hash(ivec2(b, i.y + 1)), f.x), f.y);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

// A shader that covers the canvas. Give it numbers, lists, or tables by name.
export function pane(gl, source) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, CORNERS));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, source));
  gl.linkProgram(program);
  const inputs = [];
  let unit = 0;
  for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0); i++) {
    const { name, type } = gl.getActiveUniform(program, i);
    const table = type === gl.SAMPLER_2D;
    inputs.push({ name: name.replace('[0]', ''), at: gl.getUniformLocation(program, name), type, unit: table ? unit++ : null });
  }
  const set = {
    [gl.FLOAT]: 'uniform1fv',
    [gl.FLOAT_VEC2]: 'uniform2fv',
    [gl.FLOAT_VEC3]: 'uniform3fv',
    [gl.FLOAT_VEC4]: 'uniform4fv',
    [gl.INT]: 'uniform1iv',
  };
  return (values) => {
    gl.useProgram(program);
    for (const { name, at, type, unit } of inputs) {
      const value = values[name];
      if (unit === null) gl[set[type]](at, typeof value === 'number' ? [value] : value);
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(at, unit);
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// A table of numbers for a shader to look things up in, with one or four in
// each cell.
export function table(gl, each) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  const [inside, format] = each === 4 ? [gl.RGBA32F, gl.RGBA] : [gl.R32F, gl.RED];
  return {
    texture,
    fill(across, down, numbers) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, inside, across, down, 0, format, gl.FLOAT, numbers);
    },
  };
}
