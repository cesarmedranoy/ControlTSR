"""
Auditoría de exposición de datos desde el navegador.

Responde: ¿qué puede ver o hacer alguien que abre las herramientas de
desarrollador (consola / red) del panel o de la app web?

  1. La clave pública de Supabase (anon) viaja al navegador: se prueba qué
     tablas y buckets se pueden leer o escribir con ella.
  2. Se buscan secretos (service_role, OpenAI, JWT_SECRET) dentro del
     JavaScript que descarga el navegador.
  3. Se revisan cabeceras de seguridad y que las páginas/API del panel
     exijan sesión.

Uso:  python scripts/auditoria_seguridad.py [--panel http://localhost:3000]
"""

import argparse
import re
import sys
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parent.parent
TABLAS = ["contratos", "cisternas", "personal", "destinos", "otp_activos", "intentos_otp",
          "sesiones_activas", "viajes", "ubicaciones_gps", "operaciones_pendientes", "fotos_reporte",
          "reportes_item", "ppt_reportes", "auditoria", "administradores", "reporte_versiones",
          "reportes_revision"]
BUCKETS = ["fotos-viajes", "ppt-reportes"]
CABECERAS = ["x-frame-options", "x-content-type-options", "referrer-policy", "strict-transport-security",
             "content-security-policy", "permissions-policy"]

hallazgos: list[tuple[str, str, str]] = []  # (nivel, area, detalle)


def hallazgo(nivel, area, detalle):
    hallazgos.append((nivel, area, detalle))
    print(f"  [{nivel}] {detalle}")


def entorno():
    vals = {}
    for linea in (RAIZ / "panel_web" / ".env.local").read_text(encoding="utf-8").splitlines():
        if "=" in linea and not linea.startswith("#"):
            k, v = linea.split("=", 1)
            vals[k.strip()] = v.strip().strip('"')
    return vals


