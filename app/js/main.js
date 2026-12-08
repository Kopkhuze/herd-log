// Start-up for the start page (index.html).
// Shows two status lines: whether storage is kept, and whether the
// database opened. They are separate on purpose, so one can be removed
// without touching the other.

import { runSql, isOpenInAnotherTab } from './db.js';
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
    const rows = await runSql('select sqlite_version() as version');
    line.textContent = 'Database ready - SQLite ' + rows[0].version;
  } catch (error) {
    if (isOpenInAnotherTab(error)) {
      line.textContent = 'Herd Log is already open in another tab. Close it and reload this page.';
    } else {
      line.textContent = 'Database could not be opened: ' + error.message;
    }
  }
}
