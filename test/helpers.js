import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// A repo to try things on, removed when the test is over.
export function repo(t) {
  const path = mkdtempSync(join(tmpdir(), 'realm-test-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
  const git = (...args) => execFileSync('git', ['-C', path, ...args], { env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const write = (name, text) => {
    mkdirSync(dirname(join(path, name)), { recursive: true });
    writeFileSync(join(path, name), text);
  };
  const commit = (message, files) => {
    for (const [name, text] of Object.entries(files)) write(name, text);
    git('add', '-A');
    git('commit', '-q', '-m', message);
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Ada Lovelace');
  git('config', 'user.email', 'ada@example.com');
  return { path, git, write, commit };
}

export const files = (n, folder, bytes = 3000) =>
  Array.from({ length: n }, (_, i) => ({ path: `${folder}/file${String(i).padStart(3, '0')}.js`, bytes: bytes + i * 700 }));
