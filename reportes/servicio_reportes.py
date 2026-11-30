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
import queue
import threading
import time
from collections import deque
from datetime import datetime, timezone, timedelta
from typing import Optional

import requests
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

app = FastAPI(title="ControlTSR - Reportes GPS Map Camera")

from lotes import router as router_conformidades  # noqa: E402

app.include_router(router_conformidades)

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

# HU-12 — cola en orden de llegada con hasta 3 intentos por viaje.
MAX_INTENTOS = 3
ESPERA_REINTENTO_S = 5
_cola = queue.Queue()
_en_cola = set()
_cola_lock = threading.Lock()
_errores = deque(maxlen=50)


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


class DiaRef(BaseModel):
    item: int
    fecha: str  # YYYY-MM-DD (día operativo)


class MesRef(BaseModel):
    item: int
    mes: str  # YYYY-MM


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
            headers={"User-Agent": "ControlTSR/1.0"}, timeout=8)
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
ANCHO_ESTAMPADO = 1600  # todas las fotos se llevan a este ancho: misma letra en todas


def _fuente(sz):
    for ruta in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(ruta, sz)
        except Exception:
            continue
    return ImageFont.load_default()


def _ajustar(texto, fuente, ancho):
    """Corta una línea con '…' si no entra en el ancho disponible."""
    if fuente.getlength(texto) <= ancho:
        return texto
    while texto and fuente.getlength(texto + "…") > ancho:
        texto = texto[:-1]
    return texto + "…"


def descargar_foto(url):
    """Baja la foto original. Si no existe en Storage (p. ej. la app no llegó a
    subirla) o no es una imagen, responde 400 con un mensaje para el panel."""
    try:
        r = requests.get(url, timeout=60)
    except requests.RequestException as e:
        raise HTTPException(502, f"No se pudo descargar la foto: {e}")
    if r.status_code in (400, 404):
        raise HTTPException(
            400, "La foto de llenado no está en el almacenamiento (la app no llegó a "
                 "subirla). Usa “Reemplazar foto” para cargarla.")
    if r.status_code != 200:
        raise HTTPException(502, f"No se pudo descargar la foto (HTTP {r.status_code}).")
    try:
        Image.open(io.BytesIO(r.content)).verify()
    except Exception:
        raise HTTPException(400, "El archivo no es una imagen válida (usa JPG o PNG).")
    return r.content


def estampar(foto_bytes, meta):
    """Estampa la foto al estilo GPS Map Camera."""
    img = Image.open(io.BytesIO(foto_bytes)).convert("RGB")
    if img.width != ANCHO_ESTAMPADO:
        img = img.resize((ANCHO_ESTAMPADO, round(img.height * ANCHO_ESTAMPADO / img.width)))
    W, H = img.size
    draw = ImageDraw.Draw(img, "RGBA")

    fs = 34
    f = _fuente(fs)
    lado_mapa = int(min(W, H) * 0.22)
    ancho_texto = W - lado_mapa - 60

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
    lineas = [_ajustar(l, f, ancho_texto - 24) for l in lineas if l]

    paso = int(fs * 1.35)
    alto_bloque = paso * len(lineas) + fs
    ancho_franja = min(ancho_texto, int(max(f.getlength(l) for l in lineas)) + 36)
    franja = Image.new("RGBA", (ancho_franja, alto_bloque), (0, 0, 0, 140))
    img.paste(franja, (0, H - alto_bloque), franja)

    y = H - alto_bloque + fs // 2
    for l in lineas:
        draw.text((18, y), l, fill="white", font=f)
        y += paso

    # Mini-mapa abajo a la derecha (fuera de la franja de texto).
    mapa = mini_mapa(meta.get("lat"), meta.get("lng"), size=lado_mapa)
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


# Caché local de fotos estampadas: se generan una sola vez y nunca cambian,
# así la reconstrucción del PPT lee del disco en vez de re-descargar de Storage
# (acelera muchísimo cuando hay muchos viajes acumulados).
CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache_estampadas")
os.makedirs(CACHE_DIR, exist_ok=True)


