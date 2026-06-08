import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getAdmin } from "@/lib/admin-auth";

/**
 * Posiciones GPS en vivo para el mapa del panel (RF-04 monitoreo).
 *
 * Optimización de rendimiento: solo se muestran las cisternas que están
 * REALMENTE en trayectoria, es decir, con un viaje en curso Y un punto GPS
 * reciente (dentro de la ventana). Las unidades que dejaron de operar (p. ej.
 * de noche) no se consultan ni se pintan, evitando marcadores y carga inútil.
 */
const VENTANA_MIN = 20; // minutos: un camión es "activo" si reportó GPS hace <20 min

export async function GET() {
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const db = supabaseAdmin();
  const corte = new Date(Date.now() - VENTANA_MIN * 60 * 1000).toISOString();

  // Solo puntos GPS RECIENTES (la ventana acota la consulta y descarta histórico).
  const { data: puntos } = await db
    .from("ubicaciones_gps")
    .select(
      "lat, lng, registrado_at, viajes:viaje_id (placa, estado, numero_viaje, destinos:destino_id (nombre))"
    )
    .gte("registrado_at", corte)
    .order("registrado_at", { ascending: false })
    .limit(300);

  // Última posición por placa, SOLO de viajes en curso (en trayectoria).
  const porPlaca = new Map<string, Record<string, unknown>>();
  for (const p of puntos ?? []) {
    const v = Array.isArray(p.viajes) ? p.viajes[0] : p.viajes;
    if (!v?.placa || v.estado !== "en_curso" || porPlaca.has(v.placa)) continue;
    const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
    porPlaca.set(v.placa, {
      placa: v.placa,
      lat: p.lat,
      lng: p.lng,
      estado: v.estado,
      numero_viaje: v.numero_viaje,
      destino: d?.nombre ?? null,
      registrado_at: p.registrado_at,
    });
  }

  const camiones = Array.from(porPlaca.values());

  // Los destinos solo se envían si hay actividad (si no hay camiones, el mapa
  // queda en reposo y no se carga nada innecesario).
  let destinos: { nombre: string; lat: number; lng: number }[] = [];
  if (camiones.length > 0) {
    const { data } = await db
      .from("destinos")
      .select("nombre, lat, lng")
      .eq("activo", true);
    destinos = (data ?? []).filter(
      (d) => d.lat != null && d.lng != null
    ) as { nombre: string; lat: number; lng: number }[];
  }

  return NextResponse.json({
    camiones,
    destinos,
    activos: camiones.length,
    ventana_min: VENTANA_MIN,
  });
}
