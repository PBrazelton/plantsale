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
      minimum,
      quantity: Math.min(999, Math.max(minimum, next)),
    };
  }
  return result;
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