def _clave(url_estampada):
    """Clave de caché por archivo: cada corrección genera un archivo nuevo, así
    una versión restaurada nunca muestra la foto de otra versión."""
    return url_estampada.split(f"/public/{BUCKET_FOTOS}/")[-1].replace("/", "_")


def _cache_path(clave):
    return os.path.join(CACHE_DIR, clave)


def cache_put(clave, data):
    try:
        with open(_cache_path(clave), "wb") as f:
            f.write(data)
    except Exception:
        pass


def cache_get(clave):
    try:
        with open(_cache_path(clave), "rb") as f:
            return f.read()
    except Exception:
        return None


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
@app.post("/procesar-viaje", status_code=202)
def procesar_viaje(ref: ViajeRef):
    """HU-12: encola el viaje y responde al instante. Un único trabajador los
    procesa en orden de llegada, así varios cierres simultáneos no se pisan."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")
    with _cola_lock:
        if ref.viaje_id in _en_cola:
            return {"estado": "ya_en_cola", "viaje_id": ref.viaje_id}
        _en_cola.add(ref.viaje_id)
    _cola.put(ref.viaje_id)
    return {"estado": "en_cola", "viaje_id": ref.viaje_id, "pendientes": _cola.qsize()}


@app.get("/cola")
def estado_cola():
    """Estado de la cola de procesamiento (para monitoreo)."""
    return {"pendientes": _cola.qsize(), "errores_recientes": list(_errores)}


def _trabajador_cola():
    while True:
        viaje_id = _cola.get()
        try:
            for intento in range(1, MAX_INTENTOS + 1):
                try:
                    _procesar(viaje_id)
                    break
                except HTTPException as e:
                    # Errores definitivos (sin foto, viaje inexistente): no se reintenta.
                    if e.status_code < 500:
                        _registrar_error(viaje_id, intento, e.detail)
                        break
                    if intento == MAX_INTENTOS:
                        _registrar_error(viaje_id, intento, e.detail)
                    else:
                        time.sleep(ESPERA_REINTENTO_S * intento)
                except Exception as e:  # red, Supabase, Storage, Pillow…
                    if intento == MAX_INTENTOS:
                        _registrar_error(viaje_id, intento, str(e))
                    else:
                        time.sleep(ESPERA_REINTENTO_S * intento)
        finally:
            with _cola_lock:
                _en_cola.discard(viaje_id)
            _cola.task_done()


def _registrar_error(viaje_id, intentos, detalle):
    print(f"[cola] viaje {viaje_id} falló tras {intentos} intento(s): {detalle}", flush=True)
    _errores.append({
        "viaje_id": viaje_id, "intentos": intentos, "detalle": str(detalle),
        "at": datetime.now(timezone.utc).isoformat(),
    })


threading.Thread(target=_trabajador_cola, daemon=True, name="cola-reportes").start()


def _procesar(viaje_id, foto_url=None):
    # 1. Viaje
    v = _rest(
        f"viajes?id=eq.{viaje_id}"
        "&select=id,placa,item,fecha,inicio_at,foto_llenado_url").json()
    if not v:
        raise HTTPException(404, "Viaje no encontrado")
    v = v[0]
    foto_url = (foto_url or v.get("foto_llenado_url") or "").strip()
    if not foto_url:
        raise HTTPException(400, "El viaje no tiene foto de llenado")

    contrato = contrato_activo(v["item"])
    contrato_id = contrato["id"] if contrato else None

    # 2. Metadatos de la foto (los manda la app al subirla; si no, lo mínimo).
    fr = _rest(f"fotos_reporte?viaje_id=eq.{viaje_id}&select=*").json()
    meta = fr[0] if fr else {}

    # Si no hay GPS de la app, intenta el último punto del viaje.
    if meta.get("lat") is None:
        gps = _rest(
            f"ubicaciones_gps?viaje_id=eq.{viaje_id}"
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
    estampada = estampar(descargar_foto(foto_url), meta)
    path = f"estampadas/item{v['item']}/{viaje_id}_{int(time.time())}.jpg"
    url_est = storage_put(BUCKET_FOTOS, path, estampada, "image/jpeg")
    cache_put(_clave(url_est), estampada)  # caché local para reconstruir rápido

    # 6. Guardar metadatos.
    fila = {
        "viaje_id": viaje_id, "item": v["item"], "contrato_id": contrato_id,
        "placa": v["placa"], "url_original": foto_url, "url_estampada": url_est,
        "indice": meta.get("indice"), "lat": meta.get("lat"), "lng": meta.get("lng"),
        "altitud": meta.get("altitud"), "velocidad": meta.get("velocidad"),
        "direccion": meta.get("direccion"), "distrito": meta.get("distrito"),
        "provincia": meta.get("provincia"), "capturada_at": meta.get("capturada_at"),
    }
    guardado = _rest("fotos_reporte?on_conflict=viaje_id", method="POST",
                     headers={"Content-Type": "application/json",
                              "Prefer": "resolution=merge-duplicates"}, json=fila)
    if guardado.status_code >= 400:
        raise HTTPException(502, f"No se guardaron los metadatos: {guardado.text[:200]}")

    # El PPT ya NO se arma aquí: se genera BAJO DEMANDA por día o por mes al
    # descargar (endpoints /ppt-dia y /ppt-mes). Así finalizar un viaje solo
    # estampa una foto y es instantáneo, sin importar cuántos viajes existan.
    return {"estado": "ok", "item": v["item"], "indice": meta.get("indice"),
            "viaje_id": viaje_id}


def _fotos_por_viajes(viaje_ids):
    """Fotos estampadas (en orden cronológico) de un conjunto de viajes."""
    if not viaje_ids:
        return []
    ids = ",".join(str(i) for i in viaje_ids)
    return _rest(
        f"fotos_reporte?viaje_id=in.({ids})&url_estampada=not.is.null"
        "&select=viaje_id,url_estampada,capturada_at&order=capturada_at.asc"
    ).json()


def _viajes_completados(item, extra=""):
    """IDs de viajes completados de un ítem, con filtro extra opcional."""
    return [r["id"] for r in _rest(
        f"viajes?item=eq.{item}&estado=eq.completado{extra}&select=id").json()]


def _info_viajes(viaje_ids):
    """Datos para la leyenda de cada foto: placa, número, fecha y destino."""
    if not viaje_ids:
        return {}
    ids = ",".join(str(i) for i in viaje_ids)
    filas = _rest(f"viajes?id=in.({ids})&select=id,placa,numero_viaje,fecha,destinos:destino_id(nombre)").json()
    return {f["id"]: f for f in filas}


def _ordenar(fotos, info):
    """Orden del reporte: fecha, placa y número de viaje (no hora de captura)."""
    def clave(f):
        v = info.get(f["viaje_id"], {})
        return (v.get("fecha") or "", v.get("placa") or "", v.get("numero_viaje") or 0)
    return sorted(fotos, key=clave)


def _fecha_corta(iso):
    if not iso:
        return ""
    a, m, d = (int(x) for x in iso[:10].split("-"))
    return f"{d} {MESES[m]} {a}"


AZUL = RGBColor(0x17, 0x25, 0x42)
GRIS = RGBColor(0x64, 0x74, 0x8B)


def _texto(slide, x, y, w, h, texto, tam, color, negrita=False, alinear=PP_ALIGN.LEFT):
    caja = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    marco = caja.text_frame
    marco.margin_left = marco.margin_right = Inches(0.05)
    marco.margin_top = marco.margin_bottom = 0
    p = marco.paragraphs[0]
    p.alignment = alinear
    run = p.add_run()
    run.text = texto
    run.font.size = Pt(tam)
    run.font.bold = negrita
    run.font.color.rgb = color
    return caja


def _armar_pptx(fotos, titulo="Reporte fotográfico", info=None):
    """Arma el .pptx en memoria y devuelve los bytes.

    Cada diapositiva: encabezado (título, rango de fechas, página), 4 fotos
    estampadas en cuadrícula 2x2 respetando su proporción, una leyenda por foto
    (viaje, fecha, destino) y el logo de TSR al pie.
    """
    info = info if info is not None else _info_viajes([f["viaje_id"] for f in fotos])
    fotos = _ordenar(fotos, info)
    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)

    celdas = [(0.3, 0.75), (5.15, 0.75), (0.3, 3.85), (5.15, 3.85)]  # cuadrícula 2x2
    cw, ch = 4.55, 2.72
    paginas = max(1, -(-len(fotos) // 4))

    def nueva_diapositiva(n, grupo):
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        banda = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, Inches(0.55))
        banda.fill.solid()
        banda.fill.fore_color.rgb = AZUL
        banda.line.fill.background()
        _texto(slide, 0.3, 0.13, 6.2, 0.3, titulo, 14, RGBColor(0xFF, 0xFF, 0xFF), negrita=True)
        fechas = sorted({info.get(f["viaje_id"], {}).get("fecha") for f in grupo} - {None})
        rango = _fecha_corta(fechas[0]) if fechas else ""
        if len(fechas) > 1:
            rango += f" – {_fecha_corta(fechas[-1])}"
        _texto(slide, 6.3, 0.15, 3.4, 0.3, f"{rango}   ·   Pág. {n} de {paginas}", 10,
               RGBColor(0xDD, 0xE3, 0xEE), alinear=PP_ALIGN.RIGHT)
        _logo(slide)
        return slide

    slide = None
    for i, fr in enumerate(fotos):
        if i % 4 == 0:
            slide = nueva_diapositiva(i // 4 + 1, fotos[i:i + 4])
        # Caché local primero; si no está, se baja de Storage y se guarda.
        clave = _clave(fr["url_estampada"])
        data = cache_get(clave)
        if data is None:
            data = storage_get(BUCKET_FOTOS, fr["url_estampada"].split(
                f"/public/{BUCKET_FOTOS}/")[-1])
            if data:
                cache_put(clave, data)
        x, y = celdas[i % 4]
        v = info.get(fr["viaje_id"], {})
        destino = (v.get("destinos") or {}).get("nombre") if isinstance(v.get("destinos"), dict) else None
        leyenda = " · ".join(filter(None, [
            v.get("placa"), f"Viaje #{v['numero_viaje']}" if v.get("numero_viaje") else None,
            _fecha_corta(v.get("fecha")), destino]))
        _texto(slide, x, y + ch + 0.03, cw, 0.25, leyenda, 9, GRIS, alinear=PP_ALIGN.CENTER)
        if not data:
            continue
        # Encajar la foto en la celda sin deformarla.
        pw, ph = Image.open(io.BytesIO(data)).size
        escala = min(cw / pw, ch / ph)
        w, h = pw * escala, ph * escala
        slide.shapes.add_picture(io.BytesIO(data), Inches(x + (cw - w) / 2), Inches(y + (ch - h) / 2),
                                 width=Inches(w), height=Inches(h))

    if not fotos:  # PPT vacío: deja una diapositiva con el encabezado
        nueva_diapositiva(1, [])

    buf = io.BytesIO()
    prs.save(buf)
    return buf.getvalue()


@app.post("/ppt-dia")
def ppt_dia(ref: DiaRef):
    """Genera y devuelve el PPT de UN día (rápido: solo las fotos de ese día)."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")
    ids = _viajes_completados(ref.item, f"&fecha=eq.{ref.fecha}")
    data = _armar_pptx(_fotos_por_viajes(ids), f"Reporte fotográfico · Ítem {ref.item} · {_fecha_corta(ref.fecha)}")
    return Response(content=data, media_type=PPTX_MIME)


