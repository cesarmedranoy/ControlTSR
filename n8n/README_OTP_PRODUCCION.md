# OTP por WhatsApp — Producción (Cloud API oficial)

Para enviar el código a **cualquier número** (los 200+ choferes), sin el límite
de 5 del número de prueba y sin la ventana de 24h, se usa un **número real de la
empresa** + una **plantilla de autenticación** aprobada por Meta.

> El código de la app NO cambia. Solo se cambia el nodo de envío de n8n para que
> use una plantilla y lea las credenciales desde variables de entorno.

---

## Resumen del por qué
- **Número de prueba** de Meta → máximo 5 destinatarios. No sirve para 200.
- **Número real + verificación de negocio + plantilla de autenticación** →
  envío ilimitado a cualquier número, de pago por mensaje (~US$0.03–0.05 c/u).

---

## Pasos en Meta (los hace la empresa, una sola vez)

### 1. Verificación del negocio
Meta Business Suite → **Configuración del negocio → Centro de seguridad** →
**Verificar negocio**. Sube los documentos de Transportes y Servicios Rafael
S.A.C. (RUC/ficha, dirección). Puede tardar de horas a días.

### 2. Agregar el número real de la empresa
En tu app de Meta → **WhatsApp → Configuración de la API → Paso 2:
Configuración de producción** → **Agregar número de teléfono**.
- Debe ser un número que **no** esté usándose en la app normal de WhatsApp
  (o migrarlo). Se verifica por SMS/llamada.
- Anota su **Identificador del número de teléfono** (Phone Number ID real).

### 3. Crear la plantilla de autenticación
**WhatsApp Manager → Plantillas de mensajes → Crear plantilla** →
- Categoría: **Autenticación**.
- Idioma: **Español** (anota el código: `es` o `es_PE`).
- Nombre: `controltsr_otp` (en minúsculas, sin espacios).
- Tipo de botón: **Copiar código** (one-tap/copy-code).
- Las plantillas de autenticación suelen aprobarse rápido (minutos a horas).

### 4. Registrar el número (PIN de 2 pasos)
En la misma sección, **registra** el número con un PIN de verificación en dos
pasos (te lo pide la API la primera vez).

### 5. Token permanente (Usuario del Sistema)
Meta Business Suite → **Usuarios → Usuarios del sistema** → crear uno (rol Admin)
→ **Generar token** → asignar la app y los permisos `whatsapp_business_messaging`
y `whatsapp_business_management` → **token permanente** (no caduca).

---

## Conectarlo en ControlTSR

1. Copia `n8n/.env.example` a `n8n/.env` y rellena:
   ```
   WHATSAPP_PHONE_NUMBER_ID=<el id del número real>
   WHATSAPP_TOKEN=<el token permanente del Usuario del Sistema>
   WHATSAPP_TEMPLATE_NAME=controltsr_otp
   WHATSAPP_TEMPLATE_LANG=es
   ```
2. Levanta n8n con compose (toma las variables):
   ```bash
   docker compose up -d n8n
   ```
3. Importa `n8n/workflow_otp_whatsapp_prod.json` y **actívalo**
   (desactiva el de prueba para que no choquen en el mismo webhook).
4. En `panel_web/.env.local` pon `OTP_DEV_ECHO=false` para que el código viaje
   **solo** por WhatsApp.

Listo: `solicitar-otp` → n8n → plantilla de autenticación → llega a cualquiera
de los 200 números, sin ventana de 24h.

---

## Mientras tanto (verificación pendiente)
Hasta que la verificación de Meta termine, deja `OTP_DEV_ECHO=true` para que el
login siga funcionando (el código aparece en la app). Es solo para desarrollo;
en la entrega final se apaga.
