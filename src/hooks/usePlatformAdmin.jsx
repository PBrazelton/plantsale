import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// { user, isPlatformAdmin, loading } — no site dependency; the platform
// surface must work with no tenant resolved. Uses the is_platform_admin()
// RPC (SECURITY DEFINER, already granted to authenticated).
export function usePlatformAdmin() {
  const [state, setState] = useState({ user: null, isPlatformAdmin: false, loading: true });

  useEffect(() => {
    if (!supabase) {
      setState({ user: null, isPlatformAdmin: false, loading: false });
      return;
    }

    let cancelled = false;

    async function resolve(session) {
      if (!session) {
        if (!cancelled) setState({ user: null, isPlatformAdmin: false, loading: false });
        return;
      }
      const { data } = await supabase.rpc('is_platform_admin');
      if (!cancelled) setState({ user: session.user, isPlatformAdmin: !!data, loading: false });
    }

    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => resolve(session));

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  return state;
}
