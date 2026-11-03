"""
HU-16/HU-18 — Llena la plantilla de conformidades (ITEM 10) con lo leído por
extraer.py, aplicando las reglas de la empresa:

  1. Los datos del viaje salen de la hoja; la placa define ítem, surtidor,
     chofer y ayudante. Los beneficiarios se ligan por DNI a 'BASE MATRIZ'.
  2. Manda la hoja de conformidad: si el beneficiario existe y su dirección o
     código de hogar no coinciden (y en la hoja son legibles), se corrigen en
     la base. El nombre se corrige solo si es claramente otra persona; si es
     casi igual se conserva el digitado. Todo cambio queda en el reporte.
  3. Si el DNI no existe (saldría N/D), se crea el beneficiario en la base. Si el
     DNI es ilegible se usa un número provisional y se marca para revisión.

Lo que no se leyó bien queda marcado con "#" al inicio del campo (CA-16), para
encontrarlo filtrando la tabla por "#".

El .xlsm se edita a nivel de XML (no con openpyxl) para conservar la macro, el
botón, las imágenes, la tabla dinámica y los vínculos. Las filas nuevas se
insertan al inicio de la tabla 'RegistroBenef' en el mismo orden en que las
dejaría la macro 'Registr' (cada registro entra en la fila 23).

Uso:
    python llenar.py <plantilla.xlsm> <extraccion.json> <fecha AAAA-MM-DD> <salida.xlsm> <revision.xlsx>
"""

import json
import random
import re
import shutil
import sys
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from datetime import date
from difflib import SequenceMatcher
from pathlib import Path

import openpyxl
import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extraer import clave_api  # noqa: E402

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
HOJA_ITEM = "xl/worksheets/sheet2.xml"
HOJA_BASE = "xl/worksheets/sheet3.xml"
TABLA = "xl/tables/table1.xml"
FILA_TABLA = 23
MARCA = "#"
ITEM = 10
SURTIDOR = "CR-27 MUSA"
TRAMITE = "EN TRÁMITE"


# --------------------------------------------------------------------------
# Utilidades de texto
# --------------------------------------------------------------------------

def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def norm(s):
    s = sin_tildes(str(s or "")).upper()
    return re.sub(r"[^A-Z0-9 ]", " ", s).split()


def parecido_nombre(a, b):
    """Parecido entre nombres sin importar el orden de nombres y apellidos."""
    ta, tb = [t for t in norm(a) if len(t) > 1], [t for t in norm(b) if len(t) > 1]
    if not ta or not tb:
        return 0.0
    if len(ta) > len(tb):
        ta, tb = tb, ta
    return sum(max(SequenceMatcher(None, x, y).ratio() for y in tb) for x in ta) / len(ta)


def dni_clave(d):
    """La base guarda el DNI como número: sin ceros a la izquierda."""
    d = re.sub(r"\D", "", str(d or ""))
    return d.lstrip("0") or d


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;"))


