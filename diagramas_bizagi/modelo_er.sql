-- ===========================================================================
--  ControlTSR — Modelo Entidad-Relación (PostgreSQL / Supabase)
--  Transportes y Servicios Rafael S.A.C.
--  Pega este SQL en dbdiagram.io, drawSQL, QuickDBD o ChartDB para generar el ER.
-- ===========================================================================

-- 1. CONTRATOS (ítems 9 y 10 con SEDAPAL)
CREATE TABLE contratos (
  id           SERIAL PRIMARY KEY,
  item         INTEGER NOT NULL,            -- 9 o 10
  numero       VARCHAR(40) NOT NULL,
  zona         VARCHAR(120),
  fecha_inicio DATE NOT NULL,
  fecha_fin    DATE NOT NULL,
  activo       BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. CISTERNAS (la placa es la unidad de trabajo)
CREATE TABLE cisternas (
  placa            VARCHAR(10) PRIMARY KEY,
  item             INTEGER NOT NULL,
  estado           VARCHAR(20) NOT NULL DEFAULT 'operativa',   -- operativa | mantenimiento
  capacidad_litros INTEGER,
  origen           VARCHAR(120),
  contrato_id      INTEGER REFERENCES contratos(id),
  activo           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 3. PERSONAL (chofer y ayudante por placa)
CREATE TABLE personal (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placa     VARCHAR(10) NOT NULL REFERENCES cisternas(placa),
  rol       VARCHAR(10) NOT NULL,           -- chofer | ayudante
  nombre    VARCHAR(120) NOT NULL,
  telefono  VARCHAR(20) NOT NULL,           -- WhatsApp para el OTP
  activo    BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (placa, rol)
);

-- 4. DESTINOS (seleccionables por ítem en el registro de viaje)
CREATE TABLE destinos (
  id       SERIAL PRIMARY KEY,
  item     INTEGER NOT NULL,
  nombre   VARCHAR(120) NOT NULL,
  distrito VARCHAR(80),
  lat      DOUBLE PRECISION,
  lng      DOUBLE PRECISION,
  activo   BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (item, nombre)
);

-- 5. OTP ACTIVOS (un código vigente por placa+rol)
CREATE TABLE otp_activos (
  id         SERIAL PRIMARY KEY,
  placa      VARCHAR(10) NOT NULL REFERENCES cisternas(placa),
  rol        VARCHAR(10) NOT NULL,
  codigo     VARCHAR(6) NOT NULL,
  intentos   INTEGER NOT NULL DEFAULT 0,
  expira_at  TIMESTAMP NOT NULL,
  UNIQUE (placa, rol)
);

-- 6. INTENTOS OTP (anti-spam: 3 fallos en 1h => bloqueo)
CREATE TABLE intentos_otp (
  id         BIGSERIAL PRIMARY KEY,
  placa      VARCHAR(10) NOT NULL,
  rol        VARCHAR(10) NOT NULL,
  exitoso    BOOLEAN NOT NULL DEFAULT FALSE,
  intento_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 7. SESIONES ACTIVAS (una sesión por placa+rol)
CREATE TABLE sesiones_activas (
  id          BIGSERIAL PRIMARY KEY,
  token       TEXT NOT NULL UNIQUE,
  personal_id UUID REFERENCES personal(id),
  placa       VARCHAR(10) NOT NULL REFERENCES cisternas(placa),
  rol         VARCHAR(10) NOT NULL,
  creada_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  expira_at   TIMESTAMP NOT NULL,
  UNIQUE (placa, rol)
);

-- 8. VIAJES (correlativo diario por placa)
CREATE TABLE viajes (
  id                   BIGSERIAL PRIMARY KEY,
  placa                VARCHAR(10) NOT NULL REFERENCES cisternas(placa),
  item                 INTEGER NOT NULL,
  numero_viaje         INTEGER NOT NULL,
  fecha                DATE NOT NULL DEFAULT CURRENT_DATE,
  destino_id           INTEGER REFERENCES destinos(id),
  contrato_id          INTEGER REFERENCES contratos(id),
  origen               VARCHAR(120),
  estado               VARCHAR(15) NOT NULL DEFAULT 'en_curso', -- en_curso | completado | cancelado
  inicio_at            TIMESTAMP,
  fin_at               TIMESTAMP,
  foto_llenado_url     TEXT,
  foto_conformidad_url TEXT,
  justificacion        TEXT,
  observaciones        TEXT,
  created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (placa, fecha, numero_viaje)
);

-- 9. UBICACIONES GPS (mapa en tiempo real)
CREATE TABLE ubicaciones_gps (
  id            BIGSERIAL PRIMARY KEY,
  viaje_id      BIGINT NOT NULL REFERENCES viajes(id),
  lat           DOUBLE PRECISION NOT NULL,
  lng           DOUBLE PRECISION NOT NULL,
  registrado_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 10. FOTOS REPORTE (una foto estampada por viaje -> relación 1:1)
CREATE TABLE fotos_reporte (
  id            BIGSERIAL PRIMARY KEY,
  viaje_id      BIGINT NOT NULL UNIQUE REFERENCES viajes(id),
  item          INTEGER NOT NULL,
  contrato_id   INTEGER REFERENCES contratos(id),
  placa         VARCHAR(10) REFERENCES cisternas(placa),
  url_original  TEXT,
  url_estampada TEXT,
  indice        BIGINT,
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  altitud       DOUBLE PRECISION,
  velocidad     DOUBLE PRECISION,
  direccion     VARCHAR(200),
  distrito      VARCHAR(80),
  provincia     VARCHAR(80),
  capturada_at  TIMESTAMP
);

-- 11. REPORTES ITEM (PPT acumulativo por ítem y contrato)
CREATE TABLE reportes_item (
  id                   BIGSERIAL PRIMARY KEY,
  item                 INTEGER NOT NULL,
  contrato_id          INTEGER REFERENCES contratos(id),
  ruta_archivo         TEXT,
  total_slides         INTEGER NOT NULL DEFAULT 0,
  total_fotos          INTEGER NOT NULL DEFAULT 0,
  ultima_actualizacion TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (item, contrato_id)
);

-- 12. PPT REPORTES (reporte por placa y contrato — versión por cisterna)
CREATE TABLE ppt_reportes (
  id           BIGSERIAL PRIMARY KEY,
  placa        VARCHAR(10) NOT NULL REFERENCES cisternas(placa),
  contrato_id  INTEGER NOT NULL REFERENCES contratos(id),
  archivo_path TEXT,
  total_slides INTEGER NOT NULL DEFAULT 0,
  generado_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (placa, contrato_id)
);

-- 13. AUDITORÍA (trazabilidad de eventos)
CREATE TABLE auditoria (
  id            BIGSERIAL PRIMARY KEY,
  placa         VARCHAR(10),
  rol           VARCHAR(10),
  item          INTEGER,
  evento        VARCHAR(40) NOT NULL,        -- login, viaje_iniciado, foto_subida, viaje_completado...
  viaje_id      BIGINT REFERENCES viajes(id),
  detalle       JSONB,
  registrado_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 14. ADMINISTRADORES (login del panel web)
CREATE TABLE administradores (
  id         UUID PRIMARY KEY,
  email      VARCHAR(120) NOT NULL UNIQUE,
  nombre     VARCHAR(120) NOT NULL,
  activo     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
