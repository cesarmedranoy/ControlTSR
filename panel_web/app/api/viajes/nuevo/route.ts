import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-03 — Datos para precargar el formulario de nuevo viaje:
 * número correlativo del día, fecha, ítem y origen sugerido (según el ítem).
 *
 * GET /api/viajes/nuevo   (Authorization: Bearer <jwt>)
 */
const ORIGEN_POR_ITEM: Record<number, string> = {
  9: "Surtidor SEDAPAL La Atarjea",
  10: "Surtidor 27 Musa, La Molina",
};

function hoyLima(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const db = supabaseAdmin();
  const hoy = hoyLima();

  const { data: cisterna } = await db
    .from("cisternas")
    .select("item")
    .eq("placa", sesion.placa)
    .maybeSingle();

  if (!cisterna) {
    return NextResponse.json({ error: "Cisterna no encontrada." }, { status: 404 });
  }

  // Número correlativo del día (no hay tope visible; el día reinicia el conteo).
  const { data: hoyViajes } = await db
    .from("viajes")
    .select("numero_viaje")
    .eq("placa", sesion.placa)
    .eq("fecha", hoy)
    .neq("estado", "cancelado");

  const maxNumero = (hoyViajes ?? []).reduce(
    (m, v) => Math.max(m, v.numero_viaje ?? 0),
    0
  );

  // Origen sugerido: el del último viaje, o el del ítem por defecto.
  const { data: ultimo } = await db
    .from("viajes")
    .select("origen")
    .eq("placa", sesion.placa)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const origen =
    ultimo?.origen || ORIGEN_POR_ITEM[cisterna.item] || "Surtidor SEDAPAL";

  return NextResponse.json({
    numero_viaje: maxNumero + 1,
    fecha: hoy,
    item: cisterna.item,
    origen,
  });
}
