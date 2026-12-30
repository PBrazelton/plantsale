import { pickupText, saleTotal } from '../lib/sale';
import { dollars } from '../lib/exports';
import { belowMinimum, canOrder, minimumReason } from '../lib/cart';
import MinimumNotice from '../components/MinimumNotice';
import { fingerprint } from '../api/payments';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { useCurrentSale } from '../hooks/useCurrentSale';
import { useSite } from '../contexts/SiteContext';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Checkout() {
  const { cartItems, cartTotal, cartCount, addToCart, clearCart } = useCart();
  const { sale, loading: saleLoading } = useCurrentSale();
  const { site } = useSite();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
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

  const short = belowMinimum(cartItems);
  const amounts = saleTotal(Math.round(cartTotal * 100), sale);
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

    if (short.length) return;

    setLoading(true);
    setError(null);
    try {
      const payload = {
        site_id: site.id, sale_id: sale.id, method,
        pickup_label: label.trim() || null, expected_total: amounts.total,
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
        attempt, key, siteId: site.id, saleId: sale.id, method, emailed: data.emailed, pickup: pickupText(sale),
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
    marginTop: 5,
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
      <main className="buyer-form" style={{maxWidth:560, margin:'auto', color:colors.textDark, lineHeight:1.45}}>
      <button
        onClick={() => navigate('/')}
        style={{
          ...btnReset, minHeight:48,
          background: 'none',
          fontSize: size.fontMd,
          color: colors.textMuted,
          marginBottom: 8,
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
        Review your order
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
              display: 'flex', flexWrap: 'wrap', gap: '4px 12px',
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
            <MinimumNotice item={item} onAdd={addToCart} />
          </div>
        ))}
        {amounts.tax + amounts.service > 0 && [
          ['Plant subtotal', amounts.subtotal], ['Sales tax', amounts.tax], ['Service charge', amounts.service],
        ].map(([title, cents]) => cents > 0 && <div key={title} style={{display:'flex', justifyContent:'space-between', paddingTop:8}}>
          <span>{title}</span><span>{dollars(cents)}</span>
        </div>)}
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
          <span>{dollars(amounts.total)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <p>{pickupText(sale)} {sale.pickup_info}</p>
        {sale.checkout_mode === 'both' && <label>Payment
          <select style={inputStyle} value={method} onChange={e=>setOffline(e.target.value === 'offline')}>
            <option value="stripe">Card via Stripe</option>
            <option value="offline">Pay offline</option>
          </select>
        </label>}
        <p>{method === 'stripe' ? 'You’ll continue to Stripe to pay by card.' :
          'No charge today. Arrange payment with the organizer. Only paid orders go to the grower.'}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
          <label>Your name<input type="text" autoComplete="name" maxLength={150} value={name} onChange={e => setName(e.target.value)} required style={inputStyle} /></label>
          <label>Email address<input type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} required style={inputStyle} /></label>
          <label>Phone number (optional)<input type="tel" autoComplete="tel" maxLength={50} value={phone} onChange={e => setPhone(e.target.value)} style={inputStyle} /></label>
          <label>Pickup label (optional)<input type="text" placeholder="e.g. School garden" maxLength={80} value={label} onChange={e => setLabel(e.target.value)} style={inputStyle} /></label>
          <div>Placing several orders? Add a label so volunteers can pack each one separately.</div>
        </div>
        {short.length > 0 && <p id="checkout-short">
          <b>Some plants are below the minimum. Add more or remove them above to continue.</b> {minimumReason(sale)}
        </p>}
        {error && (
          <div role="alert" style={{ padding: '12px 14px', marginBottom: 16, background: '#F7E6E6', color: '#8A3A3A', borderRadius: size.radius, fontSize: size.fontSm }}>
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading || saleLoading || !sale || short.length > 0}
          aria-describedby={short.length > 0 ? 'checkout-short' : undefined}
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
            opacity: loading || short.length > 0 ? 0.6 : 1,
            letterSpacing: '0.03em',
          }}
        >
          {loading ? 'Processing...' : method === 'stripe' ? 'Continue to card payment' : 'Reserve for offline payment'}
        </button>
      </form>
      </main>
    </div>
  );
}
