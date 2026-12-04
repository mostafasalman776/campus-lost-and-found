-- OPTIONAL demo data. Do not run in production.
-- Creates two verified demo accounts and a few found-item posts so the feed,
-- search and contact flow can be exercised immediately.
-- Password for both accounts: CampusDemo123!

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    'finder.demo@example.com', crypt('CampusDemo123!', gen_salt('bf')), now(),
    '{"full_name":"Lina Finder"}'::jsonb, now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
    'owner.demo@example.com', crypt('CampusDemo123!', gen_salt('bf')), now(),
    '{"full_name":"Omar Owner"}'::jsonb, now(), now()
  )
on conflict (email) do nothing;

-- The on_auth_user_created trigger creates the matching profiles.
insert into public.found_items (user_id, title, description, category, image_url, location_found, date_found, status)
select
  (select id from auth.users where email = 'finder.demo@example.com'),
  v.title, v.description, v.category, v.image_url, v.location_found, v.date_found, 'Active'
from (values
  (
    'Black wireless headphones',
    'Found a pair of over-ear headphones on the seat next to the window. No visible damage.',
    'Electronics',
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=80',
    'Library, 2nd floor',
    current_date - 1
  ),
  (
    'Blue backpack with keychain',
    'Blue backpack left near the entrance. Contains notebooks and a small keychain.',
    'Bags & Backpacks',
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=80',
    'Main gate',
    current_date - 2
  ),
  (
    'Student ID card',
    'ID card found outside the lecture hall. Name is partially visible.',
    'Accessories',
    'https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=900&q=80',
    'Science Building, Room 204',
    current_date - 3
  )
) as v(title, description, category, image_url, location_found, date_found)
where not exists (select 1 from public.found_items);
