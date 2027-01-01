// Pickup updates an organizer sends, and reminders the hourly job sends.
import { pickupBuyers, pickupDay, pickupDetails, pickupEmail, reminderTime } from '../lib/buyers.js';
import { siteAdmin } from './auth.js';

const CHUNK = 50;       // addresses per Resend request (its limit is 100)
const MAX_CHUNKS = 10;  // keeps one run under the free plan's 50 subrequests
const LIVE = ['open','closed','fulfilling'];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const bad = (error,status) => Response.json({error},{status});
const canEmail = (config,env) => !!(config?.from && env.RESEND_API_KEY);
const zoneOf = config => config.timezone || 'UTC';
async function read(query) {
  const {data,error} = await query;
  if (error) throw Object.assign(new Error('Buyer email data unavailable'),{code:error.code});
  return data;
}

// An update needs no exact time yet. Nothing goes out once pickup has begun.
const canSend = sale => LIVE.includes(sale.status) && (!sale.pickup_at || Date.parse(sale.pickup_at) > Date.now());

async function paidOrders(db,sale) {
  const all = [];
  let page;
  do {
    page = await read(db.from('orders')
      .select('id,status,created_at,customer_name,customer_email,pickup_label,order_items:order_items!order_items_order_id_site_id_fkey(id,quantity,short_qty,plant_name)')
      .eq('site_id',sale.site_id).eq('sale_id',sale.id).eq('status','paid').order('id').range(all.length,all.length+499));
    all.push(...page);
  } while (page.length===500);
  return all;
}

async function queue(db,{kind,sale,buyers,batch,note,user,zone}) {
  const site = await read(db.from('sites').select('contact_email').eq('id',sale.site_id).single());
  const rows = buyers.map((buyer,i) => ({
    batch_id:batch, chunk:Math.floor(i/CHUNK), site_id:sale.site_id, sale_id:sale.id, kind,
    email:buyer.email, name:buyer.name, reply_to:site.contact_email || null,
    ...pickupEmail({kind,sale,buyer,note,replyTo:site.contact_email,zone}),
    details:pickupDetails(sale,zone), pickup_day:sale.pickup_at ? pickupDay(sale,zone) : null, created_by:user ?? null,
  }));
  // A single insert, so a simultaneous request for the same message fails whole.
  const {error} = await db.from('buyer_emails').insert(rows);
  if (error && error.code!=='23505') throw new Error('Could not queue email');
}

async function sendChunk(db,rows,config,env) {
  const {batch_id,chunk} = rows[0];
  const ids = rows.map(r=>r.id);
  const save = (change,list=ids) => read(db.from('buyer_emails').update(change).in('id',list).eq('state','queued'));
  // Resend forgets an idempotency key after 24 hours. Past that, a retry of an
  // unconfirmed request could reach the same buyer twice.
  const attempts = rows.map(r=>r.attempt_at).filter(Boolean).map(Date.parse);
  if (attempts.length && Date.now()-Math.min(...attempts) > 23*3600000) {
    return save({state:'failed',error:'Delivery unconfirmed. Check Resend before emailing this buyer again.'});
  }
  if (!attempts.length) await save({attempt_at:new Date().toISOString()});
  let res, result;
  try {
    res = await fetch('https://api.resend.com/emails/batch',{method:'POST',headers:{
      Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
      'Idempotency-Key':'pickup/'+batch_id+'/'+chunk,
      // One mistyped address must not hold back everyone else's email.
      'x-batch-validation':'permissive',
    },body:JSON.stringify(rows.map(r=>({from:config.from,to:[r.email],subject:r.subject,text:r.body,
      ...(r.reply_to && {reply_to:r.reply_to})})))});
    if (res.ok) result = await res.json();
  } catch { result = null; }
  if (!result) {
    // A plain refusal sent nothing, so the 24-hour clock has not started.
    const refused = res && res.status>=400 && res.status<500 && ![408,409].includes(res.status);
    return save({error:res && !res.ok ? 'Email service answered '+res.status : 'Email service did not confirm',
      ...(refused && {attempt_at:null})});
  }
  const rejected = new Set((result.errors || []).map(e=>e.index));
  const sent = ids.filter((_,i)=>!rejected.has(i));
  if (sent.length) await save({state:'sent',sent_at:new Date().toISOString(),error:null},sent);
  if (sent.length<ids.length) await save({state:'failed',error:'Address not accepted'},ids.filter((_,i)=>rejected.has(i)));
}

