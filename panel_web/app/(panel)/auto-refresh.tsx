"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

/**
 * Mantiene TODO el panel actualizado en vivo, instantáneo y fluido.
 *
 * - TRIGGER en tiempo real (Supabase Realtime): se suscribe a `avisos_panel`,
 *   que los triggers de la base actualizan cuando cambian viajes, fotos,
 *   reportes, auditoría o cisternas (migración 0007). Ese aviso solo trae el
 *   nombre de la tabla y la hora: los datos nunca viajan con la clave pública.
 *   El panel se refresca al instante (router.refresh() re-ejecuta solo los
 *   componentes de servidor, sin recargar la página ni perder el scroll).
 * - Respaldo ADAPTATIVO: si Realtime está activo, el respaldo se relaja (12 s,
 *   solo por seguridad). Si Realtime NO está habilitado, el respaldo va rápido
 *   (2 s) para que igual se sienta ágil.
 *
 * No incluye `ubicaciones_gps` a propósito: el mapa tiene su propio refresco en
 * vivo, así no se recarga toda la página por cada punto GPS.
 */
const FALLBACK_SIN_REALTIME = 2000;
const FALLBACK_CON_REALTIME = 12000;

export default function AutoRefresh() {
  const router = useRouter();
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalo = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Agrupa ráfagas de cambios en un solo refresh (fluido, sin parpadeo).
    const refrescar = () => {
      if (pendiente.current) return;
      pendiente.current = setTimeout(() => {
        pendiente.current = null;
        router.refresh();
      }, 250);
    };

    const setFallback = (ms: number) => {
      if (intervalo.current) clearInterval(intervalo.current);
      intervalo.current = setInterval(() => router.refresh(), ms);
    };
    setFallback(FALLBACK_SIN_REALTIME);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let limpiarRealtime = () => {};
    if (url && key) {
      const supabase = createClient(url, key, {
        auth: { persistSession: false },
        realtime: { params: { eventsPerSecond: 10 } },
      });
      const canal = supabase
        .channel("panel-cambios")
        .on("postgres_changes", { event: "*", schema: "public", table: "avisos_panel" }, refrescar);
      canal.subscribe((status) => {
        // Si Realtime conecta, el respaldo se relaja (instantáneo por push).
        if (status === "SUBSCRIBED") setFallback(FALLBACK_CON_REALTIME);
      });
      limpiarRealtime = () => {
        supabase.removeChannel(canal).catch(() => {});
      };
    }

    // Al volver a la pestaña, refrescar de inmediato.
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (pendiente.current) clearTimeout(pendiente.current);
      if (intervalo.current) clearInterval(intervalo.current);
      document.removeEventListener("visibilitychange", onVisible);
      limpiarRealtime();
    };
  }, [router]);

  return null;
}
