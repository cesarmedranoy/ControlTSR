# ControlTSR — Arquitectura, tecnologías y calidad

Documento de sustento técnico: qué se usa (con versiones), por qué se eligió frente a otras opciones, cómo se respeta la arquitectura cliente-servidor, qué patrones de diseño hay en cada aplicación, cómo se despliega con Docker y nginx, y cómo se mide la calidad.

---

## 1. Tecnologías y versiones

Todas las versiones están fijadas en el código (`package.json`, `pubspec.yaml`, `requirements.txt`, `Dockerfile`, `docker-compose.yml`), así que el sistema se construye igual en cualquier máquina.

### 1.1 Tabla de versiones

| Capa | Tecnología | Versión | Dónde se fija |
|---|---|---|---|
| App móvil | Flutter / Dart | 3.47.2 / 3.13.2 (SDK `^3.11.4`) | `movil/pubspec.yaml` |
| | flutter_bloc · equatable | 9.1.1 · 2.0.7 | `pubspec.yaml` |
| | hive · hive_flutter (cola offline) | 2.2.3 · 1.1.0 | `pubspec.yaml` |
| | geolocator (GPS en segundo plano) | 14.0.2 | `pubspec.yaml` |
| | flutter_map (mapa OpenStreetMap) | 7.0.2 | `pubspec.yaml` |
| | http · connectivity_plus · image_picker · intl | 1.2.2 · 6.1.0 · 1.1.2 · 0.20.2 | `pubspec.yaml` |
| | Android: AGP · Kotlin · Gradle · JDK | 8.11.1 · 2.2.20 · 8.14 · 21 | `settings.gradle.kts`, `gradle-wrapper.properties` |
| Backend + panel | Node.js | 22 LTS (`node:22-alpine`) | `panel_web/Dockerfile` |
| | Next.js (App Router, Turbopack) | 16.2.7 | `package.json` |
| | React · React DOM | 19.2.4 | `package.json` |
| | TypeScript · ESLint | 5.x · 9.x | `package.json` |
| | Tailwind CSS | 4.x | `package.json` |
| | @supabase/supabase-js | 2.107 | `package.json` |
| | Leaflet · react-leaflet | 1.9.4 · 5.0.0 | `package.json` |
| Servicio de reportes | Python | 3.11 (`python:3.11-slim`) | `reportes/Dockerfile` |
| | FastAPI · Uvicorn | 0.115.6 · 0.34.0 | `requirements.txt` |
| | Pillow · python-pptx · staticmap | 11.1.0 · 1.0.2 · 0.5.7 | `requirements.txt` |
| | PyMuPDF · openpyxl · python-multipart | 1.28.0 · 3.1.5 · 0.0.20 | `requirements.txt` |
| Datos | Supabase (PostgreSQL 15 + Storage + Auth + Realtime) | administrado | `controltsr_supabase.sql`, migraciones |
| Automatización | n8n | 2.23.4 | `docker-compose.yml` |
| Proxy inverso | nginx | 1.29-alpine | `docker-compose.yml` |
| IA | OpenAI: `gpt-4.1-mini` (asistente) · `gpt-5.5` (lectura de hojas) | API | `.env` |
| Calidad | k6 · Jenkins · SonarQube Community | última · LTS JDK 21 · 25.10 | `pruebas/k6`, `Jenkinsfile`, `docker-compose.yml` |

### 1.2 Compatibilidad entre versiones

- **Next.js 16 ↔ React 19 ↔ Node 22.** Next 16 requiere React 19 y Node ≥ 20.9. Se usa Node 22 LTS, con soporte hasta 2027.
- **Flutter 3.47 ↔ Dart 3.13 ↔ AGP 8.11 ↔ Gradle 8.14 ↔ JDK 21.** Gradle 8.14 no admite Java 25, por eso la compilación del APK usa un JDK 21 LTS (`flutter config --jdk-dir`).
- **Python 3.11 ↔ PyMuPDF 1.28 / Pillow 11.** Todas publican paquetes binarios para 3.11, así que la imagen no necesita compiladores.
- **n8n 2.23 ↔ nginx.** n8n corre detrás de un proxy con `N8N_PROXY_HOPS=1` y WebSocket habilitado en nginx para su editor.

### 1.3 Por qué estas tecnologías y no otras

