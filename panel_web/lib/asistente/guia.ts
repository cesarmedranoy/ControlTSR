/**
 * Guía de uso de ControlTSR: base de conocimiento del asistente del panel
 * (HU-20). Describe cada pantalla tal como está construida; si cambia la UI,
 * hay que actualizar este texto para que el asistente no enseñe pasos viejos.
 */
export const GUIA_CONTROLTSR = `
# ControlTSR — Guía de uso

ControlTSR controla la flota de cisternas de agua de Transportes y Servicios Rafael S.A.C. para los contratos con SEDAPAL (ítems 9 y 10). Tiene dos partes:
- App móvil: la usan el chofer y el ayudante de cada cisterna.
- Panel web: lo usa el personal de oficina (administradores).

## Conceptos
- Placa: identifica a la cisterna (6 caracteres, ej. B2V826). Cada placa tiene un chofer y, opcionalmente, un ayudante.
- Ítem: 9 o 10. Define el contrato SEDAPAL, los destinos disponibles y el reporte PPT de la cisterna.
- Contrato: hay uno vigente por ítem. Al marcar uno nuevo como vigente, el anterior del mismo ítem pasa a finalizado y las cisternas empiezan un reporte nuevo.
- Viaje: cada servicio de la cisterna. Estados: En curso, Completado, Cancelado. Máximo 10 viajes por placa al día. El número de viaje es correlativo por placa y se reinicia cada día.
- Evidencias: foto de llenado (obligatoria) y foto de la hoja de conformidad. Si no hay foto de conformidad, se exige una justificación para finalizar.
- Reporte SEDAPAL: PPT con una foto estampada (fecha, dirección, placa, índice y mini-mapa) por cada viaje completado, 4 fotos por diapositiva.

## App móvil (chofer y ayudante)
### Ingresar
1. Escribir la placa (se pasa a mayúsculas sola) y elegir el rol: Chofer o Ayudante.
2. Tocar "Recibir código por WhatsApp". Llega un código de 6 dígitos que vence en 5 minutos.
3. Escribir el código en las 6 casillas; se envía solo al completarlo. Se puede pedir otro con "Reenviar código" (espera de 60 segundos).
Reglas: 3 códigos incorrectos en una hora bloquean esa placa y rol por 1 hora. Solo puede haber una sesión abierta por placa y rol: si ya hay una en otro celular, hay que cerrarla primero (desde ese celular con "Cerrar sesión" o la oficina desde Sesiones del panel). La sesión dura 30 días.
Si la oficina cierra la sesión, la app vuelve sola a la pantalla de ingreso.

### Pestañas
- Inicio: unidad asignada, viaje en curso (tocarlo para continuar) y viajes recientes.
- Nuevo: registrar un viaje.
- Historial: viajes filtrados por Todos, Hoy, Esta semana o Este mes.
- Perfil: datos del trabajador, estado de la cisterna (Operativa o En mantenimiento), modo oscuro y "Cerrar sesión".

### Registrar un viaje
1. Ir a la pestaña "Nuevo". El número de viaje, la fecha, la hora de inicio y el origen se llenan solos.
2. La hora de inicio se puede corregir tocándola (no se permite una hora futura).
3. Elegir el destino de la lista (solo aparecen los del ítem de la cisterna) y tocar "Iniciar Viaje".
No se puede iniciar otro viaje si ya hay uno en curso.

### Durante el viaje (pantalla "Viaje en ruta")
- El mapa muestra la ruta recorrida, la posición actual y el destino. La ubicación se envía cada 30 segundos, también con la pantalla apagada: en Android aparece la notificación fija "Viaje en curso". La primera vez hay que permitir la ubicación "todo el tiempo" y las notificaciones.
- Si se cierra la app con un viaje en curso, al abrirla aparece arriba la barra naranja "Viaje #N en curso · Continuar".
- Capturar la "Foto de llenado" (obligatoria) y la foto de la hoja de conformidad.
- Finalizar: si falta la foto de conformidad, la app pide escribir una justificación ("Finalizar sin conformidad").
- "Cancelar viaje" pide confirmación y un motivo.
- Sin internet, las fotos y el GPS quedan como pendientes y se sincronizan solos al volver la conexión (barra "Sin conexión · N pendiente(s)").

## Panel web (oficina)
Se ingresa con correo y contraseña de administrador. El menú lateral tiene dos grupos.

### Operación
- Cisternas (Inicio / Resumen de operación): números del día (cisternas trabajando hoy, en ruta ahora, viajes de hoy, unidades que no salieron), la flota y los últimos viajes. Se actualiza solo.
- Mapa en vivo: posición de las cisternas con viaje en curso que enviaron GPS en los últimos 20 minutos. Se refresca cada 30 segundos.
- Viajes: tabla con filtros por periodo (Hoy, Ayer, Últimos 7 días, Este mes, Todo), fechas desde/hasta, placa, ítem, destino, estado y evidencias (fotos completas o faltan fotos). Al hacer clic en las etiquetas "Llenado / Conformidad" se ven las fotos en grande. "Exportar CSV" descarga la tabla filtrada para Excel. "Placa" abre el detalle de la cisterna.
- Detalle de placa: datos de la cisterna, todos sus viajes con fotos y descargas de PPT por mes o por día.
- Reportes SEDAPAL: un reporte por placa y contrato.
  - La lista muestra páginas, pendientes y estado: "Con pendientes", "Completo · por revisar" o "Listo para SEDAPAL".
  - "Revisar" abre el reporte: páginas agrupadas por diapositiva, con la foto estampada y sus datos.
  - Corregir una página: botón "Foto" (reemplazar o agregar la foto), "Datos" (dirección, distrito, provincia y hora; se vuelve a estampar) y el historial (número junto al reloj) para restaurar una versión anterior. Cada cambio guarda una versión.
  - Pendientes: "Viaje sin foto" (Subir foto), "Foto sin procesar" (Procesar ahora) y "Foto sin viaje válido" (Descartar foto, para fotos de viajes cancelados o en curso).
  - "Marcar listo para SEDAPAL" solo se habilita sin pendientes. Si luego se corrige una página, la marca se quita sola. "Descargar PPT" baja el reporte completo en orden de fecha y número de viaje.
- Conformidades IA: llena la plantilla de conformidades (.xlsm) a partir de las hojas escaneadas.
  - "Nuevo lote": elegir la fecha de las hojas, subir la plantilla .xlsm más reciente y uno o varios PDF o fotos, y pulsar "Subir y leer con IA". La IA lee página por página (se ve el avance) y compara con la base de beneficiarios de la plantilla.
  - Reglas: los datos del viaje salen de la hoja (la placa no cambia ítem ni surtidor); los beneficiarios se buscan por DNI; si la hoja difiere de la base, manda la hoja y se corrige la base; si el DNI no existe se crea un beneficiario nuevo; lo que no se leyó bien queda marcado con "#" al inicio del campo (ej. "# MARÍA PÉREZ (DNI ILEGIBLE)") y, si el DNI no se lee, se le asigna uno provisional que empieza con 99; en el Excel se encuentran filtrando por "#".
  - Revisión: "Para revisar" lista los casos por prioridad (Alta, Media, Baja). Al elegir uno se ve lo que leyó la IA, la hoja escaneada al lado y un formulario para corregir DNI, nombre, dirección y código de hogar. "Guardar corrección" lo marca como dato puesto por una persona (con su correo); "Volver a lo de la IA" lo deshace. "Datos del viaje por verificar" muestra avisos de cabecera (placa, localidad, horas, cloro).
  - "Confirmar y generar Excel" crea la plantilla llena (no modifica la original) y el "Reporte de revisión" (resumen, puntos por revisar, cambios en la base y quién decidió cada dato). Si se corrige algo después, hay que volver a generarlo. Al generarlo, el asistente muestra solo en el chat las estadísticas: qué hojas están bien y cuáles están mal y por qué.
  - "Estadísticas por hoja": tabla con beneficiarios, nuevos y casos de prioridad Alta y Media de cada hoja, con estado Bien / Verificar / Revisar. "Analizar con el asistente" pide ese informe en el chat.
- Asistente: al iniciar sesión se abre solo con el "Análisis del día" (operación de hoy frente a ayer y al promedio de 7 días, y alertas: viajes en curso hace más de 4 horas, viajes sin evidencias, unidades sin salir, reportes con pendientes, hojas de conformidad sin revisar y sesiones por vencer). Se puede pedir de nuevo con "Dame el análisis del día".

### Administración
- Flota y personal: "Nueva cisterna" registra placa, capacidad, ítem/contrato, estado y los datos del chofer y del ayudante (nombre, DNI y celular de WhatsApp de 9 dígitos). En la tabla: "Editar", "Dar de baja"/"Reactivar" (la baja impide el ingreso de su personal y cierra sus sesiones) y, en cada trabajador, "Bloquear"/"Habilitar" su acceso. Muestra si cada uno está Conectado, Sin sesión o Bloqueado.
- Contratos: "Nuevo contrato" (número, ítem, zona, fechas de inicio y fin, vigente). En cada contrato: "Editar" y "Finalizar"/"Marcar vigente".
- Destinos: "Nuevo destino" (nombre, ítem, distrito y coordenadas opcionales para el mapa). "Editar" y "Desactivar"/"Activar" (un destino inactivo deja de aparecer en la app).
- Sesiones: personal conectado a la app, con filtros por nombre, placa, rol y estado. "Cerrar sesión" desconecta al instante ese celular (útil si se perdió).
- Auditoría: registro de todo lo que pasa en la app y en el panel, con filtros por periodo, origen (App móvil / Panel web), evento, placa, rol y fechas.

## Problemas frecuentes
- "No me llega el código": verificar que el celular registrado en Flota y personal sea el correcto y que el trabajador no esté bloqueado. En modo prueba el código aparece en pantalla.
- "Dice que ya hay una sesión abierta": cerrar la sesión desde Sesiones del panel.
- "Demasiados intentos": esperar 1 hora o pedir un código nuevo después.
- "La cisterna no aparece en el mapa": solo aparecen las que tienen un viaje en curso y enviaron GPS en los últimos 20 minutos.
- "El reporte no se puede marcar como listo": resolver primero los pendientes del reporte.
- "Límite alcanzado": ya se registraron 10 viajes hoy con esa placa.
- "El servicio de reportes no está disponible" (en Conformidades o PPT): el contenedor de reportes en Docker está apagado; encenderlo con docker compose up -d.
`;

