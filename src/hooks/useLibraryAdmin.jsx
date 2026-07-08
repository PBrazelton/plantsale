import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const PAGE = 100;

/**
 * Platform-admin library listing. Deliberately separate from
 * useLibrarySearch — PlantImport depends on that hook's approved-only,
 * 2-char-minimum semantics. Platform admins see pending/rejected rows
 * through RLS automatically.
 */
export function useLibraryAdmin({ query, status }) {
  const [state, setState] = useState({ data: [], loading: true, error: null, hasMore: false });
  const [page, setPage] = useState(0);

  useEffect(() => { setPage(0); }, [query, status]);

  const refresh = useCallback(async () => {
    let q = supabase
      .from('plant_library')
      .select('*, library_images(*)')
      .order('common_name')
      .range(0, (page + 1) * PAGE - 1);
    const term = query.trim().replace(/[%_,]/g, '');
    if (term) q = q.or(`common_name.ilike.%${term}%,botanical_name.ilike.%${term}%`);
    if (status) q = q.eq('review_status', status);
    const { data, error } = await q;
    setState({
      data: data || [],
      loading: false,
      error,
      hasMore: (data || []).length === (page + 1) * PAGE,
    });
  }, [query, status, page]);

  useEffect(() => { refresh(); }, [refresh]);

  return { ...state, refresh, loadMore: () => setPage(p => p + 1) };
}
