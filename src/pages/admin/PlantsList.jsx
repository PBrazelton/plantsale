import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useSitePlants } from '../../hooks/useSitePlants';
import { usePlantCategories } from '../../hooks/usePlantCategories';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Button } from '../../components/admin/ui';

export default function PlantsList() {
  const { canManage } = useOutletContext();
  const { data: plants, loading } = useSitePlants();
  const categories = usePlantCategories();
  const navigate = useNavigate();
  const labelFor = (code) => categories.find(c => c.code === code)?.label || code;

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>Plant catalog ({plants.length})</SectionHeading>
        {canManage && (
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="muted" onClick={() => navigate('/admin/plants/import')}>Import from library</Button>
            <Button onClick={() => navigate('/admin/plants/new')}>Add plant</Button>
          </div>
        )}
      </div>

      {loading ? (
        <p style={{ color: colors.textMuted }}>Loading…</p>
      ) : plants.length === 0 ? (
        <p style={{ color: colors.textMuted }}>No plants yet — import from the platform library or add one manually.</p>
      ) : (
        plants.map(p => {
          const img = p.plant_images?.find(i => i.is_primary) || p.plant_images?.[0];
          return (
            <Link
              key={p.id}
              to={`/admin/plants/${p.id}`}
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0',
                textDecoration: 'none', borderBottom: `1px dashed ${colors.borderLight}`,
                opacity: p.is_active ? 1 : 0.5,
              }}
            >
              <div style={{ width: 44, height: 44, borderRadius: 4, overflow: 'hidden', background: colors.tagBg, flexShrink: 0 }}>
                {img && <img src={img.public_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: size.fontSm, color: colors.textDark }}>
                  {p.is_jumbo && 'JUMBO '}{p.common_name}
                  {!p.is_active && <span style={{ color: colors.textLight, fontWeight: 400 }}> · inactive</span>}
                </div>
                <div style={{ fontSize: size.fontXs, color: colors.textLight, fontStyle: 'italic' }}>{p.botanical_name}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                {p.is_pollinator && <span style={badgeStyle(colors.badgePollinator)}>🐝</span>}
                <span style={{ fontSize: size.fontXs, color: colors.textMuted }}>{labelFor(p.category)}</span>
              </div>
            </Link>
          );
        })
      )}
    </Card>
  );
}

const badgeStyle = (bg) => ({
  background: bg,
  borderRadius: 10,
  padding: '2px 7px',
  fontSize: 11,
});
