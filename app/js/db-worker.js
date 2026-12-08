// The database worker: opens the SQLite database and runs SQL for the page.
//
// SQLite's opfs-sahpool storage only works inside a Web Worker, so the
// database lives here. The page never calls this file directly: it sends
// messages through js/db.js (use runSql from there).
//
// Each message from the page looks like { id, sql, params }.
// Each answer looks like { id, rows } or { id, error: { name, message } }.

import sqlite3InitModule from '../vendor/sqlite-wasm/sqlite3.mjs';

// The database file name. It is set here and nowhere else.
const DB_FILE = '/herd-log.sqlite3';

// If sqlite3.wasm cannot be loaded (for example the file is missing),
// SQLite's start-up never finishes and never reports the error: the error
// only appears as an "unhandled" one. So catch unhandled errors here and
// use them to stop opening the database, with that error as the reason.
let stopOpening;
const loadFailed = new Promise((resolve, reject) => { stopOpening = reject; });
self.addEventListener('unhandledrejection', (event) => stopOpening(event.reason));

// Start opening the database as soon as the worker starts.
// "database" is a promise: it becomes the open database, or the error that
// stopped it opening. Every message below waits for it first.
const database = openDatabase();

// Stops the browser reporting "uncaught error" before the first message
// arrives. The error is still passed on to the page with each answer.
database.catch(() => {});

async function openDatabase() {
  // Wait for SQLite to load, or for loading to fail (see above).
  const sqlite3 = await Promise.race([sqlite3InitModule(), loadFailed]);
  const pool = await installStorage(sqlite3);
  return new pool.OpfsSAHPoolDb(DB_FILE);
}

// Sets up the opfs-sahpool storage (files in the browser's private file
// system). Only one tab at a time can hold these files. When the page is
// reloaded, the old page may still hold them for a moment, so if they are
// busy we wait and try again, for up to 3 seconds. If they are still busy
// after that, another tab has them, and the error goes to the page.
//
// Options:
// - preserveOnInitFailure: IMPORTANT. Without it, SQLite deletes all of
//   its stored files (the whole database) when it fails to start.
// - forceReinitIfPreviouslyFailed: lets us try again after a failure.
async function installStorage(sqlite3) {
  const options = { preserveOnInitFailure: true, forceReinitIfPreviouslyFailed: true };
  for (let attempt = 1; ; attempt++) {
    try {
      return await sqlite3.installOpfsSAHPoolVfs(options);
    } catch (error) {
      const filesBusy = error.name === 'NoModificationAllowedError';
      if (!filesBusy || attempt === 10) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}

// Runs one SQL statement sent by the page and sends back the result rows,
// each row as an object, e.g. [{ id: 1, name: 'Daisy' }].
self.onmessage = async (event) => {
  const { id, sql, params } = event.data;
  try {
    const db = await database;
    const rows = db.exec({
      sql: sql,
      bind: params,
      rowMode: 'object',
      returnValue: 'resultRows',
    });
    self.postMessage({ id, rows });
  } catch (error) {
    // Errors cannot be sent between page and worker as they are,
    // so send their name and message.
    self.postMessage({ id, error: { name: error.name, message: error.message } });
  }
};
