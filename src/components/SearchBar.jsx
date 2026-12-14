import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function SearchBar({ value, onChange }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          background: colors.cardBg,
          borderRadius: size.radiusLarge,
          border: `2px solid ${colors.border}`,
          display: 'flex',
          alignItems: 'center',
          padding: '0 8px',
          boxShadow: `inset 0 2px 4px ${colors.blackAlpha(0.06)}, 2px 2px 0 ${colors.blackAlpha(0.06)}`,
        }}
      >
        <span style={{ fontSize: 20, marginRight: 10, color: colors.textLight }}>
          {'\u{1F50D}'}
        </span>
        <input
          type="text" aria-label="Search plants"
          placeholder="Search plants..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            fontFamily: fonts.body,
            fontSize: size.fontLg,
            color: colors.textDark,
            padding: '8px 0', minWidth: 0,
            width: '100%',
          }}
        />
        {value && (
          <button
            aria-label="Clear search" onClick={() => onChange('')}
            style={{
              ...btnReset,
              background: colors.cardShadow,
              color: colors.textMuted,
              borderRadius: size.radiusSmall,
              width: 48,
              height: 48,
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {'\u2715'}
          </button>
        )}
      </div>
    </div>
  );
}
