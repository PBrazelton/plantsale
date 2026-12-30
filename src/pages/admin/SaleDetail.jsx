import SaleRefunds from './SaleRefunds';
import { ORDER_FILTERS, filterOrders } from '../../lib/orderFilter';
import { pickupText } from '../../lib/sale';
import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useSale, ALLOWED_TRANSITIONS } from '../../hooks/useSale';
import { useSales } from '../../hooks/useSales';
import { useAdminSite } from '../../hooks/useAdminSite';
import { useSitePlants } from '../../hooks/useSitePlants';
import { useOrders } from '../../hooks/useOrders';
import { fonts, colors, size, btnReset } from '../../lib/tokens';
import { Card, SectionHeading, Badge, Button, ErrorBox, ConfirmDialog, Field, TextInput, TextArea, Select } from '../../components/admin/ui';
import OrderList from '../../components/admin/OrderList';
import SaleExports from './SaleExports';

// Plain-language labels + confirmation copy per transition target.
const TRANSITION_COPY = {
  preview: { label: 'Open on schedule', body: 'The catalog becomes browsable with a "sale opens" banner. Ordering starts automatically at the scheduled open time.' },
  open: { label: 'Open now', body: 'Buyers can order immediately.' },
  closed: { label: 'Close sale', body: 'Ordering stops. Buyers see the pickup information.' },
  fulfilling: { label: 'Mark as fulfilling', body: 'Use after placing the grower order. Pickup info stays prominent.' },
  fulfilled: { label: 'Mark fulfilled', body: 'Use after pickup day. The storefront returns to "no current sale". Archives automatically in 60 days.' },
  draft: { label: 'Back to draft', body: 'Hides the sale from buyers again.' },
  archived: { label: 'Archive', body: 'Hides the sale everywhere. This is terminal — an archived sale cannot be reopened.', danger: true },
};

