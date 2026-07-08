import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { usePlantCategories } from '../../hooks/usePlantCategories';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, TextArea, Select, Button, ErrorBox, ConfirmDialog } from '../../components/admin/ui';

const EMPTY = {
  common_name: '', botanical_name: '', description: '', sun: '', soil: '',
  height: '', color: '', bloom_months: '', category: 'other',
  is_pollinator: false, is_jumbo: false, is_active: true,
};

/** Serves both /admin/plants/new and /admin/plants/:id. */
export default function PlantForm() {
  const { id } = useParams();
  const isNew = !id;
  const { canManage } = useOutletContext();
  const { site } = useSite();
  const categories = usePlantCategories();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteImg, setDeleteImg] = useState(null);

  useEffect(() => {
    if (isNew) return;
    (async () => {
      const { data, error } = await supabase
        .from('plants')
        .select('*, plant_images(id, public_url, storage_path, is_primary, sort_order, license, attribution, source)')
        .eq('id', id)
        .maybeSingle();
      if (error || !data) { setError(error?.message || 'Plant not found'); setLoading(false); return; }
      const { plant_images, ...fields } = data;
      setForm({ ...EMPTY, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v ?? EMPTY[k] ?? ''])) });
      setImages((plant_images || []).sort((a, b) => a.sort_order - b.sort_order));
      setLoading(false);
    })();
  }, [id, isNew]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function handleSave() {
    if (!form.common_name.trim()) { setError('Common name is required.'); return; }
    setSaving(true);
    setError(null);
    const row = {
      common_name: form.common_name.trim(),
      botanical_name: form.botanical_name.trim() || null,
      description: form.description.trim() || null,
      sun: form.sun.trim() || null,
      soil: form.soil.trim() || null,
      height: form.height.trim() || null,
      color: form.color.trim() || null,
      bloom_months: form.bloom_months.trim() || null,
      category: form.category,
      is_pollinator: form.is_pollinator,
      is_jumbo: form.is_jumbo,
      is_active: form.is_active,
    };
    if (isNew) {
      const { data, error } = await supabase.from('plants').insert({ ...row, site_id: site.id }).select('id').single();
      setSaving(false);
      if (error) setError(error.message);
      else navigate(`/admin/plants/${data.id}`, { replace: true });
    } else {
      const { error } = await supabase.from('plants').update(row).eq('id', id);
      setSaving(false);
      if (error) setError(error.message);
      else navigate('/admin/plants');
    }
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    // Storage policy requires the site's slug as the first path segment.
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${site.slug}/plants/${id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('plant-images').upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) { setError(upErr.message); setUploading(false); return; }
    const { data: pub } = supabase.storage.from('plant-images').getPublicUrl(path);
    const { error: insErr } = await supabase.from('plant_images').insert({
      plant_id: id,
      site_id: site.id,
      storage_path: path,
      public_url: pub.publicUrl,
      source: 'user-upload',
      license: 'own',
      is_primary: images.length === 0,
      sort_order: images.length,
    });
    if (insErr) setError(insErr.message);
    else await reloadImages();
    setUploading(false);
  }

  async function reloadImages() {
    const { data } = await supabase.from('plant_images').select('*').eq('plant_id', id).order('sort_order');
    setImages(data || []);
  }

  // Clear-then-set, in that order — the partial unique index forbids two
  // primaries mid-flight. Not atomic from the browser; a mid-failure
  // leaves zero primaries, which "Make primary" recovers from.
  async function makePrimary(imgId) {
    setError(null);
    const current = images.find(i => i.is_primary);
    if (current) {
      const { error } = await supabase.from('plant_images').update({ is_primary: false }).eq('id', current.id);
      if (error) { setError(error.message); return; }
    }
    const { error } = await supabase.from('plant_images').update({ is_primary: true }).eq('id', imgId);
    if (error) setError(error.message);
    await reloadImages();
  }

  async function handleDeleteImage() {
    const img = deleteImg;
    setDeleteImg(null);
    const { error } = await supabase.from('plant_images').delete().eq('id', img.id);
    if (error) { setError(error.message); return; }
    // Library-referenced images share the library's object; only remove
    // bytes for this site's own uploads.
    if (img.source === 'user-upload' && img.storage_path?.startsWith(`${site.slug}/`)) {
      await supabase.storage.from('plant-images').remove([img.storage_path]);
    }
    await reloadImages();
  }

  if (!canManage) return <Card><p style={{ color: colors.textMuted }}>Read-only access.</p></Card>;
  if (loading) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;

  return (
    <Card style={{ maxWidth: 560 }}>
      <SectionHeading>{isNew ? 'Add plant' : form.common_name}</SectionHeading>

      <Field label="Common name"><TextInput value={form.common_name} onChange={set('common_name')} autoFocus={isNew} /></Field>
      <Field label="Botanical name"><TextInput value={form.botanical_name} onChange={set('botanical_name')} /></Field>
      <Field label="Description"><TextArea value={form.description} onChange={set('description')} rows={4} /></Field>
      <Field label="Category">
        <Select value={form.category} onChange={set('category')}>
          {categories.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
        </Select>
      </Field>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Sun (P, S, W)"><TextInput value={form.sun} onChange={set('sun')} /></Field>
        <Field label="Soil (W to D)"><TextInput value={form.soil} onChange={set('soil')} /></Field>
        <Field label="Height"><TextInput value={form.height} onChange={set('height')} /></Field>
        <Field label="Flower color"><TextInput value={form.color} onChange={set('color')} /></Field>
        <Field label="Bloom months (e.g. JJAS)"><TextInput value={form.bloom_months} onChange={set('bloom_months')} /></Field>
      </div>
      <div style={{ display: 'flex', gap: 20, marginBottom: 16, fontSize: size.fontSm, color: colors.textMuted }}>
        <label><input type="checkbox" checked={form.is_pollinator} onChange={set('is_pollinator')} /> Pollinator</label>
        <label><input type="checkbox" checked={form.is_jumbo} onChange={set('is_jumbo')} /> Jumbo</label>
        <label><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Active</label>
      </div>

      {!isNew && (
        <>
          <SectionHeading style={{ fontSize: 22 }}>Images</SectionHeading>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {images.map(img => (
              <div key={img.id} style={{ width: 120 }}>
                <img src={img.public_url} alt="" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 4, border: img.is_primary ? `3px solid ${colors.forest}` : `1px solid ${colors.border}` }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 2 }}>
                  {img.is_primary
                    ? <span style={{ color: colors.forest, fontWeight: 600 }}>primary</span>
                    : <button onClick={() => makePrimary(img.id)} style={{ border: 'none', background: 'none', color: colors.textMuted, cursor: 'pointer', padding: 0, fontSize: 11 }}>make primary</button>}
                  <button onClick={() => setDeleteImg(img)} style={{ border: 'none', background: 'none', color: '#8A3A3A', cursor: 'pointer', padding: 0, fontSize: 11 }}>delete</button>
                </div>
                {img.attribution && <div style={{ fontSize: 10, color: colors.textLight, marginTop: 2 }}>{img.attribution}</div>}
              </div>
            ))}
          </div>
          <label style={{ display: 'inline-block', marginBottom: 16 }}>
            <span style={{ ...size, display: 'inline-block', padding: '10px 16px', border: `1px solid ${colors.border}`, borderRadius: 6, fontSize: size.fontSm, color: colors.textMuted, cursor: 'pointer' }}>
              {uploading ? 'Uploading…' : '+ Upload image'}
            </span>
            <input type="file" accept="image/*" onChange={handleUpload} disabled={uploading} style={{ display: 'none' }} />
          </label>
        </>
      )}

      <ErrorBox>{error}</ErrorBox>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create plant' : 'Save changes'}</Button>
        <Button variant="muted" onClick={() => navigate('/admin/plants')}>Back</Button>
      </div>
      {isNew && (
        <p style={{ color: colors.textLight, fontSize: 13, marginBottom: 0 }}>
          Images can be added after the plant is created.
        </p>
      )}

      <ConfirmDialog
        open={!!deleteImg}
        title="Delete image"
        body="Remove this image from the plant? This can't be undone."
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteImage}
        onCancel={() => setDeleteImg(null)}
      />
    </Card>
  );
}
