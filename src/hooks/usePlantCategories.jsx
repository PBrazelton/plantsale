import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

let cached = null; // 6-row lookup — fetch once per session

export function usePlantCategories() {
  const [categories, setCategories] = useState(cached || []);

  useEffect(() => {
    if (cached) return;
    (async () => {
      const { data } = await supabase.from('plant_categories').select('*').order('sort_order');
      cached = data || [];
      setCategories(cached);
    })();
  }, []);

  return categories;
}
