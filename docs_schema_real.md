# Esquema REAL de Supabase (proyecto controltsr / azdarnwexscfsoiirpyd)

Introspeccion via OpenAPI con service_role. Fuente de verdad para construir.

## administradores
- id: uuid [PK]
- email: character varying
- nombre: character varying
- activo: boolean
- created_at: timestamp without time zone

## auditoria
- id: integer [PK]
- placa: character varying [FK->cisternas.placa]
- rol: character varying
- item: integer
- evento: character varying
- estado_camion: character varying
- viaje_id: integer [FK->viajes.id]
- detalle: json
- registrado_at: timestamp without time zone

## cisternas
- placa: character varying [PK]
- item: integer
- capacidad_litros: integer
- estado: character varying
- activo: boolean
- created_at: timestamp without time zone
- updated_at: timestamp without time zone

## destinos
- id: integer [PK]
- item: integer
- nombre: character varying
- distrito: character varying
- lat: numeric
- lng: numeric
- activo: boolean

## intentos_otp
- id: integer [PK]
- placa: character varying [FK->cisternas.placa]
- rol: character varying
- intento_at: timestamp without time zone
- exitoso: boolean

## operaciones_pendientes
- id: integer [PK]
- viaje_id: integer [FK->viajes.id]
- tipo_accion: character varying
- payload: json
- intentos: integer
- ultimo_intento_at: timestamp without time zone
- creada_at: timestamp without time zone

## otp_activos
- placa: character varying [PK] [FK->cisternas.placa]
- rol: character varying [PK]
- codigo: character varying
- expira_at: timestamp without time zone
- intentos: integer
- creado_at: timestamp without time zone

## personal
- id: integer [PK]
- placa: character varying [FK->cisternas.placa]
- rol: character varying
- nombre: character varying
- dni: character varying
- telefono: character varying
- activo: boolean
- created_at: timestamp without time zone

## ppt_reportes
- placa: character varying [PK] [FK->cisternas.placa]
- ruta_archivo: character varying
- total_slides: integer
- ultima_actualizacion: timestamp without time zone

## sesiones_activas
- token: character varying [PK]
- personal_id: integer [FK->personal.id]
- placa: character varying [FK->cisternas.placa]
- rol: character varying
- fcm_token: character varying
- creada_at: timestamp without time zone
- expira_at: timestamp without time zone

## ubicaciones_gps
- id: integer [PK]
- viaje_id: integer [FK->viajes.id]
- lat: numeric
- lng: numeric
- registrado_at: timestamp without time zone

## viajes
- id: integer [PK]
- placa: character varying [FK->cisternas.placa]
- destino_id: integer [FK->destinos.id]
- item: integer
- numero_viaje: integer
- fecha: date
- inicio_at: timestamp without time zone
- fin_at: timestamp without time zone
- estado: character varying
- origen: character varying
- estado_cisterna: character varying
- foto_llenado_url: character varying
- foto_conformidad_url: character varying
- justificacion: text
- observaciones: text
- created_at: timestamp without time zone
- updated_at: timestamp without time zone
