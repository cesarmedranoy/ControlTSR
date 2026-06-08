-- =============================================================================
-- ControlTSR — Esquema Supabase (arquitectura de 3 capas, lógica en backend)
-- Transportes y Servicios Rafael S.A.C.
--
-- La LÓGICA DE NEGOCIO vive en el backend Next.js (panel_web/app/api).
-- La base de datos solo conserva: integridad (FK, UNIQUE, CHECK), índices,
-- triggers de automatización y procedimientos de CONSULTA de datos.
--
-- 12 tablas: cisternas, personal, destinos, otp_activos, intentos_otp,
-- sesiones_activas, viajes, ubicaciones_gps, operaciones_pendientes,
-- auditoria, ppt_reportes, administradores.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. CONTRATOS (ítems 9 y 10 suscritos con SEDAPAL)
-- =============================================================================
CREATE TABLE IF NOT EXISTS contratos (
  id            SERIAL PRIMARY KEY,
  item          INTEGER NOT NULL CHECK (item IN (9, 10)),
  numero        TEXT NOT NULL,
  zona          TEXT,                       -- p.ej. "CR-27 - La Molina", "Huanta - SJL"
  fecha_inicio  DATE NOT NULL,
  fecha_fin     DATE NOT NULL,
  activo        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. CISTERNAS (la PLACA es la unidad de trabajo)
-- =============================================================================
CREATE TABLE IF NOT EXISTS cisternas (
  placa            TEXT PRIMARY KEY,
  item             INTEGER NOT NULL CHECK (item IN (9, 10)),
  origen           TEXT NOT NULL,           -- planta de llenado autocompletada (RF-03)
  -- RF-07: estado de la cisterna -> En Operación / En mantenimiento
  estado_cisterna  TEXT NOT NULL DEFAULT 'operacion'
                   CHECK (estado_cisterna IN ('operacion', 'mantenimiento')),
  contrato_id      INTEGER REFERENCES contratos(id),
  activo           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cisternas_item   ON cisternas(item);
CREATE INDEX IF NOT EXISTS idx_cisternas_activo ON cisternas(activo);

-- =============================================================================
-- 3. PERSONAL (chofer y ayudante asociados a una placa)
-- =============================================================================
CREATE TABLE IF NOT EXISTS personal (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa       TEXT NOT NULL REFERENCES cisternas(placa) ON DELETE CASCADE,
  rol         TEXT NOT NULL CHECK (rol IN ('chofer', 'ayudante')),
  nombre      TEXT NOT NULL,
  telefono    TEXT NOT NULL,               -- número de WhatsApp para el OTP (RF-01)
  activo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (placa, rol)                       -- un chofer y un ayudante por placa
);

CREATE INDEX IF NOT EXISTS idx_personal_placa ON personal(placa);

-- =============================================================================
-- 4. DESTINOS (seleccionables por ítem en el registro de viaje, RF-03)
-- =============================================================================
CREATE TABLE IF NOT EXISTS destinos (
  id          SERIAL PRIMARY KEY,
  item        INTEGER NOT NULL CHECK (item IN (9, 10)),
  nombre      TEXT NOT NULL,
  activo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (item, nombre)
);

CREATE INDEX IF NOT EXISTS idx_destinos_item_activo ON destinos(item, activo);

-- =============================================================================
-- 5. OTP ACTIVOS (RF-01 / RNF-01 — un solo uso, PK lógica placa+rol)
-- =============================================================================
CREATE TABLE IF NOT EXISTS otp_activos (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa       TEXT NOT NULL REFERENCES cisternas(placa) ON DELETE CASCADE,
  rol         TEXT NOT NULL CHECK (rol IN ('chofer', 'ayudante')),
  codigo_hash TEXT NOT NULL,               -- el código se guarda hasheado, nunca en claro
  intentos    INTEGER NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (placa, rol)
);

CREATE INDEX IF NOT EXISTS idx_otp_activos_expires ON otp_activos(expires_at);

-- =============================================================================
-- 6. INTENTOS OTP (RNF-02 — bloqueo 1h cada 3 intentos fallidos)
-- =============================================================================
CREATE TABLE IF NOT EXISTS intentos_otp (
  id          BIGSERIAL PRIMARY KEY,
  placa       TEXT NOT NULL,
  rol         TEXT NOT NULL CHECK (rol IN ('chofer', 'ayudante')),
  exitoso     BOOLEAN NOT NULL DEFAULT FALSE,
  intento_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_intentos_otp_placa_rol ON intentos_otp(placa, rol, intento_at);

-- =============================================================================
-- 7. SESIONES ACTIVAS (RNF-03 — una sesión activa por placa+rol)
-- =============================================================================
CREATE TABLE IF NOT EXISTS sesiones_activas (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa         TEXT NOT NULL REFERENCES cisternas(placa) ON DELETE CASCADE,
  rol           TEXT NOT NULL CHECK (rol IN ('chofer', 'ayudante')),
  token_hash    TEXT NOT NULL UNIQUE,       -- hash del JWT emitido por el backend
  fcm_token     TEXT,
  device_info   TEXT,
  activa        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultimo_acceso TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  UNIQUE (placa, rol)
);

CREATE INDEX IF NOT EXISTS idx_sesiones_activa ON sesiones_activas(activa, expires_at);

-- =============================================================================
-- 8. VIAJES (RF-03 / RF-04 — correlativo diario por placa, máx. 10/día RF-09)
-- =============================================================================
CREATE TABLE IF NOT EXISTS viajes (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa                    TEXT NOT NULL REFERENCES cisternas(placa),
  numero_viaje             INTEGER NOT NULL,
  fecha                    DATE NOT NULL DEFAULT CURRENT_DATE,
  item                     INTEGER NOT NULL CHECK (item IN (9, 10)),
  origen                   TEXT NOT NULL,
  destino                  TEXT NOT NULL,
  hora_inicio              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hora_fin                 TIMESTAMPTZ,
  estado                   TEXT NOT NULL DEFAULT 'en_curso'
                           CHECK (estado IN ('en_curso', 'completado', 'cancelado')),
  rol_registro             TEXT NOT NULL CHECK (rol_registro IN ('chofer', 'ayudante')),
  contrato_id              INTEGER REFERENCES contratos(id),
  -- RF-04: evidencias fotográficas (llenado obligatoria, conformidad opcional)
  foto_llenado_url         TEXT,
  foto_conformidad_url     TEXT,
  justificacion            TEXT,            -- obligatoria si falta la conformidad
  observaciones            TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (placa, fecha, numero_viaje),
  CHECK (numero_viaje BETWEEN 1 AND 10)     -- límite operativo diario (RF-09)
);

CREATE INDEX IF NOT EXISTS idx_viajes_placa_fecha ON viajes(placa, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_viajes_estado      ON viajes(estado);
CREATE INDEX IF NOT EXISTS idx_viajes_contrato    ON viajes(contrato_id);

-- =============================================================================
-- 9. UBICACIONES GPS (RF-04 — mapa en tiempo real)
-- =============================================================================
CREATE TABLE IF NOT EXISTS ubicaciones_gps (
  id            BIGSERIAL PRIMARY KEY,
  viaje_id      UUID NOT NULL REFERENCES viajes(id) ON DELETE CASCADE,
  lat           DOUBLE PRECISION NOT NULL,
  lng           DOUBLE PRECISION NOT NULL,
  velocidad     DOUBLE PRECISION,
  precision_m   DOUBLE PRECISION,
  registrado_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gps_viaje ON ubicaciones_gps(viaje_id, registrado_at);

-- =============================================================================
-- 10. OPERACIONES PENDIENTES (RF-05 / RNF-09 — sincronización offline)
-- =============================================================================
CREATE TABLE IF NOT EXISTS operaciones_pendientes (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa           TEXT NOT NULL,
  tipo            TEXT NOT NULL CHECK (tipo IN ('foto', 'gps', 'viaje', 'finalizacion')),
  payload         JSONB NOT NULL,
  sincronizado    BOOLEAN NOT NULL DEFAULT FALSE,
  reintentos      INTEGER NOT NULL DEFAULT 0,
  ultimo_error    TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sincronizado_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_operaciones_pendientes ON operaciones_pendientes(placa, sincronizado);

-- =============================================================================
-- 11. AUDITORÍA (RNF-11 — registro de inicio/cierre de sesión y eventos)
-- =============================================================================
CREATE TABLE IF NOT EXISTS auditoria (
  id        BIGSERIAL PRIMARY KEY,
  placa     TEXT,
  rol       TEXT,
  evento    TEXT NOT NULL,
  detalle   JSONB,
  evento_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_placa ON auditoria(placa, evento_at DESC);

-- =============================================================================
-- 12. PPT REPORTES (RF-08 — reporte acumulativo por placa y contrato)
-- =============================================================================
CREATE TABLE IF NOT EXISTS ppt_reportes (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  placa                TEXT NOT NULL REFERENCES cisternas(placa),
  contrato_id          INTEGER NOT NULL REFERENCES contratos(id),
  archivo_path         TEXT,                -- ruta en el bucket ppt-reportes
  total_slides         INTEGER NOT NULL DEFAULT 0,
  ultima_actualizacion TIMESTAMPTZ,
  generado_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (placa, contrato_id)
);

-- =============================================================================
-- 13. ADMINISTRADORES (panel web — login con Supabase Auth)
-- =============================================================================
CREATE TABLE IF NOT EXISTS administradores (
  id          UUID PRIMARY KEY,            -- = auth.users.id
  email       TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  activo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- PROCEDIMIENTOS DE CONSULTA (solo lectura — no contienen lógica de negocio)
-- =============================================================================

-- Número de viaje correlativo del día para una placa (RF-03).
CREATE OR REPLACE FUNCTION get_numero_viaje(p_placa TEXT)
RETURNS INTEGER LANGUAGE sql STABLE AS $$
  SELECT COALESCE(MAX(numero_viaje), 0) + 1
  FROM viajes
  WHERE placa = p_placa AND fecha = CURRENT_DATE;
$$;

-- Cantidad de viajes registrados hoy por una placa (RF-09 — el backend decide).
CREATE OR REPLACE FUNCTION contar_viajes_dia(p_placa TEXT)
RETURNS INTEGER LANGUAGE sql STABLE AS $$
  SELECT COUNT(*)::INTEGER
  FROM viajes
  WHERE placa = p_placa AND fecha = CURRENT_DATE AND estado <> 'cancelado';
$$;

-- Estadísticas del día para la pantalla principal (RF-02).
CREATE OR REPLACE FUNCTION get_stats_dia(p_placa TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_completados INTEGER;
  v_total       INTEGER;
BEGIN
  SELECT COUNT(*) FILTER (WHERE estado = 'completado'), COUNT(*)
    INTO v_completados, v_total
    FROM viajes
   WHERE placa = p_placa AND fecha = CURRENT_DATE AND estado <> 'cancelado';

  RETURN jsonb_build_object(
    'completados_hoy', COALESCE(v_completados, 0),
    'total_hoy',       COALESCE(v_total, 0),
    'restantes_hoy',   10 - COALESCE(v_total, 0)
  );
END;
$$;

-- =============================================================================
-- TRIGGERS DE AUTOMATIZACIÓN
-- =============================================================================

-- updated_at genérico
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cisternas_updated_at ON cisternas;
CREATE TRIGGER trg_cisternas_updated_at
  BEFORE UPDATE ON cisternas
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_viajes_updated_at ON viajes;
CREATE TRIGGER trg_viajes_updated_at
  BEFORE UPDATE ON viajes
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- Aviso a n8n cuando un viaje se completa (RF-08).
CREATE OR REPLACE FUNCTION fn_viaje_completado()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.estado = 'completado' AND COALESCE(OLD.estado, '') <> 'completado' THEN
    PERFORM pg_notify('viaje_completado', json_build_object(
      'viaje_id',    NEW.id,
      'placa',       NEW.placa,
      'contrato_id', NEW.contrato_id,
      'fecha',       NEW.fecha
    )::text);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_viaje_completado ON viajes;
CREATE TRIGGER trg_viaje_completado
  AFTER UPDATE ON viajes
  FOR EACH ROW EXECUTE FUNCTION fn_viaje_completado();

-- =============================================================================
-- SEED — datos de prueba
-- =============================================================================
INSERT INTO contratos (item, numero, zona, fecha_inicio, fecha_fin, activo) VALUES
  (9,  'CTR-2026-09', 'Huanta - San Juan de Lurigancho', '2026-01-01', '2026-12-31', TRUE),
  (10, 'CTR-2026-10', 'CR-27 - La Molina',               '2026-01-01', '2026-12-31', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO cisternas (placa, item, origen, contrato_id) VALUES
  ('B2V826', 9,  'Planta SEDAPAL La Atarjea', 1),
  ('AXT700', 9,  'Planta SEDAPAL La Atarjea', 1),
  ('BKY812', 10, 'Planta SEDAPAL Huachipa',   2),
  ('CZR345', 10, 'Planta SEDAPAL Huachipa',   2)
ON CONFLICT (placa) DO NOTHING;

INSERT INTO personal (placa, rol, nombre, telefono) VALUES
  ('B2V826', 'chofer',   'Juan Pérez',  '+51987654321'),
  ('B2V826', 'ayudante', 'Luis Soto',   '+51987654322'),
  ('AXT700', 'chofer',   'Carlos Ríos', '+51987654323'),
  ('AXT700', 'ayudante', 'Ana Vega',    '+51987654324'),
  ('BKY812', 'chofer',   'Pedro Díaz',  '+51987654325'),
  ('BKY812', 'ayudante', 'Sara Lima',   '+51987654326'),
  ('CZR345', 'chofer',   'Mario Cruz',  '+51987654327'),
  ('CZR345', 'ayudante', 'Eva Mora',    '+51987654328')
ON CONFLICT (placa, rol) DO NOTHING;

INSERT INTO destinos (item, nombre) VALUES
  (9,  'Huanta - Sector A'), (9,  'Huanta - Sector B'), (9,  'San Juan de Lurigancho'),
  (9,  'Bayóvar'),           (9,  'Canto Grande'),
  (10, 'CR-27 La Molina'),   (10, 'Las Lagunas'),       (10, 'Musa'),
  (10, 'Rinconada'),         (10, 'Ate')
ON CONFLICT DO NOTHING;

-- Fila de reporte acumulativo por placa (RF-08).
INSERT INTO ppt_reportes (placa, contrato_id)
SELECT placa, contrato_id FROM cisternas WHERE contrato_id IS NOT NULL
ON CONFLICT (placa, contrato_id) DO NOTHING;

-- =============================================================================
-- STORAGE BUCKETS
-- =============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('fotos-viajes', 'fotos-viajes', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('ppt-reportes', 'ppt-reportes', FALSE)
ON CONFLICT (id) DO NOTHING;
