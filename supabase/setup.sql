-- Kanvas: one-time database setup. Paste all of this into Supabase > SQL Editor > New query, then press Run.
-- Each studio sees only its own data. Safe to run again.

create table if not exists public.studios (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now()
);

create table if not exists public.members (
  studio_id uuid references public.studios(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz default now(),
  primary key (studio_id, user_id)
);

create table if not exists public.invites (
  studio_id uuid references public.studios(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('owner','member')),
  invited_by uuid default auth.uid(),
  created_at timestamptz default now(),
  primary key (studio_id, email)
);

-- every saved thing (settings, price list, leads, each project) is one row of JSON
create table if not exists public.docs (
  studio_id uuid references public.studios(id) on delete cascade,
  key text not null,
  data jsonb,
  updated_by uuid,
  updated_at timestamptz default now(),
  primary key (studio_id, key)
);

create or replace function public.is_member(sid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from members where studio_id = sid and user_id = auth.uid());
$$;

create or replace function public.is_owner(sid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from members where studio_id = sid and user_id = auth.uid() and role = 'owner');
$$;

create or replace function public.create_studio(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into studios(name, created_by) values (p_name, auth.uid()) returning id into sid;
  insert into members(studio_id, user_id, email, role) values (sid, auth.uid(), lower(auth.jwt()->>'email'), 'owner');
  return sid;
end $$;

-- when someone signs in, any invites for their email turn into memberships
create or replace function public.accept_invites() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into members(studio_id, user_id, email, role)
    select studio_id, auth.uid(), email, role from invites where email = lower(auth.jwt()->>'email')
  on conflict do nothing;
  delete from invites where email = lower(auth.jwt()->>'email');
end $$;

revoke all on function public.create_studio(text) from public, anon;
revoke all on function public.accept_invites() from public, anon;
grant execute on function public.create_studio(text) to authenticated;
grant execute on function public.accept_invites() to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_owner(uuid) to authenticated;

-- newer Supabase projects do not expose new tables automatically, so grant them to signed-in users (the rules below still apply)
grant select, update on public.studios to authenticated;
grant select, delete on public.members to authenticated;
grant select, insert, update, delete on public.invites to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

alter table public.studios enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.docs enable row level security;

drop policy if exists studios_read on public.studios;
drop policy if exists studios_rename on public.studios;
create policy studios_read on public.studios for select to authenticated using (is_member(id));
create policy studios_rename on public.studios for update to authenticated using (is_owner(id));

drop policy if exists members_read on public.members;
drop policy if exists members_remove on public.members;
create policy members_read on public.members for select to authenticated using (is_member(studio_id));
create policy members_remove on public.members for delete to authenticated using (is_owner(studio_id) or user_id = auth.uid());

drop policy if exists invites_read on public.invites;
drop policy if exists invites_add on public.invites;
drop policy if exists invites_change on public.invites;
drop policy if exists invites_remove on public.invites;
create policy invites_read on public.invites for select to authenticated using (is_member(studio_id));
create policy invites_add on public.invites for insert to authenticated with check (is_owner(studio_id));
create policy invites_change on public.invites for update to authenticated using (is_owner(studio_id));
create policy invites_remove on public.invites for delete to authenticated using (is_owner(studio_id));

drop policy if exists docs_read on public.docs;
drop policy if exists docs_add on public.docs;
drop policy if exists docs_change on public.docs;
drop policy if exists docs_remove on public.docs;
create policy docs_read on public.docs for select to authenticated using (is_member(studio_id));
create policy docs_add on public.docs for insert to authenticated with check (is_member(studio_id));
create policy docs_change on public.docs for update to authenticated using (is_member(studio_id)) with check (is_member(studio_id));
create policy docs_remove on public.docs for delete to authenticated using (is_member(studio_id));
