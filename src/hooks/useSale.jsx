import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

// Legal transitions, mirroring the sale_status_transition_guard trigger.
// The UI offers only these; the trigger + RPC are the backstop.
export const ALLOWED_TRANSITIONS = {
  draft: ['preview', 'open', 'archived'],
  preview: ['draft', 'open', 'archived'],
  open: ['closed', 'archived'],
  closed: ['open', 'fulfilling', 'archived'],
  fulfilling: ['closed', 'fulfilled', 'archived'],
  fulfilled: ['archived'],
  archived: [],
};

/** One sale + its sale_plants (nested plant + primary image). */
export function useSale(saleId) {
  const { site } = useSite();
  const siteId = site?.id;
  const [state, setState] = useState({ sale: null, salePlants: [], loading: true, error: null });

  const refresh = useCallback(async () => {
    if (!saleId || !siteId) return;
    const [{ data: sale, error: e1 }, { data: sps, error: e2 }] = await Promise.all([
      supabase.from('sales').select('*').eq('id', saleId).eq('site_id', siteId).maybeSingle(),
      supabase
        .from('sale_plants')
        .select('*, plant:plants(id, common_name, botanical_name, category, is_jumbo, is_pollinator, is_active, plant_images(public_url, is_primary))')
        .eq('sale_id', saleId).eq('site_id', siteId)
        .order('sort_order'),
    ]);
    setState({ sale: sale || null, salePlants: sps || [], loading: false, error: e1 || e2 });
  }, [saleId, siteId]);

  useEffect(() => { refresh(); }, [refresh]);

  // Status changes MUST go through the RPC (membership + legality checks);
  // direct UPDATEs of status are for data-repair only.
  const transition = useCallback(async (targetStatus) => {
    const { error } = await supabase.rpc('sale_transition', {
      target_sale_id: saleId,
      target_status: targetStatus,
    });
    if (!error) await refresh();
    return { error };
  }, [saleId, refresh]);

  // Non-status fields (dates, pickup, grower) update directly under RLS.
  const updateSale = useCallback(async (fields) => {
    const { error } = await supabase.from('sales').update(fields).eq('id', saleId);
    if (!error) await refresh();
    return { error };
  }, [saleId, refresh]);

  const addPlants = useCallback(async (rows) => {
    const { error } = await supabase.from('sale_plants').insert(
      rows.map(r => ({ sale_id: saleId, site_id: siteId, ...r }))
    );
    if (!error) await refresh();
    return { error };
  }, [saleId, siteId, refresh]);

  const updateSalePlant = useCallback(async (salePlantId, fields) => {
    const { error } = await supabase.from('sale_plants').update(fields).eq('id', salePlantId);
    if (!error) await refresh();
    return { error };
  }, [refresh]);

  const removeSalePlant = useCallback(async (salePlantId) => {
    const { error } = await supabase.from('sale_plants').delete().eq('id', salePlantId);
    if (!error) await refresh();
    return { error };
  }, [refresh]);

  return { ...state, refresh, transition, updateSale, addPlants, updateSalePlant, removeSalePlant };
}