def supabase_con_anon(env):
    print("\n1. Supabase con la clave pública (anon)")
    url = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
    anon = env["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
    h = {"apikey": anon, "Authorization": f"Bearer {anon}", "User-Agent": "auditoria-controltsr"}
    for t in TABLAS:
        r = requests.get(f"{url}/rest/v1/{t}?select=*&limit=3", headers=h, timeout=30)
        if r.status_code == 200 and r.json():
            hallazgo("ALTO", "Supabase", f"La tabla '{t}' se puede LEER con la clave pública ({len(r.json())}+ filas).")
        elif r.status_code == 200:
            print(f"  [ok] '{t}': lectura bloqueada (0 filas visibles)")
        else:
            print(f"  [ok] '{t}': lectura rechazada ({r.status_code})")
        w = requests.post(f"{url}/rest/v1/{t}", headers={**h, "Prefer": "return=minimal"}, json={}, timeout=30)
        if w.status_code in (200, 201, 204):
            hallazgo("ALTO", "Supabase", f"La tabla '{t}' acepta ESCRITURAS con la clave pública.")
    for b in BUCKETS:
        r = requests.post(f"{url}/storage/v1/object/list/{b}", headers=h, json={"prefix": "", "limit": 5}, timeout=30)
        if r.status_code == 200 and r.json():
            hallazgo("MEDIO", "Storage", f"El bucket '{b}' se puede LISTAR con la clave pública.")
        else:
            print(f"  [ok] bucket '{b}': listado bloqueado")
        sube = requests.post(f"{url}/storage/v1/object/{b}/auditoria_prueba.txt", headers={**h, "Content-Type": "text/plain"},
                             data=b"x", timeout=30)
        if sube.status_code in (200, 201):
            hallazgo("ALTO", "Storage", f"El bucket '{b}' acepta SUBIDAS con la clave pública.")
            requests.delete(f"{url}/storage/v1/object/{b}/auditoria_prueba.txt",
                            headers={"apikey": env["SUPABASE_SERVICE_ROLE_KEY"],
                                     "Authorization": f"Bearer {env['SUPABASE_SERVICE_ROLE_KEY']}"}, timeout=30)


def secretos_en_javascript(env, panel):
    print("\n2. Secretos dentro del JavaScript que descarga el navegador")
    secretos = {k: env[k] for k in ("SUPABASE_SERVICE_ROLE_KEY", "OPENAI_API_KEY", "JWT_SECRET") if env.get(k)}
    html = requests.get(f"{panel}/login", timeout=60).text
    rutas = set(re.findall(r'(/_next/static/[^"\'\s>]+\.js)', html))
    revisados = 0
    for ruta in rutas:
        js = requests.get(panel + ruta, timeout=60).text
        revisados += 1
        for nombre, valor in secretos.items():
            if valor and valor in js:
                hallazgo("CRÍTICO", "Navegador", f"{nombre} aparece en {ruta}")
        if re.search(r"(?<![A-Za-z0-9_-])sk-(proj-)?[A-Za-z0-9_-]{20,}", js):
            hallazgo("CRÍTICO", "Navegador", f"Patrón de clave de OpenAI en {ruta}")
    carpeta = RAIZ / "panel_web" / ".next" / "static"
    if carpeta.exists():
        for f in carpeta.rglob("*.js"):
            texto = f.read_text(encoding="utf-8", errors="ignore")
            revisados += 1
            for nombre, valor in secretos.items():
                if valor and valor in texto:
                    hallazgo("CRÍTICO", "Navegador", f"{nombre} aparece en {f.relative_to(RAIZ)}")
    print(f"  [ok] {revisados} archivos JavaScript revisados")


def panel_protegido(panel):
    print("\n3. Panel: sesión obligatoria y cabeceras")
    for ruta in ["/", "/viajes", "/flota", "/reportes", "/conformidades", "/auditoria", "/sesiones"]:
        r = requests.get(panel + ruta, allow_redirects=False, timeout=60)
        destino = r.headers.get("location", "")
        if r.status_code in (302, 303, 307, 308) and "login" in destino:
            print(f"  [ok] {ruta} sin sesión → redirige al login")
        else:
            hallazgo("ALTO", "Panel", f"{ruta} responde {r.status_code} sin sesión")
    for ruta in ["/api/admin/mapa", "/api/admin/viajes/csv", "/api/admin/conformidades/lotes", "/api/perfil",
                 "/api/viajes", "/api/home"]:
        r = requests.get(panel + ruta, timeout=60)
        if r.status_code == 401:
            print(f"  [ok] {ruta} sin sesión → 401")
        else:
            hallazgo("ALTO", "API", f"{ruta} responde {r.status_code} sin sesión")
    r = requests.post(f"{panel}/api/auth/verificar-otp", json={"placa": "B2V826", "rol": "chofer", "codigo": "000000"},
                      timeout=60)
    if "dev_codigo" in r.text:
        hallazgo("ALTO", "API", "La verificación del código devuelve el código")
    c = requests.get(f"{panel}/login", timeout=60).headers
    requeridas = [h for h in CABECERAS if panel.startswith("https") or h != "strict-transport-security"]
    faltan = [h for h in requeridas if h not in {k.lower() for k in c.keys()}]
    if faltan:
        hallazgo("BAJO", "Cabeceras", "Faltan cabeceras de seguridad: " + ", ".join(faltan))
    if "x-powered-by" in {k.lower() for k in c.keys()}:
        hallazgo("BAJO", "Cabeceras", "El servidor anuncia su tecnología (X-Powered-By)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--panel", default="http://localhost:3000")
    args = ap.parse_args()
    env = entorno()
    supabase_con_anon(env)
    secretos_en_javascript(env, args.panel)
    panel_protegido(args.panel)
    if env.get("OTP_DEV_ECHO") == "true":
        hallazgo("MEDIO", "Configuración", "OTP_DEV_ECHO=true: el código de acceso se devuelve en la respuesta (solo para demo; en producción debe ser false).")

    print("\nResumen")
    if not hallazgos:
        print("  Sin hallazgos.")
    for nivel in ("CRÍTICO", "ALTO", "MEDIO", "BAJO"):
        n = sum(1 for h in hallazgos if h[0] == nivel)
        if n:
            print(f"  {nivel}: {n}")
    sys.exit(1 if any(h[0] in ("CRÍTICO", "ALTO") for h in hallazgos) else 0)


if __name__ == "__main__":
    main()
