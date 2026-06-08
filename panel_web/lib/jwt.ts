import crypto from "crypto";

/**
 * JWT mínimo (HS256) sin dependencias externas, para las sesiones de la app
 * móvil (RF-01). El token se firma con JWT_SECRET y se valida en el backend.
 */
function secret(): string {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) {
    throw new Error("JWT_SECRET no configurado o demasiado corto en .env.local.");
  }
  return s;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export interface SesionPayload {
  placa: string;
  rol: string;
  personal_id: number;
}

export function firmarJwt(
  payload: SesionPayload,
  expiresInSec = 60 * 60 * 24 * 30 // 30 días
): string {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSec };

  const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(body))}`;
  const sig = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

/** Devuelve el payload si el token es válido y no expiró; si no, null. */
export function verificarJwt(token: string): (SesionPayload & { exp: number }) | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [h, p, sig] = partes;

  const esperado = crypto
    .createHmac("sha256", secret())
    .update(`${h}.${p}`)
    .digest("base64url");

  // Comparación en tiempo constante para evitar timing attacks.
  const a = Buffer.from(sig);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const body = JSON.parse(Buffer.from(p, "base64url").toString());
    if (typeof body.exp === "number" && body.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return body;
  } catch {
    return null;
  }
}
