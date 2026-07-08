import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { fonts, colors, size, btnReset } from '../lib/tokens';
import { UNITY_THEME, googleFontsHref, mergeTheme } from '../lib/theme';
import { ensureFontLink } from '../lib/fontLoader';
import { PATTERNS } from '../lib/patterns';
import { siteUrl } from '../lib/slug';

// Platform landing — the apex-domain front door. One job: explain that
// this is a storefront for fundraiser plant sales (and nothing else),
// show it off, and route people to signup / sign-in / live sites.
// Farmer's-market warmth per .impeccable.md: chalkboard, kraft, seed-
// packet cards, hand-lettered display type over readable DM Sans.

const noiseTexture = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`;
const kraftDots = PATTERNS['kraft-dots']('#C4B896');

// Accent hues borrowed from the theme presets — a quiet way of showing
// that every site gets its own look.
const FEATURES = [
  {
    emoji: '🌼',
    title: 'A storefront buyers love',
    body: 'Big photos, friendly filters, and plant details your shoppers can actually read. No buyer accounts, no passwords — browse, tap, order.',
    accent: '#3B5D2E',
    tilt: -0.6,
  },
  {
    emoji: '🐝',
    title: 'The Build-a-Garden wizard',
    body: 'Shoppers answer two questions — sun and soil — and get a ready-made garden of natives that grow well together.',
    accent: '#A65E58',
    tilt: 0.5,
  },
  {
    emoji: '🧾',
    title: 'Orders without the chaos',
    body: 'Every order lands in one place with quantities and contact info. Built for pay-at-pickup fundraisers from day one.',
    accent: '#2B2D5C',
    tilt: -0.4,
  },
  {
    emoji: '📋',
    title: 'Grower & pickup lists',
    body: 'One click turns your orders into a totals sheet for the grower and a printable checklist for pickup-day volunteers.',
    accent: '#B7791F',
    tilt: 0.6,
  },
  {
    emoji: '🎨',
    title: 'Your name on the door',
    body: 'Pick a look, tweak the colors and fonts, add your logo. Your sale lives at your-name.plantsalesite.com.',
    accent: '#C4A96A',
    tilt: -0.5,
  },
  {
    emoji: '📚',
    title: 'A shared plant library',
    body: 'Two hundred native plants with photos and growing details, ready to import — no retyping your catalog every spring.',
    accent: '#5B4A8A',
    tilt: 0.4,
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const [showcase, setShowcase] = useState([]);

  useEffect(() => {
    ensureFontLink(googleFontsHref(UNITY_THEME.fonts));
    if (!supabase) return;
    supabase
      .from('site_public')
      .select('slug, name, tagline, theme')
      .limit(6)
      .then(({ data }) => setShowcase(data || []));
  }, []);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: colors.kraft,
        backgroundImage: kraftDots.backgroundImage,
        backgroundSize: kraftDots.backgroundSize,
        fontFamily: fonts.body,
        color: colors.textDark,
      }}
    >
      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px clamp(16px, 4vw, 40px)' }}>
        <div style={{ fontFamily: fonts.display, fontSize: 30, fontWeight: 700, color: colors.textDark }}>
          PlantSaleSite
        </div>
        <button onClick={() => navigate('/admin')} style={ghostButton}>
          Sign in
        </button>
      </div>

      {/* Chalkboard hero — deliberately the same treatment as the product's
          storefront header: the landing IS a preview of the product. */}
      <div
        style={{
          background: colors.chalkboard,
          backgroundImage: noiseTexture,
          borderTop: `6px solid ${colors.gold}`,
          borderBottom: `8px solid ${colors.gold}`,
          boxShadow: `0 4px 20px ${colors.blackAlpha(0.4)}, inset 0 0 80px ${colors.blackAlpha(0.3)}`,
          padding: 'clamp(48px, 8vw, 88px) 24px clamp(52px, 8vw, 92px)',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.03) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(255,255,255,0.02) 0%, transparent 40%)` }} />
        <div style={{ position: 'relative', maxWidth: 720, margin: '0 auto' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: colors.gold, letterSpacing: '0.25em', textTransform: 'uppercase', marginBottom: 14 }}>
            ✦&nbsp; For fundraisers, by plant people &nbsp;✦
          </div>
          <h1
            style={{
              fontFamily: fonts.display,
              fontSize: 'clamp(56px, 10vw, 92px)',
              fontWeight: 700,
              lineHeight: 0.95,
              margin: 0,
              color: colors.textCream,
              letterSpacing: '0.03em',
              textShadow: `0 0 20px ${colors.creamAlpha(0.08)}, 0 2px 4px ${colors.blackAlpha(0.3)}`,
            }}
          >
            Put your plant sale online
          </h1>
          <p style={{ fontSize: 'clamp(16px, 2.2vw, 19px)', lineHeight: 1.55, color: colors.creamAlpha(0.75), maxWidth: 560, margin: '18px auto 0' }}>
            PlantSaleSite is a storefront built for exactly one thing:
            community plant-sale fundraisers. Your catalog online, orders in
            one place, pickup day organized — no spreadsheets.
          </p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap', marginTop: 30 }}>
            <button
              onClick={() => navigate('/signup')}
              style={{
                ...btnReset,
                background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
                color: colors.chalkboard,
                padding: '16px 30px',
                borderRadius: size.radius,
                fontSize: size.fontMd,
                fontWeight: 700,
                letterSpacing: '0.03em',
                boxShadow: `2px 2px 0 ${colors.blackAlpha(0.3)}`,
              }}
            >
              {'\u{1F331}'} Start your plant sale
            </button>
            <a href="#live-sales" style={{ ...ghostButton, borderColor: colors.creamAlpha(0.35), color: colors.creamAlpha(0.8), textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
              See a live sale ↓
            </a>
          </div>
          <svg viewBox="0 0 200 8" style={{ width: 170, marginTop: 34, opacity: 0.2 }}>
            <path d="M10 4 Q50 2 100 5 Q150 7 190 3" style={{ stroke: colors.textCream }} strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Positioning strip — the one-sentence pitch, off-center on purpose */}
      <div style={{ maxWidth: 880, margin: '0 auto', padding: 'clamp(40px, 6vw, 64px) 24px 8px' }}>
        <p style={{ fontFamily: fonts.display, fontSize: 'clamp(28px, 4.5vw, 40px)', lineHeight: 1.15, color: colors.textDark, maxWidth: 560, margin: 0 }}>
          We don't do auctions, raffles, or bake sales.
          <span style={{ color: colors.forest }}> Just plant sales — done really well.</span>
        </p>
      </div>

      {/* Feature packets */}
      <div style={{ maxWidth: 1020, margin: '0 auto', padding: '28px 20px 12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
          {FEATURES.map((f) => (
            <div
              key={f.title}
              style={{
                background: colors.cardBg,
                borderRadius: size.radiusSmall,
                border: `1px solid ${colors.borderLight}`,
                borderTop: `4px solid ${f.accent}`,
                boxShadow: `2px 3px 0 ${colors.cardShadow}, 0 4px 12px rgba(60,45,20,0.10)`,
                padding: '18px 18px 20px',
                transform: `rotate(${f.tilt}deg)`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 20 }}>{f.emoji}</span>
                <h3 style={{ fontFamily: fonts.body, fontSize: size.fontLg, fontWeight: 700, margin: 0, color: colors.textDark }}>
                  {f.title}
                </h3>
              </div>
              <p style={{ fontSize: size.fontBase, lineHeight: 1.55, color: colors.textMuted, margin: '8px 0 0' }}>
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing — one honest card, no tiers */}
      <div style={{ maxWidth: 620, margin: '0 auto', padding: 'clamp(36px, 6vw, 60px) 24px' }}>
        <div
          style={{
            background: colors.cardBg,
            border: `2px dashed ${colors.border}`,
            borderRadius: size.radiusLarge,
            padding: '26px 26px 24px',
            textAlign: 'center',
            transform: 'rotate(-0.3deg)',
          }}
        >
          <div style={{ fontFamily: fonts.display, fontSize: 40, fontWeight: 700, color: colors.textDark }}>
            Free while we grow
          </div>
          <p style={{ fontSize: size.fontBase, lineHeight: 1.6, color: colors.textMuted, maxWidth: 440, margin: '10px auto 0' }}>
            Early sites pay nothing. When online payments arrive, the platform
            keeps <strong style={{ color: colors.textDark }}>0.5% + 10¢ per order</strong> to
            cover its costs — no monthly fee, no setup fee, nothing else. It's
            a fundraiser; the money should go to your cause.
          </p>
        </div>
      </div>

      {/* Live sites */}
      <div id="live-sales" style={{ maxWidth: 1020, margin: '0 auto', padding: '8px 20px clamp(40px, 6vw, 64px)' }}>
        <h2 style={{ fontFamily: fonts.display, fontSize: 'clamp(30px, 4.5vw, 42px)', margin: '0 0 4px', color: colors.textDark }}>
          See it live
        </h2>
        <p style={{ fontSize: size.fontBase, color: colors.textMuted, margin: '0 0 18px' }}>
          Real sales, running right now — every one styled by its own organization.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
          {showcase.map((s, i) => {
            const t = mergeTheme(UNITY_THEME, s.theme || {});
            return (
              <a
                key={s.slug}
                href={siteUrl(s.slug)}
                style={{
                  textDecoration: 'none',
                  background: colors.cardBg,
                  borderRadius: size.radiusSmall,
                  border: `1px solid ${colors.borderLight}`,
                  boxShadow: `2px 3px 0 ${colors.cardShadow}`,
                  overflow: 'hidden',
                  transform: `rotate(${i % 2 ? 0.4 : -0.4}deg)`,
                }}
              >
                {/* Mini header in the site's own palette */}
                <div style={{ background: t.colors.header.bg, padding: '16px 14px 14px', borderBottom: `4px solid ${t.colors.header.accent}` }}>
                  <div style={{ fontFamily: fonts.display, fontSize: 26, fontWeight: 700, color: t.colors.header.text, lineHeight: 1 }}>
                    {s.name}
                  </div>
                </div>
                <div style={{ padding: '12px 14px 14px' }}>
                  {s.tagline && (
                    <div style={{ fontSize: size.fontSm, color: colors.textMuted, marginBottom: 8 }}>{s.tagline}</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {[t.colors.bg, t.colors.accent, t.colors.gold, t.colors.header.bg].map((c, j) => (
                        <span key={j} style={{ width: 14, height: 14, borderRadius: 7, background: c, border: `1px solid ${colors.borderLight}` }} />
                      ))}
                    </div>
                    <span style={{ fontSize: size.fontSm, fontWeight: 700, color: colors.forest }}>Visit →</span>
                  </div>
                </div>
              </a>
            );
          })}
          {showcase.length === 0 && (
            <p style={{ color: colors.textLight, fontSize: size.fontSm }}>No published sites yet — yours could be the first.</p>
          )}
        </div>
      </div>

      {/* Bottom CTA band */}
      <div
        style={{
          background: colors.chalkboard,
          backgroundImage: noiseTexture,
          borderTop: `6px solid ${colors.gold}`,
          padding: 'clamp(40px, 6vw, 60px) 24px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontFamily: fonts.display, fontSize: 'clamp(34px, 5vw, 48px)', fontWeight: 700, color: colors.textCream }}>
          Ready for your fall sale?
        </div>
        <p style={{ color: colors.creamAlpha(0.65), fontSize: size.fontBase, margin: '8px 0 22px' }}>
          Set up takes about ten minutes. Your catalog can wait until you're ready.
        </p>
        <button
          onClick={() => navigate('/signup')}
          style={{
            ...btnReset,
            background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
            color: colors.chalkboard,
            padding: '16px 30px',
            borderRadius: size.radius,
            fontSize: size.fontMd,
            fontWeight: 700,
            boxShadow: `2px 2px 0 ${colors.blackAlpha(0.3)}`,
          }}
        >
          {'\u{1F331}'} Start your plant sale
        </button>
        <div style={{ marginTop: 26, fontSize: size.fontSm, color: colors.creamAlpha(0.5) }}>
          Already have a site?{' '}
          <button onClick={() => navigate('/admin')} style={{ ...btnReset, background: 'none', color: colors.gold, fontSize: size.fontSm, fontWeight: 600, textDecoration: 'underline', padding: 0 }}>
            Sign in
          </button>
        </div>
      </div>

      <div style={{ textAlign: 'center', padding: '18px 24px', fontSize: 13, color: colors.textLight }}>
        PlantSaleSite · built for community fundraisers
      </div>
    </div>
  );
}

const ghostButton = {
  ...btnReset,
  background: 'transparent',
  color: colors.textMuted,
  padding: '12px 20px',
  borderRadius: size.radius,
  fontSize: size.fontSm,
  fontWeight: 600,
  border: `1px solid ${colors.border}`,
  minHeight: 48,
};
