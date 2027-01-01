// The lettering for those who write away from the page.
const FILES = { Fell: 'fell', 'Fell Italic': 'fell-italic', 'Fell Caps': 'fell-caps', Uncial: 'uncial' };

export const FONTS = Promise.all(Object.entries(FILES).map(async ([name, file]) => {
  const font = new FontFace(name, `url(/fonts/${file}.ttf)`);
  self.fonts.add(await font.load());
})).catch(() => {}); // a map in plain letters is better than none
