// Checks the view-switching in app/js/router.js that has no browser-only
// code, and that the menu in index.html matches it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { VIEWS, viewNameFromHash } from '../app/js/router.js';

const APP_FOLDER = path.resolve(import.meta.dirname, '..', 'app');

// The menu the issue (#4) asks for: [hash name, label], in order.
const EXPECTED_MENU = [
  ['animals', 'Animals'],
  ['due', 'Due list'],
  ['birth', 'Birth'],
  ['vaccination', 'Vaccination'],
  ['sale', 'Sale'],
  ['death', 'Death'],
  ['purchase', 'Purchase'],
  ['export', 'Export'],
];

test('each view hash gives its view name', () => {
  for (const [name] of EXPECTED_MENU) {
    assert.equal(viewNameFromHash('#/' + name), name);
  }
});

test('no hash gives the first view, Animals', () => {
  assert.equal(viewNameFromHash(''), 'animals');
  assert.equal(viewNameFromHash('#'), 'animals');
  assert.equal(viewNameFromHash('#/'), 'animals');
});

test('an unknown hash gives no view (Page not found)', () => {
  const unknown = ['#/nope', '#sale', '#/Sale', '#/sale/', '#/toString', '#/__proto__'];
  for (const hash of unknown) {
    assert.equal(viewNameFromHash(hash), null, hash);
  }
});

test('the views table has the menu items, in menu order', () => {
  assert.deepEqual(Object.keys(VIEWS), EXPECTED_MENU.map(([name]) => name));
});

test('the menu in index.html has the expected links and labels, in order', () => {
  const html = fs.readFileSync(path.join(APP_FOLDER, 'index.html'), 'utf8');
  const links = [...html.matchAll(/<a href="#\/([^"]*)">([^<]*)<\/a>/g)];
  assert.deepEqual(links.map((match) => [match[1], match[2]]), EXPECTED_MENU);
});

// Pages must load their files with relative paths ("js/main.js", not
// "/js/main.js"), so the app still works when published in a sub-folder.
test('app files use no paths starting with "/"', () => {
  const problems = [];
  for (const file of fs.readdirSync(APP_FOLDER, { recursive: true })) {
    if (file.startsWith('vendor') || !/\.(html|js|css)$/.test(file)) {
      continue;
    }
    const text = fs.readFileSync(path.join(APP_FOLDER, file), 'utf8');
    if (text.includes('href="/') || text.includes('src="/')) {
      problems.push(file);
    }
  }
  assert.deepEqual(problems, []);
});
