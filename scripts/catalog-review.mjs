// Standalone offline photo review for the supplemental entries.
import fs from 'node:fs';
import XLSX from 'xlsx';
import { reviewed } from './lib/unity-2027.mjs';
import { catalog } from './unity-draft.mjs';

const workbook = XLSX.read(fs.readFileSync('drafts/unity-2027.csv','utf8'), {type:'string',raw:true});
const rows = XLSX.utils.sheet_to_json(workbook.Sheets.Sheet1);
const photos = JSON.parse(fs.readFileSync('drafts/unity-2027-photos.json','utf8'));
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const groups = [
  ['Reviewed','Draft sale','Wholesale prices rounded to cents. Confirm stock before opening.'],
  ['Hold for pack confirmation','Eight-pot listings','Confirm the buyer minimum and grower pack size before making these available.'],
  ['Catalog only','Check with the grower','The 2027 order form does not confirm this variety in this size.'],
];

function card(row) {
  const plant = catalog.find(x => x.sort_order === Number(row.source_row));
  const photo = photos[row.botanical_name];
  const image = fs.readFileSync('public'+plant.photo).toString('base64');
  return `<article>
  <img alt="${escape(plant.common_name)}" src="data:image/jpeg;base64,${image}">
  <div><small>${escape(row.size)} · ${row.draft_unit_usd ? '$'+escape(row.draft_unit_usd) : 'Price unconfirmed'}</small>
  <h3>${escape(plant.common_name)}</h3><i>${escape(plant.botanical_name)}</i>
  ${row.notes ? '<p>'+escape(row.notes)+'</p>' : ''}
  ${photo.taxon !== plant.botanical_name ? '<p>Photo ID · <i>'+escape(photo.taxon)+'</i></p>':''}
  <footer><a href="${escape(photo.photo)}">CC0 photo</a> · <a href="${escape(photo.observation)}">Observation</a>
  ${row.form_page ? ' · Form p. '+escape(row.form_page) : ''}</footer></div>
  </article>`;
}

console.log(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Unity · 2027 plant review</title>
<style>
body{background:#f6f5ee;color:#193d34;max-width:1160px;margin:36px auto;padding:0 5%;font:16px/1.5 system-ui}
h1,h2,h3{font-family:Georgia,serif;line-height:1.08;margin:12px 0}
h1{font-size:clamp(36px,5vw,60px)} h2{font-size:32px} h3{font-size:23px}
small{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#805118;font-weight:700}
header{max-width:800px} a{color:#205d48} nav{display:flex;flex-wrap:wrap;gap:14px}
section{border-top:1px solid #c7cfc0;margin-top:38px;padding-top:14px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,245px),1fr));gap:18px}
article{border-radius:12px;overflow:hidden;background:white;break-inside:avoid}
article div{padding:15px} img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#e5eadd}
footer{margin-top:14px;font-size:13px} article p{font-size:14px;margin-bottom:0}
@media print{nav{display:none}main{grid-template-columns:repeat(3,1fr)}img{max-height:110px} article{font-size:12px}h3{font-size:16px}}
</style>
<header><small>Unity · Spring 2027 Native Plant Group Buy</small><h1>Catalog additions</h1>
<p>48 listings · 44 species · 17 proposed for sale. Photos show the species, not guaranteed cultivars, pot sizes or delivery condition. All photos carry the <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 dedication</a>.</p>
<p><a href="https://glacialridgegrowers.com/content/ORDER-FORM-2027.pdf">2027 order form</a> · <a href="https://glacialridgegrowers.com/content/Catalogue-2027.pdf">Wholesale catalog</a></p>
<nav>${groups.map(([,title],i)=>`<a href="#section${i}">${title}</a>`).join('')}</nav></header>
${groups.map(([label,title,description],i)=>{
  const items = rows.filter(r=>reviewed.has(Number(r.source_row)) && r.review === label);
  return `<section id="section${i}"><h2>${title} · ${items.length}</h2><p>${description}</p><main>${items.map(card).join('')}</main></section>`;
}).join('')}</html>`);
