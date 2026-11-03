import type { Tono } from "../ui";

export type EstadoLote = "en_cola" | "leyendo" | "analizando" | "listo" | "generado" | "error";

export type Resumen = {
  fecha: string;
  hojas: number;
  beneficiarios: number;
  existentes: number;
  corregidos: number;
  nuevos: number;
  base_corregida: number;
  datos_cambiados: number;
  para_revisar: number;
  prioridad: { Alta: number; Media: number; Baja: number };
  corregidos_por_persona: number;
};

export type Lote = {
  id: string;
  fecha: string;
  estado: EstadoLote;
  creado_at: string;
  creado_por?: string;
  archivos: string[];
  plantilla: string;
  progreso?: { hechas: number; total: number };
  resumen?: Resumen;
  error?: string;
  generado_at?: string;
  generado_por?: string;
};

export const ESTADO: Record<EstadoLote, { txt: string; tono: Tono }> = {
  en_cola: { txt: "En cola", tono: "muted" },
  leyendo: { txt: "Leyendo con IA", tono: "accent" },
  analizando: { txt: "Analizando", tono: "accent" },
  listo: { txt: "Listo para revisar", tono: "brand" },
  generado: { txt: "Excel generado", tono: "ok" },
  error: { txt: "Error", tono: "danger" },
};

export const EN_PROCESO: EstadoLote[] = ["en_cola", "leyendo", "analizando"];

export const API = "/api/admin/conformidades/lotes";
