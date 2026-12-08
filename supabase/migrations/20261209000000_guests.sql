-- =====================================================================
-- Gästeliste nur für das Brautpaar: Name, Altersgruppe, wessen Gast, Einladung verschickt.
-- Kein Gastzugriff: anon hat keine Rechte, authenticated nur mit is_admin().
-- Einmal im Supabase-SQL-Editor ausführen (idempotent).
-- =====================================================================

create table if not exists guests (
  id         uuid primary key,
  name       text not null check (char_length(name) between 1 and 60),
  age        text not null default 'adult' check (age in ('adult', 'child', 'baby')),
  side       text not null default 'beide' check (side in ('matschi', 'schlumpfine', 'beide')),
  note       text not null default '' check (char_length(note) <= 200),
  invited    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table guests add column if not exists invited boolean not null default false;

alter table guests enable row level security;
revoke all on guests from anon;

drop policy if exists guests_admin on guests;
create policy guests_admin on guests for all to authenticated using (is_admin()) with check (is_admin());

grant all on guests to authenticated;

notify pgrst, 'reload schema';
