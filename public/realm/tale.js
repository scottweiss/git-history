// How far the tale has come, and what somebody has to say. The words are in tale.ink,
// written in inkle's Ink and told by inkjs.

import { Compiler } from 'inkjs/full';

export const SHARDS = ['strife', 'memory', 'silence'];

export class Tale {
  constructor(source, { land, trunk, battles = true, stones = true, saved = null }) {
    this.story = new Compiler(source).Compile();
    // An old bookmark may not fit a new edition.
    if (saved) {
      try {
        this.story.state.LoadJson(saved);
      } catch {
        this.story.ResetState();
      }
    }
    Object.assign(this.vars, { land, trunk, battles, stones });
  }
  get vars() {
    return this.story.variablesState;
  }
  get(name) {
    return this.vars[name];
  }
  get stage() {
    return this.get('stage');
  }
  get shards() {
    return SHARDS.filter((s) => this.get(s));
  }
  saved() {
    return this.story.state.toJson();
  }

  // Begins a part of it. `about` is what the one who speaks is like.
  open(part, about = {}) {
    for (const [name, v] of Object.entries(about)) this.vars[name] = v;
    this.story.ChoosePathString(part);
    return this.next();
  }
  // The next line with who says it, what one can answer, or null when all is said.
  next() {
    while (this.story.canContinue) {
      const text = this.story.Continue().trim();
      if (text) return { text, who: this.story.currentTags.at(-1) ?? '', choices: this.story.canContinue ? [] : this.choices() };
    }
    const choices = this.choices();
    return choices.length ? { text: '', who: '', choices } : null;
  }
  choices() {
    return this.story.currentChoices.map((c) => c.text);
  }
  choose(i) {
    this.story.ChooseChoiceIndex(i);
    return this.next();
  }

  // What to do now, in a few words.
  get task() {
    const { stage } = this;
    if (stage === 'fallen') return 'Find somebody to talk to';
    if (stage === 'seek') return 'Find the Chronicler in the castle';
    if (stage === 'done') return '';
    return this.shards.length === 3 ? 'Climb the great tower of the castle' : 'Find the three shards of the lens';
  }
}
