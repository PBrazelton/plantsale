// Usage: pdftotext -layout ORDER-FORM-2027.pdf - | node scripts/price-draft.mjs
import { additions, reviewed } from './lib/unity-2027.mjs';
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
const catalog = readSquareCatalog('specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx').concat(additions);
const rows = catalog.map(p => {
  const review = reviewed.get(p.sort_order);
  const size = review?.size ?? (p.is_jumbo ? 'jumbo' : 'regular');
  const name = p.botanical_name?.toLowerCase();
  if (review) {
    const {line,species,note} = review;
    if (line && !form[line-1]?.includes('___')) throw Error('Order form changed at line '+line);
    const count = size === 'regular' ? 18 : 1;
    const cents = size === 'regular' ? (p.category === 'ferns' ? 5565 : 3880) : size === 'shrub' ? 870 : species === 'Carex pensylvanica' ? 840 : 735;
    const page = line && form.slice(0,line).join('\n').split('\f').length;
    return [p.common_name,species,size,line ? (cents/100).toFixed(2) : '',line ? count : '',
      line ? (Math.round(cents/count)/100).toFixed(2) : '',
      !line ? 'Catalog only' : size === 'shrub' ? 'Hold for pack confirmation' : 'Reviewed',
      p.sort_order,page,note];
  }
  const matches = sections.filter(([type,,,lines]) => size === type && name && name.includes(' ') &&
    lines.some(line => line === name || line.startsWith(name+' ')));
  let [, cents, count] = matches.length === 1 ? matches[0] : [];
  if (cents && name === 'carex pensylvanica' && size === 'regular') cents = 4650;
  if (!cents) throw Error('Needs review: ' + p.raw_name);
  return [p.common_name, p.botanical_name, size, cents ? (cents/100).toFixed(2) : '', count ?? '',
    cents ? (Math.round(cents/count)/100).toFixed(2) : '',
    'Matched',p.sort_order,'',''];
});
console.log(['common_name,botanical_name,size,wholesale_usd,units,draft_unit_usd,review,source_row,form_page,notes',
  ...rows.map(row => row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))].join('\n'));
