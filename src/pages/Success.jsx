import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';

export default function Success() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { clearCart } = useCart();
  const sessionId = params.get('session_id');

  useEffect(() => {
    if (sessionId) {
      clearCart();
    }
  }, [sessionId, clearCart]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#D8CCAF',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        textAlign: 'center',
        fontFamily: "'Crimson Pro', serif",
      }}
    >
      <div style={{ fontSize: 64, marginBottom: 20 }}>{'\u{1F331}'}</div>
      <h1
        style={{
          fontFamily: "'Amatic SC', cursive",
          fontSize: 48,
          color: '#2C2416',
          margin: '0 0 16px',
        }}
      >
        Thank You!
      </h1>
      <p style={{ fontSize: 18, color: '#594A35', maxWidth: 400, lineHeight: 1.6 }}>
        Your order has been placed. You&apos;ll receive a confirmation email shortly
        with pickup details.
      </p>
      <button
        onClick={() => navigate('/')}
        style={{
          marginTop: 30,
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
