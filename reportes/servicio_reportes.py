"""
ControlTSR — Servicio de reportes estilo "GPS Map Camera" (RF-08 v2)
=====================================================================
Al completarse un viaje, n8n llama a /procesar-viaje y este servicio:
  1. Toma la foto de LLENADO y sus metadatos GPS (lat/lng/altitud/velocidad/hora).
  2. Geocodifica la ubicación (dirección, distrito, provincia) con Nominatim.
  3. Estampa la foto igual que la empresa: bloque de datos + mini-mapa con pin.
  4. Asigna un "Número de índice" global.
  5. Arma el PPT acumulativo POR ÍTEM (4 fotos por slide) con el logo TSR.

Procesa únicamente la foto de llenado (RF-08).
"""

import io
import os
from datetime import datetime, timezone, timedelta

import requests
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Inches, Pt

app = FastAPI(title="ControlTSR - Reportes GPS Map Camera")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
EMPRESA = "TRANSPORTE Y SERVICIOS RAFAEL"
BUCKET_FOTOS = "fotos-viajes"
BUCKET_PPT = "ppt-reportes"
LOGO_PATH = os.path.join(os.path.dirname(__file__), "logo_tsr.png")
PPTX_MIME = (
    "application/vnd.openxmlformats-officedocument.presentationml.presentation"
)
MESES = ["", "ene", "feb", "mar", "abr", "may", "jun",
         "jul", "ago", "sep", "oct", "nov", "dic"]


def _h(extra=None):
    h = {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}"}
    if extra:
        h.update(extra)
    return h


def _rest(path, **kw):
    return requests.request(kw.pop("method", "GET"), f"{SUPABASE_URL}/rest/v1/{path}",
                            headers=_h(kw.pop("headers", None)), timeout=30, **kw)


class ViajeRef(BaseModel):
    viaje_id: int


# --------------------------------------------------------------------------
def fmt_fecha(iso):
    if not iso:
        return ""
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(
            timezone(timedelta(hours=-5)))
        h = dt.hour % 12 or 12
        ampm = "a. m." if dt.hour < 12 else "p. m."
        return f"{dt.day} {MESES[dt.month]} {dt.year} {h}:{dt.minute:02d}:{dt.second:02d} {ampm}"
    except Exception:
        return iso[:19]


def geocodificar(lat, lng):
    """Reverse geocoding con Nominatim (OSM). Devuelve dirección/distrito/provincia."""
    if lat is None or lng is None:
        return {}
    try:
        r = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lng, "format": "json",
                    "zoom": 18, "addressdetails": 1},
            headers={"User-Agent": "ControlTSR/1.0"}, timeout=20)
        a = r.json().get("address", {})
        calle = " ".join(filter(None, [a.get("road"), a.get("house_number")]))
        sector = a.get("neighbourhood") or a.get("suburb") or a.get("hamlet") or ""
        distrito = (a.get("city_district") or a.get("town") or a.get("village")
                    or a.get("city") or a.get("municipality") or "")
        provincia = a.get("county") or a.get("state") or ""
        return {
            "direccion": ", ".join(filter(None, [calle, sector])) or distrito,
            "distrito": distrito,
            "provincia": f"Provincia de {provincia}" if provincia else "",
        }
    except Exception:
        return {}


def mini_mapa(lat, lng, size=170):
    """Genera un mini-mapa OSM con un pin rojo. Devuelve PIL.Image o None."""
    if lat is None or lng is None:
        return None
    try:
        from staticmap import StaticMap, CircleMarker
        m = StaticMap(size, size, url_template="https://tile.openstreetmap.org/{z}/{x}/{y}.png")
        m.add_marker(CircleMarker((lng, lat), "#D32F2F", 14))
        m.add_marker(CircleMarker((lng, lat), "white", 6))
        return m.render(zoom=15)
    except Exception:
        return None


