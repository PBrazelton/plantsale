import { useSite } from '../contexts/SiteContext';
import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useCart } from '../hooks/useCart';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function Success() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { clearCart } = useCart();
  const { site } = useSite();
  const id = params.get('order');
  const stored = JSON.parse(sessionStorage.getItem('order:' + id) || 'null');
  const orderId = stored?.siteId === site?.id ? id : null;
  const offline = stored?.method === 'offline';
  const [status, setStatus] = useState(null);
  const [emailed, setEmailed] = useState(stored?.emailed);
  const key = stored?.key;
  const attempt = stored?.attempt;

  useEffect(() => {
    if (!orderId || offline || !key) return;
    let active = true;
    let timer;
    const check = async (tries) => {
      try {
        const res = await fetch('/api/order-status', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId, key, site_id: site.id }),
        });
        if (!active || !res.ok) return;
        const result = await res.json();
        if (!active) return;
        setStatus(result.status);
        setEmailed(result.emailed);
        if (result.status !== 'pending' && sessionStorage.getItem(attempt) === key) {
          sessionStorage.removeItem(attempt);
          if (['paid', 'fulfilled'].includes(result.status)) clearCart();
        }
        if (result.status === 'pending' && tries < 5) timer = setTimeout(() => check(tries + 1), 2000);
      } catch { /* Keep the order reference visible for manual follow-up. */ }
    };
    check(0);
    return () => { active = false; clearTimeout(timer); };
  }, [orderId, offline, key, attempt, site?.id, clearCart]);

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
        {orderId ? 'Thank you!' : 'Order details unavailable'}
      </h1>
      <p style={{ fontSize: size.fontLg, color: colors.textMuted, maxWidth: 400, lineHeight: 1.6 }}>
        {orderId && (offline
          ? 'Reservation received. Arrange payment with the organizer before the order deadline.'
          : ['paid', 'fulfilled'].includes(status) ? 'Payment received.'
          : status === 'cancelled' ? 'Payment session expired. No payment was recorded.'
          : status === 'refunded' ? 'This order has been refunded.'
          : 'Payment not confirmed yet. Refresh to check again or ask the organizer before paying again.')}
        {orderId && (emailed ? ' Confirmation email submitted.' : ' Save your order number for pickup or questions.')}
      </p>
      {orderId && stored.pickup && status !== 'cancelled' && <p>{stored.pickup}</p>}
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
