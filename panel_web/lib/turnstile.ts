/**
 * Cloudflare Turnstile ("no soy un robot") — verificación en el servidor.
 *
 * El cliente (panel web o app móvil) resuelve el desafío y manda el token en
 * `turnstile_token`; aquí se valida contra Cloudflare con la clave secreta.
 *
 * - Si TURNSTILE_SECRET_KEY no está definida, la verificación queda DESACTIVADA
 *   (útil en desarrollo). En producción hay que definirla.
 * - Si está definida y Cloudflare no responde, se rechaza (falla cerrado).
 */
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const MENSAJE_TURNSTILE =
  "No pudimos verificar que no eres un robot. Inténtalo de nuevo.";

export function turnstileActivo(): boolean {
  return !!process.env.TURNSTILE_SECRET_KEY;
}

/** IP real del cliente (detrás de Cloudflare viene en CF-Connecting-IP). */
export function ipDelCliente(req: Request): string | null {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null
  );
}

export async function verificarTurnstile(
  token: unknown,
  ip?: string | null
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return false;
  }
  try {
    const form = new URLSearchParams({ secret, response: token });
    if (ip) form.set("remoteip", ip);
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error("Turnstile: no se pudo verificar el token:", e);
    return false;
  }
}
