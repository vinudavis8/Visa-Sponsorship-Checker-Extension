const MAX_RESULTS = 100;
let records = null;

// Handles quoted CSV values and commas inside quoted fields.
function parseCsvLine(line) {
  const fields = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (c === "," && !inQuotes) {
      fields.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  fields.push(cur.trim());
  return fields;
}

// Lowercase, drop punctuation and common company suffixes so "Acme Ltd." matches "ACME LIMITED".
function normalise(s) {
  return s.toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(ltd|limited|plc|llp|llc|inc|co|company|uk|group|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadRecords() {
  if (records) return records;
  const response = await fetch(chrome.runtime.getURL("sponsor-register.csv"));
  const text = await response.text();
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  const idx = ["Organisation Name", "Town/City", "County", "Type & Rating", "Route"].map(h => headers.indexOf(h));
  if (idx.some(i => i < 0)) throw new Error("One or more expected CSV headers are missing.");
  const [o, t, c, r, ro] = idx;

  records = lines.slice(1)
    .filter(l => l.trim())
    .map(parseCsvLine)
    .map(f => ({
      org: f[o] || "", town: f[t] || "", county: f[c] || "",
      rating: f[r] || "", route: f[ro] || "",
      orgLower: (f[o] || "").toLowerCase(),
      orgNorm: normalise(f[o] || "")
    }));
  return records;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

async function search(name) {
  const out = document.getElementById("results");
  out.replaceChildren();
  name = name.trim();
  if (!name) {
    out.append(el("div", "msg", "Please enter a company name."));
    return;
  }

  let data;
  try {
    data = await loadRecords();
  } catch (e) {
    out.append(el("div", "msg", "Error reading CSV: " + e.message));
    return;
  }

  const lower = name.toLowerCase();
  const norm = normalise(name);
  const matches = data.filter(x =>
    x.orgLower.includes(lower) || (norm && x.orgNorm.includes(norm)));

  if (!matches.length) {
    out.append(el("div", "msg", "No matching company found in the sponsor register."));
    return;
  }

  out.append(el("h3", null, `Found ${matches.length} matching record(s)`));
  if (matches.length > MAX_RESULTS) {
    out.append(el("div", "note", `Showing first ${MAX_RESULTS}. Refine your search for fewer results.`));
  }

  for (const m of matches.slice(0, MAX_RESULTS)) {
    const card = el("div", "card");
    card.append(
      el("div", "name", m.org),
      el("div", "detail", "Town/City: " + m.town),
      el("div", "detail", "County: " + m.county),
      el("div", "detail", "Type & Rating: " + m.rating),
      el("div", "detail", "Route: " + m.route));
    out.append(card);
  }
}

const input = document.getElementById("q");
document.getElementById("go").addEventListener("click", () => search(input.value));
input.addEventListener("keydown", e => { if (e.key === "Enter") search(input.value); });

const initial = new URLSearchParams(location.search).get("q");
if (initial) {
  input.value = initial;
  search(initial);
}
