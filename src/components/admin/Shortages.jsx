import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { dollars } from '../../lib/exports';
import { Button, ErrorBox, Field, TextInput } from './ui';

export default function Shortages({ order, onChanged }) {
  const items = order.order_items;
  const [lines, setLines] = useState(() => Object.fromEntries(items.map(i => [i.id, i.short_qty || 0])));
  const [other, setOther] = useState(((order.refunded_extras_cents || 0) / 100).toFixed(2));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const card = order.payment_method === 'stripe';
  const extraLimit = order.tax_cents + order.service_cents;
  const otherCents = Math.round(Number(other) * 100);
  const missing = items.reduce((n, i) => n + Number(lines[i.id]), 0);
  const amount = items.reduce((n, i) => n + Number(lines[i.id]) * i.unit_price_cents, otherCents);
  const difference = amount - order.refunded_cents;

  async function save(confirm) {
    if (confirm && !window.confirm('Confirm that ' + dollars(amount) +
        ' in total has already been refunded for this order? This records the allocation only.')) return;
    setSaving(true);
    setError('');
    const { error } = await supabase.rpc('record_shortages', {
      p_order: order.id, p_version: order.allocation_version,
      p_lines: lines, p_confirm: confirm, p_other_cents: confirm ? otherCents : 0,
    });
    if (error) setError(error.message);
    else await onChanged();
    setSaving(false);
  }

  return <details open={order.refund_review} style={{marginBottom:16}}>
    <summary style={{cursor:'pointer', paddingBlock:12, fontWeight:600}}>Shortages and refunds</summary>
    <p>Enter the total missing so far for each plant, including earlier refunds. Saving pauses packing until the amounts match. This screen never sends money.</p>
    <form onSubmit={e => { e.preventDefault(); save(e.nativeEvent.submitter?.value === 'confirm'); }}>
      {items.map(i => <Field key={i.id} label={i.plant_name + ' · ' + i.quantity + ' ordered · ' + i.refunded_qty + ' already refunded'}>
        <TextInput type="number" aria-label={'Missing ' + i.plant_name} min={i.refunded_qty} max={i.quantity}
          required value={lines[i.id]} onChange={e => setLines({...lines, [i.id]:e.target.value})} />
      </Field>)}
      {extraLimit > 0 && <Field label={'Tax and service charges refunded in total (up to ' + dollars(extraLimit) + ')'}>
        <TextInput type="number" step="0.01" min={(order.refunded_extras_cents || 0) / 100} max={extraLimit / 100}
          required value={other} onChange={e => setOther(e.target.value)} />
      </Field>}
      <p>Selected {dollars(amount)} · {card ? 'Stripe has reported' : 'Previously recorded'} {dollars(order.refunded_cents)}</p>
      {missing === order.item_count && amount !== order.total_cents && <p>Include all charges when the whole order is unavailable.</p>}
      {card && difference !== 0 && <p>
        Check the {dollars(Math.abs(difference))} difference in Stripe first. After issuing any refund in Stripe, reload Orders and match the cumulative amount.
      </p>}
      <ErrorBox>{error}</ErrorBox>
      <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
        <Button type="submit" variant="muted" disabled={saving}>Save shortages</Button>
        <Button type="submit" value="confirm" disabled={saving || !amount || (card ? difference !== 0 : difference < 0)}>
          {card ? 'Match Stripe refund' : 'Record offline refund'}
        </Button>
      </div>
    </form>
  </details>;
}
