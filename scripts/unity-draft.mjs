// Generate a transaction for review. No connection or production writes.
// Only match existing, unambiguous entries on the named site.
import XLSX from 'xlsx';
import fs from 'node:fs';
import { readSquareCatalog } from './lib/catalog-parsers.mjs';
const source = readSquareCatalog('specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx');
const rows = XLSX.utils.sheet_to_json(XLSX.read(fs.readFileSync('drafts/unity-2027.csv','utf8'),{type:'string',raw:true}).Sheets.Sheet1);
const values = rows.filter(r=>r.review === 'Matched').map(r=>({
  common_name:r.common_name, botanical_name:r.botanical_name,
  jumbo:r.size === 'jumbo', cents:Math.round(Number(r.draft_unit_usd)*100),
}));
if (!values.length || values.some(r=>!r.cents)) throw Error('Invalid draft');
const seed = values.map(value => {
  const candidates = source.filter(p=>p.common_name === value.common_name &&
    p.botanical_name === value.botanical_name && p.is_jumbo === value.jumbo);
  if (candidates.length !== 1) throw Error('Review ' + value.common_name);
  return candidates[0];
});
function literal(data) {
  const text = JSON.stringify(data);
  if (text.includes('$draft$')) throw Error('Invalid draft text');
  return "'" + text.replaceAll("'", "''") + "'::jsonb";
}
export const seedSQL = `
  if exists(select 1 from plants where site_id=tenant)
    or exists(select 1 from sites where id=tenant and is_published) then
    raise exception 'Seed requires an empty, unpublished site';
  end if;
  insert into plants(site_id,common_name,botanical_name,is_jumbo,is_pollinator,category,
      height,color,bloom_months,sun,soil,sort_order)
  select tenant,common_name,botanical_name,is_jumbo,is_pollinator_plant,category,
      height,color,bloom_months,sun,soil,sort_order
    from jsonb_to_recordset(${literal(seed)})
    as p(common_name text,botanical_name text,is_jumbo boolean,is_pollinator_plant boolean,
      category text,height text,color text,bloom_months text,sun text,soil text,sort_order integer);
`;
export function buildDraft(seedEmpty = false) {
  return `begin;
do $draft$
declare tenant uuid; target uuid; included integer;
begin
  select id into strict tenant from sites where slug='unity-church' for update;
  ${seedEmpty ? seedSQL : ''}
  if exists(select 1 from sales where site_id=tenant and title='Spring 2027 Native Plant Group Buy') then
    raise exception 'Spring draft already exists';
  end if;
  insert into sales(site_id,title,grower_name,grower_notes,regular_min,jumbo_min,regular_pack,jumbo_pack)
  values(tenant,'Spring 2027 Native Plant Group Buy','Glacial Ridge Growers',
    'Verify June delivery and half-flat availability, 8-flat minimum, surcharge, freight, tax and final prices. Check jumbo availability around June 15. Review omitted entries before opening.',3,1,9,4)
  returning id into target;
  with matched as (
    select p.id,p.sort_order,d.cents,count(*) over(partition by d.botanical_name,d.jumbo) as matches
    from jsonb_to_recordset(${literal(values)})
      as d(common_name text,botanical_name text,jumbo boolean,cents integer)
    join plants p on p.site_id=tenant and p.is_active and p.is_jumbo=d.jumbo
      and lower(p.botanical_name)=lower(d.botanical_name) and lower(p.common_name)=lower(d.common_name)
  )
  insert into sale_plants(site_id,sale_id,plant_id,price_cents,sort_order)
    select tenant,target,id,cents,sort_order from matched where matches=1;
  get diagnostics included = row_count;
  raise notice 'Draft % matched % of ${values.length} candidate rows. Inspect before opening.',target,included;
end;
$draft$;
commit;`;
}
if (import.meta.main) console.log(buildDraft(process.argv.includes('--seed-empty')));
