import { supabaseAdmin } from "./supabase";

/**
 * Reporte fotográfico de una placa dentro de un contrato (HU-13..15).
 *
 * Sus páginas son los viajes completados de la placa entre las fechas del
 * contrato, ordenados por fecha y número de viaje (HU-14: cada página se
 * identifica por placa + fecha + número de viaje, nunca por su posición).
 */

export type Contrato = {
  id: number;
  item: number;
  numero: string;
  zona: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
};

export type FotoReporte = {
  viaje_id: number;
  url_original: string | null;
  url_estampada: string | null;
  indice: number | null;
  direccion: string | null;
  distrito: string | null;
  provincia: string | null;
  capturada_at: string | null;
};

export type ViajeReporte = {
  id: number;
  placa: string;
  item: number | null;
  numero_viaje: number;
  fecha: string;
  estado: string;
  inicio_at: string | null;
  foto_llenado_url: string | null;
  destino: string | null;
};

export type Pagina = { viaje: ViajeReporte; foto: FotoReporte | null; versiones: number };

export type TipoPendiente = "sin_foto" | "sin_procesar" | "foto_sin_viaje";
export type Pendiente = { tipo: TipoPendiente; viaje: ViajeReporte };

export const TEXTO_PENDIENTE: Record<TipoPendiente, { titulo: string; detalle: string }> = {
  sin_foto: {
    titulo: "Viaje sin foto",
    detalle: "El viaje está completado pero no tiene foto de llenado.",
  },
  sin_procesar: {
    titulo: "Foto sin procesar",
    detalle: "La foto existe pero aún no se estampó para el reporte.",
  },
  foto_sin_viaje: {
    titulo: "Foto sin viaje válido",
    detalle: "Hay una foto de un viaje que no se completó (en curso o cancelado).",
  },
};

const tieneFoto = (url: string | null) => !!url && url.trim() !== "";

/** Clasifica viajes y fotos de un rango en páginas y pendientes (HU-15). */
export function evaluar(
  viajes: ViajeReporte[],
  fotos: Map<number, FotoReporte>,
  versiones: Map<number, number> = new Map()
) {
  const ordenados = [...viajes].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.numero_viaje - b.numero_viaje
  );
  const paginas: Pagina[] = [];
  const pendientes: Pendiente[] = [];

  for (const v of ordenados) {
    const foto = fotos.get(v.id) ?? null;
    if (v.estado === "completado") {
      paginas.push({ viaje: v, foto, versiones: versiones.get(v.id) ?? 0 });
      if (!tieneFoto(v.foto_llenado_url) && !foto?.url_estampada) {
        pendientes.push({ tipo: "sin_foto", viaje: v });
      } else if (!foto?.url_estampada) {
        pendientes.push({ tipo: "sin_procesar", viaje: v });
      }
    } else if (foto) {
      pendientes.push({ tipo: "foto_sin_viaje", viaje: v });
    }
  }
  return { paginas, pendientes };
}

type FilaViaje = {
  id: number;
  placa: string;
  item: number | null;
  numero_viaje: number;
  fecha: string;
  estado: string;
  inicio_at: string | null;
  foto_llenado_url: string | null;
  destinos: { nombre: string } | { nombre: string }[] | null;
};

function aViaje({ destinos, ...v }: FilaViaje): ViajeReporte {
  const d = Array.isArray(destinos) ? destinos[0] : destinos;
  return { ...v, destino: d?.nombre ?? null };
}

const SELECT_VIAJE =
  "id, placa, item, numero_viaje, fecha, estado, inicio_at, foto_llenado_url, destinos:destino_id (nombre)";
const SELECT_FOTO =
  "viaje_id, url_original, url_estampada, indice, direccion, distrito, provincia, capturada_at";

/** ¿Falta aplicar la migración 0006 (tablas de revisión)? */
export function esTablaFaltante(error: { code?: string } | null) {
  return !!error && (error.code === "42P01" || error.code === "PGRST205");
}

