// Runs the Worker against the real migrations as service_role, with Resend
// simulated. Every address is on a reserved example domain.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import worker from '../src/api/index.js';
import { buyerCsv, buyerList, pickupBuyers, pickupEmail } from '../src/lib/buyers.js';

const item = (quantity, short_qty = 0, plant_name = 'Wild Lupine') => ({ quantity, short_qty, plant_name });
const order = (id, customer_email, extra = {}) => ({ id: id.repeat(8), status: 'paid', customer_name: 'Sam', customer_email, order_items: [item(3)], ...extra });

test('buyer list combines orders by address and leaves out unpaid and refunded buyers', () => {
  const orders = [
    order('a', 'Sam@example.org', { pickup_label: 'Garden', customer_phone: '=1+1' }),
    order('b', 'sam@example.org ', { pickup_label: 'School, north', order_items: [item(4, 1)] }),
    order('c', 'collected@example.org', { customer_name: 'Ana', status: 'fulfilled' }),
    order('d', 'unpaid@example.org', { status: 'pending' }),
    order('e', 'refunded@example.org', { status: 'refunded' }),
    order('f', 'short@example.org', { customer_name: 'Zed', order_items: [item(3, 3)] }),
  ];
  assert.deepEqual(buyerList(orders).map(b => b.email), ['collected@example.org', 'Sam@example.org', 'short@example.org']);
  assert.deepEqual(pickupBuyers(orders).map(b => b.email), ['Sam@example.org']);
  assert.equal(buyerCsv(buyerList(orders)).split('\n')[2],
    `Sam,Sam@example.org,'=1+1,#aaaaaaaa #bbbbbbbb,"Garden; School, north",6`);
});

test('reminder lists the plants to collect and an update carries the note', () => {
  const sale = { title: 'Spring\nsale', pickup_at: '2027-06-12T14:00:00Z', sale_timezone: 'America/Chicago', pickup_location: 'the garden' };
  const [buyer] = pickupBuyers([order('a', 'sam@example.org', { order_items: [item(4, 1), item(2, 2, 'Gone')] })]);
  const reminder = pickupEmail({ kind: 'reminder', sale, buyer });
  assert.equal(reminder.subject, 'Pickup reminder: Spring sale');
  assert.match(reminder.body, /Jun 12, 9:00 AM CDT at the garden/);
  assert.match(reminder.body, /3 plants\n {2}3 × Wild Lupine/);
  assert.doesNotMatch(reminder.body, /Gone|Reply/);
  assert.match(pickupEmail({ kind: 'update', sale, buyer, note: ' Bring boxes. ', replyTo: 'x@example.org' }).body, /Bring boxes\.\n\n.*\n\nQuestions\? Reply/);
});

