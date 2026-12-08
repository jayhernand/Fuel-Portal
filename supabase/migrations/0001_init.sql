-- Fuel Sports Performance: athlete portal schema
-- Roles: 'coach' (staff, full access) and 'athlete' (sees only their own data).

create table public.coach_allowlist (
  email text primary key,
  added_at timestamptz not null default now()
);
alter table public.coach_allowlist enable row level security;
-- No policies: only the service role / SQL editor can read or change the allowlist.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'athlete' check (role in ('coach', 'athlete')),
  full_name text not null default '',
  email text not null default '',
  sport text,
  position text,
  team text,
  grad_year int,
  date_of_birth date,
  height_in numeric,
  weight_lb numeric,
  bats text,
  throws text,
  coach_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  test_type text not null default 'proteus',
  title text not null default 'Proteus Power Profile',
  tested_on date not null default current_date,
  published boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tests_athlete_idx on public.tests (athlete_id, tested_on desc);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  phase text,
  overview text,
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  days jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programs_athlete_idx on public.programs (athlete_id, created_at desc);

-- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger tests_touch before update on public.tests for each row execute function public.touch_updated_at();
create trigger programs_touch before update on public.programs for each row execute function public.touch_updated_at();

-- Is the current user a coach? Lives in a private schema so it is not exposed as an API endpoint.
create schema if not exists private;
create function private.is_coach() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'coach');
$$;
grant usage on schema private to authenticated;
grant execute on function private.is_coach() to authenticated;

-- New auth user -> profile.
--  * Accounts created by a coach through the admin function carry app_metadata.fuel_role
--    (app_metadata can only be set with the service role key, never by the person signing up).
--  * Self sign-up is only allowed for emails on the coach allowlist.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  assigned text := new.raw_app_meta_data ->> 'fuel_role';
begin
  if assigned is null then
    if exists (select 1 from public.coach_allowlist where lower(email) = lower(new.email)) then
      assigned := 'coach';
    else
      raise exception 'Sign-up is by invitation only. Ask Fuel Sports Performance staff for an account.';
    end if;
  end if;
  if assigned not in ('coach', 'athlete') then
    raise exception 'Invalid role';
  end if;
  insert into public.profiles (id, role, full_name, email)
  values (new.id, assigned, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.email, ''));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security
alter table public.profiles enable row level security;
alter table public.tests enable row level security;
alter table public.programs enable row level security;

create policy "profiles: read own or coach" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_coach()));
create policy "profiles: coach update" on public.profiles for update to authenticated
  using ((select private.is_coach())) with check ((select private.is_coach()));
-- Athletes cannot edit their profile directly (it would let them change their role);
-- profile edits go through coaches. Inserts/deletes happen via the auth trigger and admin function.

create policy "tests: athlete reads own published, coach reads all" on public.tests for select to authenticated
  using ((athlete_id = (select auth.uid()) and published) or (select private.is_coach()));
create policy "tests: coach insert" on public.tests for insert to authenticated
  with check ((select private.is_coach()));
create policy "tests: coach update" on public.tests for update to authenticated
  using ((select private.is_coach())) with check ((select private.is_coach()));
create policy "tests: coach delete" on public.tests for delete to authenticated
  using ((select private.is_coach()));

create policy "programs: athlete reads own non-draft, coach reads all" on public.programs for select to authenticated
  using ((athlete_id = (select auth.uid()) and status <> 'draft') or (select private.is_coach()));
create policy "programs: coach insert" on public.programs for insert to authenticated
  with check ((select private.is_coach()));
create policy "programs: coach update" on public.programs for update to authenticated
  using ((select private.is_coach())) with check ((select private.is_coach()));
create policy "programs: coach delete" on public.programs for delete to authenticated
  using ((select private.is_coach()));