const PROBLEMAS_APP = `
### Asistente
En la app, la gotita de agua (botón abajo a la derecha) responde dudas sobre cómo usar la app y consulta tus viajes, tu unidad y tus destinos.

## Problemas frecuentes en la app
- "No me llega el código": revisar que la oficina tenga bien registrado tu celular en Flota y personal. En modo prueba el código aparece en la pantalla.
- "Dice que ya hay una sesión abierta": cerrar sesión en el otro celular o pedir a la oficina que la cierre desde el panel (Sesiones).
- "Demasiados intentos": esperar 1 hora.
- "Límite alcanzado": ya se registraron 10 viajes hoy con esa placa.
- "Ya tienes un viaje en curso": finalízalo o cancélalo antes de iniciar otro (barra naranja → Continuar).
- "La oficina no me ve en el mapa": tener el GPS encendido, el permiso de ubicación "todo el tiempo" y un viaje en curso.
- "Sin conexión · N pendiente(s)": no hay que hacer nada, se envían solos al volver la señal.
`;

/** Guía para el asistente de la app móvil: solo la parte que usa el chofer/ayudante. */
export const GUIA_APP =
  GUIA_CONTROLTSR.slice(0, GUIA_CONTROLTSR.indexOf("## Panel web")) + PROBLEMAS_APP;
