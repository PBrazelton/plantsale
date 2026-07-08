// Sign-in gate pieces extracted from the original Admin.jsx.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { fonts, colors, size } from '../../lib/tokens';
import { siteUrl } from '../../lib/slug';
import { styles, Button, ErrorBox } from './ui';
import { DevLoginButtons } from './DevRoleSwitcher';

export function CenteredMessage({ children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: fonts.body, color: colors.textMuted }}>
      {children}
    </div>
  );
}

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setSubmitting(false);
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body }}>
      <form onSubmit={handleSubmit} style={{ background: colors.cardBg, padding: 32, borderRadius: size.radiusLarge, border: `2px solid ${colors.border}`, width: '100%', maxWidth: 400 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 36, margin: '0 0 20px', color: colors.textDark }}>Admin sign in</h1>
        <label style={styles.label}>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={styles.input} autoFocus />
        </label>
        <label style={styles.label}>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={styles.input} />
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button type="submit" disabled={submitting} style={{ ...styles.buttonPrimary, width: '100%', marginTop: 8 }}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <DevLoginButtons />
      </form>
    </div>
  );
}

/**
 * Signed in but no tenant in the URL (e.g. arriving from the landing
 * page's Sign in link at the apex). Lists the user's sites and jumps to
 * the chosen one — hard navigation, so the tenant resolver re-runs.
 */
export function SiteChooser({ user, isPlatformAdmin }) {
  const [memberships, setMemberships] = useState(null);

  useEffect(() => {
    supabase
      .from('site_members')
      .select('role, site:sites(slug, name)')
      .eq('user_id', user.id)
      .then(({ data }) => setMemberships(data || []));
  }, [user.id]);

  if (memberships === null) return <CenteredMessage>Loading…</CenteredMessage>;

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body }}>
      <div style={{ background: colors.cardBg, padding: 32, borderRadius: size.radiusLarge, border: `2px solid ${colors.border}`, width: '100%', maxWidth: 440 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 36, margin: '0 0 6px', color: colors.textDark }}>
          {memberships.length ? 'Your sites' : 'Welcome'}
        </h1>
        <p style={{ color: colors.textMuted, fontSize: size.fontSm, marginTop: 0 }}>
          Signed in as {user.email}
        </p>

        {memberships.map(m => (
          <button
            key={m.site.slug}
            onClick={() => window.location.assign(siteUrl(m.site.slug, '/admin'))}
            style={{
              ...styles.buttonMuted,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              width: '100%', marginBottom: 8, padding: '14px 16px', textAlign: 'left',
              background: 'white',
            }}
          >
            <span style={{ color: colors.textDark, fontWeight: 600 }}>{m.site.name}</span>
            <span style={{ fontSize: size.fontXs, textTransform: 'capitalize' }}>{m.role} →</span>
          </button>
        ))}
        {memberships.length === 0 && (
          <p style={{ color: colors.textMuted, fontSize: size.fontBase }}>
            You're not a member of any site yet.
          </p>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16, paddingTop: 14, borderTop: `1px dashed ${colors.borderLight}` }}>
          <Button variant={memberships.length ? 'muted' : 'primary'} onClick={() => window.location.assign('/create-site')}>
            Create a new site
          </Button>
          {isPlatformAdmin && (
            <Button variant="muted" onClick={() => window.location.assign('/platform-admin')}>
              Platform admin
            </Button>
          )}
          <Button variant="muted" onClick={() => supabase.auth.signOut()}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}

export function NotAMember({ email }) {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body, textAlign: 'center' }}>
      <div style={{ maxWidth: 420 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 40, marginBottom: 12, color: colors.textDark }}>Not authorized</h1>
        <p style={{ color: colors.textMuted, marginBottom: 20 }}>
          <code>{email}</code> isn't a member of this site. Ask an owner to invite you.
        </p>
        <Button onClick={() => supabase.auth.signOut()} style={{ marginRight: 8 }}>Sign out</Button>
        <Button variant="muted" onClick={() => navigate('/')}>Back to shop</Button>
      </div>
    </div>
  );
}
