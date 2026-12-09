// The service worker: keeps a copy of every app file on the phone, so
// Herd Log opens and works with no signal.
//
// The browser runs this file in the background, separately from the page.
// It is registered by js/offline.js. It sits at the top of app/ so that it
// looks after every file of the app (a service worker only looks after
// files in its own folder and below).
//
// How a version goes through its life:
//
// 1. "install": the browser has found a new or changed sw.js. We download
//    every app file into a new cache (a store of saved files) named after
//    VERSION, e.g. "herd-log-v2". If any file fails, the install fails, the
//    new cache is thrown away, and the old version stays as it was.
//    If a cache with that name already exists (sw.js was changed but
//    VERSION was not bumped), the install is refused, so the running
//    version's files are never touched.
// 2. The new version then waits. The old version keeps running every open
//    copy of the app, so nothing changes while something is being entered.
// 3. "activate": once every copy of the app is closed, the next time the
//    app opens the new version takes over, and deletes the older caches.
//
// While a version is in charge, "fetch" answers every file request from its
// own cache first (so the app opens instantly offline), and only goes to
// the network for a file that is not in the cache.
//
// The one exception to step 2: when the database is newer than the app
// ("Reload to update the app", see js/main.js), the page asks the waiting
// version to take over at once, so that a reload runs it.

// BUMP THIS BY HAND whenever any file in app/ changes and you publish
// (see README.md). Changing this line is what makes the browser notice a
// new version and download all the files again.
const VERSION = 2;

// The cache this version keeps its files in.
const CACHE_NAME = 'herd-log-v' + VERSION;

// The list of SQL files the app applies. The SQL files themselves are not
// typed into APP_FILES: they are read from this list when installing.
const SQL_LIST = 'sql/files.json';

// Every other file the app needs, relative to this file. A test
// (tests/offline-cache-list.test.js) fails if a file in app/ is missing
// here, so add new files here when you add them to app/.
//
// "./" is the start page, index.html. It is saved under "./" because that
// is the address the app is opened at (and some hosts redirect
// "index.html" to "./").
const APP_FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'css/style.css',
  'js/main.js',
  'js/offline.js',
  'js/router.js',
  'js/storage.js',
  'js/db.js',
  'js/db-worker.js',
  'js/sql-files.js',
  'js/views/animals.js',
  'js/views/due.js',
  'js/views/birth.js',
  'js/views/vaccination.js',
  'js/views/sale.js',
  'js/views/death.js',
  'js/views/purchase.js',
  'js/views/export.js',
  'js/views/not-found.js',
  'vendor/sqlite-wasm/sqlite3.mjs',
  'vendor/sqlite-wasm/sqlite3.wasm',
];

// ---- 1. Install: download the whole version ----

self.addEventListener('install', (event) => {
  // The browser waits for this to finish. If it fails, the install fails.
  event.waitUntil(downloadAllFiles());
});

async function downloadAllFiles() {
  // Refuse to install if this version's cache already exists. That happens
  // when sw.js was changed but VERSION was not bumped: the browser still
  // installs the changed sw.js, but CACHE_NAME is then the cache the
  // running version is using. Writing into it would mix old and new files,
  // and the clean-up below would delete it if a download failed, so the
  // app would no longer open offline. Refusing leaves the running version
  // exactly as it was. This check is outside the "try" on purpose, so that
  // the clean-up below never runs for it.
  if (await caches.has(CACHE_NAME)) {
    throw new Error(CACHE_NAME + ' already exists: bump VERSION in sw.js');
  }

  try {
    // First the list of SQL files, so we know which ones to download.
    const sqlListResponse = await downloadFile(SQL_LIST);
    const sqlFiles = await sqlListResponse.clone().json();
    const otherFiles = APP_FILES.concat(sqlFiles.map((name) => 'sql/' + name));

    // Download everything before saving anything. Promise.all fails as
    // soon as one download fails.
    const responses = await Promise.all(otherFiles.map(downloadFile));

    // Save it all into this version's cache.
    const cache = await caches.open(CACHE_NAME);
    await cache.put(SQL_LIST, sqlListResponse);
    for (let i = 0; i < otherFiles.length; i++) {
      await cache.put(otherFiles[i], responses[i]);
    }
  } catch (error) {
    // Something failed (e.g. the signal dropped halfway). Throw away the
    // half-filled new cache. It is this install's own cache (the check
    // above makes sure it did not exist before), so the old version's
    // cache is not touched.
    await caches.delete(CACHE_NAME);
    throw error;
  }
}

// Downloads one file from the server. cache: 'reload' makes the browser
// ask the server, not hand back an old copy from its own web cache, so the
// files really are this version's. Throws if the server does not send it.
async function downloadFile(file) {
  const response = await fetch(new Request(file, { cache: 'reload' }));
  if (!response.ok) {
    throw new Error('could not download ' + file + ' (' + response.status + ')');
  }
  return response;
}

// ---- 2. Waiting: the one exception ----

// The page sends 'take-over-now' only when the database is newer than the
// app (see js/offline.js). Then this waiting version takes over at once,
// so that reloading the page runs it. Nothing else calls skipWaiting().
self.addEventListener('message', (event) => {
  if (event.data === 'take-over-now') {
    self.skipWaiting();
  }
});

// ---- 3. Activate: delete older versions ----

self.addEventListener('activate', (event) => {
  event.waitUntil(deleteOlderCaches());
});

async function deleteOlderCaches() {
  const names = await caches.keys();
  for (const name of names) {
    if (name.startsWith('herd-log-') && name !== CACHE_NAME) {
      await caches.delete(name);
    }
  }
}

// ---- Answering file requests: cache first ----

self.addEventListener('fetch', (event) => {
  // Only plain file downloads (GET) are answered from the cache.
  if (event.request.method !== 'GET') {
    return;
  }
  event.respondWith(cacheFirst(event.request));
});

async function cacheFirst(request) {
  // Only this version's cache, so old and new files are never mixed.
  const cache = await caches.open(CACHE_NAME);

  // index.html is saved under "./" (see APP_FILES).
  let address = request.url;
  if (new URL(address).pathname === new URL('index.html', self.registration.scope).pathname) {
    address = self.registration.scope;
  }

  // ignoreSearch: "./?anything" is still the start page.
  const saved = await cache.match(address, { ignoreSearch: true });
  if (saved) {
    return saved;
  }
  // Not saved (should not happen for app files): try the network.
  return fetch(request);
}
