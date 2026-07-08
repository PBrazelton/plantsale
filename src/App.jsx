import { BrowserRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import { CartProvider } from './hooks/useCart';
import { SiteProvider, useSite } from './contexts/SiteContext';
import ThemeScope from './components/ThemeScope';
import { resolveSiteTheme } from './lib/theme';
import Shop from './pages/Shop';
import Checkout from './pages/Checkout';
import Success from './pages/Success';
import Wizard from './pages/Wizard';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import SalesList from './pages/admin/SalesList';
import SaleNew from './pages/admin/SaleNew';
import SaleDetail from './pages/admin/SaleDetail';
import PlantsList from './pages/admin/PlantsList';
import PlantForm from './pages/admin/PlantForm';
import PlantImport from './pages/admin/PlantImport';
import Settings from './pages/admin/Settings';
import SettingsTheme from './pages/admin/SettingsTheme';
import SettingsMembers from './pages/admin/SettingsMembers';

export default function App() {
  return (
    <BrowserRouter>
      <SiteProvider>
        <SiteGate>
          <CartProvider>
            <Routes>
              {/* Storefront routes render inside the site's ThemeScope.
                  /admin stays OUTSIDE it — the admin keeps the neutral
                  token fallbacks regardless of the tenant's theme. */}
              <Route element={<ThemedStorefront />}>
                <Route path="/" element={<Shop />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/success" element={<Success />} />
                <Route path="/wizard" element={<Wizard />} />
              </Route>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="sales" element={<SalesList />} />
                <Route path="sales/new" element={<SaleNew />} />
                <Route path="sales/:id" element={<SaleDetail />} />
                <Route path="plants" element={<PlantsList />} />
                <Route path="plants/new" element={<PlantForm />} />
                <Route path="plants/import" element={<PlantImport />} />
                <Route path="plants/:id" element={<PlantForm />} />
                <Route path="settings" element={<Settings />} />
                <Route path="settings/theme" element={<SettingsTheme />} />
                <Route path="settings/members" element={<SettingsMembers />} />
              </Route>
            </Routes>
          </CartProvider>
        </SiteGate>
      </SiteProvider>
    </BrowserRouter>
  );
}

function ThemedStorefront() {
  const { site } = useSite();
  const theme = useMemo(() => resolveSiteTheme(site), [site]);
  return (
    <ThemeScope theme={theme} style={{ minHeight: '100vh' }}>
      <Outlet />
    </ThemeScope>
  );
}

function SiteGate({ children }) {
  const { site, loading, error } = useSite();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui', color: '#8B7D6B' }}>
        Loading…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui' }}>
        <div style={{ maxWidth: 480, textAlign: 'center', color: '#2C2416' }}>
          <h1 style={{ fontSize: 24, marginBottom: 12 }}>Couldn't load the site</h1>
          <p style={{ color: '#8B7D6B' }}>{error.message || 'Unknown error'}</p>
        </div>
      </div>
    );
  }

  if (!site) {
    // /admin stays reachable: an unpublished site is invisible to
    // site_public and to signed-out visitors, so its admin must be able
    // to reach the login form and (once signed in) the member-only site
    // lookup. AdminLayout handles the still-no-site case after login.
    if (location.pathname.startsWith('/admin')) return children;
    return <PlatformLanding />;
  }

  return children;
}

function PlatformLanding() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui' }}>
      <div style={{ maxWidth: 560, textAlign: 'center' }}>
        <h1 style={{ fontSize: 40, marginBottom: 12 }}>PlantSaleSite</h1>
        <p style={{ color: '#8B7D6B', fontSize: 18, lineHeight: 1.5 }}>
          A storefront for native plant sales. Sign up to run your organization's sale.
        </p>
      </div>
    </div>
  );
}
