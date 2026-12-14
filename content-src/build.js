#!/usr/bin/env node
/**
 * Builds index.html + assets/js/config.js from the editable Google Sheet.
 *
 * Source of content: the "S.V. Garudadri — Website Content" Google Sheet,
 * read as CSV from CONTENT_CSV_URL (set in the GitHub Action), or from a
 * local file passed as `--csv <path>` for testing.
 *
 * Safety: if the sheet can't be read, or any required field is empty, the
 * script aborts WITHOUT writing — so the live site is never blanked.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const TPL_HTML = path.join(ROOT, "content-src", "index.template.html");
const TPL_CFG = path.join(ROOT, "content-src", "config.template.js");
const OUT_HTML = path.join(ROOT, "index.html");
const OUT_CFG = path.join(ROOT, "assets", "js", "config.js");

const REQUIRED = [
  "phone", "whatsapp_number", "whatsapp_message", "project_name_leads",
  "hero_heading_1", "hero_heading_3", "hero_subtext",
  "price_2bhk", "size_2bhk", "price_3bhk", "size_3bhk",
  "rera_number", "hmda_number", "page_title", "meta_description",
];
// Which placeholders live in the JS config (everything else is HTML).
const JS_KEYS = new Set(["phone", "whatsapp_number", "whatsapp_message", "project_name_leads"]);

function htmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function jsEscape(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n");
}

// Minimal RFC-4180 CSV parser (handles quoted fields, commas, newlines).
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", i = 0, q = false;
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  while (i < text.length) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else { q = false; } }
      else field += c;
    } else {
      if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else field += c;
    }
    i++;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function getCSV() {
  const argIdx = process.argv.indexOf("--csv");
  if (argIdx !== -1 && process.argv[argIdx + 1]) {
    return fs.readFileSync(process.argv[argIdx + 1], "utf-8");
  }
  const url = process.env.CONTENT_CSV_URL;
  if (!url) throw new Error("No CONTENT_CSV_URL set and no --csv passed.");
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error("Sheet fetch failed: HTTP " + res.status);
  const txt = await res.text();
  if (/<html/i.test(txt)) throw new Error("Sheet returned HTML (not shared as link-readable?).");
  return txt;
}

function rowsToMap(rows) {
  // Expected columns: Section | What this changes | Value | key
  const map = {};
  for (const r of rows) {
    const key = (r[3] || "").trim();
    if (!key || key.toLowerCase() === "key" || key.startsWith("⚙")) continue;
    map[key] = (r[2] || "").trim();
  }
  return map;
}

function fill(tpl, map, escape) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, key) => {
    if (!(key in map)) throw new Error("Missing field in sheet: " + key);
    return escape(map[key]);
  });
}

(async () => {
  const csv = await getCSV();
  const map = rowsToMap(parseCSV(csv));

  const missing = REQUIRED.filter((k) => !map[k]);
  if (missing.length) throw new Error("Empty/missing required fields: " + missing.join(", "));

  const html = fill(fs.readFileSync(TPL_HTML, "utf-8"), map, htmlEscape);

  // config.js values must be JS-escaped, not HTML-escaped:
  const cfgOut = fs.readFileSync(TPL_CFG, "utf-8").replace(/\{\{(\w+)\}\}/g, (m, key) => {
    if (!(key in map)) throw new Error("Missing field in sheet: " + key);
    return JS_KEYS.has(key) ? jsEscape(map[key]) : htmlEscape(map[key]);
  });

  fs.writeFileSync(OUT_HTML, html);
  fs.writeFileSync(OUT_CFG, cfgOut);
  console.log("Built index.html + config.js from sheet (" + Object.keys(map).length + " fields).");
})().catch((e) => { console.error("BUILD ABORTED:", e.message); process.exit(1); });
