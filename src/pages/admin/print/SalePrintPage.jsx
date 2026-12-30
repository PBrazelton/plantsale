import { pickupText } from '../../../lib/sale';
import { useParams } from 'react-router-dom';
import { useSite } from '../../../contexts/SiteContext';
import { useSiteMembership } from '../../../hooks/useSiteMembership';
import { useSale } from '../../../hooks/useSale';
import { useOrders } from '../../../hooks/useOrders';
import { needsRefundReview, aggregateGrower, groupPickup, signOrders, dollars } from '../../../lib/exports';
import { LoginForm, CenteredMessage } from '../../../components/admin/AuthGate';

// Print-optimized pages at /admin/sales/:id/print/:kind (grower|pickup|signs).
// Rendered OUTSIDE AdminLayout and ThemeScope: black-on-white, system
// fonts, no chrome. Own auth gate — the pickup list is PII, so viewers
// are denied outright and useOrders is only invoked once privileged
// (never the masked path).

export default function SalePrintPage() {
  const { id, kind } = useParams();
  const { site, loading: siteLoading } = useSite();
  const { user, role, loading: authLoading } = useSiteMembership();

  if (siteLoading || authLoading) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!user) return <LoginForm />;
  if (!site) return <CenteredMessage>No site found for this address.</CenteredMessage>;
  const privileged = role === 'owner' || role === 'admin';
  if (!privileged) return <CenteredMessage>Not authorized — exports require an owner or admin role.</CenteredMessage>;
  if (!['grower', 'pickup', 'signs'].includes(kind)) return <CenteredMessage>Unknown export type.</CenteredMessage>;

  return <PrintBody saleId={id} kind={kind} role={role} />;
}

