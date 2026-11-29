import crypto from "crypto";
import { SupabaseClient } from "@supabase/supabase-js";

/** Genera un código OTP numérico de 6 dígitos (criptográficamente aleatorio). */
export function generarCodigo(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Números de prueba (demo / expo): no se envía nada por WhatsApp y el código
 * es siempre OTP_DEMO_CODIGO. Se configuran en .env.local:
 *   OTP_DEMO_TELEFONOS=+51XXXXXXXXX,+51YYYYYYYYY
 *   OTP_DEMO_CODIGO=123456
 * Dejar OTP_DEMO_TELEFONOS vacío en producción.
 */
const soloDigitos = (t: string) => t.replace(/\D/g, "");

export function esTelefonoDemo(telefono: string | null | undefined): boolean {
  if (!telefono) return false;
  const lista = (process.env.OTP_DEMO_TELEFONOS ?? "")
    .split(",")
    .map(soloDigitos)
    .filter(Boolean);
  return lista.includes(soloDigitos(telefono));
}

export function codigoDemo(): string {
  const c = (process.env.OTP_DEMO_CODIGO ?? "").trim();
  return /^\d{6}$/.test(c) ? c : "123456";
}

export const OTP_TTL_MIN = 5; // vigencia del código
export const MAX_FALLOS = 3; // RNF-02
export const BLOQUEO_MIN = 60; // RNF-02: bloqueo de 1 hora

/**
 * RNF-02 — ¿está bloqueado este placa+rol por exceso de intentos fallidos?
 * 3 o más fallos en la última hora => bloqueado.
 */
export async function estaBloqueado(
  db: SupabaseClient,
  placa: string,
  rol: string
): Promise<boolean> {
  const desde = new Date(Date.now() - BLOQUEO_MIN * 60_000).toISOString();
  const { count } = await db
    .from("intentos_otp")
    .select("id", { count: "exact", head: true })
    .eq("placa", placa)
    .eq("rol", rol)
    .eq("exitoso", false)
    .gte("intento_at", desde);
  return (count ?? 0) >= MAX_FALLOS;
}

export const MENSAJE_SESION_ABIERTA =
  "Ya hay una sesión abierta con esta placa y rol en otro celular. Ciérrala desde ese celular o pide a la oficina que la cierre.";

/** HU-01 — ¿tiene este placa+rol una sesión vigente (no expirada)? */
export async function haySesionActiva(
  db: SupabaseClient,
  placa: string,
  rol: string
): Promise<boolean> {
  const { count } = await db
    .from("sesiones_activas")
    .select("token", { count: "exact", head: true })
    .eq("placa", placa)
    .eq("rol", rol)
    .gt("expira_at", new Date().toISOString());
  return (count ?? 0) > 0;
}

/** Registra un intento de verificación (RNF-02 / auditoría). */
export async function registrarIntento(
  db: SupabaseClient,
  placa: string,
  rol: string,
  exitoso: boolean
): Promise<void> {
  await db.from("intentos_otp").insert({ placa, rol, exitoso });
}

/**
 * Envía el código por WhatsApp a través del webhook de n8n (RF-01).
 * Si el webhook no está configurado, no hace nada (modo dev usa el echo).
 */
export async function enviarOtpWhatsApp(datos: {
  telefono: string;
  codigo: string;
  nombre: string;
  placa: string;
  rol: string;
}): Promise<void> {
  const url = process.env.N8N_OTP_WEBHOOK_URL;
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...datos,
        mensaje: `ControlTSR: tu código de verificación es ${datos.codigo}. Vence en ${OTP_TTL_MIN} minutos.`,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error(`n8n no pudo enviar el OTP de ${datos.placa} (${res.status}).`);
  } catch (e) {
    // No interrumpe el flujo: el error de envío se registra pero la respuesta
    // al cliente es genérica (RNF-05).
    console.error("Error enviando OTP a n8n:", e);
  }
}
