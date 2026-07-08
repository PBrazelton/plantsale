// Sale export aggregation — pure functions, DOM-free.
//
// AUTHORITATIVE RULE (spec §order_items): exports use the snapshot
// columns (plant_name, unit_price_cents) and NEVER join back to plants —
// renaming or deleting a plant after orders exist must not alter
// historical grower/pickup lists.

// Cancelled and refunded orders are excluded; everything else counts
// (Stripe is stubbed, so real orders currently sit at 'pending').
export const EXPORT_STATUSES = ['pending', 'paid', 'fulfilled'];

export function exportableOrders(orders) {
  return (orders || []).filter(o => EXPORT_STATUSES.includes(o.status));
}

function statusCounts(orders) {
  const counts = {};
  for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
  return counts;
}

/**
 * Grower list: group items by (plant_name, unit_price_cents), sum
 * quantities, compute extended totals. Two snapshots sharing name AND
 * price merge deliberately — including plant_id would split one plant
 * across deleted/live rows.
 */
export function aggregateGrower(orders) {
  const included = exportableOrders(orders);
  const groups = new Map();
  for (const order of included) {
    for (const item of order.order_items || []) {
      const key = `${item.plant_name}|${item.unit_price_cents}`;
      const g = groups.get(key) || { plant_name: item.plant_name, unit_price_cents: item.unit_price_cents, quantity: 0 };
      g.quantity += item.quantity;
      groups.set(key, g);
    }
  }
  const lines = [...groups.values()]
    .map(g => ({ ...g, ext_cents: g.quantity * g.unit_price_cents }))
    .sort((a, b) =>
      a.plant_name.localeCompare(b.plant_name) || a.unit_price_cents - b.unit_price_cents);
  return {
    lines,
    totalQty: lines.reduce((s, l) => s + l.quantity, 0),
    totalCents: lines.reduce((s, l) => s + l.ext_cents, 0),
    orderCount: included.length,
    countsByStatus: statusCounts(included),
  };
}

export function dollars(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function csvCell(value) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function growerCsv(result) {
  const rows = [
    ['PLANT', 'QTY', 'UNIT', 'EXT'],
    ...result.lines.map(l => [l.plant_name, l.quantity, dollars(l.unit_price_cents), dollars(l.ext_cents)]),
    ['TOTAL', result.totalQty, '', dollars(result.totalCents)],
  ];
  return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
}

/** "12 Anise Hyssop\n4 Anise Hyssop JUMBO…" — quantities-only paste block. */
export function pasteText(result) {
  return result.lines
    // Strip the botanical parenthetical for the grower-friendly short form.
    .map(l => `${l.quantity} ${l.plant_name.replace(/\s*\([^)]*\)\s*$/, '')}`)
    .join('\n');
}

/** Pickup list: exportable orders sorted by customer name, items + total. */
export function groupPickup(orders) {
  return exportableOrders(orders)
    .map(o => ({
      ...o,
      items: (o.order_items || []).map(it => ({
        ...it,
        ext_cents: it.quantity * it.unit_price_cents,
      })),
    }))
    .sort((a, b) => (a.customer_name || '').localeCompare(b.customer_name || ''));
}
