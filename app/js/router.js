// Shows the right view for the address hash, e.g. "#/sale" shows the
// Sale view.
//
// Herd Log is one page. The menu in index.html is a list of links like
// <a href="#/sale">. Tapping one only changes the hash, so the page does
// not reload and the database (db.js) stays open. The browser then fires
// a "hashchange" event, and we draw the matching view into
// <main id="content">. Back, Forward and reload change or keep the hash
// too, so they work the same way.

import { showAnimals } from './views/animals.js';
import { showDue } from './views/due.js';
import { showBirth } from './views/birth.js';
import { showVaccination } from './views/vaccination.js';
import { showSale } from './views/sale.js';
import { showDeath } from './views/death.js';
import { showPurchase } from './views/purchase.js';
import { showExport } from './views/export.js';
import { showNotFound } from './views/not-found.js';

// Every view, in menu order. The name is the part of the hash after "#/".
// Each function is given the content area and fills it.
export const VIEWS = {
  animals: showAnimals,
  due: showDue,
  birth: showBirth,
  vaccination: showVaccination,
  sale: showSale,
  death: showDeath,
  purchase: showPurchase,
  export: showExport,
};

// The view shown when there is no hash: the first menu item.
const FIRST_VIEW = 'animals';

// Turns a hash into a view name, or null if there is no such view.
//   ''          -> 'animals'  (no hash: the first view)
//   '#/sale'    -> 'sale'
//   '#/nope'    -> null       (shows "Page not found")
// This has no browser-only code, so the Node tests check it.
export function viewNameFromHash(hash) {
  if (hash === '' || hash === '#' || hash === '#/') {
    return FIRST_VIEW;
  }
  if (!hash.startsWith('#/')) {
    return null;
  }
  const name = hash.slice(2);
  // Object.hasOwn, not "name in VIEWS", so that names like "toString"
  // (which every object has) are not mistaken for views.
  if (Object.hasOwn(VIEWS, name)) {
    return name;
  }
  return null;
}

// Shows the view for the current hash now, and again every time the
// hash changes. Called once, by main.js, when the page loads.
export function startRouter() {
  window.addEventListener('hashchange', showCurrentView);
  showCurrentView();
}

function showCurrentView() {
  const name = viewNameFromHash(window.location.hash);
  const content = document.getElementById('content');
  if (name) {
    VIEWS[name](content);
  } else {
    showNotFound(content);
  }
  markCurrentMenuItem(name);
}

// Marks the menu link for the view on screen (style.css makes it look
// different), and unmarks the others. With no view (page not found),
// no link is marked.
function markCurrentMenuItem(name) {
  for (const link of document.querySelectorAll('nav a')) {
    if (link.getAttribute('href') === '#/' + name) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}
