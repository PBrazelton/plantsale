// Shared catalog parsing/normalizing helpers for the v3 scripts.
// Extracted from scripts/seed-catalog.mjs and scripts/scrape-glacial-ridge.mjs
// (left untouched — they target the legacy v1 schema).

import { readFileSync } from 'fs';
import XLSX from 'xlsx';

// --- Name parsing (from seed-catalog.mjs) ---

export function parseCommonName(name) {
  return name.split('(')[0].trim();
}

export function parseBotanicalName(name) {
  const match = name.match(/\(([^)]+)\)/);
  if (!match) return '';
  let botan = match[1];
  botan = botan.replace(/\s*[-–]\s*BEE\s*$/i, '').replace(/\s*\(BEE\)\s*$/i, '').trim();
  return botan;
}

export function stripHtml(s) {
  return s
    .replace(/<[^>]+>/g, '\n')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

// --- Description key:value extraction (from seed-catalog.mjs) ---

export function parseDescription(raw) {
  if (!raw) return {};
  const text = raw.includes('<') ? stripHtml(raw) : raw;
  const result = {};

  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const match = trimmed.match(/^(Soil|Soil Type|Sun|Height|Color|Bloom|Bloom Months)\s*:?\s*(.*)$/i);
    if (!match) continue;
    const key = match[1].toLowerCase().replace(/\s+/g, '_');
    let val = match[2].trim();

    if (key === 'soil' || key === 'soil_type') {
      val = val
        .replace(/\|/g, 'to')
        .replace(/Wet/gi, 'W')
        .replace(/Normal/gi, 'N')
        .replace(/Dry/gi, 'D')
        .replace(/\s+to\s+/g, ' to ')
        .trim();
      result.soil = val;
    } else if (key === 'sun') {
      val = val
        .replace(/Woodland/gi, 'W')
        .replace(/Part(?:ial)?(?:\s*Shade)?/gi, 'S')
        .replace(/Full(?:\s*Sun)?/gi, 'P')
        .replace(/\|/g, ',')
        .trim();
      result.sun = val;
    } else if (key === 'height') {
      result.height = val;
    } else if (key === 'color') {
      result.color = val;
    } else if (key === 'bloom' || key === 'bloom_months') {
      val = val.replace(/\s*[|l]\s*/g, ' ');
      const monthMap = {
        january: 'J', february: 'F', march: 'M', april: 'A', may: 'M',
        june: 'J', july: 'J', august: 'A', september: 'S', october: 'O',
        november: 'N', december: 'D',
        jan: 'J', feb: 'F', mar: 'M', apr: 'A',
        jun: 'J', jul: 'J', aug: 'A', sep: 'S', oct: 'O', nov: 'N', dec: 'D',
      };
      if (/[a-z]{3,}/i.test(val)) {
        const months = val.split(/\s+/).map(m => monthMap[m.toLowerCase()] || m);
        result.bloom_months = months.join('');
      } else {
        result.bloom_months = val.replace(/\s+/g, '');
      }
    }
  }
  return result;
}

// --- Category handling ---

export function extractCategory(cats) {
  if (!cats) return 'Uncategorized';
  const first = cats.split(',')[0].trim();
  return first.replace(/\s*\([A-Z0-9]+\)\s*$/, '').replace(/\\\s*,/g, ',').trim();
}

// Square category text → Unity display name (from seed-catalog.mjs).
export function normalizeCategory(raw) {
  const c = raw.toLowerCase();
  if (c.includes('jumbo sun')) return 'Sunny Native';
  if (c.includes('sunny native')) return 'Sunny Native';
  if (c.includes('jumbo shade perennials') || c.includes('jumbo shade')) return 'Shade Native';
  if (c.includes('shade native fern') || c.includes('jumbo native fern') || c.includes('jumbo fern')) return 'Ferns';
  if (c.includes('shade native grass') || c.includes('shade native sedge') || c.includes('jumbo shade grass') || c.includes('jumbo shade sedge')) return 'Grasses & Sedges';
  if (c.includes('grass') || c.includes('sedge') || c.includes('rush')) return 'Grasses & Sedges';
  if (c.includes('fern')) return 'Ferns';
  if (c.includes('shade native')) return 'Shade Native';
  if (c.includes('shrub') || c.includes('woody')) return 'Shrubs & Trees';
  return raw;
}

// Display name (or raw Square text) → v3 plant_categories.code.
const CATEGORY_CODES = {
  'sunny native': 'sunny-native',
  'shade native': 'shade-native',
  'shrubs & trees': 'shrubs-trees',
  'grasses & sedges': 'grasses-sedges',
  'ferns': 'ferns',
};

