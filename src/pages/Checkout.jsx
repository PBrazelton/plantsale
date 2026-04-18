import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Checkout() {
  const { cartItems, cartTotal, cartCount } = useCart();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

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
    setLoading(true);
    try {
      const res = await fetch('/.netlify/functions/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems.map((i) => ({
            plantId: i.plantId,
            plantName: i.name,
            priceCents: Math.round(i.price * 100),
            quantity: i.quantity,
          })),
          name,
          email,
          phone,
        }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      console.error('Checkout error:', err);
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
            key={item.name}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
          <input type="text" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required style={inputStyle} />
          <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle} />
          <input type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} />
        </div>
        <button
          type="submit"
          disabled={loading}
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
          {loading ? 'Processing...' : 'Pay Now'}
        </button>
      </form>
    </div>
  );
}
