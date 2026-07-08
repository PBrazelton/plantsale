// DEV-ONLY role switching. Renders nothing in production builds
// (import.meta.env.DEV) — and the fixture accounts only exist on the
// local stack anyway. Switching swaps the REAL session (sign out, sign
// in), so RLS, masked views, and triggers behave exactly as they would
// for a genuine user of that role — nothing is faked client-side.
//
// Passwords here are the public dev-fixture ones from seed.sql /
// migrate-to-v3.mjs; they never exist in a real deployment.

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { fonts, colors, size } from '../../lib/tokens';

export const DEV_LOGINS = [
  { label: 'Owner + platform admin', email: 'admin@unity.test', password: 'plants!' },
  { label: 'Site admin', email: 'staff@unity.test', password: 'plants!' },
  { label: 'Viewer (no PII)', email: 'viewer@unity.test', password: 'plants!' },
];

export function isDevSwitcherEnabled() {
  return import.meta.env.DEV;
}

async function switchTo(login) {
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({
    email: login.email,
    password: login.password,
  });
  if (error) alert(`Dev login failed for ${login.email}: ${error.message}`);
}

/** Quick-login buttons for the sign-in form. */
export function DevLoginButtons() {
  if (!isDevSwitcherEnabled()) return null;
  return (
    <div style={{ marginTop: 16, paddingTop: 12, borderTop: `1px dashed ${colors.borderLight}` }}>
      <div style={{ fontSize: 11, color: colors.textLight, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        Dev logins
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {DEV_LOGINS.map(login => (
          <button
            key={login.email}
            type="button"
            onClick={() => switchTo(login)}
            style={{
              fontFamily: fonts.body, fontSize: 12, color: colors.textMuted,
              background: colors.tagBg, border: `1px solid ${colors.borderLight}`,
              borderRadius: 4, padding: '6px 10px', cursor: 'pointer',
            }}
          >
            {login.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Header dropdown: shows the current fixture role, switches on change. */
export function DevRoleSelect() {
  const [email, setEmail] = useState(null);

  useEffect(() => {
    if (!isDevSwitcherEnabled()) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setEmail(session?.user?.email || null);
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);

  if (!isDevSwitcherEnabled() || !email) return null;
  const known = DEV_LOGINS.some(l => l.email === email);

  return (
    <select
      title="Dev-only: switch role (swaps the real session)"
      value={known ? email : 'other'}
      onChange={(e) => {
        const login = DEV_LOGINS.find(l => l.email === e.target.value);
        if (login) switchTo(login);
      }}
      style={{
        fontFamily: fonts.body, fontSize: size.fontXs, color: colors.textMuted,
        border: `1px dashed ${colors.border}`, borderRadius: size.radius,
        padding: '9px 8px', background: 'transparent', marginLeft: 8, cursor: 'pointer',
      }}
    >
      {DEV_LOGINS.map(l => (
        <option key={l.email} value={l.email}>DEV: {l.label}</option>
      ))}
      {!known && <option value="other">DEV: {email}</option>}
    </select>
  );
}
