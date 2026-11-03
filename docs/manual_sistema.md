# ControlTSR — Manual de sistema

Documento técnico para instalar, configurar, operar y mantener ControlTSR. Para el uso de las pantallas ver [manual_usuario.md](manual_usuario.md); para versiones, justificación de tecnologías, patrones y calidad ver [arquitectura_y_tecnologias.md](arquitectura_y_tecnologias.md).

---

## 1. Arquitectura

```
┌──────────────┐  HTTPS/JSON   ┌───────────────────────┐        ┌──────────────────────┐
│  App móvil   │ ────────────▶ │ panel_web (Next.js 16)│ ─────▶ │ Supabase             │
│  Flutter     │  Bearer JWT   │  · API de la app      │        │ PostgreSQL + Storage │
└──────────────┘               │  · Panel admin (SSR)  │        │ + Auth (admins)      │
                               └───┬───────────────┬───┘        └──────────▲───────────┘
                    webhook OTP    │               │ HTTP interno          │
                                   ▼               ▼                       │
                            ┌────────────┐  ┌──────────────────────────┐   │
                            │ n8n        │  │ reportes (FastAPI)       │ ──┘
                            │ WhatsApp   │  │ · cola de estampado      │
                            └────────────┘  │ · PPT (python-pptx)      │ ───▶ OpenAI
                                            │ · conformidades con IA   │  (lectura de hojas)
                                            └──────────────────────────┘
```

Reglas de diseño:
- La app **nunca** habla directo con Supabase: todo pasa por la API de `panel_web`, que es la única que tiene la clave `service_role`.
- Las claves (Supabase `service_role`, `JWT_SECRET`, OpenAI) viven solo en archivos `.env` / `.env.local` del servidor, ignorados por git.
- El servicio de reportes no se expone a internet: el panel hace de puente (`/api/admin/reportes`, `/api/admin/conformidades/...`) tras validar al administrador.

| Componente | Carpeta | Tecnología | Puerto |
|---|---|---|---|
| App móvil | `movil/` | Flutter 3.x, BLoC, Hive (offline), geolocator, flutter_map | — |
| API + panel | `panel_web/` | Next.js 16 (App Router, Server Actions), TypeScript, Tailwind 4 | 3000 |
| Reportes | `reportes/` | Python 3.12, FastAPI, Pillow, python-pptx, staticmap, PyMuPDF, openpyxl | 8000 |
| Automatización | `n8n/` | n8n (OTP por WhatsApp Cloud API) | 5678 |
| Base de datos | `controltsr_supabase.sql`, `migrations/`, `panel_web/migrations/` | Supabase (PostgreSQL 15, Storage, Realtime) | — |

---

## 2. Instalación

### 2.1 Supabase
1. Crear el proyecto y ejecutar en **SQL Editor**, en orden:
   1. `controltsr_supabase.sql` (esquema base).
   2. `migrations/0001_perfil.sql`, `0002_contratos.sql`, `0003_fotos_reporte.sql`.
   3. `panel_web/migrations/0004_realtime.sql`, `0005_realtime_reportes.sql`, `0006_revision_reportes.sql` y `0007_avisos_panel.sql`. La 0007 cierra la lectura pública que abrían la 0004 y la 0005, así que debe aplicarse siempre después de ellas.
2. Storage: buckets `fotos-viajes` (público) y `ppt-reportes` (privado).
3. Crear el usuario administrador en **Authentication → Users** y su fila en la tabla `administradores` (`email`, `nombre`, `activo = true`).

### 2.2 Variables de entorno

`panel_web/.env.local` (plantilla: `panel_web/.env.example`):

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Login de admins (Supabase Auth) y tiempo real del panel. |
| `SUPABASE_SERVICE_ROLE_KEY` | Acceso del servidor a la base y al Storage. **Secreta.** |
| `JWT_SECRET` | Firma de las sesiones de la app y de la cookie del panel (≥ 16 caracteres). |
| `OTP_DEV_ECHO` | `true` devuelve el código en la respuesta (demo sin WhatsApp). En producción `false`. |
| `N8N_OTP_WEBHOOK_URL` | Webhook de n8n que envía el código por WhatsApp. |
| `REPORTES_URL` | URL del servicio de reportes (por defecto `http://localhost:8000`). |
| `OPENAI_API_KEY`, `OPENAI_MODEL_CHAT` | Asistente del panel (por defecto `gpt-4.1-mini`). **Secreta.** |

