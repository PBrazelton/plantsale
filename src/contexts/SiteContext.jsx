import { createContext, useContext, useEffect, useState } from 'react';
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
      const { data, error } = await supabase
        .from('site_public')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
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
  }, []);

  return <SiteContext.Provider value={state}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside <SiteProvider>');
  return ctx;
}