| Elección | Alternativas | Por qué sí | Contra y cómo se mitiga |
|---|---|---|---|
| **Flutter** | React Native, Kotlin nativo, PWA | Un código para Android e iOS con rendimiento nativo. Tiene buen soporte de cámara, GPS en segundo plano con servicio en primer plano y almacenamiento offline (Hive). | APK más pesado que el nativo: se quitan dependencias sin uso y se compila en modo *release*. |
| **Next.js (App Router)** | Express + React separado, Laravel, Django | Un solo proyecto TypeScript sirve el panel, ya renderizado en el servidor, y la API REST de la app. Los Server Components y Server Actions mantienen las claves en el servidor. | Atado al ecosistema de Node: se compila en modo `standalone` para Docker. |
| **Supabase** | Firebase, PostgreSQL propio, MongoDB | Es PostgreSQL real (SQL, claves foráneas, transacciones, RLS), con Storage para las fotos y Realtime incluidos. El plan gratuito alcanza para la tesis. | Depende de un proveedor: el esquema es SQL estándar y se puede migrar a un PostgreSQL propio. |
| **FastAPI (Python)** | Hacer todo en Node | Pillow, python-pptx y PyMuPDF son las mejores librerías para estampar fotos, armar PowerPoint y leer PDF. FastAPI valida las entradas con Pydantic. | Un servicio más que mantener: es interno, va en Docker y tiene su propio healthcheck. |
| **n8n** | Llamar a WhatsApp desde Next, Zapier | Es visual: la oficina puede cambiar la plantilla o el canal sin tocar código. Es libre y se aloja en el propio servidor. | Un punto más de falla: si n8n cae, el modo demo sigue funcionando y el error queda en el log. |
| **nginx** | Traefik, Caddy, exponer Next directo | Es estándar, liviano y conocido. Termina HTTPS, comprime, limita peticiones por IP y oculta los servicios internos. | Su configuración es manual: queda versionada en `nginx/templates`. |
| **BLoC** | Provider, Riverpod, GetX | Separa por completo la interfaz de la lógica, con eventos y estados explícitos. Se puede probar sin interfaz y es el patrón más documentado de Flutter. | Más código repetitivo: se mitiga con `Equatable` y Cubits para los estados simples. |

**Escalabilidad futura.**
- La API es *stateless*: la sesión es un JWT validado contra la base de datos. Por eso se pueden correr varias réplicas del panel detrás de nginx (`upstream panel { server panel1; server panel2; }`) sin cambiar código.
- El servicio de reportes ya trabaja con una cola. Puede pasar a varios trabajadores, o a un sistema de colas dedicado, sin tocar el panel.
- Supabase escala verticalmente, por plan, y PostgreSQL admite réplicas de lectura.

---

## 2. Arquitectura cliente-servidor (3 capas)

```
      CLIENTES                         SERVIDOR (lógica)                           DATOS
┌──────────────────┐   HTTPS + JWT  ┌───────────────────────────────┐   service_role ┌───────────────┐
│ App móvil Flutter│ ─────────────▶ │ nginx (única puerta de entrada)│ ─────────────▶ │ Supabase      │
│ chofer/ayudante  │                │   └▶ Next.js 16: API + panel   │                │ PostgreSQL    │
└──────────────────┘                │        ├▶ reportes (FastAPI)   │ ─────────────▶ │ Storage       │
┌──────────────────┐ HTTPS + cookie │        └▶ n8n ─▶ WhatsApp      │                └───────────────┘
│ Navegador (panel)│ ─────────────▶ │                                │
└──────────────────┘                └───────────────────────────────┘
```

| Rol | Componente | Responsabilidad |
|---|---|---|
| **Cliente** | App móvil (Flutter) | Interfaz, cámara, GPS y cola offline. **No tiene claves ni habla con la base**: solo consume la API REST con su token. |
| **Cliente** | Navegador del administrador | Muestra el panel, ya renderizado en el servidor. Solo recibe HTML/JSON y una clave pública que no da acceso a datos (ver §6.4). |
| **Servidor** | `panel_web` (Next.js) | Reglas de negocio: OTP, sesión única, límite de 10 viajes, correlativo, validaciones, auditoría y autorización del admin. |
| **Servidor** | `reportes` (FastAPI) | Procesos pesados: estampado de fotos, PowerPoint e IA de conformidades. Es interno: solo lo llama el panel. |
| **Servidor** | `n8n` | Integración con WhatsApp Cloud API para el código OTP. |
| **Datos** | Supabase | Persistencia (PostgreSQL) y archivos (Storage). Solo el servidor tiene la clave `service_role`. |

