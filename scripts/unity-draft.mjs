// Generate an inspectable transaction. Never connect to a hosted database here.
import XLSX from 'xlsx';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { readSquareCatalog } from './lib/catalog-parsers.mjs';
import { additions, reviewed } from './lib/unity-2027.mjs';

const source = readSquareCatalog('specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx').concat(additions);
const csv = fs.readFileSync('drafts/unity-2027.csv','utf8');
const rows = XLSX.utils.sheet_to_json(XLSX.read(csv,{type:'string',raw:true}).Sheets.Sheet1);
const photos = JSON.parse(fs.readFileSync('drafts/unity-2027-photos.json','utf8'));
const seen = new Set();

export const catalog = rows.map(row => {
  const id = Number(row.source_row);
  const plant = source[id-1];
  const manual = reviewed.get(id);
  const photo = photos[row.botanical_name];
  if (!plant || seen.has(id) || plant.common_name !== row.common_name ||
      row.botanical_name !== (manual?.species ?? plant.botanical_name)) {
    throw Error('Check source identity for row ' + id);
  }
  seen.add(id);
  if ((manual || photo) && (!photo || photo.license !== 'CC0' || !/^\/catalog\/unity-2027\/[a-z-]+\.jpg$/.test(photo.path) ||
      createHash('sha256').update(fs.readFileSync('public'+photo.path)).digest('hex') !== photo.sha256)) {
    throw Error('Check photo rights or file for ' + row.common_name);
  }
  const available = ['Reviewed','Matched'].includes(row.review);
  const cents = Math.round(Number(row.draft_unit_usd)*100);
  if (available && (!(cents > 0) || row.size === 'shrub' || (manual && !manual.line))) {
    throw Error('Review before offering ' + row.common_name);
  }
  return {
    common_name:row.common_name, botanical_name:row.botanical_name, legacy_name:plant.botanical_name,
    category:row.size === 'shrub' ? 'shrubs-trees' : plant.category,
    is_jumbo:row.size === 'jumbo', is_pollinator:plant.is_pollinator_plant,
    height:plant.height, color:plant.color, bloom_months:plant.bloom_months,
    sun:plant.sun, soil:plant.soil, sort_order:id, available, cents:available ? cents : null,
    photo:photo?.path ?? null,
    credit:photo ? 'CC0 · iNaturalist ' + photo.photo.split('/').at(-1) : null,
  };
});
if (seen.size !== source.length) throw Error('Missing source rows');

function literal(data) {
  const text = JSON.stringify(data);
  if (text.includes('$draft$')) throw Error('Invalid draft text');
  return "'" + text.replaceAll("'", "''") + "'::jsonb";
}

export function buildDraft(seedEmpty = false) {
  return `begin;
do $draft$
declare
  tenant uuid;
  target uuid;
  item record;
  matching uuid[];
  plant uuid;
  included integer := 0;
begin
  select id into strict tenant from sites where slug='unity-church' for update;
  ${seedEmpty ? `if exists(select 1 from plants where site_id=tenant)
    or exists(select 1 from sites where id=tenant and is_published) then
    raise exception 'Seed requires an empty, unpublished site';
  end if;` : ''}
  if exists(select 1 from sales where site_id=tenant and title='Spring 2027 Native Plant Group Buy') then
    raise exception 'Spring draft already exists';
  end if;
  insert into sales(site_id,title,checkout_mode,pickup_estimate,pickup_location,sale_timezone,grower_name,grower_notes,regular_min,jumbo_min,regular_pack,jumbo_pack)
  values(tenant,'Spring 2027 Native Plant Group Buy','stripe','June 2027','Unity Church, St. Paul','America/Chicago','Glacial Ridge Growers',
    'Verify June delivery and half-flat availability, 8-flat minimum, surcharge, freight, tax and final prices. Check jumbo availability around June 15. Confirm woody stock and unlisted sizes separately.',3,1,9,4)
  returning id into target;
  for item in select * from jsonb_to_recordset(${literal(catalog)})
    as d(common_name text,botanical_name text,legacy_name text,category text,is_jumbo boolean,
      is_pollinator boolean,height text,color text,bloom_months text,sun text,soil text,sort_order integer,
      available boolean,cents integer,photo text,credit text)
  loop
    -- Never replace a site's existing content or merge ambiguous size variants.
    select array_agg(p.id) into matching from plants p
      where p.site_id=tenant and p.is_jumbo=item.is_jumbo
        and coalesce(p.category='shrubs-trees',false) = (item.category='shrubs-trees')
        and lower(p.common_name)=lower(item.common_name)
        and lower(p.botanical_name) in (lower(item.botanical_name),lower(item.legacy_name));
    if cardinality(matching)>1 then
      raise notice 'Check duplicate % at row %',item.common_name,item.sort_order;
      continue;
    end if;
    plant := matching[1];
    if plant is null then
      ${seedEmpty ? '' : `-- On existing sites add the supplemental rows only. Never publish new catalog data silently.
      if item.photo is null then continue; end if;
      if exists(select 1 from sites where id=tenant and is_published) then
        raise notice 'Unpublish staging before importing missing %',item.common_name;
        continue;
      end if;`}
      insert into plants(site_id,common_name,botanical_name,is_jumbo,is_pollinator,category,
        height,color,bloom_months,sun,soil,sort_order,is_active)
      values(tenant,item.common_name,item.botanical_name,item.is_jumbo,item.is_pollinator,item.category,
        item.height,item.color,item.bloom_months,item.sun,item.soil,item.sort_order,item.available)
      returning id into plant;
    end if;
    if item.photo is not null then
      insert into plant_images(site_id,plant_id,storage_path,public_url,alt_text,source,license,attribution,is_primary)
      select tenant,plant,substr(item.photo,2),item.photo,item.common_name,'plant-library','CC0',item.credit,
        not exists(select 1 from plant_images where plant_id=plant and is_primary)
      where not exists(select 1 from plant_images where plant_id=plant and public_url=item.photo);
    end if;
    if item.available and exists(select 1 from plants where id=plant and is_active) then
      insert into sale_plants(site_id,sale_id,plant_id,price_cents,sort_order)
        values(tenant,target,plant,item.cents,item.sort_order);
      included := included + 1;
    end if;
  end loop;
  raise notice 'Draft % matched % of ${catalog.filter(item=>item.available).length} candidate rows. Inspect before opening.',target,included;
end;
$draft$;
commit;`;
}
if (import.meta.main) console.log(buildDraft(process.argv.includes('--seed-empty')));