`reportes/.env` (plantilla: `reportes/.env.example`):

| Variable | Uso |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Lectura de viajes/fotos y escritura de fotos estampadas. |
| `OPENAI_API_KEY`, `OPENAI_MODEL_VISION` | Lectura de hojas de conformidad (por defecto `gpt-5.5`). |
| `CONFORMIDADES_DIR` | Carpeta de los lotes (en Docker: volumen `/app/datos_conformidades`). |

`n8n/.env`: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG` (ver `n8n/README_OTP_PRODUCCION.md`).

### 2.3 Levantar los servicios

```bash
cp .env.example .env            # DOMINIO, PROTOCOLO, N8N_SECURE_COOKIE

# Desarrollo: reportes + n8n en Docker, panel en el host
docker compose up -d --build
cd panel_web && npm install && npm run dev

# Producción / demo completa: nginx + panel + reportes + n8n
docker compose --profile panel up -d --build
#   http://localhost      → panel y API de la app
#   http://n8n.localhost  → editor de n8n

# Calidad: SonarQube (:9000) y Jenkins (:8081, usuario admin y JENKINS_ADMIN_PASSWORD del .env)
# Requiere en .env: SONAR_TOKEN y JENKINS_ADMIN_PASSWORD (ver .env.example)
docker compose --profile calidad up -d
```

Solo nginx se publica hacia la red; `panel`, `reportes` y `n8n` escuchan en `127.0.0.1`. La configuración de nginx está en `nginx/templates/controltsr.conf.template` (el dominio se toma de `DOMINIO`).

Importar en n8n el flujo `n8n/workflow_otp_whatsapp_prod.json` y activarlo:

```bash
docker cp n8n/workflow_otp_whatsapp_prod.json n8n:/tmp/otp.json
docker exec n8n n8n import:workflow --input=/tmp/otp.json
docker exec n8n n8n update:workflow --id=CtsrOtpWhats0002 --active=true
docker restart n8n
```

Para que el código llegue por WhatsApp: completar `WHATSAPP_PHONE_NUMBER_ID` y `WHATSAPP_TOKEN` en `n8n/.env` (ver `n8n/README_OTP_PRODUCCION.md`), reiniciar n8n y poner `OTP_DEV_ECHO=false` en el panel.

### 2.4 App móvil

```bash
cd movil
flutter pub get
flutter run --dart-define=API_BASE_URL=http://<IP-del-servidor>:3000
flutter build apk --release --dart-define=API_BASE_URL=https://<dominio>
```

Requisitos en Windows: **Modo de desarrollador** activado (los plugins usan enlaces simbólicos), licencias del Android SDK aceptadas, NDK 28.2.13676358 instalado y un **JDK 21** (`flutter config --jdk-dir=<ruta>`). Gradle 8.14 no funciona con Java 25.

Para probar en la red local con HTTP, la IP del servidor debe figurar en `android/app/src/main/res/xml/network_security_config.xml`; en producción la API va por HTTPS y ese archivo no se usa.

Permisos que pide la app (Android): ubicación precisa y en segundo plano, servicio en primer plano de tipo ubicación, notificaciones (Android 13+), cámara. En iOS: `NSLocationAlwaysAndWhenInUseUsageDescription` y `UIBackgroundModes → location`.

---

## 3. Base de datos

| Tabla | Contenido |
|---|---|
| `contratos` | Contrato SEDAPAL por ítem, fechas y vigencia. |
| `cisternas` | Placa, capacidad, ítem, contrato, estado (operativa / mantenimiento), activo. |
| `personal` | Chofer y ayudante de cada placa: nombre, DNI, celular, bloqueado. |
| `destinos` | Destinos por ítem, distrito y coordenadas. |
| `otp_activos`, `intentos_otp` | Código vigente por placa+rol y registro de intentos (bloqueo 3 fallos/hora). |
| `sesiones_activas` | Una sesión por placa+rol; `token` (JWT), dispositivo y último latido. |
| `viajes` | Viaje: número correlativo diario, fecha, horas, estado, destino, URLs de fotos, justificación. |
| `ubicaciones_gps` | Puntos GPS del viaje. |
| `operaciones_pendientes` | Operaciones offline sincronizadas. |
| `fotos_reporte` | Foto de llenado por viaje: original, estampada, índice, GPS, dirección. |
| `reportes_item`, `ppt_reportes` | Estado/índices de reportes por ítem y PPT generados. |
| `reporte_versiones`, `reportes_revision` | Historial de correcciones de páginas y marca "listo para SEDAPAL" (migración 0006). |
| `avisos_panel` | Única tabla publicada en Realtime: nombre de la tabla que cambió y la hora. La actualizan triggers; el panel la usa para refrescarse sin exponer datos (migración 0007). |
| `auditoria` | Bitácora de eventos de la app y del panel. |
| `administradores` | Correos con acceso al panel. |

Notas:
- Varias columnas son `timestamp without time zone` y guardan **UTC**. En el panel siempre se convierten con `aFecha()` (`panel_web/lib/fechas.ts`) antes de mostrarlas en hora de Lima.
- El índice de fotos usa la secuencia `seq_indice_foto`. Para reiniciarlo (p. ej. al empezar un contrato desde cero): `ALTER SEQUENCE seq_indice_foto RESTART WITH 1;`.

---

## 4. API de la app (`panel_web/app/api`)

Todas, salvo las de autenticación, exigen `Authorization: Bearer <token>`; el token se valida contra `sesiones_activas`, así que al cerrar la sesión deja de servir.

| Método y ruta | Descripción | HU |
|---|---|---|
| `POST /api/auth/solicitar-otp` `{placa, rol}` | Genera y envía el código (409 si ya hay sesión abierta). | HU-01/02 |
| `POST /api/auth/verificar-otp` `{placa, rol, codigo}` | Valida y crea la sesión (token de 30 días). | HU-02 |
| `POST /api/auth/logout` | Cierra la sesión del token. | HU-03 |
| `GET /api/perfil`, `PATCH /api/perfil/estado` `{estado}` | Datos del trabajador y estado de la cisterna. | — |
| `GET /api/home` | Resumen del día y viaje en curso. | — |
| `GET /api/destinos` | Destinos del ítem de la placa. | HU-04 |
| `GET /api/viajes/nuevo` | Número, fecha, hora y origen sugeridos. | HU-05 |
| `GET /api/viajes?filtro=hoy\|semana\|mes\|todos`, `POST /api/viajes` | Historial y alta de viaje (uno en curso, máx. 10/día). | HU-04/06 |
| `GET /api/viajes/:id` | Detalle. | — |
| `POST /api/viajes/:id/gps` `{puntos}` | Puntos GPS. | HU-07 |
| `POST /api/viajes/:id/foto` `{tipo, imagen_base64, gps?}` | Foto de llenado o conformidad. | HU-09/10 |
| `POST /api/viajes/:id/finalizar`, `/cancelar` | Cierra el viaje y lo envía a la cola de reportes. | HU-11 |
| `POST /api/asistente` `{mensajes}` | Gotita en la app: solo guía de uso de la app y una consulta (`mi_situacion`) limitada a la placa de la sesión; 30 preguntas por hora. | HU-20 |

API del panel (cookie `admin_sesion`, firmada con HMAC, 12 h):

| Ruta | Descripción |
|---|---|
| `POST /api/admin/login`, `/logout` | Sesión del administrador. |
| `GET /api/admin/mapa` | Posiciones en vivo. |
| `GET /api/admin/viajes/csv` | Exportación con los filtros de la tabla. |
| `GET /api/admin/reportes?item&dia\|mes` o `?placa&contrato` | PPT bajo demanda (proxy al servicio). |
| `POST /api/admin/asistente` | Gotita en el panel: solo temas de oficina, con 8 herramientas de solo lectura y análisis del día (`{modo:"analisis"}`); 60 preguntas por hora. Lógica común en `lib/asistente/openai.ts`. |
| `/api/admin/conformidades/lotes/...` | Proxy a los lotes de conformidades; agrega `X-Autor` con el correo del admin. |

Las altas y ediciones del panel (cisternas, personal, contratos, destinos, sesiones, correcciones de reportes) son **Server Actions** y quedan en `auditoria`.

---

## 5. Servicio de reportes (`reportes/`)

| Ruta | Descripción |
|---|---|
| `POST /procesar-viaje` `{viaje_id}` | Encola el estampado de la foto de llenado (cola de 1 trabajador, 3 reintentos). |
| `GET /cola` | Estado de la cola (pendientes, en proceso, fallidos). |
| `POST /reestampar` | Vuelve a estampar una página corregida. |
| `POST /ppt-dia`, `/ppt-mes`, `/ppt-reporte` | Arma el PowerPoint (4 fotos por diapositiva, encabezado, leyenda y paginación). |
| `POST /conformidades/lotes` | Nuevo lote: `fecha`, `plantilla` (.xlsm) y `archivos` (PDF/JPG/PNG). Se procesa en segundo plano. |
| `GET /conformidades/lotes`, `/lotes/{id}` | Lista y detalle (resumen, por revisar, registro). |
| `GET /conformidades/lotes/{id}/paginas/{n}` | Imagen de la página. |
| `PUT` / `DELETE /conformidades/lotes/{id}/correcciones/{clave}` | Corrección humana (header `X-Autor`) y deshacer. |
| `POST /conformidades/lotes/{id}/generar` | Escribe `resultado.xlsm` y `revision.xlsx`. |
| `GET /conformidades/lotes/{id}/archivo/{excel\|revision\|pdf}` | Descargas. |

Estampado: estilo *GPS Map Camera* (fecha/hora de Lima, dirección por geocodificación inversa, coordenadas, placa, índice y mini-mapa). Las fotos estampadas se guardan en Storage y en la caché `cache_estampadas` (volumen `reportes_cache`).

Conformidades (`reportes/conformidades/`):
- `extraer.py`: convierte cada página a 300 dpi, la divide en franjas y la lee con OpenAI (salida estructurada JSON Schema).
- `llenar.py`: `analizar()` cruza con la hoja *BASE MATRIZ* de la plantilla (corrige DNI mal leídos por variantes de un dígito y parecido de nombre; aplica las 3 reglas de llenado) y `escribir()` modifica el `.xlsm` a nivel XML para conservar la macro, la tabla `RegistroBenef`, las validaciones y los vínculos. Cada registro entra en la fila 23, igual que la macro.
- Cada lote vive en `CONFORMIDADES_DIR/<id>/` con `meta.json`, `extraccion.json`, `analisis.json`, `correcciones.json` (autor y hora) y los archivos generados. Contienen datos personales: no se suben a git ni se copian fuera del servidor.

---

## 6. Pruebas

| Comando | Qué verifica |
|---|---|
| `cd panel_web && npx tsc --noEmit && npx eslint .` | Tipos y estilo del panel. |
| `cd movil && flutter analyze && flutter test` | Análisis estático y pruebas unitarias de la app. |
| `python scripts/auditoria_seguridad.py` | Qué se puede ver o hacer desde la consola del navegador: tablas y buckets con la clave pública, secretos en el JavaScript, rutas sin sesión y cabeceras. |
| `docker run --rm -i -e BASE_URL=http://host.docker.internal:3000 -v ./pruebas/k6:/scripts grafana/k6 run /scripts/carga.js` | Prueba de carga escalonada (10 → 200 usuarios). |
| `Jenkinsfile` | Pipeline completo: calidad, SonarQube, *quality gate*, despliegue, k6 y auditoría. |
| `python scripts/prueba_integral.py` | Flujo completo (29 verificaciones): servicios, seguridad, OTP, sesión única, viaje, GPS, mapa, fotos, estampado, historial, PPT, CSV, conformidades y cierre de sesión. Borra al final todo lo que creó. Requiere `ADMIN_EMAIL` y `ADMIN_PASSWORD`; con `--con-ia <pdf>` y `PLANTILLA_XLSM` también lee una hoja con IA. |

---

## 7. Mantenimiento

| Tarea | Cómo |
|---|---|
| Respaldar / borrar datos de prueba | `python scripts/limpiar_datos_prueba.py` (solo respalda en `respaldos/`) y `--borrar`. Conserva flota, personal, contratos, destinos y admins. |
| Demo guiada de un viaje | `python scripts/demo_viaje.py iniciar` y luego `finalizar`. |
| Ver logs | `docker logs -f reportes`, `docker logs -f n8n`. |
| Actualizar el servicio de reportes | `docker compose up -d --build reportes`. |
| Cerrar la sesión de un celular perdido | Panel → Sesiones → Cerrar sesión. |
| Rotar claves | Generar nuevas en Supabase/OpenAI, actualizar los `.env` y reiniciar panel y reportes. Cambiar `JWT_SECRET` cierra todas las sesiones. |