def direccion_limpia(s):
    s = sin_tildes(str(s or "")).upper()
    s = re.sub(r"\bLOTE\b", "LT", s)
    s = re.sub(r"\bMZA?\b\.?", "MZ", s)
    s = re.sub(r"[.\-]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def clave_dir(s):
    """Dirección comparable: 'MZ E LT 09' == 'MZE LT9'."""
    s = direccion_limpia(s).replace(" ", "")
    return re.sub(r"(?<=[A-Z])0+(?=\d)", "", s)


def codigo_limpio(s):
    s = sin_tildes(str(s or "")).upper().strip()
    if "TRAM" in s:
        return TRAMITE
    d = re.sub(r"\D", "", s)
    return d


def es_tramite(v):
    return v is None or "TRAM" in sin_tildes(str(v)).upper() or str(v).strip() in ("", "N/D", "0")


# --------------------------------------------------------------------------
# Lectura de la plantilla
# --------------------------------------------------------------------------

def leer_listas(plantilla):
    wb = openpyxl.load_workbook(plantilla, read_only=True)
    placas, localidades = {}, []
    for fila in wb["Hoja2"].iter_rows(min_row=3, max_row=80, values_only=True):
        if fila[14] and str(fila[14]).strip() not in localidades:
            localidades.append(str(fila[14]).strip())
        if fila[18]:
            placas[str(fila[18]).strip()] = {
                "capacidad": fila[19], "chofer": fila[20] or "", "ayudante": fila[21] or "",
            }
    return placas, localidades


def leer_base(z):
    """DNI -> datos de la fila en 'BASE MATRIZ' (valores y estilos de L..O)."""
    ss = []
    with z.open("xl/sharedStrings.xml") as f:
        for _, el in ET.iterparse(f):
            if el.tag == NS + "si":
                ss.append("".join(t.text or "" for t in el.iter(NS + "t")))
                el.clear()
    base, ultima, estilos = {}, 0, {}
    with z.open(HOJA_BASE) as f:
        for _, el in ET.iterparse(f):
            if el.tag != NS + "row":
                continue
            r = int(el.get("r"))
            vals, est = {}, {}
            for c in el.findall(NS + "c"):
                col = c.get("r").rstrip("0123456789")
                if col not in "LMNO":
                    continue
                v = c.findtext(NS + "v")
                if v is None:
                    v = c.findtext(f"{NS}is/{NS}t")
                elif c.get("t") == "s":
                    v = ss[int(v)]
                vals[col], est[col] = v, c.get("s")
            dni = (vals.get("L") or "").strip()
            if dni and r >= 17:
                try:
                    clave = str(int(float(dni)))
                except ValueError:
                    clave = dni_clave(dni)
                if not clave:
                    el.clear()
                    continue
                base.setdefault(clave, {
                    "fila": r, "nombre": (vals.get("M") or "").strip(),
                    "direccion": (vals.get("N") or "").strip(), "codigo": (vals.get("O") or "").strip(),
                })
                ultima, estilos = r, est
            el.clear()
    return base, ultima, estilos


# --------------------------------------------------------------------------
# Normalización de la cabecera
# --------------------------------------------------------------------------

def placa_oficial(leida, placas):
    limpia = re.sub(r"[^A-Z0-9]", "", leida.upper())
    mejor = max(placas, key=lambda p: SequenceMatcher(None, limpia, p).ratio())
    return mejor, SequenceMatcher(None, limpia, mejor).ratio()


def mapear_localidades(leidas, lista):
    """La IA asigna cada localidad escrita a mano a una de la lista oficial."""
    schema = {
        "name": "localidades", "strict": True,
        "schema": {
            "type": "object", "additionalProperties": False, "required": ["mapeo"],
            "properties": {"mapeo": {"type": "array", "items": {
                "type": "object", "additionalProperties": False,
                "required": ["leida", "numero", "seguro"],
                "properties": {
                    "leida": {"type": "string"},
                    "numero": {"type": "integer", "description": "Número de la lista oficial; 0 si ninguna"},
                    "seguro": {"type": "boolean"},
                },
            }}},
        },
    }
    prompt = (
        "Asigna cada localidad escrita a mano en hojas de SEDAPAL (Cieneguilla, Lima) al NÚMERO de la localidad "
        "oficial más probable. 'C.P.' significa centro poblado; 'ASC/ASOC' es asociación; 'EMPECOCO' y "
        "similares corresponden a EMPCOCO. Si duda entre varias o no hay ninguna, marca seguro=false "
        "(usa 0 si ninguna corresponde).\n\nLista oficial:\n"
        + "\n".join(f"{i}. {l}" for i, l in enumerate(lista, start=1))
        + "\n\nLeídas (devuelve el texto exacto en 'leida'):\n" + "\n".join(f"- {l}" for l in leidas)
    )
    r = requests.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {clave_api()}"},
        json={"model": "gpt-5.5", "response_format": {"type": "json_schema", "json_schema": schema},
              "messages": [{"role": "user", "content": prompt}]},
        timeout=300,
    )
    if r.status_code != 200:
        raise RuntimeError(f"OpenAI {r.status_code}: {r.text[:500]}")
    datos = json.loads(r.json()["choices"][0]["message"]["content"])
    return {
        m["leida"]: (lista[m["numero"] - 1] if 1 <= m["numero"] <= len(lista) else "NINGUNA", m["seguro"])
        for m in datos["mapeo"]
    }


def hora_fraccion(hhmm):
    m = re.match(r"^(\d{1,2}):(\d{2})$", (hhmm or "").strip())
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    return (h * 60 + mi) / 1440 if h < 24 and mi < 60 else None


def lectura_valida(v):
    return v is not None and 100000 <= v < 1000000


def corregir_lectura(v, otra, capacidad, es_final):
    """Intenta reparar una lectura mal leída (dígito de más/menos, punto perdido)."""
    if v is None:
        return None
    s = re.sub(r"\D", "", f"{v:.1f}")
    candidatos = set()
    for div in (10, 100, 1000):
        candidatos.add(v / div)
    for i in range(len(s) + 1):
        for d in "0123456789":
            t = s[:i] + d + s[i:]
            candidatos.add(int(t) / 10)
    for i in range(len(s)):
        t = s[:i] + s[i + 1:]
        if t:
            candidatos.add(int(t) / 10)
    if not lectura_valida(otra):
        return None
    tope = (capacidad or 18) + 3
    ok = [c for c in candidatos if lectura_valida(c) and 0 < ((c - otra) if es_final else (otra - c)) <= tope]
    if not ok:
        return None
    return min(ok, key=lambda c: abs(abs(c - otra) - (capacidad or 15)))


# --------------------------------------------------------------------------
# Beneficiarios
# --------------------------------------------------------------------------

def variantes_dni(d):
    """DNI a un error de lectura de distancia: un dígito cambiado, de más, de menos o '?'."""
    out = set()
    if "?" in d:
        pos = [i for i, c in enumerate(d) if c == "?"]
        if len(pos) <= 2:
            def expandir(s, i=0):
                if i == len(pos):
                    out.add(s)
                    return
                for x in "0123456789":
                    expandir(s[:pos[i]] + x + s[pos[i] + 1:], i + 1)
            expandir(d)
        return out
    for i in range(len(d)):
        for x in "0123456789":
            out.add(d[:i] + x + d[i + 1:])
        out.add(d[:i] + d[i + 1:])
        if i < len(d) - 1:
            out.add(d[:i] + d[i + 1] + d[i] + d[i + 2:])
    for i in range(len(d) + 1):
        for x in "0123456789":
            out.add(d[:i] + x + d[i:])
    out.discard(d)
    return out


