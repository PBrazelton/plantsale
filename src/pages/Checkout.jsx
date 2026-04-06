import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';

export default function Checkout() {
  const { cartItems, cartTotal, cartCount } = useCart();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  if (cartCount === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', fontFamily: "'Crimson Pro', serif" }}>
        <h2 style={{ fontFamily: "'Amatic SC', cursive", fontSize: 36, color: '#2C2416' }}>
          Your cart is empty
        </h2>
        <button
          onClick={() => navigate('/')}
          style={{
            marginTop: 20,
            background: '#3B5D2E',
            color: '#F0EBE0',
            border: 'none',
            padding: '14px 28px',
            borderRadius: 6,
            fontFamily: "'Amatic SC', cursive",
            fontSize: 22,
            fontWeight: 700,
            cursor: 'pointer',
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
    border: '2px solid #B8A884',
    borderRadius: 6,
    fontFamily: "'Crimson Pro', serif",
    fontSize: 16,
    background: '#FFFDF5',
    outline: 'none',
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#D8CCAF',
        fontFamily: "'Crimson Pro', serif",
        padding: '20px 16px',
      }}
    >
      <button
        onClick={() => navigate('/')}
        style={{
          background: 'none',
          border: 'none',
          fontFamily: "'Amatic SC', cursive",
          fontSize: 20,
          color: '#594A35',
          cursor: 'pointer',
          marginBottom: 20,
        }}
      >
        {'\u2190'} Back to Shop
      </button>

      <h1
        style={{
          fontFamily: "'Amatic SC', cursive",
          fontSize: 42,
          color: '#2C2416',
          margin: '0 0 24px',
        }}
      >
        Checkout
      </h1>

      {/* Cart summary */}
      <div
        style={{
          background: '#FFFDF5',
          borderRadius: 8,
          padding: 20,
          marginBottom: 24,
          border: '2px solid #B8A884',
        }}
      >
        {cartItems.map((item) => (
          <div
            key={item.name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '8px 0',
              borderBottom: '1px dashed #D6CBAF',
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
            fontFamily: "'Amatic SC', cursive",
            fontSize: 28,
            fontWeight: 700,
            color: '#3B5D2E',
          }}
        >
          <span>Total</span>
          <span>${cartTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Customer info form */}
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={inputStyle}
          />
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={inputStyle}
          />
          <input
            type="tel"
            placeholder="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={inputStyle}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, #C4A96A, #B8962E)',
            color: '#1E2A1A',
            border: 'none',
            padding: '16px',
            borderRadius: 6,
            fontFamily: "'Amatic SC', cursive",
            fontSize: 26,
            fontWeight: 700,
            cursor: loading ? 'wait' : 'pointer',
            opacity: loading ? 0.7 : 1,
            letterSpacing: '0.05em',
          }}
        >
          {loading ? 'Processing...' : 'Pay Now'}
        </button>
      </form>
    </div>
  );
}
