import { useMemo } from 'react';
import CompanionCard from './CompanionCard';
import Quantity from './Quantity';
import { expandBloom, expandSoil, parseSunSoil } from '../lib/helpers';
import { getCompanions } from '../lib/plantScoring';
import { BLOOM_NON_DISPLAY, FILTER_SUN } from '../lib/constants';

export default function PlantCard({ plant, variants = [plant], onAdd, expanded, onExpand, catalog, cart = {} }) {
  const photo = variants.find(p => p.image_url);
  const light = FILTER_SUN.filter(s => parseSunSoil(plant.sun).includes(s.code)).map(s => s.label).join(' / ');
  const bloom = plant.bloom_months && !BLOOM_NON_DISPLAY.includes(plant.bloom_months)
    && plant.bloom_months !== 'Months:' && expandBloom(plant.bloom_months);
  const companions = useMemo(() => expanded && catalog ? getCompanions(plant, catalog, cart, 4) : [],
    [expanded, plant, catalog, cart]);
  return <article className="plant">
    <button className="plant-intro" onClick={onExpand} aria-expanded={expanded}>
      {photo && <img src={photo.image_url} loading="lazy" alt="" />}
      <span>
        <strong>{plant.common_name}</strong>
        {plant.botanical_name && <i>{plant.botanical_name}</i>}
        <small>{[plant.color, plant.height, bloom].filter(Boolean).join(' · ')}</small>
        <span className="details">{expanded ? 'Hide details −' : 'Plant details +'}</span>
      </span>
    </button>
    {photo?.image_attribution && <small className="credit">{photo.image_attribution}</small>}
    {expanded && <div>
      {[light, plant.soil && expandSoil(plant.soil) + ' soil', plant.is_pollinator && 'Pollinator friendly'].filter(Boolean).join(' · ')}
      {plant.description && <p>{plant.description}</p>}
      {!light && !plant.soil && !plant.description && !plant.is_pollinator && 'No further growing details available.'}
    </div>}
    <div className="sizes">
      {variants.map(p => <div className="size-row" key={p.sale_plant_id || p.id}>
        <div><b>{p.is_jumbo ? 'Jumbo' : 'Regular'}</b>
          <small>${p.price.toFixed(2)} each</small>
        </div>
        <Quantity item={p} qty={cart[p.sale_plant_id]?.quantity} onAdd={onAdd} />
      </div>)}
    </div>
    {companions.length > 0 && <div>
      <strong>Goes well with</strong>
      <div style={{ display:'flex', gap:8, overflowX:'auto', marginTop:8 }}>
        {companions.map(c => <CompanionCard key={c.plant.id} plant={c.plant} reason={c.reason} onAdd={onAdd} />)}
      </div>
    </div>}
  </article>;
}
