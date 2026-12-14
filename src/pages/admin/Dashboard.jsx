import { pickupText } from '../../lib/sale';
import { Link, useOutletContext } from 'react-router-dom';
import { useAdminSite } from '../../hooks/useAdminSite';
import { useSales } from '../../hooks/useSales';
import { useSale } from '../../hooks/useSale';
import { useOrders } from '../../hooks/useOrders';
import { fonts, colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Badge } from '../../components/admin/ui';
import OrderList from '../../components/admin/OrderList';

export default function Dashboard() {
  const { role, canSeePII, canManage } = useOutletContext();
  const { data: site } = useAdminSite();
  const { data: sales, loading: salesLoading } = useSales();
  const current = sales.find(s => s.status !== 'archived') || null;
  const { salePlants } = useSale(current?.id);
  const { data: orders, loading: ordersLoading, refresh } = useOrders({ role, limit: 5 });

  const availableCount = salePlants.filter(sp => sp.is_available).length;

  // Publish/open gating per spec §Self-Serve Onboarding — each unmet item
  // links to the page that fixes it.
  const checklist = site && !salesLoading ? [
    { done: !!site.name, label: 'Set a site name', to: '/admin/settings' },
    { done: !!site.contact_email, label: 'Add a contact email', to: '/admin/settings' },
    { done: !!site.terms_accepted_at, label: 'Accept the terms of service', to: '/admin/settings' },
    { done: site.is_published, label: 'Publish the site', to: '/admin/settings' },
    { done: !!current, label: 'Create a sale', to: '/admin/sales/new' },
    ...(current ? [
      { done: availableCount >= 3, label: `Add at least 3 plants to the sale (${availableCount}/3)`, to: `/admin/sales/${current.id}` },
      { done: !!(current.order_opens_at && current.order_closes_at && (current.pickup_at || current.pickup_estimate) && current.pickup_location), label: 'Set sale dates and pickup details', to: `/admin/sales/${current.id}` },
      { done: ['open', 'preview', 'closed', 'fulfilling', 'fulfilled'].includes(current.status), label: 'Open the sale (now or on schedule)', to: `/admin/sales/${current.id}` },
    ] : []),
  ] : [];
  const nextStep = checklist.find(item => !item.done);

  return (
    <>
      {nextStep && (
        <Card style={{ borderColor: colors.gold }}>
          <SectionHeading>Next steps</SectionHeading>
          {checklist.map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', fontSize: size.fontBase }}>
              <span style={{ width: 20, textAlign: 'center', color: item.done ? colors.forest : colors.textLight }}>
                {item.done ? '✓' : '○'}
              </span>
              {item.done ? (
                <span style={{ color: colors.textLight, textDecoration: 'line-through' }}>{item.label}</span>
              ) : (
                <Link to={item.to} style={{ color: item === nextStep ? colors.forest : colors.textMuted, fontWeight: item === nextStep ? 600 : 400 }}>
                  {item.label}
                </Link>
              )}
            </div>
          ))}
        </Card>
      )}

      {current && (
        <Card>
          <SectionHeading>Current sale</SectionHeading>
          <Link to={`/admin/sales/${current.id}`} style={{ textDecoration: 'none' }}>
            <div style={{ fontFamily: fonts.display, fontSize: 28, color: colors.textDark, marginBottom: 8 }}>{current.title}</div>
          </Link>
          <div style={{ color: colors.textMuted, fontSize: size.fontSm, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge status={current.status} />
            {current.order_closes_at && <span>Closes {new Date(current.order_closes_at).toLocaleDateString()}</span>}
            <span>{pickupText(current)}</span>
            <span>{availableCount} plants available</span>
          </div>
        </Card>
      )}

      <Card>
        <SectionHeading>Recent orders</SectionHeading>
        <OrderList orders={orders} loading={ordersLoading} canSeePII={canSeePII} canManage={canManage} onChanged={refresh} />
      </Card>
    </>
  );
}
