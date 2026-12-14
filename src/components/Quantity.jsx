export default function Quantity({ item, qty, onAdd }) {
  const min = item.minimum ?? 1;
  const name = item.commonName || item.common_name + (item.is_jumbo ? ' jumbo' : ' regular');
  if (!onAdd) return null;
  if (!qty) {
    return <button className="tool add" onClick={() => onAdd(item, min)}
      aria-label={`Add ${min} ${name} for $${(min * item.price).toFixed(2)}`}>
      Add {min} · ${(min * item.price).toFixed(2)}
    </button>;
  }
  return <div className="stepper">
    {qty <= min
      ? <button className="remove" aria-label={'Remove ' + name} onClick={() => onAdd(item, -qty)}>Remove</button>
      : <button aria-label={'Decrease ' + name} onClick={() => onAdd(item, -1)}>−</button>}
    <strong aria-live="polite">{qty}</strong>
    <button disabled={qty >= 999} aria-label={'Increase ' + name} onClick={() => onAdd(item, 1)}>+</button>
  </div>;
}
