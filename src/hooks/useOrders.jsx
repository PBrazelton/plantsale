import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';

/**
 * Orders for the site (optionally scoped to one sale), role-aware:
 * owners/admins read the base table (full PII); viewers read the
 * orders_masked view, which has no email/phone and a server-masked name.
 * The masked view has no FK metadata, so items are fetched separately
 * and stitched in on that path.
 */
export function useOrders({ role, saleId = null, limit = null }) {
  const { site } = useSite();
  const siteId = site?.id;
  const [state, setState] = useState({ data: [], loading: true, error: null });
  const isPrivileged = role === 'owner' || role === 'admin';

  const refresh = useCallback(async () => {
    if (!siteId || !role) return;
    let data, error;
    if (isPrivileged) {
      // Two composite FKs from order_items to orders — name the one we want.
      // Never silently export only the first PostgREST page.
      data = [];
      const pageSize = limit || 250;
      let count;
      do {
        let q = supabase
          .from('orders')
          .select('*, order_items:order_items!order_items_order_id_site_id_fkey(*)', { count: 'exact' })
          .eq('site_id', siteId)
          .order('created_at', { ascending: false }).order('id');
        if (saleId) q = q.eq('sale_id', saleId);
        const page = await q.range(data.length, data.length + pageSize - 1);
        if (page.error) { error = page.error; break; }
        if ((count != null && count !== page.count) || page.data.some(order =>
          order.order_items.reduce((sum, item) => sum + item.quantity, 0) !== order.item_count)) {
          error = new Error('Order data changed or is incomplete. Reload before exporting.');
          break;
        }
        count = page.count;
        data.push(...page.data);
        if (!page.data.length || limit) break;
      } while (data.length < count);
      if (!limit && !error && data.length !== count) error = new Error('Incomplete export');
      if (error) data = [];
    } else {
      let q = supabase
        .from('orders_masked')
        .select('*')
        .eq('site_id', siteId)
        .order('created_at', { ascending: false });
      if (saleId) q = q.eq('sale_id', saleId);
      if (limit) q = q.limit(limit);
      ({ data, error } = await q);
      if (!error && data?.length) {
        const { data: items } = await supabase
          .from('order_items')
          .select('*')
          .in('order_id', data.map(o => o.id));
        const byOrder = new Map();
        for (const it of items || []) {
          if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
          byOrder.get(it.order_id).push(it);
        }
        data = data.map(o => ({ ...o, order_items: byOrder.get(o.id) || [] }));
      }
    }
    setState({ data: data || [], loading: false, error });
  }, [siteId, role, isPrivileged, saleId, limit]);

  useEffect(() => { refresh(); }, [refresh]);

  return { ...state, refresh };
}