# --------------------------------------------------------------------------
def estampar(foto_bytes, meta):
    """Estampa la foto al estilo GPS Map Camera."""
    img = Image.open(io.BytesIO(foto_bytes)).convert("RGB")
    W, H = img.size
    draw = ImageDraw.Draw(img, "RGBA")

    def font(sz):
        for ruta in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                     "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
            try:
                return ImageFont.truetype(ruta, sz)
            except Exception:
                continue
        return ImageFont.load_default()

    fs = max(15, int(H * 0.026))
    f = font(fs)

    lineas = [
        fmt_fecha(meta.get("capturada_at")),
        meta.get("direccion") or "",
        meta.get("distrito") or "",
        meta.get("provincia") or "",
    ]
    if meta.get("altitud") is not None:
        lineas.append(f"Altitud: {float(meta['altitud']):.1f}msnm")
    if meta.get("velocidad") is not None:
        lineas.append(f"Velocidad: {float(meta['velocidad']):.1f}km/h")
    lineas += [
        meta.get("placa") or "",
        EMPRESA,
        f"Número de índice: {meta.get('indice', '')}",
    ]
    lineas = [l for l in lineas if l]

    paso = int(fs * 1.35)
    alto_bloque = paso * len(lineas) + fs
    franja = Image.new("RGBA", (int(W * 0.62), alto_bloque), (0, 0, 0, 130))
    img.paste(franja, (0, H - alto_bloque), franja)

    y = H - alto_bloque + fs // 2
    for l in lineas:
        draw.text((12, y), l, fill="white", font=f)
        y += paso

    # Mini-mapa abajo a la derecha.
    mapa = mini_mapa(meta.get("lat"), meta.get("lng"), size=int(min(W, H) * 0.22))
    if mapa is not None:
        mw, mh = mapa.size
        img.paste(mapa, (W - mw - 14, H - mh - 14))

    out = io.BytesIO()
    img.save(out, format="JPEG", quality=85)
    return out.getvalue()


# --------------------------------------------------------------------------
def storage_get(bucket, path):
    r = requests.get(f"{SUPABASE_URL}/storage/v1/object/{bucket}/{path}",
                     headers=_h(), timeout=60)
    return r.content if r.status_code == 200 else None


def storage_put(bucket, path, data, content_type):
    r = requests.post(
        f"{SUPABASE_URL}/storage/v1/object/{bucket}/{path}",
        headers=_h({"Content-Type": content_type, "x-upsert": "true"}),
        data=data, timeout=60)
    if r.status_code not in (200, 201):
        raise HTTPException(500, f"Storage: {r.text}")
    return f"{SUPABASE_URL}/storage/v1/object/public/{bucket}/{path}"


def contrato_activo(item):
    r = _rest(f"contratos?item=eq.{item}&activo=eq.true&order=fecha_inicio.desc&limit=1")
    j = r.json()
    return j[0] if j else None


# --------------------------------------------------------------------------
@app.post("/procesar-viaje")
def procesar_viaje(ref: ViajeRef):
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")

    # 1. Viaje
    v = _rest(
        f"viajes?id=eq.{ref.viaje_id}"
        "&select=id,placa,item,fecha,inicio_at,foto_llenado_url").json()
    if not v:
        raise HTTPException(404, "Viaje no encontrado")
    v = v[0]
    foto_url = (v.get("foto_llenado_url") or "").strip()
    if not foto_url:
        raise HTTPException(400, "El viaje no tiene foto de llenado")

    contrato = contrato_activo(v["item"])
    contrato_id = contrato["id"] if contrato else None

    # 2. Metadatos de la foto (los manda la app al subirla; si no, lo mínimo).
    fr = _rest(f"fotos_reporte?viaje_id=eq.{ref.viaje_id}&select=*").json()
    meta = fr[0] if fr else {}

    # Si no hay GPS de la app, intenta el último punto del viaje.
    if meta.get("lat") is None:
        gps = _rest(
            f"ubicaciones_gps?viaje_id=eq.{ref.viaje_id}"
            "&select=lat,lng,registrado_at&order=registrado_at.desc&limit=1").json()
        if gps:
            meta["lat"] = gps[0]["lat"]
            meta["lng"] = gps[0]["lng"]

    meta.setdefault("capturada_at", v.get("inicio_at"))
    meta["placa"] = v["placa"]

    # 3. Geocodificar si falta.
    if not meta.get("direccion"):
        meta.update(geocodificar(meta.get("lat"), meta.get("lng")))

    # 4. Índice global.
    if not meta.get("indice"):
        seq = _rest("rpc/nextval_indice", method="POST",
                    headers={"Content-Type": "application/json"}, json={})
        meta["indice"] = seq.json() if seq.status_code == 200 else None

    # 5. Estampar y subir.
    original = requests.get(foto_url, timeout=60).content
    estampada = estampar(original, meta)
    path = f"estampadas/item{v['item']}/{ref.viaje_id}.jpg"
    url_est = storage_put(BUCKET_FOTOS, path, estampada, "image/jpeg")

    # 6. Guardar metadatos.
    fila = {
        "viaje_id": ref.viaje_id, "item": v["item"], "contrato_id": contrato_id,
        "placa": v["placa"], "url_original": foto_url, "url_estampada": url_est,
        "indice": meta.get("indice"), "lat": meta.get("lat"), "lng": meta.get("lng"),
        "altitud": meta.get("altitud"), "velocidad": meta.get("velocidad"),
        "direccion": meta.get("direccion"), "distrito": meta.get("distrito"),
        "provincia": meta.get("provincia"), "capturada_at": meta.get("capturada_at"),
    }
    _rest("fotos_reporte?on_conflict=viaje_id", method="POST",
          headers={"Content-Type": "application/json",
                   "Prefer": "resolution=merge-duplicates"}, json=fila)

    # 7. Reconstruir el PPT del ítem (4 fotos por slide + logo).
    total = construir_ppt_item(v["item"], contrato_id)

    return {"estado": "ok", "item": v["item"], "indice": meta.get("indice"),
            "total_fotos": total, "viaje_id": ref.viaje_id}


