// Connects the page to the service worker (../sw.js), which keeps the
// app's files on the phone so the app works with no signal. See sw.js for
// how new versions are downloaded and when they take over.

// Tells the browser about the service worker. Called once, by main.js,
// when the page loads. The browser then installs it (first visit), or
// checks in the background whether there is a new version.
export function startOfflineSupport() {
  // Very old browsers have no service workers. The app still works
  // online there, just not offline.
  if (!('serviceWorker' in navigator)) {
    return;
  }
  // The address is worked out from this file's own address, so it is
  // right wherever the app is hosted.
  const address = new URL('../sw.js', import.meta.url);
  navigator.serviceWorker.register(address).catch((error) => {
    // Not shown on the page: the app still works, just not offline.
    console.warn('Herd Log could not be set up for offline use:', error);
  });
}

// Used only when the database is newer than this copy of the app (see
// main.js). Asks a new version that is waiting to take over at once, so
// that reloading the page runs the new version. Normally a new version
// waits until the app is closed and opened again, so that nothing changes
// while something is being entered; here nothing can be entered anyway.
export async function useNewVersionOnReload() {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) {
    return;
  }

  // A new version is already downloaded and waiting: tell it now.
  if (registration.waiting) {
    registration.waiting.postMessage('take-over-now');
    return;
  }

  // Otherwise a new version may still be downloading, or not found yet.
  // Tell it as soon as it has finished downloading.
  if (registration.installing) {
    tellWhenDownloaded(registration.installing);
  }
  registration.addEventListener('updatefound', () => {
    tellWhenDownloaded(registration.installing);
  });
  // Ask the server now whether there is a new version. If this fails
  // (e.g. no signal), there is nothing more to do.
  registration.update().catch(() => {});
}

// Waits for a new version to finish downloading, then tells it to take
// over at once.
function tellWhenDownloaded(worker) {
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') {
      worker.postMessage('take-over-now');
    }
  });
}
