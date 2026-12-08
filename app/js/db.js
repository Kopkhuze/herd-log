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
