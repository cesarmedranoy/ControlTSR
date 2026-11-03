import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-04 — Finalizar un viaje.
 *
 * POST /api/viajes/:id/finalizar
 * body: { justificacion? }
 *
 * Reglas de negocio (en el backend):
 *  - Debe existir la foto de llenado (obligatoria).
 *  - Si falta la foto de conformidad, la justificación es obligatoria.
 *  - Marca el viaje como completado y avisa a n8n para generar el PPT (RF-08).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const { id } = await params;
  let body: { justificacion?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const justificacion = (body.justificacion ?? "").trim();

  const db = supabaseAdmin();

  const { data: v } = await db
    .from("viajes")
    .select("id, placa, item, fecha, estado, foto_llenado_url, foto_conformidad_url")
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

  // Foto de llenado obligatoria.
  if (!v.foto_llenado_url) {
    return NextResponse.json(
      { error: "Debes capturar la foto de llenado antes de finalizar." },
      { status: 400 }
    );
  }

  // Conformidad: si no hay foto, exige justificación.
  const tieneConformidad = !!v.foto_conformidad_url;
  if (!tieneConformidad && !justificacion) {
    return NextResponse.json(
      {
        error:
          "Falta la foto de conformidad. Captúrala o escribe una justificación.",
        requiere_justificacion: true,
      },
      { status: 400 }
    );
  }

  const { error } = await db
    .from("viajes")
    .update({
      estado: "completado",
      fin_at: new Date().toISOString(),
      justificacion: justificacion || null,
    })
    .eq("id", v.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // RNF-11 — trazabilidad.
  await db.from("auditoria").insert({
    placa: v.placa,
    rol: sesion.rol,
    item: v.item,
    evento: "viaje_completado",
    viaje_id: v.id,
    detalle: { conformidad: tieneConformidad },
  });

  // RF-08 / HU-12 — se encola el viaje en el servicio de reportes (no vía n8n,
  // que puede estar caído). El servicio lo procesa en orden y reintenta hasta
  // 3 veces; aquí solo se espera la confirmación de que quedó en cola.
  const reportesUrl = process.env.REPORTES_URL || "http://localhost:8000";
  try {
    await fetch(`${reportesUrl}/procesar-viaje`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ viaje_id: v.id }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    // Servicio de reportes caído: no se bloquea la finalización del viaje.
    console.error(`No se pudo encolar el reporte del viaje ${v.id}:`, e);
  }

  return NextResponse.json({ ok: true, id: v.id, estado: "completado" });
}
