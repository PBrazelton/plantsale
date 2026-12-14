import Quantity from './Quantity';

export default function CartDrawer({ items, onAdd }) {
  return <div style={{ padding:'0 16px' }}>
    {items.map(item => (
      <div className="cart-line" key={item.salePlantId}>
        <div>
          <strong>{item.commonName || item.name}</strong>
          <small>{item.quantity} × ${item.price.toFixed(2)} · ${(item.price * item.quantity).toFixed(2)}</small>
        </div>
        <Quantity item={item} qty={item.quantity} onAdd={onAdd} />
      </div>
    ))}
  </div>;
}