def indice_nombres(base):
    indice = {}
    for d, fila in base.items():
        for t in norm(fila["nombre"]):
            if len(t) > 3:
                indice.setdefault(t, set()).add(d)
    return indice


def candidato_por_nombre(leido, b, base, indice):
    if not b["nombre_legible"]:
        return None
    tokens = [t for t in norm(b["nombre"]) if len(t) > 3]
    conteo = {}
    for t in tokens:
        for d in indice.get(t, ()):
            conteo[d] = conteo.get(d, 0) + 1
    leido8 = re.sub(r"[^0-9?]", "", leido).zfill(8)
    mejores = []
    for d, k in conteo.items():
        if k < 2:
            continue
        p = parecido_nombre(b["nombre"], base[d]["nombre"])
        iguales = sum(x == y for x, y in zip(leido8, d.zfill(8)))
        if (p >= 0.85 and iguales >= 5) or (p >= 0.95 and iguales >= 4):
            mejores.append((d, p, iguales))
    return max(mejores, key=lambda x: (x[1], x[2])) if mejores else None


def posible_duplicado(b, base, indice):
    """Persona de la base con nombre casi idéntico (para avisar en la revisión)."""
    conteo = {}
    for t in [t for t in norm(b["nombre"]) if len(t) > 3]:
        for d in indice.get(t, ()):
            conteo[d] = conteo.get(d, 0) + 1
    mejores = [(d, parecido_nombre(b["nombre"], base[d]["nombre"])) for d, k in conteo.items() if k >= 2]
    mejores = [m for m in mejores if m[1] >= 0.9]
    return max(mejores, key=lambda x: x[1]) if mejores else None


def prioridad(tipo, detalle, dudoso):
    if tipo == "ilegible" or "Revisar:" in detalle or "Posible misma persona" in detalle:
        return "Alta"
    if tipo == "nuevo" or "por nombre" in detalle or dudoso:
        return "Media"
    return "Baja"


def resolver(b, base, indice):
    """Devuelve (dni_final, tipo, detalle). tipo: existe | corregido | nuevo | ilegible."""
    leido = re.sub(r"[^0-9?]", "", b["dni"])
    clave = dni_clave(leido) if "?" not in leido else leido
    if clave and "?" not in leido and clave in base:
        p = parecido_nombre(b["nombre"], base[clave]["nombre"])
        if p >= 0.45 or not b["nombre_legible"]:
            return clave, "existe", ""
        # El DNI existe pero es de otra persona: probar si es un error de un dígito.
        mejor = mejor_candidato(leido, b, base)
        if mejor and mejor[1] >= 0.75:
            return mejor[0], "corregido", f"DNI leído {leido} es de {base[clave]['nombre']}; se usó {mejor[0]} ({base[mejor[0]]['nombre']})"
        return clave, "existe", f"Revisar: el nombre en la hoja ({b['nombre']}) no se parece al de la base ({base[clave]['nombre']})"

    mejor = mejor_candidato(leido, b, base)
    if mejor and mejor[1] >= 0.7:
        return mejor[0], "corregido", f"DNI leído {leido or '(vacío)'} no existe; se usó {mejor[0]} ({base[mejor[0]]['nombre']}, parecido {mejor[1]:.0%})"

    # Error de 2+ dígitos: buscar por nombre y exigir que el DNI comparta la mayoría de dígitos.
    por_nombre = candidato_por_nombre(leido, b, base, indice)
    if por_nombre:
        d, p, iguales = por_nombre
        return d, "corregido", (f"DNI leído {leido or '(vacío)'} no existe; por nombre se usó {d} "
                                f"({base[d]['nombre']}, nombre {p:.0%}, {iguales}/8 dígitos iguales)")

    digitos = re.sub(r"\D", "", leido)
    if "?" in leido or len(digitos) not in (7, 8):
        return None, "ilegible", f"DNI ilegible o incompleto: '{b['dni']}'"
    if not b["dni_legible"]:
        return dni_clave(digitos), "nuevo", f"Revisar: DNI dudoso en la hoja, se registró tal como se leyó ({digitos})"
    return dni_clave(digitos), "nuevo", ""


def mejor_candidato(leido, b, base):
    candidatos = {dni_clave(v) for v in variantes_dni(leido) if v and "?" not in v}
    mejores = [(c, parecido_nombre(b["nombre"], base[c]["nombre"])) for c in candidatos if c in base]
    return max(mejores, key=lambda x: x[1]) if mejores else None


def dni_provisional(base, usados):
    while True:
        d = "99" + "".join(random.choice("0123456789") for _ in range(6))
        if d not in base and d not in usados:
            return d


# --------------------------------------------------------------------------
# Escritura del XML
# --------------------------------------------------------------------------

