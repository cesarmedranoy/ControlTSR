-- =============================================================================
-- Migración 0003 — Reporte estilo "GPS Map Camera" por ÍTEM (RF-08 v2)
--
-- Guarda los metadatos GPS de cada foto de llenado (para estamparla como la
-- empresa: fecha, dirección, altitud, velocidad, placa, número de índice) y el
-- estado del PPT acumulativo por ítem + contrato (4 fotos por slide).
--
-- Ejecutar en: Supabase > SQL Editor.
-- =============================================================================

-- Número de índice global, único y creciente por cada foto.
CREATE SEQUENCE IF NOT EXISTS seq_indice_foto START 1;

-- Función para obtener el siguiente índice (la llama el servicio Python por RPC).
CREATE OR REPLACE FUNCTION nextval_indice()
RETURNS BIGINT LANGUAGE sql AS $$ SELECT nextval('seq_indice_foto'); $$;

-- Metadatos de cada foto de llenado del reporte.
CREATE TABLE IF NOT EXISTS fotos_reporte (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  viaje_id      INTEGER REFERENCES viajes(id) ON DELETE CASCADE,
  item          INTEGER NOT NULL,
  contrato_id   INTEGER REFERENCES contratos(id),
  placa         TEXT,
  url_original  TEXT,
  url_estampada TEXT,
  indice        INTEGER,
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  altitud       DOUBLE PRECISION,
  velocidad     DOUBLE PRECISION,
  direccion     TEXT,
  distrito      TEXT,
  provincia     TEXT,
  capturada_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (viaje_id)
);

CREATE INDEX IF NOT EXISTS idx_fotos_reporte_item
  ON fotos_reporte(item, contrato_id, capturada_at);

-- Estado del PPT acumulativo por ítem + contrato.
CREATE TABLE IF NOT EXISTS reportes_item (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item                  INTEGER NOT NULL,
  contrato_id           INTEGER REFERENCES contratos(id),
  ruta_archivo          TEXT,
  total_slides          INTEGER NOT NULL DEFAULT 0,
  total_fotos           INTEGER NOT NULL DEFAULT 0,
  ultima_actualizacion  TIMESTAMPTZ,
  UNIQUE (item, contrato_id)
);
