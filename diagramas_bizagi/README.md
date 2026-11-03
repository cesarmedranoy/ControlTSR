# Diagramas BPMN — ControlTSR (Bizagi)

Cada diagrama representa un **proceso** del sistema y está asociado a la **pantalla** que lo ejecuta.

## Cómo importar en Bizagi Modeler
1. Abre **Bizagi Modeler**.
2. Menú **Archivo → Importar** (o *File → Import*) → elige **BPMN 2.0 XML**.
3. Selecciona el archivo `.bpmn` del proceso. Se cargará con su diagrama.
4. Si tu versión no importa BPMN 2.0, usa los **`.png`** (ya listos para el informe).

## Mapeo proceso ↔ pantalla

| # | Proceso (RF) | Archivo | Pantalla asociada |
|---|---|---|---|
| 1 | RF-01 — Proceso de Autenticacion (Login + OTP) | `01_autenticacion.bpmn` / `.png` | `login_screen.dart  +  otp_screen.dart` |
| 2 | RF-03 / RF-09 — Proceso de Registro de Viaje | `02_registro_viaje.bpmn` / `.png` | `home_screen.dart  ->  nuevo_viaje_screen.dart` |
| 3 | RF-04 / RF-10 — Proceso En Ruta y Captura de Evidencias | `03_en_ruta_evidencias.bpmn` / `.png` | `en_ruta_screen.dart` |
| 4 | RF-08 — Proceso de Generacion Automatica del Reporte PPT | `04_reporte_ppt.bpmn` / `.png` | `Backend + n8n + reportes (Pillow)  ->  panel placa/[placa]` |
| 5 | RF-10 — Proceso de Monitoreo del Panel Administrativo | `05_panel_admin.bpmn` / `.png` | `Panel web: mapa / viajes / placa[placa]` |
| 6 | RF-06 — Proceso de Consulta de Historial | `06_historial.bpmn` / `.png` | `historial_screen.dart` |
| 7 | RF-05 — Proceso de Sincronizacion Offline | `07_sincronizacion_offline.bpmn` / `.png` | `en_ruta_screen.dart (sin conexion)` |