import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Badge, Button, ErrorBox, ConfirmDialog, TextInput } from '../../components/admin/ui';

const WEEK_MS = 7 * 24 * 3600 * 1000;

// Sites list — also the interim "new site" notification channel until
// email infrastructure exists (future hook: pg_net/webhook on sites
// INSERT → platform-admin email).
export default function PlatformSites() {
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  // Stable per mount — render must stay pure (no Date.now() in the map).
  const [now] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    // Latest sale only — don't drag every historical sale across the wire.
    const { data, error } = await supabase
      .from('sites')
      .select('id, slug, name, is_active, is_published, created_at, sales(id, title, status, updated_at)')
      .order('created_at', { ascending: false })
      .order('updated_at', { referencedTable: 'sales', ascending: false })
      .limit(1, { referencedTable: 'sales' });
    setSites(data || []);
    setError(error?.message || null);
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function toggleActive() {
    const site = suspendTarget;
    setSuspendTarget(null);
    const { error } = await supabase.from('sites').update({ is_active: !site.is_active }).eq('id', site.id);
    if (error) setError(error.message);
    else refresh();
  }

  if (loading) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;

  return (
    <Card>
      <SectionHeading>Sites ({sites.length})</SectionHeading>
      <ErrorBox>{error}</ErrorBox>
      {sites.map(site => {
        const lastSale = site.sales?.[0];
        const isNew = now - new Date(site.created_at).getTime() < WEEK_MS;
        return (
          <div key={site.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: `1px dashed ${colors.borderLight}`, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontWeight: 600, fontSize: size.fontMd, color: colors.textDark }}>
                {site.name}
                <span style={{ color: colors.textLight, fontWeight: 400 }}> · {site.slug}</span>
                {isNew && <span style={{ marginLeft: 8, background: colors.gold, color: colors.chalkboard, borderRadius: 10, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>NEW</span>}
              </div>
              <div style={{ fontSize: size.fontXs, color: colors.textMuted }}>
                created {new Date(site.created_at).toLocaleDateString()}
                {lastSale && <> · last sale: {lastSale.title} ({lastSale.status})</>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {!site.is_active && <Badge status="archived">suspended</Badge>}
              <Badge status={site.is_published ? 'open' : 'draft'}>{site.is_published ? 'published' : 'unpublished'}</Badge>
              <Button variant="muted" onClick={() => setSuspendTarget(site)}>
                {site.is_active ? 'Suspend' : 'Reactivate'}
              </Button>
              <Button variant="danger" onClick={() => setDeleteTarget(site)}>Delete</Button>
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={!!suspendTarget}
        title={suspendTarget?.is_active ? 'Suspend site' : 'Reactivate site'}
        body={suspendTarget?.is_active
          ? `Suspend ${suspendTarget?.name}? The storefront disappears immediately; site admins keep read access. Reversible.`
          : `Reactivate ${suspendTarget?.name}? The storefront returns immediately if the site is published.`}
        confirmLabel={suspendTarget?.is_active ? 'Suspend' : 'Reactivate'}
        danger={suspendTarget?.is_active}
        onConfirm={toggleActive}
        onCancel={() => setSuspendTarget(null)}
      />
      <DeleteSiteDialog site={deleteTarget} onDone={() => { setDeleteTarget(null); refresh(); }} onCancel={() => setDeleteTarget(null)} />
    </Card>
  );
}

// Deleting a site cascades every DB row (plants, sales, orders, members).
// High friction on purpose: type the slug to confirm.
function DeleteSiteDialog({ site, onDone, onCancel }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!site) return null;

  async function handleDelete() {
    setBusy(true);
    const { error } = await supabase.from('sites').delete().eq('id', site.id);
    setBusy(false);
    if (error) setError(error.message);
    else { setTyped(''); onDone(); }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.4)', display: 'grid', placeItems: 'center', padding: 24 }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} style={{ background: colors.cardBg, border: `2px solid ${colors.border}`, borderRadius: size.radiusLarge, padding: 20, maxWidth: 460, width: '100%' }}>
        <SectionHeading>Delete {site.name}</SectionHeading>
        <p style={{ color: colors.textMuted, fontSize: size.fontBase }}>
          This permanently deletes the site and everything in it — plants, sales,
          and order history. Uploaded images remain in storage and need manual
          cleanup. This cannot be undone.
        </p>
        <p style={{ color: colors.textMuted, fontSize: size.fontSm }}>
          Type <strong style={{ fontFamily: 'ui-monospace, monospace' }}>{site.slug}</strong> to confirm:
        </p>
        <TextInput value={typed} onChange={e => setTyped(e.target.value)} style={{ marginTop: 0 }} />
        <ErrorBox>{error}</ErrorBox>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
          <Button variant="muted" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} disabled={busy || typed !== site.slug}>
            {busy ? 'Deleting…' : 'Delete forever'}
          </Button>
        </div>
      </div>
    </div>
  );
}
