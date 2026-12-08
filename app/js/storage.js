// Asks the browser to keep this site's storage permanently, so it is not
// cleared when the phone runs low on space.
//
// The browser may say no (Chrome decides by how the site is used, and often
// says no on localhost). That is a warning, not an error: the database
// still works, but the data is less safe.
//
// Returns the message to show on the page.
export async function askToKeepStorage() {
  let kept = false;
  try {
    kept = await navigator.storage.persist();
  } catch (error) {
    // navigator.storage is missing on some browsers and on pages that are
    // not HTTPS or localhost. Treat that the same as a "no".
    kept = false;
  }
  if (kept) {
    return 'Storage: kept permanently';
  }
  return 'Storage: may be cleared by the browser';
}
