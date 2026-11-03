-- 0004_realtime.sql
-- Hace que el panel admin se actualice de forma INSTANTÁNEA (push) cuando ocurre
-- una acción en la app, en vez de esperar el refresco de respaldo.
--
-- Cómo aplicar: Supabase -> SQL Editor -> pega esto -> Run.  (Es de una sola vez.)
--
-- Seguridad: solo se publican tablas SIN datos sensibles (viajes, fotos, GPS,
-- auditoría, cisternas). NO se incluye sesiones_activas (contiene tokens).
-- El backend usa service_role y omite RLS, así que esto no afecta la escritura.

-- 1) Publicar las tablas en el canal de Realtime.
alter publication supabase_realtime add table public.viajes;
alter publication supabase_realtime add table public.fotos_reporte;
alter publication supabase_realtime add table public.ubicaciones_gps;
alter publication supabase_realtime add table public.auditoria;
alter publication supabase_realtime add table public.cisternas;

-- 2) Realtime entrega los cambios a clientes anónimos solo si hay política de
--    lectura. Habilitamos RLS y damos SELECT de solo lectura en esas tablas.
alter table public.viajes          enable row level security;
alter table public.fotos_reporte   enable row level security;
alter table public.ubicaciones_gps enable row level security;
alter table public.auditoria       enable row level security;
alter table public.cisternas       enable row level security;

do $$
declare t text;
begin
  foreach t in array array['viajes','fotos_reporte','ubicaciones_gps','auditoria','cisternas']
  loop
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = 'realtime_read'
    ) then
      execute format('create policy realtime_read on public.%I for select using (true);', t);
    end if;
  end loop;
end $$;
