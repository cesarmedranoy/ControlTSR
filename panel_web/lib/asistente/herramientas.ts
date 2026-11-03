import { supabaseAdmin } from "../supabase";
import { buscarViajes, tieneFoto } from "../viajes-filtro";
import { listarReportes } from "../reportes";
import { aFecha } from "../fechas";

/**
 * Consultas que el asistente puede pedir al responder preguntas sobre datos
 * (HU-20). Todas son de SOLO LECTURA: el asistente nunca modifica nada.
 */

const ZONA = "America/Lima";
const hoyLima = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
const hora = (iso: string | null) =>
  iso ? aFecha(iso).toLocaleTimeString("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }) : null;

type Args = Record<string, unknown>;
const texto = (a: Args, k: string) => (typeof a[k] === "string" && a[k] ? String(a[k]) : undefined);

export const DEFINICIONES = [
  {
    type: "function",
    function: {
      name: "resumen_dia",
      description:
        "Números de un día: viajes registrados, completados, en curso, cancelados, cisternas que trabajaron y unidades operativas que no salieron.",
      parameters: {
        type: "object",
        properties: { fecha: { type: "string", description: "YYYY-MM-DD. Por defecto hoy (hora de Lima)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "buscar_viajes",
      description:
        "Busca viajes con filtros y devuelve totales por estado y hasta 25 viajes (más recientes primero).",
      parameters: {
        type: "object",
        properties: {
          placa: { type: "string", description: "Placa, ej. B2V826" },
          desde: { type: "string", description: "Fecha inicial YYYY-MM-DD" },
          hasta: { type: "string", description: "Fecha final YYYY-MM-DD" },
          estado: { type: "string", enum: ["en_curso", "completado", "cancelado"] },
          item: { type: "string", enum: ["9", "10"] },
          evidencias: { type: "string", enum: ["completas", "incompletas"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "estado_flota",
      description:
        "Cisternas con su ítem, estado (operativa/mantenimiento), si están activas, su chofer y ayudante, y si cada uno tiene sesión abierta.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "reportes_sedapal",
      description: "Reportes por placa y contrato: páginas, pendientes y si están listos para SEDAPAL.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "contratos_y_destinos",
      description: "Contratos (número, ítem, vigencia, si está vigente) y destinos activos por ítem.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "auditoria_reciente",
      description: "Últimos eventos registrados (inicios de sesión, viajes, fotos, cambios del panel).",
      parameters: {
        type: "object",
        properties: {
          placa: { type: "string" },
          evento: { type: "string", description: "Código de evento, ej. viaje_iniciado, login, foto_subida" },
          limite: { type: "number", description: "Máximo 30" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "analisis_temprano",
      description:
        "Análisis del día para empezar la jornada: comparación con ayer y con el promedio de 7 días, alertas (viajes en curso hace muchas horas, viajes sin evidencias, unidades sin salir, reportes con pendientes, hojas de conformidad sin revisar, sesiones por vencer).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "conformidades",
      description:
        "Lotes de hojas de conformidad leídas con IA. Sin lote_id: lista de lotes con su estado y resumen. Con lote_id: estadísticas del lote y qué hojas (páginas) están mal y por qué.",
      parameters: {
        type: "object",
        properties: { lote_id: { type: "string", description: "Id del lote, ej. 20261103-070642-b869b8" } },
      },
    },
  },
] as const;

async function resumenDia(a: Args) {
  const fecha = texto(a, "fecha") ?? hoyLima();
  const db = supabaseAdmin();
  const [{ data: viajes }, { data: cisternas }] = await Promise.all([
    db.from("viajes").select("placa, estado").eq("fecha", fecha),
    db.from("cisternas").select("placa, estado, activo"),
  ]);
  const vs = viajes ?? [];
  const placas = new Set(vs.map((v) => v.placa));
  const operativas = (cisternas ?? []).filter((c) => c.activo && c.estado === "operativa");
  return {
    fecha,
    viajes: vs.length,
    completados: vs.filter((v) => v.estado === "completado").length,
    en_curso: vs.filter((v) => v.estado === "en_curso").length,
    cancelados: vs.filter((v) => v.estado === "cancelado").length,
    cisternas_trabajando: [...placas],
    no_salieron: operativas.filter((c) => !placas.has(c.placa)).map((c) => c.placa),
  };
}

async function buscar(a: Args) {
  const viajes = await buscarViajes({
    placa: texto(a, "placa"),
    desde: texto(a, "desde"),
    hasta: texto(a, "hasta"),
    estado: texto(a, "estado"),
    item: texto(a, "item"),
    evidencias: texto(a, "evidencias"),
  });
  return {
    total: viajes.length,
    completados: viajes.filter((v) => v.estado === "completado").length,
    en_curso: viajes.filter((v) => v.estado === "en_curso").length,
    cancelados: viajes.filter((v) => v.estado === "cancelado").length,
    viajes: viajes.slice(0, 25).map((v) => ({
      placa: v.placa,
      numero: v.numero_viaje,
      fecha: v.fecha,
      inicio: hora(v.inicio_at),
      fin: hora(v.fin_at),
      destino: v.destino?.nombre ?? null,
      estado: v.estado,
      foto_llenado: tieneFoto(v.foto_llenado_url),
      foto_conformidad: tieneFoto(v.foto_conformidad_url),
      justificacion: v.justificacion,
    })),
  };
}

async function estadoFlota() {
  const db = supabaseAdmin();
  const [{ data: cisternas }, { data: personal }, { data: sesiones }] = await Promise.all([
    db.from("cisternas").select("placa, item, capacidad_litros, estado, activo").order("placa"),
    db.from("personal").select("placa, rol, nombre, activo"),
    db.from("sesiones_activas").select("placa, rol, expira_at"),
  ]);
  const ahora = Date.now();
  const conectado = (placa: string, rol: string) =>
    (sesiones ?? []).some(
      (s) => s.placa === placa && s.rol === rol && (!s.expira_at || aFecha(s.expira_at).getTime() > ahora)
    );
  return (cisternas ?? []).map((c) => ({
    ...c,
    tripulacion: (personal ?? [])
      .filter((p) => p.placa === c.placa)
      .map((p) => ({ rol: p.rol, nombre: p.nombre, habilitado: p.activo, conectado: conectado(c.placa, p.rol) })),
  }));
}

async function reportes() {
  const { reportes: rs } = await listarReportes();
  return rs.map((r) => ({
    placa: r.placa,
    contrato: r.contrato.numero,
    item: r.contrato.item,
    vigente: r.contrato.activo,
    paginas: r.paginas,
    pendientes: r.pendientes,
    listo_para_sedapal: !!r.listoAt,
  }));
}

async function contratosYDestinos() {
  const db = supabaseAdmin();
  const [{ data: contratos }, { data: destinos }] = await Promise.all([
    db.from("contratos").select("numero, item, zona, fecha_inicio, fecha_fin, activo"),
    db.from("destinos").select("nombre, item, distrito").eq("activo", true).order("item"),
  ]);
  return { contratos, destinos_activos: destinos };
}

async function auditoria(a: Args) {
  const limite = Math.min(30, Math.max(1, Number(a.limite) || 15));
  let q = supabaseAdmin()
    .from("auditoria")
    .select("evento, placa, rol, registrado_at")
    .order("registrado_at", { ascending: false })
    .limit(limite);
  const placa = texto(a, "placa");
  const evento = texto(a, "evento");
  if (placa) q = q.eq("placa", placa.toUpperCase());
  if (evento) q = q.eq("evento", evento);
  const { data } = await q;
  return data ?? [];
}

const restarDias = (fecha: string, n: number) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

async function servicioConformidades(ruta: string) {
  const base = process.env.REPORTES_URL || "http://localhost:8000";
  const r = await fetch(`${base}/conformidades/${ruta}`, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!r.ok) throw new Error(`El servicio de conformidades respondió ${r.status}`);
  return r.json();
}

type LoteResumen = {
  id: string;
  fecha: string;
  estado: string;
  creado_at: string;
  archivos: string[];
  resumen?: { beneficiarios: number; hojas: number; para_revisar: number; prioridad: Record<string, number> };
};

async function analisisTemprano() {
  const hoy = hoyLima();
  const ayer = restarDias(hoy, 1);
  const db = supabaseAdmin();
  const [{ data: semana }, { data: cisternas }, { data: sesiones }] = await Promise.all([
    db.from("viajes")
      .select("placa, fecha, estado, inicio_at, numero_viaje, foto_llenado_url, foto_conformidad_url, justificacion")
      .gte("fecha", restarDias(hoy, 7)),
    db.from("cisternas").select("placa, estado, activo"),
    db.from("sesiones_activas").select("placa, rol, expira_at"),
  ]);
  const vs = semana ?? [];
  const delDia = (f: string) => vs.filter((v) => v.fecha === f && v.estado !== "cancelado");
  const previos = Array.from({ length: 7 }, (_, i) => delDia(restarDias(hoy, i + 1)).length);
  const ahora = Date.now();
  const enCursoLargo = vs
    .filter((v) => v.estado === "en_curso" && v.inicio_at && ahora - aFecha(v.inicio_at).getTime() > 4 * 3600_000)
    .map((v) => ({ placa: v.placa, viaje: v.numero_viaje, desde: `${v.fecha} ${hora(v.inicio_at)}` }));
  const sinEvidencia = vs
    .filter((v) => v.estado === "completado" && (v.fecha === hoy || v.fecha === ayer))
    .filter((v) => !tieneFoto(v.foto_llenado_url) || (!tieneFoto(v.foto_conformidad_url) && !v.justificacion))
    .map((v) => ({ placa: v.placa, fecha: v.fecha, viaje: v.numero_viaje }));
  const placasHoy = new Set(delDia(hoy).map((v) => v.placa));
  const operativas = (cisternas ?? []).filter((c) => c.activo && c.estado === "operativa");

  let reportesPendientes: { placa: string; contrato: string; pendientes: number }[] = [];
  try {
    const { reportes: rs } = await listarReportes();
    reportesPendientes = rs
      .filter((r) => r.contrato.activo && r.pendientes > 0)
      .map((r) => ({ placa: r.placa, contrato: r.contrato.numero, pendientes: r.pendientes }));
  } catch {}

  let conformidadesSinRevisar: { lote: string; fecha: string; por_revisar_alta: number }[] | string = [];
  try {
    const lotes = (await servicioConformidades("lotes")) as LoteResumen[];
    conformidadesSinRevisar = lotes
      .filter((l) => l.estado === "listo")
      .map((l) => ({ lote: l.id, fecha: l.fecha, por_revisar_alta: l.resumen?.prioridad?.Alta ?? 0 }));
  } catch {
    conformidadesSinRevisar = "servicio de conformidades no disponible";
  }

  const porVencer = (sesiones ?? []).filter(
    (s) => s.expira_at && aFecha(s.expira_at).getTime() - ahora < 2 * 86400_000
  );

  return {
    hoy,
    viajes_hoy: delDia(hoy).length,
    viajes_ayer: delDia(ayer).length,
    promedio_7_dias: Math.round((previos.reduce((a, b) => a + b, 0) / 7) * 10) / 10,
    en_curso_ahora: vs.filter((v) => v.estado === "en_curso").length,
    alertas: {
      viajes_en_curso_mas_de_4h: enCursoLargo,
      viajes_sin_evidencias_hoy_o_ayer: sinEvidencia,
      unidades_operativas_sin_salir_hoy: operativas.filter((c) => !placasHoy.has(c.placa)).map((c) => c.placa),
      unidades_en_mantenimiento: (cisternas ?? []).filter((c) => c.activo && c.estado !== "operativa").map((c) => c.placa),
      reportes_con_pendientes: reportesPendientes,
      conformidades_sin_revisar: conformidadesSinRevisar,
      sesiones_que_vencen_en_2_dias: porVencer.map((s) => `${s.placa} (${s.rol})`),
    },
  };
}

type Punto = { pagina: number; n?: number; tipo: string; prioridad: string; detalle: string };
type Fila = { pagina: number; placa: string; viaje: number; tipo: string; origen: string };

async function conformidades(a: Args) {
  const id = texto(a, "lote_id");
  if (!id) {
    const lotes = (await servicioConformidades("lotes")) as LoteResumen[];
    return lotes.slice(0, 15).map((l) => ({
      lote_id: l.id,
      fecha_hojas: l.fecha,
      estado: l.estado,
      archivos: l.archivos,
      hojas: l.resumen?.hojas,
      beneficiarios: l.resumen?.beneficiarios,
      por_revisar: l.resumen?.prioridad,
    }));
  }
  if (!/^[\w.-]+$/.test(id)) return { error: "Id de lote inválido" };
  const d = await servicioConformidades(`lotes/${id}`);
  const revisar: Punto[] = d.revisar ?? [];
  const registro: Fila[] = d.registro ?? [];
  const paginas = new Map<number, { placa: string; viaje: number; beneficiarios: number; nuevos: number; problemas: Punto[] }>();
  for (const r of registro) {
    const p = paginas.get(r.pagina) ?? { placa: r.placa, viaje: r.viaje, beneficiarios: 0, nuevos: 0, problemas: [] };
    p.beneficiarios++;
    if (r.tipo === "nuevo") p.nuevos++;
    paginas.set(r.pagina, p);
  }
  for (const pt of revisar) {
    const p = paginas.get(pt.pagina) ?? { placa: "?", viaje: 0, beneficiarios: 0, nuevos: 0, problemas: [] };
    p.problemas.push(pt);
    paginas.set(pt.pagina, p);
  }
  const hojas = [...paginas.entries()].sort((x, y) => x[0] - y[0]).map(([pagina, p]) => ({
    pagina,
    placa: p.placa,
    viaje: p.viaje,
    beneficiarios: p.beneficiarios,
    nuevos: p.nuevos,
    alta: p.problemas.filter((x) => x.prioridad === "Alta").length,
    media: p.problemas.filter((x) => x.prioridad === "Media").length,
    baja: p.problemas.filter((x) => x.prioridad === "Baja").length,
    detalle_alta: p.problemas.filter((x) => x.prioridad === "Alta").slice(0, 4).map((x) => x.detalle.slice(0, 160)),
  }));
  return {
    lote_id: id,
    estado: d.meta?.estado,
    fecha_hojas: d.meta?.fecha,
    excel_generado: d.meta?.estado === "generado",
    resumen: d.resumen,
    corregidos_por_persona: registro.filter((r) => r.origen === "persona").length,
    hojas_bien: hojas.filter((h) => !h.alta && !h.media).map((h) => h.pagina),
    hojas_con_problemas: hojas.filter((h) => h.alta || h.media),
  };
}

const EJECUTORES: Record<string, (a: Args) => Promise<unknown>> = {
  resumen_dia: resumenDia,
  buscar_viajes: buscar,
  estado_flota: estadoFlota,
  reportes_sedapal: reportes,
  contratos_y_destinos: contratosYDestinos,
  auditoria_reciente: auditoria,
  analisis_temprano: analisisTemprano,
  conformidades,
};

export async function ejecutarHerramienta(nombre: string, argumentos: string) {
  const fn = EJECUTORES[nombre];
  if (!fn) return JSON.stringify({ error: `Herramienta desconocida: ${nombre}` });
  try {
    const args = argumentos ? (JSON.parse(argumentos) as Args) : {};
    return JSON.stringify(await fn(args));
  } catch (e) {
    return JSON.stringify({ error: e instanceof Error ? e.message : "Error al consultar" });
  }
}
