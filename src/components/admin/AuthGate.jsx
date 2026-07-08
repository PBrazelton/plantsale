// Sign-in gate pieces extracted from the original Admin.jsx.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { fonts, colors, size } from '../../lib/tokens';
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
