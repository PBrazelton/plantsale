/** Shown on a cart line saved before the sale's minimum was raised. */
export default function MinimumNotice({ item, onAdd }) {
  const missing = (item.minimum ?? 1) - item.quantity;
  if (missing <= 0) return null;
  const name = item.commonName || item.name;
  return <div role="alert" className="minimum-notice">
    <span>The minimum is {item.minimum}. You have {item.quantity}.</span>
    <button type="button" onClick={() => onAdd(item, missing)} aria-label={`Add ${missing} more ${name}`}>
      Add {missing} more
    </button>
    <button type="button" onClick={() => onAdd(item, -item.quantity)} aria-label={`Remove ${name}`}>Remove</button>
  </div>;
}
