-- Run once in your Supabase project's SQL editor.
create table public.runs (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 16),
  score int not null check (score between 0 and 200000),
  wave int not null check (wave between 0 and 20),
  kills int not null check (kills between 0 and 5000),
  time int not null check (time between 0 and 36000),
  robot text not null check (robot in ('scout','tank','engineer','phantom','lancer','tesla','inferno')),
  arena text not null check (arena in ('scrapyard','reactor','factory')),
  coop boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.runs (arena, score desc);
alter table public.runs enable row level security;
-- Anyone can read and add runs. Nobody can edit or delete them from the game.
create policy "read runs" on public.runs for select to anon using (true);
create policy "post runs" on public.runs for insert to anon with check (true);
grant select, insert on public.runs to anon;

-- Already set up from an older version? Run only these two lines to allow the new robots:
-- alter table public.runs drop constraint runs_robot_check;
-- alter table public.runs add constraint runs_robot_check check (robot in ('scout','tank','engineer','phantom','lancer','tesla','inferno'));