def celda_texto(ref, s, texto):
    return f'<c r="{ref}" s="{s}" t="inlineStr"><is><t xml:space="preserve">{esc(texto)}</t></is></c>'


def celda_num(ref, s, v):
    return f'<c r="{ref}" s="{s}"><v>{v}</v></c>'


def celda_formula(ref, s, formula, cache):
    if isinstance(cache, (int, float)):
        return f'<c r="{ref}" s="{s}"><f>{esc(formula)}</f><v>{cache}</v></c>'
    return f'<c r="{ref}" s="{s}" t="str"><f>{esc(formula)}</f><v>{esc(cache or "")}</v></c>'


def fila_item(r, reg):
    c = [
        celda_num(f"E{r}", 167, reg["fecha_serial"]),
        celda_texto(f"F{r}", 168, SURTIDOR),
        celda_texto(f"G{r}", 169, reg["localidad"]),
        celda_num(f"H{r}", 51, reg["viaje"]),
        celda_num(f"I{r}", 170, ITEM),
        celda_texto(f"J{r}", 171, reg["placa"]),
        celda_formula(f"K{r}", 172, f"+VLOOKUP(J{r},Hoja2!$S:$V,3,0)", reg["chofer"]),
        celda_formula(f"L{r}", 172, f"+VLOOKUP(J{r},Hoja2!$S:$V,4,0)", reg["ayudante"]),
    ]
    for col, campo in (("M", "lectura_inicial"), ("N", "lectura_final")):
        if reg[campo] is not None:
            c.append(celda_num(f"{col}{r}", 130, reg[campo]))
    for col, campo in (("O", "hora_inicio"), ("P", "hora_fin")):
        if reg[campo] is not None:
            c.append(celda_num(f"{col}{r}", 212, reg[campo]))
    if reg["cloro"] is not None:
        c.append(celda_num(f"Q{r}", 213, reg["cloro"]))
    codigo = reg["codigo"]
    c += [
        celda_formula(f"R{r}", 211, f"+VLOOKUP($U${r},'BASE MATRIZ'!$L:$O,2,0)", reg["nombre"]),
        celda_formula(f"S{r}", 149, f"+VLOOKUP($U${r},'BASE MATRIZ'!$L:$O,3,0)", reg["direccion"]),
        celda_formula(f"T{r}", 149, f"+VLOOKUP($U${r},'BASE MATRIZ'!$L:$O,4,0)",
                      int(codigo) if codigo.isdigit() else codigo),
        celda_num(f"U{r}", 188, int(reg["dni"])),
    ]
    return f'<row r="{r}" spans="4:21" ht="28.5" thickBot="1" x14ac:dyDescent="0.35">{"".join(c)}</row>'


REF = re.compile(r"(?<![A-Za-z0-9_!])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(])")


def desplazar_filas(xml, desde, n):
    """Mueve n filas hacia abajo todo lo que está desde la fila `desde`."""
    def mover(m):
        return f"{m.group(1)}{m.group(2)}{m.group(3)}{int(m.group(4)) + n}" if int(m.group(4)) >= desde else m.group(0)

    xml = re.sub(r'<row r="(\d+)"', lambda m: f'<row r="{int(m.group(1)) + n if int(m.group(1)) >= desde else m.group(1)}"', xml)
    xml = re.sub(r'<c r="([A-Z]+)(\d+)"', lambda m: f'<c r="{m.group(1)}{int(m.group(2)) + n if int(m.group(2)) >= desde else m.group(2)}"', xml)
    return re.sub(r"<f>([^<]*)</f>", lambda m: f"<f>{REF.sub(mover, m.group(1))}</f>", xml)


def actualizar_item(xml, filas_nuevas, ultima_vieja):
    n = len(filas_nuevas)
    ini = xml.index(f'<row r="{FILA_TABLA}"')
    fin = xml.index("</sheetData>")
    cuerpo = desplazar_filas(xml[ini:fin], FILA_TABLA, n)
    xml = xml[:ini] + "".join(filas_nuevas) + cuerpo + xml[fin:]
    nueva = ultima_vieja + n
    xml = xml.replace(f'<dimension ref="B2:U{ultima_vieja}"/>', f'<dimension ref="B2:U{nueva}"/>')
    for col in "FGJI":
        xml = xml.replace(f"{col}22:{col}{ultima_vieja}", f"{col}22:{col}{nueva}")
    return xml


