// Sale export aggregation — pure functions, DOM-free.
//
// AUTHORITATIVE RULE (spec §order_items): exports use the snapshot
// columns (plant_name, unit_price_cents) and NEVER join back to plants —
// renaming or deleting a plant after orders exist must not alter
// historical grower/pickup lists.

// Pending includes abandoned Stripe sessions and unpaid offline orders.
export const EXPORT_STATUSES = ['paid', 'fulfilled'];

export function exportableOrders(orders) {
  return (orders || []).filter(o => EXPORT_STATUSES.includes(o.status));
}

// A pending payment can settle after a batch has already been approved.
export function needsRefundReview(order) {
  return order.refund_review || (order.status === 'paid' &&
    order.order_items?.some(i => i.withdrawn && i.refunded_qty < i.quantity));
}

function statusCounts(orders) {
  const counts = {};
  for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
  return counts;
}

// A price change during a sale must not trigger a second pack purchase.
// Aggregate customer revenue separately from quantities for the nursery.
export function aggregateGrower(orders) {
  const included = exportableOrders(orders);
  const groups = new Map();
  for (const order of included) {
    for (const item of order.order_items || []) {
      const quantity = item.quantity - (item.short_qty ?? 0);
      if (!quantity) continue;
      const pack = item.pack_size ?? 1;
      const key = JSON.stringify([item.plant_name, pack]);
      const g = groups.get(key) ?? { plant_name: item.plant_name, pack, quantity: 0, ext_cents: 0 };
      g.quantity += quantity;
      g.ext_cents += quantity * item.unit_price_cents;
      groups.set(key, g);
    }
  }
  const lines = [...groups.values()].map(g => {
    const buy = Math.ceil(g.quantity / g.pack) * g.pack;
    return { ...g, buy, extra: buy - g.quantity };
  }).sort((a, b) => a.plant_name.localeCompare(b.plant_name));
  const sum = key => lines.reduce((n, line) => n + line[key], 0);
  return {
    lines, totalQty: sum('quantity'), totalBuy: sum('buy'), totalExtra: sum('extra'),
    totalCents: sum('ext_cents'), orderCount: included.length, countsByStatus: statusCounts(included),
  };
}

export function dollars(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function csvCell(value) {
  const s = String(value).replace(/^[=+@-]/, "'$&");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function growerCsv(result) {
  const rows = [
    ['PLANT', 'ORDERED', 'PACK SIZE', 'BUY', 'EXTRAS', 'CUSTOMER TOTAL'],
    ...result.lines.map(l => [l.plant_name, l.quantity, l.pack, l.buy, l.extra, dollars(l.ext_cents)]),
    ['TOTAL', result.totalQty, '', result.totalBuy, result.totalExtra, dollars(result.totalCents)],
  ];
  return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
}

/** "12 Anise Hyssop\n4 Anise Hyssop JUMBO…" — quantities-only paste block. */
export function pasteText(result) {
  return result.lines
    // Strip the botanical parenthetical for the grower-friendly short form.
    .map(l => `${l.buy} ${l.plant_name.replace(/\s*\([^)]*\)\s*$/, '')}`)
    .join('\n');
}

/** Name signs: one per paid order that still has plants to collect. */
export function signOrders(orders) {
  return groupPickup(orders).filter(o => o.status === 'paid' && o.items.some(i => i.pack_qty > 0));
}

/** Pickup list: exportable orders sorted by customer name, items + total. */
export function groupPickup(orders) {
  return exportableOrders(orders)
    .map(o => ({
      ...o,
      items: (o.order_items || []).map(it => ({
        ...it,
        pack_qty: it.quantity - (it.short_qty ?? 0),
        ext_cents: (it.quantity - (it.short_qty ?? 0)) * it.unit_price_cents,
      })),
    }))
    .sort((a, b) => (a.customer_name || '').localeCompare(b.customer_name || ''));
}
