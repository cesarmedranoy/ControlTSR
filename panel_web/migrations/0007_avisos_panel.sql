-- =============================================================================
-- Migración 0007 — Tiempo real sin exponer datos con la clave pública
--
-- Problema: 0004/0005 daban SELECT a cualquiera (clave anon, que viaja al
-- navegador) sobre viajes, GPS, fotos, auditoría, cisternas y reportes_item,
-- para que el panel recibiera los cambios por Realtime. Desde la consola del
-- navegador se podían leer esos datos.
--
-- Solución: el panel solo necesita saber QUE algo cambió (luego vuelve a pedir
-- los datos al servidor con su sesión). Los triggers actualizan una tabla de
-- avisos que guarda solo el nombre de la tabla y la hora; esa es la única
-- publicada y legible. Las tablas con datos quedan cerradas a la clave anon.
--
-- Idempotente. Ejecutar en: Supabase > SQL Editor.
-- =============================================================================

CREATE TABLE IF NOT EXISTS avisos_panel (
  tabla        TEXT PRIMARY KEY,
  cambiado_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE avisos_panel ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename = 'avisos_panel' AND policyname = 'avisos_lectura') THEN
    CREATE POLICY avisos_lectura ON avisos_panel FOR SELECT USING (true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION avisar_cambio_panel()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO avisos_panel (tabla, cambiado_at) VALUES (TG_TABLE_NAME, NOW())
  ON CONFLICT (tabla) DO UPDATE SET cambiado_at = EXCLUDED.cambiado_at;
  RETURN NULL;
END $$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['viajes','fotos_reporte','reportes_item','auditoria','cisternas'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS aviso_panel ON public.%I', t);
    EXECUTE format('CREATE TRIGGER aviso_panel AFTER INSERT OR UPDATE OR DELETE ON public.%I
                    FOR EACH STATEMENT EXECUTE FUNCTION avisar_cambio_panel()', t);
  END LOOP;
END $$;

-- Cerrar la lectura pública y sacar las tablas con datos de Realtime.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['viajes','fotos_reporte','ubicaciones_gps','auditoria','cisternas','reportes_item'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS realtime_read ON public.%I', t);
    IF EXISTS (SELECT 1 FROM pg_publication_tables
               WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', t);
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                 WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'avisos_panel') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.avisos_panel;
  END IF;
END $$;
