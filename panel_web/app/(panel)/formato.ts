import type { Tono } from "./ui";
import { aFecha } from "@/lib/fechas";

const ZONA = "America/Lima";
const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Fecha de hoy en Lima como "YYYY-MM-DD" (mismo formato que viajes.fecha). */
export function hoyLima() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
}

/** Suma (o resta) días a una fecha "YYYY-MM-DD". */
export function sumarDias(fecha: string, dias: number) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "2026-10-28" → "28 oct 2026". */
export function fechaCorta(f: string | null) {
  if (!f) return "—";
  const [y, m, d] = f.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return f;
  return `${d} ${MES_CORTO[m - 1]} ${y}`;
}

export function hora(iso: string | null) {
  if (!iso) return "—";
  try {
    return aFecha(iso).toLocaleTimeString("es-PE", {
      timeZone: ZONA,
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function fechaHora(iso: string | null, conSegundos = false) {
  if (!iso) return "—";
  try {
    return aFecha(iso).toLocaleString("es-PE", {
      timeZone: ZONA,
      dateStyle: "medium",
      timeStyle: conSegundos ? "medium" : "short",
    });
  } catch {
    return "—";
  }
}

export function estadoViaje(estado: string): { txt: string; tono: Tono } {
  if (estado === "completado") return { txt: "Completado", tono: "ok" };
  if (estado === "en_curso") return { txt: "En curso", tono: "accent" };
  return { txt: "Cancelado", tono: "muted" };
}
