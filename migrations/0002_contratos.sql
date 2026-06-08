-- =============================================================================
-- Migración 0002 — Contratos + PPT que reinicia por contrato
--
-- Reintroduce la tabla 'contratos' (ítems 9 y 10 con SEDAPAL) y hace que el
-- reporte PPT sea por (placa, contrato). Así, al iniciar un contrato nuevo, la
-- cisterna empieza un PowerPoint nuevo (se "reinicia").
--
-- ADITIVA e idempotente. Ejecutar en: Supabase > SQL Editor.
-- =============================================================================

-- 1) Tabla de contratos ------------------------------------------------------
CREATE TABLE IF NOT EXISTS contratos (
  id            SERIAL PRIMARY KEY,
  item          INTEGER NOT NULL CHECK (item IN (9, 10)),
  numero        TEXT NOT NULL,
  zona          TEXT,
  fecha_inicio  DATE NOT NULL,
  fecha_fin     DATE NOT NULL,
  activo        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO contratos (item, numero, zona, fecha_inicio, fecha_fin, activo)
SELECT v.item, v.numero, v.zona, v.fi, v.ff, TRUE
FROM (VALUES
  (9,  'CTR-2026-09', 'Huanta - San Juan de Lurigancho', DATE '2026-01-01', DATE '2026-12-31'),
  (10, 'CTR-2026-10', 'CR-27 - La Molina',               DATE '2026-01-01', DATE '2026-12-31')
) AS v(item, numero, zona, fi, ff)
WHERE NOT EXISTS (SELECT 1 FROM contratos WHERE contratos.item = v.item);

-- 2) ppt_reportes ahora es por (placa, contrato) -----------------------------
ALTER TABLE ppt_reportes ADD COLUMN IF NOT EXISTS contrato_id INTEGER REFERENCES contratos(id);

-- Asignar a las filas existentes el contrato activo de su ítem.
UPDATE ppt_reportes p
   SET contrato_id = ct.id
  FROM contratos ct
  JOIN cisternas ci ON ci.item = ct.item
 WHERE ci.placa = p.placa AND ct.activo AND p.contrato_id IS NULL;

-- Cambiar la PK de 'placa' a una surrogate 'id', y unicidad (placa, contrato).
ALTER TABLE ppt_reportes DROP CONSTRAINT IF EXISTS ppt_reportes_pkey;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ppt_reportes' AND column_name = 'id'
  ) THEN
    ALTER TABLE ppt_reportes ADD COLUMN id BIGINT GENERATED ALWAYS AS IDENTITY;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'ppt_reportes' AND constraint_type = 'PRIMARY KEY'
  ) THEN
    ALTER TABLE ppt_reportes ADD PRIMARY KEY (id);
  END IF;
END $$;

ALTER TABLE ppt_reportes DROP CONSTRAINT IF EXISTS ppt_reportes_placa_contrato_uq;
ALTER TABLE ppt_reportes
  ADD CONSTRAINT ppt_reportes_placa_contrato_uq UNIQUE (placa, contrato_id);
