import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-02 — Pantalla principal.
 *
 * GET /api/home   (Authorization: Bearer <jwt>)
 *
 * Devuelve datos del usuario, placa asignada, estado de la cisterna,
 * estadísticas del día y los viajes recientes. La placa sale del JWT (RNF-04).
 */
const LIMITE_DIARIO = 10; // RF-09

function hoyLima(): string {
  // Fecha actual en zona horaria de Lima (UTC-5), en formato YYYY-MM-DD.
  const ahora = new Date();
  const lima = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
  return lima.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const sesion = getSesion(req);
  if (!sesion) return noAutorizado();

  const { placa, rol } = sesion;
  const db = supabaseAdmin();
  const hoy = hoyLima();

  // Usuario + cisterna.
  const [{ data: persona }, { data: cisterna }] = await Promise.all([
    db
      .from("personal")
      .select("nombre, rol, telefono")
      .eq("placa", placa)
      .eq("rol", rol)
      .maybeSingle(),
    db
      .from("cisternas")
      .select("placa, item, estado, capacidad_litros")
      .eq("placa", placa)
      .maybeSingle(),
  ]);

  if (!persona || !cisterna) {
    return NextResponse.json(
      { error: "No se encontraron los datos de la cisterna o del personal." },
      { status: 404 }
    );
  }

  // Viajes de hoy (para las estadísticas). Se ignoran los cancelados.
  const { data: viajesHoy } = await db
    .from("viajes")
    .select("estado")
    .eq("placa", placa)
    .eq("fecha", hoy)
    .neq("estado", "cancelado");

  const totalHoy = viajesHoy?.length ?? 0;
  const completadosHoy =
    viajesHoy?.filter((v) => v.estado === "completado").length ?? 0;
  const enCursoHoy = viajesHoy?.filter((v) => v.estado === "en_curso").length ?? 0;

  // Totales históricos de la cisterna (completados y fotos) para la pantalla
  // principal. El número de viajes por día NO está limitado (puede variar).
  const { data: todos } = await db
    .from("viajes")
    .select("estado, foto_llenado_url, foto_conformidad_url")
    .eq("placa", placa)
    .neq("estado", "cancelado");

  const completadosTotal =
    todos?.filter((v) => v.estado === "completado").length ?? 0;
  let fotosTotal = 0;
  for (const v of todos ?? []) {
    if (v.foto_llenado_url && v.foto_llenado_url.trim() !== "") fotosTotal++;
    if (v.foto_conformidad_url && v.foto_conformidad_url.trim() !== "") fotosTotal++;
  }

  // Viajes recientes (últimos 5, con el nombre del destino).
  const { data: recientes } = await db
    .from("viajes")
    .select(
      "id, numero_viaje, fecha, estado, origen, inicio_at, fin_at, destinos:destino_id (nombre, distrito)"
    )
    .eq("placa", placa)
    .order("created_at", { ascending: false })
    .limit(5);

  const viajesRecientes = (recientes ?? []).map((v) => {
    const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
    return {
      id: v.id,
      numero_viaje: v.numero_viaje,
      fecha: v.fecha,
      estado: v.estado,
      origen: v.origen,
      destino: d?.nombre ?? null,
      distrito: d?.distrito ?? null,
      inicio_at: v.inicio_at,
      fin_at: v.fin_at,
    };
  });

  return NextResponse.json({
    usuario: { nombre: persona.nombre, rol: persona.rol, telefono: persona.telefono },
    cisterna: {
      placa: cisterna.placa,
      item: cisterna.item,
      estado: cisterna.estado,
      capacidad_litros: cisterna.capacidad_litros,
    },
    stats: {
      total_hoy: totalHoy,
      completados_hoy: completadosHoy,
      en_curso_hoy: enCursoHoy,
      completados_total: completadosTotal,
      fotos_total: fotosTotal,
    },
    viajes_recientes: viajesRecientes,
  });
}