**Por qué es la mejor opción para este caso:**
1. **Seguridad.** Si la app hablara directo con la base, como en Firebase, cada celular llevaría credenciales y las reglas tendrían que defenderse fila por fila. Aquí la app solo tiene un token de sesión revocable desde el panel (HU-03).
2. **Reglas en un solo lugar.** El límite diario, el correlativo, la sesión única y la auditoría se aplican igual para cualquier cliente, presente o futuro: otra app, una integración.
3. **Clientes livianos.** El celular del chofer no procesa imágenes pesadas ni PowerPoint; eso ocurre en el servidor.
4. **Operación sin conexión.** La app guarda las fotos y el GPS en una cola local (`SyncQueue`) y los envía al servidor, que vuelve a validarlos, cuando regresa la señal.
5. **Despliegue y escalado independientes.** Cada capa se actualiza por separado: una nueva versión del panel no obliga a publicar la app.

Frente a las alternativas: un **monolito** donde la app habla directo con la base no garantiza las reglas ni la seguridad; los **microservicios completos** agregan complejidad operativa que no se justifica para una flota de este tamaño. La arquitectura de 3 capas con un servicio auxiliar es el punto medio.

---

## 3. Patrones de diseño y cómo se enlazan

### 3.1 App móvil (Flutter)

| Patrón | Dónde | Para qué |
|---|---|---|
| **BLoC** (Business Logic Component) | `lib/blocs/*`: `AuthBloc`, `HomeBloc`, `HistorialBloc`, `EnRutaBloc`, `NuevoViajeBloc`, `PerfilBloc`; Cubits: `TemaCubit`, `ConectividadCubit` | La pantalla envía **eventos** (`AuthSolicitarOtp`, `EnRutaSubirFoto`…) y dibuja **estados** (`AuthState`, `EnRutaState`). La lógica no depende de los widgets. |
| **Repository** | `lib/data/repositories/*`: `AuthRepository`, `ViajeRepository`, `HomeRepository`, `PerfilRepository` | Encapsula el acceso a la API. El BLoC no sabe de HTTP ni de JSON. |
| **Modelo / DTO** | `lib/data/models/*`: `Viaje`, `Destino`, `Sesion`, `Perfil`, `HomeData` (`fromJson`) | Traduce el JSON de la API a objetos tipados. |
| **Singleton / servicio** | `LocationTracker.instance`, `SyncQueue`, `ConnectivityService`, `SessionStore` | Un único rastreador GPS y una única cola offline para toda la app. |
| **Observer** | Streams de BLoC y `ValueNotifier` (`viajeActivo`), `BlocListener` | La interfaz reacciona a cambios sin consultar en bucle. |
| **Inyección de dependencias** | `MultiBlocProvider` (`main.dart`, `main_shell.dart`), repositorios que reciben `ApiClient?` y el token por constructor | Facilita las pruebas: se reemplaza el cliente HTTP por uno falso. |

### 3.2 Panel web y API (Next.js)

| Patrón | Dónde | Para qué |
|---|---|---|
| **BFF** (Backend for Frontend) / capa de servicio | `app/api/*` para la app; `app/(panel)/*` con Server Components para el panel | Un backend adaptado a cada cliente sobre las mismas reglas de `lib/`. |
| **MVC del App Router** | Vista = `page.tsx` (Server Component); Controlador = Server Actions (`acciones.ts`) y Route Handlers; Modelo = `lib/` (`viajes-filtro.ts`, `reportes.ts`, `sesion.ts`, `auth.ts`) | Separa lo que se muestra de lo que se decide y de lo que se guarda. |
| **Proxy / Gateway** | `/api/admin/reportes` y `/api/admin/conformidades/[...ruta]` hacia el servicio interno; nginx delante de todo | El navegador nunca ve los servicios internos y toda petición pasa por la autorización del admin. |
| **Middleware / Proxy de Next** | `proxy.ts` | CORS de la API y bloqueo del panel si llega por un túnel público. |
| **Observer** | Realtime de `avisos_panel` → `router.refresh()` | El panel se actualiza en vivo sin exponer datos. |

### 3.3 Servicio de reportes (Python)

| Patrón | Dónde |
|---|---|
| **Productor-consumidor (cola de trabajo)** | `servicio_reportes.py`: cola + un trabajador + 3 reintentos (HU-12) |
| **DTO validados** | Clases `BaseModel` de Pydantic: `ViajeRef`, `DiaRef`, `MesRef`, `Reestampado`, `ReporteRef`, `Correccion` |
| **Pipeline** | Conformidades: `extraer()` (PDF → imágenes → IA) → `analizar()` (reglas + base) → `escribir()` (xlsm) |
| **Caché** | Fotos estampadas indexadas por URL (`cache_estampadas`) |

