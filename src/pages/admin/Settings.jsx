import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { useAdminSite } from '../../hooks/useAdminSite';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, TextArea, Button, ErrorBox } from '../../components/admin/ui';

export default function Settings() {
  const { canManage, isOwner } = useOutletContext();
  const { data: siteRow, loading, refresh } = useAdminSite();
  const { refresh: refreshPublicSite } = useSite();
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (siteRow && !form) {
      setForm({
        name: siteRow.name || '',
        tagline: siteRow.tagline || '',
        contact_email: siteRow.contact_email || '',
        contact_phone: siteRow.contact_phone || '',
        about: siteRow.about || '',
      });
    }
  }, [siteRow, form]);

  const set = (k) => (e) => { setForm(f => ({ ...f, [k]: e.target.value })); setSaved(false); };

  async function save(fields) {
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('sites').update(fields).eq('id', siteRow.id);
    setSaving(false);
    if (error) { setError(error.message); return false; }
    await refresh();
    refreshPublicSite();
    return true;
  }

  async function handleSave() {
    if (await save({
      name: form.name.trim(),
      tagline: form.tagline.trim() || null,
      contact_email: form.contact_email.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      about: form.about.trim() || null,
    })) setSaved(true);
  }

  // Publish gating per spec: name, contact email, ToS accepted. (Theme has
  // a platform default; the Stripe-or-display-only choice defaults to
  // order-capture until the payments spec lands.)
  const publishBlockers = siteRow ? [
    !siteRow.name && 'a site name',
    !siteRow.contact_email && 'a contact email',
    !siteRow.terms_accepted_at && 'accepted terms of service',
  ].filter(Boolean) : [];

  if (!canManage) return <Card><p style={{ color: colors.textMuted }}>Read-only access.</p></Card>;
  if (loading || !form) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;

  return (
    <>
      <Card style={{ maxWidth: 560 }}>
        <SectionHeading>Site info</SectionHeading>
        <Field label="Name"><TextInput value={form.name} onChange={set('name')} /></Field>
        <Field label="Tagline"><TextInput value={form.tagline} onChange={set('tagline')} /></Field>
        <Field label="Contact email"><TextInput type="email" value={form.contact_email} onChange={set('contact_email')} /></Field>
        <Field label="Contact phone"><TextInput value={form.contact_phone} onChange={set('contact_phone')} /></Field>
        <Field label="About"><TextArea value={form.about} onChange={set('about')} rows={4} /></Field>
        <ErrorBox>{error}</ErrorBox>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          {saved && <span style={{ color: colors.forest, fontSize: size.fontSm }}>Saved ✓</span>}
        </div>
      </Card>

      {/* Pre-wizard sites (Unity) never went through the signup ToS step. */}
      {!siteRow.terms_accepted_at && (
        <Card style={{ maxWidth: 560 }}>
          <SectionHeading>Terms of service</SectionHeading>
          {isOwner ? (
            <>
              <p style={{ color: colors.textMuted, fontSize: size.fontSm }}>
                Publishing requires accepting the platform terms of service.
              </p>
              <Button onClick={() => save({ terms_accepted_at: new Date().toISOString() })} disabled={saving}>
                Accept terms of service
              </Button>
            </>
          ) : (
            <p style={{ color: colors.textMuted, fontSize: size.fontSm }}>
              The site owner needs to accept the terms of service before publishing.
            </p>
          )}
        </Card>
      )}

      <Card style={{ maxWidth: 560 }}>
        <SectionHeading>Visibility</SectionHeading>
        <p style={{ color: colors.textMuted, fontSize: size.fontSm }}>
          {siteRow.is_published
            ? 'The site is published — buyers can see it.'
            : publishBlockers.length
              ? `Before publishing, set ${publishBlockers.join(' and ')}.`
              : 'The site is unpublished — only members can see it.'}
        </p>
        <Button
          variant={siteRow.is_published ? 'muted' : 'primary'}
          disabled={!siteRow.is_published && publishBlockers.length > 0}
          onClick={() => save({ is_published: !siteRow.is_published })}
        >
          {siteRow.is_published ? 'Unpublish site' : 'Publish site'}
        </Button>
      </Card>

      {/* payment_config is owner-only (DB trigger enforces). */}
      {isOwner && (
        <Card style={{ maxWidth: 560 }}>
          <SectionHeading>Ordering</SectionHeading>
          {['order-capture', 'display-only'].map(mode => {
            const current = (siteRow.payment_config?.mode || 'order-capture');
            return (
              <label key={mode} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', fontSize: size.fontSm, color: colors.textDark, cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="ordering-mode"
                  checked={current === mode}
                  onChange={() => save({ payment_config: { ...(siteRow.payment_config || {}), mode } })}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <strong>{mode === 'order-capture' ? 'Take orders online' : 'Catalog only'}</strong>
                  <br />
                  <span style={{ color: colors.textMuted }}>
                    {mode === 'order-capture'
                      ? 'Buyers place orders through the site; payment is collected at pickup (online payment coming later).'
                      : 'Buyers can browse but not order — no cart or checkout.'}
                  </span>
                </span>
              </label>
            );
          })}
        </Card>
      )}

      <Card style={{ maxWidth: 560 }}>
        <SectionHeading>More settings</SectionHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: size.fontBase }}>
          <Link to="/admin/settings/theme" style={{ color: colors.forest, fontWeight: 600 }}>Theme & appearance →</Link>
          {isOwner && <Link to="/admin/settings/members" style={{ color: colors.forest, fontWeight: 600 }}>Members →</Link>}
        </div>
      </Card>
    </>
  );
}
