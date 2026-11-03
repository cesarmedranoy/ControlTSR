import { supabaseAdmin } from "../supabase";
import { aFecha } from "../fechas";
import { LIMITE_DIARIO } from "../viajes";

/**
 * Única consulta del asistente de la app móvil. Solo ve la placa y el rol de
 * la sesión (nunca datos de otra cisterna) y lo justo para guiar al usuario:
 * su unidad, sus viajes de hoy y qué le falta al viaje en curso.
 */

const ZONA = "America/Lima";
const hoyLima = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
const hora = (iso: string | null) =>
  iso ? aFecha(iso).toLocaleTimeString("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }) : null;
const hay = (url: string | null) => !!url && url.trim() !== "";

export const DEFINICIONES_APP = [
  {
    type: "function",
    function: {
      name: "mi_situacion",
      description:
        "Situación del usuario que pregunta: su cisterna (placa, ítem, estado), sus viajes de hoy, cuántos le quedan, el viaje en curso con lo que le falta para finalizarlo y sus destinos disponibles.",
      parameters: { type: "object", properties: {} },
    },
  },
] as const;

export function ejecutorApp(placa: string, rol: string) {
  return async (nombre: string) => {
    if (nombre !== "mi_situacion") return JSON.stringify({ error: "Consulta no disponible" });
    try {
      const db = supabaseAdmin();
      const hoy = hoyLima();
      const [{ data: cisterna }, { data: viajes }, { data: persona }] = await Promise.all([
        db.from("cisternas").select("placa, item, estado").eq("placa", placa).maybeSingle(),
        db
          .from("viajes")
          .select("numero_viaje, estado, inicio_at, foto_llenado_url, foto_conformidad_url, destinos:destino_id (nombre)")
          .eq("placa", placa)
          .eq("fecha", hoy)
          .order("numero_viaje"),
        db.from("personal").select("nombre").eq("placa", placa).eq("rol", rol).maybeSingle(),
      ]);
      const { data: destinos } = await db
        .from("destinos")
        .select("nombre")
        .eq("item", cisterna?.item ?? 0)
        .eq("activo", true);

      const vs = viajes ?? [];
      const validos = vs.filter((v) => v.estado !== "cancelado");
      const enCurso = vs.find((v) => v.estado === "en_curso");
      const destino = (v: (typeof vs)[number]) => {
        const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
        return d?.nombre ?? null;
      };
      return JSON.stringify({
        usuario: { nombre: persona?.nombre ?? null, rol },
        cisterna,
        hoy: {
          fecha: hoy,
          viajes: validos.length,
          completados: vs.filter((v) => v.estado === "completado").length,
          cancelados: vs.filter((v) => v.estado === "cancelado").length,
          quedan_por_registrar: Math.max(0, LIMITE_DIARIO - validos.length),
        },
        viaje_en_curso: enCurso
          ? {
              numero: enCurso.numero_viaje,
              destino: destino(enCurso),
              inicio: hora(enCurso.inicio_at),
              tiene_foto_llenado: hay(enCurso.foto_llenado_url),
              tiene_foto_conformidad: hay(enCurso.foto_conformidad_url),
              falta_para_finalizar: hay(enCurso.foto_llenado_url)
                ? hay(enCurso.foto_conformidad_url)
                  ? "nada"
                  : "foto de conformidad o escribir la justificación"
                : "foto de llenado (obligatoria)",
            }
          : null,
        destinos_disponibles: (destinos ?? []).map((d) => d.nombre),
      });
    } catch (e) {
      return JSON.stringify({ error: e instanceof Error ? e.message : "Error al consultar" });
    }
  };
}
