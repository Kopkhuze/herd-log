# Database changes

Every change to the database (new tables, views, triggers) is a numbered
SQL file in this folder. When the app starts, it applies each listed file
it has not applied yet, in number order, and records it in the table
`applied_sql_files`. The code that does this is `app/js/sql-files.js`.

## Adding a database change

1. Add the next numbered file: three digits, a hyphen, then lower-case
   words joined by hyphens, e.g. `001-create-animals.sql`,
   `002-add-events.sql`
2. Add its name to the end of the list in `files.json`, e.g.
   `["001-create-animals.sql", "002-add-events.sql"]`
3. Run `npm test`: it checks the names and the list

A file contains plain SQL only: no `begin` or `commit` (each file is
already run in its own transaction, so either all of it is saved or none
of it), and no `?` parameters.

## Never change a committed file

**Once a file is committed, never edit, rename or delete it.** Phones
that have already applied it will not apply it again, so a change to it
would never reach them, and their database would differ from everyone
else's. To fix a mistake, add a new file that fixes it.

A file that has not been committed yet (so no phone has applied it) can
still be fixed in place.
