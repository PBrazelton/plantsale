import { canOrder } from '../lib/cart';
import { fingerprint } from '../api/payments';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { useCurrentSale } from '../hooks/useCurrentSale';
import { useSite } from '../contexts/SiteContext';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Checkout() {
  const { cartItems, cartTotal, cartCount, clearCart } = useCart();
  const { sale, loading: saleLoading } = useCurrentSale();
  const { site } = useSite();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [offline, setOffline] = useState(false);
  const method = sale?.checkout_mode === 'offline' || (sale?.checkout_mode === 'both' && offline) ? 'offline' : 'stripe';
  if (saleLoading) return <p>Loading checkout…</p>;
  if (!canOrder(sale, site)) {
    return (
      <div style={{ padding: 40, textAlign: 'center', fontFamily: fonts.body }}>
        <h2 style={{ fontFamily: fonts.display, fontSize: 36, color: colors.textDark }}>
          Online ordering isn't available
        </h2>
        <p style={{ color: colors.textMuted }}>Ordering is currently closed.</p>
        <button
          onClick={() => navigate('/')}
          style={{
            ...btnReset, marginTop: 20, background: colors.forest, color: colors.textCream,
            padding: '14px 28px', borderRadius: size.radius, fontSize: size.fontMd, fontWeight: 700,
          }}
        >
          Back to the catalog
        </button>
      </div>
    );
  }

  if (cartCount === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', fontFamily: fonts.body }}>
        <h2 style={{ fontFamily: fonts.display, fontSize: 36, color: colors.textDark }}>
          Your cart is empty
        </h2>
        <button
          onClick={() => navigate('/')}
          style={{
            ...btnReset,
            marginTop: 20,
            background: colors.forest,
            color: colors.textCream,
            padding: '14px 28px',
            borderRadius: size.radius,
            fontSize: size.fontMd,
            fontWeight: 700,
          }}
        >
          Back to Shop
        </button>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!sale) {
      setError('There is no active sale to order from.');
      return;
    }

    const missingLine = cartItems.find((i) => !i.salePlantId);
    if (missingLine) {
      setError(`"${missingLine.name}" can't be ordered — reopen the cart and re-add it.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const payload = {
        site_id: site.id, sale_id: sale.id, method,
        customer_name: name.trim(), customer_email: email.trim(), customer_phone: phone.trim() || null,
        items: cartItems.map(i => ({
          sale_plant_id: i.salePlantId, quantity: i.quantity, price_cents: Math.round(i.price * 100),
        })),
      };
      const attempt = 'checkout:' + await fingerprint(payload);
      const key = sessionStorage.getItem(attempt) || crypto.randomUUID();
      sessionStorage.setItem(attempt, key);
      const res = await fetch('/api/create-checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, key }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) sessionStorage.removeItem(attempt);
        setError(data.error || 'Something went wrong placing your order.');
        setLoading(false);
        return;
      }
      sessionStorage.setItem('order:' + data.order_id, JSON.stringify({
        attempt, key, siteId: site.id, saleId: sale.id, method, emailed: data.emailed,
      }));
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      sessionStorage.removeItem(attempt);
      clearCart();
      navigate(`/success?order=${data.order_id}`);
    } catch (err) {
      setError(err.message || 'Network error');
      setLoading(false);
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

  return (
    <div
      style={{
        minHeight: '100vh',
        background: colors.kraft,
        fontFamily: fonts.body,
        padding: '20px 16px',
      }}
    >
      <button
        onClick={() => navigate('/')}
        style={{
          ...btnReset,
          background: 'none',
          fontSize: size.fontMd,
          color: colors.textMuted,
          marginBottom: 20,
        }}
      >
        {'\u2190'} Back to Shop
      </button>

      <h1
        style={{
          fontFamily: fonts.display,
          fontSize: size.font4xl,
          color: colors.textDark,
          margin: '0 0 24px',
        }}
      >
        Checkout
      </h1>

      <div
        style={{
          background: colors.cardBg,
          borderRadius: size.radiusLarge,
          padding: 20,
          marginBottom: 24,
          border: `2px solid ${colors.border}`,
        }}
      >
        {cartItems.map((item) => (
          <div
            key={item.salePlantId}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '8px 0',
              borderBottom: `1px dashed ${colors.borderLight}`,
            }}
          >
            <span>
              {item.commonName || item.name.split('(')[0].trim()} x{item.quantity}
            </span>
            <span style={{ fontWeight: 600 }}>
              ${(item.price * item.quantity).toFixed(2)}
            </span>
          </div>
        ))}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: 12,
            fontSize: size.fontXl,
            fontWeight: 700,
            color: colors.textGreenPrice,
          }}
        >
          <span>Total</span>
          <span>${cartTotal.toFixed(2)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <p>Pickup {new Date(sale.pickup_at).toLocaleString()} at {sale.pickup_location}. {sale.pickup_info}</p>
        {sale.checkout_mode === 'both' && <label>Payment
          <select style={inputStyle} value={method} onChange={e=>setOffline(e.target.value === 'offline')}>
            <option value="stripe">Card via Stripe</option>
            <option value="offline">Pay offline</option>
          </select>
        </label>}
        <p>{method === 'stripe' ? 'You’ll continue to Stripe to pay by card.' :
          'No charge today. Arrange payment with the organizer. Only paid orders go to the grower.'}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
          <input type="text" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required style={inputStyle} />
          <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle} />
          <input type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} />
        </div>
        {error && (
          <div style={{ padding: '12px 14px', marginBottom: 16, background: '#F7E6E6', color: '#8A3A3A', borderRadius: size.radius, fontSize: size.fontSm }}>
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading || saleLoading || !sale}
          style={{
            ...btnReset,
            width: '100%',
            background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
            color: colors.chalkboard,
            padding: '16px',
            borderRadius: size.radius,
            fontSize: size.fontLg,
            fontWeight: 700,
            cursor: loading ? 'wait' : 'pointer',
            opacity: loading ? 0.7 : 1,
            letterSpacing: '0.03em',
          }}
        >
          {loading ? 'Processing...' : method === 'stripe' ? 'Continue to Stripe' : 'Reserve for offline payment'}
        </button>
      </form>
    </div>
  );
}
