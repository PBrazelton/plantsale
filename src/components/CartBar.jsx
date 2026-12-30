import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import CartDrawer from './CartDrawer';
import CartRecommendations from './CartRecommendations';
import { belowMinimum } from '../lib/cart';
import { fonts, colors, size, btnReset } from '../lib/tokens';

const noiseTexture = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E")`;

export default function CartBar({ catalog }) {
  const [showCart, setShowCart] = useState(false);
  const { cartItems, cartCount, cartTotal, addToCart } = useCart();
  const navigate = useNavigate();

  if (cartCount === 0) return null;

  const short = belowMinimum(cartItems).length;
  const drawerItems = cartItems.map((item) => ({ ...item }));

  return (
    <div
      style={{
        position: 'fixed', maxHeight: '85vh', display: 'flex', flexDirection: 'column',
        paddingBottom: 'env(safe-area-inset-bottom)',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        background: colors.chalkboard,
        borderTop: `5px solid ${colors.gold}`,
        boxShadow: `0 -4px 20px ${colors.blackAlpha(0.4)}`,
        backgroundImage: noiseTexture,
      }}
    >
      {showCart && <div className="cart-scroll"><CartDrawer items={drawerItems} onAdd={addToCart} />
      {catalog && (
        <CartRecommendations catalog={catalog} onAdd={addToCart} />
      )}</div>}

      <button
        aria-expanded={showCart}
        onClick={() => setShowCart(!showCart)}
        style={{
          ...btnReset,
          width: '100%', flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px', flexWrap:'wrap', gap:4,
          background: 'transparent',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
              color: colors.chalkboard,
              borderRadius: size.radiusSmall,
              width: 38,
              height: 38,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: fonts.body,
              fontSize: size.fontMd,
              fontWeight: 700,
              boxShadow: `2px 2px 0 ${colors.blackAlpha(0.2)}`,
            }}
          >
            {cartCount}
          </div>
          <span
            style={{
              fontFamily: fonts.body,
              fontSize: size.fontMd,
              fontWeight: 600,
              color: colors.textCream,
            }}
          >
            {showCart ? 'Hide Cart' : 'View Cart'}
          </span>
        </div>
        <span
          style={{
            fontFamily: fonts.body,
            fontSize: size.fontXl,
            fontWeight: 700,
            color: colors.textGold,
            textShadow: `0 0 10px ${colors.goldAlpha(0.2)}`,
          }}
        >
          <small style={{fontSize:15}}>Subtotal </small>${cartTotal.toFixed(2)}
        </span>
      </button>

      {showCart && (
        <div style={{ padding: '0 20px 16px' }}>
          {short > 0 && <p id="cart-short" style={{ color: colors.textCream, fontFamily: fonts.body, fontSize: size.fontBase, margin: '0 0 10px' }}>
            Fix the {short === 1 ? 'plant' : `${short} plants`} below the minimum to check out.
          </p>}
          <button
            disabled={short > 0}
            aria-describedby={short > 0 ? 'cart-short' : undefined}
            onClick={() => { window.scrollTo(0, 0); navigate('/checkout'); }}
            style={{
              ...btnReset,
              width: '100%',
              background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
              color: colors.chalkboard,
              padding: '16px',
              borderRadius: size.radius,
              fontSize: size.fontLg,
              fontWeight: 700,
              letterSpacing: '0.03em',
              opacity: short > 0 ? 0.5 : 1,
              cursor: short > 0 ? 'not-allowed' : 'pointer',
              boxShadow: `2px 2px 0 ${colors.blackAlpha(0.2)}`,
            }}
          >
            Checkout
          </button>
        </div>
      )}
    </div>
  );
}