def actualizar_base(xml, cambios, nuevos, estilos):
    """cambios: {fila: {col: valor}}; nuevos: [(fila, dni, nombre, dir, cod)]."""
    def celda_base(ref, col, valor, s):
        sa = f' s="{s}"' if s else ""
        if col == "L" or (col == "O" and str(valor).isdigit()):
            return f'<c r="{ref}"{sa}><v>{int(valor)}</v></c>'
        return f'<c r="{ref}"{sa} t="inlineStr"><is><t xml:space="preserve">{esc(valor)}</t></is></c>'

    def col_idx(ref):
        letras = re.match(r"[A-Z]+", ref).group(0)
        n = 0
        for ch in letras:
            n = n * 26 + ord(ch) - 64
        return n

    def editar_fila(fila_xml, r, valores):
        celdas = re.findall(r'<c r="[A-Z]+\d+"[^>]*?(?:/>|>.*?</c>)', fila_xml, re.S)
        por_col = {re.match(r'<c r="([A-Z]+)', c).group(1): c for c in celdas}
        for col, valor in valores.items():
            viejo = por_col.get(col, "")
            s = re.search(r' s="(\d+)"', viejo)
            por_col[col] = celda_base(f"{col}{r}", col, valor, s.group(1) if s else estilos.get(col))
        apertura = re.match(r"<row [^>]*?(?=/?>)", fila_xml).group(0)
        orden = sorted(por_col.values(), key=lambda c: col_idx(re.search(r'r="([A-Z]+\d+)"', c).group(1)))
        return f"{apertura}>{''.join(orden)}</row>"

    pendientes = dict(cambios)
    for fila, dni, nombre, direccion, codigo in nuevos:
        pendientes[fila] = {"L": dni, "M": nombre, "N": direccion, "O": codigo or TRAMITE}

    # Índice de filas existentes (una sola pasada sobre el XML de 21 MB).
    inicios = {int(m.group(1)): m.start() for m in re.finditer(r'<row r="(\d+)"', xml)}
    orden_filas = sorted(inicios)
    fin_datos = xml.index("</sheetData>")
    ediciones = []  # (inicio, fin, texto nuevo)
    import bisect
    for r in sorted(pendientes):
        if r in inicios:
            ini = inicios[r]
            cierre = xml.index(">", ini)
            fin = cierre + 1 if xml[cierre - 1] == "/" else xml.index("</row>", ini) + len("</row>")
            ediciones.append((ini, fin, editar_fila(xml[ini:fin], r, pendientes[r])))
        else:
            k = bisect.bisect_right(orden_filas, r)
            pos = inicios[orden_filas[k]] if k < len(orden_filas) else fin_datos
            ediciones.append((pos, pos, editar_fila(f'<row r="{r}" spans="4:15">', r, pendientes[r])))

    partes, previo = [], 0
    for ini, fin, texto in sorted(ediciones, key=lambda e: (e[0], e[1])):
        partes.append(xml[previo:ini])
        partes.append(texto)
        previo = fin
    partes.append(xml[previo:])
    return "".join(partes)


def escribir_xlsm(plantilla, salida, partes):
    """Copia el .xlsm cambiando solo las partes indicadas y quitando calcChain."""
    with zipfile.ZipFile(plantilla) as zin, zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename == "xl/calcChain.xml":
                continue
            datos = partes.get(item.filename)
            if datos is None:
                datos = zin.read(item.filename)
                if item.filename == "[Content_Types].xml":
                    datos = re.sub(rb'<Override PartName="/xl/calcChain.xml"[^>]*/>', b"", datos)
                elif item.filename == "xl/_rels/workbook.xml.rels":
                    datos = re.sub(rb'<Relationship [^>]*Target="calcChain.xml"/>', b"", datos)
            zout.writestr(item, datos)


# --------------------------------------------------------------------------
# Etapa 1: analizar (no escribe nada). Etapa 2: escribir (tras la revisión humana).
# --------------------------------------------------------------------------

CAMPOS_EDITABLES = ("dni", "nombre", "direccion", "codigo")