### 3.4 Cómo se enlazan

El contrato entre la app y el panel es **REST/JSON con token Bearer**:

```
Pantalla ──evento──▶ BLoC ──llama──▶ Repository ──HTTP JSON + Bearer──▶ Route Handler (Next)
   ▲                  │                                                   │ valida sesión (lib/sesion.ts)
   └──estado nuevo────┘ ◀── modelo (fromJson) ◀── respuesta JSON ◀────────┘ reglas (lib/) → Supabase
```

El mismo JSON que devuelve, por ejemplo, `GET /api/viajes` (TypeScript) es el que `Viaje.fromJson` (Dart) convierte en objeto. El panel del administrador ve esos mismos datos en vivo porque comparte la capa `lib/` y la base de datos.

---

## 4. Programación orientada a objetos

| Concepto | Dónde se aplica | Beneficio |
|---|---|---|
| **Clases y encapsulamiento** | Repositories (`ViajeRepository` oculta las rutas y el JSON), `ApiClient` (oculta encabezados, token y expiración de sesión), `SyncQueue` (oculta Hive) | Cada clase tiene una sola responsabilidad. Si cambia la API, solo cambia el repositorio. |
| **Herencia** | `AuthEvent` (abstracta) → `AuthSolicitarOtp`, `AuthVerificarOtp`, `AuthReenviarOtp`, `AuthCerrarSesion`…; `EnRutaEvent` → `EnRutaSubirFoto`, `EnRutaFinalizar`…; `AuthBloc extends Bloc`; widgets `extends StatelessWidget/StatefulWidget`; `UpperCaseFormatter extends TextInputFormatter`; modelos Pydantic `extends BaseModel` | Se reutiliza el comportamiento del framework y se agregan solo las particularidades. |
| **Polimorfismo** | El BLoC registra un manejador por tipo de evento (`on<AuthSolicitarOtp>`, `on<AuthVerificarOtp>`); Flutter llama a `build()` de cada widget sin saber de qué clase concreta es | Agregar un evento nuevo no obliga a tocar los existentes (principio abierto/cerrado). |
| **Abstracción** | Eventos abstractos, `Equatable` para comparar estados por valor, `ApiException implements Exception` como excepción de dominio | La interfaz trabaja con conceptos del negocio ("sesión expirada") y no con códigos HTTP. |
| **Composición** | `MainShell` compone pestañas y BLoCs; `EnRutaScreen` compone `_InfoViaje`, `_SlotFoto`… | Pantallas grandes armadas con piezas pequeñas y probables por separado. |

En el panel (TypeScript), React y Next favorecen la composición de funciones y los tipos estructurales (`type`) más que las clases. Las mismas ideas están presentes: encapsulamiento en módulos (`lib/`), contratos tipados y composición de componentes. Usar clases ahí iría contra el estilo del framework sin dar beneficios.

---

## 5. Despliegue con Docker y nginx

```
                Internet :80/:443
                       │
                 ┌─────▼─────┐   ${DOMINIO}       ┌────────────┐
                 │   nginx   │ ─────────────────▶ │ panel:3000 │ ──▶ reportes:8000 (interno)
                 │ 1.29      │   n8n.${DOMINIO}   └────────────┘ ──▶ n8n:5678 (interno, OTP)
                 └───────────┘ ─────────────────▶   n8n:5678 (editor)
```

- `docker compose --profile panel up -d --build` levanta **nginx + panel + reportes + n8n**.
- Solo nginx publica un puerto hacia la red. `panel`, `reportes` y `n8n` escuchan en `127.0.0.1` para uso local y se comunican por la red interna de Docker.
- nginx: límite de 10 códigos por minuto por IP en `/api/auth/` y 20 peticiones/s en `/api/`, subidas de hasta 100 MB, tiempos de espera largos para PPT y conformidades, caché de estáticos, `gzip` y `server_tokens off`.
- El panel agrega las cabeceras `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y CSP `frame-ancestors`.
- **HTTPS en producción:** obtener el certificado con Certbot (`certbot certonly --webroot` o el plugin de nginx), montar `/etc/letsencrypt` en el contenedor, agregar `listen 443 ssl` con `ssl_certificate`, la cabecera `Strict-Transport-Security` y redirigir el puerto 80 al 443. Luego definir en `.env`: `PROTOCOLO=https` y `N8N_SECURE_COOKIE=true`.

### 5.1 n8n en producción (que no sea un obstáculo)

1. **El OTP no depende del dominio público.** El panel llama a `http://n8n:5678/webhook/control-tsr-otp` por la red interna. Cambiar de dominio, o poner HTTPS, no afecta el envío del código.
2. **El editor sí queda publicado** en `n8n.${DOMINIO}`, con `N8N_HOST`, `N8N_PROTOCOL`, `WEBHOOK_URL` y `N8N_PROXY_HOPS=1`, para que las URLs y las cookies sean correctas detrás de nginx.
3. **Versión fija** (`n8nio/n8n:2.23.4`) y datos en el volumen `n8n_data`. Una actualización de n8n no rompe el flujo por sorpresa.
4. **Sin credenciales en el flujo:** el token de WhatsApp está en `n8n/.env` y se lee con `$env`.
5. **Tolerancia a fallas:** si n8n no responde, el panel no se cae; registra el error ("n8n no pudo enviar el OTP…") y el usuario puede pedir otro código.

