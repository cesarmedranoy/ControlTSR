# 🚛 ControlTSR

Sistema de control y monitoreo de cisternas de agua para **Transportes y Servicios Rafael S.A.C.** (distribución SEDAPAL).

Permite a los choferes/ayudantes registrar viajes, capturar evidencia fotográfica con GPS y operar incluso sin conexión; y al administrador monitorear la flota en tiempo real, descargar reportes y auditar la operación.

> **Estado:** HU-01 a HU-20 implementadas · prueba integral 29/29 (`scripts/prueba_integral.py`).
>
> 📘 [Manual de usuario](docs/manual_usuario.md) · 🛠️ [Manual de sistema](docs/manual_sistema.md) · 🏛️ [Arquitectura, tecnologías y calidad](docs/arquitectura_y_tecnologias.md)
>
> Producción completa: `docker compose --profile panel up -d --build` → http://localhost (nginx → panel + API) y http://n8n.localhost.

---

## 🧩 Arquitectura

```
┌─────────────┐     HTTPS/JSON      ┌──────────────────┐      ┌─────────────┐
│  App móvil  │  ───────────────▶   │   Next.js API    │ ───▶ │  Supabase   │
│  (Flutter)  │   (chofer/ayud.)    │  + Panel Admin   │      │ (PostgreSQL │
└─────────────┘                     │   (panel_web)    │      │  + Storage  │
                                    └────────┬─────────┘      │  + Auth)    │
                                             │                └─────────────┘
                          webhooks │         │ trigger PPT
                                   ▼         ▼
                          ┌─────────┐   ┌──────────────┐
                          │   n8n   │   │   reportes   │
                          │ (OTP /  │   │ (Python:     │
                          │ WhatsApp)│  │ Pillow+PPTX) │
                          └─────────┘   └──────────────┘
```

**Regla clave:** la app móvil **no habla directo con Supabase**. Todo pasa por las API routes de Next.js (arquitectura cliente–servidor de 3 capas).

---

## 🛠️ Stack

| Componente | Tecnología |
|---|---|
| **App móvil** | Flutter (BLoC, Hive offline, geolocator, flutter_map, image_picker) |
| **Backend + Panel** | Next.js 16 (App Router) + TypeScript + Tailwind |
| **Base de datos** | Supabase (PostgreSQL + Storage + Auth) |
| **Automatización** | n8n (OTP por WhatsApp, disparo de reportes) |
| **Reportes** | Python (FastAPI + Pillow + python-pptx + staticmap) |
| **IA** | OpenAI: asistente del panel y lectura de hojas de conformidad |

---

## 📁 Estructura del repo

```
ControlTSR/
├── movil/             # App Flutter (chofer / ayudante)
├── panel_web/         # Next.js: API + panel administrativo
├── reportes/          # Servicio Python: estampado, PPT y conformidades con IA
├── n8n/               # Workflows de n8n (OTP, PPT) + guías
├── migrations/        # SQL de Supabase (0001-0003; 0004-0006 en panel_web/migrations)
├── nginx/             # Proxy inverso (única puerta de entrada)
├── pruebas/k6/        # Prueba de carga y su resultado
├── scripts/           # Prueba integral, auditoría de seguridad, demo, respaldo/limpieza
├── docs/              # Manuales y documento de arquitectura
├── Jenkinsfile        # CI/CD: calidad, SonarQube, despliegue, k6, auditoría
├── sonar-project.properties
├── docker-compose.yml # n8n + reportes (+ nginx y panel con --profile panel; SonarQube y Jenkins con --profile calidad)
└── controltsr_supabase.sql  # Esquema base de la BD
```

---

## ✅ Requisitos previos

- **Node.js** 20+ y npm
- **Flutter** 3.27+ (`flutter doctor` sin errores)
- **Docker** + Docker Compose (para n8n y reportes)
- Una cuenta/proyecto de **Supabase**

---

## 🚀 Cómo correr todo

