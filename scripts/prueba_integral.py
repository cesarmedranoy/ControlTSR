"""
Prueba integral de punta a punta de ControlTSR (app móvil → panel → reportes).

Recorre el flujo real usando las mismas APIs que la app y el panel, verifica
cada historia de usuario y al final BORRA todo lo que creó (viaje, GPS, fotos,
auditoría y archivos), así la base queda como estaba.

Requisitos: panel en http://localhost:3000, servicio de reportes en
http://localhost:8000 (Docker) y las credenciales de un administrador:

  $env:ADMIN_EMAIL="..."; $env:ADMIN_PASSWORD="..."
  python scripts/prueba_integral.py [--placa B2V826] [--con-ia ruta.pdf]

--con-ia sube la primera página del PDF como lote de conformidades y espera a
que la IA la lea (consume créditos de OpenAI).
"""

import argparse
import io
import os
import sys
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import requests
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from limpiar_datos_prueba import URL as SUPA, H as SUPA_H  # noqa: E402

PANEL = os.environ.get("PANEL_URL", "http://localhost:3000")
REPORTES = os.environ.get("REPORTES_URL", "http://localhost:8000")
RUTA = [(-11.9690, -76.9990), (-11.9647, -76.9944), (-11.9604, -76.9902), (-11.9566, -76.9878)]

resultados: list[tuple[str, bool, str]] = []


def ok(nombre, condicion, detalle=""):
    resultados.append((nombre, bool(condicion), detalle))
    print(f"  {'OK  ' if condicion else 'FALLA'} {nombre}{f' — {detalle}' if detalle else ''}")
    return condicion


def seccion(titulo):
    print(f"\n{titulo}")


def foto(texto):
    img = Image.new("RGB", (1280, 960), "#5d7a8c")
    ImageDraw.Draw(img).text((40, 40), texto, fill="white")
    out = io.BytesIO()
    img.save(out, "JPEG", quality=80)
    return out.getvalue()


def api(metodo, ruta, token=None, **kw):
    h = kw.pop("headers", {})
    if token:
        h["Authorization"] = f"Bearer {token}"
    return requests.request(metodo, PANEL + ruta, headers=h, timeout=180, **kw)


