import { useNavigate } from 'react-router-dom';
import { fonts, colors, size, btnReset } from '../lib/tokens';
import { useSite } from '../contexts/SiteContext';
import { useTheme } from './ThemeScope';

// Chalkboard grain — a fixed part of the header treatment, independent of
// the page background pattern (which is theme-driven via --bg-pattern-*).
const noiseTexture = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`;

// Header-scoped color slots (theme.colors.header.*). Falls back to the
// Unity chalkboard palette outside a ThemeScope.
const headerText = 'var(--header-text, #F0EBE0)';
const headerAccent = 'var(--header-accent, #C4A96A)';
const headerSubtext = 'var(--header-subtext, rgba(240,235,224,0.55))';
const headerTextAlpha = (a) => `rgba(var(--header-text-rgb, 240,235,224), ${a})`;
const headerAccentAlpha = (a) => `rgba(var(--header-accent-rgb, 196,169,106), ${a})`;

export default function Header() {
  const navigate = useNavigate();
  const { site } = useSite();
  const { headerCopy } = useTheme();

  return (
    <div
      style={{
        background: colors.chalkboard,
        padding: '44px 24px 40px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
        borderBottom: `8px solid ${headerAccent}`,
        boxShadow: `0 4px 20px ${colors.blackAlpha(0.4)}, inset 0 0 80px ${colors.blackAlpha(0.3)}`,
        backgroundImage: noiseTexture,
      }}
    >
      {/* Chalk smudge effects */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background:
            `radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.03) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(255,255,255,0.02) 0%, transparent 40%), radial-gradient(circle at 50% 50%, ${colors.chalkboardAlpha(0.5)} 0%, transparent 100%)`,
        }}
      />

      {/* Chalk decorative lines */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 24,
          right: 24,
          height: 1,
          background: `linear-gradient(90deg, transparent, ${headerTextAlpha(0.12)}, ${headerTextAlpha(0.18)}, ${headerTextAlpha(0.12)}, transparent)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 24,
          right: 24,
          height: 1,
          background: `linear-gradient(90deg, transparent, ${headerTextAlpha(0.12)}, ${headerTextAlpha(0.18)}, ${headerTextAlpha(0.12)}, transparent)`,
        }}
      />

      <div style={{ position: 'relative', zIndex: 1 }}>
        {site?.logo_url && (
          <img
            src={site.logo_url}
            alt={site.name}
            style={{ maxHeight: 72, maxWidth: 220, marginBottom: 12, objectFit: 'contain' }}
          />
        )}
        {headerCopy.kicker && (
          <div
            style={{
              fontFamily: fonts.body,
              fontSize: 12,
              fontWeight: 600,
              color: headerAccent,
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              marginBottom: 10,
              textShadow: `0 0 8px ${headerAccentAlpha(0.3)}`,
            }}
          >
            {headerCopy.kicker}
          </div>
        )}
        <h1
          style={{
            fontFamily: fonts.display,
            fontSize: 58,
            fontWeight: 700,
            color: headerText,
            margin: 0,
            lineHeight: 1,
            textShadow: `0 0 20px ${headerTextAlpha(0.08)}, 0 2px 4px ${colors.blackAlpha(0.3)}`,
            letterSpacing: '0.04em',
          }}
        >
          {headerCopy.heading}
        </h1>
        {headerCopy.subheading && (
          <div
            style={{
              fontFamily: fonts.body,
              fontSize: 15,
              fontWeight: 400,
              color: headerSubtext,
              marginTop: 12,
              textShadow: `0 1px 2px ${colors.blackAlpha(0.3)}`,
            }}
          >
            {headerCopy.subheading}
          </div>
        )}
        {/* Chalk underline — stroke must be a style, not a presentation
            attribute: var() doesn't substitute in SVG attributes. */}
        <svg viewBox="0 0 200 8" style={{ width: 160, marginTop: 12, opacity: 0.2 }}>
          <path
            d="M10 4 Q50 2 100 5 Q150 7 190 3"
            style={{ stroke: headerText }}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>

        <button
          onClick={() => navigate('/wizard')}
          style={{
            ...btnReset,
            marginTop: 16,
            background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
            color: colors.chalkboard,
            padding: '10px 20px',
            borderRadius: size.radius,
            fontSize: size.fontSm,
            fontWeight: 700,
            letterSpacing: '0.03em',
            boxShadow: `2px 2px 0 ${colors.blackAlpha(0.3)}`,
          }}
        >
          {'\u{1F331}'} Build a Garden
        </button>
      </div>
    </div>
  );
}
