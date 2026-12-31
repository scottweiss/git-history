// The colors of every print, on paper or, for an OLED screen, on black.

const PAPER = [243, 238, 227];
const INK = [45, 43, 40];
const BLACK = [0, 0, 0];
const ASH = [150, 143, 131]; // stands in for ink on black
// Brick, slate, ochre, sage, and warm gray for everyone else and bots.
const COLORS = [[178, 84, 62], [76, 101, 133], [208, 162, 80], [127, 144, 122], [176, 167, 153]];
// On black the same colors as lightness, strength and hue. The hues all turn
// together, so no pixel keeps one for long and people stay as far apart as ever.
const GLOWS = [[0.66, 0.135, 42], [0.62, 0.09, 255], [0.77, 0.115, 82], [0.7, 0.085, 145]];
const ROUND = 48 * 60; // seconds for a hue to come back to where it was

export function palette(oled, seconds = 0) {
  if (!oled) return { paper: PAPER, ink: INK, colors: COLORS };
  const turn = (seconds / ROUND) * 360;
  return { paper: BLACK, ink: ASH, colors: [...GLOWS.map(([l, c, h]) => glow(l, c, h + turn)), ASH] };
}

// From OKLCH, where equal steps look equal, to red, green and blue.
function glow(l, c, degrees) {
  const hue = (degrees / 180) * Math.PI;
  const [a, b] = [c * Math.cos(hue), c * Math.sin(hue)];
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ].map((v) => {
    const k = Math.max(0, Math.min(1, v));
    return 255 * (k <= 0.0031308 ? 12.92 * k : 1.055 * k ** (1 / 2.4) - 0.055);
  });
}

// How far to carry the whole picture, as a share of the screen: a slow path
// that takes hours to repeat, so edges never rest on the same pixels.
export function drift(oled, seconds) {
  if (!oled) return [0, 0];
  const turn = (minutes) => Math.sin((seconds / 60 / minutes) * 2 * Math.PI);
  return [0.05 * turn(17), 0.035 * turn(11)];
}