### 1) Base de datos (Supabase)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecuta el esquema base `controltsr_supabase.sql`.
3. Aplica las migraciones **en orden**: `migrations/0001`–`0003` y luego `panel_web/migrations/0004`–`0006`.
4. Crea los buckets de **Storage**: `fotos-viajes` (público) y `ppt-reportes` (privado).
5. Copia tu **Project URL**, **anon key** y **service_role key** (los usarás abajo).

### 2) Backend + Panel admin (`panel_web`)

```bash
cd panel_web
npm install
cp .env.example .env.local     # y completa tus claves (ver abajo)
```

`.env.local` (NO se sube al repo):

```env
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
JWT_SECRET=una_clave_larga_aleatoria
OTP_DEV_ECHO=true                       # muestra el código OTP en pantalla (modo demo)
N8N_OTP_WEBHOOK_URL=http://localhost:5678/webhook/control-tsr-otp
REPORTES_URL=http://localhost:8000
OPENAI_API_KEY=sk-...                   # asistente del panel
```

Correr:

```bash
npm run dev      # desarrollo (http://localhost:3000)
# — o, para algo estable/rápido —
npm run build && npm start
```

Panel admin → **http://localhost:3000** (login con un admin de la tabla `administradores`).

### 3) App móvil (`movil`)

```bash
cd movil
flutter pub get
```

Corre apuntando al backend (cambia la URL si usas un túnel):

```bash
# En un emulador / dispositivo
flutter run --dart-define=API_BASE_URL=http://localhost:3000

# Compilar a web (para probar en navegador / iPhone vía túnel HTTPS)
flutter build web --release --dart-define=API_BASE_URL=https://TU-BACKEND
```

**Login de prueba:** placa **`B2V826`** · rol **Chofer**. Con `OTP_DEV_ECHO=true`, el código aparece en la pantalla de verificación (sin WhatsApp).

### 4) n8n + Reportes (Docker)

```bash
# Crea los .env (a partir de los .example) en n8n/ y reportes/
docker compose up -d
```

- **n8n** → http://localhost:5678 → importa los workflows de `n8n/*.json`.
- **reportes** (Python) → http://localhost:8000 (genera los PPT estampados con GPS).

---

## 📲 Funcionalidades

**App móvil (chofer/ayudante)**
- Login por placa + rol con OTP (WhatsApp / modo demo).
- Registro de viajes con destino, origen y correlativo diario (máx. 10/día).
- Pantalla *en ruta*: mapa GPS en vivo, foto de **llenado** (obligatoria) y de **conformidad** (opcional, con justificación si falta).
- Bloqueo de nuevo viaje si hay uno **en curso**; opción de **cancelar** viaje.
- Operación **offline** (cola de sincronización con Hive) y modo claro/oscuro.

- GPS en **segundo plano** con aviso fijo "Viaje en curso" (Android) y aviso de viaje pendiente al reabrir.

**Panel admin (web)**
- Diseño corporativo navy; **actualización en vivo** de la actividad.
- Flota de cisternas y personal, contratos y destinos (CRUD), viajes con filtros y exportación CSV, **mapa en tiempo real**.
- Sesiones activas (cierre remoto) y **auditoría** con filtros.
- **Reportes SEDAPAL** por placa y contrato: revisión, corrección con historial de versiones, pendientes, "listo para SEDAPAL" y PPT estilo *GPS Map Camera*.
- **Conformidades con IA**: lee las hojas escaneadas, propone el llenado de la plantilla `.xlsm`, revisión humana con la hoja al lado y Excel final con trazabilidad IA/persona.
- **Asistente** que enseña a usar el sistema y consulta datos del día.

---

## 🔒 Notas de seguridad

- Las claves viven en archivos `.env*` **ignorados por git** — nunca subir secretos.
- La app móvil solo consume las API routes (el `service_role` de Supabase queda solo en el servidor).
- OTP: código de un solo uso, vence en 5 min, con bloqueo anti-spam tras 3 fallos.

---

*Transportes y Servicios Rafael S.A.C.*
