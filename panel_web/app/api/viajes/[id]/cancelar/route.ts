import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * Cancelar un viaje en curso (RF-04).
 *
 * POST /api/viajes/:id/cancelar   body: { motivo? }
 *
 * Permite al chofer abandonar un viaje que no podrá completar (ej. se inició
 * por error o no se pudo capturar la evidencia). Solo el dueño de la placa y
 * solo si el viaje sigue en curso.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const { id } = await params;
  let body: { motivo?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const motivo = (body.motivo ?? "").trim();

  const db = supabaseAdmin();

  const { data: v } = await db
    .from("viajes")
    .select("id, placa, item, estado, justificacion")
    .eq("id", Number(id))
    .maybeSingle();

  if (!v) return NextResponse.json({ error: "Viaje no encontrado." }, { status: 404 });
  if (v.placa !== sesion.placa) return noAutorizado();
  if (v.estado !== "en_curso") {
    return NextResponse.json(
      { error: "El viaje ya no está en curso." },
      { status: 409 }
    );
  }

  const { error } = await db
    .from("viajes")
    .update({
      estado: "cancelado",
      fin_at: new Date().toISOString(),
      justificacion: motivo || "Viaje cancelado por el chofer.",
    })
    .eq("id", v.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // RNF-11 — trazabilidad.
  await db.from("auditoria").insert({
    placa: v.placa,
    rol: sesion.rol,
    item: v.item,
    evento: "viaje_cancelado",
    viaje_id: v.id,
    detalle: { motivo: motivo || null },
  });

  return NextResponse.json({ ok: true, id: v.id, estado: "cancelado" });
}
