// Supabase stores a percentage with three decimal places (e.g. 9.025).
// Work in integer cents, rounding each charge once like reserve_order.
export function saleTotal(subtotal, sale) {
  const charge = rate => Math.round(subtotal * Math.round((rate || 0) * 1000) / 100000);
  const tax = charge(sale.tax_percent);
  const service = charge(sale.service_percent);
  return { subtotal, tax, service, total: subtotal + tax + service };
}

export function saleDate(iso, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || undefined, month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(new Date(iso));
}

export function pickupText(sale, fallbackZone) {
  const where = sale.pickup_location ? ' at ' + sale.pickup_location : '';
  if (!sale.pickup_at) {
    return sale.pickup_estimate
      ? 'Pickup expected in ' + sale.pickup_estimate + where + '. Date to be confirmed.'
      : 'Pickup date to be confirmed' + where + '.';
  }
  const zone = sale.sale_timezone || fallbackZone;
  let when = saleDate(sale.pickup_at, zone);
  if (sale.pickup_end_at) when += ' to ' + saleDate(sale.pickup_end_at, zone);
  return 'Pickup ' + when + where + '.';
}
