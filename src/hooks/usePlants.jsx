import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { categoryMatch, parseSunSoil, bloomToSeasons, heightToBuckets } from '../lib/helpers';

// Hardcoded fallback data from the mockup for when Supabase isn't configured
import { PLANTS_FALLBACK } from '../lib/plantData';

export function usePlants(search, category, filters) {
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchPlants() {
      if (supabase) {
        const { data, error } = await supabase
          .from('plants')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true });
        if (!error && data) {
          setPlants(data);
        }
      } else {
        setPlants(PLANTS_FALLBACK);
      }
      setLoading(false);
    }
    fetchPlants();
  }, []);

  const filtered = useMemo(() => {
    return plants.filter((p) => {
      // Category pills
      if (!categoryMatch(p, category)) return false;

      // Text search
      if (search) {
        const q = search.toLowerCase();
        const searchable = [p.name, p.color, p.category, p.soil, p.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      // Dynamic filters
      if (filters) {
        // Sun: plant matches if any of its sun values is in the selected set
        if (filters.sun.length > 0) {
          const plantSun = parseSunSoil(p.sun);
          if (!filters.sun.some((f) => plantSun.includes(f))) return false;
        }

        // Soil: same logic
        if (filters.soil.length > 0) {
          const plantSoil = parseSunSoil(p.soil);
          if (!filters.soil.some((f) => plantSoil.includes(f))) return false;
        }

        // Bloom season
        if (filters.bloom.length > 0) {
          const seasons = bloomToSeasons(p.bloom_months);
          if (seasons.length === 0 || !filters.bloom.some((f) => seasons.includes(f))) return false;
        }

        // Height
        if (filters.height && filters.height.length > 0) {
          const buckets = heightToBuckets(p.height);
          if (buckets.length === 0 || !filters.height.some((f) => buckets.includes(f))) return false;
        }

        // Color
        if (filters.color.length > 0) {
          if (!p.color || !filters.color.some((f) => p.color.toLowerCase().includes(f.toLowerCase()))) return false;
        }

        // Booleans
        if (filters.pollinator && !p.is_pollinator) return false;
        if (filters.jumbo && !p.is_jumbo) return false;
      }

      return true;
    });
  }, [plants, search, category, filters]);

  return { plants: filtered, allPlants: plants, loading };
}
