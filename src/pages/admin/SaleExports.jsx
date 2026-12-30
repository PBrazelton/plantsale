import { useMemo, useState } from 'react';
import { useOrders } from '../../hooks/useOrders';
import { useSite } from '../../contexts/SiteContext';
import { needsRefundReview, aggregateGrower, growerCsv, pasteText, dollars, groupPickup, signOrders } from '../../lib/exports';
import { siteUrl } from '../../lib/slug';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Button } from '../../components/admin/ui';

function slugifyFilename(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Exports tab body (owner/admin only — SaleDetail gates the tab). */
export default function SaleExports({ sale, role }) {
  const { site } = useSite();
  const { data: orders, loading, error } = useOrders({ role, saleId: sale.id });
  // New tab = fresh page load: the URL must carry the tenant itself
  // (?site= locally, subdomain in prod).
  const printUrl = (kind) => siteUrl(site.slug, `/admin/sales/${sale.id}/print/${kind}`);
  const grower = useMemo(() => aggregateGrower(orders), [orders]);
  const pickupCount = useMemo(() => groupPickup(orders).length, [orders]);
  const signCount = useMemo(() => signOrders(orders).length, [orders]);
  const [copied, setCopied] = useState(false);

  function downloadCsv() {
    const blob = new Blob([growerCsv(grower)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyFilename(sale.title)}-grower-list.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyPaste() {
    await navigator.clipboard.writeText(pasteText(grower));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;

  if (error) return <Card>Could not load orders. Retry before exporting.</Card>;
  const unresolved = orders.filter(needsRefundReview);
  if (unresolved.length) return <Card>
    <SectionHeading>Check refunds before exporting</SectionHeading>
    <p role="alert">Check Refunds for active batches and Orders for manual adjustments to {unresolved.map(o => '#' + o.id.slice(0,8)).join(', ')}. Then return here for updated lists.</p>
  </Card>;
  const counts = Object.entries(grower.countsByStatus)
    .map(([s, n]) => `${n} ${s}`)
    .join(' · ');

  return (
    <>
      <Card>
        <SectionHeading>Grower list</SectionHeading>
        {orders.some(o => o.email_error) && <p role="alert">Some confirmations were not sent. Check the Orders tab for follow-up.</p>}
        <p style={{ color: colors.textMuted, fontSize: size.fontSm, marginTop: 0 }}>
          {grower.totalQty} plants across {grower.orderCount} orders
          {counts && <> ({counts})</>} · plant subtotal {dollars(grower.totalCents)}.
          Only paid and fulfilled orders count. {orders.filter(o => o.status === 'pending').length} pending.
        </p>
        <strong>Buy {grower.totalBuy} plants including {grower.totalExtra} extras</strong>
        <div style={{overflowX: 'auto'}}>
          <table style={{width:'100%', textAlign:'right', marginBlock:12}}>
            <thead><tr><th style={{textAlign:'left'}}>Plant</th><th>Ordered</th><th>Pack</th><th>Buy</th><th>Extras</th></tr></thead>
            <tbody>{grower.lines.map(l => <tr key={l.plant_name + l.pack}>
              <td style={{textAlign:'left'}}>{l.plant_name}</td><td>{l.quantity}</td><td>{l.pack}</td>
              <td><strong>{l.buy}</strong></td><td>{l.extra}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p>Confirm pack sizes and availability with the grower before sending. Pickup lists use customer quantities.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button onClick={downloadCsv} disabled={!grower.lines.length}>Download CSV</Button>
          <Button
            variant="muted"
            onClick={() => window.open(printUrl('grower'), '_blank')}
            disabled={!grower.lines.length}
          >
            Print grower list
          </Button>
        </div>

        <SectionHeading style={{ fontSize: 22, marginTop: 20 }}>Pasteable quantities</SectionHeading>
        <p style={{ color: colors.textLight, fontSize: size.fontXs, marginTop: 0 }}>
          For emailing a grower who only wants counts.
        </p>
        <textarea
          readOnly
          value={pasteText(grower)}
          rows={Math.min(10, grower.lines.length + 1)}
          style={{
            width: '100%', padding: 10, fontFamily: 'ui-monospace, Menlo, monospace',
            fontSize: 13, border: `1px solid ${colors.border}`, borderRadius: 6,
            background: 'white', color: colors.textDark, boxSizing: 'border-box',
          }}
        />
        <Button variant="muted" onClick={copyPaste} style={{ marginTop: 6 }} disabled={!grower.lines.length}>
          {copied ? 'Copied ✓' : 'Copy to clipboard'}
        </Button>
      </Card>

      <Card>
        <SectionHeading>Pickup list</SectionHeading>
        <p style={{ color: colors.textMuted, fontSize: size.fontSm, marginTop: 0 }}>
          One packing sheet per order, including bag labels and refunded items ({pickupCount} orders).
        </p>
        <Button
          variant="muted"
          onClick={() => window.open(printUrl('pickup'), '_blank')}
          disabled={pickupCount === 0}
        >
          Print pickup list
        </Button>
      </Card>

      <Card>
        <SectionHeading>Name signs</SectionHeading>
        <p style={{ color: colors.textMuted, fontSize: size.fontSm, marginTop: 0 }}>
          One large sign per order to stand with its plants, two to a page ({signCount} signs).
          Collected orders are left out.
        </p>
        <Button
          variant="muted"
          onClick={() => window.open(printUrl('signs'), '_blank')}
          disabled={signCount === 0}
        >
          Print name signs
        </Button>
      </Card>
    </>
  );
}
