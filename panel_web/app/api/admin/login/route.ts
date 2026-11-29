import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { firmarAdmin, COOKIE_ADMIN } from "@/lib/admin-auth";
import { verificarTurnstile, ipDelCliente, MENSAJE_TURNSTILE } from "@/lib/turnstile";

/**
 * Login del administrador del panel web.
 * POST /api/admin/login  body: { email, password }
 *
 * Valida las credenciales con Supabase Auth y que el email esté registrado en
 * la tabla administradores (activo). Si todo bien, emite la cookie de sesión.
 */
export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string; turnstile_token?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  // Anti-bots (Cloudflare Turnstile): antes de consultar Supabase Auth.
  if (!(await verificarTurnstile(body.turnstile_token, ipDelCliente(req)))) {
    return NextResponse.json({ error: MENSAJE_TURNSTILE }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Ingresa email y contraseña." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return NextResponse.json({ error: "Servidor mal configurado." }, { status: 500 });
  }

  // 1) Verificar credenciales con Supabase Auth.
  const authRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!authRes.ok) {
    return NextResponse.json(
      { error: "Email o contraseña incorrectos." },
      { status: 401 }
    );
  }

  // 2) Verificar que sea un administrador autorizado y activo.
  const db = supabaseAdmin();
  const { data: admin } = await db
    .from("administradores")
    .select("email, nombre, activo")
    .eq("email", email)
    .maybeSingle();

  if (!admin || !admin.activo) {
    return NextResponse.json(
      { error: "Esta cuenta no tiene acceso al panel." },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ ok: true, nombre: admin.nombre });
  res.cookies.set(COOKIE_ADMIN, firmarAdmin(email), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
