"""
Respalda y borra los datos operativos de prueba de Supabase para empezar limpio.

Conserva la configuración: cisternas, personal, contratos, destinos y
administradores. Borra: viajes, GPS, fotos/reportes, auditoría, OTP y los
archivos de los buckets de fotos y PPT. Antes de borrar guarda todo en
respaldos/<fecha>/ (JSON por tabla + lista de archivos).

Uso:  python scripts/limpiar_datos_prueba.py [--borrar]
      (sin --borrar solo respalda y muestra lo que se borraría)
"""

import json
import sys
from datetime import datetime
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parent.parent
ENV = RAIZ / "panel_web" / ".env.local"

# Orden de borrado: primero lo que depende de viajes, al final los viajes.
TABLAS = [
    ("fotos_reporte", "viaje_id=not.is.null"),
    ("ubicaciones_gps", "id=not.is.null"),
    ("operaciones_pendientes", "id=not.is.null"),
    ("auditoria", "id=not.is.null"),
    ("ppt_reportes", "placa=not.is.null"),
    ("reportes_item", "id=not.is.null"),
    ("otp_activos", "placa=not.is.null"),
    ("intentos_otp", "id=not.is.null"),
    ("sesiones_activas", "token=not.is.null"),
    ("viajes", "id=not.is.null"),
]
BUCKETS = ["fotos-viajes", "ppt-reportes"]


def entorno():
    vals = {}
    for linea in ENV.read_text(encoding="utf-8").splitlines():
        if "=" in linea and not linea.startswith("#"):
            k, v = linea.split("=", 1)
            vals[k.strip()] = v.strip().strip('"')
    return vals["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/"), vals["SUPABASE_SERVICE_ROLE_KEY"]


URL, KEY = entorno()
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "User-Agent": "controltsr-mantenimiento"}


def leer_tabla(tabla):
    filas, desde = [], 0
    while True:
        r = requests.get(f"{URL}/rest/v1/{tabla}?select=*", headers={**H, "Range": f"{desde}-{desde + 999}"}, timeout=60)
        r.raise_for_status()
        lote = r.json()
        filas += lote
        if len(lote) < 1000:
            return filas
        desde += 1000


def listar_bucket(bucket, prefijo=""):
    archivos, offset = [], 0
    while True:
        r = requests.post(f"{URL}/storage/v1/object/list/{bucket}", headers=H, timeout=60,
                          json={"prefix": prefijo, "limit": 1000, "offset": offset})
        if r.status_code == 400 or r.status_code == 404:
            return archivos
        r.raise_for_status()
        lote = r.json()
        for o in lote:
            ruta = f"{prefijo}/{o['name']}" if prefijo else o["name"]
            if o.get("id") is None:  # carpeta
                archivos += listar_bucket(bucket, ruta)
            else:
                archivos.append(ruta)
        if len(lote) < 1000:
            return archivos
        offset += 1000


def main():
    borrar = "--borrar" in sys.argv
    destino = RAIZ / "respaldos" / datetime.now().strftime("%Y-%m-%d_%H%M")
    destino.mkdir(parents=True, exist_ok=True)

    for tabla, _ in TABLAS:
        filas = leer_tabla(tabla)
        (destino / f"{tabla}.json").write_text(json.dumps(filas, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
        print(f"respaldo {tabla}: {len(filas)} filas")
    archivos = {b: listar_bucket(b) for b in BUCKETS}
    (destino / "archivos_storage.json").write_text(json.dumps(archivos, indent=1), encoding="utf-8")
    for b, lista in archivos.items():
        print(f"storage {b}: {len(lista)} archivos")
    print(f"Respaldo en {destino}")

    if not borrar:
        print("\n(Simulación) Usa --borrar para borrar.")
        return

    for tabla, filtro in TABLAS:
        r = requests.delete(f"{URL}/rest/v1/{tabla}?{filtro}", headers=H, timeout=120)
        print(f"borrado {tabla}: {'ok' if r.status_code in (200, 204) else f'ERROR {r.status_code} {r.text[:200]}'}")
    for b, lista in archivos.items():
        for i in range(0, len(lista), 100):
            r = requests.delete(f"{URL}/storage/v1/object/{b}", headers=H, json={"prefixes": lista[i:i + 100]}, timeout=120)
            if r.status_code not in (200, 204):
                print(f"storage {b}: ERROR {r.status_code} {r.text[:200]}")
        print(f"storage {b}: {len(lista)} archivos borrados")


if __name__ == "__main__":
    main()
