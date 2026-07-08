import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { useSiteMembership } from '../../hooks/useSiteMembership';
import { fonts, colors, size } from '../../lib/tokens';
import { CenteredMessage, LoginForm, NotAMember, SiteChooser } from '../../components/admin/AuthGate';
import { UNITY_THEME, googleFontsHref } from '../../lib/theme';
import { ensureFontLink } from '../../lib/fontLoader';
import { usePlatformAdmin } from '../../hooks/usePlatformAdmin';
import { DevRoleSelect } from '../../components/admin/DevRoleSwitcher';

// The admin renders OUTSIDE any ThemeScope — tokens fall back to the
// neutral Unity palette regardless of the tenant's theme. Fonts load
// dynamically now (fonts.css no longer @imports), so request the default
// theme's fonts here.
export default function AdminLayout() {
  const { site } = useSite();
  const { user, role, loading } = useSiteMembership();
  const { isPlatformAdmin } = usePlatformAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    ensureFontLink(googleFontsHref(UNITY_THEME.fonts));
  }, []);

  // Login comes BEFORE the site check: an unpublished site only resolves
  // through the members-only fallback, which needs a session first.
  if (loading) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!user) return <LoginForm />;
  // No tenant in the URL (apex sign-in) → pick from your sites.
  if (!site) return <SiteChooser user={user} isPlatformAdmin={isPlatformAdmin} />;
  if (!role) return <NotAMember email={user.email} />;

  const canManage = role === 'owner' || role === 'admin';
  const isOwner = role === 'owner';

  return (
    <div style={{ minHeight: '100vh', background: colors.kraft, fontFamily: fonts.body }}>
      <div style={{ padding: '20px 16px', maxWidth: 960, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
          <h1 style={{ fontFamily: fonts.display, fontSize: 44, color: colors.textDark, margin: 0 }}>
            {site.name} · Admin
          </h1>
          <div>
            <span style={{ color: colors.textMuted, fontSize: size.fontSm, marginRight: 12, textTransform: 'capitalize' }}>{role}</span>
            {isPlatformAdmin && (
              <button onClick={() => navigate('/platform-admin')} style={navButtonStyle}>Platform</button>
            )}
            <button onClick={() => navigate('/')} style={navButtonStyle}>Shop</button>
            <button onClick={() => supabase.auth.signOut()} style={navButtonStyle}>Sign out</button>
            <DevRoleSelect />
          </div>
        </div>

        <nav style={{ display: 'flex', gap: 4, marginBottom: 24, flexWrap: 'wrap', borderBottom: `2px solid ${colors.border}`, paddingBottom: 0 }}>
          <AdminNavLink to="/admin" end>Dashboard</AdminNavLink>
          <AdminNavLink to="/admin/sales">Sales</AdminNavLink>
          <AdminNavLink to="/admin/plants">Plants</AdminNavLink>
          {canManage && <AdminNavLink to="/admin/settings">Settings</AdminNavLink>}
        </nav>

        <Outlet context={{ role, user, canManage, canSeePII: canManage, isOwner }} />
      </div>
    </div>
  );
}

function AdminNavLink({ to, end, children }) {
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

const navButtonStyle = {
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
