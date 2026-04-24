import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Success() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { clearCart } = useCart();
  // `order` comes from our Worker's create-checkout response (pre-Stripe
  // wiring); `session_id` will come back from Stripe Checkout once that
  // ships. Either one means the cart was placed and can be cleared.
  const orderId = params.get('order');
  const sessionId = params.get('session_id');

  useEffect(() => {
    if (orderId || sessionId) {
      clearCart();
    }
  }, [orderId, sessionId, clearCart]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: colors.kraft,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        textAlign: 'center',
        fontFamily: fonts.body,
      }}
    >
      <div style={{ fontSize: 64, marginBottom: 20 }}>{'\u{1F331}'}</div>
      <h1
        style={{
          fontFamily: fonts.display,
          fontSize: 48,
          color: colors.textDark,
          margin: '0 0 16px',
        }}
      >
        Thank You!
      </h1>
      <p style={{ fontSize: size.fontLg, color: colors.textMuted, maxWidth: 400, lineHeight: 1.6 }}>
        Your order has been placed. You&apos;ll receive a confirmation email shortly
        with pickup details.
      </p>
      {orderId && (
        <p style={{ marginTop: 16, fontSize: size.fontSm, color: colors.textMuted, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
          Order #{orderId.slice(0, 8)}
        </p>
      )}
      <button
        onClick={() => navigate('/')}
        style={{
          ...btnReset,
          marginTop: 30,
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
