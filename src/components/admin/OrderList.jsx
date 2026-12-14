// Order list + row, moved from the original Admin.jsx. Used by the
// dashboard and the sale-detail Orders tab.

import { needsRefundReview } from '../../lib/exports';
import Shortages from './Shortages';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { colors, size, btnReset } from '../../lib/tokens';
import { styles } from './ui';

const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

function maskName(name) {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0] + '.';
  return parts[0][0] + '. ' + parts[parts.length - 1][0] + '.';
}

export default function OrderList({ orders, loading, canSeePII, canManage, onChanged, emptyText = 'No orders yet.' }) {
  async function changeStatus(order, status) {
    if (status !== 'fulfilled' && !window.confirm('Record this offline order as ' + status + '? This does not move money.')) return;
    const { error } = await supabase.from('orders').update({ status }).eq('id', order.id).eq('status',order.status).select('id').single();
    if (error) alert(error.message);
    else onChanged?.();
  }

  if (loading) return <p style={{ color: colors.textMuted }}>Loading…</p>;
  if (!orders.length) return <p style={{ color: colors.textMuted }}>{emptyText}</p>;
  return orders.map((order) => (
    <OrderRow
      key={order.id}
      order={order}
      canSeePII={canSeePII}
      canManage={canManage}
      onChanged={onChanged}
      onStatus={status => changeStatus(order, status)}
    />
  ));
}

export function OrderRow({ order, canSeePII, canManage, onChanged, onStatus }) {
  const [expanded, setExpanded] = useState(false);
  const items = order.order_items || [];
  // Viewers get server-masked names (orders_masked view); the client
  // masking stays as belt-and-braces for any full row that slips through.
  const displayName = canSeePII ? order.customer_name : maskName(order.customer_name);
  const dollars = (order.total_cents / 100).toFixed(2);
  return (
    <div style={{ borderBottom: `1px dashed ${colors.borderLight}`, padding: '14px 0' }}>
      <button onClick={() => setExpanded((v) => !v)} style={{ ...btnReset, display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', textAlign: 'left', background: 'none' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: size.fontMd, color: colors.textDark }}>{displayName}{canSeePII && order.pickup_label && ' · ' + order.pickup_label}</div>
          {canManage && <div>#{order.id.slice(0,8)}{needsRefundReview(order) && <strong> · Review refund</strong>}</div>}
          <div style={{ fontSize: size.fontSm, color: colors.textMuted }}>
            {canSeePII && order.customer_email && <>{order.customer_email} · </>}
            {new Date(order.created_at).toLocaleDateString()} · {order.item_count} {order.item_count === 1 ? 'plant' : 'plants'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 700, fontSize: size.fontLg, color: colors.textGreenPrice }}>${dollars}</div>
          <div style={{ fontSize: size.fontSm, color: colors.textMuted, textTransform: 'capitalize' }}>{ORDER_STATUS_LABELS[order.status] || order.status}</div>
        </div>
      </button>

      {expanded && (
        <div style={{ marginTop: 12, paddingLeft: 4 }}>
          {canSeePII && order.customer_phone && (
            <div style={{ fontSize: size.fontSm, color: colors.textMuted, marginBottom: 6 }}>Phone: {order.customer_phone}</div>
          )}
          {/* Notes often contain contact details — PII-gated like the rest
              (the masked view omits the column entirely for viewers). */}
          {canSeePII && order.customer_notes && (
            <div style={{ fontSize: size.fontSm, color: colors.textMuted, fontStyle: 'italic', marginBottom: 10 }}>"{order.customer_notes}"</div>
          )}
          {items.map((it) => (
            <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: size.fontSm }}>
              <span>{it.quantity}× {it.plant_name}{it.short_qty > 0 && <> · {it.short_qty} unavailable · {it.refunded_qty} refunded</>}</span>
              <span style={{ fontFamily: 'ui-monospace, Menlo, monospace', color: colors.textMuted }}>${((it.unit_price_cents * it.quantity) / 100).toFixed(2)}</span>
            </div>
          ))}
          {canManage && <>
            <p>#{order.id.slice(0,8)} · {order.payment_method || 'Legacy'}
              {order.email_error && ' · Email not sent, follow up manually'}
              {order.tax_cents > 0 && ' · Tax $' + (order.tax_cents/100).toFixed(2)}
              {order.service_cents > 0 && ' · Service $' + (order.service_cents/100).toFixed(2)}
              {order.refunded_cents > 0 && ' · Refunded $' + (order.refunded_cents/100).toFixed(2)}
            </p>
            {order.payment_method === 'offline' && order.status === 'pending' && <>
              <button onClick={()=>onStatus('paid')} style={styles.buttonPrimary}>Record payment</button>
              <button onClick={()=>onStatus('cancelled')} style={styles.buttonMuted}>Cancel reservation</button>
            </>}
            {!order.refund_review && needsRefundReview(order) && <p>This order contains a withdrawn variety. Review it in Refunds before pickup.</p>}
            {order.active_refund && <p>Refund in progress. See the Refunds tab before making any changes.</p>}
            {!order.active_refund && order.payment_method && ['paid','fulfilled'].includes(order.status) &&
              <Shortages key={order.allocation_version} order={order} onChanged={onChanged} />}
            {order.status === 'paid' && !needsRefundReview(order) && <button onClick={()=>onStatus('fulfilled')} style={styles.buttonPrimary}>Mark fulfilled</button>}
            {order.payment_method === 'offline' && ['paid','fulfilled'].includes(order.status) &&
              <button onClick={()=>onStatus('refunded')} style={styles.buttonMuted}>Record full refund</button>}
          </>}
        </div>
      )}
    </div>
  );
}