def analizar(plantilla, paginas, fecha, correcciones=None, mapeo=None):
    """Decide qué se registrará, sin tocar el Excel.

    correcciones: {"<pagina>-<n>": {"dni", "nombre", "direccion", "codigo"}} hechas por
    una persona en el panel (HU-18); tienen prioridad sobre lo leído por la IA.
    mapeo: localidades ya asignadas (para no volver a consultar a la IA).
    """
    correcciones = correcciones or {}
    random.seed(fecha)
    dia = date.fromisoformat(fecha)
    serial = (dia - date(1899, 12, 30)).days

    placas, localidades = leer_listas(plantilla)
    z = zipfile.ZipFile(plantilla)
    base, ultima_base, estilos_base = leer_base(z)
    indice = indice_nombres(base)
    if mapeo is None:
        leidas = sorted({p["cabecera"]["localidad"] for p in paginas.values() if p["es_hoja_conformidad"]})
        mapeo = mapear_localidades(leidas, localidades)

    viajes, revisar, cambios_base, nuevos, diferencias = [], [], {}, [], []
    usados = set()
    fila_nueva = ultima_base + 1
    patron_fecha = rf"\b0?{dia.day}\D+0?{dia.month}\b"
    for num in sorted(paginas, key=int):
        p = paginas[num]
        if not p["es_hoja_conformidad"]:
            revisar.append({"pagina": int(num), "tipo": "Página", "prioridad": "Alta",
                            "detalle": "No parece una hoja de conformidad; se omitió."})
            continue
        c = p["cabecera"]
        placa, sim = placa_oficial(c["placa"], placas)
        info = placas[placa]
        obs = []
        if sim < 0.8:
            obs.append(f"Placa leída '{c['placa']}' asignada a {placa}")
        oficial, seguro = tuple(mapeo.get(c["localidad"], ("NINGUNA", False)))
        localidad = oficial if oficial != "NINGUNA" else c["localidad"].upper()
        if oficial == "NINGUNA" or not seguro:
            obs.append(f"Localidad '{c['localidad']}' → '{localidad}' (verificar)")
        if not re.search(patron_fecha, c["fecha"]):
            obs.append(f"Fecha leída '{c['fecha']}'; se registró {dia:%d/%m/%Y}")

        li, lf = c["lectura_inicial"], c["lectura_final"]
        if not lectura_valida(li) and lectura_valida(lf):
            nueva = corregir_lectura(li, lf, info["capacidad"], es_final=False)
            obs.append(f"Lectura inicial leída {li} → {nueva if nueva else 'sin corregir'}")
            li = nueva or li
        if not lectura_valida(lf) and lectura_valida(li):
            nueva = corregir_lectura(lf, li, info["capacidad"], es_final=True)
            obs.append(f"Lectura final leída {lf} → {nueva if nueva else 'sin corregir'}")
            lf = nueva or lf
        if lectura_valida(li) and lectura_valida(lf) and not (0 < lf - li <= (info["capacidad"] or 18) + 3):
            obs.append(f"Diferencia de lecturas {lf - li:.1f} m³ fuera de rango")

        hi, hf = hora_fraccion(c["hora_inicio"]), hora_fraccion(c["hora_fin"])
        if hi is None or hf is None or not (0 < hf - hi <= 4 / 24):
            obs.append(f"Horas {c['hora_inicio']}–{c['hora_fin']} poco probables")
        cloro = c["cloro_inicial"] if c["cloro_inicial"] is not None else c["cloro_final"]
        if cloro is None or not (0.2 <= cloro <= 3):
            obs.append(f"Cloro {cloro} fuera de rango")
        if c["nota"] and re.search(r"dudos|ilegib|no se (lee|distingue)|borros|tachad", c["nota"], re.I):
            obs.append(f"IA: {c['nota']}")
        for o in obs:
            revisar.append({"pagina": int(num), "tipo": "Cabecera", "prioridad": "Alta", "detalle": o})

        viaje = {
            "pagina": int(num), "placa": placa, "viaje": c["n_viaje"] or 0, "localidad": localidad,
            "lectura_inicial": li, "lectura_final": lf, "hora_inicio": hi, "hora_fin": hf, "cloro": cloro,
            "chofer": str(info["chofer"]).strip(), "ayudante": str(info["ayudante"] or "").strip(),
            "beneficiarios": [],
        }

        vistos = set()
        for b in sorted(p["beneficiarios"], key=lambda x: x["n"]):
            if b["n"] in vistos or not (b["nombre"].strip() or b["dni"].strip()):
                continue
            vistos.add(b["n"])
            clave = f"{num}-{b['n']}"
            corr = correcciones.get(clave)
            nombre_hoja = " ".join(norm(b["nombre"]))
            dir_hoja = direccion_limpia(b["direccion"])
            cod_hoja = codigo_limpio(b["codigo_hogar"])
            notas, difs = [], []
            dudoso = not all(b[k] for k in ("nombre_legible", "direccion_legible", "dni_legible", "codigo_legible"))

            if corr:
                # HU-18: la persona manda. Se aplica tal cual a la base.
                dni = dni_clave(corr.get("dni") or "")
                tipo = tipo_original = "existe" if dni in base else "nuevo"
                nombre_hoja = " ".join(norm(corr.get("nombre") or nombre_hoja))
                dir_hoja = direccion_limpia(corr.get("direccion") or dir_hoja)
                cod_hoja = codigo_limpio(corr.get("codigo") or cod_hoja)
                detalle = ""
                notas.append("Corregido por una persona en el panel")
                dudoso = False
            else:
                dni, tipo, detalle = resolver(b, base, indice)
                if detalle:
                    notas.append(detalle)
                if b["nota"] and dudoso:
                    notas.append(f"IA: {b['nota']}")
                tipo_original = tipo
                if tipo in ("nuevo", "ilegible"):
                    dup = posible_duplicado(b, base, indice)
                    if dup:
                        notas.append(f"Posible misma persona que DNI {dup[0]} ({base[dup[0]]['nombre']}, nombre {dup[1]:.0%})")
                if tipo == "ilegible":
                    dni = dni_provisional(base, usados)
                    tipo = "nuevo"
                    nombre_hoja = f"{MARCA} {nombre_hoja} (DNI ILEGIBLE)".replace("  ", " ")
                    notas.insert(0, f"Se asignó DNI provisional {dni}")

            if tipo in ("existe", "corregido"):
                # Regla 2: manda la hoja (o la persona). Con lo leído por la IA solo se
                # aplica a campos legibles; el nombre solo si es claramente otra persona.
                fila = base[dni]
                cambios = {}
                cod_base = str(fila["codigo"] or "").strip()
                if corr:
                    if nombre_hoja and nombre_hoja != fila["nombre"]:
                        cambios["M"] = nombre_hoja
                    if dir_hoja and clave_dir(dir_hoja) != clave_dir(fila["direccion"]):
                        cambios["N"] = dir_hoja
                    if cod_hoja and cod_hoja != cod_base:
                        cambios["O"] = cod_hoja
                else:
                    if nombre_hoja and b["nombre_legible"] and (
                            not fila["nombre"] or parecido_nombre(nombre_hoja, fila["nombre"]) < 0.6):
                        cambios["M"] = nombre_hoja
                    if dir_hoja and b["direccion_legible"] and clave_dir(dir_hoja) != clave_dir(fila["direccion"]):
                        cambios["N"] = dir_hoja
                    un_digito = (len(cod_base) == len(cod_hoja)
                                 and sum(x != y for x, y in zip(cod_base, cod_hoja)) == 1)
                    if un_digito:
                        notas.append(f"Código de hogar: hoja {cod_hoja} vs base {cod_base}; difiere en un dígito, se mantuvo la base")
                    elif cod_hoja.isdigit() and 6 <= len(cod_hoja) <= 9 and b["codigo_legible"] and cod_hoja != cod_base:
                        cambios["O"] = cod_hoja
                    elif not fila["codigo"] and cod_hoja == TRAMITE:
                        cambios["O"] = TRAMITE
                if cambios:
                    cambios_base.setdefault(fila["fila"], {}).update(cambios)
                    for col, v in cambios.items():
                        campo = {"M": "nombre", "N": "direccion", "O": "codigo"}[col]
                        difs.append(({"M": "Nombre", "N": "Dirección", "O": "Código de hogar"}[col], fila[campo], v))
                        fila[campo] = v
                datos = fila
            else:
                if not corr and not b["nombre_legible"] and not nombre_hoja.startswith(MARCA):
                    nombre_hoja = f"{MARCA} {nombre_hoja} (ILEGIBLE)"
                if not corr and dir_hoja and not b["direccion_legible"]:
                    dir_hoja = f"{MARCA} {dir_hoja}"
                datos = {"fila": fila_nueva, "nombre": nombre_hoja, "direccion": dir_hoja or "S/D",
                         "codigo": cod_hoja or TRAMITE}
                nuevos.append((fila_nueva, dni, datos["nombre"], datos["direccion"], datos["codigo"]))
                base[dni] = datos
                fila_nueva += 1
            usados.add(dni)

            for campo, antes, despues in difs:
                diferencias.append({"pagina": int(num), "n": b["n"], "dni": dni, "fila": datos["fila"],
                                    "campo": campo, "antes": antes, "despues": despues,
                                    "origen": "persona" if corr else "IA"})
            if not corr and (tipo != "existe" or dudoso or detalle):
                texto = " | ".join(notas)
                revisar.append({"pagina": int(num), "n": b["n"], "clave": clave,
                                "tipo": f"Beneficiario {b['n']} ({tipo})",
                                "prioridad": prioridad(tipo_original, texto, dudoso),
                                "detalle": f"{b['nombre']} / DNI hoja {b['dni']} → {dni}. {texto}"})
            viaje["beneficiarios"].append({
                "clave": clave, "n": b["n"], "tipo": tipo, "dni": dni, "nombre": datos["nombre"],
                "direccion": datos["direccion"], "codigo": str(datos["codigo"] or ""),
                "hoja": b, "notas": notas, "origen": "persona" if corr else "IA",
            })
        viajes.append(viaje)

    # Orden de registro como lo haría una persona con la macro: placa, viaje, beneficiario.
    registro = []
    for v in sorted(viajes, key=lambda v: (v["placa"], v["viaje"], v["pagina"])):
        for b in v["beneficiarios"]:
            fila = {k: val for k, val in v.items() if k != "beneficiarios"}
            registro.append({**fila, **b, "fecha_serial": serial})

    tipos = {}
    for r in registro:
        tipos[r["tipo"]] = tipos.get(r["tipo"], 0) + 1
    resumen = {
        "fecha": fecha, "hojas": len(viajes), "beneficiarios": len(registro),
        "existentes": tipos.get("existe", 0), "corregidos": tipos.get("corregido", 0),
        "nuevos": tipos.get("nuevo", 0), "base_corregida": len(cambios_base),
        "datos_cambiados": len(diferencias), "para_revisar": len(revisar),
        "prioridad": {n: sum(r["prioridad"] == n for r in revisar) for n in ("Alta", "Media", "Baja")},
        "corregidos_por_persona": sum(r["origen"] == "persona" for r in registro),
    }
    return {
        "resumen": resumen, "registro": registro, "revisar": revisar, "diferencias": diferencias,
        "mapeo": mapeo, "cambios_base": {str(k): v for k, v in cambios_base.items()},
        "nuevos": nuevos, "fila_nueva": fila_nueva, "estilos_base": estilos_base,
    }


