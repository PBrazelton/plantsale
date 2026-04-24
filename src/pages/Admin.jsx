import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useSite } from '../contexts/SiteContext';
import { useSiteMembership } from '../hooks/useSiteMembership';
import { fonts, colors, size, btnReset } from '../lib/tokens';

const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export default function Admin() {
  const { site } = useSite();
  const { user, role, loading } = useSiteMembership();

  if (loading) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!site) return <CenteredMessage>No site context.</CenteredMessage>;
  if (!user) return <LoginForm />;
  if (!role) return <NotAMember email={user.email} />;
  return <Dashboard role={role} />;
}

function CenteredMessage({ children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: fonts.body, color: colors.textMuted }}>
      {children}
    </div>
  );
}

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setSubmitting(false);
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body }}>
      <form onSubmit={handleSubmit} style={{ background: colors.cardBg, padding: 32, borderRadius: size.radiusLarge, border: `2px solid ${colors.border}`, width: '100%', maxWidth: 400 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 36, margin: '0 0 20px', color: colors.textDark }}>Admin sign in</h1>
        <label style={labelStyle}>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle} autoFocus />
        </label>
        <label style={labelStyle}>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={inputStyle} />
        </label>
        {error && <div style={errorBox}>{error}</div>}
        <button type="submit" disabled={submitting} style={{ ...buttonPrimary, width: '100%', marginTop: 8 }}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

function NotAMember({ email }) {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: colors.kraft, fontFamily: fonts.body, textAlign: 'center' }}>
      <div style={{ maxWidth: 420 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 40, marginBottom: 12, color: colors.textDark }}>Not authorized</h1>
        <p style={{ color: colors.textMuted, marginBottom: 20 }}>
          <code>{email}</code> isn't a member of this site. Ask an owner to invite you.
        </p>
        <button onClick={() => supabase.auth.signOut()} style={{ ...buttonPrimary, marginRight: 8 }}>Sign out</button>
        <button onClick={() => navigate('/')} style={buttonMuted}>Back to shop</button>
      </div>
    </div>
  );
}

