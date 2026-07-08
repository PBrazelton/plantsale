import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { fonts, colors, size } from '../lib/tokens';
import { styles, ErrorBox } from '../components/admin/ui';

// /signup — account creation for new site operators. Local GoTrue
// auto-confirms (enable_confirmations = false); production needs SMTP
// configured before public signup (see CLAUDE.md).
export default function Signup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const navigate = useNavigate();

  // Already signed in → straight to the wizard.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate('/create-site', { replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setSubmitting(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    setSubmitting(false);
    if (error) { setError(error.message); return; }
    if (data.session) {
      navigate('/create-site');
    } else {
      // Email confirmation required (production path).
      setEmailSent(true);
    }
  }

  if (emailSent) {
    return (
      <Shell>
        <h1 style={headingStyle}>Check your email</h1>
        <p style={{ color: colors.textMuted, fontSize: size.fontBase }}>
          We sent a confirmation link to <strong>{email}</strong>. Click it,
          then come back here and sign in to set up your site.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <form onSubmit={handleSubmit}>
        <h1 style={headingStyle}>Create your account</h1>
        <label style={styles.label}>Email
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={styles.input} autoFocus />
        </label>
        <label style={styles.label}>Password
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} style={styles.input} />
        </label>
        <label style={styles.label}>Confirm password
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required style={styles.input} />
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button type="submit" disabled={submitting} style={{ ...styles.buttonPrimary, width: '100%', marginTop: 8 }}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
        <p style={{ color: colors.textLight, fontSize: size.fontXs, textAlign: 'center', marginBottom: 0 }}>
          Next you'll pick a web address and set up your site.
        </p>
      </form>
    </Shell>
  );
}

const headingStyle = { fontFamily: fonts.display, fontSize: 36, margin: '0 0 20px', color: colors.textDark };

function Shell({ children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body }}>
      <div style={{ background: colors.cardBg, padding: 32, borderRadius: size.radiusLarge, border: `2px solid ${colors.border}`, width: '100%', maxWidth: 420 }}>
        {children}
      </div>
    </div>
  );
}
