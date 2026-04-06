import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { categoryMatch } from '../lib/helpers';

// Hardcoded fallback data from the mockup for when Supabase isn't configured
import { PLANTS_FALLBACK } from '../lib/plantData';

export function usePlants(search, category) {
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
        // Use fallback data when Supabase isn't configured
        setPlants(PLANTS_FALLBACK);
      }
      setLoading(false);
    }
    fetchPlants();
  }, []);

  const filtered = useMemo(() => {
    return plants.filter((p) => {
      if (!categoryMatch(p, category)) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.color || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.soil || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [plants, search, category]);

  return { plants: filtered, loading };
}
