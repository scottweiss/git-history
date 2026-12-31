import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ask } from './git.js';

const LONGEST = 30 * 6e4; // ms a fetch may take; the first one can be large

// A small repo of our own that keeps up with the remote, so the one you work
// in is left alone. It borrows the objects you already have and so only
// downloads what is new. It can be deleted at any time.
export function mirror(folder, url, borrow = null) {
  const env = {
    GIT_SSH_COMMAND: `${process.env.GIT_SSH_COMMAND ?? 'ssh'} -o BatchMode=yes`,
    // Told this way, an address with a password in it is never written down.
    GIT_CONFIG_COUNT: '2',
    GIT_CONFIG_KEY_0: 'remote.origin.url',
    GIT_CONFIG_VALUE_0: url,
    GIT_CONFIG_KEY_1: 'remote.origin.fetch',
    GIT_CONFIG_VALUE_1: '+refs/heads/*:refs/remotes/origin/*',
  };
  const git = (...args) => ask(['-C', folder, '-c', 'core.hooksPath=/dev/null', ...args], env, LONGEST);

  async function begin() {
    if (existsSync(join(folder, 'HEAD'))) return;
    mkdirSync(folder, { recursive: true });
    await ask(['init', '-q', '--bare', folder]);
  }

  const self = {
    folder,
    objects: join(folder, 'objects'),
    at: null, // when it last heard from the remote
    trouble: null,

    async fetch() {
      await begin();
      if (borrow) writeFileSync(join(folder, 'objects/info/alternates'), `${borrow}\n`);
      try {
        await git('fetch', '--quiet', '--prune', '--no-tags', '--no-write-fetch-head', '--no-auto-maintenance', 'origin');
        self.at = Date.now();
        self.trouble = null;
      } catch (error) {
        self.trouble = error.message;
        // What it borrowed may have been cleaned up. Then it starts over.
        if (/missing|corrupt|bad object|invalid sha1|did not send all/i.test(error.message)) rmSync(folder, { recursive: true, force: true });
        throw error;
      }
    },

    refs: (format) => ask(['-C', folder, 'for-each-ref', `--format=${format}`, 'refs/remotes/origin']),

    // The name of the remote's own default branch.
    async head() {
      return /^ref: refs\/heads\/(\S+)\s+HEAD/m.exec(await git('ls-remote', '--symref', 'origin', 'HEAD'))?.[1] ?? null;
    },
  };
  return self;
}
