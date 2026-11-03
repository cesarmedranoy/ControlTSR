import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-03 — Destinos seleccionables para el registro de viaje.
 *
 * GET /api/destinos   (Authorization: Bearer <jwt>)
 *
 * Devuelve los destinos activos del ítem de la cisterna del usuario.
 */
export async function GET(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const db = supabaseAdmin();

  const { data: cisterna } = await db
    .from("cisternas")
    .select("item")
    .eq("placa", sesion.placa)
    .maybeSingle();

  if (!cisterna) {
    return NextResponse.json({ error: "Cisterna no encontrada." }, { status: 404 });
  }

  const { data: destinos, error } = await db
    .from("destinos")
    .select("id, nombre, distrito")
    .eq("item", cisterna.item)
    .eq("activo", true)
    .order("nombre");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: cisterna.item, destinos: destinos ?? [] });
}
