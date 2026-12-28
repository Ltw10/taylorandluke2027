-- Admin-controlled switch for the public RSVP form.
-- wedding.settings stays private. Guests can only read the boolean
-- through public.wedding_rsvp_open(). Signed-in admins change it
-- through public.set_wedding_rsvp_open().

create table wedding.settings (
  id boolean primary key default true,
  rsvp_open boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint wedding_settings_singleton check (id)
);

comment on table wedding.settings is
  'Site settings. rsvp_open controls whether guests can send a reply.';

insert into wedding.settings (id, rsvp_open)
values (true, false);

alter table wedding.settings enable row level security;

revoke all on table wedding.settings from public, anon, authenticated, service_role;

create function wedding.rsvp_is_open()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select settings.rsvp_open from wedding.settings where settings.id),
    false
  );
$$;

revoke all on function wedding.rsvp_is_open() from public, anon, authenticated;

create function public.wedding_rsvp_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select wedding.rsvp_is_open();
$$;

revoke all on function public.wedding_rsvp_open() from public;
grant execute on function public.wedding_rsvp_open() to anon, authenticated;

create function public.set_wedding_rsvp_open(is_open boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.wedding_is_admin() then
    raise exception 'not allowed';
  end if;

  update wedding.settings
  set rsvp_open = is_open,
      updated_at = now()
  where id;

  return wedding.rsvp_is_open();
end;
$$;

revoke all on function public.set_wedding_rsvp_open(boolean) from public, anon;
grant execute on function public.set_wedding_rsvp_open(boolean) to authenticated;

create or replace function public.lookup_wedding_party(guest_name text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text;
  matched bigint[];
  chosen bigint;
begin
  if not wedding.rsvp_is_open() then
    return jsonb_build_object('status', 'closed');
  end if;

  if not exists (select 1 from wedding.guests) then
    return jsonb_build_object('status', 'not_ready');
  end if;

  q := wedding.normalize_name(guest_name);
  if q is null then
    return jsonb_build_object('status', 'empty');
  end if;

  select array_agg(distinct g.party_id)
    into matched
  from wedding.guests g
  where wedding.normalize_name(g.full_name) = q;

  if matched is null then
    select array_agg(distinct g.party_id)
      into matched
    from wedding.guests g
    where split_part(wedding.normalize_name(g.full_name), ' ', 1) = q
       or reverse(split_part(reverse(wedding.normalize_name(g.full_name)), ' ', 1)) = q;
  end if;

  if matched is null or cardinality(matched) = 0 then
    return jsonb_build_object('status', 'none');
  end if;

  if cardinality(matched) > 1 then
    return jsonb_build_object('status', 'ambiguous');
  end if;

  chosen := matched[1];

  return jsonb_build_object(
    'status', 'ok',
    'party_id', chosen,
    'guests', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', g.id,
            'name', g.full_name,
            'placeholder', wedding.is_placeholder(g.full_name)
          )
          order by g.sort_order, g.id
        ),
        '[]'::jsonb
      )
      from wedding.guests g
      where g.party_id = chosen
    )
  );
end;
$$;

create or replace function public.suggest_wedding_guests(guest_name text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text;
begin
  if not wedding.rsvp_is_open() then
    return '[]'::jsonb;
  end if;

  q := wedding.normalize_name(guest_name);
  if q is null or char_length(q) < 2 then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(matched.full_name order by matched.full_name)
    from (
      select distinct g.full_name
      from wedding.guests g
      where not wedding.is_placeholder(g.full_name)
        and (
          wedding.normalize_name(g.full_name) like q || '%'
          or wedding.normalize_name(g.full_name) like '% ' || q || '%'
        )
      order by g.full_name
      limit 8
    ) as matched
  ), '[]'::jsonb);
end;
$$;

create or replace function public.submit_wedding_rsvp(guest_name text, replies jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen bigint;
  reply jsonb;
  listed text;
  display_name text;
  attending boolean;
  dietary text;
  coming text[] := '{}';
  unable text[] := '{}';
  note_lines text[] := '{}';
  expected integer;
  seen_names text[] := '{}';
  any_coming boolean := false;
begin
  if not wedding.rsvp_is_open() then
    raise exception 'rsvp closed';
  end if;

  chosen := wedding.find_party_id(guest_name);
  if chosen is null then
    raise exception 'party not found';
  end if;

  if replies is null or jsonb_typeof(replies) <> 'array' then
    raise exception 'invalid replies';
  end if;

  select count(*) into expected from wedding.guests g where g.party_id = chosen;
  if jsonb_array_length(replies) <> expected then
    raise exception 'reply does not match party';
  end if;

  for reply in select value from jsonb_array_elements(replies)
  loop
    listed := btrim(coalesce(reply ->> 'listed_name', ''));
    display_name := btrim(coalesce(reply ->> 'name', listed));
    attending := coalesce((reply ->> 'attending')::boolean, false);
    dietary := nullif(btrim(coalesce(reply ->> 'dietary', '')), '');

    if listed = any(seen_names) then
      raise exception 'duplicate guest';
    end if;
    seen_names := seen_names || listed;

    if not exists (
      select 1
      from wedding.guests g
      where g.party_id = chosen
        and g.full_name = listed
    ) then
      raise exception 'guest is not on this invitation';
    end if;

    if attending and wedding.is_placeholder(listed) and (display_name = '' or wedding.is_placeholder(display_name)) then
      raise exception 'guest name required';
    end if;

    if display_name = '' then
      display_name := listed;
    end if;

    if char_length(display_name) > 200 or (dietary is not null and char_length(dietary) > 500) then
      raise exception 'reply is too long';
    end if;

    if attending then
      any_coming := true;
      coming := coming || display_name;
      note_lines := note_lines || (display_name || ': ' || coalesce(dietary, 'None'));
    else
      unable := unable || listed;
    end if;
  end loop;

  insert into wedding.rsvps (lookup_name, party_id, attending, party_names, notes, replies)
  values (
    btrim(guest_name),
    chosen,
    any_coming,
    'Coming: ' || coalesce(nullif(array_to_string(coming, ', '), ''), 'None')
      || E'\nUnable: ' || coalesce(nullif(array_to_string(unable, ', '), ''), 'None'),
    case when any_coming then array_to_string(note_lines, E'\n') else null end,
    replies
  );
end;
$$;