---

## 6. Calidad, rendimiento y seguridad

### 6.1 Pruebas funcionales
- `scripts/prueba_integral.py`: 29 verificaciones de punta a punta, que limpian lo que crean.
- `flutter test` (pruebas unitarias) y `flutter analyze`; `tsc --noEmit` y `eslint` en el panel.

### 6.2 Prueba de carga (k6)
`pruebas/k6/carga.js` sube por etapas de 10 a 50, 100 y 200 usuarios virtuales haciendo lo que hace la app (inicio, historial, destinos, perfil) y abre el login del panel. Umbrales: p95 < 1.5 s y errores < 1 %. El resultado indica hasta cuántos usuarios simultáneos aguanta el servidor con tiempos aceptables (ver §6.5).

### 6.3 Integración continua (Jenkins) y código limpio (SonarQube)
- `Jenkinsfile`: calidad del panel → del servicio → de la app → análisis SonarQube → *quality gate* → construcción y despliegue con Docker + nginx → prueba de carga k6 → auditoría de seguridad.
- `sonar-project.properties` analiza TypeScript (panel) y Python (reportes) en un solo proyecto. SonarQube Community no analiza Dart: la app se valida con `flutter analyze` y `flutter test` en el pipeline.
- `docker compose --profile calidad up -d` levanta SonarQube (`:9000`) y Jenkins (`:8081`). Jenkins usa una imagen propia (`jenkins/Dockerfile`) y se configura solo con `jenkins/casc.yaml`: usuario, credenciales, servidor SonarQube y el job `ControlTSR`, que clona este repositorio.
- Quality Gate «ControlTSR»: las condiciones de *Sonar way* sin la de cobertura (0 problemas nuevos, duplicación ≤ 3 %, puntos sensibles revisados, A en seguridad y fiabilidad).
- Resultado del 3 nov 2026: Quality Gate aprobado, A en seguridad, fiabilidad y mantenibilidad, 0 bugs y 0 vulnerabilidades.

### 6.4 ¿Qué se ve desde la consola del navegador? (`scripts/auditoria_seguridad.py`)

| Revisión | Resultado |
|---|---|
| Secretos (`service_role`, OpenAI, `JWT_SECRET`) dentro del JavaScript que descarga el navegador | **No aparecen** en ninguno de los archivos. |
| Tablas legibles con la clave pública (anon), que sí viaja al navegador | **Se encontró y corrigió:** las migraciones de tiempo real daban lectura pública a viajes, GPS, fotos, auditoría y cisternas. La migración `0007_avisos_panel.sql` cerró esas tablas; ahora el tiempo real usa una tabla de avisos que solo dice "cambió la tabla X a tal hora". Hoy **0 tablas** son legibles y ninguna acepta escrituras con esa clave. |
| Buckets de Storage | No se pueden listar ni subir archivos con la clave pública. |
| Páginas y API del panel sin sesión | Redirigen al login o responden 401. |
| Cabeceras de seguridad | Agregadas; `X-Powered-By` oculto. |
| Pendiente de configuración | `OTP_DEV_ECHO=true` (modo demo): en producción debe ser `false`, una vez configurado WhatsApp. |

### 6.5 Resultados de la prueba de carga

Con 200 usuarios simultáneos y 17 058 peticiones: **0 % de errores**, mediana de 472 ms y p95 de 1.12 s, cumpliendo todos los umbrales. Con un solo contenedor, 200 usuarios es el techo cómodo; para escalar se agregan réplicas detrás de nginx. Detalle completo en [`pruebas/k6/resultado.md`](../pruebas/k6/resultado.md).
