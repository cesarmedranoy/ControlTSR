"""
HU-16 — Lectura de hojas de conformidad (foto o PDF) con IA.

Convierte cada página del PDF en imagen, la envía a OpenAI (modelo con visión)
y guarda lo leído en JSON, con marcas de legibilidad por campo para la
revisión humana (HU-18). No escribe nada en la plantilla: eso lo hace llenar.py.

Uso:
    python extraer.py <archivo.pdf> <carpeta_salida>
"""

import base64
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import fitz  # PyMuPDF
import requests

MODELO = os.getenv("OPENAI_MODEL_VISION", "gpt-5.5")
DPI = 300
HILOS = 4
# La API reduce cada imagen a ~768 px de lado corto: una hoja entera deja la
# letra a mano ilegible. Se envía en 3 franjas (cabecera y dos mitades de la
# tabla) a resolución completa. Las franjas se solapan para no cortar filas.
FRANJAS = ((0.08, 0.31), (0.30, 0.62), (0.60, 0.92))

INSTRUCCIONES = """Eres un digitador experto. Recibes la foto escaneada de una "Hoja de conformidad de servicio de distribución gratuita de agua potable con camión cisterna" de SEDAPAL (Perú), llenada a mano.

Transcribe EXACTAMENTE lo escrito, sin inventar ni corregir:
- Cabecera: Localidad/AAHH, Fecha, Surtidor, Número de placa (formato como aparece, ej. A0O-911), N° de viaje, Lectura medidor inicial y final (números con decimales), Hora inicio y fin (convierte a 24 h "HH:MM"; 4:44 AM = 04:44, 7:19 PM = 19:19), Cloro residual libre (suele haber dos valores: el primero es cloro_inicial y el segundo cloro_final).
- Beneficiarios (filas numeradas 1 a 20): nombre y apellidos, dirección (Mz/Lt), DNI, código de hogar (SISFOH). Omite las filas vacías o anuladas con una raya.
- DNI: solo dígitos. Si un dígito no se puede leer, escribe "?" en su lugar (ej. "4024?263"). No completes dígitos que no ves.
- Código de hogar: dígitos tal cual; si dice trámite escribe "EN TRAMITE"; si está vacío, cadena vacía.
- Marca cada campo de beneficiario como legible=false si está borroso, tachado, superpuesto o dudoso, y explica la duda en "nota".
- Si la página no es una hoja de conformidad, marca es_hoja_conformidad=false."""

SCHEMA = {
    "name": "hoja_conformidad",
    "strict": True,
    "schema": {
        "type": "object",
        "additionalProperties": False,
        "required": ["es_hoja_conformidad", "cabecera", "beneficiarios"],
        "properties": {
            "es_hoja_conformidad": {"type": "boolean"},
            "cabecera": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "localidad", "fecha", "surtidor", "placa", "n_viaje",
                    "lectura_inicial", "lectura_final", "hora_inicio", "hora_fin",
                    "cloro_inicial", "cloro_final", "nota",
                ],
                "properties": {
                    "localidad": {"type": "string"},
                    "fecha": {"type": "string", "description": "DD-MM-AA tal como está escrita"},
                    "surtidor": {"type": "string"},
                    "placa": {"type": "string"},
                    "n_viaje": {"type": ["integer", "null"]},
                    "lectura_inicial": {"type": ["number", "null"]},
                    "lectura_final": {"type": ["number", "null"]},
                    "hora_inicio": {"type": "string", "description": "HH:MM en 24 h"},
                    "hora_fin": {"type": "string", "description": "HH:MM en 24 h"},
                    "cloro_inicial": {"type": ["number", "null"]},
                    "cloro_final": {"type": ["number", "null"]},
                    "nota": {"type": "string"},
                },
            },
            "beneficiarios": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": [
                        "n", "nombre", "direccion", "dni", "codigo_hogar",
                        "nombre_legible", "direccion_legible", "dni_legible",
                        "codigo_legible", "nota",
                    ],
                    "properties": {
                        "n": {"type": "integer"},
                        "nombre": {"type": "string"},
                        "direccion": {"type": "string"},
                        "dni": {"type": "string"},
                        "codigo_hogar": {"type": "string"},
                        "nombre_legible": {"type": "boolean"},
                        "direccion_legible": {"type": "boolean"},
                        "dni_legible": {"type": "boolean"},
                        "codigo_legible": {"type": "boolean"},
                        "nota": {"type": "string"},
                    },
                },
            },
        },
    },
}


