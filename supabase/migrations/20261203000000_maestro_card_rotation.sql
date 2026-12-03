create table if not exists public.maestro_card_rotation_state (
  id integer primary key check (id = 1),
  current_card_id text not null,
  last_rotation_date date,
  updated_at timestamptz not null default now()
);

insert into public.maestro_card_rotation_state (id, current_card_id)
values (1, 'basile')
on conflict (id) do nothing;

alter table public.maestro_card_rotation_state enable row level security;

drop policy if exists "Authenticated users can read maestro card" on public.maestro_card_rotation_state;
create policy "Authenticated users can read maestro card"
  on public.maestro_card_rotation_state
  for select to authenticated
  using (true);

revoke insert, update, delete on public.maestro_card_rotation_state from anon, authenticated;
grant select on public.maestro_card_rotation_state to authenticated;
