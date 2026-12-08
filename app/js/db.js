// The page's way to the database.
//
// The database runs in a separate worker (js/db-worker.js). This file
// starts that worker, sends it SQL, and hands back the answers.
//
// How to use it from another file in app/js/:
//
//   import { runSql } from './db.js';
//   const rows = await runSql('select * from animals where tag = ?', ['A12']);
//   // rows is a list of objects, e.g. [{ tag: 'A12', name: 'Daisy' }]
//
// The "?" marks are filled in, in order, from the list after the SQL.
// Always pass values this way, never by gluing them into the SQL text.
//
// Wait for databaseReady() (below) before your first runSql.

import { applySqlFiles } from './sql-files.js';

const worker = new Worker(new URL('./db-worker.js', import.meta.url), { type: 'module' });

// Requests sent to the worker that are still waiting for an answer,
// by request number.
const waiting = new Map();
let nextId = 1;

// Set if the worker itself could not start (for example a SQLite file is
// missing). After that, every runSql call fails with this error.
let workerError = null;

// Runs one SQL statement with its parameters and returns the result rows.
// If anything goes wrong, it throws an error with the reason.
export function runSql(sql, params = []) {
  if (workerError) {
    return Promise.reject(workerError);
  }
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, sql, params });
  });
}

// Waits until the database is up to date (every file in app/sql/ applied,
// see sql-files.js), then gives the SQLite version, e.g. '3.55.0'.
// Throws an error if the database could not be opened or updated.
//
// Code in other files must wait for this before running its own SQL,
// so that its tables exist:
//
//   import { databaseReady, runSql } from './db.js';
//   await databaseReady();
//   const rows = await runSql('select * from animals');
//
// It is safe to call as often as you like: the files are only applied
// once per page load, and every caller waits for that same work.
let readyPromise = null;
export function databaseReady() {
  if (!readyPromise) {
    readyPromise = updateDatabase();
  }
  return readyPromise;
}

async function updateDatabase() {
  await applySqlFiles(runSql, readSqlFile);
  const rows = await runSql('select sqlite_version() as version');
  return rows[0].version;
}

// Reads a file from app/sql/ over the network, e.g. readSqlFile('files.json').
async function readSqlFile(name) {
  const response = await fetch(new URL('../sql/' + name, import.meta.url));
  if (!response.ok) {
    throw new Error('could not load sql/' + name + ' (' + response.status + ' ' + response.statusText + ')');
  }
  return response.text();
}

// True if the error means the database is already open in another tab.
export function isOpenInAnotherTab(error) {
  return error.name === 'NoModificationAllowedError';
}

// An answer from the worker: find the request it belongs to and finish it.
worker.onmessage = (event) => {
  const { id, rows, error } = event.data;
  const request = waiting.get(id);
  waiting.delete(id);
  if (error) {
    const pageError = new Error(error.message);
    pageError.name = error.name;
    request.reject(pageError);
  } else {
    request.resolve(rows);
  }
};

// The worker could not start: fail every request that is waiting.
worker.onerror = (event) => {
  workerError = new Error(event.message || 'the database worker could not be started');
  for (const request of waiting.values()) {
    request.reject(workerError);
  }
  waiting.clear();
};
