import { supabaseAdmin } from "./supabase";

/** Filtros de la tabla de viajes del panel (HU-08), también usados por el CSV. */
export type FiltrosViajes = {
  placa?: string;
  item?: string;
  estado?: string;
  destino?: string;
  desde?: string;
  hasta?: string;
  evidencias?: string;
};

export type ViajeFila = {
  id: number;
  placa: string;
  item: number | null;
  numero_viaje: number;
  fecha: string;
  estado: string;
  origen: string | null;
  inicio_at: string | null;
  fin_at: string | null;
  foto_llenado_url: string | null;
  foto_conformidad_url: string | null;
  justificacion: string | null;
  observaciones: string | null;
  destino: { nombre: string; distrito: string | null } | null;
};

const LIMITE = 5000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function tieneFoto(url: string | null) {
  return !!url && url.trim() !== "";
}

export async function buscarViajes(f: FiltrosViajes): Promise<ViajeFila[]> {
  let q = supabaseAdmin()
    .from("viajes")
    .select(
      "id, placa, item, numero_viaje, fecha, estado, origen, inicio_at, fin_at, foto_llenado_url, foto_conformidad_url, justificacion, observaciones, destinos:destino_id (nombre, distrito)"
    )
    .order("fecha", { ascending: false })
    .order("numero_viaje", { ascending: false })
    .limit(LIMITE);

  if (f.placa) q = q.eq("placa", f.placa.toUpperCase());
  if (f.item && /^\d+$/.test(f.item)) q = q.eq("item", Number(f.item));
  if (f.estado) q = q.eq("estado", f.estado);
  if (f.destino && /^\d+$/.test(f.destino)) q = q.eq("destino_id", Number(f.destino));
  if (f.desde && FECHA.test(f.desde)) q = q.gte("fecha", f.desde);
  if (f.hasta && FECHA.test(f.hasta)) q = q.lte("fecha", f.hasta);

  const { data } = await q;
  let filas: ViajeFila[] = (data ?? []).map(({ destinos, ...v }) => ({
    ...v,
    destino: (Array.isArray(destinos) ? destinos[0] : destinos) ?? null,
  }));

  if (f.evidencias === "completas") {
    filas = filas.filter((v) => tieneFoto(v.foto_llenado_url) && tieneFoto(v.foto_conformidad_url));
  } else if (f.evidencias === "incompletas") {
    filas = filas.filter((v) => !tieneFoto(v.foto_llenado_url) || !tieneFoto(v.foto_conformidad_url));
  }
  return filas;
}
