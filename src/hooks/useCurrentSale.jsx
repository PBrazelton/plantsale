import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

// Statuses a buyer-facing app cares about. Ordered by precedence —
// if multiple sales exist (shouldn't per the one-visible-per-site
// partial unique index, but guarded anyway) the earliest match wins.
const STOREFRONT_STATUSES = ['open', 'preview', 'closed', 'fulfilling'];

export function useCurrentSale() {
  const { site } = useSite();
  const [state, setState] = useState({ sale: null, loading: true, error: null });

  useEffect(() => {
    if (!site || !supabase) {
      setState({ sale: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('sales')
        .select('*')
        .eq('site_id', site.id)
        .in('status', STOREFRONT_STATUSES)
        .order('order_opens_at', { ascending: false })
        .limit(1);
      if (cancelled) return;
      if (error) {
        setState({ sale: null, loading: false, error });
      } else {
        setState({ sale: data?.[0] || null, loading: false, error: null });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [site]);

  return state;
}
