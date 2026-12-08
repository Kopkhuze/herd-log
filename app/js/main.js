// Start-up for the start page (index.html).
// Shows two status lines: whether storage is kept, and whether the
// database opened. They are separate on purpose, so one can be removed
// without touching the other.

import { databaseReady, isOpenInAnotherTab } from './db.js';
import { askToKeepStorage } from './storage.js';

showStorageStatus();
showDatabaseStatus();

async function showStorageStatus() {
  const message = await askToKeepStorage();
  document.getElementById('storage-status').textContent = message;
}

async function showDatabaseStatus() {
  const line = document.getElementById('database-status');
  try {
    const version = await databaseReady();
    line.textContent = 'Database ready - SQLite ' + version;
  } catch (error) {
    if (isOpenInAnotherTab(error)) {
      line.textContent = 'Herd Log is already open in another tab. Close it and reload this page.';
    } else if (error.name === 'DatabaseNewer') {
      line.textContent = 'This database is newer than this copy of Herd Log. Reload to update the app.';
    } else if (error.name === 'SqlFileFailed') {
      // error.message starts with the file name, e.g. "002-x.sql: syntax error"
      line.textContent = 'Database could not be updated: ' + error.message;
    } else {
      line.textContent = 'Database could not be opened: ' + error.message;
    }
  }
}
