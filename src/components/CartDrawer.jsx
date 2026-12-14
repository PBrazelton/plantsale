import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function CartDrawer({ items, onAdd }) {
  return (
    <div style={{ maxHeight: '50vh', overflowY: 'auto', padding: '16px 20px 8px' }}>
      {items.map((item) => (
        <div
          key={item.salePlantId}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 0',
            borderBottom: `1px dashed ${colors.goldAlpha(0.2)}`,
          }}
        >
          <div style={{ flex: 1, marginRight: 12 }}>
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: size.fontMd,
                fontWeight: 600,
                color: colors.textCream,
              }}
            >
              {item.commonName || item.name.split('(')[0].trim()}
            </div>
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: size.fontXs,
                color: colors.creamAlpha(0.4),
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
              borderRadius: size.radiusSmall,
              overflow: 'hidden',
              border: `1px solid ${colors.goldAlpha(0.2)}`,
            }}
          >
            <button
              onClick={() => onAdd(item, -1)}
              style={{
                ...btnReset,
                background: 'transparent',
                color: '#D4C99A',
                width: 42,
                height: 38,
                fontSize: 20,
              }}
            >
              {'\u2212'}
            </button>
            <span
              style={{
                color: colors.textGold,
                fontSize: size.fontMd,
                fontWeight: 700,
                fontFamily: fonts.body,
                minWidth: 24,
                textAlign: 'center',
              }}
            >
              {item.quantity}
            </span>
            <button
              onClick={() => onAdd(item, 1)}
              style={{
                ...btnReset,
                background: 'transparent',
                color: '#D4C99A',
                width: 42,
                height: 38,
                fontSize: 20,
              }}
            >
              +
            </button>
          </div>
          <div
            style={{
              fontFamily: fonts.body,
              fontSize: size.fontLg,
              fontWeight: 700,
              color: colors.textGold,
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
