# ControlTSR — Manual de usuario

ControlTSR controla la flota de cisternas de agua de **Transportes y Servicios Rafael S.A.C.** en los contratos con SEDAPAL (ítems 9 y 10). Tiene dos partes:

- **App móvil**: la usan el chofer y el ayudante de cada cisterna para registrar sus viajes y las fotos de evidencia.
- **Panel web**: lo usa el personal de oficina para ver la operación en vivo, administrar la flota y preparar los reportes para SEDAPAL.

> En el panel, **Gotita** (la gotita de agua de abajo a la derecha) responde solo temas del trabajo de oficina en ControlTSR. Responde dudas sobre cualquier pantalla y puede consultar los datos del día ("¿cuántos viajes hizo B2V826 hoy?"). Al iniciar sesión se abre solo con el **Análisis del día**: cómo va la operación frente a ayer y a la semana, y las alertas que requieren acción, cada una con la pantalla donde se resuelve.

---

## 1. Conceptos

| Término | Significado |
|---|---|
| Placa | Identifica a la cisterna (6 caracteres, ej. `B2V826`). Cada placa tiene un chofer y, opcionalmente, un ayudante. |
| Ítem | 9 o 10. Define el contrato SEDAPAL, los destinos disponibles y el reporte de la cisterna. |
| Contrato | Uno vigente por ítem. Al marcar uno nuevo como vigente, el anterior pasa a finalizado y las cisternas empiezan un reporte nuevo. |
| Viaje | Cada servicio de la cisterna: **En curso**, **Completado** o **Cancelado**. Máximo 10 por placa al día; el número se reinicia cada día. |
| Evidencias | Foto de **llenado** (obligatoria) y foto de la **hoja de conformidad** (si falta, se pide una justificación). |
| Reporte SEDAPAL | PowerPoint con una foto estampada por viaje (fecha, dirección, placa, índice y mini-mapa), 4 por diapositiva. |

---

## 2. App móvil (chofer y ayudante)

### 2.1 Ingresar
1. Escribe la **placa** (se pasa sola a mayúsculas) y elige el rol **Chofer** o **Ayudante**.
2. Toca **Recibir código por WhatsApp**. Llega un código de 6 dígitos que vence en 5 minutos.
3. Escribe el código en las 6 casillas; se envía solo al completarlo. Puedes pedir otro con **Reenviar código** (cada 60 segundos).

Reglas:
- 3 códigos incorrectos en una hora bloquean esa placa y rol por 1 hora.
- Solo puede haber **una sesión por placa y rol**. Si ya hay una abierta en otro celular, ciérrala desde ese celular o pide a la oficina que la cierre desde **Sesiones**.
- La sesión dura 30 días. Si la oficina la cierra, la app vuelve sola a la pantalla de ingreso.

### 2.2 Pestañas
- **Inicio**: unidad asignada, viaje en curso (tócalo para continuar) y viajes recientes.
- **Nuevo**: registrar un viaje.
- **Historial**: viajes de Hoy, Esta semana, Este mes o Todos.
- **Perfil**: tus datos, estado de la cisterna (Operativa / En mantenimiento), modo oscuro y **Cerrar sesión**.

Si tienes un viaje en curso, arriba aparece una barra naranja **"Viaje #N en curso · Continuar"** en todas las pestañas.

**Gotita, el asistente.** La gotita de agua de abajo a la derecha saluda de vez en cuando; tócala para abrir el chat. Responde solo dudas de uso de la app ("¿Cómo inicio un viaje?", "¿Qué hago si no tengo la foto de conformidad?", "¿Qué me falta para finalizar?", "¿Cuántos viajes me quedan hoy?") y solo ve los datos de tu propia cisterna. Mientras piensa aparece una nube sobre su cabeza. Si preguntas algo que no es de la app, te lo recuerda.

### 2.3 Registrar un viaje
1. Ve a **Nuevo**. El número de viaje, la fecha, la hora de inicio y el origen se llenan solos.
2. Si hace falta, toca la hora para corregirla (no se permite una hora futura).
3. Elige el destino (solo aparecen los de tu ítem) y toca **Iniciar Viaje**.

No se puede iniciar otro viaje si ya hay uno en curso.

### 2.4 Durante el viaje ("Viaje en ruta")
- El mapa muestra la ruta, tu posición y el destino. La ubicación se envía cada 30 segundos, **también con la pantalla apagada**: en Android verás la notificación fija "Viaje en curso". La primera vez acepta los permisos de **ubicación "Permitir todo el tiempo"** y de **notificaciones**.
- Toma la **Foto de llenado** (obligatoria) y la foto de la **hoja de conformidad**.
- **Finalizar**: si falta la foto de conformidad, la app pide escribir el motivo.
- **Cancelar viaje** pide confirmación y un motivo.
- **Sin internet** las fotos y el GPS quedan pendientes y se envían solos cuando vuelve la señal (barra "Sin conexión · N pendiente(s)").

---

## 3. Panel web (oficina)

Entra con tu correo y contraseña de administrador. El menú lateral tiene dos grupos.

