// Cart keys are sale line IDs. Names are display data and can be identical.
export function changeQuantity(cart, plant, delta) {
  const key = plant.sale_plant_id ?? plant.salePlantId;
  if (!key || !Number.isSafeInteger(delta) || !delta) return cart;
  const previous = cart[key]?.quantity ?? 0;
  const minimum = plant.minimum ?? 1;
  const next = previous + delta;
  const result = { ...cart };
  if (next <= 0) {
    delete result[key];
  } else {
    result[key] = {
      plantId: plant.plantId ?? plant.id,
      salePlantId: key,
      name: plant.name,
      commonName: plant.commonName ?? (plant.common_name + (plant.is_jumbo ? ' JUMBO' : '')),
      price: plant.price,
      is_jumbo: isJumbo(plant),
      minimum,
      quantity: Math.min(999, Math.max(minimum, next)),
    };
  }
  return result;
}

// Lines saved before is_jumbo was stored only carry the size in their label.
function isJumbo(item) {
  return item.is_jumbo ?? / JUMBO$/.test(item.commonName ?? '');
}

export function saleMinimum(item, sale) {
  return (isJumbo(item) ? sale?.jumbo_min : sale?.regular_min) ?? 1;
}

// A saved cart remembers the minimum from when each plant was added. Use the
// sale's current one. Leave quantities alone so a total never rises unasked.
export function withSaleMinimums(cart, sale) {
  return Object.fromEntries(Object.entries(cart).map(([key, item]) =>
    [key, { ...item, minimum: saleMinimum(item, sale) }]));
}

export function belowMinimum(items) {
  return items.filter(item => item.quantity < (item.minimum ?? 1));
}

// Why buyers see a minimum. Null when the sale has neither rule.
export function minimumReason(sale) {
  if (!sale || Math.max(sale.regular_min, sale.jumbo_min) <= 1
    || Math.max(sale.regular_pack, sale.jumbo_pack) <= 1) return null;
  return `Our grower sells each variety in trays of ${sale.regular_pack} regular or ${sale.jumbo_pack} jumbo plants, `
    + 'so small orders need to add up. Want fewer? Share with a friend.';
}

export function canOrder(sale, site, now = Date.now()) {
  return !!site?.checkout_enabled && sale?.status === 'open' &&
    ['offline', 'stripe', 'both'].includes(sale.checkout_mode) &&
    Date.parse(sale.order_opens_at) <= now && now < Date.parse(sale.order_closes_at);
}

// Group only unambiguous regular/jumbo pairs. Never infer a match from
// the common name alone or conflate two cultivars of the same size.
export function groupSizes(plants) {
  const groups = new Map();
  for (const plant of plants) {
    const key = plant.botanical_name?.trim().toLowerCase() || plant.sale_plant_id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(plant);
  }
  return [...groups.values()].flatMap(group =>
    group.length === 2 && !!group[0].is_jumbo !== !!group[1].is_jumbo
      ? [group.sort((a,b) => Number(!!a.is_jumbo) - Number(!!b.is_jumbo))]
      : group.map(p => [p]));
}
