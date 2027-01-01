-- Pickup updates and reminders. One row per buyer address per message, kept as
-- both the send queue and the history. The Worker alone writes rows.
-- Reminders stay off until an organizer picks a number of days.
alter table sales add column reminder_days integer check (reminder_days between 1 and 14);

create table buyer_emails (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  -- Rows sharing a chunk go to Resend in one request. Never regroup them: a
  -- retry must repeat the same payload under the same idempotency key.
  chunk integer not null,
  site_id uuid not null,
  sale_id uuid not null,
  kind text not null check (kind in ('update','reminder')),
  email text not null,
  name text not null,
  reply_to text,
  subject text not null,
  body text not null,
  -- The pickup details in the message. Unsent rows are cancelled if they change.
  details text not null,
  pickup_day date,
  created_by uuid,
  created_at timestamptz not null default now(),
  state text not null default 'queued' check (state in ('queued','sent','failed','cancelled')),
  attempt_at timestamptz,
  sent_at timestamptz,
  error text,
  foreign key (sale_id, site_id) references sales(id, site_id) on delete cascade,
  check (kind <> 'reminder' or pickup_day is not null)
);
create unique index buyer_emails_once on buyer_emails (batch_id, lower(email));
-- At most one live reminder per buyer for each pickup day, however often the job runs.
create unique index buyer_reminder_once on buyer_emails (sale_id, pickup_day, lower(email))
  where kind = 'reminder' and state <> 'cancelled';
create index buyer_emails_queue on buyer_emails (created_at) where state = 'queued';
create index buyer_emails_history on buyer_emails (sale_id, created_at desc);

alter table buyer_emails enable row level security;
revoke all on buyer_emails from public, anon, authenticated, service_role;
grant select on buyer_emails to authenticated;
grant select, insert, update on buyer_emails to service_role;
create policy buyer_emails_managers on buyer_emails for select to authenticated
  using (is_site_member(site_id, array['owner','admin']));

-- Repeats 20261230000000_worker_grants.sql so either migration can land first.
grant select on sites, sales, orders, order_items, site_members to service_role;
notify pgrst, 'reload schema';
