import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { useAdminSite } from '../../hooks/useAdminSite';
import { UNITY_THEME, mergeTheme } from '../../lib/theme';
import { THEME_PRESETS } from '../../lib/themePresets';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, Button, ErrorBox } from '../../components/admin/ui';
import { ColorField, SubtextField, FontPicker, PatternPicker, LogoUploader } from '../../components/admin/theme/controls';
import ThemePreview from '../../components/admin/theme/ThemePreview';

export default function SettingsTheme() {
  const { canManage } = useOutletContext();
  const { data: siteRow, loading, refresh } = useAdminSite();
  const { refresh: refreshPublicSite } = useSite();

  if (!canManage) return <Card><p style={{ color: colors.textMuted }}>Read-only access.</p></Card>;
  if (loading || !siteRow) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;
  return <Editor siteRow={siteRow} refreshSite={refresh} refreshPublicSite={refreshPublicSite} />;
}

function Editor({ siteRow, refreshSite, refreshPublicSite }) {
  const savedTheme = useMemo(() => mergeTheme(UNITY_THEME, siteRow.theme || {}), [siteRow.theme]);
  const [draft, setDraft] = useState(savedTheme);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedTheme);

  // Dot-path setter: setPath('colors.header.bg', '#123456')
  function setPath(path, value) {
    setSavedFlash(false);
    setDraft(prev => {
      const next = structuredClone(prev);
      const keys = path.split('.');
      let node = next;
      for (const k of keys.slice(0, -1)) node = node[k];
      node[keys[keys.length - 1]] = value;
      return next;
    });
  }

  // Presets replace the visuals but never a site's own words or logo.
  function applyPreset(preset) {
    setSavedFlash(false);
    setDraft(prev => ({ ...mergeTheme(prev, preset.theme), headerCopy: prev.headerCopy }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('sites').update({ theme: draft }).eq('id', siteRow.id);
    setSaving(false);
    if (error) { setError(error.message); return; }
    await refreshSite();
    refreshPublicSite();
    setSavedFlash(true);
  }

  async function uploadLogo(file) {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const path = `${siteRow.slug}/logo-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('plant-images').upload(path, file, { contentType: file.type });
    if (upErr) return upErr.message;
    const { data: pub } = supabase.storage.from('plant-images').getPublicUrl(path);
    const { error } = await supabase.from('sites').update({ logo_url: pub.publicUrl }).eq('id', siteRow.id);
    return error?.message || null;
  }

  async function removeLogo() {
    const { error } = await supabase.from('sites').update({ logo_url: null }).eq('id', siteRow.id);
    return error?.message || null;
  }

  const c = draft.colors;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 320px', maxWidth: 440, minWidth: 0 }}>
        <Card>
          <SectionHeading>Presets</SectionHeading>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {THEME_PRESETS.map(p => (
              <Button key={p.key} variant="muted" onClick={() => applyPreset(p)}>{p.label}</Button>
            ))}
          </div>
          <p style={{ color: colors.textLight, fontSize: 12, marginBottom: 0 }}>
            Presets change colors, fonts, and shapes — your header text and logo stay.
          </p>
        </Card>

        <Card>
          <SectionHeading>Page</SectionHeading>
          <ColorField label="Background" value={c.bg} onChange={v => setPath('colors.bg', v)} />
          <PatternPicker value={c.bgPattern} surfaceBorder={c.surfaceBorder} onChange={v => setPath('colors.bgPattern', v)} />
        </Card>

        <Card>
          <SectionHeading>Cards & text</SectionHeading>
          <ColorField label="Card background" value={c.surface} onChange={v => setPath('colors.surface', v)} />
          <ColorField label="Card border / shadow" value={c.surfaceBorder} onChange={v => setPath('colors.surfaceBorder', v)} />
          <ColorField label="Text" value={c.ink} onChange={v => setPath('colors.ink', v)} />
          <ColorField label="Muted text" value={c.inkMuted} onChange={v => setPath('colors.inkMuted', v)} />
          <ColorField label="Accent (buttons, prices)" value={c.accent} onChange={v => setPath('colors.accent', v)} />
          <ColorField label="Text on accent" value={c.accentContrast} onChange={v => setPath('colors.accentContrast', v)} />
          <ColorField label="Highlight" value={c.gold} onChange={v => setPath('colors.gold', v)} />
        </Card>

        <Card>
          <SectionHeading>Header</SectionHeading>
          <ColorField label="Background" value={c.header.bg} onChange={v => setPath('colors.header.bg', v)} />
          <ColorField label="Heading text" value={c.header.text} onChange={v => setPath('colors.header.text', v)} />
          <SubtextField label="Subheading" value={c.header.subtext} onChange={v => setPath('colors.header.subtext', v)} />
          <ColorField label="Accent" value={c.header.accent} onChange={v => setPath('colors.header.accent', v)} />
        </Card>

        <Card>
          <SectionHeading>Fonts</SectionHeading>
          <FontPicker label="Display (headings)" category="display" value={draft.fonts.display} onChange={v => setPath('fonts.display', v)} />
          <FontPicker
            label="Body"
            category="body"
            value={draft.fonts.body}
            onChange={v => { setPath('fonts.body', v); setPath('fonts.mono', v); }}
          />
        </Card>

        <Card>
          <SectionHeading>Header copy</SectionHeading>
          <Field label="Kicker (small line above the title)">
            <TextInput value={draft.headerCopy.kicker} onChange={e => setPath('headerCopy.kicker', e.target.value)} />
          </Field>
          <Field label="Heading">
            <TextInput value={draft.headerCopy.heading} onChange={e => setPath('headerCopy.heading', e.target.value)} />
          </Field>
          <Field label="Subheading">
            <TextInput value={draft.headerCopy.subheading} onChange={e => setPath('headerCopy.subheading', e.target.value)} />
          </Field>
        </Card>

        <Card>
          <SectionHeading>Logo</SectionHeading>
          <LogoUploader
            site={siteRow}
            uploadLogo={uploadLogo}
            removeLogo={removeLogo}
            onUploaded={() => { refreshSite(); refreshPublicSite(); }}
            onRemoved={() => { refreshSite(); refreshPublicSite(); }}
          />
        </Card>
      </div>

      <div style={{ flex: '2 1 400px', minWidth: 0, position: 'sticky', top: 16 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, minHeight: 42 }}>
          {dirty && (
            <>
              <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save theme'}</Button>
              <Button variant="muted" onClick={() => setDraft(savedTheme)} disabled={saving}>Discard changes</Button>
            </>
          )}
          {!dirty && savedFlash && <span style={{ color: colors.forest, fontSize: size.fontSm }}>Theme saved ✓ — the storefront uses it on next load.</span>}
          {!dirty && !savedFlash && <span style={{ color: colors.textLight, fontSize: size.fontSm }}>Live preview — changes apply as you type.</span>}
        </div>
        <ErrorBox>{error}</ErrorBox>
        <ThemePreview theme={draft} />
      </div>
    </div>
  );
}
