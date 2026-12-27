# Supply Radar — AIESEC Local Committee (Static Web App)

A mobile-friendly, dark-themed static website (HTML, CSS, JavaScript only) for viewing AIESEC IR supply opportunities from two published Google Sheets CSV links.

- **No Apps Script, no login**: Runs anywhere as static files.
- **CSV Join**: Fetches `IR_Public` and `Supply` CSVs and joins them on `IR name`.
- **Privacy**: Never reads or displays any `Contact` column.
- **Proper CSV Parsing**: Handles commas inside quotes, escaped quotes (`""`), and multi-line quoted fields.

---

## Project Files

- `index.html` — Main HTML page.
- `styles.css` — Dark UI with deep red accents, responsive mobile-first layout.
- `app.js` — CSV fetcher/parser, `IR name` join, filters, search, open-slots counter, freshness dots, and error handling.
- `sample-data/` — Sample CSVs for local testing.

---

## Setup & Deployment (Vercel)

The two published Google Sheets CSV URLs are already configured in `app.js` (`CSV_URLS.IR_PUBLIC` and `CSV_URLS.SUPPLY`).

### Option A: Deploy via Vercel Dashboard (Git)
1. Push `index.html`, `styles.css`, and `app.js` to a GitHub/GitLab/Bitbucket repository.
2. In [vercel.com](https://vercel.com), click **Add New… → Project** and import your repository.
3. Set:
   - **Framework Preset**: `Other`
   - **Build Command**: *(leave empty)*
   - **Output Directory**: `.` (or leave default)
4. Click **Deploy**.

### Option B: Deploy via Vercel CLI
1. Install or run Vercel CLI in the project folder:
   ```bash
   npx vercel --prod
   ```
2. Accept the default project settings (static files, no build step) to get your live `.vercel.app` URL.

---

## Test Checklist

- [ ] **CSV Loading & Error State**: Before setting URLs (or with an invalid URL), confirm a clear error message and **Try Again** button appear.
- [ ] **Quoted CSV Fields**: Test a `Project or role` or `Notes` value containing commas inside quotes (e.g. `"Health, Education, & Youth"`) and confirm columns do not shift.
- [ ] **IR Join**: Verify each Supply card displays the matching `Country` and `Owner` from `IR_Public` joined on `IR name`.
- [ ] **Filters & Search**: Test `Product`, `Country`, `Status` dropdowns, `Project or role` keyword search, and **Reset Filters**.
- [ ] **Total Open Slots**: Confirm **Total Open Slots (Filtered)** sums `Slots` only for `Open` rows in the current filtered results.
- [ ] **Freshness Dots**: Green dot for `Last update` within the last 14 days; red dot if older or missing.
- [ ] **Mobile Layout**: Check at 360px–414px width for single-column cards and zero horizontal overflow.
