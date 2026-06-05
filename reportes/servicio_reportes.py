"""
ControlTSR — Servicio de procesamiento de imágenes y reportes
================================================================
Servicio FastAPI que n8n llama por HTTP para:
  1. Superponer datos del servicio sobre las fotos (Pillow)
  2. Agregar cada viaje como slide a un PPT acumulativo (python-pptx)

Instalación (lo corre tu compañero):
    pip install fastapi uvicorn pillow python-pptx supabase requests

Ejecutar:
    uvicorn servicio_reportes:app --host 0.0.0.0 --port 8000

n8n lo llama en: http://localhost:8000/procesar-viaje
"""

from fastapi import FastAPI
from pydantic import BaseModel
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Inches, Pt
import requests
import io
import os

app = FastAPI(title="ControlTSR - Servicio Reportes")

# --- Configuración (estas claves van en variables de entorno) ---
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
EMPRESA = "Transportes y Servicios Rafael S.A.C."


# --- Modelo de datos que envía n8n ---
class ViajeData(BaseModel):
    viaje_id: int
    placa: str
    item: int
    fecha: str
    numero_viaje: int
    hora_inicio: str
    hora_fin: str
    origen: str
    destino: str
    foto_llenado_url: str
    foto_conformidad_url: str | None = None


# --- 1. Superponer datos sobre una foto con Pillow ---
def superponer_datos(imagen_bytes: bytes, viaje: ViajeData) -> bytes:
    img = Image.open(io.BytesIO(imagen_bytes)).convert("RGB")
    draw = ImageDraw.Draw(img)

    # Texto a superponer (placa, empresa, item, horas, origen/destino)
    lineas = [
        EMPRESA,
        f"Placa: {viaje.placa}   Item: {viaje.item}",
        f"Fecha: {viaje.fecha}   Viaje N: {viaje.numero_viaje}",
        f"Inicio: {viaje.hora_inicio}   Fin: {viaje.hora_fin}",
        f"Origen: {viaje.origen}",
        f"Destino: {viaje.destino}",
    ]

    # Fondo semitransparente para legibilidad
    ancho, alto = img.size
    franja_alto = 150
    franja = Image.new("RGBA", (ancho, franja_alto), (0, 0, 0, 160))
    img.paste(franja, (0, alto - franja_alto), franja)

    # Escribir el texto
    try:
        fuente = ImageFont.truetype("arial.ttf", 22)
    except Exception:
        fuente = ImageFont.load_default()

    y = alto - franja_alto + 8
    for linea in lineas:
        draw.text((12, y), linea, fill="white", font=fuente)
        y += 23

    salida = io.BytesIO()
    img.save(salida, format="JPEG", quality=85)
    return salida.getvalue()


# --- 2. Agregar slide al PPT acumulativo de la placa ---
def agregar_slide(ppt_path: str, viaje: ViajeData, foto_procesada: bytes):
    # Si el PPT ya existe lo abre, si no crea uno nuevo
    if os.path.exists(ppt_path):
        prs = Presentation(ppt_path)
    else:
        prs = Presentation()

    layout = prs.slide_layouts[6]  # layout en blanco
    slide = prs.slides.add_slide(layout)

    # Título del slide
    txt = slide.shapes.add_textbox(Inches(0.5), Inches(0.2), Inches(9), Inches(0.6))
    txt.text_frame.text = f"Viaje {viaje.numero_viaje} - {viaje.fecha} - Placa {viaje.placa}"

    # Insertar la foto procesada
    img_stream = io.BytesIO(foto_procesada)
    slide.shapes.add_picture(img_stream, Inches(0.5), Inches(1), width=Inches(9))

    prs.save(ppt_path)
    return len(prs.slides)


# --- Endpoint principal que llama n8n ---
@app.post("/procesar-viaje")
def procesar_viaje(viaje: ViajeData):
    # 1. Descargar la foto de llenado del Storage
    resp = requests.get(viaje.foto_llenado_url)
    foto_original = resp.content

    # 2. Superponer datos con Pillow
    foto_editada = superponer_datos(foto_original, viaje)

    # 3. Agregar al PPT de esa placa
    ppt_path = f"reportes/{viaje.placa}.pptx"
    os.makedirs("reportes", exist_ok=True)
    total_slides = agregar_slide(ppt_path, viaje, foto_editada)

    # 4. (Aquí tu compañero sube el PPT al bucket ppt-reportes
    #     y actualiza la tabla ppt_reportes vía Supabase)

    return {
        "estado": "ok",
        "placa": viaje.placa,
        "viaje_id": viaje.viaje_id,
        "total_slides": total_slides,
        "ppt_path": ppt_path,
    }


@app.get("/")
def health():
    return {"servicio": "ControlTSR Reportes", "estado": "activo"}