def escribir(plantilla, analisis, salida, revision):
    """Escribe el .xlsm y el reporte de revisión a partir de un análisis."""
    registro = analisis["registro"]
    nuevos = [tuple(n) for n in analisis["nuevos"]]
    cambios_base = {int(k): v for k, v in analisis["cambios_base"].items()}
    z = zipfile.ZipFile(plantilla)

    # Cada registro entra en la fila 23: el último registrado queda arriba.
    filas = [fila_item(FILA_TABLA + i, reg) for i, reg in enumerate(reversed(registro))]
    item_xml = z.read(HOJA_ITEM).decode("utf-8")
    ultima_item = int(re.search(r'<dimension ref="B2:U(\d+)"/>', item_xml).group(1))
    item_xml = actualizar_item(item_xml, filas, ultima_item)
    nueva_ultima = ultima_item + len(filas)

    tabla = z.read(TABLA).decode("utf-8").replace(f"E22:U{ultima_item}", f"E22:U{nueva_ultima}")
    wbxml = z.read("xl/workbook.xml").decode("utf-8")
    wbxml = wbxml.replace(f"'ITEM 10'!$E$22:$U${ultima_item}", f"'ITEM 10'!$E$22:$U${nueva_ultima}")
    if "fullCalcOnLoad" not in wbxml:
        wbxml = re.sub(r"<calcPr ", '<calcPr fullCalcOnLoad="1" ', wbxml, count=1)
    if nuevos:
        ultima_base = analisis["fila_nueva"] - 1
        wbxml = re.sub(r"('BASE MATRIZ'!\$L\$16:\$O\$)(\d+)",
                       lambda m: m.group(1) + str(max(int(m.group(2)), ultima_base)), wbxml)

    base_xml = z.read(HOJA_BASE).decode("utf-8")
    base_xml = actualizar_base(base_xml, cambios_base, nuevos, analisis["estilos_base"])
    escribir_xlsm(plantilla, salida, {
        HOJA_ITEM: item_xml.encode("utf-8"),
        HOJA_BASE: base_xml.encode("utf-8"),
        TABLA: tabla.encode("utf-8"),
        "xl/workbook.xml": wbxml.encode("utf-8"),
    })

    # ---- Reporte de revisión (HU-18) ----
    r = analisis["resumen"]
    rep = openpyxl.Workbook()
    hoja = rep.active
    hoja.title = "Resumen"
    for fila in (
        ("Fecha registrada", date.fromisoformat(r["fecha"]).strftime("%d/%m/%Y")),
        ("Hojas procesadas", r["hojas"]),
        ("Beneficiarios registrados", r["beneficiarios"]),
        ("DNI encontrados en la base", r["existentes"]),
        ("DNI corregidos con la base (error de lectura)", r["corregidos"]),
        ("Beneficiarios nuevos agregados a la base", r["nuevos"]),
        ("Beneficiarios de la base corregidos según la hoja (regla 2)", r["base_corregida"]),
        ("Datos cambiados en la base", r["datos_cambiados"]),
        ("Corregidos por una persona en el panel", r["corregidos_por_persona"]),
        ("Puntos para revisión humana", r["para_revisar"]),
        *((f"  · prioridad {n}", r["prioridad"][n]) for n in ("Alta", "Media", "Baja")),
    ):
        hoja.append(fila)
    h2 = rep.create_sheet("Para revisar")
    h2.append(["Prioridad", "Página PDF", "Tipo", "Detalle"])
    rango = {"Alta": 0, "Media": 1, "Baja": 2}
    for x in sorted(analisis["revisar"], key=lambda x: (rango[x["prioridad"]], x["pagina"])):
        h2.append([x["prioridad"], x["pagina"], x["tipo"], x["detalle"]])
    h4 = rep.create_sheet("Cambios en la base")
    h4.append(["Página PDF", "N°", "DNI", "Fila BASE MATRIZ", "Campo", "Antes (base)", "Ahora", "Lo decidió"])
    for d in analisis["diferencias"]:
        h4.append([d["pagina"], d["n"], d["dni"], d["fila"], d["campo"], d["antes"], d["despues"], d["origen"]])
    h3 = rep.create_sheet("Registrados")
    h3.append(["Página", "Placa", "Viaje", "Localidad", "N°", "Resultado", "DNI", "Nombre", "Dirección", "Código",
               "Dato puesto por", "Nombre leído (IA)", "DNI leído (IA)", "Código leído (IA)"])
    for x in registro:
        h3.append([x["pagina"], x["placa"], x["viaje"], x["localidad"], x["n"], x["tipo"], x["dni"], x["nombre"],
                   x["direccion"], x["codigo"], x["origen"], x["hoja"]["nombre"], x["hoja"]["dni"],
                   x["hoja"]["codigo_hogar"]])
    for h in (hoja, h2, h3, h4):
        for col in h.columns:
            h.column_dimensions[col[0].column_letter].width = min(70, max(10, *(len(str(c.value or "")) for c in col)) + 2)
    rep.save(revision)


def main():
    if len(sys.argv) != 6:
        sys.exit(__doc__)
    plantilla, extraccion, fecha, salida, revision = sys.argv[1:]
    paginas = json.loads(Path(extraccion).read_text(encoding="utf-8"))
    analisis = analizar(plantilla, paginas, fecha)
    escribir(plantilla, analisis, salida, revision)
    for k, v in analisis["resumen"].items():
        print(f"{k}: {v}")
    print(f"\nPlantilla llena: {salida}\nReporte de revisión: {revision}")


if __name__ == "__main__":
    main()