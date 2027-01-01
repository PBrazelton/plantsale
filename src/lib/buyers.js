// Who gets buyer email, and what it says. Shared by the admin screens and
// the Worker, so the preview always matches the message that goes out.
import { csvCell, exportableOrders } from './exports.js';
import { pickupText } from './sale.js';

const remaining = order => (order.order_items || [])
  .reduce((n, i) => n + i.quantity - (i.short_qty ?? 0), 0);

// Buyers place a separate order per bag, so combine them by address.
function byAddress(orders) {
  const groups = new Map();
  const oldestFirst = [...orders].sort((a, b) =>
    (a.created_at || '').localeCompare(b.created_at || '') || a.id.localeCompare(b.id));
  for (const order of oldestFirst) {
    const email = order.customer_email.trim();
    const key = email.toLowerCase();
    const buyer = groups.get(key) ?? { email, name: order.customer_name, phone: null, orders: [] };
    buyer.phone ||= order.customer_phone || null;
    buyer.orders.push(order);
    groups.set(key, buyer);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
}

/** Everyone with a paid order, including those who already collected. */
export function buyerList(orders) {
  return byAddress(exportableOrders(orders));
}

/** Buyers who still have paid plants to collect. Only they get pickup email. */
export function pickupBuyers(orders) {
  return byAddress((orders || []).filter(o => o.status === 'paid' && remaining(o) > 0));
}

export function buyerCsv(buyers) {
  const rows = [['NAME', 'EMAIL', 'PHONE', 'ORDERS', 'BAG LABELS', 'PLANTS TO COLLECT'],
    ...buyers.map(b => [
      b.name, b.email, b.phone || '',
      b.orders.map(o => '#' + o.id.slice(0, 8)).join(' '),
      b.orders.map(o => o.pickup_label).filter(Boolean).join('; '),
      b.orders.filter(o => o.status === 'paid').reduce((n, o) => n + remaining(o), 0),
    ])];
  return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
}

export function pickupDetails(sale, zone) {
  return [pickupText(sale, zone), sale.pickup_info].filter(Boolean).join('\n');
}

/** The calendar day of pickup where the sale happens, as YYYY-MM-DD. */
export function pickupDay(sale, zone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: sale.sale_timezone || zone || undefined })
    .format(new Date(sale.pickup_at));
}

export function reminderTime(sale) {
  return sale.pickup_at && sale.reminder_days
    ? new Date(Date.parse(sale.pickup_at) - sale.reminder_days * 86400000) : null;
}

export function pickupEmail({ kind, sale, buyer, note, replyTo, zone }) {
  const reminder = kind === 'reminder';
  const lines = buyer.orders.map(o => {
    const count = remaining(o);
    const heading = ['Order #' + o.id.slice(0, 8), o.pickup_label, count + (count === 1 ? ' plant' : ' plants')]
      .filter(Boolean).join(' · ');
    if (!reminder) return heading;
    return [heading, ...o.order_items.filter(i => i.quantity > (i.short_qty ?? 0))
      .map(i => '  ' + (i.quantity - (i.short_qty ?? 0)) + ' × ' + i.plant_name)].join('\n');
  });
  return {
    subject: ((reminder ? 'Pickup reminder: ' : 'Pickup update: ') + sale.title).replace(/\s+/g, ' ').trim(),
    body: [
      'Hi ' + buyer.name + ',',
      (reminder ? 'This is a reminder to pick up your plants from ' : 'Here are the latest pickup details for ') + sale.title + '.',
      pickupDetails(sale, zone),
      note?.trim(),
      lines.join('\n'),
      replyTo && 'Questions? Reply to this email.',
    ].filter(Boolean).join('\n\n'),
  };
}
