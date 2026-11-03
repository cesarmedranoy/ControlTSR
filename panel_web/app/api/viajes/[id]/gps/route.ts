import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-04 — Registrar puntos GPS del viaje en ruta.
 *
 * POST /api/viajes/:id/gps
 * body: { puntos: [{ lat, lng }] }   ó   { lat, lng }
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const { id } = await params;
  let body: { puntos?: Array<{ lat: number; lng: number }>; lat?: number; lng?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const puntos = body.puntos ?? (body.lat != null && body.lng != null
    ? [{ lat: body.lat, lng: body.lng }]
    : []);

  const validos = puntos.filter(
    (p) => typeof p.lat === "number" && typeof p.lng === "number"
  );
  if (validos.length === 0) {
    return NextResponse.json({ error: "Sin puntos GPS válidos." }, { status: 400 });
  }

  const db = supabaseAdmin();

  const { data: viaje } = await db
    .from("viajes")
    .select("id, placa")
    .eq("id", Number(id))
    .maybeSingle();

  if (!viaje) return NextResponse.json({ error: "Viaje no encontrado." }, { status: 404 });
  if (viaje.placa !== sesion.placa) return noAutorizado();

  const filas = validos.map((p) => ({ viaje_id: viaje.id, lat: p.lat, lng: p.lng }));
  const { error } = await db.from("ubicaciones_gps").insert(filas);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, registrados: filas.length });
}
