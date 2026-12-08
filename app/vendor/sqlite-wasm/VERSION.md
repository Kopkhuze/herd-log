# SQLite WebAssembly build

- SQLite version: 3.55.0
- Downloaded from: https://sqlite.org/2026/sqlite-wasm-3550000.zip
- SHA3-256 of the zip (as listed on https://sqlite.org/download.html):
  `68eef3b3770c4ef772997ebd304d1a2eb0e9a6076118f290675c233877013b6a`
- Downloaded: 2026-12-08

Files taken unchanged from the zip:

- `sqlite3.mjs` (from `jswasm/`): SQLite's JavaScript, as a module
- `sqlite3.wasm` (from `jswasm/`): SQLite itself, compiled to WebAssembly
- `README.txt`: the release's own readme

The other files in the zip (demos, tests, other variants) are not used.

## Updating SQLite

1. Download the new `sqlite-wasm-*.zip` from https://sqlite.org/download.html
   and check its SHA3-256 against that page
2. Replace the three files above with the ones from the new zip
3. Update this note
4. Run the app and check the page shows the new version
