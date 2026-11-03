import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion } from "@/lib/sesion";

/**
 * Cerrar sesión desde la app (HU-03).
 *
 * POST /api/auth/logout   (Authorization: Bearer <jwt>)
 *
 * Borra la sesión del servidor para que el trabajador pueda volver a ingresar
 * (HU-01 no permite una segunda sesión mientras la anterior siga abierta).
 * Siempre responde ok: si la sesión ya no existía, no hay nada que cerrar.
 */
export async function POST(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return NextResponse.json({ ok: true });

  const token = (req.headers.get("authorization") ?? "").slice(7).trim();
  const db = supabaseAdmin();
  await db.from("sesiones_activas").delete().eq("token", token);
  await db.from("auditoria").insert({
    placa: sesion.placa,
    rol: sesion.rol,
    evento: "logout",
    detalle: { personal_id: sesion.personal_id },
  });

  return NextResponse.json({ ok: true });
}
