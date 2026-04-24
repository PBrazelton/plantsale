-- Supabase CLI runs this after migrations on `supabase start` and
-- `supabase db reset`. Dev-only fixture data.

-- Unity Church as the first site. Published so site_public returns it.
insert into sites (slug, name, is_active, is_published, contact_email, about)
values (
  'unity-church',
  'Unity Church',
  true,
  true,
  'office@unitychurch.org',
  'Unity Church of Minneapolis — native plant fundraiser since 2012.'
);
