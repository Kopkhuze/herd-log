# Herd Log

An offline web app for logging cattle births, purchases, vaccinations,
sales and deaths. See `_docs/plan.md` for what is being built and why.

Plain HTML + JavaScript, no framework, no build step.

## Requirements

[Node.js](https://nodejs.org/) version 22.13 or newer (the LTS version is
fine; the tests need its built-in SQLite module, `node:sqlite`). Node is only used to run the tests and the local server; the app
itself runs in the browser. There is nothing else to install.

## Running the app

```
npm start
```

Then open <http://localhost:8000> in a browser. Press Ctrl+C to stop
the server.

## Running the tests

```
npm test
```

This uses Node's built-in test runner. It runs every file whose name
ends in `.test.js`.

Tests that need a database use `openTestDatabase()` from
`tests/database-helper.js`: a new in-memory database with every file in
`app/sql/` applied, by the same code the app uses.

Note: the tests use Node's own SQLite, which is a different version from
the browser's (3.55.0, see `app/vendor/sqlite-wasm/VERSION.md`). A
passing test means the SQL works on Node's SQLite version. When SQL uses
a newer SQLite feature, check it in the browser too.

## Changing the database

Database changes are numbered SQL files in `app/sql/`, applied in order
when the app starts. See [`app/sql/README.md`](app/sql/README.md) for how
to add one. **Never edit, rename or delete a SQL file once it is
committed**: add a new file to fix a mistake.

## Offline use and new versions

A service worker (`app/sw.js`) keeps a copy of every app file in the
browser, so the app opens and works with no signal. It can also be
installed from Chrome ("Install Herd Log"), using
`app/manifest.webmanifest` and the icons in `app/icons/`.

**Bump the version when publishing.** Whenever any file in `app/` has
changed and you publish, add 1 to `VERSION` at the top of `app/sw.js`
(e.g. `const VERSION = 1;` becomes `const VERSION = 2;`), in the same
commit. Without the bump, phones never download the changed files.
With it, an open app downloads the new version in the background, keeps
running the old one, and switches the next time the app is opened.
If you change `app/sw.js` but forget the bump, phones refuse the update
(the install fails with "herd-log-vN already exists: bump VERSION") and
keep running the old version, so bump and publish again.

**Adding a file to `app/`:** add it to `APP_FILES` in `app/sw.js`, or
`npm test` fails. SQL files are the exception: the service worker reads
them from `app/sql/files.json` by itself.

**While developing,** the cache would keep showing your old files. In
Chrome, open DevTools > Application > Service workers and tick
"Bypass for network": each reload then loads your latest files from
`npm start`. (Do not rely on "Update on reload": it reinstalls the
service worker on every reload without a `VERSION` bump, which is now
refused.)

**The icons** in `app/icons/` are made by `node scripts/make-icons.js`
(white "HL" on the app green). Run it again only to change them.

## Folder layout

```
app/            the web app: everything the browser loads
  index.html    the start page
  sw.js         the service worker: keeps the app working offline
  manifest.webmanifest  name and icons for installing the app
  icons/        placeholder app icons (192 and 512 px PNG)
  js/           JavaScript for the pages
  sql/          SQL for the database and business rules, applied in
                order on start-up (list: files.json)
  vendor/
    sqlite-wasm/  SQLite for the browser, downloaded from sqlite.org
                  (version and download address: VERSION.md there)
scripts/
  serve.js      the local server used by "npm start"
  make-icons.js makes the placeholder icons in app/icons/
tests/          tests, run with "npm test"
  offline-cache-list.test.js  checks app/sw.js and its list of files
  database-helper.js  openTestDatabase() for tests
  sql-examples/       example SQL files for testing the runner
_docs/          plan and process documents
```
