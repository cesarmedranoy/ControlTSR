"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

/**
 * Mantiene TODO el panel actualizado en vivo, sin recargar a mano.
 *
 * Funciona como un "trigger": se suscribe por Supabase Realtime a los cambios
 * de las tablas clave (viajes, fotos, GPS, auditoría) y, en cuanto ocurre una
 * acción en la app del chofer, refresca los datos del panel al instante
 * (router.refresh() vuelve a ejecutar los componentes de servidor).
 *
 * Incluye un refresco de respaldo por intervalo, por si Realtime no estuviera
 * habilitado en el proyecto: en el peor caso los datos llegan en pocos segundos.
 */
export default function AutoRefresh({ fallbackMs = 4000 }: { fallbackMs?: number }) {
  const router = useRouter();
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Agrupa varios cambios seguidos en un solo refresh (evita parpadeos).
    const refrescar = () => {
      if (pendiente.current) return;
      pendiente.current = setTimeout(() => {
        pendiente.current = null;
        router.refresh();
      }, 350);
    };

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    // ---- Trigger en tiempo real (Supabase Realtime) ----
    let limpiarRealtime = () => {};
    if (url && key) {
      const supabase = createClient(url, key, {
        auth: { persistSession: false },
        realtime: { params: { eventsPerSecond: 5 } },
      });
      const canal = supabase
        .channel("panel-cambios")
        .on("postgres_changes", { event: "*", schema: "public", table: "viajes" }, refrescar)
        .on("postgres_changes", { event: "*", schema: "public", table: "fotos_reporte" }, refrescar)
        .on("postgres_changes", { event: "*", schema: "public", table: "ubicaciones_gps" }, refrescar)
        .on("postgres_changes", { event: "*", schema: "public", table: "auditoria" }, refrescar)
        .subscribe();
      limpiarRealtime = () => {
        supabase.removeChannel(canal);
      };
    }

    // ---- Respaldo: refresco periódico (por si Realtime no está activo) ----
    const intervalo = setInterval(() => router.refresh(), fallbackMs);

    // ---- Al volver a la pestaña, refrescar de inmediato ----
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (pendiente.current) clearTimeout(pendiente.current);
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", onVisible);
      limpiarRealtime();
    };
  }, [router, fallbackMs]);

  return null;
}
