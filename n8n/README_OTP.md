# Workflow n8n — OTP por WhatsApp (RF-01)

Envía el código de verificación al WhatsApp del trabajador cuando la app llama a
`POST /api/auth/solicitar-otp`. El backend hace un `POST` al webhook de n8n con:

```json
{ "telefono": "+51987654321", "codigo": "258539", "nombre": "Juan Pérez",
  "placa": "B2V826", "rol": "chofer", "mensaje": "ControlTSR: tu código es 258539..." }
```

## Nodos
1. **Recibir OTP** — Webhook `POST /webhook/control-tsr-otp`.
2. **Enviar WhatsApp** — HTTP Request a la WhatsApp Cloud API de Meta.
3. **Responder OK** — devuelve `{ ok: true }`.

## Pasos para activarlo
1. Levantar n8n (Docker):
   ```bash
   docker run -it --rm -p 5678:5678 -v n8n_data:/home/node/.n8n n8nio/n8n
   ```
2. En n8n: **Import from File** → `workflow_otp_whatsapp.json`.
3. En el nodo **Enviar WhatsApp**, reemplazar:
   - `YOUR_PHONE_NUMBER_ID` → el *Phone number ID* de tu app de WhatsApp (Meta).
   - `YOUR_WHATSAPP_TOKEN` → el access token (`WHATSAPP_API_TOKEN`).
4. Activar el workflow (toggle **Active**).
5. En `panel_web/.env.local`:
   ```
   N8N_OTP_WEBHOOK_URL=http://localhost:5678/webhook/control-tsr-otp
   OTP_DEV_ECHO=false
   ```
   (Si el backend corre en Docker junto a n8n, usar `http://n8n:5678/...`.)

## ⚠️ Importante sobre Meta (mensajes iniciados por la empresa)
La Cloud API solo permite **texto libre** dentro de la ventana de 24 h después de
que el usuario te escribió. Para enviar un OTP *sin* que el usuario escriba
primero (caso real), Meta exige una **plantilla de autenticación aprobada**.

- **Para la demo/tesis**: que el teléfono de prueba le escriba algo al número de
  WhatsApp Business primero; así el nodo de **texto** de este workflow funciona.
- **Para producción**: crear una plantilla *authentication* en Meta y cambiar el
  body del nodo a `"type": "template"` con el código como parámetro.

## Alternativa sin plantillas (Evolution API / whatsapp-web.js)
Si no quieres lidiar con la verificación de Meta, se puede usar Evolution API
(conecta tu WhatsApp escaneando un QR, envía texto libre sin plantillas). En ese
caso el nodo **Enviar WhatsApp** apunta a tu instancia de Evolution en vez de a
`graph.facebook.com`. Avísame y te dejo esa variante del workflow.