def construir_ppt_item(item, contrato_id):
    """Arma el PPT del ítem con todas sus fotos estampadas, 4 por slide."""
    filtro = f"item=eq.{item}"
    if contrato_id is not None:
        filtro += f"&contrato_id=eq.{contrato_id}"
    fotos = _rest(
        f"fotos_reporte?{filtro}&url_estampada=not.is.null"
        "&select=url_estampada,indice,capturada_at"
        "&order=capturada_at.asc").json()

    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)

    # posiciones de la cuadrícula 2x2
    celdas = [(0.3, 0.3), (5.15, 0.3), (0.3, 3.7), (5.15, 3.7)]
    cw, ch = 4.55, 3.1

    slide = None
    for i, fr in enumerate(fotos):
        if i % 4 == 0:
            slide = prs.slides.add_slide(prs.slide_layouts[6])
            _logo(slide)
        data = storage_get(BUCKET_FOTOS, fr["url_estampada"].split(
            f"/public/{BUCKET_FOTOS}/")[-1])
        if not data:
            continue
        x, y = celdas[i % 4]
        slide.shapes.add_picture(io.BytesIO(data), Inches(x), Inches(y),
                                 width=Inches(cw), height=Inches(ch))

    if not fotos:  # PPT vacío: deja una slide con el logo
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        _logo(slide)

    buf = io.BytesIO()
    prs.save(buf)
    path = f"item{item}" + (f"__contrato{contrato_id}" if contrato_id else "") + ".pptx"
    storage_put(BUCKET_PPT, path, buf.getvalue(), PPTX_MIME)

    _rest("reportes_item?on_conflict=item,contrato_id", method="POST",
          headers={"Content-Type": "application/json",
                   "Prefer": "resolution=merge-duplicates"},
          json={"item": item, "contrato_id": contrato_id, "ruta_archivo": path,
                "total_fotos": len(fotos),
                "total_slides": (len(fotos) + 3) // 4,
                "ultima_actualizacion": datetime.now(timezone.utc).isoformat()})
    return len(fotos)


def _logo(slide):
    if os.path.exists(LOGO_PATH):
        try:
            slide.shapes.add_picture(LOGO_PATH, Inches(4.55), Inches(6.95),
                                     height=Inches(0.5))
            return
        except Exception:
            pass
    tb = slide.shapes.add_textbox(Inches(4.3), Inches(7.0), Inches(1.4), Inches(0.4))
    tb.text_frame.text = "TSR"
    tb.text_frame.paragraphs[0].runs[0].font.size = Pt(20)


@app.get("/")
def health():
    return {"servicio": "ControlTSR Reportes GPS Map Camera", "estado": "activo"}
