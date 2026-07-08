import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useSales } from '../../hooks/useSales';
import { fonts, colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Badge, Button } from '../../components/admin/ui';

export default function SalesList() {
  const { canManage } = useOutletContext();
  const { data: sales, loading } = useSales();
  const navigate = useNavigate();

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>Sales</SectionHeading>
        {canManage && <Button onClick={() => navigate('/admin/sales/new')}>New sale</Button>}
      </div>

      {loading ? (
        <p style={{ color: colors.textMuted }}>Loading…</p>
      ) : sales.length === 0 ? (
        <p style={{ color: colors.textMuted }}>No sales yet — create the first one.</p>
      ) : (
        sales.map((sale) => (
          <Link
            key={sale.id}
            to={`/admin/sales/${sale.id}`}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              gap: 12, padding: '14px 0', textDecoration: 'none',
              borderBottom: `1px dashed ${colors.borderLight}`,
            }}
          >
            <div>
              <div style={{ fontFamily: fonts.display, fontSize: 24, color: colors.textDark }}>{sale.title}</div>
              <div style={{ fontSize: size.fontSm, color: colors.textMuted }}>
                {sale.order_opens_at
                  ? `${new Date(sale.order_opens_at).toLocaleDateString()} – ${new Date(sale.order_closes_at).toLocaleDateString()}`
                  : 'No dates set'}
              </div>
            </div>
            <Badge status={sale.status} />
          </Link>
        ))
      )}
    </Card>
  );
}
