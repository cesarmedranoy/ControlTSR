-- =============================================================================
-- Migración 0006 — Revisión y corrección de reportes desde el panel (HU-13..15)
--
-- reporte_versiones: copia del estado de la página (fotos_reporte) ANTES de
--   cada corrección, para poder volver atrás (HU-14).
-- reportes_revision: reportes (placa + contrato) marcados como "listo para
--   SEDAPAL" (HU-15). Cualquier corrección posterior quita la marca.
--
-- ADITIVA e idempotente. Ejecutar en: Supabase > SQL Editor.
-- =============================================================================

CREATE TABLE IF NOT EXISTS reporte_versiones (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  viaje_id     INTEGER NOT NULL REFERENCES viajes(id) ON DELETE CASCADE,
  version      INTEGER NOT NULL,
  cambio       TEXT NOT NULL,
  datos        JSONB,            -- fila de fotos_reporte antes del cambio (NULL = no existía)
  admin_email  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (viaje_id, version)
);

CREATE INDEX IF NOT EXISTS idx_reporte_versiones_viaje
  ON reporte_versiones(viaje_id, version DESC);

CREATE TABLE IF NOT EXISTS reportes_revision (
  placa        TEXT NOT NULL REFERENCES cisternas(placa) ON DELETE CASCADE,
  contrato_id  INTEGER NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  marcado_por  TEXT,
  marcado_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (placa, contrato_id)
);
