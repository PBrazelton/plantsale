import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { usePlantCategories } from '../../hooks/usePlantCategories';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, TextArea, Select, Button, ErrorBox, ConfirmDialog, Badge } from '../../components/admin/ui';

const EMPTY = {
  canonical_key: '', common_name: '', botanical_name: '', family: '',
  description: '', sun: '', soil: '', height: '', color: '', bloom_months: '',
  category: 'other', is_pollinator_plant: false, native_regions: '',
  source: '', source_url: '', review_status: 'pending',
};

const LICENSES = ['PD', 'CC0', 'CC-BY', 'CC-BY-SA'];
const UPLOAD_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Platform-admin library editor — /platform-admin/library/new and /:id. */
export default function PlantLibraryForm() {
  const { id } = useParams();
  const isNew = !id;
  const categories = usePlantCategories();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteImg, setDeleteImg] = useState(null);

  useEffect(() => {
    if (isNew) return;
    (async () => {
      const { data, error } = await supabase
        .from('plant_library')
        .select('*, library_images(*)')
        .eq('id', id)
        .maybeSingle();
      if (error || !data) { setError(error?.message || 'Not found'); setLoading(false); return; }
      const { library_images, ...fields } = data;
      setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v ?? EMPTY[k] ?? ''])),
        native_regions: (fields.native_regions || []).join(', '),
      });
      setImages((library_images || []).sort((a, b) => a.sort_order - b.sort_order));
      setLoading(false);
    })();
  }, [id, isNew]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  function toRow(overrides = {}) {
    return {
      canonical_key: form.canonical_key.trim() || null,
      common_name: form.common_name.trim(),
      botanical_name: form.botanical_name.trim() || null,
      family: form.family.trim() || null,
      description: form.description.trim() || null,
      sun: form.sun.trim() || null,
      soil: form.soil.trim() || null,
      height: form.height.trim() || null,
      color: form.color.trim() || null,
      bloom_months: form.bloom_months.trim() || null,
      category: form.category,
      is_pollinator_plant: form.is_pollinator_plant,
      native_regions: form.native_regions.split(',').map(s => s.trim()).filter(Boolean),
      source: form.source.trim() || null,
      source_url: form.source_url.trim() || null,
      review_status: form.review_status,
      ...overrides,
    };
  }

  async function save(overrides = {}) {
    if (!form.common_name.trim()) { setError('Common name is required.'); return false; }
    setSaving(true);
    setError(null);
    let ok;
    if (isNew) {
      const { data, error } = await supabase.from('plant_library').insert(toRow(overrides)).select('id').single();
      ok = !error;
      if (error) setError(error.message);
      else navigate(`/platform-admin/library/${data.id}`, { replace: true });
    } else {
      const { error } = await supabase.from('plant_library').update(toRow(overrides)).eq('id', id);
      ok = !error;
      if (error) setError(error.message);
      else if (overrides.review_status) setForm(f => ({ ...f, review_status: overrides.review_status }));
    }
    setSaving(false);
    return ok;
  }

  async function reloadImages() {
    const { data } = await supabase.from('library_images').select('*').eq('plant_library_id', id).order('sort_order');
    setImages(data || []);
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Extension from MIME, never the filename; bucket's 10MB is the backstop.
    const ext = UPLOAD_TYPES[file.type];
    if (!ext) { setError('Use a JPEG, PNG, or WebP image.'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('Image is over 10MB.'); return; }
    setError(null);
    const path = `plants/${id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('library-images').upload(path, file, { contentType: file.type });
    if (upErr) { setError(upErr.message); return; }
    const { data: pub } = supabase.storage.from('library-images').getPublicUrl(path);
    const { error: insErr } = await supabase.from('library_images').insert({
      plant_library_id: id,
      storage_path: path,
      public_url: pub.publicUrl,
      license: 'CC0',          // safe default; curator sets the real one below
      attribution: null,
      is_default: images.length === 0,
      sort_order: images.length,
    });
    if (insErr) {
      setError(insErr.message);
      // Don't orphan the uploaded object when the row insert fails.
      await supabase.storage.from('library-images').remove([path]);
    } else {
      reloadImages();
    }
  }

  async function updateImage(imgId, fields) {
    // Trim-validate attribution for CC-BY / CC-BY-SA (DB CHECK is backstop).
    const img = images.find(i => i.id === imgId);
    const next = { ...img, ...fields };
    if (['CC-BY', 'CC-BY-SA'].includes(next.license) && !(next.attribution || '').trim()) {
      setError(`${next.license} requires attribution text.`);
      return;
    }
    setError(null);
    const { error } = await supabase.from('library_images').update(fields).eq('id', imgId);
    if (error) setError(error.message);
    else reloadImages();
  }

  async function makeDefault(imgId) {
    // Clear-then-set — the partial unique index forbids two defaults.
    const current = images.find(i => i.is_default);
    if (current) {
      const { error } = await supabase.from('library_images').update({ is_default: false }).eq('id', current.id);
      if (error) { setError(error.message); return; }
    }
    const { error } = await supabase.from('library_images').update({ is_default: true }).eq('id', imgId);
    if (error) setError(error.message);
    reloadImages();
  }

  async function handleDeleteImage() {
    const img = deleteImg;
    setDeleteImg(null);
    // The row always goes (URL-only ingest rows must stay curatable);
    // bytes only when we own the object.
    const { error } = await supabase.from('library_images').delete().eq('id', img.id);
    if (error) { setError(error.message); return; }
    if (img.storage_path) {
      await supabase.storage.from('library-images').remove([img.storage_path]);
    }
    reloadImages();
  }

  if (loading) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;

  return (
    <Card style={{ maxWidth: 620 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>{isNew ? 'Add library plant' : form.common_name}</SectionHeading>
        {!isNew && <Badge status={form.review_status === 'approved' ? 'open' : form.review_status === 'pending' ? 'preview' : 'archived'}>{form.review_status}</Badge>}
      </div>

      <Field label="Common name"><TextInput value={form.common_name} onChange={set('common_name')} autoFocus={isNew} /></Field>
      <Field label="Botanical name"><TextInput value={form.botanical_name} onChange={set('botanical_name')} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Canonical key (slug)"><TextInput value={form.canonical_key} onChange={set('canonical_key')} placeholder="agastache-foeniculum" /></Field>
        <Field label="Family"><TextInput value={form.family} onChange={set('family')} /></Field>
      </div>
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
        <Field label="Bloom months (JJAS)"><TextInput value={form.bloom_months} onChange={set('bloom_months')} /></Field>
        <Field label="Native regions (comma-sep)"><TextInput value={form.native_regions} onChange={set('native_regions')} /></Field>
        <Field label="Source"><TextInput value={form.source} onChange={set('source')} /></Field>
        <Field label="Source URL"><TextInput value={form.source_url} onChange={set('source_url')} /></Field>
      </div>
      <label style={{ display: 'block', fontSize: size.fontSm, color: colors.textMuted, marginBottom: 16 }}>
        <input type="checkbox" checked={form.is_pollinator_plant} onChange={set('is_pollinator_plant')} /> Pollinator plant
      </label>

      {!isNew && (
        <>
          <SectionHeading style={{ fontSize: 22 }}>Images</SectionHeading>
          {images.map(img => (
            <div key={img.id} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: `1px dashed ${colors.borderLight}` }}>
              <img src={img.public_url} alt="" style={{ width: 110, height: 82, objectFit: 'cover', borderRadius: 4, border: img.is_default ? `3px solid ${colors.forest}` : `1px solid ${colors.border}`, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <select
                    value={img.license}
                    onChange={e => updateImage(img.id, { license: e.target.value })}
                    style={{ padding: '5px 8px', border: `1px solid ${colors.border}`, borderRadius: 4, fontSize: 13 }}
                  >
                    {LICENSES.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                  {img.is_default
                    ? <span style={{ color: colors.forest, fontSize: 12, fontWeight: 600 }}>default</span>
                    : <button onClick={() => makeDefault(img.id)} style={linkBtn}>make default</button>}
                  <button onClick={() => setDeleteImg(img)} style={{ ...linkBtn, color: '#8A3A3A' }}>delete</button>
                </div>
                <input
                  defaultValue={img.attribution || ''}
                  placeholder="Attribution (required for CC-BY / CC-BY-SA)"
                  onBlur={e => {
                    const v = e.target.value.trim() || null;
                    if (v !== (img.attribution || null)) updateImage(img.id, { attribution: v });
                  }}
                  style={{ width: '100%', padding: '6px 8px', border: `1px solid ${colors.border}`, borderRadius: 4, fontSize: 13, boxSizing: 'border-box' }}
                />
              </div>
            </div>
          ))}
          <label style={{ display: 'inline-block', margin: '12px 0 16px' }}>
            <span style={{ display: 'inline-block', padding: '10px 16px', border: `1px solid ${colors.border}`, borderRadius: 6, fontSize: size.fontSm, color: colors.textMuted, cursor: 'pointer' }}>
              + Upload image
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} style={{ display: 'none' }} />
          </label>
        </>
      )}

      <ErrorBox>{error}</ErrorBox>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button onClick={() => save()} disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create' : 'Save'}</Button>
        {!isNew && form.review_status !== 'approved' && (
          <Button onClick={() => save({ review_status: 'approved' })} disabled={saving}>
            Save & approve
          </Button>
        )}
        {!isNew && form.review_status !== 'rejected' && (
          <Button variant="danger" onClick={() => save({ review_status: 'rejected' })} disabled={saving}>
            Reject
          </Button>
        )}
        <Button variant="muted" onClick={() => navigate('/platform-admin/library')}>Back</Button>
      </div>
      {!isNew && form.review_status !== 'approved' && (
        <p style={{ color: colors.textLight, fontSize: 12, marginBottom: 0 }}>
          Approving makes this plant visible to every site's import search.
        </p>
      )}

      <ConfirmDialog
        open={!!deleteImg}
        title="Delete image"
        body="Remove this image from the library? Site catalogs that imported it keep their copy of the URL."
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteImage}
        onCancel={() => setDeleteImg(null)}
      />
    </Card>
  );
}

const linkBtn = {
  border: 'none', background: 'none', cursor: 'pointer',
  fontSize: 12, color: colors.textMuted, padding: 0,
};