function chunks(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.batch_id+'/'+row.chunk;
    groups.set(key,[...(groups.get(key) || []),row]);
  }
  return [...groups.values()];
}
// Ordered by chunk, so the row limit can only cut off chunks this run won't reach.
const queued = db => db.from('buyer_emails').select('*').eq('state','queued')
  .order('created_at').order('batch_id').order('chunk').order('id').limit(1000);

export async function noticeRequest(request,db,configs,env) {
  const {denied,user,body} = await siteAdmin(request,db);
  if (denied) return denied;
  const config = configs[body.site_id];
  if (!body.batch_id) return Response.json({email:canEmail(config,env),timezone:config ? zoneOf(config) : null});
  if (!uuid.test(body.batch_id) || (body.note!=null && (typeof body.note!=='string' || body.note.length>1000))) return bad('Check the message.',400);
  if (!canEmail(config,env)) return bad('Email is not set up for this site.',503);
  const sale = await read(db.from('sales').select('*').eq('id',body.sale_id).eq('site_id',body.site_id).maybeSingle());
  if (!sale) return bad('Sale not found.',404);
  const batch = () => read(db.from('buyer_emails').select('*').eq('batch_id',body.batch_id)
    .eq('sale_id',sale.id).eq('site_id',sale.site_id).order('id'));
  let rows = await batch();
  if (!rows.length) {
    if (!canSend(sale)) return bad('Pickup email can only go out between opening the sale and pickup.',409);
    const buyers = pickupBuyers(await paidOrders(db,sale));
    if (!buyers.length) return bad('No buyers are waiting for pickup.',409);
    if (body.updated_at!==sale.updated_at || body.count!==buyers.length) {
      return bad('The sale or its orders changed. Reload and review the message again.',409);
    }
    await queue(db,{kind:'update',sale,buyers,batch:body.batch_id,note:body.note,user,zone:zoneOf(config)});
    rows = await batch();
  }
  const waiting = rows.filter(r=>r.state==='queued' && canSend(sale) && r.details===pickupDetails(sale,zoneOf(config)));
  for (const group of chunks(waiting).slice(0,MAX_CHUNKS)) await sendChunk(db,group,config,env);
  const counts = {queued:0,sent:0,failed:0,cancelled:0};
  for (const row of await batch()) counts[row.state]++;
  return Response.json(counts,{headers:{'Cache-Control':'no-store'}});
}

async function remind(db,sale,config) {
  const due = reminderTime(sale);
  if (!due || due > new Date() || !canSend(sale)) return;
  const zone = zoneOf(config);
  const already = new Set((await read(db.from('buyer_emails').select('email').eq('sale_id',sale.id)
    .eq('kind','reminder').eq('pickup_day',pickupDay(sale,zone)).neq('state','cancelled'))).map(r=>r.email.toLowerCase()));
  // Late payments join on the next run.
  const buyers = pickupBuyers(await paidOrders(db,sale)).filter(b=>!already.has(b.email.toLowerCase()));
  if (buyers.length) await queue(db,{kind:'reminder',sale,buyers,batch:crypto.randomUUID(),zone});
}

/** Hourly. Queues due reminders, then sends or retries whatever is waiting. */
export async function runNotices(db,configs,env) {
  const guard = async (id,work) => {
    try { await work(); } catch { console.error('Pickup email run failed for sale',id); }
  };
  // Never send details that have since changed.
  const waiting = await read(queued(db));
  const ids = [...new Set(waiting.map(r=>r.sale_id))];
  const sales = ids.length ? await read(db.from('sales').select('*').in('id',ids)) : [];
  for (const sale of sales) {
    const config = configs[sale.site_id];
    if (!config) continue;
    const details = pickupDetails(sale,zoneOf(config));
    if (waiting.some(r=>r.sale_id===sale.id && (!canSend(sale) || r.details!==details))) await guard(sale.id,()=>{
      const stale = db.from('buyer_emails').update({state:'cancelled'}).eq('sale_id',sale.id).eq('state','queued');
      return read(canSend(sale) ? stale.neq('details',details) : stale);
    });
  }
  const upcoming = await read(db.from('sales').select('*').not('reminder_days','is',null).in('status',LIVE)
    .gt('pickup_at',new Date().toISOString()));
  for (const sale of upcoming) {
    if (canEmail(configs[sale.site_id],env)) await guard(sale.id,()=>remind(db,sale,configs[sale.site_id]));
  }
  const ready = (await read(queued(db))).filter(r=>canEmail(configs[r.site_id],env));
  for (const group of chunks(ready).slice(0,MAX_CHUNKS)) {
    await guard(group[0].sale_id,()=>sendChunk(db,group,configs[group[0].site_id],env));
  }
}
