create table public.income (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(10,2) not null,
  category text not null,
  description text,
  income_date date not null default current_date,
  created_at timestamptz not null default now()
);
alter table public.income enable row level security;
create policy "own income all" on public.income for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
