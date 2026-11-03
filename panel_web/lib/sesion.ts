import { NextRequest, NextResponse } from "next/server";
import { verificarJwt, SesionPayload } from "./jwt";
import { supabaseAdmin } from "./supabase";

/**
 * Extrae y valida la sesión del header Authorization: Bearer <jwt>.
 *
 * La identidad (placa + rol) sale del JWT, no de parámetros del cliente, para
 * que cada trabajador solo pueda gestionar SUS datos y no los de otra cisterna
 * (RNF-04). Además el token debe seguir registrado en sesiones_activas: así la
 * oficina puede cerrar una sesión desde el panel (HU-03) y un login nuevo
 * invalida el anterior (RNF-03). Devuelve null si no hay sesión válida.
 */
export async function getSesion(req: NextRequest): Promise<SesionPayload | null> {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ")
    ? auth.slice(7).trim()
    : "";
  if (!token) return null;

  const payload = verificarJwt(token);
  if (!payload) return null;

  const { data } = await supabaseAdmin()
    .from("sesiones_activas")
    .select("token")
    .eq("token", token)
    .maybeSingle();
  return data ? payload : null;
}

/** Respuesta 401 estándar cuando falta o es inválida la sesión. */
export function noAutorizado() {
  return NextResponse.json(
    { error: "Sesión inválida o expirada. Inicia sesión de nuevo." },
    { status: 401 }
  );
}
