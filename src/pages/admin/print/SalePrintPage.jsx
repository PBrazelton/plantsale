import { useParams } from 'react-router-dom';
import { useSite } from '../../../contexts/SiteContext';
import { useSiteMembership } from '../../../hooks/useSiteMembership';
import { useSale } from '../../../hooks/useSale';
import { useOrders } from '../../../hooks/useOrders';
import { aggregateGrower, groupPickup, dollars } from '../../../lib/exports';
import { LoginForm, CenteredMessage } from '../../../components/admin/AuthGate';

// Print-optimized pages at /admin/sales/:id/print/:kind (grower|pickup).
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
  if (kind !== 'grower' && kind !== 'pickup') return <CenteredMessage>Unknown export type.</CenteredMessage>;

  return <PrintBody saleId={id} kind={kind} role={role} />;
}

function PrintBody({ saleId, kind, role }) {
  const { sale, loading: saleLoading } = useSale(saleId);
  const { data: orders, loading: ordersLoading, error } = useOrders({ role, saleId });

  if (saleLoading || ordersLoading) return <CenteredMessage>Preparing…</CenteredMessage>;
  if (error) return <CenteredMessage>Could not load orders. Retry before printing.</CenteredMessage>;
  if (!sale) return <CenteredMessage>Sale not found.</CenteredMessage>;

  return (
    <div style={{ background: 'white', minHeight: '100vh', color: '#111', fontFamily: 'system-ui, sans-serif' }}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .pickup-block { page-break-inside: avoid; }
          body { margin: 0; }
        }
      `}</style>

      <div className="no-print" style={{ padding: '12px 24px', borderBottom: '1px solid #ddd', display: 'flex', gap: 8 }}>
        <button onClick={() => window.print()} style={toolbarBtn}>Print</button>
        <button onClick={() => window.close()} style={toolbarBtn}>Close</button>
      </div>

      <div style={{ maxWidth: 700, margin: '0 auto', padding: 24 }}>
        {kind === 'grower'
          ? <GrowerList sale={sale} orders={orders} />
          : <PickupList sale={sale} orders={orders} />}
      </div>
    </div>
  );
}

const toolbarBtn = {
  padding: '8px 16px', border: '1px solid #ccc', borderRadius: 6,
  background: 'white', cursor: 'pointer', fontSize: 14,
};

function formatPickup(sale) {
  if (!sale.pickup_at) return null;
  const d = new Date(sale.pickup_at);
  const when = d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return sale.pickup_location ? `${when} at ${sale.pickup_location}` : when;
}

function GrowerList({ sale, orders }) {
  const g = aggregateGrower(orders);
  return (
    <>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>{sale.title} — Grower List</h1>
      <p style={{ color: '#555', fontSize: 13, marginTop: 0 }}>
        {g.totalQty} plants across {g.orderCount} orders · generated {new Date().toLocaleDateString()}
      </p>
      {orders.some(o => o.refund_review) && <p>Check partial refunds before sending. Original quantities are shown.</p>}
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
  const customers = groupPickup(orders);
  const pickup = formatPickup(sale);
  return (
    <>
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>{sale.title} — Pickup List</h1>
      {pickup && <p style={{ color: '#555', fontSize: 13, marginTop: 0 }}>Pickup: {pickup}</p>}
      <hr style={{ border: 'none', borderTop: '1px solid #999', margin: '12px 0' }} />
      {customers.map(order => (
        <div key={order.id} className="pickup-block" style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>
            ☐ {order.customer_name}
            {order.customer_email && <span style={{ fontWeight: 400 }}> — {order.customer_email}</span>}
            {order.customer_phone && <span style={{ fontWeight: 400 }}> — {order.customer_phone}</span>}
          </div>
          {order.customer_notes && (
            <div style={{ fontSize: 13, color: '#555', margin: '2px 0 0 20px' }}>Notes: "{order.customer_notes}"</div>
          )}
          <div style={{ margin: '8px 0 0 20px', fontSize: 14 }}>
            {order.items.map(it => (
              <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', maxWidth: 460 }}>
                <span>☐ {it.quantity}× {it.plant_name}</span>
                <span>{dollars(it.ext_cents)}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: 460, borderTop: '1px solid #999', marginTop: 4, paddingTop: 4, fontWeight: 700 }}>
              <span>Total</span>
              <span>{dollars(order.total_cents)}</span>
            </div>
          </div>
          <hr style={{ border: 'none', borderTop: '1px solid #999', margin: '12px 0' }} />
        </div>
      ))}
    </>
  );
}
