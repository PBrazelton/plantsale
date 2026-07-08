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
import Landing from './pages/Landing';
import Signup from './pages/Signup';
import CreateSite from './pages/CreateSite';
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
import SalePrintPage from './pages/admin/print/SalePrintPage';
import PlatformAdminLayout from './pages/platform/PlatformAdminLayout';
import PlatformSites from './pages/platform/PlatformSites';
import PlantLibraryList from './pages/platform/PlantLibraryList';
import PlantLibraryForm from './pages/platform/PlantLibraryForm';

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
              {/* Print pages live outside AdminLayout (no chrome) and
                  outside ThemeScope (always neutral black-on-white). */}
              <Route path="/admin/sales/:id/print/:kind" element={<SalePrintPage />} />
              {/* Onboarding — neutral pages, work with or without a tenant. */}
              <Route path="/signup" element={<Signup />} />
              <Route path="/create-site" element={<CreateSite />} />
              {/* Platform-operator surface: needs no resolved site. */}
              <Route path="/platform-admin" element={<PlatformAdminLayout />}>
                <Route index element={<PlatformSites />} />
                <Route path="library" element={<PlantLibraryList />} />
                <Route path="library/new" element={<PlantLibraryForm />} />
                <Route path="library/:id" element={<PlantLibraryForm />} />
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
    // Routes that must work without a resolved tenant: /admin (an
    // unpublished site only resolves through the members-only fallback,
    // which needs a session first), onboarding, and the platform surface.
    const passThrough = ['/admin', '/platform-admin', '/signup', '/create-site'];
    if (passThrough.some(p => location.pathname.startsWith(p))) {
      return children;
    }
    return <Landing />;
  }

  return children;
}
