# -*- coding: utf-8 -*-
"""
Genera los diagramas BPMN de ControlTSR (uno por proceso, asociado a su pantalla):
  - .bpmn  -> BPMN 2.0 XML con layout (DI). Se IMPORTA en Bizagi Modeler.
  - .png   -> vista previa para pegar en el informe.
"""
import os, math
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))

# ---------- layout ----------
COLW, ROWH, OX, OY = 230, 150, 80, 140
SIZ = {"startEvent": (44, 44), "endEvent": (44, 44),
       "exclusiveGateway": (56, 56), "parallelGateway": (56, 56),
       "task": (160, 76), "userTask": (160, 76), "serviceTask": (160, 76)}

def center(col, row): return (OX + col * COLW, OY + row * ROWH)
def bounds(col, row, t):
    cx, cy = center(col, row); w, h = SIZ[t]
    return (cx - w / 2, cy - h / 2, w, h)

# ---------- procesos (nodo: id, tipo, nombre, col, row) ----------
DIAGRAMS = [
 {"id": "01_autenticacion", "rf": "RF-01",
  "title": "Proceso de Autenticacion (Login + OTP)",
  "pantalla": "login_screen.dart  +  otp_screen.dart",
  "nodes": [
    ("ini", "startEvent", "Chofer abre\nla app", 0, 1),
    ("u1", "userTask", "Ingresar placa y rol\n[Pantalla Login]", 1, 1),
    ("s1", "serviceTask", "Solicitar OTP\n(/api/auth/solicitar-otp)", 2, 1),
    ("s2", "serviceTask", "Enviar codigo por\nWhatsApp (n8n)", 3, 1),
    ("u2", "userTask", "Ingresar codigo OTP\n[Pantalla OTP]", 4, 1),
    ("g1", "exclusiveGateway", "Codigo\nvalido?", 5, 1),
    ("s3", "serviceTask", "Emitir sesion (JWT)\ny crear sesion", 6, 0),
    ("e1", "endEvent", "Sesion iniciada\n-> Inicio", 7, 0),
    ("e2", "endEvent", "Codigo incorrecto\n(reintentar / bloqueo)", 6, 2),
  ], "flows": [
    ("ini", "u1", ""), ("u1", "s1", ""), ("s1", "s2", ""), ("s2", "u2", ""),
    ("u2", "g1", ""), ("g1", "s3", "Si"), ("s3", "e1", ""), ("g1", "e2", "No"),
  ]},

 {"id": "02_registro_viaje", "rf": "RF-03 / RF-09",
  "title": "Proceso de Registro de Viaje",
  "pantalla": "home_screen.dart  ->  nuevo_viaje_screen.dart",
  "nodes": [
    ("ini", "startEvent", "Chofer en\nInicio", 0, 1),
    ("g0", "exclusiveGateway", "Viaje en\ncurso?", 1, 1),
    ("uc", "userTask", "Continuar viaje en curso\n[Banner Inicio]", 1, 0),
    ("ec", "endEvent", "Va a\nEn ruta", 1, -1) if False else ("ec", "endEvent", "Va a En ruta", 2, 0),
    ("u1", "userTask", "Seleccionar destino\n[Nuevo Viaje]", 2, 1),
    ("s1", "serviceTask", "Validar cisterna activa\ny limite 10/dia", 3, 1),
    ("g1", "exclusiveGateway", "Es\nvalido?", 4, 1),
    ("ee", "endEvent", "Mostrar\nerror", 4, 0),
    ("s2", "serviceTask", "Crear viaje\n(correlativo diario)", 5, 1),
    ("e1", "endEvent", "Viaje iniciado\n-> En ruta", 6, 1),
  ], "flows": [
    ("ini", "g0", ""), ("g0", "uc", "Si"), ("uc", "ec", ""),
    ("g0", "u1", "No"), ("u1", "s1", ""), ("s1", "g1", ""),
    ("g1", "ee", "No"), ("g1", "s2", "Si"), ("s2", "e1", ""),
  ]},

 {"id": "03_en_ruta_evidencias", "rf": "RF-04 / RF-10",
  "title": "Proceso En Ruta y Captura de Evidencias",
  "pantalla": "en_ruta_screen.dart",
  "nodes": [
    ("ini", "startEvent", "Viaje\nen curso", 0, 1),
    ("sg", "serviceTask", "Rastrear GPS en vivo\n(mapa OSM)", 1, 1),
    ("u1", "userTask", "Capturar foto de llenado *\n[En Ruta]", 2, 1),
    ("s1", "serviceTask", "Subir foto + GPS\n(estampar metadatos)", 3, 1),
    ("u2", "userTask", "Capturar foto de\nconformidad (opcional)", 4, 1),
    ("g1", "exclusiveGateway", "Hay\nconformidad?", 5, 1),
    ("u3", "userTask", "Ingresar justificacion\n(motivo obligatorio)", 5, 0),
    ("s2", "serviceTask", "Finalizar viaje\n(/finalizar)", 6, 1),
    ("e1", "endEvent", "Viaje\ncompletado", 7, 1),
  ], "flows": [
    ("ini", "sg", ""), ("sg", "u1", ""), ("u1", "s1", ""), ("s1", "u2", ""),
    ("u2", "g1", ""), ("g1", "s2", "Si"), ("g1", "u3", "No"), ("u3", "s2", ""),
    ("s2", "e1", ""),
  ]},

 {"id": "04_reporte_ppt", "rf": "RF-08",
  "title": "Proceso de Generacion Automatica del Reporte PPT",
  "pantalla": "Backend + n8n + reportes (Pillow)  ->  panel placa/[placa]",
  "nodes": [
    ("ini", "startEvent", "Viaje\ncompletado", 0, 1),
    ("s1", "serviceTask", "Backend notifica a n8n\n(webhook)", 1, 1),
    ("s2", "serviceTask", "n8n descarga fotos\n(Supabase Storage)", 2, 1),
    ("s3", "serviceTask", "Pillow estampa\nmetadatos GPS", 3, 1),
    ("s4", "serviceTask", "Insertar slide en PPT\n(4 fotos/slide, por item)", 4, 1),
    ("s5", "serviceTask", "Guardar PPT\nacumulativo (Storage)", 5, 1),
    ("e1", "endEvent", "Reporte disponible\n[Panel: Placa]", 6, 1),
  ], "flows": [
    ("ini", "s1", ""), ("s1", "s2", ""), ("s2", "s3", ""), ("s3", "s4", ""),
    ("s4", "s5", ""), ("s5", "e1", ""),
  ]},

 {"id": "05_panel_admin", "rf": "RF-10",
  "title": "Proceso de Monitoreo del Panel Administrativo",
  "pantalla": "Panel web: mapa / viajes / placa[placa]",
  "nodes": [
    ("ini", "startEvent", "Jefa de\nOficina", 0, 1),
    ("u1", "userTask", "Iniciar sesion admin\n[Login Panel]", 1, 1),
    ("g1", "exclusiveGateway", "Que desea\nconsultar?", 2, 1),
    ("t1", "userTask", "Ver mapa en vivo\n[Mapa]", 3, 0),
    ("t2", "userTask", "Ver viajes y evidencias\n[Viajes / Placa]", 3, 1),
    ("t3", "userTask", "Descargar PPT del item\n[Placa]", 3, 2),
    ("e1", "endEvent", "Supervision\nrealizada", 4, 1),
  ], "flows": [
    ("ini", "u1", ""), ("u1", "g1", ""),
    ("g1", "t1", "Mapa"), ("g1", "t2", "Viajes"), ("g1", "t3", "Reporte"),
    ("t1", "e1", ""), ("t2", "e1", ""), ("t3", "e1", ""),
  ]},

 {"id": "06_historial", "rf": "RF-06",
  "title": "Proceso de Consulta de Historial",
  "pantalla": "historial_screen.dart",
  "nodes": [
    ("ini", "startEvent", "Abrir\nHistorial", 0, 1),
    ("u1", "userTask", "Elegir filtro\n(Hoy/Semana/Mes/Todos)\n[Historial]", 1, 1),
    ("s1", "serviceTask", "Consultar viajes\nfiltrados (/api/viajes)", 2, 1),
    ("u2", "userTask", "Revisar lista de viajes\ny evidencias", 3, 1),
    ("e1", "endEvent", "Fin de\nconsulta", 4, 1),
  ], "flows": [
    ("ini", "u1", ""), ("u1", "s1", ""), ("s1", "u2", ""), ("u2", "e1", ""),
  ]},

 {"id": "07_sincronizacion_offline", "rf": "RF-05",
  "title": "Proceso de Sincronizacion Offline",
  "pantalla": "en_ruta_screen.dart (sin conexion)",
  "nodes": [
    ("ini", "startEvent", "Operacion sin\nconexion", 0, 1),
    ("s1", "serviceTask", "Guardar en cola\nlocal (Hive)", 1, 1),
    ("g1", "exclusiveGateway", "Volvio el\ninternet?", 2, 1),
    ("w1", "userTask", "Esperar / seguir\noperando offline", 2, 0),
    ("s2", "serviceTask", "Reenviar operaciones\nal backend", 3, 1),
    ("e1", "endEvent", "Datos\nsincronizados", 4, 1),
  ], "flows": [
    ("ini", "s1", ""), ("s1", "g1", ""), ("g1", "w1", "No"), ("w1", "g1", ""),
    ("g1", "s2", "Si"), ("s2", "e1", ""),
  ]},
]

