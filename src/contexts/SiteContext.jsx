import { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { tenantSlugFromHostname } from '../lib/slug';

const SiteContext = createContext(null);

function resolveSlug() {
  // The URL is the single source of tenant truth: ?site=<slug> locally,
  // subdomain in production. No hidden session state — <KeepSiteParam>
  // in App.jsx re-appends the query param when router links drop it, so
  // navigating to the bare URL always means "back to the landing page".
  const params = new URLSearchParams(window.location.search);
  if (params.has('site')) {
    return params.get('site') || null; // ?site= (empty) = explicitly no site
  }

  // Subdomain tenancy applies ONLY under the production zone — on any
  // other host (workers.dev previews, localhost) the first label is not
  // a slug. The apex itself yields null → platform landing.
  const fromHost = tenantSlugFromHostname(window.location.hostname);
  if (fromHost) return fromHost;

  return import.meta.env.VITE_DEFAULT_SITE_SLUG || null;
}

export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: null, loading: true, error: null });
  // Bumped by refresh() so a theme/settings save can rehydrate the site.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const slug = resolveSlug();
    if (!slug) {
      setState({ site: null, loading: false, error: null });
      return;
    }

    if (!supabase) {
      setState({ site: null, loading: false, error: new Error('Supabase not configured') });
      return;
    }

    let cancelled = false;
    (async () => {
      let { data, error } = await supabase
        .from('site_public')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!data && !error) {
        // site_public only exposes published+active sites. Members of an
        // unpublished site (fresh signup, or just clicked Unpublish) must
        // still reach /admin — fall back to the base table, which RLS
        // opens to members only. Anonymous visitors still get no site.
        // checkout_enabled is derived here so both paths yield the same
        // site shape (the view computes it from private payment_config).
        ({ data, error } = await supabase
          .from('sites')
          .select('id, slug, name, tagline, theme, logo_url, contact_email, about, payment_config')
          .eq('slug', slug)
          .maybeSingle());
        if (data) {
          const { payment_config, ...rest } = data;
          data = {
            ...rest,
            checkout_enabled: (payment_config?.mode || 'order-capture') !== 'display-only',
          };
        }
      }
      if (cancelled) return;
      if (error) {
        setState({ site: null, loading: false, error });
      } else {
        setState({ site: data || null, loading: false, error: null });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [generation]);

  const refresh = useCallback(() => setGeneration(g => g + 1), []);

  // Re-resolve on sign-in/out: the members-only base-table fallback above
  // can only succeed once a session exists.
  useEffect(() => {
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') refresh();
    });
    return () => sub?.subscription?.unsubscribe();
  }, [refresh]);

  return (
    <SiteContext.Provider value={{ ...state, refresh }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside <SiteProvider>');
  return ctx;
}
