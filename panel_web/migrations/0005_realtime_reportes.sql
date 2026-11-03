-- 0005_realtime_reportes.sql
-- Publica reportes_item en Realtime para que el panel se actualice SOLO en el
-- momento exacto en que el PPT termina de generarse (sin recargar a mano).
-- Pegar en Supabase -> SQL Editor -> Run (una sola vez).

alter publication supabase_realtime add table public.reportes_item;

alter table public.reportes_item enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'reportes_item' and policyname = 'realtime_read'
  ) then
    create policy realtime_read on public.reportes_item for select using (true);
  end if;
end $$;