# ============================ BPMN 2.0 XML ============================
TAG = {"task": "task", "userTask": "userTask", "serviceTask": "serviceTask",
       "startEvent": "startEvent", "endEvent": "endEvent",
       "exclusiveGateway": "exclusiveGateway", "parallelGateway": "parallelGateway"}

def esc(s): return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("\n", " ")

def anchors(sb, tb):
    sx, sy, sw, sh = sb; tx, ty, tw, th = tb
    scx, scy, tcx, tcy = sx + sw/2, sy + sh/2, tx + tw/2, ty + th/2
    dx, dy = tcx - scx, tcy - scy
    if abs(dx) >= abs(dy):
        sp = (sx + sw, scy) if dx > 0 else (sx, scy)
        tp = (tx, tcy) if dx > 0 else (tx + tw, tcy)
        if abs(scy - tcy) > 4:
            mx = (sp[0] + tp[0]) / 2
            return [sp, (mx, sp[1]), (mx, tp[1]), tp]
        return [sp, tp]
    else:
        sp = (scx, sy + sh) if dy > 0 else (scx, sy)
        tp = (tcx, ty) if dy > 0 else (tcx, ty + th)
        if abs(scx - tcx) > 4:
            my = (sp[1] + tp[1]) / 2
            return [sp, (sp[0], my), (tp[0], my), tp]
        return [sp, tp]

