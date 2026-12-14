import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { dollars } from '../../lib/exports';
import { useOrders } from '../../hooks/useOrders';
import { Button, Card, ErrorBox, SectionHeading, TextInput } from '../../components/admin/ui';

const routes = {
  stripe: 'Refund to card', offline: 'Return offline and record in Orders',
  unpaid: 'Unpaid · check again after settlement', collected: 'Already collected · check manually',
  processing: 'Refund in progress · check again later', manual: 'Manual payment · review in Orders',
  review: 'Resolve prior adjustment in Orders first',
};
const states = {
  approved:'Approved · ready to resume', pending:'Waiting for Stripe', failed:'Failed · check Stripe and Orders',
  review:'Check Stripe before further action', offline:'Offline · see Orders', succeeded:'Refunded',
};
const total = rows => dollars(rows.reduce((n,r)=>n+r.amount,0));
const rowStyle = {paddingBlock:12,borderTop:'1px solid #d4c7ab',overflowWrap:'anywhere'};
const actions = {display:'flex',gap:10,flexWrap:'wrap',marginTop:12};
const canRun = j => ['approved','pending'].includes(j.state) || (j.state==='succeeded' && !j.emailed_at);

async function worker(sale, job) {
  const {data:{session}} = await supabase.auth.getSession();
  if (!session) throw Error('Sign in again.');
  const response = await fetch('/api/refund-job',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
    body:JSON.stringify({site_id:sale.site_id,sale_id:sale.id,job_id:job?.id,mode:job?.mode}),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Check refund history before retrying.');
  return result;
}

export default function SaleRefunds({ sale, role, refreshSale }) {
  const {data:orders,error,loading,refresh} = useOrders({role,saleId:sale.id});
  const [jobs,setJobs] = useState([]);
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState([]);
  const [review,setReview] = useState(null);
  const [busy,setBusy] = useState('');
  const [problem,setProblem] = useState('');
  const [notice,setNotice] = useState('');

  const history = useCallback(async () => {
    const all=[];
    let page;
    do {
      const {data,error} = await supabase.from('refund_jobs').select('*')
        .eq('sale_id',sale.id).eq('site_id',sale.site_id)
        .order('created_at',{ascending:false}).order('id').range(all.length,all.length+199);
      if (error) throw Error('Could not read batch history. Reload before retrying.');
      page=data;
      all.push(...page);
    } while (page.length===200);
    setJobs(all);
    return all;
  },[sale.id,sale.site_id]);
  useEffect(()=>{ history().catch(e=>setProblem(e.message)); },[history]);

  const choices = new Map();
  const late = new Set();
  for (const order of orders) {
    if (!['paid','pending','fulfilled'].includes(order.status)) continue;
    for (const i of order.order_items) {
      if (order.status==='paid' && !order.refund_review && i.withdrawn && i.quantity>i.refunded_qty) late.add(i.sale_plant_id);
      if (i.sale_plant_id && i.quantity>i.refunded_qty) choices.set(i.sale_plant_id,i.plant_name);
    }
  }
  const options = [...choices].sort((a,b)=>a[1].localeCompare(b[1]))
    .filter(([,name])=>name.toLowerCase().includes(query.trim().toLowerCase()));
  const cards = review?.rows.filter(r=>r.route==='stripe') || [];
  const cash = review?.rows.filter(r=>r.route==='offline') || [];
  const batches = new Map();
  for (const job of jobs) {
    if (!batches.has(job.batch_id)) batches.set(job.batch_id,[]);
    batches.get(job.batch_id).push(job);
  }

  async function preview() {
    setProblem(''); setNotice(''); setBusy('Checking orders…');
    try {
      const {data:rows,error} = await supabase.rpc('preview_unavailable',{p_sale:sale.id,p_plants:selected});
      if (error) throw error;
      if (!rows.length) throw Error('No remaining items for these varieties. Refresh the order list.');
      let settings={mode:'offline'};
      if (rows.some(r=>r.route==='stripe')) {
        try { settings=await worker(sale); }
        catch { settings={mode:null}; setProblem('Preview only. Check Stripe settings and your connection, then preview again before approval.'); }
      }
      setReview({rows,...settings,id:crypto.randomUUID()});
    } catch(e) { setProblem(e.message); }
    finally { setBusy(''); }
  }

  async function run(batch, approval) {
    setBusy('Reading batch…'); setProblem(''); setNotice('');
    try {
      if (approval) {
        const {error} = await supabase.rpc('approve_unavailable',{
          p_sale:sale.id,p_plants:selected,p_review:approval.rows,p_batch:batch,p_mode:approval.mode,
        });
        if (error) throw error;
        setReview(null); setSelected([]); setQuery('');
        await refreshSale();
      }
      const tasks=(await history()).filter(j=>j.batch_id===batch && canRun(j));
      let failed=0;
      for (const [index,job] of tasks.entries()) {
        setBusy('Checking order '+(index+1)+' of '+tasks.length+'…');
        try { await worker(sale,job); } catch { failed++; }
      }
      if (failed) setProblem('Could not confirm '+failed+' request(s). Check history and resume this batch.');
      else setNotice('Batch checked. See each order’s refund and email status below.');
    } catch(e) { setProblem(e.message+' Check history before retrying.'); }
    finally {
      try { await Promise.all([history(),refresh()]); } catch(e) { setProblem(e.message); }
      setBusy('');
    }
  }

  if (loading) return <Card>Loading orders…</Card>;
  if (error) return <Card>Could not load all orders. Reload before refunding.</Card>;
  const mode = review?.mode?.toUpperCase() || 'PREVIEW';
  return <>
    <Card>
      <SectionHeading>{review ? 'Review refunds' : 'Unavailable varieties'}</SectionHeading>
      {!review ? <>
        <p>Select every size the grower cannot supply. Only the remaining quantity on each order counts. For a partial delivery, adjust the individual order in Orders.</p>
        {late.size>0 && <p role="alert">Recheck previously withdrawn plants on paid orders. {Array.from(late,id=>choices.get(id)).join(', ')}</p>}
        <TextInput type="search" aria-label="Search ordered plants" placeholder="Search ordered plants"
          value={query} disabled={!!busy} onChange={e=>setQuery(e.target.value)} />
        <div style={{maxHeight:290,overflowY:'auto',marginBlock:12}}>
          {options.map(([id,name])=><label key={id} style={{...rowStyle,display:'flex',gap:10,alignItems:'center',cursor:'pointer'}}>
            <input type="checkbox" disabled={!!busy} checked={selected.includes(id)} style={{width:22,height:22,flexShrink:0}}
              onChange={e=>setSelected(e.target.checked ? [...selected,id] : selected.filter(x=>x!==id))} />
            {name}
          </label>)}
          {!options.length && <p>No matching plants on outstanding orders.</p>}
        </div>
        <Button disabled={!!busy || !selected.length} onClick={preview}>Review selected ({selected.length})</Button>
      </> : <>
        <p>Approval removes the selected sizes from online ordering. The amounts include each order’s share of tax and service charges. If nothing remains, the entire balance is returned.</p>
        {cards.length>0 && <p><strong>{mode} · {total(cards)} to {cards.length} card {cards.length===1 ? 'order' : 'orders'}</strong><br/>
          {review.email ? 'The site will email each buyer once Stripe confirms the refund.' : 'Email is not configured. Notify buyers manually.'}</p>}
        {cash.length>0 && <p><strong>{total(cash)} offline</strong> · Return the money separately, notify buyers and record refunds in Orders.</p>}
        {review.rows.map(r=><div key={r.order_id} style={rowStyle}>
          <strong>{r.buyer} {r.label && '· '+r.label} · #{r.order_id.slice(0,8)}</strong>
          {r.lines.map(l=><div key={l.id}>{l.qty} × {l.name} · {dollars(l.qty*l.price)}</div>)}
          {r.extras>0 && <div>Tax and service charges · {dollars(r.extras)}</div>}
          {r.prior>0 && <div>Previously returned · {dollars(r.prior)}</div>}
          <b>{routes[r.route]}{['stripe','offline'].includes(r.route) && ' · '+dollars(r.amount)+(r.full?' (full balance)':'')}</b>
        </div>)}
        <div style={actions}>
          <Button variant="muted" disabled={!!busy} onClick={()=>setReview(null)}>Edit selection</Button>
          <Button variant="danger" disabled={!!busy || !review.mode || !(cards.length+cash.length)} onClick={()=>{
            const prompt=cards.length ? mode+' · Issue '+total(cards)+' to '+cards.length+' card order(s)?' : 'Save these offline shortages?';
            if (window.confirm(prompt+' Selected sizes will close for ordering. Offline payments require manual refunds.')) run(review.id,review);
          }}>{cards.length ? 'Approve '+mode+' refunds · '+total(cards) : 'Save offline shortages'}</Button>
        </div>
      </>}
      <p role="status">{busy || notice}</p>
      <ErrorBox>{problem}</ErrorBox>
    </Card>
    <Card>
      <SectionHeading>Batch history</SectionHeading>
      <Button variant="muted" disabled={!!busy} onClick={()=>{setReview(null);setProblem('');Promise.all([history(),refresh()]).catch(e=>setProblem(e.message));}}>Refresh status</Button>
      {!jobs.length && <p>No batches recorded yet.</p>}
      {[...batches].map(([id,entries])=><section key={id} style={{marginTop:22}}>
        <h3>#{id.slice(0,8)} · {new Date(entries[0].created_at).toLocaleString()}</h3>
        {entries.map(j=>{
          const o=orders.find(o=>o.id===j.order_id);
          return <div key={j.id} style={rowStyle}>
            <strong>{o?.customer_name} · #{j.order_id.slice(0,8)} · {dollars(j.amount)}</strong>
            <div>{j.lines.map(l=>l.qty+' × '+l.name).join(', ')}</div>
            {j.mode.toUpperCase()} · {j.state==='offline' && o && !o.refund_review ? 'See payment record in Orders' : states[j.state]}
            {j.state==='succeeded' && (j.emailed_at ? ' · Email submitted' : ' · Email unconfirmed. Check Resend before manual follow-up.')}
            {j.stripe_refund && <div>{j.stripe_refund}</div>}
          </div>;
        })}
        {entries.some(canRun) && <Button disabled={!!busy} onClick={()=>run(id)}>Resume batch / check Stripe</Button>}
      </section>)}
    </Card>
  </>;
}