function PrintBody({ saleId, kind, role }) {
  const { sale, loading: saleLoading } = useSale(saleId);
  const { data: orders, loading: ordersLoading, error } = useOrders({ role, saleId });

  if (saleLoading || ordersLoading) return <CenteredMessage>Preparing…</CenteredMessage>;
  if (error) return <CenteredMessage>Could not load orders. Retry before printing.</CenteredMessage>;
  if (!sale) return <CenteredMessage>Sale not found.</CenteredMessage>;

  if (orders.some(needsRefundReview)) {
    return <CenteredMessage>Resolve outstanding refunds in Orders before printing.</CenteredMessage>;
  }
  return (
    <div style={{ background: 'white', minHeight: '100vh', color: '#111', fontFamily: 'system-ui, sans-serif' }}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .pickup-block + .pickup-block { break-before: page; }
          body { margin: 0; }
          .print-body.signs { padding: 0 !important; }
          .name-sign:nth-child(2n+3) { break-before: page; }
        }
      `}</style>

      <div className="no-print" style={{ padding: '12px 24px', borderBottom: '1px solid #ddd', display: 'flex', gap: 8 }}>
        <button onClick={() => window.print()} style={toolbarBtn}>Print</button>
        <button onClick={() => window.close()} style={toolbarBtn}>Close</button>
      </div>

      <div className={'print-body ' + kind} style={{ maxWidth: 700, margin: '0 auto', padding: 24 }}>
        {kind === 'grower'
          ? <GrowerList sale={sale} orders={orders} />
          : kind === 'signs' ? <NameSigns orders={orders} />
          : <PickupList sale={sale} orders={orders} />}
      </div>
    </div>
  );
}

const toolbarBtn = {
  padding: '8px 16px', border: '1px solid #ccc', borderRadius: 6,
  background: 'white', cursor: 'pointer', fontSize: 14,
};

function GrowerList({ sale, orders }) {
  const g = aggregateGrower(orders);
  return (
    <>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>{sale.title} — Grower List</h1>
      <p style={{ color: '#555', fontSize: 13, marginTop: 0 }}>
        {g.totalQty} plants across {g.orderCount} orders · generated {new Date().toLocaleDateString()}
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #111', textAlign: 'left' }}>
            <th style={{ padding: '6px 4px' }}>PLANT</th>
            <th style={{ padding: '6px 4px', textAlign: 'right' }}>ORDERED</th>
            <th style={{ padding: '6px 4px', textAlign: 'right' }}>BUY</th>
            <th style={{ padding: '6px 4px', textAlign: 'right' }}>EXTRAS</th>
          </tr>
        </thead>
        <tbody>
          {g.lines.map((l, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: '5px 4px' }}>{l.plant_name}</td>
              <td style={{ padding: '5px 4px', textAlign: 'right' }}>{l.quantity}</td>
              <td style={{ padding: '5px 4px', textAlign: 'right' }}>{l.buy}</td>
              <td style={{ padding: '5px 4px', textAlign: 'right' }}>{l.extra}</td>
            </tr>
          ))}
          <tr style={{ borderTop: '2px solid #111', fontWeight: 700 }}>
            <td style={{ padding: '6px 4px' }}>TOTAL</td>
            <td style={{ padding: '6px 4px', textAlign: 'right' }}>{g.totalQty}</td>
            <td style={{ textAlign: 'right' }}>{g.totalBuy}</td>
            <td style={{ textAlign: 'right' }}>{g.totalExtra}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

function PickupList({ sale, orders }) {
  return groupPickup(orders).map(order => {
    const pack = order.items.filter(i => i.pack_qty > 0);
    const missing = order.items.filter(i => i.refunded_qty > 0);
    return <section className="pickup-block" key={order.id} style={{overflowWrap:'anywhere', borderBottom:'1px dashed', paddingBottom:24}}>
      <p>{sale.title} · Order #{order.id.slice(0, 8)}</p>
      <h2 style={{margin:'12px 0'}}>{order.pickup_label || order.customer_name}</h2>
      <b>{order.customer_name}</b> · {order.customer_email} {order.customer_phone}
      <p>{pickupText(sale)} {sale.pickup_info}</p>
      {order.customer_notes && <p>Notes: {order.customer_notes}</p>}
      <h3>Pack {pack.reduce((n,i) => n + i.pack_qty, 0)} plants</h3>
      {pack.map(i => <p key={i.id}>☐ {i.pack_qty} × {i.plant_name}</p>)}
      {order.refunded_cents > 0 && <div style={{border:'2px solid', padding:12, breakInside:'avoid'}}>
        <strong>Already refunded · {dollars(order.refunded_cents)}</strong>
        {missing.map(i => <div key={i.id}>Leave out: {i.refunded_qty} × {i.plant_name}</div>)}
      </div>}
      <p>Paid {dollars(order.total_cents - (order.refunded_cents || 0))} after refunds · {order.payment_method === 'stripe' ? 'Card' : 'Recorded payment'}</p>
      <b>{order.status === 'fulfilled' ? 'Already collected' : '☐ Collected by ______________________'}</b>
    </section>;
  });
}

// Readable from a few steps away. Long names shrink to stay on the sign.
function NameSigns({ orders }) {
  return signOrders(orders).map(order => {
    const title = order.pickup_label || order.customer_name;
    const fontSize = title.length <= 14 ? 76 : title.length <= 28 ? 56 : title.length <= 60 ? 38 : 26;
    const plants = order.items.reduce((n, i) => n + i.pack_qty, 0);
    return <section className="name-sign" key={order.id} style={{
      height: '4.6in', boxSizing: 'border-box', overflow: 'hidden', overflowWrap: 'anywhere', breakInside: 'avoid',
      display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center',
      padding: '0 24px', borderBottom: '1px dashed #999',
    }}>
      <div style={{ fontSize, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
      {order.pickup_label && <div style={{ fontSize: 26, marginTop: 14 }}>{order.customer_name}</div>}
      <div style={{ fontSize: 20, marginTop: 14 }}>Order #{order.id.slice(0, 8)} · {plants} {plants === 1 ? 'plant' : 'plants'}</div>
    </section>;
  });
}