### 3.1 Operación
- **Cisternas (inicio)**: cisternas trabajando hoy, en ruta ahora, viajes del día, unidades que no salieron, la flota y los últimos viajes. Se actualiza solo.
- **Mapa en vivo**: cisternas con viaje en curso que enviaron GPS en los últimos 20 minutos. Se refresca cada 30 segundos.
- **Viajes**: tabla con filtros (periodo, fechas, placa, ítem, destino, estado y evidencias). Las etiquetas "Llenado / Conformidad" abren las fotos. **Exportar CSV** descarga lo filtrado para Excel. La placa abre su detalle (viajes, fotos y PPT por día o por mes).
- **Reportes SEDAPAL**: un reporte por placa y contrato.
  - Estados: *Con pendientes*, *Completo · por revisar* o *Listo para SEDAPAL*.
  - **Revisar** abre las páginas agrupadas por diapositiva. En cada una: **Foto** (reemplazar/agregar), **Datos** (dirección, distrito, provincia y hora; se vuelve a estampar) y el **historial** (reloj) para volver a una versión anterior.
  - Pendientes: *Viaje sin foto* (Subir foto), *Foto sin procesar* (Procesar ahora) y *Foto sin viaje válido* (Descartar).
  - **Marcar listo para SEDAPAL** se habilita sin pendientes; si luego se corrige algo, la marca se quita sola. **Descargar PPT** baja el reporte completo en orden.
- **Conformidades IA**: ver la sección 4.

### 3.2 Administración
- **Flota y personal**: **Nueva cisterna** (placa, capacidad, ítem, estado, chofer y ayudante con DNI y celular de WhatsApp de 9 dígitos). En la tabla: Editar, Dar de baja / Reactivar (la baja impide el ingreso y cierra sesiones) y Bloquear / Habilitar a cada trabajador.
- **Contratos**: Nuevo contrato (número, ítem, zona, fechas, vigente); Editar y Finalizar / Marcar vigente.
- **Destinos**: Nuevo destino (nombre, ítem, distrito y coordenadas opcionales); Editar y Desactivar / Activar.
- **Sesiones**: personal conectado, con filtros. **Cerrar sesión** desconecta al instante ese celular (útil si se perdió).
- **Auditoría**: todo lo que pasa en la app y el panel, con filtros por periodo, origen, evento, placa, rol y fechas.

---

## 4. Hojas de conformidad con IA

Llena la plantilla de conformidades (`.xlsm`) a partir de las hojas escaneadas. La IA **solo propone**: nada se escribe hasta que una persona confirma.

1. **Conformidades IA → Nuevo lote**: elige la **fecha** de las hojas, sube la **plantilla .xlsm** más reciente (con la base de beneficiarios) y uno o varios **PDF o fotos** en orden. Toca **Subir y leer con IA**.
2. Espera a que termine (se ve el avance por página; ~25 s por hoja).
3. Revisa:
   - Arriba, el **resumen**: beneficiarios, DNI corregidos, nuevos y cuántos hay por revisar (Alta, Media, Baja).
   - **Datos del viaje por verificar**: avisos de la cabecera (placa, localidad, horas, cloro). Al tocarlos se ve la página.
   - **Para revisar**: casos ordenados por prioridad. Al elegir uno ves **lo que leyó la IA** (lo dudoso en naranja), la **hoja escaneada** al lado y el formulario con lo que se registrará.
   - Corrige DNI, nombre, dirección o código de hogar y toca **Guardar corrección**. Queda marcado como dato puesto por una **persona** (con tu correo y la hora). **Volver a lo de la IA** lo deshace.
4. **Confirmar y generar Excel**. Descarga:
   - **Excel (.xlsm)**: la plantilla llena (la original no se modifica), con la macro intacta.
   - **Reporte de revisión**: resumen, puntos por revisar, cambios hechos en la base y quién decidió cada dato (IA o persona).

Reglas que aplica:
1. Los datos del viaje salen de la hoja; la placa no cambia el ítem ni el surtidor. Los beneficiarios se buscan por **DNI** y la macro completa el resto.
2. Si la hoja y la base no coinciden (nombre, dirección, código de hogar), **manda la hoja** y se corrige la base.
3. Si el DNI no existe, se crea un beneficiario **nuevo**. Lo que no se leyó bien queda marcado con `#` al inicio del campo (por ejemplo `# MARÍA PÉREZ (DNI ILEGIBLE)`); si el DNI no se lee, se le asigna uno provisional que empieza con 99. En el Excel se encuentran filtrando por `#`.

Si corriges algo después de generar, vuelve a generar el Excel.

**Estadísticas.** Al generar el Excel, el asistente publica solo en el chat cuántas hojas están bien y cuáles están mal y por qué. En la pantalla del lote, la tabla **Estadísticas por hoja** muestra cada hoja con su estado (*Bien*, *Verificar* o *Revisar*); al tocar una fila se ve la hoja escaneada. El botón **Analizar con el asistente** pide el mismo informe cuando quieras.

---

## 5. Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| No llega el código | Verifica el celular en Flota y personal y que el trabajador no esté bloqueado. |
| "Ya hay una sesión abierta" | Ciérrala desde **Sesiones** en el panel. |
| "Demasiados intentos" | Espera 1 hora. |
| La cisterna no sale en el mapa | Solo salen las que tienen viaje en curso y enviaron GPS en los últimos 20 minutos. Revisa que la app tenga permiso de ubicación "todo el tiempo". |
| No se puede marcar el reporte como listo | Resuelve primero los pendientes. |
| "Límite alcanzado" | Ya hay 10 viajes hoy con esa placa. |
| "El servicio de reportes no está disponible" | El contenedor de reportes está apagado: `docker compose up -d`. |
