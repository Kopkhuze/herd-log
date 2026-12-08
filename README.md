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

## Folder layout

```
app/            the web app: everything the browser loads
  index.html    the start page
  js/           JavaScript for the pages
  sql/          SQL for the database and business rules, applied in
                order on start-up (list: files.json)
  vendor/
    sqlite-wasm/  SQLite for the browser, downloaded from sqlite.org
                  (version and download address: VERSION.md there)
scripts/
  serve.js      the local server used by "npm start"
tests/          tests, run with "npm test"
  database-helper.js  openTestDatabase() for tests
  sql-examples/       example SQL files for testing the runner
_docs/          plan and process documents
```
