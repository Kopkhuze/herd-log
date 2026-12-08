// Tests for the runner that applies numbered SQL files
// (app/js/sql-files.js), using the example folders in tests/sql-examples/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { applySqlFiles } from '../app/js/sql-files.js';
import { openTestDatabase, makeRunSql, makeReadFile, APP_SQL_FOLDER } from './database-helper.js';

const EXAMPLES = path.resolve(import.meta.dirname, 'sql-examples');

// Applies the files in one example folder (e.g. 'good') to db.
function applyExample(db, folderName) {
  return applySqlFiles(makeRunSql(db), makeReadFile(path.join(EXAMPLES, folderName)));
}

// The tracking table's rows, in the order they were added.
function appliedRows(db) {
  return db.prepare('select file_name, applied_at from applied_sql_files order by rowid').all();
}

// The names of the tables and triggers in db, sorted.
function tableNames(db) {
  const rows = db.prepare("select name from sqlite_master where type in ('table', 'trigger') order by name").all();
  return rows.map((row) => row.name);
}

test('files are applied in order and recorded with a UTC time', async () => {
  const db = new DatabaseSync(':memory:');
  const applied = await applyExample(db, 'good');

  assert.deepEqual(applied, ['001-create-animals.sql', '002-count-animals.sql']);
  const rows = appliedRows(db);
  assert.deepEqual(rows.map((row) => row.file_name), applied);
  for (const row of rows) {
    assert.match(row.applied_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  }
});

test('a file with comments, several statements and a trigger is applied whole', async () => {
  const db = new DatabaseSync(':memory:');
  await applyExample(db, 'good');

  // The trigger from 002 exists and works.
  db.exec("insert into animals (tag) values ('A1'), ('A2')");
  assert.equal(db.prepare('select total from animal_count').get().total, 2);
});

test('a second run applies nothing and keeps the original records', async () => {
  const db = new DatabaseSync(':memory:');
  await applyExample(db, 'good');
  const before = appliedRows(db);

  const applied = await applyExample(db, 'good');

  assert.deepEqual(applied, []);
  assert.deepEqual(appliedRows(db), before);
});

test('a failing file is rolled back, not recorded, and stops later files', async () => {
  const db = new DatabaseSync(':memory:');

  await assert.rejects(applyExample(db, 'broken'), (error) => {
    assert.equal(error.name, 'SqlFileFailed');
    assert.equal(error.fileName, '002-broken.sql');
    assert.match(error.message, /^002-broken\.sql: .*syntax error/);
    return true;
  });

  // 001 stays applied; nothing from 002 (events) or 003 (sales) is saved.
  assert.deepEqual(appliedRows(db).map((row) => row.file_name), ['001-create-animals.sql']);
  assert.deepEqual(tableNames(db), ['animals', 'applied_sql_files']);
});

test('after the failing file is fixed, the next run applies it and the rest', async () => {
  // Work on a copy of the broken example, so the fix does not touch it.
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'herd-log-sql-'));
  try {
    await fs.cp(path.join(EXAMPLES, 'broken'), folder, { recursive: true });
    const db = new DatabaseSync(':memory:');
    const runSql = makeRunSql(db);
    const readFile = makeReadFile(folder);
    await assert.rejects(applySqlFiles(runSql, readFile));

    await fs.writeFile(path.join(folder, '002-broken.sql'), 'create table events (id integer primary key);\n');
    const applied = await applySqlFiles(runSql, readFile);

    assert.deepEqual(applied, ['002-broken.sql', '003-create-sales.sql']);
    assert.deepEqual(tableNames(db), ['animals', 'applied_sql_files', 'events', 'sales']);
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
});

test('a database updated by a newer copy of the app is refused and left alone', async () => {
  const db = new DatabaseSync(':memory:');
  await applyExample(db, 'good');
  const before = appliedRows(db);

  // The "older copy" lists only 001, but the database has 002 applied.
  await assert.rejects(applyExample(db, 'older'), (error) => {
    assert.equal(error.name, 'DatabaseNewer');
    assert.match(error.message, /002-count-animals\.sql/);
    return true;
  });
  assert.deepEqual(appliedRows(db), before);
});

test('with no files listed, only the tracking table is created', async () => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'herd-log-sql-'));
  try {
    await fs.writeFile(path.join(folder, 'files.json'), '[]');
    const db = await openTestDatabase(folder);
    assert.deepEqual(tableNames(db), ['applied_sql_files']);
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
});

test('openTestDatabase applies every file the app lists', async () => {
  const db = await openTestDatabase();
  const listed = JSON.parse(await fs.readFile(path.join(APP_SQL_FOLDER, 'files.json'), 'utf8'));
  assert.deepEqual(appliedRows(db).map((row) => row.file_name), listed);
});
