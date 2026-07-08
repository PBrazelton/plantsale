import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

// The RAW sites row (members can read it via sites_member_select). The
// site_public view that SiteContext holds lacks is_published,
// contact_phone, and terms_accepted_at — the dashboard checklist and
// settings pages need the base table.
export function useAdminSite() {
  const { site } = useSite();
  const [state, setState] = useState({ data: null, loading: true, error: null });

  const refresh = useCallback(async () => {
    if (!site?.id) return;
    const { data, error } = await supabase.from('sites').select('*').eq('id', site.id).maybeSingle();
    setState({ data: data || null, loading: false, error });
  }, [site?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  return { ...state, refresh };
}
