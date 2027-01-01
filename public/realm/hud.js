// What lies over the picture while one is in the realm: where things are, what one may
// do, and what is said. All of it can be used with the keys alone.

const make = (tag, name, text = '') => Object.assign(document.createElement(tag), { className: name, textContent: text });

const KEYS = [['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['Mouse', 'Look around'], ['E', 'Talk, or take what is there'], ['Click', 'Strike'], ['Right click or Q', 'Guard. Just in time it is a parry'], ['V or the wheel', 'Through your own eyes, or from behind'], ['U', 'All sound, no music, or none'], ['Esc', 'Rest, or go back up to the map']];

export class Hud {
  constructor(drops) {
    const root = (this.root = make('section', ''));
    root.id = 'realm';
    root.setAttribute('aria-label', 'The realm from the ground');
    this.canvas = make('canvas', 'view');
    this.bearing = make('div', 'bearing');
    this.goal = make('p', 'goal');
    this.cross = make('i', 'cross');
    this.seen = make('div', 'seen');
    this.hint = make('p', 'hint');
    this.news = make('p', 'news');
    this.news.setAttribute('role', 'status');
    this.ink = make('div', 'drops');
    this.ink.setAttribute('role', 'img');
    this.big = make('div', 'big');
    this.speech = make('div', 'speech');
    this.speech.setAttribute('role', 'dialog');
    this.speech.setAttribute('aria-live', 'polite');
    this.tome = make('div', 'tome');
    this.rest = make('div', 'rest');
    for (const o of [this.speech, this.tome, this.rest]) o.hidden = true;
    root.append(this.canvas, this.bearing, this.goal, this.cross, this.seen, this.hint, this.news, this.ink, this.big, this.speech, this.tome, this.rest);
    this.most = drops;
    this.marks = new Map();
    document.body.append(root);
  }

  // Sets a text only when it is another one, as this is asked for every frame.
  write(where, text) {
    if (where.textContent !== text) where.textContent = text;
  }
  prompt(text) {
    this.hint.hidden = !text;
    if (!text || this.hint.dataset.text === text) return;
    this.hint.dataset.text = text;
    this.hint.replaceChildren(make('kbd', '', 'E'), ` ${text}`);
  }
  label(name = '', about = '', aside = '') {
    const all = [name, about, aside].join('\n');
    if (this.seen.dataset.all === all) return;
    this.seen.dataset.all = all;
    this.seen.replaceChildren(...[['b', name], ['code', about], ['em', aside]].filter(([, t]) => t).map(([tag, t]) => make(tag, '', t)));
  }
  drops(left, fighting) {
    this.ink.classList.toggle('on', fighting || left < this.most);
    if (this.left === left) return;
    this.left = left;
    this.ink.setAttribute('aria-label', `${left} of ${this.most} drops of ink left`);
    this.ink.replaceChildren(...Array.from({ length: this.most }, (_, i) => make('i', i < left ? 'full' : '')));
  }
  tell(text) {
    this.news.textContent = text;
    this.news.getAnimations().forEach((a) => a.cancel());
    this.news.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 2600 + text.length * 25 });
  }
  title(text, small = '') {
    this.big.replaceChildren(make('h2', '', text), make('p', '', small));
    this.big.getAnimations().forEach((a) => a.cancel());
    this.big.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 4200 });
  }

  // The strip on top: which way is where. `turn` is where one looks, 0 in the north.
  face(turn, places) {
    const keep = new Set();
    for (const { key, name, turn: to, kind } of [...['N', 'E', 'S', 'W'].map((name, i) => ({ key: name, name, turn: (i * Math.PI) / 2, kind: 'wind' })), ...places]) {
      let off = (to - turn) % (2 * Math.PI);
      if (off > Math.PI) off -= 2 * Math.PI;
      if (off < -Math.PI) off += 2 * Math.PI;
      let mark = this.marks.get(key);
      if (!mark) {
        mark = make('span', kind, name);
        this.marks.set(key, mark);
        this.bearing.append(mark);
      }
      keep.add(key);
      if (mark.textContent !== name) mark.textContent = name;
      mark.style.left = `${50 + (off / 1.15) * 50}%`;
      // The letters of the winds make room for a place.
      const hidden = kind === 'wind' && places.some((p) => Math.cos(p.turn - to) > 0.97);
      mark.style.opacity = Math.abs(off) < 1.15 && !hidden ? Math.min(1, (1.15 - Math.abs(off)) * 4) : 0;
    }
    for (const [key, mark] of this.marks) if (!keep.has(key)) {
      mark.remove();
      this.marks.delete(key);
    }
  }

  // ---- What one answers ----

  // Keys go to whatever is open: a number for a choice, and nearly any other to go on.
  press(key) {
    if (!this.asks) return false;
    const { choices, done } = this.asks;
    const n = Number(key) - 1;
    if (choices.length ? n >= 0 && n < choices.length : ['e', ' ', 'Enter', 'click'].includes(key)) done(choices.length ? n : -1);
    return true;
  }
  ask(where, choices, buttons) {
    return new Promise((answer) => {
      const done = (n) => {
        this.asks = null;
        where.hidden = true;
        answer(n);
      };
      this.asks = { choices, done };
      buttons.forEach((b, i) => (b.onclick = () => done(i)));
      where.hidden = false;
    });
  }
  say({ text, who, choices }) {
    const buttons = choices.map((c, i) => {
      const b = make('button', '', ` ${c}`);
      b.prepend(make('kbd', '', String(i + 1)));
      return b;
    });
    this.speech.classList.toggle('you', who === 'You');
    this.speech.replaceChildren(make('h3', '', who === 'You' ? '' : who), make('p', '', text), ...buttons, ...(choices.length ? [] : [make('small', '', 'E')]));
    return this.ask(this.speech, choices, buttons);
  }
  // Both versions of what they quarrel about, side by side.
  async settle({ path, ours, theirs, hunks, more }, round) {
    const { ours: a, theirs: b } = hunks[round];
    const page = ({ branch, house }, lines, name) => {
      const box = make('div', name);
      box.append(make('h3', '', branch), make('small', '', `House ${house ?? 'unknown'}`), make('pre', '', lines.length ? lines.join('\n') : '(they would have nothing here)'));
      return box;
    };
    const pair = make('div', 'pair');
    pair.append(page(ours, a, 'ours'), page(theirs, b, 'theirs'));
    const choices = [`What ${ours.branch} says`, `What ${theirs.branch} says`, 'Both, one after the other'];
    const buttons = choices.map((c, i) => {
      const button = make('button', '', ` ${c}`);
      button.prepend(make('kbd', '', String(i + 1)));
      return button;
    });
    const count = hunks.length > 1 ? `Quarrel ${round + 1} of ${hunks.length}${more && round + 1 === hunks.length ? `, and ${more} more that they are too tired for` : ''}. ` : '';
    this.tome.replaceChildren(make('h2', '', 'Both are on their knees. Whose word stands?'), make('code', '', path), pair, ...buttons, make('small', '', `${count}This settles it in the realm only. Your files are not touched.`));
    return ['ours', 'theirs', 'both'][await this.ask(this.tome, choices, buttons)];
  }

  // A rest, from which one goes on or leaves.
  pause(on, { onstay, onleave, sound } = {}) {
    this.rest.hidden = !on;
    if (!on) return;
    const list = make('dl', '');
    for (const [key, does] of KEYS) list.append(make('dt', '', key), make('dd', '', does));
    const [stay, leave] = [make('button', '', 'Go on'), make('button', '', 'Back up to the map')];
    [stay.onclick, leave.onclick] = [onstay, onleave];
    this.rest.replaceChildren(make('h2', '', 'You sit down for a moment'), list, make('small', '', `${{ all: 'You hear everything', 'no music': 'You hear everything but the music', nothing: 'You hear nothing' }[sound]}. The realm remembers how far you have come.`), stay, leave);
    stay.focus();
  }
  dispose() {
    this.root.remove();
  }
}
