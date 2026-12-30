import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useCurrentSale } from './useCurrentSale';
import { saleMinimum } from '../lib/cart';
import { categoryMatch, parseSunSoil, bloomToSeasons, heightToBuckets } from '../lib/helpers';

// v3 category codes → display names. Storefront components use the
// display names in category pills, so the adapter converts on read.
const CATEGORY_LABEL = {
  'sunny-native': 'Sunny Native',
  'shade-native': 'Shade Native',
  'shrubs-trees': 'Shrubs & Trees',
  'grasses-sedges': 'Grasses & Sedges',
  'ferns': 'Ferns',
  'other': 'Other',
};

// Projects a v3 sale_plants row (with nested plant + images) into the
// legacy single-plant shape consumed by the storefront components.
// Minimizes churn: PlantCard/Grid/CategoryPills keep working with
// plant.name, plant.price (dollars), plant.image_url.
function projectSalePlant(row, sale) {
  const plant = row.plant;
  if (!plant) return null;

  const primary = (plant.plant_images || []).find((img) => img.is_primary);
  const pollinatorMarker = plant.is_pollinator ? ' (BEE)' : '';
  const legacyName = plant.botanical_name
    ? `${plant.common_name} (${plant.botanical_name}${pollinatorMarker})`
    : plant.common_name;

  return {
    // Legacy display fields
    id: plant.id,
    sale_plant_id: row.id,
    minimum: saleMinimum(plant, sale),
    name: legacyName,
    common_name: plant.common_name,
    botanical_name: plant.botanical_name,
    description: plant.description,
    sun: plant.sun,
    soil: plant.soil,
    height: plant.height,
    color: plant.color,
    bloom_months: plant.bloom_months,
    is_pollinator: plant.is_pollinator,
    is_jumbo: plant.is_jumbo,
    category: CATEGORY_LABEL[plant.category] || plant.category || 'Other',

    // Pricing + stock (v3 lives on sale_plants)
    price: row.price_cents / 100,
    price_cents: row.price_cents,
    stock_quantity: row.stock_limit,

    // Image (v3 lives on plant_images)
    image_url: primary?.public_url || null,
    image_filename: primary?.storage_path || null,
    image_attribution: primary?.attribution || null,
  };
}

export function usePlants(search, category, filters) {
  const { sale, loading: saleLoading } = useCurrentSale();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (saleLoading) return;
    if (!sale || !supabase) {
      setRows([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('sale_plants')
        .select(`
          id, price_cents, stock_limit, is_available, sort_order,
          plant:plants (
            id, common_name, botanical_name, description,
            sun, soil, height, color, bloom_months,
            category, is_pollinator, is_jumbo,
            plant_images ( public_url, storage_path, attribution, is_primary )
          )
        `)
        .eq('sale_id', sale.id)
        .eq('is_available', true)
        .order('sort_order', { ascending: true });
      if (cancelled) return;
      if (!error && data) {
        setRows(data.map(row => projectSalePlant(row, sale)).filter(Boolean));
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [sale, saleLoading]);

  const filtered = useMemo(() => {
    return rows.filter((p) => {
      if (!categoryMatch(p, category)) return false;

      if (search) {
        const q = search.toLowerCase();
        const searchable = [p.name, p.color, p.category, p.soil, p.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      if (filters) {
        if (filters.sun.length > 0) {
          const plantSun = parseSunSoil(p.sun);
          if (!filters.sun.some((f) => plantSun.includes(f))) return false;
        }
        if (filters.soil.length > 0) {
          const plantSoil = parseSunSoil(p.soil);
          if (!filters.soil.some((f) => plantSoil.includes(f))) return false;
        }
        if (filters.bloom.length > 0) {
          const seasons = bloomToSeasons(p.bloom_months);
          if (seasons.length === 0 || !filters.bloom.some((f) => seasons.includes(f))) return false;
        }
        if (filters.height && filters.height.length > 0) {
          const buckets = heightToBuckets(p.height);
          if (buckets.length === 0 || !filters.height.some((f) => buckets.includes(f))) return false;
        }
        if (filters.color.length > 0) {
          if (!p.color || !filters.color.some((f) => p.color.toLowerCase().includes(f.toLowerCase()))) return false;
        }
        if (filters.pollinator && !p.is_pollinator) return false;
        if (filters.jumbo && !p.is_jumbo) return false;
      }

      return true;
    });
  }, [rows, search, category, filters]);

  return { sale, plants: filtered, allPlants: rows, loading: loading || saleLoading };
}