def make_bpmn(d):
    nb = {n[0]: bounds(n[3], n[4], n[1]) for n in d["nodes"]}
    inc = {n[0]: [] for n in d["nodes"]}; out = {n[0]: [] for n in d["nodes"]}
    for i, (s, t, lbl) in enumerate(d["flows"]):
        out[s].append(f"f_{i}"); inc[t].append(f"f_{i}")
    P = f'P_{d["id"]}'
    x = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"'
         ' xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"'
         ' xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"'
         ' xmlns:di="http://www.omg.org/spec/DD/20100524/DI"'
         f' id="Def_{d["id"]}" targetNamespace="http://bizagi.com/bpmn">',
         f'  <bpmn:process id="{P}" name="{esc(d["title"])}" isExecutable="false">']
    for nid, typ, name, c, r in d["nodes"]:
        tag = TAG[typ]
        x.append(f'    <bpmn:{tag} id="{nid}" name="{esc(name)}">')
        for fi in inc[nid]: x.append(f'      <bpmn:incoming>{fi}</bpmn:incoming>')
        for fo in out[nid]: x.append(f'      <bpmn:outgoing>{fo}</bpmn:outgoing>')
        x.append(f'    </bpmn:{tag}>')
    for i, (s, t, lbl) in enumerate(d["flows"]):
        nm = f' name="{esc(lbl)}"' if lbl else ''
        x.append(f'    <bpmn:sequenceFlow id="f_{i}"{nm} sourceRef="{s}" targetRef="{t}" />')
    x.append('  </bpmn:process>')
    # DI
    x.append(f'  <bpmndi:BPMNDiagram id="Di_{d["id"]}">')
    x.append(f'    <bpmndi:BPMNPlane id="Pl_{d["id"]}" bpmnElement="{P}">')
    for nid, typ, name, c, r in d["nodes"]:
        bx, by, bw, bh = nb[nid]
        x.append(f'      <bpmndi:BPMNShape id="{nid}_di" bpmnElement="{nid}">')
        x.append(f'        <dc:Bounds x="{bx:.0f}" y="{by:.0f}" width="{bw:.0f}" height="{bh:.0f}" />')
        x.append('      </bpmndi:BPMNShape>')
    for i, (s, t, lbl) in enumerate(d["flows"]):
        wps = anchors(nb[s], nb[t])
        x.append(f'      <bpmndi:BPMNEdge id="f_{i}_di" bpmnElement="f_{i}">')
        for (px, py) in wps:
            x.append(f'        <di:waypoint x="{px:.0f}" y="{py:.0f}" />')
        x.append('      </bpmndi:BPMNEdge>')
    x.append('    </bpmndi:BPMNPlane>')
    x.append('  </bpmndi:BPMNDiagram>')
    x.append('</bpmn:definitions>')
    return "\n".join(x)

