# Herd Log — Version 1 Backlog

Tasks for version 1 only (see `_docs/plan.md`, section 2, and the stack in section 8). Each task is meant to fit in one session. Where a task needs something from an earlier one, its description says so.

Each event task (purchase, birth, vaccination, sale, death, correction) adds its own events to the animal detail page timeline and its own table to the CSV export.

---

## 1. Set up an empty project with one passing test
Goal: An empty project that runs a passing test with one command.
Description: Create the folder layout for a plain HTML + JavaScript app with no framework and no build step, and add a `README.md` explaining how to run it. Set up Node's built-in test runner so `npm test` runs one trivial passing test, and add a command that serves the app locally so a blank page opens in the browser.

## 2. Load SQLite in the browser with saved storage
Goal: The app opens a SQLite database in the browser that keeps its data after the page reloads.
Description: Add the official SQLite WebAssembly build and open a database using the `opfs-sahpool` storage mode, then ask the browser to keep the app's storage permanently. Show a small "database ready" message with the SQLite version, and check by hand that a test row survives a page reload.

## 3. Run database changes in order on start-up
Goal: Database tables and views are created from numbered SQL files, applied once each, in order.
Description: Add a folder of numbered `.sql` files and a small runner that applies any not yet applied, recording which ones ran in a table in the database. Make the same SQL files runnable in tests outside the browser, so later tasks can test their SQL with `npm test`.

## 4. App layout and navigation
Goal: A phone-friendly page layout with a menu linking to every version 1 screen.
Description: Create the shared layout (header, menu, content area) and simple CSS that works on a narrow phone screen. Add placeholder pages for animals, purchases, births, vaccinations, the due list, sales, deaths and export, so later tasks only fill in their own page.

## 5. Make the app installable and work offline
Goal: The app can be installed on an Android phone from Chrome and opens with no signal.
Description: Add a web app manifest, icons and a service worker that keeps all the app's files on the phone. Check in Chrome's developer tools that the app is installable and that it loads with the network switched off.

## 6. Publish the app to free static hosting
Goal: The app is live at a free public web address that serves HTTPS.
Description: Publish the project to GitHub Pages or Cloudflare Pages, and document how to publish an update in the `README.md`. Confirm that SQLite and the service worker work on the hosted version, not just locally.

## 7. Add an existing animal
Goal: The owner can add an animal already in the herd.
Description: Create the animals table and a form for tag (required, unique), name, sex, date of birth, mother and father (all optional, with parents chosen from existing animals). Records are only ever added, never edited or deleted. Write tests for the tag rules.

## 8. Export to CSV
Goal: The owner can download the animals table as a CSV file, the only backup in version 1.
Description: Add an export page that writes the animals table to a CSV file and saves it to the phone's downloads. Set it up so later tasks can add one CSV file per table with little effort. Check that the file opens correctly in a spreadsheet, including names that contain commas or quotes.

## 9. Animal list and search
Goal: A list of all animals that can be searched by tag or name.
Description: Show every animal with tag, name, sex, mother and father, with a search box that filters by tag or name as you type. Assumes the animals table exists (task 7). Leave a status column showing "alive" for now; task 16 replaces it with the worked-out status.

## 10. Animal detail page
Goal: Tapping an animal shows its own details and an empty event timeline.
Description: Build a detail page showing only the animal's own fields (tag, name, sex, date of birth, mother, father), with links to the parents' pages. Add an empty timeline section, sorted by date, that each event task fills with its own events.

## 11. Log a purchase
Goal: The owner can log buying an animal, creating it if it's new.
Description: Add a purchases table and a form for date, seller and price, plus the animal's tag, name, sex and parents if known. If the tag already exists (for example, an animal bought back after a sale), link the purchase to that animal; otherwise create the animal record too, in one transaction. Write tests for both cases, show purchases on the detail page timeline (task 10) and add the purchases table to the CSV export (task 8).

## 12. Log a birth
Goal: The owner can log a calf's birth, creating the calf's animal record.
Description: Add a births table and a form for date, mother (required), father (optional), sex, tag (required) and name, creating the calf's animal record linked to its parents in one transaction. Twins are two separate births with the same mother and date. Write tests for the required fields and for twins, show births on the detail page timeline (task 10) and add the births table to the CSV export (task 8).

## 13. Log a vaccination
Goal: The owner can set up vaccine types and record a vaccine given to an animal.
Description: Add a vaccine types table (name and a required repeat interval in whole days) with a page to add and list them, and a vaccinations table with a form for date, animal, vaccine type, dose and who gave it. Write tests that the interval is required and that a vaccination must point to an existing animal and vaccine type. Show vaccinations on the detail page timeline (task 10) and add both tables to the CSV export (task 8).

## 14. Log a sale
Goal: The owner can record selling an animal, with price per kg shown.
Description: Add a sales table and a form for date, buyer, price and weight in kg, and calculate price per kg wherever a sale is shown. Write tests for the price per kg calculation, show sales on the detail page timeline (task 10) and add the sales table to the CSV export (task 8).

## 15. Log a death
Goal: The owner can record an animal's death, cause and carcass disposal.
Description: Add a deaths table and a form for date, cause and carcass disposal method. Resolve the open questions in plan section 7 (fixed list or free text for disposal, and whether cause can be "unknown") before starting. Show deaths on the detail page timeline (task 10) and add the deaths table to the CSV export (task 8).

## 16. Work out each animal's status
Goal: A SQL view gives each animal's status as alive, sold or dead from its events.
Description: Write the view using the plan's rule: the latest sale, death or purchase event decides the status, and an animal with no such events is alive. Assumes the purchases, sales and deaths tables exist (tasks 11, 14 and 15). Write tests covering sold, dead, no events, sold then bought back (alive), and a calf that died at birth (dead), then show the status in the animal list (task 9) and on the detail page (task 10).

## 17. Due and overdue vaccinations list
Goal: A page listing vaccinations that are overdue or due within 30 days, for alive animals only.
Description: Write a SQL view where next due date = the animal's last dose of that vaccine + the vaccine's repeat interval, marked overdue if that date has passed and due soon if it falls within the next 30 days. Only alive animals appear, using the status view (task 16). Write tests around the 30-day boundary, for animals that have been sold or have died, and for an animal that has never had the vaccine (see the open question in plan section 7).

## 18. Corrections: storing them and showing corrected values
Goal: Any field on an earlier entry can be corrected, and the corrected value is shown everywhere.
Description: Design a corrections table that records which entry and field was corrected, the new value and when, without changing the original record. Build SQL views that return each entry with its latest corrections applied, switch existing pages, views and the CSV export to use them, and add the corrections table to the export. Write tests that a correction overrides the original and that a later correction overrides an earlier one.

## 19. Corrections: form and history
Goal: The owner can log a correction from the app and see its history on the animal detail page.
Description: Add a way to start a correction from an entry on the animal detail page, choose the field and enter the new value. Show corrections on the detail page timeline with the original value, the correction and when it was made. Assumes the corrections table and views from task 18.

## 20. Full offline check on the Android phone
Goal: Confirm every version 1 feature works on the owner's phone with no signal.
Description: Install the hosted app on the Android phone, switch on airplane mode, and walk through every feature: add, purchase, birth, vaccination, sale, death, status, due list, correction and CSV export. Close and reopen the app to confirm the data is kept, and record any problems found as new tasks.
