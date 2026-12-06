# Herd Log — Project Plan

A small web app to log cattle births, purchases, vaccinations, sales and deaths.

_Scope agreed: 2026-12-06_

---

## 1. Decisions

| Topic | Decision |
|---|---|
| Users | Version 1: the owner only, no logins. Version 2: vets and buyers get their own logins |
| Herd size | Under 50 animals |
| Animal ID | Tag number (required) + name |
| Existing herd | Animals can be added directly, or logged as a purchase |
| Parents | Optional for added and purchased animals (sellers don't always keep records). Mother required for births |
| Tag at birth | Required: calves are tagged before they are logged |
| Records | Only ever added, never edited or deleted |
| Corrections | A correction entry replaces a wrong value. The app shows the corrected value; the history keeps both |
| Animal status | Never stored. Worked out from the animal's events (see section 2) |
| Vaccine schedule | Every vaccine type has a required repeat interval (in days) |
| Due soon | Due within the next 30 days |
| Deaths | Date, cause, and how the carcass was disposed of |
| Connectivity | Patchy signal: version 1 works fully offline |
| Backup | CSV export in version 1 |
| Hosting budget | Free tiers only |
| Stack | Plain JavaScript + SQLite in the browser (see section 8) |
| Build approach | Built together, so the owner learns and can maintain it |

---

## 2. Version 1: one user, fully offline

### Animals
- **Add an existing animal:** tag, name, sex, date of birth (optional), mother (optional), father (optional)
- **Animal list:** tag, name, sex, mother, father, status
- **Search** by tag or name
- **Animal detail page:** all events for that animal in date order (births, purchases, vaccinations, corrections, sale, death)
- **Status** is worked out from the latest status event:
  - latest event is a sale → **sold**
  - latest event is a death → **dead**
  - otherwise → **alive**
  - an animal that was sold and later bought back (a purchase after the sale) is **alive** again

### Purchases
- **Log a purchase:** date, seller, price, plus the animal's tag, name, sex, and parents if known
- Creates the animal record if it doesn't exist yet

### Births
- **Log a birth:** date, mother (required), father (optional), sex, tag (required), name
- Creates a new animal record linked to its parents
- Twins are logged as two births with the same mother and date
- A calf that dies at birth is logged as a birth followed by a death on the same day

### Vaccinations
- **Vaccine types:** name, repeat interval in days (required)
- **Log a vaccination:** date, animal, vaccine type, dose, given by
- **Due / overdue list:**
  - next due date = date of that animal's last dose of that vaccine + the vaccine's repeat interval
  - **overdue:** next due date has passed
  - **due soon:** next due date is within the next 30 days
  - only alive animals appear on the list

### Sales
- **Log a sale:** date, buyer, price, weight in kg
- Price per kg is calculated and shown
- The animal's status becomes **sold**

### Deaths
- **Log a death:** date, cause, carcass disposal method
- The animal's status becomes **dead**

### Corrections
- Any field on an earlier entry (e.g. a wrong tag or date) can be fixed by logging a correction
- The app shows the corrected value everywhere
- The animal detail page shows the original value, the correction and when it was made

### Offline and backup
- Installable on a phone from the browser (a progressive web app)
- All data is stored on the phone; the app works with no signal at all
- **Export to CSV:** animals and all events, so the records are never locked in

---

## 3. Version 1.5: cloud sync
- Entries saved on the phone are synced to the cloud when there's signal
- Data can be restored onto a new phone
- Because records are only ever added (each with a unique ID and timestamp), syncing never has to merge conflicting edits

---

## 4. Version 2: multi-user and paperwork
- Logins for vets and buyers
- Owner grants access per animal or per group
- Vets can add vaccinations; buyers can confirm sales
- Each record shows who entered it and when
- Printable/PDF sale document with the animal's vaccination history

---

## 5. Not included (for now)
- RFID / electronic tag scanning
- Bulk actions (e.g. vaccinate a whole group in one entry)
- Spreadsheet import
- Email / SMS / push notifications
- Paid hosting or custom domain
- One-off treatments as their own type (for now, give them a very long repeat interval so they don't show as due)

---

## 6. Risks and notes
- **Data lives only on the phone in version 1.** A lost or broken phone means lost records unless a CSV export was saved. Export regularly until version 1.5 adds sync.
- **Offline + multiple users (version 1.5 and 2)** is the hardest part. The add-only rule is what keeps it manageable.
- **Free-tier limits:** some free hosting and database plans pause or sleep after a period without use. Check this when choosing the stack.

---

## 7. Open questions
- Is a vaccination due for an animal that has **never** had that vaccine? (Currently: no, it only appears after its first dose.)
- Should the carcass disposal method be a fixed list (e.g. buried, burned, collected) or free text?
- Can cause of death be "unknown"?

---

## 8. Stack
_Decided: 2026-12-06_

**Plain JavaScript + SQLite running in the browser, installed on an Android phone as a progressive web app.**

- **Pages:** plain HTML and a small amount of plain JavaScript. No framework, no build step.
- **Data:** the official SQLite WebAssembly build, saved in the browser's private file storage (the `opfs-sahpool` mode, which needs no special server headers).
- **Offline:** a service worker keeps the app's files on the phone.
- **Hosting:** a free static host (GitHub Pages or Cloudflare Pages), which does not sleep.
- **Version 1.5 sync:** Turso (SQLite-compatible) is the likely choice, so the same SQL runs on the phone and in the cloud.

**Why:**
- The owner knows Python and SQL well and has little JavaScript experience, and must be able to review the code. The core rules (status, corrections, due dates, CSV export) are written as SQL views, which keeps the JavaScript small and mostly glue.
- Version 1 must work fully offline, which rules out a Python server app. Python in the browser (Pyodide) was rejected for slow start-up on a phone and the risk of losing data.
- The phone is **Android**: Chrome supports installing web apps well and does not clear an installed app's data after a period without use.

**Until sync arrives in version 1.5:** data still lives only on the phone, and uninstalling the app, clearing Chrome's data or losing the phone loses it. **Export to CSV regularly.**
