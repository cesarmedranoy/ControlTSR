"""
HU-16/17/18 — Lotes de hojas de conformidad procesados desde el panel.

Flujo de un lote:
  1. La oficina sube la plantilla .xlsm y uno o varios PDF/fotos (HU-17).
  2. La IA lee cada página (estado "leyendo", con avance) y se analiza contra
     BASE MATRIZ aplicando las reglas de la empresa (estado "listo").
  3. Una persona revisa y corrige; cada corrección queda registrada con su
     autor y fecha (HU-18). La IA nunca escribe sola en la base.
  4. Al confirmar se genera el .xlsm y el reporte de revisión (estado "generado").

Todo se guarda en DATOS/<id>/ (volumen de Docker).
"""

import json
import os
import shutil
import threading
import traceback
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

import fitz
from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from conformidades import llenar
from conformidades.extraer import extraer

DATOS = Path(os.getenv("CONFORMIDADES_DIR", Path(__file__).resolve().parent / "datos_conformidades"))
DATOS.mkdir(parents=True, exist_ok=True)

router = APIRouter(prefix="/conformidades")
_candados = {}


def _ahora():
    return datetime.now(timezone.utc).isoformat()


def _dir(lote_id):
    if not lote_id.replace("-", "").isalnum():
        raise HTTPException(400, "Lote inválido")
    d = DATOS / lote_id
    if not d.exists():
        raise HTTPException(404, "Lote no encontrado")
    return d


def _leer(d, nombre, defecto=None):
    f = d / nombre
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else defecto


