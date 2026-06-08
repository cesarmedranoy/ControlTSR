-- =============================================================================
-- Migración 0001 — Perfil (RF-07)   [alineada al esquema REAL]
--
-- El esquema real de 'cisternas' ya tiene: placa, item, capacidad_litros (NOT
-- NULL), estado, activo, created_at, updated_at. El estado de la cisterna es la
-- columna existente 'estado' (NO se agregan columnas nuevas). 'origen' vive en
-- 'viajes', no en 'cisternas'.
--
-- Esta migración solo: (1) normaliza el dominio de 'estado' a los dos valores
-- de RF-07 y (2) siembra datos de prueba. Idempotente y segura de re-ejecutar.
-- Ejecutar en: Supabase > SQL Editor.
-- =============================================================================

-- 1) RF-07: 'estado' de la cisterna = 'operativa' | 'mantenimiento' ------------
-- Quita cualquier CHECK previo sobre 'estado' y deja el de RF-07.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'cisternas'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%estado%'
  LOOP
    EXECUTE format('ALTER TABLE cisternas DROP CONSTRAINT %I', r.conname);
  END LOOP;

  ALTER TABLE cisternas ALTER COLUMN estado SET DEFAULT 'operativa';
  ALTER TABLE cisternas
    ADD CONSTRAINT cisternas_estado_check
    CHECK (estado IN ('operativa', 'mantenimiento'));
END $$;

-- 2) Datos de prueba ----------------------------------------------------------
-- Cisterna de ejemplo (capacidad_litros es NOT NULL -> hay que darle valor).
INSERT INTO cisternas (placa, item, capacidad_litros, estado, activo)
SELECT 'B2V826', 9, 10000, 'operativa', TRUE
WHERE NOT EXISTS (SELECT 1 FROM cisternas WHERE placa = 'B2V826');

-- Personal de esa placa (dni con valor por si la columna es NOT NULL).
INSERT INTO personal (placa, rol, nombre, dni, telefono, activo)
SELECT 'B2V826', 'chofer', 'Juan Pérez', '40000001', '+51987654321', TRUE
WHERE EXISTS (SELECT 1 FROM cisternas WHERE placa = 'B2V826')
  AND NOT EXISTS (SELECT 1 FROM personal WHERE placa = 'B2V826' AND rol = 'chofer');

INSERT INTO personal (placa, rol, nombre, dni, telefono, activo)
SELECT 'B2V826', 'ayudante', 'Luis Soto', '40000002', '+51987654322', TRUE
WHERE EXISTS (SELECT 1 FROM cisternas WHERE placa = 'B2V826')
  AND NOT EXISTS (SELECT 1 FROM personal WHERE placa = 'B2V826' AND rol = 'ayudante');
