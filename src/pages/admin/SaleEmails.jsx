import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useOrders } from '../../hooks/useOrders';
import { useSite } from '../../contexts/SiteContext';
import { buyerCsv, buyerList, pickupBuyers, pickupEmail, reminderTime } from '../../lib/buyers';
import { saleDate } from '../../lib/sale';
import { colors, size } from '../../lib/tokens';
import { Button, Card, ConfirmDialog, ErrorBox, Field, SectionHeading, Select, TextArea } from '../../components/admin/ui';

const people = (n, noun = 'buyer') => `${n} ${noun}${n === 1 ? '' : 's'}`;
const actions = { display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 };
const tall = { minHeight: size.touchMin };
const LIVE = ['open', 'closed', 'fulfilling'];

async function worker(sale, body) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw Error('Sign in again.');
  const response = await fetch('/api/pickup-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify({ site_id: sale.site_id, sale_id: sale.id, ...body }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Check the history below before sending again.');
  return result;
}

/** Emails tab body (owner/admin only — SaleDetail gates the tab). */
export default function SaleEmails({ sale, role, updateSale, refreshSale }) {
  const { site } = useSite();
  const { data: orders, loading, error, refresh } = useOrders({ role, saleId: sale.id });
  const everyone = useMemo(() => buyerList(orders), [orders]);
  const waiting = useMemo(() => pickupBuyers(orders), [orders]);
  const [setup, setSetup] = useState(null);
  const [history, setHistory] = useState([]);
  const [note, setNote] = useState('');
  // One id per message, kept across retries so a lost reply can't email twice.
  // Editing the note makes it a different message.
  const [batch, setBatch] = useState(() => crypto.randomUUID());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const loadHistory = useCallback(async () => {
    const all = [];
    let page;
    do {
      const { data, error } = await supabase.from('buyer_emails')
        .select('id,batch_id,kind,name,email,state,error,created_at')
        .eq('site_id', sale.site_id).eq('sale_id', sale.id)
        .order('created_at', { ascending: false }).order('id').range(all.length, all.length + 499);
      if (error) throw Error('Could not load the email history. Reload before sending.');
      page = data;
      all.push(...page);
    } while (page.length === 500);
    setHistory(all);
  }, [sale.id, sale.site_id]);
  useEffect(() => { loadHistory().catch(e => setProblem(e.message)); }, [loadHistory]);
  useEffect(() => {
    let current = true;
    worker(sale).then(s => current && setSetup(s), () => current && setSetup({ email: false }));
    return () => { current = false; };
  }, [sale]);

  if (loading) return <Card>Loading orders…</Card>;
  if (error) return <Card>Could not load all orders. Reload before emailing buyers.</Card>;

  const zone = setup?.timezone;
  const unpaid = orders.filter(o => o.status === 'pending').length;
  const started = sale.pickup_at && new Date(sale.pickup_at) <= new Date();
  const ready = setup?.email && LIVE.includes(sale.status) && !started;
  const message = kind => waiting.length
    ? pickupEmail({ kind, sale, buyer: waiting[0], note: kind === 'update' ? note : '', replyTo: site.contact_email, zone }) : null;
  const update = message('update');
  const due = reminderTime(sale);

  function downloadCsv() {
    const url = URL.createObjectURL(new Blob([buyerCsv(everyone)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sale.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-buyers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyAddresses() {
    try {
      await navigator.clipboard.writeText(everyone.map(b => b.email).join(', '));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setProblem('Could not copy. Download the list instead.'); }
  }

  async function send() {
    setBusy(true); setProblem(''); setNotice('');
    try {
      const r = await worker(sale, { batch_id: batch, note, updated_at: sale.updated_at, count: waiting.length });
      setNotice([`Sent to ${people(r.sent)}.`,
        r.queued && `${r.queued} waiting. The site retries every hour.`,
        r.failed && `${r.failed} failed. See below.`].filter(Boolean).join(' '));
      setBatch(crypto.randomUUID());
      setNote('');
    } catch (e) {
      setProblem(e.message);
      await Promise.all([refresh(), refreshSale()]);
    } finally {
      await loadHistory().catch(e => setProblem(e.message));
      setConfirming(false);
      setBusy(false);
    }
  }

  async function setReminder(e) {
    setProblem('');
    const { error } = await updateSale({ reminder_days: e.target.value ? Number(e.target.value) : null });
    if (error) setProblem(error.message);
  }

  const batches = new Map();
  for (const row of history) batches.set(row.batch_id, [...(batches.get(row.batch_id) || []), row]);

  return <>
    <Card>
      <SectionHeading>Buyer list</SectionHeading>
      <p>{people(everyone.length)} with a paid order. Someone with several orders appears once.
        {unpaid > 0 && ` ${people(unpaid, 'unpaid order')} left out.`}</p>
      <div style={actions}>
        <Button style={tall} onClick={downloadCsv} disabled={!everyone.length}>Download buyer list</Button>
        <Button style={tall} variant="muted" onClick={copyAddresses} disabled={!everyone.length}>{copied ? 'Copied ✓' : 'Copy email addresses'}</Button>
      </div>
      <p style={{ color: colors.textMuted }}>If you email from your own account, put the addresses in Bcc so buyers can’t see each other.</p>
    </Card>

    <ErrorBox>{problem}</ErrorBox>
    {setup && !setup.email && <Card>
      <p role="alert">This site can’t send email yet, or the connection failed. Until a sending address is set up, use the buyer list above.</p>
    </Card>}

    <Card>
      <SectionHeading>Email a pickup update</SectionHeading>
      <p>Goes to the {people(waiting.length)} with plants still to collect, with the pickup details saved under Details.</p>
      <Field label="Add a note (optional)">
        <TextArea value={note} maxLength={1000} disabled={busy} 
          onChange={e => { setNote(e.target.value); setBatch(crypto.randomUUID()); }} placeholder="The grower’s truck is arriving a day later than planned." />
      </Field>
      {update && <Preview label={`Preview, as ${waiting[0].name} will see it`} message={update} />}
      {!LIVE.includes(sale.status) && <p>Available once the sale is open.</p>}
      {started && <p>Pickup has already started, so updates and reminders are off.</p>}
      <div style={actions}>
        <Button style={tall} disabled={busy || !ready || !waiting.length} onClick={() => setConfirming(true)}>Email {people(waiting.length)}</Button>
      </div>
      <p role="status">{notice}</p>
    </Card>

    <Card>
      <SectionHeading>Pickup reminder</SectionHeading>
      <Field label="Send automatically">
        <Select value={sale.reminder_days ?? ''} onChange={setReminder} style={tall}>
          <option value="">Off</option>
          {[1, 2, 3, 4, 5, 6, 7, 10, 14].map(n => <option key={n} value={n}>{people(n, 'day')} before pickup</option>)}
        </Select>
      </Field>
      {sale.reminder_days && <p>{!due ? 'Set a confirmed pickup time under Details. Nothing goes out until then.'
        : started ? 'Pickup has already started.'
        : due <= new Date() ? 'The reminder time has passed, so anyone not yet reminded gets one within the hour.'
        : `Goes out ${saleDate(due, sale.sale_timezone || zone)}, or within the hour after. It includes each buyer’s plant list.`}</p>}
      {sale.reminder_days && message('reminder') && <details>
        <summary style={{ ...tall, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>Preview the reminder</summary>
        <Preview message={message('reminder')} />
      </details>}
    </Card>

    <Card>
      <SectionHeading>Email history</SectionHeading>
      {!history.length && <p>Nothing sent yet.</p>}
      {[...batches].map(([id, rows]) => {
        const count = state => rows.filter(r => r.state === state).length;
        return <div key={id} style={{ borderTop: `1px solid ${colors.border}`, paddingBlock: 12, overflowWrap: 'anywhere' }}>
          <strong>{rows[0].kind === 'reminder' ? 'Reminder' : 'Pickup update'} · {new Date(rows[0].created_at).toLocaleString()}</strong>
          <div>{[['sent', 'sent'], ['queued', 'waiting to send'], ['failed', 'failed'], ['cancelled', 'cancelled because pickup changed or the sale ended']]
            .filter(([s]) => count(s)).map(([s, label]) => `${count(s)} ${label}`).join(' · ')}</div>
          {rows.filter(r => r.error && ['queued', 'failed'].includes(r.state)).map(r =>
            <div key={r.id}>{r.name} ({r.email}): {r.error}</div>)}
        </div>;
      })}
    </Card>

    <ConfirmDialog open={confirming} title={`Email ${people(waiting.length)}?`}
      body="Each buyer gets their own email. It can’t be unsent." confirmLabel="Send now"
      busy={busy} onConfirm={send} onCancel={() => setConfirming(false)} />
  </>;
}

function Preview({ label, message }) {
  return <div style={{ background: 'white', border: `1px solid ${colors.border}`, borderRadius: size.radius, padding: 14, overflowWrap: 'anywhere' }}>
    {label && <div style={{ color: colors.textMuted, marginBottom: 8 }}>{label}</div>}
    <strong>{message.subject}</strong>
    <div style={{ whiteSpace: 'pre-wrap', marginTop: 10 }}>{message.body}</div>
  </div>;
}