def _guardar(d, nombre, datos):
    tmp = d / f".{nombre}.tmp"
    tmp.write_text(json.dumps(datos, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    tmp.replace(d / nombre)


def _meta(d, **cambios):
    meta = _leer(d, "meta.json", {})
    meta.update(cambios)
    _guardar(d, "meta.json", meta)
    return meta


def _candado(lote_id):
    return _candados.setdefault(lote_id, threading.Lock())


def _analizar(d):
    """Re-analiza con la lectura de la IA + las correcciones humanas vigentes."""
    meta = _leer(d, "meta.json")
    correcciones = {k: v["datos"] for k, v in _leer(d, "correcciones.json", {}).items()}
    analisis = llenar.analizar(
        str(d / "plantilla.xlsm"), _leer(d, "extraccion.json"), meta["fecha"],
        correcciones=correcciones, mapeo=_leer(d, "mapeo.json"),
    )
    _guardar(d, "mapeo.json", analisis["mapeo"])
    _guardar(d, "analisis.json", analisis)
    return analisis


def _procesar(lote_id):
    d = DATOS / lote_id
    try:
        _meta(d, estado="leyendo")
        extraer(d / "entrada.pdf", d,
                lambda hechas, total: _meta(d, progreso={"hechas": hechas, "total": total}))
        _meta(d, estado="analizando")
        with _candado(lote_id):
            analisis = _analizar(d)
        _meta(d, estado="listo", resumen=analisis["resumen"], listo_at=_ahora())
    except Exception as e:  # el error queda visible en el panel
        traceback.print_exc()
        _meta(d, estado="error", error=str(e))


def _unir_archivos(archivos, destino):
    """HU-17: junta uno o varios PDF y fotos en un solo PDF, en el orden recibido."""
    salida = fitz.open()
    for nombre, datos in archivos:
        ext = nombre.lower().rsplit(".", 1)[-1]
        if ext == "pdf":
            salida.insert_pdf(fitz.open(stream=datos, filetype="pdf"))
        elif ext in ("jpg", "jpeg", "png"):
            imagen = fitz.open(stream=datos, filetype=ext)
            salida.insert_pdf(fitz.open(stream=imagen.convert_to_pdf(), filetype="pdf"))
        else:
            raise HTTPException(400, f"Formato no soportado: {nombre} (usa PDF, JPG o PNG)")
    if salida.page_count == 0:
        raise HTTPException(400, "Los archivos no tienen páginas")
    salida.save(destino)
    return salida.page_count


# --------------------------------------------------------------------------

@router.post("/lotes", status_code=202)
async def crear_lote(
    fecha: str = Form(...),
    plantilla: UploadFile = File(...),
    archivos: List[UploadFile] = File(...),
    x_autor: Optional[str] = Header(None),
):
    try:
        datetime.strptime(fecha, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(400, "Fecha inválida (AAAA-MM-DD)")
    if not plantilla.filename.lower().endswith(".xlsm"):
        raise HTTPException(400, "La plantilla debe ser el archivo .xlsm con macros")

    lote_id = datetime.now().strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6]
    d = DATOS / lote_id
    d.mkdir(parents=True)
    try:
        (d / "plantilla.xlsm").write_bytes(await plantilla.read())
        leidos = [(a.filename, await a.read()) for a in archivos]
        paginas = _unir_archivos(leidos, d / "entrada.pdf")
        llenar.leer_listas(str(d / "plantilla.xlsm"))  # valida que sea la plantilla correcta
    except HTTPException:
        shutil.rmtree(d, ignore_errors=True)
        raise
    except Exception as e:
        shutil.rmtree(d, ignore_errors=True)
        raise HTTPException(400, f"No se pudo leer la plantilla o los archivos: {e}")

    _meta(d, id=lote_id, fecha=fecha, estado="en_cola", creado_at=_ahora(), creado_por=x_autor,
          archivos=[a.filename for a in archivos], plantilla=plantilla.filename,
          progreso={"hechas": 0, "total": paginas})
    threading.Thread(target=_procesar, args=(lote_id,), daemon=True).start()
    return _leer(d, "meta.json")


@router.get("/lotes")
def listar_lotes():
    lotes = [_leer(d, "meta.json") for d in DATOS.iterdir() if (d / "meta.json").exists()]
    return sorted(lotes, key=lambda m: m.get("creado_at", ""), reverse=True)


@router.get("/lotes/{lote_id}")
def ver_lote(lote_id: str):
    d = _dir(lote_id)
    meta = _leer(d, "meta.json")
    analisis = _leer(d, "analisis.json")
    correcciones = _leer(d, "correcciones.json", {})
    if not analisis:
        return {"meta": meta}
    registro = [{
        "clave": r["clave"], "pagina": r["pagina"], "n": r["n"], "placa": r["placa"], "viaje": r["viaje"],
        "localidad": r["localidad"], "tipo": r["tipo"], "dni": r["dni"], "nombre": r["nombre"],
        "direccion": r["direccion"], "codigo": r["codigo"], "origen": r["origen"], "notas": r["notas"],
        "hoja": {k: r["hoja"][k] for k in ("nombre", "direccion", "dni", "codigo_hogar", "nombre_legible",
                                          "dni_legible", "direccion_legible", "codigo_legible")},
        "correccion": correcciones.get(r["clave"]),
    } for r in analisis["registro"]]
    return {"meta": meta, "resumen": analisis["resumen"], "revisar": analisis["revisar"],
            "registro": registro, "diferencias": analisis["diferencias"]}


@router.get("/lotes/{lote_id}/paginas/{n}")
def ver_pagina(lote_id: str, n: int):
    f = _dir(lote_id) / "paginas" / f"pagina_{n:02d}.jpg"
    if not f.exists():
        raise HTTPException(404, "Página no encontrada")
    return FileResponse(f, media_type="image/jpeg")


class Correccion(BaseModel):
    dni: str
    nombre: str
    direccion: str = ""
    codigo: str = ""


@router.put("/lotes/{lote_id}/correcciones/{clave}")
def corregir(lote_id: str, clave: str, c: Correccion, x_autor: Optional[str] = Header(None)):
    d = _dir(lote_id)
    dni = "".join(ch for ch in c.dni if ch.isdigit())
    if len(dni) not in (7, 8):
        raise HTTPException(400, "El DNI debe tener 8 dígitos")
    if len(c.nombre.strip()) < 3:
        raise HTTPException(400, "Escribe el nombre completo")
    with _candado(lote_id):
        meta = _leer(d, "meta.json")
        if meta["estado"] not in ("listo", "generado"):
            raise HTTPException(409, "El lote todavía se está procesando")
        correcciones = _leer(d, "correcciones.json", {})
        correcciones[clave] = {"datos": {**c.model_dump(), "dni": dni}, "autor": x_autor, "at": _ahora()}
        _guardar(d, "correcciones.json", correcciones)
        analisis = _analizar(d)
        _meta(d, estado="listo", resumen=analisis["resumen"])
    return {"ok": True, "resumen": analisis["resumen"]}


@router.delete("/lotes/{lote_id}/correcciones/{clave}")
def deshacer(lote_id: str, clave: str):
    d = _dir(lote_id)
    with _candado(lote_id):
        correcciones = _leer(d, "correcciones.json", {})
        correcciones.pop(clave, None)
        _guardar(d, "correcciones.json", correcciones)
        analisis = _analizar(d)
        _meta(d, estado="listo", resumen=analisis["resumen"])
    return {"ok": True}


@router.post("/lotes/{lote_id}/generar")
def generar(lote_id: str, x_autor: Optional[str] = Header(None)):
    d = _dir(lote_id)
    with _candado(lote_id):
        meta = _leer(d, "meta.json")
        if meta["estado"] not in ("listo", "generado"):
            raise HTTPException(409, "El lote todavía se está procesando")
        analisis = _leer(d, "analisis.json")
        llenar.escribir(str(d / "plantilla.xlsm"), analisis, str(d / "resultado.xlsm"), str(d / "revision.xlsx"))
        _meta(d, estado="generado", generado_at=_ahora(), generado_por=x_autor)
    return {"ok": True}


@router.get("/lotes/{lote_id}/archivo/{tipo}")
def descargar(lote_id: str, tipo: str):
    d = _dir(lote_id)
    fecha = _leer(d, "meta.json")["fecha"]
    archivos = {
        "excel": ("resultado.xlsm", f"Conformidades_TSR_{fecha}.xlsm", "application/vnd.ms-excel.sheet.macroEnabled.12"),
        "revision": ("revision.xlsx", f"Revision_Conformidades_{fecha}.xlsx",
                     "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        "pdf": ("entrada.pdf", f"Hojas_{fecha}.pdf", "application/pdf"),
    }
    if tipo not in archivos:
        raise HTTPException(404, "Archivo no encontrado")
    nombre, descarga, mime = archivos[tipo]
    if not (d / nombre).exists():
        raise HTTPException(404, "Primero genera el Excel")
    return FileResponse(d / nombre, media_type=mime, filename=descarga)
