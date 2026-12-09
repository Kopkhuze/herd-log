// Checks the service worker (app/sw.js) that keeps the app working
// offline:
// - its cache list names every file in app/, so nothing is missing offline
// - installing downloads everything fresh, or keeps nothing if a file fails
// - installing is refused if this version's cache already exists (sw.js
//   changed without a VERSION bump), so the running version is untouched
// - it answers from the cache, and deletes older versions' caches
//
// The service worker normally runs in the browser. Here it is run in a
// small fake browser (Node's "vm" module) with pretend versions of the
// few browser features it uses: fetch, caches and its event handlers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const APP_FOLDER = path.resolve(import.meta.dirname, '..', 'app');
const SW_SOURCE = fs.readFileSync(path.join(APP_FOLDER, 'sw.js'), 'utf8');

// Where the pretend app is served from.
const BASE = 'https://example.test/';

// Files in app/ that are left out of the cache list ON PURPOSE, each with
// the reason. Every other file in app/ must be in the list.
const LEFT_OUT = {
  'sw.js': 'the service worker itself: the browser keeps it, and checks it for updates',
  'sql/README.md': 'notes for developers, not used by the app',
  'vendor/sqlite-wasm/README.txt': 'notes about SQLite, not used by the app',
  'vendor/sqlite-wasm/VERSION.md': 'notes about the SQLite version, not used by the app',
  'vendor/sqlite-wasm/.gitattributes': 'a git setting, not used by the app',
};

// The .sql files are also left out of the list typed into sw.js: the
// service worker reads their names from sql/files.json when installing
// (checked by a test below).
function isSqlFile(file) {
  return file.startsWith('sql/') && file.endsWith('.sql');
}

// Every file in app/, as paths like 'js/views/sale.js'.
function filesInApp() {
  return fs.readdirSync(APP_FOLDER, { recursive: true })
    .map((name) => name.split(path.sep).join('/'))
    .filter((name) => fs.statSync(path.join(APP_FOLDER, name)).isFile());
}

// Runs sw.js in a fake browser and returns what the tests need:
//   values  - VERSION, CACHE_NAME, SQL_LIST and APP_FILES from sw.js
//   fire    - runs one of its event handlers, e.g. fire('install')
//   stored  - the fake caches: cache name -> Map(address -> text)
//   downloads - every download it made, as { url, cache } objects
//   skipWaitingCalls - how many times it called self.skipWaiting()
// The fake server sends the real files from app/ ("./" gives index.html).
// options.serverFiles: file path -> text, sent instead of the real file
// (or as well, for a file app/ does not have).
// options.failing: a file path (e.g. 'js/db.js') the server fails on.
function runServiceWorker(options = {}) {
  const handlers = {};
  const stored = new Map();
  const downloads = [];
  let skipWaitingCalls = 0;

  function serverText(url) {
    let file = new URL(url).pathname.slice(1);
    if (file === '') {
      file = 'index.html';
    }
    if (file === options.failing) {
      return null;
    }
    if (options.serverFiles && Object.hasOwn(options.serverFiles, file)) {
      return options.serverFiles[file];
    }
    const filePath = path.join(APP_FOLDER, file);
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'latin1') : null;
  }

  const fakeCache = (name) => {
    if (!stored.has(name)) {
      stored.set(name, new Map());
    }
    const files = stored.get(name);
    return {
      async put(address, response) {
        files.set(new URL(address, BASE).href, await response.text());
      },
      async match(address, matchOptions) {
        const url = new URL(address, BASE);
        if (matchOptions && matchOptions.ignoreSearch) {
          url.search = '';
        }
        const text = files.get(url.href);
        return text === undefined ? undefined : new Response(text);
      },
    };
  };

  const self = {
    registration: { scope: BASE },
    addEventListener(type, handler) {
      handlers[type] = handler;
    },
    skipWaiting() {
      skipWaitingCalls++;
    },
  };
  const context = {
    self,
    URL,
    Response,
    console,
    // A Request only needs its full address and cache setting here.
    Request: class {
      constructor(address, requestOptions = {}) {
        this.url = new URL(address, BASE).href;
        this.cache = requestOptions.cache;
        this.method = requestOptions.method || 'GET';
      }
    },
    async fetch(request) {
      downloads.push({ url: request.url, cache: request.cache });
      const text = serverText(request.url);
      if (text === null) {
        return new Response('Not found', { status: 404 });
      }
      return new Response(text);
    },
    caches: {
      async open(name) {
        return fakeCache(name);
      },
      async has(name) {
        return stored.has(name);
      },
      async keys() {
        return [...stored.keys()];
      },
      async delete(name) {
        return stored.delete(name);
      },
    },
  };

  // Run sw.js, then read its constants (the last line's value is returned).
  // They are copied through JSON so they become ordinary Node values that
  // assert.deepEqual can compare.
  const values = JSON.parse(JSON.stringify(vm.runInNewContext(
    SW_SOURCE + '\n;({ VERSION, CACHE_NAME, SQL_LIST, APP_FILES })',
    context,
  )));

  // Runs a handler like the browser would, and waits for the work it
  // hands to waitUntil / respondWith. Returns respondWith's answer.
  async function fire(type, event = {}) {
    let work = null;
    let answer = null;
    event.waitUntil = (promise) => { work = promise; };
    event.respondWith = (promise) => { answer = promise; };
    handlers[type](event);
    if (work) {
      await work;
    }
    return answer ? await answer : null;
  }

  return { values, fire, stored, downloads, get skipWaitingCalls() { return skipWaitingCalls; } };
}

