import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Debounced platform-library search by common or botanical name.
 * RLS already restricts anon/authenticated reads to approved rows.
 */
export function useLibrarySearch(query) {
  const [state, setState] = useState({ data: [], loading: false, error: null });

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setState({ data: [], loading: false, error: null });
      return;
    }
    setState(s => ({ ...s, loading: true }));
    let cancelled = false;
    const timer = setTimeout(async () => {
      const escaped = q.replace(/[%_,]/g, '');
      const { data, error } = await supabase
        .from('plant_library')
        .select('*, library_images(public_url, license, attribution, source_url, is_default)')
        .or(`common_name.ilike.%${escaped}%,botanical_name.ilike.%${escaped}%`)
        .order('common_name')
        .limit(30);
      if (!cancelled) setState({ data: data || [], loading: false, error });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  return state;
}