/** Detalle completo de un reporte (placa + contrato). */
export async function cargarReporte(placa: string, contratoId: number) {
  const db = supabaseAdmin();
  const { data: contrato } = await db
    .from("contratos")
    .select("id, item, numero, zona, fecha_inicio, fecha_fin, activo")
    .eq("id", contratoId)
    .maybeSingle();
  if (!contrato) return null;

  const { data: filas } = await db
    .from("viajes")
    .select(SELECT_VIAJE)
    .eq("placa", placa)
    .eq("item", contrato.item)
    .gte("fecha", contrato.fecha_inicio)
    .lte("fecha", contrato.fecha_fin);
  const viajes = ((filas ?? []) as FilaViaje[]).map(aViaje);
  const ids = viajes.map((v) => v.id);

  const [{ data: fotos }, versionesRes, revisionRes] = await Promise.all([
    ids.length
      ? db.from("fotos_reporte").select(SELECT_FOTO).in("viaje_id", ids)
      : Promise.resolve({ data: [] as FotoReporte[] }),
    ids.length
      ? db.from("reporte_versiones").select("viaje_id").in("viaje_id", ids)
      : Promise.resolve({ data: [] as { viaje_id: number }[], error: null }),
    db
      .from("reportes_revision")
      .select("marcado_por, marcado_at")
      .eq("placa", placa)
      .eq("contrato_id", contratoId)
      .maybeSingle(),
  ]);

  const versiones = new Map<number, number>();
  for (const r of versionesRes.data ?? []) {
    versiones.set(r.viaje_id, (versiones.get(r.viaje_id) ?? 0) + 1);
  }
  const mapa = new Map(((fotos ?? []) as FotoReporte[]).map((f) => [f.viaje_id, f]));
  const { paginas, pendientes } = evaluar(viajes, mapa, versiones);

  return {
    contrato: contrato as Contrato,
    paginas,
    pendientes,
    listo: revisionRes.data ?? null,
    migracionPendiente: esTablaFaltante(revisionRes.error) || esTablaFaltante(versionesRes.error ?? null),
  };
}

/** Resumen de todos los reportes (una fila por placa y contrato con viajes). */
export async function listarReportes() {
  const db = supabaseAdmin();
  const [{ data: contratos }, { data: filas }, { data: fotos }, revisionRes] = await Promise.all([
    db.from("contratos").select("id, item, numero, zona, fecha_inicio, fecha_fin, activo"),
    db.from("viajes").select(SELECT_VIAJE),
    db.from("fotos_reporte").select(SELECT_FOTO),
    db.from("reportes_revision").select("placa, contrato_id, marcado_at"),
  ]);

  const viajes = ((filas ?? []) as FilaViaje[]).map(aViaje);
  const mapa = new Map(((fotos ?? []) as FotoReporte[]).map((f) => [f.viaje_id, f]));
  const marcas = new Map(
    (revisionRes.data ?? []).map((r) => [`${r.placa}|${r.contrato_id}`, r.marcado_at as string])
  );

  const reportes = [];
  for (const c of (contratos ?? []) as Contrato[]) {
    const porPlaca = new Map<string, ViajeReporte[]>();
    for (const v of viajes) {
      if (v.item !== c.item || v.fecha < c.fecha_inicio || v.fecha > c.fecha_fin) continue;
      porPlaca.set(v.placa, [...(porPlaca.get(v.placa) ?? []), v]);
    }
    for (const [placa, vs] of porPlaca) {
      const { paginas, pendientes } = evaluar(vs, mapa);
      if (paginas.length === 0 && pendientes.length === 0) continue;
      const ultima = paginas.at(-1)?.viaje.fecha ?? null;
      reportes.push({
        placa,
        contrato: c,
        paginas: paginas.length,
        pendientes: pendientes.length,
        listoAt: marcas.get(`${placa}|${c.id}`) ?? null,
        ultimaFecha: ultima,
      });
    }
  }
  reportes.sort(
    (a, b) =>
      Number(b.contrato.activo) - Number(a.contrato.activo) ||
      a.placa.localeCompare(b.placa) ||
      b.contrato.fecha_inicio.localeCompare(a.contrato.fecha_inicio)
  );
  return { reportes, migracionPendiente: esTablaFaltante(revisionRes.error) };
}
