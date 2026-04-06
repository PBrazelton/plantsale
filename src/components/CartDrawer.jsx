const btn = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
};

export default function CartDrawer({ items, onAdd }) {
  return (
    <div style={{ maxHeight: '50vh', overflowY: 'auto', padding: '16px 20px 8px' }}>
      {items.map((item) => (
        <div
          key={item.name}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 0',
            borderBottom: '1px dashed rgba(196,169,106,0.2)',
          }}
        >
          <div style={{ flex: 1, marginRight: 12 }}>
            <div
              style={{
                fontFamily: "'Amatic SC', cursive",
                fontSize: 22,
                fontWeight: 700,
                color: '#F0EBE0',
              }}
            >
              {item.commonName || item.name.split('(')[0].trim()}
            </div>
            <div
              style={{
                fontFamily: "'Crimson Pro', serif",
                fontSize: 13,
                color: 'rgba(240,235,224,0.4)',
                fontStyle: 'italic',
              }}
            >
              ${item.price.toFixed(2)} each
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(59,93,46,0.5)',
              borderRadius: 4,
              overflow: 'hidden',
              border: '1px solid rgba(196,169,106,0.2)',
            }}
          >
            <button
              onClick={() => onAdd(item, -1)}
              style={{
                ...btn,
                background: 'transparent',
                color: '#D4C99A',
                width: 42,
                height: 38,
                fontSize: 20,
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              {'\u2212'}
            </button>
            <span
              style={{
                color: '#C4A96A',
                fontSize: 22,
                fontWeight: 700,
                fontFamily: "'Amatic SC', cursive",
                minWidth: 24,
                textAlign: 'center',
              }}
            >
              {item.quantity}
            </span>
            <button
              onClick={() => onAdd(item, 1)}
              style={{
                ...btn,
                background: 'transparent',
                color: '#D4C99A',
                width: 42,
                height: 38,
                fontSize: 20,
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              +
            </button>
          </div>
          <div
            style={{
              fontFamily: "'Amatic SC', cursive",
              fontSize: 24,
              fontWeight: 700,
              color: '#C4A96A',
              minWidth: 65,
              textAlign: 'right',
            }}
          >
            ${(item.price * item.quantity).toFixed(2)}
          </div>
        </div>
      ))}
    </div>
  );
}
