import { useMemo } from 'react';
import CompanionCard from './CompanionCard';
import { useCart } from '../hooks/useCart';
import { getCartRecommendations, parseBloomMonths } from '../lib/plantScoring';
import { fonts, colors, size } from '../lib/tokens';

const ALL_MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];

function buildInsight(cartPlants) {
  if (cartPlants.length === 0) return null;

  const covered = new Set();
  cartPlants.forEach((p) => {
    parseBloomMonths(p.bloom_months).forEach((m) => covered.add(m));
  });

  const missing = ALL_MONTHS.filter((m) => !covered.has(m));
  if (missing.length > 0 && missing.length < ALL_MONTHS.length) {
    return `Your cart blooms ${[...covered].join(', ')}. Add ${missing[0]} color!`;
  }

  return 'Here are some plants that complement your cart.';
}

export default function CartRecommendations({ catalog, onAdd }) {
  const { cartItems } = useCart();

  const recs = useMemo(() => {
    if (!catalog || catalog.length === 0 || cartItems.length === 0) return [];
    return getCartRecommendations(cartItems, catalog, 5);
  }, [cartItems, catalog]);

  // Resolve cart items to full plant objects for insight
  const cartPlants = useMemo(() => {
    if (!catalog) return [];
    return cartItems
      .map((item) => catalog.find((p) => p.sale_plant_id === item.salePlantId))
      .filter(Boolean);
  }, [cartItems, catalog]);

  const insight = useMemo(() => buildInsight(cartPlants), [cartPlants]);

  if (recs.length === 0) return null;

  return (
    <div style={{ padding: '12px 20px 8px' }}>
      <div
        style={{
          fontFamily: fonts.body,
          fontSize: size.fontXs,
          fontWeight: 600,
          color: colors.goldAlpha(0.7),
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          marginBottom: 4,
        }}
      >
        Complete Your Garden
      </div>
      {insight && (
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 12,
            color: colors.creamAlpha(0.5),
            marginBottom: 10,
          }}
        >
          {insight}
        </div>
      )}
      <div
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          paddingBottom: 4,
        }}
      >
        {recs.map((r) => (
          <CompanionCard
            key={r.plant.id}
            plant={r.plant}
            reason={r.reason}
            onAdd={onAdd}
          />
        ))}
      </div>
    </div>
  );
}