// The cache list as file paths in app/: "./" stands for index.html.
function cacheListAsFiles(values) {
  return values.APP_FILES.map((file) => (file === './' ? 'index.html' : file))
    .concat([values.SQL_LIST]);
}

test('every file in app/ is in the service worker cache list (or left out on purpose)', () => {
  const { values } = runServiceWorker();
  const listed = cacheListAsFiles(values);
  const missing = filesInApp().filter((file) =>
    !listed.includes(file) && !Object.hasOwn(LEFT_OUT, file) && !isSqlFile(file));
  assert.deepEqual(missing, [], 'add these files to APP_FILES in app/sw.js');
});

test('every file in the service worker cache list exists in app/', () => {
  const { values } = runServiceWorker();
  const missing = cacheListAsFiles(values).filter((file) => !fs.existsSync(path.join(APP_FOLDER, file)));
  assert.deepEqual(missing, []);
});

test('no SQL file is typed into the cache list by hand', () => {
  const { values } = runServiceWorker();
  assert.deepEqual(values.APP_FILES.filter(isSqlFile), []);
});

test('the cache is named after a whole version number, e.g. herd-log-v1', () => {
  const { values } = runServiceWorker();
  assert.ok(Number.isInteger(values.VERSION) && values.VERSION > 0);
  assert.equal(values.CACHE_NAME, 'herd-log-v' + values.VERSION);
});

test('installing downloads every file fresh, including every SQL file in files.json', async () => {
  const sw = runServiceWorker();
  await sw.fire('install');

  const sqlFiles = JSON.parse(fs.readFileSync(path.join(APP_FOLDER, 'sql', 'files.json'), 'utf8'));
  const expected = sw.values.APP_FILES.concat([sw.values.SQL_LIST], sqlFiles.map((name) => 'sql/' + name))
    .map((file) => new URL(file, BASE).href)
    .sort();
  const saved = [...sw.stored.get(sw.values.CACHE_NAME).keys()].sort();
  assert.deepEqual(saved, expected);

  // Every download skipped the browser's own web cache.
  for (const download of sw.downloads) {
    assert.equal(download.cache, 'reload', download.url);
  }
});

test('installing reads the SQL file names from files.json', async () => {
  // The fake server's files.json lists one more SQL file than the real
  // app has: the service worker must download that one too.
  const listed = JSON.parse(fs.readFileSync(path.join(APP_FOLDER, 'sql', 'files.json'), 'utf8'));
  const sw = runServiceWorker({
    serverFiles: {
      'sql/files.json': JSON.stringify(listed.concat(['999-test-only.sql'])),
      'sql/999-test-only.sql': 'select 1;',
    },
  });
  await sw.fire('install');
  const saved = [...sw.stored.get(sw.values.CACHE_NAME).keys()];
  assert.ok(saved.includes(BASE + 'sql/999-test-only.sql'));
});