function Dashboard({ role }) {
  const { site } = useSite();
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [sale, setSale] = useState(null);
  const navigate = useNavigate();

  const canSeePII = role === 'owner' || role === 'admin';
  const canManage = role === 'owner' || role === 'admin';

  const refresh = useCallback(async () => {
    setOrdersLoading(true);
    const [{ data: saleRows }, { data: orderRows }] = await Promise.all([
      supabase.from('sales').select('*').eq('site_id', site.id).order('created_at', { ascending: false }).limit(1),
      // Two composite FKs from order_items to orders (via sale_id and
      // via site_id) make PostgREST ambiguate — name the one we want.
      // Two composite FKs from order_items to orders (via sale_id and
      // via site_id) — name the one we want and alias it back to
      // order_items so the rendering code stays straightforward.
      supabase
        .from('orders')
        .select('*, order_items:order_items!order_items_order_id_site_id_fkey(*)')
        .eq('site_id', site.id)
        .order('created_at', { ascending: false }),
    ]);
    setSale(saleRows?.[0] || null);
    setOrders(orderRows || []);
    setOrdersLoading(false);
  }, [site.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function markFulfilled(orderId) {
    const { error } = await supabase.from('orders').update({ status: 'fulfilled' }).eq('id', orderId);
    if (error) alert(error.message);
    else refresh();
  }

  return (
    <div style={{ minHeight: '100vh', background: colors.kraft, fontFamily: fonts.body, padding: '20px 16px', maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 44, color: colors.textDark, margin: 0 }}>
          {site.name} · Admin
        </h1>
        <div>
          <span style={{ color: colors.textMuted, fontSize: size.fontSm, marginRight: 12, textTransform: 'capitalize' }}>{role}</span>
          <button onClick={() => navigate('/')} style={{ ...buttonMuted, marginRight: 8 }}>Shop</button>
          <button onClick={() => supabase.auth.signOut()} style={buttonMuted}>Sign out</button>
        </div>
      </div>

      {sale && <SaleCard sale={sale} />}

      <section style={cardStyle}>
        <h2 style={sectionHeading}>Orders ({orders.length})</h2>
        {ordersLoading ? (
          <p style={{ color: colors.textMuted }}>Loading…</p>
        ) : orders.length === 0 ? (
          <p style={{ color: colors.textMuted }}>No orders yet.</p>
        ) : (
          orders.map((order) => (
            <OrderRow key={order.id} order={order} canSeePII={canSeePII} canManage={canManage} onMarkFulfilled={() => markFulfilled(order.id)} />
          ))
        )}
      </section>
    </div>
  );
}

function SaleCard({ sale }) {
  return (
    <section style={cardStyle}>
      <h2 style={sectionHeading}>Current sale</h2>
      <div style={{ fontFamily: fonts.display, fontSize: 28, color: colors.textDark, marginBottom: 8 }}>{sale.title}</div>
      <div style={{ color: colors.textMuted, fontSize: size.fontSm, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <span>Status: <strong style={{ color: colors.textDark, textTransform: 'capitalize' }}>{sale.status}</strong></span>
        {sale.order_closes_at && <span>Closes {new Date(sale.order_closes_at).toLocaleDateString()}</span>}
        {sale.pickup_at && <span>Pickup {new Date(sale.pickup_at).toLocaleDateString()}</span>}
      </div>
    </section>
  );
}

function OrderRow({ order, canSeePII, canManage, onMarkFulfilled }) {
  const [expanded, setExpanded] = useState(false);
  const items = order.order_items || [];
  const displayName = canSeePII ? order.customer_name : maskName(order.customer_name);
  const dollars = (order.total_cents / 100).toFixed(2);
  const terminal = order.status === 'fulfilled' || order.status === 'cancelled' || order.status === 'refunded';

  return (
    <div style={{ borderBottom: `1px dashed ${colors.borderLight}`, padding: '14px 0' }}>
      <button onClick={() => setExpanded((v) => !v)} style={{ ...btnReset, display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', textAlign: 'left', background: 'none', cursor: 'pointer' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: size.fontMd, color: colors.textDark }}>{displayName}</div>
          <div style={{ fontSize: size.fontSm, color: colors.textMuted }}>
            {canSeePII && <>{order.customer_email} · </>}
            {new Date(order.created_at).toLocaleDateString()} · {order.item_count} {order.item_count === 1 ? 'plant' : 'plants'}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 700, fontSize: size.fontLg, color: colors.textGreenPrice }}>${dollars}</div>
          <div style={{ fontSize: size.fontSm, color: colors.textMuted, textTransform: 'capitalize' }}>{ORDER_STATUS_LABELS[order.status] || order.status}</div>
        </div>
      </button>

      {expanded && (
        <div style={{ marginTop: 12, paddingLeft: 4 }}>
          {canSeePII && order.customer_phone && (
            <div style={{ fontSize: size.fontSm, color: colors.textMuted, marginBottom: 6 }}>Phone: {order.customer_phone}</div>
          )}
          {canSeePII && order.customer_notes && (
            <div style={{ fontSize: size.fontSm, color: colors.textMuted, fontStyle: 'italic', marginBottom: 10 }}>"{order.customer_notes}"</div>
          )}
          {items.map((it) => (
            <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: size.fontSm }}>
              <span>{it.quantity}× {it.plant_name}</span>
              <span style={{ fontFamily: 'ui-monospace, Menlo, monospace', color: colors.textMuted }}>${((it.unit_price_cents * it.quantity) / 100).toFixed(2)}</span>
            </div>
          ))}
          {canManage && !terminal && (
            <button onClick={onMarkFulfilled} style={{ ...buttonPrimary, marginTop: 12 }}>Mark fulfilled</button>
          )}
        </div>
      )}
    </div>
  );
}

function maskName(name) {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0] + '.';
  return parts[0][0] + '. ' + parts[parts.length - 1][0] + '.';
}

const cardStyle = {
  background: colors.cardBg,
  border: `2px solid ${colors.border}`,
  borderRadius: size.radiusLarge,
  padding: 20,
  marginBottom: 20,
};

const sectionHeading = {
  fontFamily: fonts.display,
  fontSize: 28,
  margin: '0 0 12px',
  color: colors.textDark,
};

const labelStyle = { display: 'block', fontSize: size.fontSm, color: colors.textMuted, marginBottom: 14 };
const inputStyle = { width: '100%', padding: '12px 14px', border: `2px solid ${colors.border}`, borderRadius: size.radius, fontFamily: fonts.body, fontSize: size.fontMd, marginTop: 6, background: 'white' };
const buttonPrimary = { ...btnReset, background: colors.forest, color: colors.textCream, padding: '10px 18px', borderRadius: size.radius, fontSize: size.fontSm, fontWeight: 600, cursor: 'pointer' };
const buttonMuted = { ...btnReset, background: 'transparent', color: colors.textMuted, padding: '10px 16px', borderRadius: size.radius, fontSize: size.fontSm, fontWeight: 600, cursor: 'pointer', border: `1px solid ${colors.border}` };
const errorBox = { padding: '10px 12px', marginBottom: 12, background: '#F7E6E6', color: '#8A3A3A', borderRadius: size.radius, fontSize: size.fontSm };
