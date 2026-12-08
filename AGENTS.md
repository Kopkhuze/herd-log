# Herd Log

Offline cattle logging web app. Plan: `_docs/plan.md`.

## Commands

- `npm test` - run all tests (Node's built-in test runner, files ending in `.test.js`)
- `npm start` - serve `app/` at http://localhost:8000

Requires Node.js 22.13 or newer. Run `npm test` before reporting a task done.

## Rules

- Plain HTML + JavaScript, no framework, no build step
- Do not add a dependency without asking
- Records are only ever added, never edited or deleted
- Business rules (status, due dates, corrections) go in SQL files,
  with tests
- Keep JavaScript simple and commented: the owner reviews every change
- Commit regularly

## Documents

- `_docs/plan.md` - what we are building and why
- `_docs/process.md` - how work is organized