# ============================ PNG ============================
def font(sz, bold=False):
    p = "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"
    try: return ImageFont.truetype(p, sz)
    except Exception: return ImageFont.load_default()

F = font(13); FB = font(15, True); FT = font(20, True); FL = font(12, True)
COL = {"userTask": ("#E8F0FE", "#3B5BDB"), "serviceTask": ("#EEF2F6", "#5B6B85"),
       "task": ("#FFFFFF", "#5B6B85")}

def wrap(draw, text, fnt, maxw):
    lines = []
    for raw in text.split("\n"):
        words, cur = raw.split(" "), ""
        for w in words:
            test = (cur + " " + w).strip()
            if draw.textlength(test, font=fnt) <= maxw: cur = test
            else:
                if cur: lines.append(cur)
                cur = w
        lines.append(cur)
    return lines

def draw_text(draw, cx, cy, text, fnt, maxw, fill="#1F2937"):
    lines = wrap(draw, text, fnt, maxw)
    lh = (fnt.getbbox("Ag")[3] - fnt.getbbox("Ag")[1]) + 4
    ty = cy - len(lines) * lh / 2
    for ln in lines:
        w = draw.textlength(ln, font=fnt)
        draw.text((cx - w / 2, ty), ln, font=fnt, fill=fill); ty += lh

def arrow(draw, p0, p1, color="#566074"):
    draw.line([p0, p1], fill=color, width=2)
    ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0]); s = 9
    a = (p1[0] - s * math.cos(ang - 0.5), p1[1] - s * math.sin(ang - 0.5))
    b = (p1[0] - s * math.cos(ang + 0.5), p1[1] - s * math.sin(ang + 0.5))
    draw.polygon([p1, a, b], fill=color)