test('if any file fails to download, the install fails and keeps nothing', async () => {
  const sw = runServiceWorker({ failing: 'vendor/sqlite-wasm/sqlite3.wasm' });
  // An older version's cache, which must be left alone.
  sw.stored.set('herd-log-v0', new Map([[BASE, 'old page']]));

  await assert.rejects(sw.fire('install'), /sqlite3\.wasm/);
  assert.equal(sw.stored.has(sw.values.CACHE_NAME), false);
  assert.deepEqual([...sw.stored.get('herd-log-v0')], [[BASE, 'old page']]);
});

// sw.js changed but VERSION was not bumped: this version's cache already
// exists and is the one the running version uses. The install must be
// refused before anything is downloaded, written or deleted, whether the
// downloads would have worked or not.
for (const failing of [undefined, 'vendor/sqlite-wasm/sqlite3.wasm']) {
  const label = failing ? 'and a download would fail' : 'and every download would work';
  test(`if this version's cache already exists (VERSION not bumped) ${label}, the install is refused and the cache is left as it was`, async () => {
    const sw = runServiceWorker({ failing });
    const running = new Map([[BASE, 'running page'], [BASE + 'js/db.js', 'running db.js']]);
    sw.stored.set(sw.values.CACHE_NAME, running);

    await assert.rejects(sw.fire('install'), /already exists: bump VERSION/);
    assert.equal(sw.stored.get(sw.values.CACHE_NAME), running);
    assert.deepEqual([...running], [[BASE, 'running page'], [BASE + 'js/db.js', 'running db.js']]);
    assert.equal(sw.downloads.length, 0);
  });
}

test('on a first visit (no caches at all) the install works normally', async () => {
  const sw = runServiceWorker();
  assert.equal(sw.stored.size, 0);
  await sw.fire('install');
  assert.deepEqual([...sw.stored.keys()], [sw.values.CACHE_NAME]);
  assert.ok(sw.stored.get(sw.values.CACHE_NAME).has(BASE));
});

test('activating deletes older Herd Log caches and keeps its own', async () => {
  const sw = runServiceWorker();
  await sw.fire('install');
  sw.stored.set('herd-log-v0', new Map());
  sw.stored.set('something-else', new Map());

  await sw.fire('activate');
  assert.deepEqual([...sw.stored.keys()].sort(), ['something-else', sw.values.CACHE_NAME].sort());
});

test('files are answered from the cache, with index.html and "./?x" giving the start page', async () => {
  const sw = runServiceWorker();
  await sw.fire('install');
  const downloadsAfterInstall = sw.downloads.length;

  const ask = async (address) => {
    const response = await sw.fire('fetch', { request: { url: BASE + address, method: 'GET' } });
    return response.text();
  };
  const indexHtml = fs.readFileSync(path.join(APP_FOLDER, 'index.html'), 'latin1');
  assert.equal(await ask(''), indexHtml);
  assert.equal(await ask('index.html'), indexHtml);
  assert.equal(await ask('?source=home-screen'), indexHtml);
  assert.equal(await ask('js/db.js'), fs.readFileSync(path.join(APP_FOLDER, 'js', 'db.js'), 'latin1'));
  // None of that went to the network.
  assert.equal(sw.downloads.length, downloadsAfterInstall);
});

test('only the "database is newer" message makes a waiting version take over', async () => {
  const sw = runServiceWorker();
  await sw.fire('install');
  await sw.fire('activate');
  await sw.fire('message', { data: 'something else' });
  assert.equal(sw.skipWaitingCalls, 0);
  await sw.fire('message', { data: 'take-over-now' });
  assert.equal(sw.skipWaitingCalls, 1);

  // And nothing switches open copies of the app over behind their back.
  assert.doesNotMatch(SW_SOURCE.replace(/\/\/.*$/gm, ''), /clients\.claim/);
});
