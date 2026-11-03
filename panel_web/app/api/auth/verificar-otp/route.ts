import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  estaBloqueado,
  registrarIntento,
  haySesionActiva,
  MENSAJE_SESION_ABIERTA,
  MAX_FALLOS,
} from "@/lib/auth";
import { firmarJwt } from "@/lib/jwt";
import { aFecha } from "@/lib/fechas";

/**
 * RF-01 — Verificar código OTP e iniciar sesión.
 *
 * POST /api/auth/verificar-otp
 * body: { placa, rol, codigo }
 *
 * Reglas:
 *  - RNF-01: el código es de un solo uso (se borra al usarse o al fallar 3 veces).
 *  - RNF-02: 3 fallos en 1 hora => bloqueado.
 *  - RNF-03 / HU-01: una sola sesión por placa+rol; si hay una vigente se
 *    rechaza el ingreso (se borran solo las ya expiradas).
 *  - Emite un JWT firmado y lo registra en sesiones_activas.
 */
export async function POST(req: NextRequest) {
  let body: { placa?: string; rol?: string; codigo?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const placa = (body.placa ?? "").trim().toUpperCase();
  const rol = (body.rol ?? "").trim().toLowerCase();
  const codigo = (body.codigo ?? "").trim();

  if (!placa || (rol !== "chofer" && rol !== "ayudante") || !/^\d{6}$/.test(codigo)) {
    return NextResponse.json(
      { error: "Datos inválidos. Revisa la placa, el rol y el código." },
      { status: 400 }
    );
  }

  const db = supabaseAdmin();

  // RNF-02 — bloqueo por intentos fallidos.
  if (await estaBloqueado(db, placa, rol)) {
    return NextResponse.json(
      {
        error:
          "Demasiados intentos fallidos. Por seguridad, vuelve a intentar en 1 hora.",
        bloqueado: true,
      },
      { status: 429 }
    );
  }

  // HU-01 — no se abre una segunda sesión mientras la anterior siga vigente.
  if (await haySesionActiva(db, placa, rol)) {
    return NextResponse.json({ error: MENSAJE_SESION_ABIERTA }, { status: 409 });
  }

  // Buscamos el OTP activo.
  const { data: otp } = await db
    .from("otp_activos")
    .select("codigo, expira_at, intentos")
    .eq("placa", placa)
    .eq("rol", rol)
    .maybeSingle();

  // Sin OTP, expirado o incorrecto => mensaje genérico (RNF-05) + registrar fallo.
  if (!otp) {
    await registrarIntento(db, placa, rol, false);
    return NextResponse.json(
      { error: "Código inválido o expirado. Solicita uno nuevo." },
      { status: 401 }
    );
  }

  if (aFecha(otp.expira_at).getTime() < Date.now()) {
    await db.from("otp_activos").delete().eq("placa", placa).eq("rol", rol);
    await registrarIntento(db, placa, rol, false);
    return NextResponse.json(
      { error: "El código expiró. Solicita uno nuevo." },
      { status: 401 }
    );
  }

  if (otp.codigo !== codigo) {
    const intentos = (otp.intentos ?? 0) + 1;
    await registrarIntento(db, placa, rol, false);
    if (intentos >= MAX_FALLOS) {
      // RNF-01/RNF-02: tras 3 fallos el código deja de servir.
      await db.from("otp_activos").delete().eq("placa", placa).eq("rol", rol);
    } else {
      await db.from("otp_activos").update({ intentos }).eq("placa", placa).eq("rol", rol);
    }
    return NextResponse.json(
      { error: "Código incorrecto. Verifica e intenta de nuevo." },
      { status: 401 }
    );
  }

  // ---- Código correcto: consumir OTP (RNF-01 un solo uso) ----
  await db.from("otp_activos").delete().eq("placa", placa).eq("rol", rol);
  await registrarIntento(db, placa, rol, true);

  // Datos del trabajador y la cisterna para la sesión.
  const { data: persona } = await db
    .from("personal")
    .select("id, nombre, telefono")
    .eq("placa", placa)
    .eq("rol", rol)
    .eq("activo", true)
    .maybeSingle();

  if (!persona) {
    return NextResponse.json(
      { error: "No se encontró el personal asociado." },
      { status: 404 }
    );
  }

  const { data: cisterna } = await db
    .from("cisternas")
    .select("item")
    .eq("placa", placa)
    .maybeSingle();

  // RNF-03 — una sola sesión activa por placa+rol: borrar las anteriores.
  await db.from("sesiones_activas").delete().eq("placa", placa).eq("rol", rol);

  const token = firmarJwt({ placa, rol, personal_id: persona.id });
  const expira_at = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const { error: errSesion } = await db.from("sesiones_activas").insert({
    token,
    personal_id: persona.id,
    placa,
    rol,
    expira_at,
  });

  if (errSesion) {
    return NextResponse.json(
      { error: "No se pudo crear la sesión. Intenta de nuevo." },
      { status: 500 }
    );
  }

  // RNF-11 — trazabilidad del inicio de sesión.
  await db.from("auditoria").insert({
    placa,
    rol,
    evento: "login",
    detalle: { personal_id: persona.id },
  });

  return NextResponse.json({
    token,
    usuario: { nombre: persona.nombre, rol, telefono: persona.telefono },
    placa,
    item: cisterna?.item ?? null,
  });
}