def make_png(d, path):
    nb = {n[0]: bounds(n[3], n[4], n[1]) for n in d["nodes"]}
    typ = {n[0]: n[1] for n in d["nodes"]}; nm = {n[0]: n[2] for n in d["nodes"]}
    maxx = max(b[0] + b[2] for b in nb.values()); maxy = max(b[1] + b[3] for b in nb.values())
    miny = min(b[1] for b in nb.values())
    W, H = int(maxx + 90), int(maxy + 70)
    img = Image.new("RGB", (W, H), "#FFFFFF"); dr = ImageDraw.Draw(img)
    # titulo + pantalla
    dr.text((30, 18), d["title"], font=FT, fill="#1B2A4A")
    dr.text((30, 46), f'{d["rf"]}   |   Pantalla asociada:  {d["pantalla"]}', font=FL, fill="#F26522")
    dr.line([(30, 70), (W - 30, 70)], fill="#E5E7EB", width=1)
    # flechas primero
    for (s, t, lbl) in d["flows"]:
        wps = anchors(nb[s], nb[t])
        for i in range(len(wps) - 2): dr.line([wps[i], wps[i + 1]], fill="#566074", width=2)
        arrow(dr, wps[-2], wps[-1])
        if lbl:
            mx = (wps[0][0] + wps[-1][0]) / 2; my = (wps[0][1] + wps[-1][1]) / 2
            tw = dr.textlength(lbl, font=FL)
            dr.rectangle([mx - tw/2 - 3, my - 9, mx + tw/2 + 3, my + 9], fill="#FFFFFF")
            dr.text((mx - tw/2, my - 7), lbl, font=FL, fill="#C2410C")
    # nodos encima
    for nid in nb:
        bx, by, bw, bh = nb[nid]; t = typ[nid]; cx, cy = bx + bw/2, by + bh/2
        if t in ("startEvent", "endEvent"):
            wcol = "#16A34A" if t == "startEvent" else "#DC2626"
            wd = 3 if t == "startEvent" else 5
            dr.ellipse([bx, by, bx+bw, by+bh], fill="#FFFFFF", outline=wcol, width=wd)
            draw_text(dr, cx, by + bh + 16, nm[nid], F, 150)
        elif t in ("exclusiveGateway", "parallelGateway"):
            pts = [(cx, by), (bx+bw, cy), (cx, by+bh), (bx, cy)]
            dr.polygon(pts, fill="#FEF3C7", outline="#D97706"); dr.line([pts[0],pts[2]],fill="#D97706",width=0)
            sym = "X" if t == "exclusiveGateway" else "+"
            sw = dr.textlength(sym, font=FB)
            dr.text((cx - sw/2, cy - 9), sym, font=FB, fill="#B45309")
            draw_text(dr, cx, by - 16, nm[nid], FL, 150)
        else:
            fill, border = COL.get(t, COL["task"])
            dr.rounded_rectangle([bx, by, bx+bw, by+bh], radius=10, fill=fill, outline=border, width=2)
            dr.rectangle([bx, by, bx+6, by+bh], fill=border)
            tag = {"userTask": "USUARIO", "serviceTask": "SISTEMA"}.get(t, "")
            if tag: dr.text((bx + 12, by + 5), tag, font=font(9, True), fill=border)
            draw_text(dr, cx + 3, cy + 4, nm[nid], F, bw - 22)
    img.save(path)

# ============================ run ============================
readme = ["# Diagramas BPMN — ControlTSR (Bizagi)\n",
          "Cada diagrama representa un **proceso** del sistema y está asociado a la **pantalla** que lo ejecuta.\n",
          "## Cómo importar en Bizagi Modeler",
          "1. Abre **Bizagi Modeler**.",
          "2. Menú **Archivo → Importar** (o *File → Import*) → elige **BPMN 2.0 XML**.",
          "3. Selecciona el archivo `.bpmn` del proceso. Se cargará con su diagrama.",
          "4. Si tu versión no importa BPMN 2.0, usa los **`.png`** (ya listos para el informe).\n",
          "## Mapeo proceso ↔ pantalla\n",
          "| # | Proceso (RF) | Archivo | Pantalla asociada |",
          "|---|---|---|---|"]
for i, d in enumerate(DIAGRAMS, 1):
    bpmn = make_bpmn(d)
    with open(os.path.join(OUT, d["id"] + ".bpmn"), "w", encoding="utf-8") as f: f.write(bpmn)
    make_png(d, os.path.join(OUT, d["id"] + ".png"))
    readme.append(f'| {i} | {d["rf"]} — {d["title"]} | `{d["id"]}.bpmn` / `.png` | `{d["pantalla"]}` |')
    print("OK:", d["id"])
with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as f: f.write("\n".join(readme))
print("\nTotal:", len(DIAGRAMS), "diagramas (.bpmn + .png) en", OUT)
