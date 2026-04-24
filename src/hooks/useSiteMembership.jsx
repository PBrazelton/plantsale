import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

// { user, role, loading }
// role is 'owner' | 'admin' | 'viewer' | null; null means signed in but
// not a member of the current site (or signed out).
export function useSiteMembership() {
  const { site } = useSite();
  const [state, setState] = useState({ user: null, role: null, loading: true });

  useEffect(() => {
    if (!supabase) {
      setState({ user: null, role: null, loading: false });
      return;
    }

    let cancelled = false;

    async function resolve(session) {
      if (!session) {
        if (!cancelled) setState({ user: null, role: null, loading: false });
        return;
      }
      if (!site) {
        if (!cancelled) setState({ user: session.user, role: null, loading: false });
        return;
      }
      const { data } = await supabase
        .from('site_members')
        .select('role')
        .eq('site_id', site.id)
        .eq('user_id', session.user.id)
        .maybeSingle();
      if (!cancelled) {
        setState({ user: session.user, role: data?.role || null, loading: false });
      }
    }

    supabase.auth.getSession().then(({ data }) => resolve(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      resolve(session);
    });

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe();
    };
  }, [site]);

  return state;
}
