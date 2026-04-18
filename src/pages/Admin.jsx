import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Admin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase not configured');
      return;
    }
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) {
      setError(authError.message);
    } else {
      setSession(data.session);
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '14px 16px',
    border: `2px solid ${colors.border}`,
    borderRadius: size.radius,
    fontFamily: fonts.body,
    fontSize: size.fontMd,
    background: colors.cardBg,
    outline: 'none',
  };

  if (!session) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: colors.kraft,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <form
          onSubmit={handleLogin}
          style={{
            background: colors.cardBg,
            padding: 32,
            borderRadius: size.radiusLarge,
            border: `2px solid ${colors.border}`,
            width: '100%',
            maxWidth: 400,
          }}
        >
          <h1
            style={{
              fontFamily: fonts.display,
              fontSize: 36,
              color: colors.textDark,
              margin: '0 0 24px',
              textAlign: 'center',
            }}
          >
            Admin Login
          </h1>
          {error && (
            <div style={{ color: colors.error, marginBottom: 12, fontSize: size.fontSm, fontFamily: fonts.body }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle} />
            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required style={inputStyle} />
            <button
              type="submit"
              style={{
                ...btnReset,
                background: colors.forest,
                color: colors.textCream,
                padding: '14px',
                borderRadius: size.radius,
                fontSize: size.fontMd,
                fontWeight: 700,
              }}
            >
              Log In
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: colors.kraft,
        padding: 20,
        fontFamily: fonts.body,
      }}
    >
      <h1
        style={{
          fontFamily: fonts.display,
          fontSize: size.font4xl,
          color: colors.textDark,
          margin: '0 0 24px',
        }}
      >
        Admin Dashboard
      </h1>
      <p style={{ color: colors.textMuted, fontStyle: 'italic' }}>
        Order management and inventory controls coming soon.
      </p>
    </div>
  );
}
