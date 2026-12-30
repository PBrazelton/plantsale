// Order search and status filtering for the admin Orders tab. DOM-free.
import { needsRefundReview } from './exports.js';

export const ORDER_FILTERS = [
  ['all', 'All orders'],
  ['paid', 'Paid'],
  ['pending', 'Pending'],
  ['fulfilled', 'Fulfilled'],
  ['refunded', 'Refunded'],
  ['cancelled', 'Cancelled'],
  ['review', 'Needs refund review'],
];

// Every word must match somewhere, so "smith aster" finds Smith's asters.
// Phone numbers also match without punctuation.
function matchesSearch(order, search) {
  const phone = (order.customer_phone || '').replace(/\D/g, '');
  const text = [
    order.customer_name, order.pickup_label, order.customer_email, order.customer_phone,
    '#' + order.id.slice(0, 8), ...(order.order_items || []).map(i => i.plant_name),
  ].filter(Boolean).join('\n').toLowerCase();
  const query = search.trim().toLowerCase();
  if (/^[\d\s().+-]+$/.test(query)) {
    const digits = query.replace(/\D/g, '');
    if (digits.length >= 4 && phone.includes(digits)) return true;
  }
  return query.split(/\s+/).every(word => text.includes(word));
}

export function filterOrders(orders, { search = '', status = 'all' } = {}) {
  return orders.filter(order =>
    (status === 'all' || (status === 'review' ? needsRefundReview(order) : order.status === status)) &&
    matchesSearch(order, search));
}
