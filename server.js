import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { annals } from './src/annals.js';
import { open } from './src/git.js';
import { watch } from './src/life.js';
import { mirror } from './src/mirror.js';
import { hash, survey } from './src/survey.js';

const here = (path) => new URL(path, import.meta.url);
const EVERY = 4000; // ms between looks at the repo
const DEFAULTS = {
  repo: null,
  trunk: null,
  title: null,
  fetch: 60,
  days: 2,
  most: 60,
  fade: 36,
  ignore: ['main', 'master', 'develop', 'dev', 'staging', 'production', 'gh-pages'],
  port: 28527, // ATLAS on the keys of a phone
};

function quit(message) {
  console.error(message);
  process.exit(1);
}

const GITHUB = /^[\w-]+\/[\w.-]+$/;
const isFolder = (path) => Boolean(statSync(path, { throwIfNoEntry: false })?.isDirectory());

function settings() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(here('realm.json'), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') quit(`realm.json could not be read: ${error.message}`);
  }
  const config = { ...DEFAULTS, ...saved };
  // A folder, or the name of a repo on GitHub.
  const full = (path) => {
    const folder = path && resolve(path.replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));
    return !path || isFolder(folder) || !GITHUB.test(path) ? folder : path;
  };
  config.repo = full(process.argv[2] ?? config.repo);
  config.port = Number(process.env.PORT) || config.port;
  if (!config.repo) quit('Which repo? Try:\n  npm start -- /path/to/repo\n  npm start -- owner/name');
  // The saved trunk and title are for the saved repo, not for another one.
  if (config.repo !== full(saved.repo)) Object.assign(config, { trunk: null, title: null });
  if (!GITHUB.test(config.repo) && !isFolder(config.repo)) quit(`"${config.repo}" is neither a folder nor an owner/name on GitHub.`);
  return config;
}

const config = settings();
const own = fileURLToPath(here(`.atlas/${hash(config.repo).toString(16)}.git`));
const { repo, afar } = await reach().catch((error) => quit(`${config.repo}: ${error.message}`));

// Opens the repo, with a mirror beside it that keeps up with the remote. A repo
// that is only on GitHub is read from the mirror itself.
async function reach() {
  if (GITHUB.test(config.repo)) {
    const copy = mirror(own, `https://github.com/${config.repo}.git`);
    console.log(`Fetching ${config.repo}. The first time can take a while.`);
    await copy.fetch();
    config.trunk ??= await copy.head();
    return { repo: await open(own), afar: copy };
  }
  const plain = await open(config.repo);
  const url = config.fetch > 0 ? await plain.git('remote', 'get-url', 'origin').catch(() => null) : null;
  if (!url) return { repo: plain, afar: null };
  const beside = mirror(own, url.trim(), plain.objects);
  plain.close();
  return { repo: await open(config.repo, beside.objects), afar: beside };
}

// Asks the remote for news, less often while it does not answer.
let silent = 0;
async function listen() {
  try {
    await afar.fetch();
    if (silent) console.log('The remote answers again.');
    silent = 0;
  } catch (error) {
    if (!silent++) console.error(`Could not fetch: ${error.message}`);
  }
  setTimeout(listen, Math.max(15, config.fetch) * 1000 * Math.min(10, 2 ** silent));
}

// Uncommitted work belongs to whoever this clone commits as.
config.author = (await repo.git('config', 'user.name').catch(() => '')).trim();
const look = watch(repo, config, afar);

// Where everything is on the map is remembered, so the land stays put.
const atlas = here(`.atlas/${hash(config.repo).toString(16)}.json`);
let memory = null;
try {
  memory = JSON.parse(readFileSync(atlas, 'utf8'));
} catch {
  // Never surveyed before.
}

let land = null;
let life = null;
let trouble = null;

async function chart(trunk) {
  const out = await repo.git('ls-tree', '-r', '-l', '-z', trunk);
  const files = out.split('\0').filter(Boolean).flatMap((row) => {
    const [about, path] = row.split('\t');
    const [, type, , bytes] = about.split(/\s+/);
    return type === 'blob' ? [{ path, bytes: Number(bytes) || 0 }] : [];
  });
  // The land is drawn again for new files, and for those that grew by half.
  const mark = hash(files.map((f) => `${f.path} ${Math.round(Math.log2(1 + f.bytes) * 1.7)}`).join('\0')).toString(16);
  if (land?.mark === mark) return;
  const name = config.title ?? basename(config.repo);
  const { provinces, memory: next } = survey(files, memory, name);
  // The same list as long as the provinces are the same, so `look` can tell.
  const same = memory && JSON.stringify(memory.provinces) === JSON.stringify(next.provinces);
  memory = { ...next, provinces: same ? memory.provinces : next.provinces };
  land = { mark, name, provinces, files: files.length };
  mkdirSync(here('.atlas/'), { recursive: true });
  writeFileSync(atlas, JSON.stringify(memory));
}

