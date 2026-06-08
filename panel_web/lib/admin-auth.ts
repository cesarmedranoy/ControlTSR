import crypto from "crypto";
import { cookies } from "next/headers";

/**
 * Sesión del administrador del panel web. Tras validar las credenciales con
 * Supabase Auth, se emite una cookie firmada (HMAC) con el email del admin.
 */
export const COOKIE_ADMIN = "admin_sesion";

function secret(): string {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET no configurado.");
  return s;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export function firmarAdmin(email: string, expiresInSec = 60 * 60 * 12): string {
  const body = { email, exp: Math.floor(Date.now() / 1000) + expiresInSec };
  const p = b64url(JSON.stringify(body));
  const sig = crypto.createHmac("sha256", secret()).update(p).digest("base64url");
  return `${p}.${sig}`;
}

export function verificarAdmin(token: string): { email: string } | null {
  const partes = token.split(".");
  if (partes.length !== 2) return null;
  const [p, sig] = partes;
  const esperado = crypto.createHmac("sha256", secret()).update(p).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(Buffer.from(p, "base64url").toString());
    if (body.exp < Math.floor(Date.now() / 1000)) return null;
    return { email: body.email };
  } catch {
    return null;
  }
}

/** Lee la cookie de sesión del admin (en server components). */
export async function getAdmin(): Promise<{ email: string } | null> {
  const store = await cookies();
  const token = store.get(COOKIE_ADMIN)?.value;
  if (!token) return null;
  return verificarAdmin(token);
}
