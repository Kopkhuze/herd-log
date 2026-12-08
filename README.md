# Herd Log

An offline web app for logging cattle births, purchases, vaccinations,
sales and deaths. See `_docs/plan.md` for what is being built and why.

Plain HTML + JavaScript, no framework, no build step.

## Requirements

[Node.js](https://nodejs.org/) version 22 or newer (the LTS version is
fine). Node is only used to run the tests and the local server; the app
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

## Folder layout

```
app/            the web app: everything the browser loads
  index.html    the start page
  js/           JavaScript for the pages
  sql/          SQL for the database and business rules
  vendor/
    sqlite-wasm/  SQLite for the browser, downloaded from sqlite.org
                  (version and download address: VERSION.md there)
scripts/
  serve.js      the local server used by "npm start"
tests/          tests, run with "npm test"
_docs/          plan and process documents
```
