import { CATEGORIES, CATEGORY_ICONS } from '../lib/constants';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function CategoryPills({ active, onSelect }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        padding: '10px 16px 8px',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {CATEGORIES.map((c) => {
        const isActive = active === c;
        return (
          <button
            key={c}
            onClick={() => onSelect(c)}
            style={{
              ...btnReset,
              background: isActive ? colors.chalkboard : colors.cardBg,
              color: isActive ? colors.textGold : colors.textMuted,
              border: isActive ? '2px solid #4A6E3A' : `2px solid ${colors.border}`,
              borderRadius: size.radius,
              padding: '10px 18px',
              fontSize: size.fontBase,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              boxShadow: isActive
                ? `2px 2px 0 ${colors.blackAlpha(0.2)}, inset 0 0 20px ${colors.blackAlpha(0.2)}`
                : `2px 2px 0 ${colors.blackAlpha(0.06)}`,
              transition: 'all 0.15s',
            }}
          >
            {CATEGORY_ICONS[c]} {c}
          </button>
        );
      })}
    </div>
  );
}
