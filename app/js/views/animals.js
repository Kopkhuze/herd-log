// The Animals view. For now only a placeholder: issue #9 fills it in.

// Fills the content area (the <main> element) with this view.
export function showAnimals(content) {
  content.innerHTML = `
    <h2>Animals</h2>
    <p>Coming soon</p>
    <!-- Does nothing yet: adding an existing animal is #7. -->
    <button type="button">Add existing animal</button>
  `;
}
