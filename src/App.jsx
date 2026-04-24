import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { CartProvider } from './hooks/useCart';
import { SiteProvider, useSite } from './contexts/SiteContext';
import Shop from './pages/Shop';
import Checkout from './pages/Checkout';
import Success from './pages/Success';
import Admin from './pages/Admin';
import Wizard from './pages/Wizard';

export default function App() {
  return (
    <BrowserRouter>
      <SiteProvider>
        <SiteGate>
          <CartProvider>
            <Routes>
              <Route path="/" element={<Shop />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/success" element={<Success />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/wizard" element={<Wizard />} />
            </Routes>
          </CartProvider>
        </SiteGate>
      </SiteProvider>
    </BrowserRouter>
  );
}

function SiteGate({ children }) {
  const { site, loading, error } = useSite();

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
