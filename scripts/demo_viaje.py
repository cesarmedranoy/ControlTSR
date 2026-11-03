"""
Demo de un viaje completo usando la misma API que la app móvil.

  python scripts/demo_viaje.py iniciar      -> login del ayudante, inicia viaje, GPS y fotos
  python scripts/demo_viaje.py finalizar    -> finaliza el viaje (dispara el reporte) y cierra sesión

El estado (token y viaje) se guarda en scripts/.demo_estado.json.
"""

import base64
import io
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import fitz
import requests
from PIL import Image, ImageDraw, ImageFont

API = "http://localhost:3000"
PLACA, ROL = "B2V826", "ayudante"
ESTADO = Path(__file__).with_name(".demo_estado.json")
PDF_CONFORMIDAD = Path(sys.argv[2]) if len(sys.argv) > 2 else None

# Recorrido de ejemplo: del surtidor de Huanta hacia el destino (San Juan de Lurigancho).
RUTA = [(-11.9690, -76.9990), (-11.9668, -76.9967), (-11.9647, -76.9944), (-11.9626, -76.9921),
        (-11.9604, -76.9902), (-11.9583, -76.9889), (-11.9566, -76.9878)]


def post(ruta, cuerpo, token=None):
    h = {"Authorization": f"Bearer {token}"} if token else {}
    r = requests.post(API + ruta, json=cuerpo, headers=h, timeout=120)
    datos = r.json() if r.content else {}
    if r.status_code >= 400:
        sys.exit(f"{ruta} -> {r.status_code}: {datos}")
    return datos


def foto_demo():
    img = Image.new("RGB", (1600, 1200), "#5d7a8c")
    d = ImageDraw.Draw(img)
    for y in range(1200):
        d.line([(0, y), (1600, y)], fill=(70 + y // 20, 100 + y // 25, 120 + y // 30))
    d.rectangle([250, 450, 1350, 850], fill="#dfe6ea", outline="#2b3a44", width=8)  # tanque
    d.rectangle([1350, 560, 1550, 850], fill="#1f4e79", outline="#2b3a44", width=8)  # cabina
    for x in (420, 1100, 1450):
        d.ellipse([x - 70, 800, x + 70, 940], fill="#222", outline="#555", width=6)
    d.rectangle([700, 250, 760, 470], fill="#555")  # manguera del surtidor
    try:
        f = ImageFont.truetype("arialbd.ttf", 64)
    except OSError:
        f = ImageFont.load_default()
    d.text((380, 600), "DEMO · FOTO DE LLENADO", fill="#1f2d36", font=f)
    out = io.BytesIO()
    img.save(out, "JPEG", quality=85)
    return out.getvalue()


def foto_conformidad():
    pagina = fitz.open(PDF_CONFORMIDAD)[0]
    return pagina.get_pixmap(dpi=110).tobytes("jpeg", jpg_quality=80)


def iniciar():
    otp = post("/api/auth/solicitar-otp", {"placa": PLACA, "rol": ROL})
    sesion = post("/api/auth/verificar-otp", {"placa": PLACA, "rol": ROL, "codigo": otp["dev_codigo"]})
    token = sesion["token"]
    print(f"1. Ingreso a la app: {sesion['usuario']['nombre']} ({ROL}) · placa {PLACA}")

    h = {"Authorization": f"Bearer {token}"}
    prefill = requests.get(f"{API}/api/viajes/nuevo", headers=h, timeout=60).json()
    destinos = requests.get(f"{API}/api/destinos", headers=h, timeout=60).json()["destinos"]
    destino = next(d for d in destinos if "Huanta" in d["nombre"])
    print(f"2. Nuevo viaje: N° {prefill['numero_viaje']} · {prefill['fecha']} · origen {prefill['origen']} · destino {destino['nombre']}")
    viaje = post("/api/viajes", {"destino_id": destino["id"]}, token)
    print(f"   Viaje #{viaje['numero_viaje']} iniciado (id {viaje['id']})")

    for i, (lat, lng) in enumerate(RUTA, start=1):
        post(f"/api/viajes/{viaje['id']}/gps", {"puntos": [{"lat": lat, "lng": lng}]}, token)
    print(f"3. GPS en ruta: {len(RUTA)} puntos enviados")

    lat, lng = RUTA[0]
    post(f"/api/viajes/{viaje['id']}/foto", {
        "tipo": "llenado", "imagen_base64": base64.b64encode(foto_demo()).decode(), "content_type": "image/jpeg",
        "gps": {"lat": lat, "lng": lng, "altitud": 236.0, "velocidad": 0.0,
                "capturada_at": datetime.now(timezone.utc).isoformat()},
    }, token)
    print("4. Foto de llenado subida (con su ubicación GPS)")
    if PDF_CONFORMIDAD:
        post(f"/api/viajes/{viaje['id']}/foto", {
            "tipo": "conformidad", "imagen_base64": base64.b64encode(foto_conformidad()).decode(),
            "content_type": "image/jpeg",
        }, token)
        print("5. Foto de la hoja de conformidad subida")

    ESTADO.write_text(json.dumps({"token": token, "viaje_id": viaje["id"]}), encoding="utf-8")


def finalizar():
    estado = json.loads(ESTADO.read_text(encoding="utf-8"))
    post(f"/api/viajes/{estado['viaje_id']}/finalizar", {}, estado["token"])
    print(f"6. Viaje {estado['viaje_id']} finalizado → enviado a la cola de reportes")
    for _ in range(40):
        time.sleep(3)
        cola = requests.get("http://localhost:8000/cola", timeout=30).json()
        if cola["pendientes"] == 0:
            break
    print(f"7. Cola de reportes: {cola}")
    post("/api/auth/logout", {}, estado["token"])
    print("8. Sesión del ayudante cerrada")
    ESTADO.unlink()


if __name__ == "__main__":
    {"iniciar": iniciar, "finalizar": finalizar}[sys.argv[1]]()
