import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

const BUCKET = "fotos-viajes";
const TIPOS = ["llenado", "conformidad"] as const;

/**
 * RF-04 — Subir una foto del viaje (llenado o conformidad).
 *
 * POST /api/viajes/:id/foto
 * body: { tipo: "llenado" | "conformidad", imagen_base64, content_type? }
 *
 * La foto se sube a Supabase Storage (bucket fotos-viajes) y la tabla solo
 * guarda la URL. La compresión se hace en el móvil antes de enviar (RNF-07).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const { id } = await params;
  let body: { tipo?: string; imagen_base64?: string; content_type?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const tipo = (body.tipo ?? "").toLowerCase();
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) {
    return NextResponse.json(
      { error: "Tipo inválido. Use 'llenado' o 'conformidad'." },
      { status: 400 }
    );
  }
  if (!body.imagen_base64) {
    return NextResponse.json({ error: "Falta la imagen." }, { status: 400 });
  }

  const db = supabaseAdmin();

  // El viaje debe existir y pertenecer a la placa de la sesión (RNF-04).
  const { data: viaje } = await db
    .from("viajes")
    .select("id, placa, fecha, estado, item")
    .eq("id", Number(id))
    .maybeSingle();

  if (!viaje) return NextResponse.json({ error: "Viaje no encontrado." }, { status: 404 });
  if (viaje.placa !== sesion.placa) return noAutorizado();
  if (viaje.estado !== "en_curso") {
    return NextResponse.json(
      { error: "Solo se pueden subir fotos a un viaje en curso." },
      { status: 409 }
    );
  }

  // Subir a Storage.
  const contentType = body.content_type || "image/jpeg";
  const ext = contentType.includes("png") ? "png" : "jpg";
  const path = `${viaje.placa}/${viaje.fecha}/${viaje.id}/${tipo}.${ext}`;
  const buffer = Buffer.from(body.imagen_base64, "base64");

  const { error: errUp } = await db.storage
    .from(BUCKET)
    .upload(path, buffer, { contentType, upsert: true });

  if (errUp) {
    return NextResponse.json(
      { error: `No se pudo subir la foto: ${errUp.message}` },
      { status: 500 }
    );
  }

  const { data: pub } = db.storage.from(BUCKET).getPublicUrl(path);
  const url = pub.publicUrl;

  const columna = tipo === "llenado" ? "foto_llenado_url" : "foto_conformidad_url";
  const { error: errUpd } = await db
    .from("viajes")
    .update({ [columna]: url })
    .eq("id", viaje.id);

  if (errUpd) {
    return NextResponse.json({ error: errUpd.message }, { status: 500 });
  }

  // RF-08 v2: la foto de llenado guarda sus metadatos GPS (lat/lng/altitud/
  // velocidad/hora) para estamparla luego al estilo GPS Map Camera.
  if (tipo === "llenado") {
    const gps = (body as { gps?: Record<string, unknown> }).gps ?? {};
    await db.from("fotos_reporte").upsert(
      {
        viaje_id: viaje.id,
        item: viaje.item,
        placa: viaje.placa,
        url_original: url,
        lat: gps.lat ?? null,
        lng: gps.lng ?? null,
        altitud: gps.altitud ?? null,
        velocidad: gps.velocidad ?? null,
        capturada_at: gps.capturada_at ?? new Date().toISOString(),
      },
      { onConflict: "viaje_id" }
    );
  }

  // RNF-11 — trazabilidad: registrar la captura para el feed en vivo del panel.
  await db.from("auditoria").insert({
    placa: viaje.placa,
    rol: sesion.rol,
    item: viaje.item,
    evento: "foto_subida",
    viaje_id: viaje.id,
    detalle: { tipo },
  });

  return NextResponse.json({ ok: true, tipo, url });
}
