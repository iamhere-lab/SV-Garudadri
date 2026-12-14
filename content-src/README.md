# Website content pipeline

Non-technical edits to this site's text/prices/phone are made in a Google Sheet,
not in code.

**Content sheet:** "S.V. Garudadri — Website Content (edit here)"
https://docs.google.com/spreadsheets/d/1Hbl9rqcaEV5tPMyDR8dH94Fn0ttDcvnJV_XgjWGEeCA/edit

## How it works
1. The owner edits the **Value** column in the sheet (prices, phone, headings, SEO, etc.).
2. The GitHub Action `.github/workflows/publish-content.yml` runs every ~15 minutes
   (or on demand via "Run workflow"), reads the sheet as CSV, and runs `build.js`.
3. `build.js` fills `index.template.html` + `config.template.js` with the sheet values
   and writes `index.html` + `assets/js/config.js`.
4. If anything changed, the Action commits it and Vercel auto-deploys.

## Files
- `index.template.html` — the page with `{{placeholders}}` where editable values go.
- `config.template.js` — `config.js` with `{{placeholders}}`.
- `build.js` — fills the templates from the sheet. **Never blanks the site**: it aborts
  (writes nothing) if the sheet can't be read or any required field is empty.

## Requirements for the pipeline to run
- The content sheet must be **"Anyone with the link → Viewer"** (so the Action can read it).
- The repo must allow **GitHub Actions write access** (Settings → Actions → Workflow
  permissions → Read and write).

## Editing the *structure* (adding new editable fields)
To make another part of the page editable: add a `{{new_key}}` placeholder in the
template, add a matching row (with that key) to the sheet, and add the key to
`REQUIRED` in `build.js`.

## Test locally
`node content-src/build.js --csv <local.csv>`  (columns: Section | Label | Value | key)
