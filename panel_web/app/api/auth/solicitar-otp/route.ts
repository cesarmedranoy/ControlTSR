import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verificarTurnstile, ipDelCliente, MENSAJE_TURNSTILE } from "@/lib/turnstile";
import {
  generarCodigo,
  esTelefonoDemo,
  codigoDemo,
  estaBloqueado,
  enviarOtpWhatsApp,
  haySesionActiva,
  MENSAJE_SESION_ABIERTA,
  OTP_TTL_MIN,
} from "@/lib/auth";

/**
 * RF-01 — Solicitar código OTP.
 *
 * POST /api/auth/solicitar-otp
 * body: { placa: "B2V826", rol: "chofer" | "ayudante" }
 *
 * Reglas:
 *  - RNF-05: la respuesta es SIEMPRE genérica; nunca revela si la placa o el
 *    rol existen (anti-enumeración).
 *  - RNF-02: si hay 3+ fallos en la última hora, no se envía (bloqueado).
 *  - RNF-01: el código es de un solo uso y vence en OTP_TTL_MIN minutos.
 */
const RESPUESTA_GENERICA = {
  ok: true,
  mensaje:
    "Si los datos son correctos, enviaremos un código de verificación por WhatsApp.",
};

export async function POST(req: NextRequest) {
  let body: { placa?: string; rol?: string; turnstile_token?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  // Anti-bots (Cloudflare Turnstile): antes de tocar la base de datos.
  if (!(await verificarTurnstile(body.turnstile_token, ipDelCliente(req)))) {
    return NextResponse.json({ error: MENSAJE_TURNSTILE }, { status: 400 });
  }

  const placa = (body.placa ?? "").trim().toUpperCase();
  const rol = (body.rol ?? "").trim().toLowerCase();

  // Validación de formato (no revela existencia, solo rechaza datos malformados).
  if (!placa || (rol !== "chofer" && rol !== "ayudante")) {
    return NextResponse.json(
      { error: "Ingresa una placa y un rol válidos." },
      { status: 400 }
    );
  }

  const db = supabaseAdmin();

  // RNF-02 — si está bloqueado, respondemos genérico sin enviar nada.
  if (await estaBloqueado(db, placa, rol)) {
    return NextResponse.json(RESPUESTA_GENERICA);
  }

  // Buscamos al trabajador. Si no existe, respondemos IGUAL (RNF-05).
  const { data: persona } = await db
    .from("personal")
    .select("nombre, telefono")
    .eq("placa", placa)
    .eq("rol", rol)
    .eq("activo", true)
    .maybeSingle();

  if (!persona) {
    return NextResponse.json(RESPUESTA_GENERICA);
  }

  // HU-01 — si ese rol ya tiene una sesión abierta en otro celular, no se deja
  // entrar de nuevo: primero hay que cerrarla (en la app o desde el panel).
  if (await haySesionActiva(db, placa, rol)) {
    return NextResponse.json({ error: MENSAJE_SESION_ABIERTA }, { status: 409 });
  }

  // Generamos y guardamos el OTP (un solo activo por placa+rol).
  const demo = esTelefonoDemo(persona.telefono);
  const codigo = demo ? codigoDemo() : generarCodigo();
  const expira_at = new Date(Date.now() + OTP_TTL_MIN * 60_000).toISOString();

  const { error: errUpsert } = await db
    .from("otp_activos")
    .upsert(
      { placa, rol, codigo, expira_at, intentos: 0 },
      { onConflict: "placa,rol" }
    );

  if (errUpsert) {
    // No revelamos el detalle; respondemos genérico.
    console.error("Error guardando OTP:", errUpsert.message);
    return NextResponse.json(RESPUESTA_GENERICA);
  }

  // Números de prueba: no se envía nada, el código es el fijo de demostración.
  if (!demo) {
    await enviarOtpWhatsApp({
      telefono: persona.telefono,
      codigo,
      nombre: persona.nombre,
      placa,
      rol,
    });
  }

  // Modo desarrollo: devolvemos el código para poder probar sin WhatsApp.
  if (process.env.OTP_DEV_ECHO === "true") {
    return NextResponse.json({ ...RESPUESTA_GENERICA, dev_codigo: codigo });
  }

  return NextResponse.json(RESPUESTA_GENERICA);
}
