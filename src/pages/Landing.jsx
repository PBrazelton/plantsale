import { useNavigate } from 'react-router-dom';
import { fonts, colors, size, btnReset } from '../lib/tokens';

// Platform landing — shown at the apex domain (no tenant resolved).
// Neutral token styling; the real marketing site comes later.
export default function Landing() {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100vh', background: colors.kraft, fontFamily: fonts.body, display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ maxWidth: 620, textAlign: 'center' }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 64, margin: '0 0 8px', color: colors.textDark }}>
          PlantSaleSite
        </h1>
        <p style={{ color: colors.textMuted, fontSize: size.fontLg, lineHeight: 1.5, marginBottom: 8 }}>
          Run your organization's native plant sale online — a storefront your
          buyers will love, order tracking, grower lists, and pickup-day
          checklists, without spreadsheets.
        </p>
        <p style={{ color: colors.textLight, fontSize: size.fontSm, marginBottom: 28 }}>
          Free to set up. When online payments launch: 0.5% + 10¢ per order.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate('/signup')}
            style={{
              ...btnReset,
              background: colors.forest,
              color: colors.textCream,
              padding: '14px 28px',
              borderRadius: size.radius,
              fontSize: size.fontMd,
              fontWeight: 700,
            }}
          >
            Start your plant sale
          </button>
          <button
            onClick={() => navigate('/admin')}
            style={{
              ...btnReset,
              background: 'transparent',
              color: colors.textMuted,
              padding: '14px 24px',
              borderRadius: size.radius,
              fontSize: size.fontMd,
              fontWeight: 600,
              border: `1px solid ${colors.border}`,
            }}
          >
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}