def main():
    import base64

    ap = argparse.ArgumentParser()
    ap.add_argument("--placa", default="B2V826")
    ap.add_argument("--rol", default="ayudante")
    ap.add_argument("--con-ia")
    args = ap.parse_args()
    email, clave = os.environ.get("ADMIN_EMAIL"), os.environ.get("ADMIN_PASSWORD")
    if not email or not clave:
        sys.exit("Define ADMIN_EMAIL y ADMIN_PASSWORD con las credenciales de un administrador.")

    inicio = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    placa, rol = args.placa, args.rol
    viaje_id, token = None, None
    admin = requests.Session()
    admin.headers["User-Agent"] = "prueba-integral"

    try:
        seccion("1. Servicios")
        ok("Panel responde", requests.get(f"{PANEL}/login", timeout=60).status_code == 200)
        ok("Servicio de reportes responde", requests.get(f"{REPORTES}/cola", timeout=30).status_code == 200)

        seccion("2. Seguridad y acceso al panel (HU-19)")
        ok("Sin sesión no se accede a la API de la app", api("GET", "/api/perfil").status_code == 401)
        ok("Sin sesión no se accede a la API del panel", api("GET", "/api/admin/mapa").status_code == 401)
        r = admin.post(f"{PANEL}/api/admin/login", json={"email": email, "password": "incorrecta"}, timeout=60)
        ok("Contraseña incorrecta rechazada", r.status_code == 401)
        r = admin.post(f"{PANEL}/api/admin/login", json={"email": email, "password": clave}, timeout=60)
        if not ok("Ingreso del administrador", r.status_code == 200, r.text[:120] if r.status_code != 200 else ""):
            return

        seccion("3. Ingreso a la app con código (HU-01, HU-02)")
        r = api("POST", "/api/auth/solicitar-otp", json={"placa": placa, "rol": rol})
        otp = r.json()
        if not ok("Se envía el código", r.status_code == 200, otp.get("error", "")):
            return
        codigo = otp.get("dev_codigo")
        if not ok("Código disponible (modo prueba)", codigo, "sin WhatsApp configurado el código viene en la respuesta"):
            return
        malo = "000000" if codigo != "000000" else "111111"
        r = api("POST", "/api/auth/verificar-otp", json={"placa": placa, "rol": rol, "codigo": malo})
        ok("Código incorrecto rechazado", r.status_code >= 400)
        r = api("POST", "/api/auth/verificar-otp", json={"placa": placa, "rol": rol, "codigo": codigo})
        sesion = r.json()
        if not ok("Código correcto → sesión", r.status_code == 200 and sesion.get("token")):
            return
        token = sesion["token"]
        r = api("POST", "/api/auth/solicitar-otp", json={"placa": placa, "rol": rol})
        ok("Segunda sesión del mismo rol bloqueada (HU-01)", r.status_code == 409)
        r = api("GET", "/api/perfil", token)
        ok("Perfil de la sesión", r.status_code == 200 and r.json().get("placa", placa) == placa)

        seccion("4. Registro del viaje (HU-04, HU-05, HU-06)")
        prefill = api("GET", "/api/viajes/nuevo", token).json()
        destinos = api("GET", "/api/destinos", token).json().get("destinos", [])
        ok("Datos del nuevo viaje se llenan solos", prefill.get("numero_viaje") and prefill.get("fecha"),
           f"N° {prefill.get('numero_viaje')} · {prefill.get('fecha')}")
        if not ok("Hay destinos para el ítem", destinos):
            return
        r = api("POST", "/api/viajes", token, json={"destino_id": destinos[0]["id"]})
        viaje = r.json()
        if not ok("Viaje iniciado", r.status_code in (200, 201) and viaje.get("id"), viaje.get("error", "")):
            return
        viaje_id = viaje["id"]
        r = api("POST", "/api/viajes", token, json={"destino_id": destinos[0]["id"]})
        ok("No se puede iniciar otro viaje con uno en curso", r.status_code == 409)

        seccion("5. GPS y monitoreo en vivo (HU-07, HU-08)")
        for lat, lng in RUTA:
            api("POST", f"/api/viajes/{viaje_id}/gps", token, json={"puntos": [{"lat": lat, "lng": lng}]})
        mapa = admin.get(f"{PANEL}/api/admin/mapa", timeout=60).json()
        ok("La cisterna aparece en el mapa en vivo", any(c["placa"] == placa for c in mapa.get("camiones", [])))

        seccion("6. Fotos de evidencia (HU-09, HU-10)")
        lat, lng = RUTA[0]
        r = api("POST", f"/api/viajes/{viaje_id}/foto", token, json={
            "tipo": "llenado", "imagen_base64": base64.b64encode(foto("PRUEBA LLENADO")).decode(),
            "content_type": "image/jpeg",
            "gps": {"lat": lat, "lng": lng, "altitud": 236.0, "velocidad": 0.0,
                    "capturada_at": datetime.now(timezone.utc).isoformat()},
        })
        ok("Foto de llenado con GPS", r.status_code == 200, r.text[:120] if r.status_code != 200 else "")
        r = api("POST", f"/api/viajes/{viaje_id}/foto", token, json={
            "tipo": "conformidad", "imagen_base64": base64.b64encode(foto("PRUEBA CONFORMIDAD")).decode(),
            "content_type": "image/jpeg",
        })
        ok("Foto de la hoja de conformidad", r.status_code == 200, r.text[:120] if r.status_code != 200 else "")
        ok("Inicio de la app muestra los datos del día", api("GET", "/api/home", token).status_code == 200)

        seccion("7. Fin del viaje y foto estampada (HU-11, HU-12)")
        r = api("POST", f"/api/viajes/{viaje_id}/finalizar", token, json={})
        ok("Viaje finalizado", r.status_code == 200, r.text[:120] if r.status_code != 200 else "")
        estampada = None
        for _ in range(40):
            time.sleep(3)
            filas = requests.get(f"{SUPA}/rest/v1/fotos_reporte?viaje_id=eq.{viaje_id}&select=url_estampada,indice,direccion",
                                 headers=SUPA_H, timeout=30).json()
            if filas and filas[0].get("url_estampada"):
                estampada = filas[0]
                break
        ok("Foto estampada por la cola de reportes", estampada,
           f"índice {estampada['indice']} · {estampada.get('direccion') or 'sin dirección'}" if estampada else "")
        historial = api("GET", "/api/viajes?filtro=hoy", token).json()
        ok("Historial del día incluye el viaje",
           any(v["id"] == viaje_id and v["estado"] == "completado" for v in historial.get("viajes", [])))

        seccion("8. Reportes en el panel (HU-13, HU-14, HU-15)")
        item, fecha = viaje.get("item") or prefill.get("item") or 9, prefill.get("fecha")
        r = admin.get(f"{PANEL}/api/admin/reportes", params={"item": item, "dia": fecha}, timeout=180)
        ppt_ok = r.status_code == 200 and zipfile.is_zipfile(io.BytesIO(r.content))
        ok("PPT del día descargable", ppt_ok, f"{len(r.content) // 1024} KB" if ppt_ok else r.text[:120])
        r = admin.get(f"{PANEL}/api/admin/viajes/csv", params={"desde": fecha, "hasta": fecha}, timeout=60)
        ok("Exportación CSV de viajes", r.status_code == 200 and placa in r.text)

        seccion("9. Conformidades con IA (HU-16, HU-17, HU-18)")
        r = admin.get(f"{PANEL}/api/admin/conformidades/lotes", timeout=60)
        ok("Lista de lotes accesible desde el panel", r.status_code == 200 and isinstance(r.json(), list))
        if args.con_ia:
            probar_conformidades(admin, Path(args.con_ia))
        else:
            print("  (omitido: usa --con-ia <pdf> para leer una hoja con IA)")

        seccion("10. Cierre de sesión (HU-03)")
        r = api("POST", "/api/auth/logout", token, json={})
        ok("Cierre de sesión en la app", r.status_code == 200)
        ok("El token ya no sirve después de cerrar sesión", api("GET", "/api/perfil", token).status_code == 401)
        token = None
        ok("Cierre de sesión del panel", admin.post(f"{PANEL}/api/admin/logout", timeout=60).status_code in (200, 303, 307))
    finally:
        if token:
            api("POST", "/api/auth/logout", token, json={})
        limpiar(viaje_id, placa, inicio)

    fallas = [n for n, b, _ in resultados if not b]
    print(f"\nResultado: {len(resultados) - len(fallas)} de {len(resultados)} verificaciones correctas.")
    if fallas:
        print("Fallaron: " + "; ".join(fallas))
        sys.exit(1)


