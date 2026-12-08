-- =====================================================================
-- Aufgaben-Board nur für das Brautpaar: Themen (topics) und Aufgaben
-- (tasks) mit optionalem Thema als Parent. Kein Gastzugriff: anon hat
-- keine Rechte, authenticated nur mit is_admin().
-- Einmal im Supabase-SQL-Editor ausführen (idempotent).
-- =====================================================================

create table if not exists task_topics (
  id         uuid primary key,
  name       text not null check (char_length(name) between 1 and 40),
  color      int  not null default 0 check (color between 0 and 6),
  ord        int  not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  id          uuid primary key,
  title       text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  status      text not null default 'open' check (status in ('open', 'doing', 'done')),
  topic_id    uuid references task_topics(id) on delete set null,
  assignee    text check (assignee in ('matschi', 'schlumpfine', 'beide')),
  due         date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tasks_topic_idx on tasks(topic_id);

-- Nachträglich ergänzt (falls die Tabellen schon ohne diese Spalten angelegt wurden):
-- Themen-Beschreibung, manuelle Reihenfolge, Mithelfer, Checkliste, Kosten, Wartet-auf innerhalb einer Spalte (Fractional Index).
alter table task_topics add column if not exists description text not null default '' check (char_length(description) <= 1000);
alter table tasks       add column if not exists ord double precision not null default 0;
-- Mithelfer: freie Namen (keine Verknüpfung zu Gästen)
alter table tasks       add column if not exists helpers text[] not null default '{}' check (cardinality(helpers) <= 20);
-- Checkliste [{id, text, done}], Kosten (EUR), "Wartet auf …"
alter table tasks       add column if not exists checklist jsonb not null default '[]'
  check (jsonb_typeof(checklist) = 'array' and jsonb_array_length(checklist) <= 50);
alter table tasks       add column if not exists cost_planned numeric(10,2) check (cost_planned >= 0);
alter table tasks       add column if not exists cost_actual  numeric(10,2) check (cost_actual >= 0);
alter table tasks       add column if not exists waiting_for text not null default '' check (char_length(waiting_for) <= 80);

alter table task_topics enable row level security;
alter table tasks       enable row level security;
revoke all on task_topics, tasks from anon;

drop policy if exists task_topics_admin on task_topics;
drop policy if exists tasks_admin on tasks;
create policy task_topics_admin on task_topics for all to authenticated using (is_admin()) with check (is_admin());
create policy tasks_admin       on tasks       for all to authenticated using (is_admin()) with check (is_admin());

grant all on task_topics, tasks to authenticated;

notify pgrst, 'reload schema';
