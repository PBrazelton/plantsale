import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

/** All sales for the site, newest first (members see every status). */
export function useSales() {
  const { site } = useSite();
  const [state, setState] = useState({ data: [], loading: true, error: null });

  const refresh = useCallback(async () => {
    if (!site?.id) return;
    const { data, error } = await supabase
      .from('sales')
      .select('*')
      .eq('site_id', site.id)
      .order('created_at', { ascending: false });
    setState({ data: data || [], loading: false, error });
  }, [site?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  return { ...state, refresh };
}
