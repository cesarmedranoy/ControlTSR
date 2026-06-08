-- 0004_realtime.sql
-- (OPCIONAL) Hace que el panel admin se actualice de forma INSTANTÁNEA cuando
-- ocurre una acción en la app, en vez de esperar el refresco de respaldo (~4s).
--
-- El panel ya funciona en vivo sin esto (refresco por intervalo). Esta migración
-- solo habilita el "trigger" en tiempo real (Supabase Realtime) sobre las tablas
-- clave, para que los cambios lleguen al instante.
--
-- Cómo aplicar: pega este archivo en Supabase → SQL Editor → Run.

-- 1) Publicar las tablas en el canal de Realtime.
alter publication supabase_realtime add table public.viajes;
alter publication supabase_realtime add table public.fotos_reporte;
alter publication supabase_realtime add table public.ubicaciones_gps;
alter publication supabase_realtime add table public.auditoria;

-- 2) Realtime entrega cambios a clientes anónimos solo si hay política de lectura.
--    Habilitamos RLS y damos SELECT de solo lectura (el panel usa service_role
--    para todo lo demás, así que esto no afecta la seguridad de escritura).
alter table public.viajes            enable row level security;
alter table public.fotos_reporte     enable row level security;
alter table public.ubicaciones_gps   enable row level security;
alter table public.auditoria         enable row level security;

do $$
begin
  -- viajes
  if not exists (select 1 from pg_policies where tablename='viajes' and policyname='realtime_read') then
    create policy realtime_read on public.viajes for select using (true);
  end if;
  -- fotos_reporte
  if not exists (select 1 from pg_policies where tablename='fotos_reporte' and policyname='realtime_read') then
    create policy realtime_read on public.fotos_reporte for select using (true);
  end if;
  -- ubicaciones_gps
  if not exists (select 1 from pg_policies where tablename='ubicaciones_gps' and policyname='realtime_read') then
    create policy realtime_read on public.ubicaciones_gps for select using (true);
  end if;
  -- auditoria
  if not exists (select 1 from pg_policies where tablename='auditoria' and policyname='realtime_read') then
    create policy realtime_read on public.auditoria for select using (true);
  end if;
end $$;
