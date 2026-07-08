import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { usePlatformAdmin } from '../../hooks/usePlatformAdmin';
import { fonts, colors, size } from '../../lib/tokens';
import { CenteredMessage, LoginForm } from '../../components/admin/AuthGate';
import { Button } from '../../components/admin/ui';
import { DevRoleSelect } from '../../components/admin/DevRoleSwitcher';

// Platform-operator surface (/platform-admin/*). Separate from
// AdminLayout on purpose: it needs no resolved site and no membership —
// only the platform_admins flag. Neutral token styling.
export default function PlatformAdminLayout() {
  const { user, isPlatformAdmin, loading } = usePlatformAdmin();
  const navigate = useNavigate();

  if (loading) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!user) return <LoginForm />;
  if (!isPlatformAdmin) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body, textAlign: 'center' }}>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontFamily: fonts.display, fontSize: 40, marginBottom: 12, color: colors.textDark }}>Not authorized</h1>
          <p style={{ color: colors.textMuted, marginBottom: 20 }}>
            <code>{user.email}</code> is not a platform administrator.
          </p>
          <Button onClick={() => supabase.auth.signOut()} style={{ marginRight: 8 }}>Sign out</Button>
          <Button variant="muted" onClick={() => navigate('/admin')}>Site admin</Button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: colors.kraft, fontFamily: fonts.body }}>
      <div style={{ padding: '20px 16px', maxWidth: 1080, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
          <h1 style={{ fontFamily: fonts.display, fontSize: 44, color: colors.textDark, margin: 0 }}>
            PlantSaleSite · Platform
          </h1>
          <div>
            <button onClick={() => navigate('/admin')} style={navBtn}>Site admin</button>
            <button onClick={() => supabase.auth.signOut()} style={navBtn}>Sign out</button>
            <DevRoleSelect />
          </div>
        </div>

        <nav style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: `2px solid ${colors.border}` }}>
          <PlatformNavLink to="/platform-admin" end>Sites</PlatformNavLink>
          <PlatformNavLink to="/platform-admin/library">Library</PlatformNavLink>
        </nav>

        <Outlet context={{ user }} />
      </div>
    </div>
  );
}

function PlatformNavLink({ to, end, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      style={({ isActive }) => ({
        padding: '10px 16px',
        textDecoration: 'none',
        fontSize: size.fontSm,
        fontWeight: 600,
        color: isActive ? colors.forest : colors.textMuted,
        borderBottom: isActive ? `3px solid ${colors.forest}` : '3px solid transparent',
        marginBottom: -2,
      })}
    >
      {children}
    </NavLink>
  );
}

const navBtn = {
  background: 'transparent',
  color: colors.textMuted,
  padding: '10px 16px',
  borderRadius: size.radius,
  fontSize: size.fontSm,
  fontWeight: 600,
  border: `1px solid ${colors.border}`,
  cursor: 'pointer',
  fontFamily: fonts.body,
  marginLeft: 8,
};
