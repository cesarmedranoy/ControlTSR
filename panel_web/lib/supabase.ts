import { createClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase del lado del servidor (service role).
 *
 * Se usa SOLO dentro de las API routes del backend (app/api/**). Tiene
 * privilegios elevados y omite las políticas RLS, por lo que su clave nunca
 * debe exponerse al navegador. Toda la lógica de negocio (validaciones,
 * límites, decisiones) vive en el backend que usa este cliente.
 */
let cliente: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (cliente) return cliente;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno (.env.local)."
    );
  }

  cliente = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}