def probar_conformidades(admin, pdf):
    import fitz

    doc = fitz.open(pdf)
    una = fitz.open()
    una.insert_pdf(doc, from_page=0, to_page=0)
    plantilla = os.environ.get("PLANTILLA_XLSM")
    if not plantilla:
        print("  (omitido: define PLANTILLA_XLSM con la ruta de la plantilla .xlsm)")
        return
    with open(plantilla, "rb") as f:
        r = admin.post(f"{PANEL}/api/admin/conformidades/lotes", timeout=300,
                       data={"fecha": datetime.now().strftime("%Y-%m-%d")},
                       files=[("plantilla", (Path(plantilla).name, f.read())),
                              ("archivos", ("prueba.pdf", una.tobytes(), "application/pdf"))])
    if not ok("Lote subido", r.status_code == 200, r.text[:120] if r.status_code != 200 else ""):
        return
    lote = r.json()["id"]
    for _ in range(60):
        time.sleep(5)
        d = admin.get(f"{PANEL}/api/admin/conformidades/lotes/{lote}", timeout=60).json()
        if d["meta"]["estado"] in ("listo", "error"):
            break
    ok("La IA leyó la hoja", d["meta"]["estado"] == "listo", d["meta"].get("error", ""))
    if d["meta"]["estado"] != "listo":
        return
    ok("Beneficiarios encontrados", d["resumen"]["beneficiarios"] > 0, f"{d['resumen']['beneficiarios']} en la hoja")
    r = admin.post(f"{PANEL}/api/admin/conformidades/lotes/{lote}/generar", timeout=300)
    ok("Excel generado", r.status_code == 200)
    r = admin.get(f"{PANEL}/api/admin/conformidades/lotes/{lote}/archivo/excel", timeout=300)
    ok("Excel descargable con su macro", r.status_code == 200 and "xl/vbaProject.bin" in zipfile.ZipFile(io.BytesIO(r.content)).namelist())


def limpiar(viaje_id, placa, inicio):
    print("\nLimpieza de los datos de la prueba")
    if viaje_id:
        v = requests.get(f"{SUPA}/rest/v1/viajes?id=eq.{viaje_id}&select=foto_llenado_url,foto_conformidad_url",
                         headers=SUPA_H, timeout=30).json()
        f = requests.get(f"{SUPA}/rest/v1/fotos_reporte?viaje_id=eq.{viaje_id}&select=url_original,url_estampada",
                         headers=SUPA_H, timeout=30).json()
        urls = [u for fila in v + f for u in fila.values() if u]
        rutas = sorted({u.split("/fotos-viajes/", 1)[1].split("?")[0] for u in urls if "/fotos-viajes/" in u})
        if rutas:
            requests.delete(f"{SUPA}/storage/v1/object/fotos-viajes", headers=SUPA_H, json={"prefixes": rutas}, timeout=60)
        for tabla in ("fotos_reporte", "ubicaciones_gps", "auditoria", "operaciones_pendientes"):
            requests.delete(f"{SUPA}/rest/v1/{tabla}?viaje_id=eq.{viaje_id}", headers=SUPA_H, timeout=60)
        r = requests.delete(f"{SUPA}/rest/v1/viajes?id=eq.{viaje_id}", headers=SUPA_H, timeout=60)
        print(f"  viaje {viaje_id} y {len(rutas)} archivos borrados" if r.status_code in (200, 204)
              else f"  ERROR al borrar el viaje: {r.status_code} {r.text[:150]}")
    requests.delete(f"{SUPA}/rest/v1/auditoria?placa=eq.{placa}&registrado_at=gte.{inicio}", headers=SUPA_H, timeout=60)
    requests.delete(f"{SUPA}/rest/v1/intentos_otp?placa=eq.{placa}", headers=SUPA_H, timeout=60)
    print("  auditoría e intentos de código de la prueba borrados")


if __name__ == "__main__":
    main()
