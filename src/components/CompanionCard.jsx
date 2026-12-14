import { fonts, colors, size, btnReset } from '../lib/tokens';
import { parseCommonName } from '../lib/helpers';

export default function CompanionCard({ plant, reason, onAdd }) {
  const common = parseCommonName(plant.name);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 12px',
        background: colors.kraftLight,
        borderRadius: size.radius,
        border: `1px solid ${colors.borderLight}`,
        minWidth: 240,
        flexShrink: 0,
      }}
    >
      {/* Thumbnail */}
      {plant.image_url ? (
        <img
          src={plant.image_url}
          alt={common}
          style={{
            width: 48,
            height: 48,
            borderRadius: size.radiusSmall,
            objectFit: 'cover',
            flexShrink: 0,
          }}
        />
      ) : (
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: size.radiusSmall,
            background: colors.tagBg,
            flexShrink: 0,
          }}
        />
      )}

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: size.fontSm,
            fontWeight: 600,
            color: colors.textDark,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {common}{plant.is_jumbo ? ' JUMBO' : ''}
        </div>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 12,
            color: colors.textLight,
            marginTop: 2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {reason}
        </div>
      </div>

      {/* Price + Add */}
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: size.fontSm,
            fontWeight: 700,
            color: colors.textGreenPrice,
          }}
        >
          ${plant.price.toFixed(2)}
        </div>
        {onAdd && <button
          onClick={(e) => {
            e.stopPropagation();
            onAdd(plant, 1);
          }}
          style={{
            ...btnReset,
            marginTop: 4,
            background: colors.forest,
            color: colors.textCream,
            fontSize: 12,
            fontWeight: 600,
            padding: '6px 12px',
            borderRadius: size.radiusSmall,
            minHeight: 48,
          }}
        >
          Add {plant.minimum ?? 1} · ${(plant.price * (plant.minimum ?? 1)).toFixed(2)}
        </button>}
      </div>
    </div>
  );
}
