// Brings the database up to date by applying the numbered SQL files in
// app/sql/, each one once and in number order.
//
// The list of files to apply is app/sql/files.json (a static web host
// cannot list a folder, so the list is written down). Each file that is
// applied gets a row in the table applied_sql_files, so it is never run
// again. See app/sql/README.md for how to add a file.
//
// This file has no browser-only code, so the Node tests use it too. The
// caller passes in two functions:
//
//   runSql(sql, params)  runs SQL (one statement, or a whole file of
//                        statements) and returns the result rows
//   readFile(name)       returns the text of a file in app/sql/,
//                        e.g. readFile('files.json')
//
// The browser passes ones that use the database worker and fetch (see
// db.js), the tests pass ones that use node:sqlite and fs (see
// tests/database-helper.js).

// Creates the table that records which files have been applied, if it is
// not there yet. applied_at is the UTC date and time, e.g.
// 2026-12-08T09:30:00Z. Rows are only ever added to this table.
const CREATE_TRACKING_TABLE = `
  create table if not exists applied_sql_files (
    file_name text primary key,
    applied_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  )`;

// Applies every listed file that has not been applied yet, in list order.
// Returns the names of the files it applied (empty if there were none).
//
// If something goes wrong it throws an error, and applies nothing more:
// - error.name 'SqlFileFailed': a file could not be applied. Its changes
//   were rolled back and it was not recorded. error.fileName is the file,
//   error.message is "<file name>: <reason>"
// - error.name 'DatabaseNewer': the database records a file that is not
//   in the list, so it was updated by a newer copy of the app
// - any other error: the database could not be used at all (for example
//   it is open in another tab)
export async function applySqlFiles(runSql, readFile) {
  await runSql(CREATE_TRACKING_TABLE);

  const listed = JSON.parse(await readFile('files.json'));
  const rows = await runSql('select file_name from applied_sql_files');
  const applied = rows.map((row) => row.file_name);

  // A file recorded in the database but not listed here means a newer copy
  // of the app has updated this database. Running older code on it could
  // damage the data, so stop.
  for (const fileName of applied) {
    if (!listed.includes(fileName)) {
      const error = new Error('the database has applied ' + fileName + ', which this copy of the app does not list');
      error.name = 'DatabaseNewer';
      throw error;
    }
  }

  const newlyApplied = [];
  for (const fileName of listed) {
    if (!applied.includes(fileName)) {
      await applyOneFile(runSql, readFile, fileName);
      newlyApplied.push(fileName);
    }
  }
  return newlyApplied;
}

// Applies one file and records it, together in one transaction: either
// both are saved, or neither is.
async function applyOneFile(runSql, readFile, fileName) {
  try {
    const sql = await readFile(fileName);
    await runSql('begin');
    try {
      // The whole file is run in one go, not split on ";", so that
      // "create trigger ... begin ... end;" blocks work.
      await runSql(sql);
      await runSql('insert into applied_sql_files (file_name) values (?)', [fileName]);
      await runSql('commit');
    } catch (error) {
      await rollBack(runSql);
      throw error;
    }
  } catch (error) {
    const fileError = new Error(fileName + ': ' + error.message);
    fileError.name = 'SqlFileFailed';
    fileError.fileName = fileName;
    throw fileError;
  }
}

// Undoes everything since "begin". Some errors make SQLite roll back by
// itself, and then "rollback" fails with "no transaction is active": that
// is fine, the changes are already undone, so that failure is ignored.
async function rollBack(runSql) {
  try {
    await runSql('rollback');
  } catch (error) {
    // Already rolled back.
  }
}
