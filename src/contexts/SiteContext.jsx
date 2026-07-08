import { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const SiteContext = createContext(null);

// Reserved slugs that also appear in sites.slug_reserved CHECK.
const RESERVED = new Set(['admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support']);

function resolveSlug() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('site');
  if (fromQuery) return fromQuery;

  const host = window.location.hostname;
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.endsWith('.local');

  if (!isLocal) {
    const parts = host.split('.');
    // unity.plantsalesite.com → "unity". Require at least 3 parts so the
    // apex domain itself falls through to the platform landing.
    if (parts.length >= 3) {
      const candidate = parts[0];
      if (!RESERVED.has(candidate)) return candidate;
    }
  }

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
        ({ data, error } = await supabase
          .from('sites')
          .select('id, slug, name, tagline, theme, logo_url, contact_email, about')
          .eq('slug', slug)
          .maybeSingle());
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
