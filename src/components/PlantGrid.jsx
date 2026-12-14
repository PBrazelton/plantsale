import { useState } from 'react';
import PlantCard from './PlantCard';

export default function PlantGrid({ plants, cart, onAdd, catalog }) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: 16,
        padding: '0 16px 24px',
      }}
    >
      {plants.map((p, i) => (
        <div
          key={p.sale_plant_id}
          className="pc"
          style={{ animationDelay: `${Math.min(i * 0.03, 0.5)}s` }}
        >
          <PlantCard
            plant={p}
            qty={cart[p.sale_plant_id]?.quantity || 0}
            onAdd={onAdd}
            expanded={expandedId === p.id}
            onExpand={() => setExpandedId(expandedId === p.id ? null : p.id)}
            catalog={catalog}
            cart={cart}
          />
        </div>
      ))}
    </div>
  );
}