@app.post("/ppt-mes")
def ppt_mes(ref: MesRef):
    """Genera y devuelve el PPT de un MES completo (bajo demanda)."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")
    y, m = (int(x) for x in ref.mes.split("-"))
    ini = f"{y:04d}-{m:02d}-01"
    fin = f"{y + 1:04d}-01-01" if m == 12 else f"{y:04d}-{m + 1:02d}-01"
    ids = _viajes_completados(ref.item, f"&fecha=gte.{ini}&fecha=lt.{fin}")
    nombre_mes = ["", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                  "septiembre", "octubre", "noviembre", "diciembre"][m]
    data = _armar_pptx(_fotos_por_viajes(ids), f"Reporte fotográfico · Ítem {ref.item} · {nombre_mes} {y}")
    return Response(content=data, media_type=PPTX_MIME)


class Reestampado(BaseModel):
    viaje_id: int
    url_original: Optional[str] = None
    direccion: Optional[str] = None
    distrito: Optional[str] = None
    provincia: Optional[str] = None
    capturada_at: Optional[str] = None


@app.post("/reestampar")
def reestampar(ref: Reestampado):
    """HU-14 — Vuelve a estampar la página de un viaje con una foto nueva y/o
    datos corregidos. Si el viaje aún no tenía página, la crea. La fila solo se
    actualiza si todo salió bien (si algo falla, la página queda como estaba)."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")

    filas = _rest(f"fotos_reporte?viaje_id=eq.{ref.viaje_id}&select=*").json()
    if not filas:
        _procesar(ref.viaje_id, foto_url=ref.url_original)
        filas = _rest(f"fotos_reporte?viaje_id=eq.{ref.viaje_id}&select=*").json()
        if not filas:
            raise HTTPException(500, "No se pudo crear la página del viaje")
        sin_cambios = not any([ref.direccion, ref.distrito,
                               ref.provincia, ref.capturada_at])
        if sin_cambios:
            return filas[0]

    meta = dict(filas[0])
    for campo in ("direccion", "distrito", "provincia", "capturada_at"):
        valor = getattr(ref, campo)
        if valor is not None:
            meta[campo] = valor
    url_original = ref.url_original or meta.get("url_original")
    if not url_original:
        raise HTTPException(400, "La página no tiene foto original")

    estampada = estampar(descargar_foto(url_original), meta)
    path = f"estampadas/item{meta['item']}/{ref.viaje_id}_{int(time.time())}.jpg"
    url_est = storage_put(BUCKET_FOTOS, path, estampada, "image/jpeg")
    cache_put(_clave(url_est), estampada)

    cambios = {
        "url_original": url_original, "url_estampada": url_est,
        "direccion": meta.get("direccion"), "distrito": meta.get("distrito"),
        "provincia": meta.get("provincia"), "capturada_at": meta.get("capturada_at"),
    }
    r = _rest(f"fotos_reporte?viaje_id=eq.{ref.viaje_id}", method="PATCH",
              headers={"Content-Type": "application/json", "Prefer": "return=representation"},
              json=cambios)
    if r.status_code >= 400:
        raise HTTPException(502, f"No se guardó la corrección: {r.text[:200]}")
    return r.json()[0]


class ReporteRef(BaseModel):
    placa: str
    contrato_id: int


@app.post("/ppt-reporte")
def ppt_reporte(ref: ReporteRef):
    """HU-11/13 — PPT completo de una placa en un contrato: una foto por viaje,
    en orden de fecha y número de viaje."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(500, "Faltan credenciales de Supabase")
    placa = "".join(ch for ch in ref.placa.upper() if ch.isalnum())
    c = _rest(f"contratos?id=eq.{ref.contrato_id}&select=item,numero,fecha_inicio,fecha_fin").json()
    if not c:
        raise HTTPException(404, "Contrato no encontrado")
    c = c[0]
    viajes = _rest(
        f"viajes?placa=eq.{placa}&item=eq.{c['item']}&estado=eq.completado"
        f"&fecha=gte.{c['fecha_inicio']}&fecha=lte.{c['fecha_fin']}"
        "&select=id&order=fecha.asc,numero_viaje.asc").json()
    titulo = f"Reporte fotográfico · {placa} · {c['numero']} · Ítem {c['item']}"
    return Response(content=_armar_pptx(_fotos_por_viajes([v["id"] for v in viajes]), titulo),
                    media_type=PPTX_MIME)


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
