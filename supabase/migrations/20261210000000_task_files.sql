-- =====================================================================
-- Dateianhänge an Aufgaben (nur Brautpaar).
-- Dateien liegen im privaten Storage-Bucket "task-files" unter
-- <task_id>/<file_id>-<name>; Metadaten in task_files. Zugriff nur mit
-- is_admin(), Download über kurzlebige signierte URLs.
-- Einmal im Supabase-SQL-Editor ausführen (idempotent).
-- =====================================================================

create table if not exists task_files (
  id         uuid primary key,
  task_id    uuid not null references tasks(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 200),
  path       text not null unique,
  size       bigint not null check (size >= 0),
  mime       text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists task_files_task_idx on task_files(task_id);

alter table task_files enable row level security;
revoke all on task_files from anon;
drop policy if exists task_files_admin on task_files;
create policy task_files_admin on task_files for all to authenticated using (is_admin()) with check (is_admin());
grant all on task_files to authenticated;

-- Privater Bucket, max. 25 MB pro Datei
insert into storage.buckets (id, name, public, file_size_limit)
values ('task-files', 'task-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists task_files_admin_select on storage.objects;
drop policy if exists task_files_admin_insert on storage.objects;
drop policy if exists task_files_admin_update on storage.objects;
drop policy if exists task_files_admin_delete on storage.objects;
create policy task_files_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'task-files' and public.is_admin());
create policy task_files_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'task-files' and public.is_admin());
create policy task_files_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'task-files' and public.is_admin());
create policy task_files_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'task-files' and public.is_admin());

notify pgrst, 'reload schema';