export function categoryToCode(raw) {
  if (!raw) return 'other';
  const display = normalizeCategory(raw);
  return CATEGORY_CODES[display.toLowerCase()] || 'other';
}

export const CATEGORY_LABELS = {
  'sunny-native': 'Sunny Native',
  'shade-native': 'Shade Native',
  'shrubs-trees': 'Shrubs & Trees',
  'grasses-sedges': 'Grasses & Sedges',
  'ferns': 'Ferns',
  'other': 'Other',
};

// --- Attribute normalizers (from scrape-glacial-ridge.mjs) ---

export function normalizeSun(raw) {
  if (!raw) return null;
  return raw
    .replace(/Prairie/gi, 'P')
    .replace(/Savannah/gi, 'S')
    .replace(/Woodland/gi, 'W')
    .replace(/Full\s*Sun/gi, 'P')
    .replace(/Part(?:ial)?\s*(?:Shade|Sun)/gi, 'S')
    .replace(/Shade/gi, 'W')
    .replace(/,\s*/g, ', ')
    .trim();
}

export function normalizeSoil(raw) {
  if (!raw) return null;
  return raw
    .replace(/Wet/gi, 'W')
    .replace(/Normal/gi, 'N')
    .replace(/Dry/gi, 'D')
    .replace(/Moist/gi, 'N')
    .replace(/,\s*/g, ' to ')
    .trim();
}

export function normalizeBloom(raw) {
  if (!raw) return null;
  const monthMap = {
    january: 'J', february: 'F', march: 'M', april: 'A', may: 'M',
    june: 'J', july: 'J', august: 'A', september: 'S', october: 'O',
    november: 'N', december: 'D',
  };
  const parts = raw.split(/[,]\s*/);
  const codes = parts.map(m => monthMap[m.trim().toLowerCase()] || m.trim());
  if (codes.every(c => c.length === 1)) return codes.join('');
  return raw;
}

// --- Botanical-name keys for dedup/matching ---

// Known misspellings in the Square/Glacial Ridge source data. Applied to
// the dedup key AND stored (corrected) in botanical_name. Hand-curated,
// so typo-fixed rows keep review_status = 'approved'.
export const BOTANICAL_TYPO_FIXES = {
  'virburnum': 'viburnum',
  'asclepiass': 'asclepias',
  'poleomonium': 'polemonium',
  'artemesia': 'artemisia',
  'sagitaria': 'sagittaria',
};