def clave_api():
    clave = os.getenv("OPENAI_API_KEY")
    if clave:
        return clave
    # Uso local por línea de comandos: tomar la clave del panel.
    for carpeta in Path(__file__).resolve().parents:
        env = carpeta / "panel_web" / ".env.local"
        if env.exists():
            for linea in env.read_text(encoding="utf-8").splitlines():
                if linea.startswith("OPENAI_API_KEY="):
                    return linea.split("=", 1)[1].strip()
    raise RuntimeError("Falta OPENAI_API_KEY (variable de entorno o panel_web/.env.local)")


def franjas(pagina):
    R = pagina.rect
    return [
        pagina.get_pixmap(dpi=DPI, clip=fitz.Rect(R.x0, R.y1 * y0, R.x1, R.y1 * y1)).tobytes("jpeg", jpg_quality=90)
        for y0, y1 in FRANJAS
    ]


def leer_pagina(clave, n, imagenes_jpg):
    contenido = [{
        "type": "text",
        "text": f"Página {n} del PDF, en 3 recortes de arriba abajo: 1) cabecera, 2) filas 1-10 aprox., "
                "3) filas 11-20 aprox. Las filas del borde pueden repetirse entre recortes: no dupliques beneficiarios.",
    }]
    for jpg in imagenes_jpg:
        contenido.append({
            "type": "image_url",
            "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(jpg).decode(), "detail": "high"},
        })
    cuerpo = {
        "model": MODELO,
        "response_format": {"type": "json_schema", "json_schema": SCHEMA},
        "messages": [
            {"role": "system", "content": INSTRUCCIONES},
            {"role": "user", "content": contenido},
        ],
    }
    if MODELO.startswith("gpt-4"):
        cuerpo["temperature"] = 0
    for intento in range(1, 4):
        r = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {clave}"},
            json=cuerpo,
            timeout=300,
        )
        if r.status_code == 200:
            return json.loads(r.json()["choices"][0]["message"]["content"])
        if r.status_code in (429, 500, 502, 503) and intento < 3:
            time.sleep(10 * intento)
            continue
        raise RuntimeError(f"Página {n}: OpenAI {r.status_code} {r.text[:300]}")


def extraer(pdf, salida, al_avanzar=None):
    """Lee todas las páginas del PDF. Guarda una imagen por página y el JSON
    (con caché: si se interrumpe, retoma solo las páginas que faltan)."""
    salida = Path(salida)
    (salida / "paginas").mkdir(parents=True, exist_ok=True)
    clave = clave_api()

    doc = fitz.open(pdf)
    imagenes = {}
    for i, pagina in enumerate(doc, start=1):
        (salida / "paginas" / f"pagina_{i:02d}.jpg").write_bytes(
            pagina.get_pixmap(dpi=150).tobytes("jpeg", jpg_quality=85)
        )
        imagenes[i] = franjas(pagina)

    cache = salida / "extraccion.json"
    resultados = json.loads(cache.read_text(encoding="utf-8")) if cache.exists() else {}
    pendientes = [n for n in imagenes if str(n) not in resultados]
    if al_avanzar:
        al_avanzar(len(resultados), len(imagenes))

    def tarea(n):
        return n, leer_pagina(clave, n, imagenes[n])

    with ThreadPoolExecutor(HILOS) as ex:
        for n, r in ex.map(tarea, pendientes):
            resultados[str(n)] = r
            cache.write_text(json.dumps(resultados, ensure_ascii=False, indent=1), encoding="utf-8")
            if al_avanzar:
                al_avanzar(len(resultados), len(imagenes))
    return resultados


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    extraer(
        Path(sys.argv[1]), Path(sys.argv[2]),
        lambda hechas, total: print(f"  {hechas}/{total} páginas leídas con {MODELO}", flush=True),
    )
    print(f"Listo: {Path(sys.argv[2]) / 'extraccion.json'}")


if __name__ == "__main__":
    main()
