import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

/** Full site catalog (members see inactive plants too), with images. */
export function useSitePlants() {
  const { site } = useSite();
  const [state, setState] = useState({ data: [], loading: true, error: null });

  const refresh = useCallback(async () => {
    if (!site?.id) return;
    const { data, error } = await supabase
      .from('plants')
      .select('*, plant_images(id, public_url, is_primary, sort_order, license, attribution, source)')
      .eq('site_id', site.id)
      .order('sort_order');
    setState({ data: data || [], loading: false, error });
  }, [site?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  return { ...state, refresh };
}
