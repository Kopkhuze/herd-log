// Shown when the address hash is not a known view, e.g. "#/nope".
// The menu is still there, so you can carry on from it.

// Fills the content area (the <main> element) with this view.
export function showNotFound(content) {
  content.innerHTML = `
    <h2>Page not found</h2>
    <p>Choose a page from the menu.</p>
  `;
}
