import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { useSales } from '../../hooks/useSales';
import { colors } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, TextArea, Select, Button, ErrorBox } from '../../components/admin/ui';

// Datetime-local inputs ↔ ISO. Drafts may leave every date empty.
function toIso(local) {
  return local ? new Date(local).toISOString() : null;
}

export default function SaleNew() {
  const { site } = useSite();
  const { data: priorSales } = useSales();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '', description: '', opens: '', closes: '', pickupAt: '',
    estimate: '', pickupLocation: '', growerName: '',
  });
  const [cloneFrom, setCloneFrom] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function handleCreate() {
    if (!form.title.trim()) { setError('Title is required.'); return; }
    setSaving(true);
    setError(null);

    // Sales are always created as drafts (dates optional); opening happens
    // from the detail page once the preflight passes.
    const { data: sale, error: insErr } = await supabase
      .from('sales')
      .insert({
        site_id: site.id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: 'draft',
        order_opens_at: toIso(form.opens),
        order_closes_at: toIso(form.closes),
        pickup_estimate: form.estimate.trim() || null,
        sale_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        pickup_at: toIso(form.pickupAt),
        pickup_location: form.pickupLocation.trim() || null,
        grower_name: form.growerName.trim() || null,
      })
      .select()
      .single();
    if (insErr) { setError(insErr.message); setSaving(false); return; }

    // "Clone from previous" copies the plant list with prices and stock
    // limits (the repeat-sale shortcut); dates were reset above.
    if (cloneFrom) {
      const { data: prior, error: readErr } = await supabase
        .from('sale_plants')
        .select('plant_id, price_cents, stock_limit, is_available, sort_order')
        .eq('sale_id', cloneFrom);
      if (readErr) { setError(`Sale created, but cloning failed: ${readErr.message}`); setSaving(false); return; }
      if (prior?.length) {
        const { error: cloneErr } = await supabase.from('sale_plants').insert(
          prior.map(sp => ({ ...sp, sale_id: sale.id, site_id: site.id }))
        );
        if (cloneErr) { setError(`Sale created, but cloning failed: ${cloneErr.message}`); setSaving(false); return; }
      }
    }

    navigate(`/admin/sales/${sale.id}`);
  }

  return (
    <Card style={{ maxWidth: 560 }}>
      <SectionHeading>New sale</SectionHeading>

      <Field label="Title">
        <TextInput value={form.title} onChange={set('title')} placeholder="Spring 2027 Native Plant Sale" autoFocus />
      </Field>
      <Field label="Description (optional)">
        <TextArea value={form.description} onChange={set('description')} />
      </Field>
      <Field label="Ordering opens (optional for drafts)">
        <TextInput type="datetime-local" value={form.opens} onChange={set('opens')} />
      </Field>
      <Field label="Ordering closes">
        <TextInput type="datetime-local" value={form.closes} onChange={set('closes')} />
      </Field>
      <Field label="Tentative pickup window">
        <TextInput value={form.estimate} placeholder="June 2027" onChange={set('estimate')} />
      </Field>
      <Field label="Confirmed pickup start (replaces estimate)">
        <TextInput type="datetime-local" value={form.pickupAt} onChange={set('pickupAt')} />
      </Field>
      <Field label="Pickup location">
        <TextInput value={form.pickupLocation} onChange={set('pickupLocation')} placeholder="Church parking lot…" />
      </Field>
      <Field label="Grower (optional)">
        <TextInput value={form.growerName} onChange={set('growerName')} />
      </Field>

      {priorSales.length > 0 && (
        <Field label="Clone plants & prices from a previous sale (optional)">
          <Select value={cloneFrom} onChange={(e) => setCloneFrom(e.target.value)}>
            <option value="">Start empty</option>
            {priorSales.map(s => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </Select>
        </Field>
      )}

      <ErrorBox>{error}</ErrorBox>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={handleCreate} disabled={saving}>{saving ? 'Creating…' : 'Create draft sale'}</Button>
        <Button variant="muted" onClick={() => navigate('/admin/sales')}>Cancel</Button>
      </div>
      <p style={{ color: colors.textLight, fontSize: 13, marginBottom: 0 }}>
        New sales start as drafts — invisible to buyers until you open them.
      </p>
    </Card>
  );
}
