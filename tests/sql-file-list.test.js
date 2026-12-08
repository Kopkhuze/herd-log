// Checks app/sql/files.json, the list of SQL files the app applies,
// against the .sql files actually in app/sql/.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_SQL_FOLDER } from './database-helper.js';

// Three digits, a hyphen, then lower-case words joined by hyphens.
const NAME_PATTERN = /^\d{3}-[a-z0-9]+(-[a-z0-9]+)*\.sql$/;

// Returns a list of problems (as sentences naming the file), or an empty
// list if there are none. listed: the names in files.json. inFolder: the
// names of the .sql files in the folder.
function findListProblems(listed, inFolder) {
  const problems = [];
  for (const name of inFolder) {
    if (!listed.includes(name)) {
      problems.push(name + ' is in app/sql/ but missing from files.json');
    }
  }
  const numbersSeen = new Map();
  let previousNumber = -1;
  for (const name of listed) {
    if (!inFolder.includes(name)) {
      problems.push(name + ' is listed in files.json but the file does not exist');
    }
    if (!NAME_PATTERN.test(name)) {
      problems.push(name + ' does not match the pattern NNN-short-description.sql');
      continue;
    }
    const number = Number(name.slice(0, 3));
    if (numbersSeen.has(number)) {
      problems.push(name + ' has the same number as ' + numbersSeen.get(number));
    } else if (number < previousNumber) {
      problems.push(name + ' is listed after a higher number: files.json must be in number order');
    }
    numbersSeen.set(number, name);
    previousNumber = Math.max(previousNumber, number);
  }
  return problems;
}

test('files.json lists exactly the SQL files in app/sql/, correctly named and in order', () => {
  const listed = JSON.parse(fs.readFileSync(path.join(APP_SQL_FOLDER, 'files.json'), 'utf8'));
  const inFolder = fs.readdirSync(APP_SQL_FOLDER).filter((name) => name.endsWith('.sql'));
  assert.deepEqual(findListProblems(listed, inFolder), []);
});

// The tests below check that the check itself catches each kind of mistake.

test('the list check accepts a correct list', () => {
  const names = ['001-create-animals.sql', '002-add-events.sql'];
  assert.deepEqual(findListProblems(names, names), []);
});

test('the list check catches a file missing from the list', () => {
  assert.deepEqual(findListProblems([], ['001-create-animals.sql']), [
    '001-create-animals.sql is in app/sql/ but missing from files.json',
  ]);
});

test('the list check catches a listed file that does not exist', () => {
  assert.deepEqual(findListProblems(['001-create-animals.sql'], []), [
    '001-create-animals.sql is listed in files.json but the file does not exist',
  ]);
});

test('the list check catches badly named files', () => {
  const badNames = ['1-animals.sql', '001_animals.sql', '001-Animals.sql', '001-.sql', '001-animals.SQL', '001-animals'];
  for (const name of badNames) {
    assert.deepEqual(findListProblems([name], [name]), [
      name + ' does not match the pattern NNN-short-description.sql',
    ]);
  }
});

test('the list check catches two files with the same number', () => {
  const names = ['001-create-animals.sql', '001-add-events.sql'];
  assert.deepEqual(findListProblems(names, names), [
    '001-add-events.sql has the same number as 001-create-animals.sql',
  ]);
});

test('the list check catches a list out of number order', () => {
  const names = ['002-add-events.sql', '001-create-animals.sql'];
  assert.deepEqual(findListProblems(names, names), [
    '001-create-animals.sql is listed after a higher number: files.json must be in number order',
  ]);
});