async function refresh() {
  try {
    if (!life) await chart(await look.trunk());
    const next = await look(memory.provinces);
    if (next !== life) {
      await chart(next.trunk.head);
      life = next;
      life.mark = `${next.trunk.head}-${Date.now()}`;
    }
    if (trouble) console.log('Reading again.');
    trouble = null;
  } catch (error) {
    // Keep serving what was there, and say each problem once.
    if (error.message !== trouble) console.error(`Could not read ${config.repo}: ${error.message}`);
    trouble = error.message;
  }
  setTimeout(refresh, EVERY);
}

// The whole history, read when someone asks for it and kept until it grows.
let past = null;
function history() {
  const head = life.trunk.head;
  if (past?.head !== head) {
    const told = look.tips().then((tips) => annals(repo, head, tips)).then(JSON.stringify);
    past = { head, told };
    told.catch(() => (past = null));
  }
  return past.told;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
  '.ink': 'text/plain; charset=utf-8',
};

// The libraries that the realm is built with, for one who steps down into it.
const LIBRARIES = {
  'rapier.js': '@dimforge/rapier3d-compat/dist/rapier.mjs',
  'yuka.js': 'yuka/build/yuka.module.js',
  'ink.js': 'inkjs/dist/ink-full.mjs',
  'tone.js': 'tone/build/Tone.js',
};
function library(pathname) {
  const [, name] = /^\/lib\/((?:[\w-]+\/)*[\w.-]+\.js)$/.exec(pathname) ?? [];
  if (!name) return null;
  const path = LIBRARIES[name] ?? name.replace(/^three\//, 'three/build/').replace(/^addons\//, 'three/examples/jsm/');
  return LIBRARIES[name] || path !== name ? here(`node_modules/${path}`) : null;
}

const server = createServer(async (req, res) => {
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const send = (status, type, body) => res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  // When the remote was last heard from changes even if nothing else does.
  res.setHeader('x-heard', JSON.stringify([life?.fetched ?? null, afar?.trouble ? 1 : 0]));
  const news = (what) => {
    if (!what?.mark) return send(503, 'application/json', JSON.stringify({ trouble }));
    if (searchParams.get('seen') === what.mark) return res.writeHead(204).end();
    return send(200, 'application/json', JSON.stringify(what));
  };
  // Only answer to this computer's own names, so no other site can read it.
  if (!['localhost', '127.0.0.1'].includes(host)) return send(403, 'text/plain', 'Forbidden');
  if (pathname === '/api/land') return news(land);
  if (pathname === '/api/life') return news(life);
  if (pathname === '/api/annals') {
    if (!life) return news(null);
    return history().then((told) => send(200, 'application/json', told), (error) => send(500, 'application/json', JSON.stringify({ trouble: error.message })));
  }
  // What a battle is about, for somebody who stands on its field.
  if (pathname === '/api/quarrel') {
    return look.quarrel(searchParams.get('path') ?? '').then((told) => send(200, 'application/json', JSON.stringify(told)), (error) => send(500, 'application/json', JSON.stringify({ trouble: error.message })));
  }
  const borrowed = library(pathname);
  if (borrowed) return readFile(borrowed).then((body) => send(200, TYPES['.js'], body), () => send(404, 'text/plain', 'Not found'));
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!/^((fonts|realm)\/)?[\w-]+\.\w+$/.test(file) || !TYPES[extname(file)]) return send(404, 'text/plain', 'Not found');
  try {
    send(200, TYPES[extname(file)], await readFile(here(`public/${file}`)));
  } catch {
    send(404, 'text/plain', 'Not found');
  }
});

// Shows a page in the browser this computer uses.
function browse(url) {
  const [command, ...args] = { darwin: ['open'], win32: ['cmd', '/c', 'start', '""'] }[process.platform] ?? ['xdg-open'];
  const failed = () => console.error(`Could not open the browser. Go to ${url}`);
  spawn(command, [...args, url], { stdio: 'ignore' })
    .on('error', failed)
    .on('exit', (code) => code && failed());
}

server.on('error', (error) => quit(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : error.message));
server.listen(config.port, '127.0.0.1', () => {
  const url = `http://localhost:${config.port}`;
  console.log(`Surveying ${config.repo}\nThe map is at ${url}`);
  // Only where someone can press it.
  if (process.stdin.isTTY) {
    console.log('Press Enter to open it in the browser.');
    process.stdin.on('data', () => browse(url));
  }
  refresh();
  if (afar && config.fetch > 0) listen();
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    repo.close();
    process.exit(0);
  });
}
