// Usage: pdftotext -layout ORDER-FORM-2027.pdf - | node scripts/price-draft.mjs
import fs from 'node:fs';
import { readSquareCatalog } from './lib/catalog-parsers.mjs';

const form = fs.readFileSync(0, 'utf8').split('\n');
if (!form[39]?.includes('38.80') || !form[269]?.includes('7.35') || !form[324]?.includes('8.70')) {
  throw Error('Unexpected document layout. Recheck price sections before using.');
}
const cells = (first,last,left=false) => form.slice(first-1,last).map(row =>
  (left ? row.slice(0,74) : row.slice(74)).trim().replace(/^_+\s*/, '').replace(/\s+/g,' ').toLowerCase());
const sections = [
  ['regular',3880,18,[...cells(40,109,true), ...cells(40,60), ...cells(76,269), ...cells(110,318,true)]],
  ['regular',5565,18,cells(61,75)],
  ['jumbo',735,1,[...cells(270,293), ...cells(324,358,true), ...cells(368,380,true)]],
  ['jumbo',840,1,[...cells(294,313), ...cells(359,367,true)]],
  ['shrub',870,1,cells(325,357)],
];
const catalog = readSquareCatalog('specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx');
const rows = catalog.map(p => {
  const size = p.category === 'shrubs-trees' ? 'shrub' : p.is_jumbo ? 'jumbo' : 'regular';
  const name = p.botanical_name?.toLowerCase();
  if (catalog.some(other => other !== p && other.botanical_name?.toLowerCase() === name &&
      other.is_jumbo === p.is_jumbo && other.category === p.category)) {
    return [p.common_name,p.botanical_name,size,'','','','Duplicate - verify size'];
  }
  const matches = sections.filter(([type,,,lines]) => size === type && name && name.includes(' ') &&
    lines.some(line => line === name || line.startsWith(name+' ')));
  let [, cents, count] = matches.length === 1 ? matches[0] : [];
  if (cents && name === 'carex pensylvanica' && size === 'regular') cents = 4650;
  return [p.common_name, p.botanical_name, size, cents ? (cents/100).toFixed(2) : '', count ?? '',
    cents ? (Math.round(cents/count)/100).toFixed(2) : '',
    !cents ? 'Check variety and size' : size === 'shrub' ? 'Confirm 8-pot pack rules' : 'Matched'];
});
console.log(['common_name,botanical_name,size,wholesale_usd,units,draft_unit_usd,review',
  ...rows.map(row => row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n'));
