-- Supabase CLI runs this after migrations on `supabase start` and
-- `supabase db reset`. Dev-only fixture data.

-- Unity Church as the first site.
insert into sites (slug, name, is_active, is_published, contact_email, about)
values (
  'unity-church',
  'Unity Church',
  true,
  true,
  'office@unitychurch.org',
  'Unity Church of Minneapolis — native plant fundraiser since 2012.'
);

-- An open sale, a handful of plants, and a primary image per plant.
-- Image URLs point at the prod Supabase Storage bucket (public CDN) so
-- local dev looks realistic without re-uploading.
do $$
declare
  v_site_id uuid;
  v_sale_id uuid;
  v_plant_id uuid;
  cdn text := 'https://khqcejjwqsigpcgpiffs.supabase.co/storage/v1/object/public/plant-images';
begin
  select id into v_site_id from sites where slug = 'unity-church';

  insert into sales (
    site_id, title, description, status,
    order_opens_at, order_closes_at, pickup_at,
    pickup_location, grower_name
  ) values (
    v_site_id,
    'Spring 2026 Native Plant Sale',
    'Annual fundraiser. Minnesota-grown natives.',
    'open',
    now() - interval '1 day',
    now() + interval '14 days',
    now() + interval '21 days',
    'Unity Church parking lot — 733 Mississippi Blvd, St. Paul',
    'Glacial Ridge Native Plants'
  ) returning id into v_sale_id;

  -- Anise Hyssop
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Anise Hyssop', 'Agastache foeniculum', 'Pleasant licorice fragrance; pollinator magnet.', 'P, S', 'N to D', '2-4''', 'Purple', 'JJAS', 'sunny-native', true)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'anise-hyssop.jpeg', cdn || '/anise-hyssop.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 10);

  -- Black-Eyed Susan
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Black-Eyed Susan', 'Rudbeckia hirta', 'Cheerful yellow daisies on long stems.', 'P', 'N to D', '2-3''', 'Yellow', 'JASO', 'sunny-native', true)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'black-eyed-susan.jpeg', cdn || '/black-eyed-susan.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 20);

  -- Aromatic Aster
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Aromatic Aster', 'Symphyotrichum oblongifolium', 'Late-season purple blooms when most plants are done.', 'P', 'N to D', '1-3''', 'Purple', 'SO', 'sunny-native', true)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'aromatic-aster.jpeg', cdn || '/aromatic-aster.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 30);

  -- Blanket Flower
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Blanket Flower', 'Gaillardia aristata', 'Red-and-yellow pinwheel blooms all summer.', 'P', 'N to D', '1-2''', 'Red', 'JJASO', 'sunny-native', true)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'blanket-flower.jpeg', cdn || '/blanket-flower.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 40);

  -- Big Bluestem (grass)
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Big Bluestem', 'Andropogon gerardii', 'Minnesota''s iconic prairie grass, 6'' tall by fall.', 'P', 'N to D', '4-6''', 'Green', 'ASO', 'grasses-sedges', false)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'big-bluestem.jpeg', cdn || '/big-bluestem.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 50);

  -- Blue Grama (grass)
  insert into plants (site_id, common_name, botanical_name, description, sun, soil, height, color, bloom_months, category, is_pollinator)
  values (v_site_id, 'Blue Grama', 'Bouteloua gracilis', 'Short prairie grass with eyelash seed heads.', 'P', 'D', '1-2''', 'Green', 'JA', 'grasses-sedges', false)
  returning id into v_plant_id;
  insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
  values (v_plant_id, v_site_id, 'blue-grama.jpeg', cdn || '/blue-grama.jpeg', true, 'user-upload', 'own');
  insert into sale_plants (sale_id, plant_id, site_id, price_cents, sort_order) values (v_sale_id, v_plant_id, v_site_id, 225, 60);
end $$;

-- Dev admin user — lets the /admin page work immediately on DB reset.
-- Password: plants!   Never use this in a real deployment.
insert into auth.users (
  instance_id, id, aud, role, email,
  encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data,
  -- GoTrue rejects NULLs in these text columns; seed empty strings.
  confirmation_token, recovery_token,
  email_change_token_new, email_change,
  created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated', 'authenticated',
  'admin@unity.test',
  crypt('plants!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  '', '', '', '',
  now(), now()
);

insert into site_members (site_id, user_id, role)
select
  (select id from sites where slug = 'unity-church'),
  (select id from auth.users where email = 'admin@unity.test'),
  'owner';

-- Make Paul a platform admin locally so he can run platform-admin ops.
insert into platform_admins (user_id)
select id from auth.users where email = 'admin@unity.test';

-- Two pending orders via the create_order RPC so the admin page has
-- something to render on first boot.
do $$
declare
  v_sale_id uuid;
  v_sp_ids uuid[];
begin
  select id into v_sale_id from sales where status = 'open';
  select array_agg(id order by sort_order) into v_sp_ids
    from sale_plants where sale_id = v_sale_id;

  perform create_order(
    v_sale_id,
    'Jane Smith',
    'jane@example.com',
    '612-555-1234',
    'Arriving around 10am Saturday.',
    jsonb_build_array(
      jsonb_build_object('sale_plant_id', v_sp_ids[1], 'quantity', 3),
      jsonb_build_object('sale_plant_id', v_sp_ids[2], 'quantity', 2),
      jsonb_build_object('sale_plant_id', v_sp_ids[3], 'quantity', 1)
    )
  );

  perform create_order(
    v_sale_id,
    'Bob Jones',
    'bob@example.com',
    null,
    null,
    jsonb_build_array(
      jsonb_build_object('sale_plant_id', v_sp_ids[4], 'quantity', 5)
    )
  );
end $$;
