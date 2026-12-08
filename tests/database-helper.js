// Helpers for tests that need a database. Not a test itself (its name
// does not end in .test.js).
//
// Most tests only need openTestDatabase():
//
//   import { openTestDatabase } from './database-helper.js';
//
//   test('a new animal is listed', async () => {
//     const db = await openTestDatabase();
//     db.exec("insert into animals (tag) values ('A12')");
//     const rows = db.prepare('select tag from animals').all();
//     assert.deepEqual(rows.map((row) => row.tag), ['A12']);
//   });
//
// Each call gives a new, empty database in memory, with every file in
// app/sql/files.json applied by the same code the browser uses
// (app/js/sql-files.js). It disappears when the test ends.
//
// Note: this is Node's own SQLite (node:sqlite), not the browser's build.
// Their versions differ, see README.md.

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { applySqlFiles } from '../app/js/sql-files.js';

// The app's SQL folder.
export const APP_SQL_FOLDER = path.resolve(import.meta.dirname, '..', 'app', 'sql');

// A new in-memory database with every file from sqlFolder applied
// (the app's own files unless another folder is given).
export async function openTestDatabase(sqlFolder = APP_SQL_FOLDER) {
  const db = new DatabaseSync(':memory:');
  await applySqlFiles(makeRunSql(db), makeReadFile(sqlFolder));
  return db;
}

// Makes a runSql(sql, params) for a node:sqlite database that works like
// the browser's (app/js/db.js): it runs one statement and returns its
// rows, or runs a whole file of statements.
export function makeRunSql(db) {
  return function runSql(sql, params = []) {
    // prepare() only reads the first statement and silently ignores the
    // rest, so check whether that first statement is all of the SQL.
    const statement = db.prepare(sql);
    if (statement.sourceSQL.trim() === sql.trim()) {
      return statement.all(...params);
    }
    // Several statements (a whole SQL file): exec() runs them all.
    // It cannot take "?" parameters or give rows back.
    if (params.length > 0) {
      throw new Error('parameters can only be used with a single statement');
    }
    db.exec(sql);
    return [];
  };
}

// Makes a readFile(name) that reads files from one folder.
export function makeReadFile(folder) {
  return function readFile(name) {
    return fs.readFile(path.join(folder, name), 'utf8');
  };
}