async function database() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to service_role, authenticated;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
    create table storage.objects(name text,bucket_id text);
    create function storage.foldername(text) returns text[] language sql as 'select null::text[]';`);
  for (const f of fs.readdirSync('supabase/migrations').sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + f, 'utf8')
      .split('create extension if not exists pg_cron')[0].replace('create extension if not exists pgcrypto;', ''));
  }
  return db;
}

// The part of PostgREST these routes use.
async function rest(db, req, url) {
  const table = url.pathname.split('/').pop();
  const params = [];
  const bind = v => '$' + params.push(v);
  const where = [], skip = ['select', 'order', 'limit', 'offset', 'columns'];
  for (const [k, v] of url.searchParams) {
    if (skip.includes(k)) continue;
    const [, op, value] = v.match(/^(eq|neq|gt|in|not\.is)\.(.*)$/s) ?? assert.fail(k + '=' + v);
    if (op === 'in') where.push(`${k}::text = any(${bind(value.slice(1, -1).split(',').map(x => x.replace(/^"|"$/g, '')))})`);
    else if (op === 'not.is') where.push(`${k} is not null`);
    else if (op === 'gt') where.push(`${k} > ${bind(value)}::timestamptz`);
    else where.push(`${k}::text ${op === 'eq' ? '=' : '<>'} ${bind(value)}`);
  }
  const filter = where.length ? ' where ' + where.join(' and ') : '';
  let sql;
  if (req.method === 'POST') {
    const rows = await req.json();
    const cols = Object.keys(rows[0]);
    sql = `insert into ${table}(${cols}) values ${rows.map(r => `(${cols.map(c => bind(r[c]))})`)}`;
  } else if (req.method === 'PATCH') {
    const set = Object.entries(await req.json()).map(([k, v]) => `${k}=${bind(v)}`);
    sql = `update ${table} set ${set}${filter}`;
  } else {
    const cols = table === 'orders'
      ? `*, (select json_agg(i) from order_items i where i.order_id=orders.id) as order_items` : url.searchParams.get('select');
    sql = `select ${cols} from ${table}${filter}`;
    const by = url.searchParams.getAll('order').join(',');
    if (by) sql += ' order by ' + by.replaceAll('.', ' ');
    for (const k of ['limit', 'offset']) if (url.searchParams.has(k)) sql += ` ${k} ${Number(url.searchParams.get(k))}`;
  }
  try {
    const rows = await db.transaction(async tx => {
      await tx.exec('set local role service_role');
      return (await tx.query(sql, params)).rows;
    });
    if (req.headers.get('accept')?.includes('pgrst.object')) return Response.json(rows[0] ?? { code: 'PGRST116', details: '0 rows' }, { status: rows[0] ? 200 : 406 });
    return Response.json(rows);
  } catch (e) {
    return Response.json({ code: e.code, message: e.message }, { status: 400 });
  }
}

test('pickup updates and reminders reach each waiting buyer once', async t => {
  const db = await database();
  t.after(() => db.close());
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const user = crypto.randomUUID();
  await db.query('insert into auth.users(id) values($1)', [user]);
  const site = (await one("insert into sites(name,slug,is_published,contact_email) values('Unity','unity-church',true,'help@example.org') returning id")).id;
  await db.query("insert into site_members(site_id,user_id,role) values($1,$2,'admin')", [site, user]);
  const sale = (await one(`insert into sales(site_id,title,status,order_opens_at,order_closes_at,pickup_at,pickup_location,sale_timezone)
    values($1,'Spring','open',now()-interval '2 days',now()+interval '1 day',now()+interval '5 days','Garden','America/Chicago') returning id`, [site])).id;
  async function buy(email, status = 'paid') {
    const id = (await one(`insert into orders(site_id,sale_id,customer_name,customer_email,status,total_cents,item_count)
      values($1,$2,$3,$4,$5,648,3) returning id`, [site, sale, email.split('@')[0], email, status])).id;
    await db.query(`insert into order_items(order_id,sale_id,site_id,plant_name,quantity,unit_price_cents) values($1,$2,$3,'Wild Lupine',3,216)`, [id, sale, site]);
    return id;
  }
  await buy('ann@example.org');
  await buy('Ann@example.org');
  await buy('bob@example.org');
  await buy('typo@example.org');
  await buy('unpaid@example.org', 'pending');
  await buy('done@example.org', 'fulfilled');

  const env = { SUPABASE_URL: 'https://db.example.org', SUPABASE_SERVICE_ROLE_KEY: 'mock', RESEND_API_KEY: 'mock',
    SALE_ACCOUNTS: JSON.stringify({ [site]: { from: 'Test <plants@example.org>', timezone: 'America/Chicago' } }) };
  const requests = [];
  let respond;
  const accept = emails => {
    const bad = emails.findIndex(e => e.to[0].startsWith('typo'));
    return Response.json({ data: [], errors: bad < 0 ? [] : [{ index: bad, message: 'bad address' }] });
  };
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === 'api.resend.com') {
      assert.equal(url.pathname, '/emails/batch');
      assert.equal(req.headers.get('x-batch-validation'), 'permissive');
      const emails = await req.json();
      requests.push({ key: req.headers.get('idempotency-key'), emails });
      return respond(emails);
    }
    if (url.pathname === '/auth/v1/user') return req.headers.get('authorization') === 'Bearer admin'
      ? Response.json({ id: user }) : Response.json({ message: 'no' }, { status: 401 });
    return rest(db, req, url);
  });
  const post = async (extra = {}, token = 'admin') => {
    const r = await worker.fetch(new Request('https://w.example.org/api/pickup-email', { method: 'POST',
      headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ site_id: site, sale_id: sale, ...extra }) }), env);
    return { status: r.status, ...await r.json() };
  };
  const stamp = async () => JSON.parse((await one('select to_json(updated_at)::text t from sales where id=$1', [sale])).t);
  const reset = () => { requests.length = 0; };
  const states = async () => (await db.query('select kind,state,count(*)::int n from buyer_emails group by 1,2 order by 1,2')).rows.map(r => `${r.kind} ${r.state} ${r.n}`);

  // Access, and refusing to send something other than what was reviewed.
  assert.equal((await post({}, 'stranger')).status, 401);
  await db.exec("update site_members set role='viewer'");
  assert.equal((await post()).status, 403);
  await db.exec("update site_members set role='admin'");
  assert.deepEqual(await post(), { status: 200, email: true, timezone: 'America/Chicago' });
  const batch_id = crypto.randomUUID();
  // The simulated REST layer serializes timestamps through JavaScript dates.
  const updated_at = new Date(await stamp()).toISOString();
  assert.equal((await post({ batch_id, updated_at, count: 9 })).status, 409);
  assert.equal((await post({ batch_id, updated_at: 'old', count: 3 })).status, 409);
  assert.equal(requests.length, 0);

  // A lost answer is retried with the identical request, then never again.
  const message = { batch_id, updated_at, count: 3, note: 'Bring boxes.' };
  respond = () => { throw new Error('timeout'); };
  assert.equal((await post(message)).queued, 3);
  respond = accept;
  const sent = await post(message);
  assert.deepEqual([sent.sent, sent.failed, sent.queued], [2, 1, 0]);
  assert.deepEqual(requests[1], requests[0]);
  await post(message);
  await worker.scheduled({}, env);
  assert.equal(requests.length, 2);
  const ann = requests[0].emails.find(e => e.to[0].toLowerCase() === 'ann@example.org');
  assert.equal(ann.to.length, 1);
  assert.equal(ann.reply_to, 'help@example.org');
  assert.equal(ann.text.match(/Order #/g).length, 2);
  assert.match(ann.text, /Bring boxes\./);
  assert.doesNotMatch(JSON.stringify(requests), /unpaid@|done@/);

  // Reminders: off by default, not early, once per buyer, late payers join.
  reset();
  await db.exec('update sales set reminder_days=2');
  await worker.scheduled({}, env);
  assert.equal(requests.length, 0);
  await db.exec('update sales set reminder_days=7');
  respond = () => Response.json({}, { status: 403 });
  await worker.scheduled({}, env);
  assert.deepEqual((await states()).filter(s => s.startsWith('reminder')), ['reminder queued 3']);
  assert.equal((await one("select count(*)::int n from buyer_emails where state='queued' and attempt_at is not null")).n, 0);

  // Unsent reminders with outdated details are replaced, not delivered.
  reset();
  await db.exec("update sales set pickup_location='Parking lot'");
  respond = accept;
  await worker.scheduled({}, env);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].emails.length, 3);
  assert.ok(requests[0].emails.every(e => e.text.includes('Parking lot') && e.text.includes('3 × Wild Lupine')));
  await worker.scheduled({}, env);
  assert.equal(requests.length, 1);
  await buy('late@example.org');
  await worker.scheduled({}, env);
  assert.deepEqual(requests[1].emails.map(e => e.to[0]), ['late@example.org']);
  await Promise.all([worker.scheduled({}, env), worker.scheduled({}, env)]);
  assert.equal(requests.length, 2);

  // An unconfirmed request is not repeated after Resend forgets its key.
  reset();
  await buy('eve@example.org');
  respond = () => Response.json({}, { status: 500 });
  await worker.scheduled({}, env);
  await db.exec("update buyer_emails set attempt_at=now()-interval '24 hours' where state='queued'");
  await worker.scheduled({}, env);
  assert.equal(requests.length, 1);
  assert.match((await one("select error from buyer_emails where email='eve@example.org'")).error, /unconfirmed/);

  // Nothing leaves after the sale is over, and only managers can read history.
  await buy('last@example.org');
  await db.exec("update sales set status='closed'; update sales set status='fulfilling'; update sales set status='fulfilled'");
  await worker.scheduled({}, env);
  assert.equal(requests.length, 1);
  await db.query("select set_config('test.uid',$1,false)", [user]);
  await db.exec('set role authenticated');
  assert.ok((await db.query('select 1 from buyer_emails')).rows.length > 0);
  await assert.rejects(db.exec("update buyer_emails set state='queued'"), /permission denied/);
  await db.exec("reset role; update site_members set role='viewer'; set role authenticated");
  assert.equal((await db.query('select 1 from buyer_emails')).rows.length, 0);
  await db.exec('reset role; set role anon');
  await assert.rejects(db.query('select 1 from buyer_emails'), /permission denied/);
  await db.exec('reset role');
});