export default function SaleDetail() {
  const { id } = useParams();
  const { role, canManage, canSeePII } = useOutletContext();
  const { sale, salePlants, loading, error, refresh, transition, updateSale, addPlants, updateSalePlant, removeSalePlant } = useSale(id);
  const { data: allSales } = useSales();
  const { data: site } = useAdminSite();
  const [tab, setTab] = useState('plants');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const navigate = useNavigate();

  const availableCount = salePlants.filter(sp => sp.is_available).length;
  const otherVisible = allSales.find(s => s.id !== id && ['preview', 'open'].includes(s.status));

  // Preflight mirrors the DB gates (schedule CHECK, one-visible-sale
  // partial index, spec's ≥3-plants/publish rules) so failures are
  // explained before the DB rejects them.
  function preflight(target) {
    if (!['preview', 'open'].includes(target)) return null;
    const problems = [];
    if (!sale.order_opens_at || !sale.order_closes_at || (!sale.pickup_at && !sale.pickup_estimate) || !sale.pickup_location) {
      problems.push('set ordering dates, pickup location and an estimate or exact pickup time (Details tab)');
    }
    if (availableCount < 3) problems.push(`add at least 3 available plants (currently ${availableCount})`);
    if (!site?.is_published) problems.push('publish the site (Settings)');
    if (otherVisible) problems.push(`close "${otherVisible.title}" first — only one sale can be open or in preview at a time`);
    return problems.length ? `Before ${target === 'open' ? 'opening' : 'scheduling'} this sale: ${problems.join('; ')}.` : null;
  }

  async function runTransition() {
    setBusy(true);
    setActionError(null);
    const { error } = await transition(confirmTarget);
    setBusy(false);
    setConfirmTarget(null);
    if (error) setActionError(error.message);
  }

  if (loading) return <Card><p style={{ color: colors.textMuted }}>Loading…</p></Card>;
  if (error || !sale) return <Card><ErrorBox>{error?.message || 'Sale not found.'}</ErrorBox></Card>;

  const targets = ALLOWED_TRANSITIONS[sale.status] || [];

  return (
    <>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <button onClick={() => navigate('/admin/sales')} style={{ ...btnReset, background: 'none', color: colors.textLight, fontSize: size.fontSm, padding: 0, marginBottom: 4 }}>
              ← All sales
            </button>
            <div style={{ fontFamily: fonts.display, fontSize: 34, color: colors.textDark }}>{sale.title}</div>
          </div>
          <Badge status={sale.status} />
        </div>

        {canManage && targets.length > 0 && (
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {targets.map(target => {
              const copy = TRANSITION_COPY[target];
              return (
                <Button
                  key={target}
                  variant={copy.danger ? 'danger' : target === 'open' || target === 'preview' ? 'primary' : 'muted'}
                  onClick={() => {
                    const blocked = preflight(target);
                    if (blocked) setActionError(blocked);
                    else { setActionError(null); setConfirmTarget(target); }
                  }}
                >
                  {copy.label}
                </Button>
              );
            })}
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          <ErrorBox>{actionError}</ErrorBox>
        </div>
      </Card>

      {/* Exports are owner/admin-only per the capability matrix. */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 16 }}>
        {['plants', 'orders', ...(canManage ? ['refunds', 'exports'] : []), 'details'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              ...btnReset,
              padding: '8px 16px',
              borderRadius: size.radius,
              fontSize: size.fontSm,
              fontWeight: 600,
              textTransform: 'capitalize',
              background: tab === t ? colors.forest : 'transparent',
              color: tab === t ? colors.textCream : colors.textMuted,
              border: tab === t ? 'none' : `1px solid ${colors.border}`,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'plants' && (
        <PlantsTab
          sale={sale}
          salePlants={salePlants}
          canManage={canManage}
          addPlants={addPlants}
          updateSalePlant={updateSalePlant}
          removeSalePlant={removeSalePlant}
        />
      )}
      {tab === 'orders' && <OrdersTab role={role} saleId={id} canSeePII={canSeePII} canManage={canManage} />}
      {tab === 'refunds' && canManage && <SaleRefunds key={sale.id} sale={sale} role={role} refreshSale={refresh} />}
      {tab === 'exports' && canManage && <SaleExports sale={sale} role={role} />}
      {tab === 'details' && <DetailsTab sale={sale} canManage={canManage} updateSale={updateSale} />}

      <ConfirmDialog
        open={!!confirmTarget}
        title={confirmTarget ? TRANSITION_COPY[confirmTarget].label : ''}
        body={confirmTarget ? TRANSITION_COPY[confirmTarget].body : ''}
        confirmLabel={confirmTarget ? TRANSITION_COPY[confirmTarget].label : ''}
        danger={confirmTarget ? TRANSITION_COPY[confirmTarget].danger : false}
        busy={busy}
        onConfirm={runTransition}
        onCancel={() => setConfirmTarget(null)}
      />
    </>
  );
}

// ---- Plants tab ------------------------------------------------------

function PlantsTab({ sale, salePlants, canManage, addPlants, updateSalePlant, removeSalePlant }) {
  const { data: sitePlants } = useSitePlants();
  const [showPicker, setShowPicker] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [err, setErr] = useState(null);
  const saleHasOrders = ['open', 'closed', 'fulfilling', 'fulfilled'].includes(sale.status);

  const inSale = new Set(salePlants.map(sp => sp.plant_id));
  const addable = sitePlants.filter(p => !inSale.has(p.id) && p.is_active);

  async function handleRemove() {
    const { error } = await removeSalePlant(removeTarget.id);
    setRemoveTarget(null);
    if (error) setErr(error.message);
  }

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>Plants in this sale ({salePlants.length})</SectionHeading>
        {canManage && addable.length > 0 && (
          <Button variant="muted" onClick={() => setShowPicker(v => !v)}>
            {showPicker ? 'Done adding' : 'Add plants'}
          </Button>
        )}
      </div>
      <ErrorBox>{err}</ErrorBox>

      {showPicker && (
        <AddPlantsPicker addable={addable} onAdd={async (rows) => {
          const { error } = await addPlants(rows);
          if (error) setErr(error.message);
        }} />
      )}

      {salePlants.length === 0 ? (
        <p style={{ color: colors.textMuted }}>No plants yet. Add some from the site catalog{addable.length === 0 ? ' — the catalog is empty, add plants under the Plants tab first' : ''}.</p>
      ) : (
        salePlants.map(sp => (
          <SalePlantRow
            key={sp.id}
            sp={sp}
            canManage={canManage}
            onUpdate={(fields) => updateSalePlant(sp.id, fields).then(({ error }) => error && setErr(error.message))}
            onRemove={() => setRemoveTarget(sp)}
          />
        ))
      )}

      <ConfirmDialog
        open={!!removeTarget}
        title="Remove plant from sale"
        body={
          saleHasOrders
            ? `Remove ${removeTarget?.plant?.common_name}? Existing order lines keep their name and price snapshots, but the link to this sale item is cleared.`
            : `Remove ${removeTarget?.plant?.common_name} from this sale?`
        }
        confirmLabel="Remove"
        danger
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </Card>
  );
}

function SalePlantRow({ sp, canManage, onUpdate, onRemove }) {
  const [price, setPrice] = useState((sp.price_cents / 100).toFixed(2));
  const [stock, setStock] = useState(sp.stock_limit ?? '');
  const img = sp.plant?.plant_images?.find(i => i.is_primary) || sp.plant?.plant_images?.[0];

  function commitPrice() {
    const cents = Math.round(parseFloat(price) * 100);
    if (!Number.isFinite(cents) || cents <= 0) { setPrice((sp.price_cents / 100).toFixed(2)); return; }
    if (cents !== sp.price_cents) onUpdate({ price_cents: cents });
  }

  function commitStock() {
    const v = stock === '' ? null : parseInt(stock, 10);
    if (v !== null && (!Number.isFinite(v) || v <= 0)) { setStock(sp.stock_limit ?? ''); return; }
    if (v !== sp.stock_limit) onUpdate({ stock_limit: v });
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px dashed ${colors.borderLight}` }}>
      <div style={{ width: 44, height: 44, borderRadius: 4, overflow: 'hidden', background: colors.tagBg, flexShrink: 0 }}>
        {img && <img src={img.public_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      </div>
      <div style={{ flex: 1, minWidth: 140 }}>
        <div style={{ fontWeight: 600, fontSize: size.fontSm, color: colors.textDark }}>
          {sp.plant?.is_jumbo && 'JUMBO '}{sp.plant?.common_name}
        </div>
        <div style={{ fontSize: size.fontXs, color: colors.textLight, fontStyle: 'italic' }}>{sp.plant?.botanical_name}</div>
      </div>
      {canManage ? (
        <>
          <label style={{ fontSize: size.fontXs, color: colors.textLight }}>
            $<input
              value={price}
              onChange={e => setPrice(e.target.value)}
              onBlur={commitPrice}
              style={{ width: 64, padding: '8px', marginLeft: 2, border: `1px solid ${colors.border}`, borderRadius: 4, fontFamily: fonts.body }}
            />
          </label>
          <label style={{ fontSize: size.fontXs, color: colors.textLight }}>
            stock <input
              value={stock}
              onChange={e => setStock(e.target.value)}
              onBlur={commitStock}
              placeholder="∞"
              style={{ width: 52, padding: '8px', marginLeft: 2, border: `1px solid ${colors.border}`, borderRadius: 4, fontFamily: fonts.body }}
            />
          </label>
          <label style={{ fontSize: size.fontXs, color: colors.textLight, display: 'flex', alignItems: 'center', gap: 4 }}>
            <input type="checkbox" checked={sp.is_available} onChange={e => onUpdate({ is_available: e.target.checked })} />
            available
          </label>
          <button onClick={onRemove} style={{ ...btnReset, background: 'none', color: colors.textLight, fontSize: 18, padding: '4px 8px' }} title="Remove from sale">×</button>
        </>
      ) : (
        <div style={{ fontSize: size.fontSm, color: colors.textMuted }}>
          ${(sp.price_cents / 100).toFixed(2)} · {sp.stock_limit ?? 'unlimited'} · {sp.is_available ? 'available' : 'hidden'}
        </div>
      )}
    </div>
  );
}

function AddPlantsPicker({ addable, onAdd }) {
  const [selected, setSelected] = useState(new Set());
  const [defaultPrice, setDefaultPrice] = useState('2.25');
  const [filter, setFilter] = useState('');
  const [adding, setAdding] = useState(false);

  const shown = useMemo(() => {
    const f = filter.toLowerCase();
    return f ? addable.filter(p => p.common_name.toLowerCase().includes(f) || (p.botanical_name || '').toLowerCase().includes(f)) : addable;
  }, [addable, filter]);

  function toggle(id) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handleAdd() {
    const cents = Math.round(parseFloat(defaultPrice) * 100);
    if (!Number.isFinite(cents) || cents <= 0) return;
    setAdding(true);
    await onAdd([...selected].map((plantId, i) => ({
      plant_id: plantId,
      price_cents: cents,
      stock_limit: null,
      is_available: true,
      sort_order: addable.findIndex(p => p.id === plantId) * 10 + i,
    })));
    setSelected(new Set());
    setAdding(false);
  }

  return (
    <div style={{ background: colors.tagBg, borderRadius: size.radius, padding: 14, marginBottom: 14 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextInput placeholder="Filter catalog…" value={filter} onChange={e => setFilter(e.target.value)} style={{ marginTop: 0, flex: 1, minWidth: 160, padding: '8px 12px' }} />
        <label style={{ fontSize: size.fontXs, color: colors.textMuted }}>
          price $<input value={defaultPrice} onChange={e => setDefaultPrice(e.target.value)} style={{ width: 56, padding: 8, marginLeft: 2, border: `1px solid ${colors.border}`, borderRadius: 4, fontFamily: fonts.body }} />
        </label>
        <Button onClick={handleAdd} disabled={selected.size === 0 || adding}>
          {adding ? 'Adding…' : `Add ${selected.size || ''}`}
        </Button>
      </div>
      <div style={{ maxHeight: 240, overflowY: 'auto' }}>
        {shown.map(p => (
          <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', fontSize: size.fontSm, color: colors.textDark, cursor: 'pointer' }}>
            <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
            {p.is_jumbo && 'JUMBO '}{p.common_name}
            <span style={{ color: colors.textLight, fontStyle: 'italic', fontSize: size.fontXs }}>{p.botanical_name}</span>
          </label>
        ))}
        {shown.length === 0 && <p style={{ color: colors.textMuted, fontSize: size.fontSm }}>Nothing matches.</p>}
      </div>
    </div>
  );
}

// ---- Orders tab ------------------------------------------------------

function OrdersTab({ role, saleId, canSeePII, canManage }) {
  const { data: orders, loading, refresh, error } = useOrders({ role, saleId });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const shown = useMemo(() => filterOrders(orders, { search, status }), [orders, search, status]);
  const filtering = search.trim() !== '' || status !== 'all';
  return (
    <Card>
      <SectionHeading>Orders ({orders.length})</SectionHeading>
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {orders.length > 0 && <>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <TextInput type="search" aria-label="Search orders" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={canSeePII ? 'Name, label, email, phone, order # or plant' : 'Order # or plant'}
            style={{ flex: '3 1 240px', width: 'auto', minWidth: 0, minHeight: size.touchMin }} />
          <Select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}
            style={{ flex: '1 1 180px', width: 'auto', minHeight: size.touchMin }}>
            {ORDER_FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
        <p role="status" style={{ color: colors.textMuted, fontSize: size.fontBase }}>
          {filtering && <>Showing {shown.length} of {orders.length}</>}
        </p>
      </>}
      <OrderList orders={shown} loading={loading} canSeePII={canSeePII} canManage={canManage} onChanged={refresh}
        emptyText={filtering ? 'No orders match. Try a different search or status.' : 'No orders for this sale yet.'} />
    </Card>
  );
}

// ---- Details tab -----------------------------------------------------

function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function DetailsTab({ sale, canManage, updateSale }) {
  const [form, setForm] = useState({
    regular_min: sale.regular_min, jumbo_min: sale.jumbo_min,
    regular_pack: sale.regular_pack, jumbo_pack: sale.jumbo_pack,
    checkout_mode: sale.checkout_mode,
    title: sale.title,
    description: sale.description || '',
    opens: toLocalInput(sale.order_opens_at),
    closes: toLocalInput(sale.order_closes_at),
    tax: sale.tax_percent ?? 0, service: sale.service_percent ?? 0,
    estimate: sale.pickup_estimate || '',
    pickupEnd: toLocalInput(sale.pickup_end_at),
    pickupAt: toLocalInput(sale.pickup_at),
    pickupLocation: sale.pickup_location || '',
    pickupInfo: sale.pickup_info || '',
    growerName: sale.grower_name || '',
    growerNotes: sale.grower_notes || '',
  });
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const isDraft = sale.status === 'draft';

  const set = (k) => (e) => { setForm(f => ({ ...f, [k]: e.target.value })); setSaved(false); };

  async function handleSave() {
    setSaving(true);
    setError(null);
    if ([form.tax, form.service].some(rate => !/^\d+(\.\d{1,3})?$/.test(rate) || Number(rate)>100)) {
      setError('Use percentages from 0 to 100 with at most three decimal places.');
      setSaving(false);
      return;
    }
    if (form.pickupEnd && (!form.pickupAt || form.pickupEnd <= form.pickupAt)) {
      setError('Choose a pickup end after the start time.');
      setSaving(false);
      return;
    }
    if (!isDraft && (!form.opens || !form.closes || (!form.pickupAt && !form.estimate.trim()) || !form.pickupLocation.trim())) {
      setError('Enter ordering dates, a pickup location and either a tentative window or a confirmed start.');
      setSaving(false);
      return;
    }
    const { error } = await updateSale({
      regular_min: Number(form.regular_min), jumbo_min: Number(form.jumbo_min),
      regular_pack: Number(form.regular_pack), jumbo_pack: Number(form.jumbo_pack),
      checkout_mode: form.checkout_mode,
      title: form.title.trim(),
      description: form.description.trim() || null,
      order_opens_at: form.opens ? new Date(form.opens).toISOString() : null,
      order_closes_at: form.closes ? new Date(form.closes).toISOString() : null,
      tax_percent: Number(form.tax), service_percent: Number(form.service),
      sale_timezone: sale.sale_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      pickup_estimate: form.estimate.trim() || null,
      pickup_end_at: form.pickupEnd ? new Date(form.pickupEnd).toISOString() : null,
      pickup_at: form.pickupAt ? new Date(form.pickupAt).toISOString() : null,
      pickup_location: form.pickupLocation.trim() || null,
      pickup_info: form.pickupInfo.trim() || null,
      grower_name: form.growerName.trim() || null,
      grower_notes: form.growerNotes.trim() || null,
    });
    setSaving(false);
    if (error) setError(error.message);
    else setSaved(true);
  }

  if (!canManage) {
    return (
      <Card>
        <SectionHeading>Details</SectionHeading>
        <p style={{ color: colors.textMuted }}>
          {sale.order_opens_at ? `Orders ${new Date(sale.order_opens_at).toLocaleString()} – ${new Date(sale.order_closes_at).toLocaleString()}. ` : 'No dates set. '}
          {pickupText(sale)}
        </p>
      </Card>
    );
  }

  return (
    <Card style={{ maxWidth: 560 }}>
      <SectionHeading>Details</SectionHeading>
      <Field label="Title"><TextInput value={form.title} onChange={set('title')} /></Field>
      <Field label="Description"><TextArea value={form.description} onChange={set('description')} /></Field>
      <p>Enter dates in this device’s time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}). Buyers see {sale.sale_timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
      <Field label="Ordering opens"><TextInput type="datetime-local" value={form.opens} onChange={set('opens')} required={!isDraft} /></Field>
      <Field label="Ordering closes"><TextInput type="datetime-local" value={form.closes} onChange={set('closes')} required={!isDraft} /></Field>
      <Field label="Tentative pickup window"><TextInput value={form.estimate} placeholder="June 2027" onChange={set('estimate')} /></Field>
      <Field label="Confirmed pickup start (replaces estimate)"><TextInput type="datetime-local" value={form.pickupAt} onChange={set('pickupAt')} /></Field>
      <Field label="Pickup end (optional)"><TextInput type="datetime-local" value={form.pickupEnd} onChange={set('pickupEnd')} /></Field>
      <p>After confirming pickup, email existing buyers separately. Saving updates the site and new receipts.</p>
      <Field label="Pickup location"><TextInput value={form.pickupLocation} onChange={set('pickupLocation')} required={!isDraft} /></Field>
      <Field label="Pickup info shown to buyers (optional)"><TextArea value={form.pickupInfo} onChange={set('pickupInfo')} /></Field>
      <Field label="Checkout">
        <Select value={form.checkout_mode} onChange={set('checkout_mode')}>
          <option value="disabled">Browse only</option>
          <option value="offline">Offline payment</option>
          <option value="stripe">Stripe</option>
          <option value="both">Stripe or offline</option>
        </Select>
      </Field>
      <SectionHeading>Charges</SectionHeading>
      <p>Both rates apply separately to the plant subtotal for all payment methods. Leave at zero unless approved.</p>
      <Field label="Sales tax (%)"><TextInput type="number" min="0" max="100" step="0.001" value={form.tax} onChange={set('tax')} /></Field>
      <Field label="Service charge (%)"><TextInput type="number" min="0" max="100" step="0.001" value={form.service} onChange={set('service')} /></Field>
      <SectionHeading>Quantities per variety</SectionHeading>
      <p>Buyers may add singles above the minimum. Only the grower list rounds up to packs. Pack sizes lock after the first order.</p>
      {['regular','jumbo'].map(kind => <div key={kind} style={{display:'flex', gap:12}}>
        {['min','pack'].map(field => {
          const key = kind + '_' + field;
          return <Field key={key} label={(kind === 'regular' ? 'Regular' : 'Jumbo') + (field === 'min' ? ' minimum' : ' pack size')}>
            <TextInput type="number" min="1" max="999" value={form[key]} onChange={set(key)} />
          </Field>;
        })}
      </div>)}
      <Field label="Grower"><TextInput value={form.growerName} onChange={set('growerName')} /></Field>
      <Field label="Grower notes (internal)"><TextArea value={form.growerNotes} onChange={set('growerNotes')} /></Field>
      <ErrorBox>{error}</ErrorBox>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save details'}</Button>
        {saved && <span style={{ color: colors.forest, fontSize: size.fontSm }}>Saved ✓</span>}
      </div>
    </Card>
  );
}
