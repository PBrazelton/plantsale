import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLibraryAdmin } from '../../hooks/useLibraryAdmin';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Badge, Button, TextInput, Select, ErrorBox } from '../../components/admin/ui';

const STATUS_BADGE = { approved: 'open', pending: 'preview', rejected: 'archived' };

export default function PlantLibraryList() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { data: plants, loading, error, hasMore, loadMore } = useLibraryAdmin({ query, status });
  const navigate = useNavigate();

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>Plant library</SectionHeading>
        <Button onClick={() => navigate('/platform-admin/library/new')}>Add plant</Button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <TextInput
          placeholder="Search common or botanical name…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          style={{ marginTop: 0, flex: 1, minWidth: 200 }}
        />
        <Select value={status} onChange={e => setStatus(e.target.value)} style={{ marginTop: 0, width: 160 }}>
          <option value="">All statuses</option>
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </Select>
      </div>
      <ErrorBox>{error?.message}</ErrorBox>

      {loading ? (
        <p style={{ color: colors.textMuted }}>Loading…</p>
      ) : plants.length === 0 ? (
        <p style={{ color: colors.textMuted }}>Nothing matches.</p>
      ) : (
        plants.map(p => {
          const img = p.library_images?.find(i => i.is_default) || p.library_images?.[0];
          return (
            <Link
              key={p.id}
              to={`/platform-admin/library/${p.id}`}
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', textDecoration: 'none', borderBottom: `1px dashed ${colors.borderLight}` }}
            >
              <div style={{ width: 44, height: 44, borderRadius: 4, overflow: 'hidden', background: colors.tagBg, flexShrink: 0 }}>
                {img && <img src={img.public_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: size.fontSm, color: colors.textDark }}>{p.common_name}</div>
                <div style={{ fontSize: size.fontXs, color: colors.textLight, fontStyle: 'italic' }}>{p.botanical_name}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0, fontSize: size.fontXs, color: colors.textMuted }}>
                {(p.library_images?.length || 0) === 0 && <span style={{ color: '#8A3A3A' }}>no image</span>}
                <Badge status={STATUS_BADGE[p.review_status] || 'draft'}>{p.review_status}</Badge>
              </div>
            </Link>
          );
        })
      )}
      {hasMore && (
        <Button variant="muted" onClick={loadMore} style={{ marginTop: 12 }}>Load more</Button>
      )}
    </Card>
  );
}
