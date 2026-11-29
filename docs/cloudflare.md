# Cloudflare — anti-bots y protección contra inyecciones

Dos capas independientes:

1. **Turnstile** ("no soy un robot") en los logins → ya integrado en el código.
2. **Proxy + WAF de Cloudflare** delante del dominio → configuración en el panel de Cloudflare.

## 1. Turnstile (código ya hecho)

1. dash.cloudflare.com → **Turnstile** → *Add widget*.
   - Hostnames: el dominio del panel (p. ej. `panel.tudominio.com`). Para la app
     móvil agrega también el dominio que uses en `TURNSTILE_BASE_URL`.
   - Modo: *Managed*.
2. Copia las dos claves:
   - **Site key** (pública) y **Secret key** (privada).
3. `panel_web/.env.local` (y la del servidor de producción):
   ```
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site key>
   TURNSTILE_SECRET_KEY=<secret key>
   ```
   `NEXT_PUBLIC_*` se incrusta al compilar: ponla **antes** de `docker build`
   (el Dockerfile ya lee `.env.local` como secret en el build).
4. App móvil (Android/iOS):
   ```
   flutter run --dart-define=TURNSTILE_SITE_KEY=<site key> \
               --dart-define=TURNSTILE_BASE_URL=https://panel.tudominio.com
   ```
5. Sin `TURNSTILE_SECRET_KEY` el backend NO exige el token (modo desarrollo).
   En producción debe estar definida. Si Cloudflare no responde, el backend
   rechaza (falla cerrado).

Dónde se exige: `POST /api/auth/solicitar-otp` (app) y `POST /api/admin/login`
(panel). Claves de prueba de Cloudflare (aprueban siempre):
site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`.

Limitación: en Flutter **web** no se usa el WebView, así que allí el desafío no
se muestra; la app móvil real (Android/iOS) sí.

## 2. Proxy + WAF (en el panel de Cloudflare)

1. **DNS**: registro del subdominio del panel con la nube **naranja** (proxied).
2. **SSL/TLS**: modo *Full (strict)*; activar *Always Use HTTPS*.
3. **Security → WAF → Managed rules**: activar *Cloudflare Managed Ruleset* y
   *OWASP Core Ruleset* (cubren SQL injection, XSS, etc.).
4. **Security → WAF → Rate limiting rules** (regla recomendada):
   - Expresión: `(http.request.uri.path in {"/api/auth/solicitar-otp" "/api/auth/verificar-otp" "/api/admin/login"})`
   - 10 peticiones / 1 minuto por IP → acción *Block* (10 min).
5. **Security → Bots**: activar *Bot Fight Mode*.
6. **Cerrar el origen**: que el servidor solo acepte tráfico de Cloudflare
   (firewall con los rangos de IP de Cloudflare, o usar *Cloudflare Tunnel*).
   Sin esto, alguien puede saltarse el WAF yendo directo a la IP.

## Sobre las inyecciones SQL

El backend usa `@supabase/supabase-js`, que envía consultas parametrizadas
(PostgREST), así que no concatena SQL a mano. El WAF es una capa adicional, no
la única defensa. La IP real del cliente llega en `CF-Connecting-IP` y el
backend ya la usa al verificar Turnstile.
