import { NextRequest, NextResponse } from "next/server";
import { verificarJwt, SesionPayload } from "./jwt";

/**
 * Extrae y valida la sesión del header Authorization: Bearer <jwt>.
 *
 * La identidad (placa + rol) sale del JWT, no de parámetros del cliente, para
 * que cada trabajador solo pueda gestionar SUS datos y no los de otra cisterna
 * (RNF-04). Devuelve null si no hay token válido.
 */
export function getSesion(req: NextRequest): SesionPayload | null {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ")
    ? auth.slice(7).trim()
    : "";
  if (!token) return null;
  return verificarJwt(token);
}

/** Respuesta 401 estándar cuando falta o es inválida la sesión. */
export function noAutorizado() {
  return NextResponse.json(
    { error: "Sesión inválida o expirada. Inicia sesión de nuevo." },
    { status: 401 }
  );
}
