// Start-up for the page (index.html), run once when the page loads.
// Shows the view for the address hash (see router.js), then two status
// lines: whether storage is kept, and whether the database opened. The
// status lines are separate on purpose, so one can be removed without
// touching the other.
//
// The database is opened here, once (importing db.js starts it). Moving
// between views never reloads the page, so it is never opened again.
//
// It also starts the service worker that keeps the app working offline
// (see offline.js and ../sw.js).

import { databaseReady, isOpenInAnotherTab } from './db.js';
import { askToKeepStorage } from './storage.js';
import { startRouter } from './router.js';
import { startOfflineSupport, useNewVersionOnReload } from './offline.js';

// The views do not wait for the database, so the menu and views still
// show if it fails to open.
startRouter();
startOfflineSupport();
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
      // Make sure the reload runs the new version (see offline.js).
      useNewVersionOnReload();
    } else if (error.name === 'SqlFileFailed') {
      // error.message starts with the file name, e.g. "002-x.sql: syntax error"
      line.textContent = 'Database could not be updated: ' + error.message;
    } else {
      line.textContent = 'Database could not be opened: ' + error.message;
    }
  }
}
