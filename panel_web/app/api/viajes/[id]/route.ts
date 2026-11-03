import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-04 — Detalle de un viaje (para la pantalla en ruta y el detalle RF-06).
 *
 * GET /api/viajes/:id   (Authorization: Bearer <jwt>)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const { id } = await params;
  const db = supabaseAdmin();

  const { data: v, error } = await db
    .from("viajes")
    .select(
      "id, placa, numero_viaje, fecha, item, origen, estado, inicio_at, fin_at, foto_llenado_url, foto_conformidad_url, justificacion, observaciones, destinos:destino_id (nombre, distrito, lat, lng)"
    )
    .eq("id", Number(id))
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!v) return NextResponse.json({ error: "Viaje no encontrado." }, { status: 404 });

  // RNF-04: solo el dueño de la placa puede ver su viaje.
  if (v.placa !== sesion.placa) return noAutorizado();

  const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;

  return NextResponse.json({
    id: v.id,
    numero_viaje: v.numero_viaje,
    fecha: v.fecha,
    item: v.item,
    origen: v.origen,
    estado: v.estado,
    inicio_at: v.inicio_at,
    fin_at: v.fin_at,
    destino: d?.nombre ?? null,
    distrito: d?.distrito ?? null,
    destino_lat: d?.lat ?? null,
    destino_lng: d?.lng ?? null,
    tiene_foto_llenado: !!v.foto_llenado_url,
    tiene_foto_conformidad: !!v.foto_conformidad_url,
    foto_llenado_url: v.foto_llenado_url || null,
    foto_conformidad_url: v.foto_conformidad_url || null,
    justificacion: v.justificacion,
    observaciones: v.observaciones,
  });
}