// Normalized matching/dedup key for a botanical name. Lowercases, strips
// BEE/JUMBO decorations, fixes known typos, collapses whitespace.
export function botanicalKey(botanical) {
  if (!botanical) return null;
  let key = botanical
    .toLowerCase()
    .replace(/\s*[-–]\s*bee\s*$/i, '')
    // "(BEE)" and the dangling "(BEE" that nested parens leave behind
    .replace(/\s*\(?bee\)?\s*$/i, '')
    .replace(/\s*\(bee\)\s*/gi, ' ')
    .replace(/\bjumbo\b/gi, ' ')
    .replace(/['’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  let typoFixed = false;
  for (const [bad, good] of Object.entries(BOTANICAL_TYPO_FIXES)) {
    if (key.includes(bad)) {
      key = key.replace(bad, good);
      typoFixed = true;
    }
  }
  return { key, typoFixed };
}

// Corrected display form of a botanical name (typo map applied,
// decorations stripped, original capitalization otherwise preserved).
export function cleanBotanicalName(botanical) {
  if (!botanical) return null;
  let name = botanical
    .replace(/\s*[-–]\s*BEE\s*$/i, '')
    .replace(/\s*\(?BEE\)?\s*$/i, '')
    .replace(/\s*\(BEE\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [bad, good] of Object.entries(BOTANICAL_TYPO_FIXES)) {
    const re = new RegExp(bad, 'i');
    if (re.test(name)) {
      name = name.replace(re, (m) =>
        m[0] === m[0].toUpperCase()
          ? good[0].toUpperCase() + good.slice(1)
          : good
      );
    }
  }
  return name;
}

export function slugify(s) {
  return s
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Strip sale-presentation decorations from a common name:
// "JUMBO Wild Geranium" → "Wild Geranium".
export function cleanCommonName(name) {
  return name
    .replace(/\bjumbo\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// --- Human-readable decoding for template descriptions ---

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

// Bloom codes are initial-letter sequences ("JJA"). Initials are ambiguous
// (J = Jan/June/July), so decode only when a CONSECUTIVE run of months
// matches the whole code; otherwise return null and the description
// simply omits bloom timing.
export function decodeBloomCode(code) {
  if (!code || !/^[A-Z]+$/i.test(code)) return null;
  const letters = code.toUpperCase().split('');
  for (let start = 0; start <= 12 - letters.length; start++) {
    const run = MONTH_NAMES.slice(start, start + letters.length);
    if (run.every((m, i) => m[0] === letters[i])) return run;
  }
  return null;
}

function decodeSun(sun) {
  if (!sun) return null;
  const words = { P: 'full sun', S: 'part shade', W: 'shade' };
  const parts = sun.split(/[,\s]+/).filter(Boolean).map(c => words[c.toUpperCase()]).filter(Boolean);
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0] : `${parts[0]} to ${parts[parts.length - 1]}`;
}

function decodeSoil(soil) {
  if (!soil) return null;
  const words = { W: 'wet', N: 'medium', D: 'dry' };
  const parts = soil.split(/\s*to\s*|[,\s]+/).filter(Boolean).map(c => words[c.toUpperCase()]).filter(Boolean);
  if (!parts.length) return null;
  const range = parts.length === 1 ? parts[0] : `${parts[0]} to ${parts[parts.length - 1]}`;
  return `${range} soil`;
}

const CATEGORY_DESCRIPTORS = {
  'sunny-native': 'native prairie perennial',
  'shade-native': 'native woodland perennial',
  'grasses-sedges': 'native grass or sedge',
  'ferns': 'native fern',
  'shrubs-trees': 'native shrub or small tree',
  'other': 'native perennial',
};

// Factual template description built from structured attributes only —
// scraped prose from commercial sites never enters the platform library.
export function buildFactDescription(rec) {
  const parts = [];
  parts.push(`${CATEGORY_DESCRIPTORS[rec.category] || 'native perennial'}`.replace(/^./, c => c.toUpperCase()) + '.');

  const bloomRun = decodeBloomCode(rec.bloom_months);
  const clauses = [];
  if (bloomRun) {
    clauses.push(`blooms ${bloomRun[0]}–${bloomRun[bloomRun.length - 1]}`);
  }
  if (rec.color) clauses.push(`${rec.color.toLowerCase()} flowers`);
  if (rec.height) clauses.push(`grows to ${rec.height}`);
  if (clauses.length) {
    parts.push(clauses.join('; ').replace(/^./, c => c.toUpperCase()) + '.');
  }

  const sun = decodeSun(rec.sun);
  const soil = decodeSoil(rec.soil);
  if (sun || soil) {
    parts.push(`Prefers ${[sun, soil].filter(Boolean).join(' and ')}.`);
  }
  if (rec.is_pollinator_plant) parts.push('A pollinator favorite.');
  return parts.join(' ');
}

// --- Square XLSX reading (from seed-catalog.mjs main) ---

export function readSquareCatalog(xlsxPath) {
  const workbook = XLSX.read(readFileSync(xlsxPath));
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '', header: 1 });
  let headerIdx = rawRows.findIndex(r => r.some(c => String(c).includes('Item Name')));
  if (headerIdx === -1) headerIdx = 0;
  const headers = rawRows[headerIdx].map(h => String(h).trim());
  const rows = rawRows.slice(headerIdx + 1).map(r => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
    return obj;
  }).filter(r => r['Item Name']);

  const records = [];
  let sortOrder = 0;
  for (const row of rows) {
    const name = (row['Item Name'] || '').replace(/\n/g, ' ').trim();
    if (!name) continue;
    const rawCategory = extractCategory(row['Categories'] || row['Reporting Category'] || '');
    const parsed = parseDescription(row['Description'] || '');
    sortOrder++;
    records.push({
      raw_name: name,
      common_name: cleanCommonName(parseCommonName(name)),
      botanical_name: cleanBotanicalName(parseBotanicalName(name)),
      category: categoryToCode(rawCategory),
      price: parseFloat(row['Price']) || 2.25,
      is_jumbo: /jumbo/i.test(name),
      is_pollinator_plant: /BEE/i.test(name),
      height: parsed.height || null,
      color: parsed.color || null,
      bloom_months: parsed.bloom_months || null,
      sun: parsed.sun || null,
      soil: parsed.soil || null,
      sort_order: sortOrder,
    });
  }
  return records;
}
