-- RSVPs for the wedding site.
-- Run this once in the Supabase SQL editor.
--
-- Before you run it, replace you@example.com with the email you will sign in with.
-- Add a second insert if Taylor should have a separate login.
--
-- Then, in the Supabase dashboard:
-- 1. Authentication → Users → Add user, with that same email and a password.
-- 2. Turn off public sign-ups (Authentication → Sign In / Providers, or Settings),
--    so strangers cannot create an account and try the admin page.
-- 3. Copy the project URL and the anon key into js/config.js.
--    Never put the service_role key in the website.
--
-- Guests can add a row. They cannot read the list.
-- Only emails in public.admins can read it, and only while signed in.
-- The Supabase table editor still shows every row to you, because the dashboard
-- connects as the database owner.

create table if not exists public.admins (
  email text primary key
);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 200),
  email text check (
    email is null
    or (
      email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
      and char_length(email) <= 320
    )
  ),
  attending boolean not null,
  party_names text check (party_names is null or char_length(party_names) <= 2000),
  notes text check (notes is null or char_length(notes) <= 2000)
);

-- Existing projects created the email column as required. The party RSVP
-- no longer asks for an email, so allow a blank value.
alter table public.rsvps alter column email drop not null;

create index if not exists rsvps_created_at_idx
  on public.rsvps (created_at desc);

insert into public.admins (email)
values ('you@example.com')
on conflict (email) do nothing;

alter table public.admins enable row level security;
alter table public.rsvps enable row level security;

revoke all on public.admins from anon, authenticated;
revoke all on public.rsvps from anon, authenticated;
grant insert on public.rsvps to anon, authenticated;
grant select on public.rsvps to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "anyone can submit an rsvp" on public.rsvps;
create policy "anyone can submit an rsvp"
  on public.rsvps
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "admins can read rsvps" on public.rsvps;
create policy "admins can read rsvps"
  on public.rsvps
  for select
  to authenticated
  using (public.is_admin());
