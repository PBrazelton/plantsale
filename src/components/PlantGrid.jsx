import { useState } from 'react';
import PlantCard from './PlantCard';

export default function PlantGrid({ groups, cart, onAdd, catalog }) {
  const [expandedId, setExpandedId] = useState(null);
  return (
    <div className="plant-grid">
      {groups.map(variants => {
        const plant = variants[0];
        const expanded = expandedId === plant.id;
        return <div key={plant.sale_plant_id} className="pc">
          <PlantCard plant={plant} variants={variants} cart={cart}
            expanded={expanded} onExpand={() => setExpandedId(expanded ? null : plant.id)}
            onAdd={onAdd} catalog={catalog} />
        </div>;
      })}
    </div>
  );
}
