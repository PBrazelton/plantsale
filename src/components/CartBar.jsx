import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import CartDrawer from './CartDrawer';

const btn = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
};

const noiseTexture = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E")`;

export default function CartBar() {
  const [showCart, setShowCart] = useState(false);
  const { cart, cartItems, cartCount, cartTotal, addToCart } = useCart();
  const navigate = useNavigate();

  if (cartCount === 0) return null;

  // Build items with the shape CartDrawer expects, adding back plant-like props for onAdd
  const drawerItems = cartItems.map((item) => ({
    ...item,
    // CartDrawer's onAdd passes the item back, so we need name and price on it
  }));

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        background: '#1E2A1A',
        borderTop: '5px solid #C4A96A',
        boxShadow: '0 -4px 20px rgba(0,0,0,0.4)',
        backgroundImage: noiseTexture,
      }}
    >
      {showCart && <CartDrawer items={drawerItems} onAdd={addToCart} />}

      <button
        onClick={() => setShowCart(!showCart)}
        style={{
          ...btn,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          background: 'transparent',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #C4A96A, #B8962E)',
              color: '#1E2A1A',
              borderRadius: 4,
              width: 38,
              height: 38,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Amatic SC', cursive",
              fontSize: 22,
              fontWeight: 700,
              boxShadow: '2px 2px 0 rgba(0,0,0,0.2)',
            }}
          >
            {cartCount}
          </div>
          <span
            style={{
              fontFamily: "'Amatic SC', cursive",
              fontSize: 22,
              fontWeight: 700,
              color: '#F0EBE0',
            }}
          >
            {showCart ? 'Hide Cart' : 'View Cart'}
          </span>
        </div>
        <span
          style={{
            fontFamily: "'Amatic SC', cursive",
            fontSize: 30,
            fontWeight: 700,
            color: '#C4A96A',
            textShadow: '0 0 10px rgba(196,169,106,0.2)',
          }}
        >
          ${cartTotal.toFixed(2)}
        </span>
      </button>

      {showCart && (
        <div style={{ padding: '0 20px 16px' }}>
          <button
            onClick={() => navigate('/checkout')}
            style={{
              ...btn,
              width: '100%',
              background: 'linear-gradient(135deg, #C4A96A, #B8962E)',
              color: '#1E2A1A',
              padding: '16px',
              borderRadius: 6,
              fontFamily: "'Amatic SC', cursive",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: '0.05em',
              boxShadow: '2px 2px 0 rgba(0,0,0,0.2)',
            }}
          >
            Checkout
          </button>
        </div>
      )}
    </div>
  );
}
