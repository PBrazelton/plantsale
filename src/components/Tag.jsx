import { fonts, colors, size } from '../lib/tokens';

export default function Tag({ icon, text }) {
  return (
    <span
      style={{
        fontFamily: fonts.body,
        fontSize: size.fontXs,
        color: colors.textMuted,
        background: colors.tagBg,
        padding: '4px 10px',
        borderRadius: size.radius,
        whiteSpace: 'nowrap',
        lineHeight: 1.3,
        border: `1px solid ${colors.tagBorder}`,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        boxShadow:
          `inset 0 -1px 0 ${colors.blackAlpha(0.04)}, inset 0 1px 0 rgba(255,255,255,0.5)`,
      }}
    >
      {typeof icon === 'string' ? (
        <span style={{ fontSize: 12 }}>{icon}</span>
      ) : (
        icon
      )}
      {text}
    </span>
  );
}
