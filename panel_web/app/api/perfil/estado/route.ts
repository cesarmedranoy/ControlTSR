import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * RF-07 — Cambiar el estado de la cisterna (En Operación / En mantenimiento).
 *
 * PATCH /api/perfil/estado
 * body: { placa: "B2V826", estado: "operativa" | "mantenimiento" }
 *
 * La validación (estado permitido, placa existente) es lógica de negocio y
 * vive aquí en el backend, no en la base de datos.
 */
const ESTADOS_VALIDOS = ["operativa", "mantenimiento"] as const;

export async function PATCH(req: NextRequest) {
  let body: { placa?: string; estado?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const placa = (body.placa ?? "").trim().toUpperCase();
  const estado = (body.estado ?? "").trim().toLowerCase();

  if (!placa) {
    return NextResponse.json({ error: "Falta la placa." }, { status: 400 });
  }
  if (!ESTADOS_VALIDOS.includes(estado as (typeof ESTADOS_VALIDOS)[number])) {
    return NextResponse.json(
      { error: "Estado inválido. Use 'operativa' o 'mantenimiento'." },
      { status: 400 }
    );
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("cisternas")
    .update({ estado })
    .eq("placa", placa)
    .select("placa, estado")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Cisterna no encontrada." }, { status: 404 });
  }

  // RNF-11 — trazabilidad: registrar el evento de cambio de estado.
  await db.from("auditoria").insert({
    placa,
    evento: "cambio_estado_cisterna",
    estado_camion: estado,
    detalle: { estado },
  });

  return NextResponse.json({ placa: data.placa, estado: data.estado });
}
