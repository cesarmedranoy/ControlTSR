"use server";

import { revalidatePath } from "next/cache";
import { getAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";
import { cargarReporte, esTablaFaltante } from "@/lib/reportes";
import type { EstadoAccion } from "../acciones";

/**
 * Correcciones de reportes (HU-14) y cierre para SEDAPAL (HU-15).
 * Antes de cada cambio se guarda una versión de la página; si el cambio falla,
 * la versión se descarta y la página queda como estaba.
 */

const BUCKET = "fotos-viajes";
const MAX_FOTO_MB = 8;
const SIN_SESION = "Tu sesión de administrador expiró. Vuelve a iniciar sesión.";
const SIN_MIGRACION =
  "Falta aplicar la migración 0006_revision_reportes.sql en Supabase (SQL Editor).";

function ok(): EstadoAccion {
  revalidatePath("/", "layout");
  return { ok: true, ts: Date.now() };
}
function falla(error: string): EstadoAccion {
  return { ok: false, error, ts: Date.now() };
}

async function viajeDe(viajeId: number) {
  const { data } = await supabaseAdmin()
    .from("viajes")
    .select("id, placa, item, fecha, numero_viaje, estado, foto_llenado_url")
    .eq("id", viajeId)
    .maybeSingle();
  return data;
}

/** Guarda la página actual como nueva versión. Devuelve su id (o un error). */
async function guardarVersion(viajeId: number, cambio: string, admin: string) {
  const db = supabaseAdmin();
  const [{ data: actual }, { data: ultima, error: errV }] = await Promise.all([
    db.from("fotos_reporte").select("*").eq("viaje_id", viajeId).maybeSingle(),
    db
      .from("reporte_versiones")
      .select("version")
      .eq("viaje_id", viajeId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (esTablaFaltante(errV)) return { error: SIN_MIGRACION };

  const { data, error } = await db
    .from("reporte_versiones")
    .insert({
      viaje_id: viajeId,
      version: (ultima?.version ?? 0) + 1,
      cambio,
      datos: actual ?? null,
      admin_email: admin,
    })
    .select("id")
    .single();
  if (error) return { error: `No se pudo guardar la versión: ${error.message}` };
  return { id: data.id as number };
}

async function descartarVersion(id: number) {
  await supabaseAdmin().from("reporte_versiones").delete().eq("id", id);
}

/** Cualquier corrección invalida la marca de "listo para SEDAPAL" del reporte. */
async function quitarMarca(viaje: { placa: string; item: number | null; fecha: string }) {
  const db = supabaseAdmin();
  const { data: contratos } = await db
    .from("contratos")
    .select("id")
    .eq("item", viaje.item ?? -1)
    .lte("fecha_inicio", viaje.fecha)
    .gte("fecha_fin", viaje.fecha);
  const ids = (contratos ?? []).map((c) => c.id);
  if (ids.length) {
    await db.from("reportes_revision").delete().eq("placa", viaje.placa).in("contrato_id", ids);
  }
}

async function auditar(evento: string, admin: string, placa: string, viajeId: number | null, detalle: object) {
  await supabaseAdmin()
    .from("auditoria")
    .insert({ placa, evento, viaje_id: viajeId, detalle: { admin, ...detalle } });
}

/** Llama al servicio de reportes para volver a estampar la página. */
async function reestampar(body: Record<string, unknown>): Promise<string | null> {
  const base = process.env.REPORTES_URL || "http://localhost:8000";
  try {
    const r = await fetch(`${base}/reestampar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
    if (r.ok) return null;
    const j = await r.json().catch(() => ({}));
    return `El servicio de reportes rechazó el cambio: ${j.detail ?? r.status}`;
  } catch {
    return "El servicio de reportes no está disponible. Verifica que Docker esté corriendo.";
  }
}

// --------------------------------------------------------------------------

export async function reemplazarFoto(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const viajeId = Number(fd.get("viaje_id"));
  const archivo = fd.get("foto");
  const viaje = await viajeDe(viajeId);
  if (!viaje) return falla("No se encontró el viaje.");
  if (!(archivo instanceof File) || archivo.size === 0) return falla("Selecciona una foto.");
  if (!archivo.type.startsWith("image/")) return falla("El archivo debe ser una imagen (JPG o PNG).");
  if (archivo.size > MAX_FOTO_MB * 1024 * 1024)
    return falla(`La foto pesa más de ${MAX_FOTO_MB} MB.`);

  const db = supabaseAdmin();
  const ext = archivo.type === "image/png" ? "png" : "jpg";
  const path = `${viaje.placa}/${viaje.fecha}/${viaje.id}/llenado_corregida_${Date.now()}.${ext}`;
  const { error: errUp } = await db.storage
    .from(BUCKET)
    .upload(path, Buffer.from(await archivo.arrayBuffer()), { contentType: archivo.type });
  if (errUp) return falla(`No se pudo subir la foto: ${errUp.message}`);
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  const version = await guardarVersion(viajeId, "Foto reemplazada", admin.email);
  if ("error" in version) return falla(version.error!);

  const sinFotoPrevia = !viaje.foto_llenado_url || viaje.foto_llenado_url.trim() === "";
  if (sinFotoPrevia) {
    await db.from("viajes").update({ foto_llenado_url: url }).eq("id", viajeId);
  }
  const error = await reestampar({ viaje_id: viajeId, url_original: url });
  if (error) {
    await descartarVersion(version.id);
    if (sinFotoPrevia) await db.from("viajes").update({ foto_llenado_url: "" }).eq("id", viajeId);
    return falla(error);
  }

  await quitarMarca(viaje);
  await auditar("reporte_corregido", admin.email, viaje.placa, viajeId, {
    cambio: sinFotoPrevia ? "Foto agregada" : "Foto reemplazada",
    numero_viaje: viaje.numero_viaje,
  });
  return ok();
}

export async function editarDatosPagina(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const viajeId = Number(fd.get("viaje_id"));
  const direccion = String(fd.get("direccion") ?? "").trim();
  const distrito = String(fd.get("distrito") ?? "").trim();
  const provincia = String(fd.get("provincia") ?? "").trim();
  const hora = String(fd.get("hora") ?? "").trim();

  const viaje = await viajeDe(viajeId);
  if (!viaje) return falla("No se encontró el viaje.");
  if (direccion.length < 3) return falla("Escribe la dirección donde se tomó la foto.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return falla("Indica la hora en formato HH:MM.");

  const version = await guardarVersion(viajeId, "Datos corregidos", admin.email);
  if ("error" in version) return falla(version.error!);

  const error = await reestampar({
    viaje_id: viajeId,
    direccion,
    distrito: distrito || null,
    provincia: provincia || null,
    // La hora se mantiene en el día del viaje para no mover la página de lugar.
    capturada_at: `${viaje.fecha}T${hora}:00-05:00`,
  });
  if (error) {
    await descartarVersion(version.id);
    return falla(error);
  }

  await quitarMarca(viaje);
  await auditar("reporte_corregido", admin.email, viaje.placa, viajeId, {
    cambio: "Datos corregidos",
    numero_viaje: viaje.numero_viaje,
  });
  return ok();
}

export async function procesarPagina(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const viajeId = Number(fd.get("viaje_id"));
  const viaje = await viajeDe(viajeId);
  if (!viaje) return falla("No se encontró el viaje.");

  const version = await guardarVersion(viajeId, "Foto procesada", admin.email);
  if ("error" in version) return falla(version.error!);
  const error = await reestampar({ viaje_id: viajeId });
  if (error) {
    await descartarVersion(version.id);
    return falla(error);
  }
  await quitarMarca(viaje);
  return ok();
}

export async function descartarFoto(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const viajeId = Number(fd.get("viaje_id"));
  const viaje = await viajeDe(viajeId);
  if (!viaje) return falla("No se encontró el viaje.");
  if (viaje.estado === "completado")
    return falla("El viaje está completado: su foto forma parte del reporte y no se descarta.");

  const version = await guardarVersion(viajeId, "Foto sin viaje descartada", admin.email);
  if ("error" in version) return falla(version.error!);
  const { error } = await supabaseAdmin().from("fotos_reporte").delete().eq("viaje_id", viajeId);
  if (error) {
    await descartarVersion(version.id);
    return falla(`No se pudo descartar: ${error.message}`);
  }
  await quitarMarca(viaje);
  await auditar("reporte_corregido", admin.email, viaje.placa, viajeId, {
    cambio: "Foto sin viaje descartada",
    numero_viaje: viaje.numero_viaje,
  });
  return ok();
}

export async function restaurarVersion(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const versionId = Number(fd.get("version_id"));
  if (!versionId) return falla("Selecciona la versión que quieres restaurar.");
  const db = supabaseAdmin();
  const { data: v } = await db
    .from("reporte_versiones")
    .select("id, viaje_id, version, datos")
    .eq("id", versionId)
    .maybeSingle();
  if (!v) return falla("No se encontró la versión.");
  const viaje = await viajeDe(v.viaje_id);
  if (!viaje) return falla("No se encontró el viaje.");

  const respaldo = await guardarVersion(v.viaje_id, `Antes de restaurar la versión ${v.version}`, admin.email);
  if ("error" in respaldo) return falla(respaldo.error!);

  let error: string | null = null;
  if (!v.datos) {
    const r = await db.from("fotos_reporte").delete().eq("viaje_id", v.viaje_id);
    error = r.error?.message ?? null;
  } else {
    const { id: _id, created_at: _creado, ...fila } = v.datos as Record<string, unknown>;
    void _id;
    void _creado;
    const r = await db.from("fotos_reporte").upsert(fila, { onConflict: "viaje_id" });
    error = r.error?.message ?? null;
  }
  if (error) {
    await descartarVersion(respaldo.id);
    return falla(`No se pudo restaurar: ${error}`);
  }

  await quitarMarca(viaje);
  await auditar("reporte_corregido", admin.email, viaje.placa, v.viaje_id, {
    cambio: `Versión ${v.version} restaurada`,
    numero_viaje: viaje.numero_viaje,
  });
  return ok();
}

export async function marcarListo(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const placa = String(fd.get("placa") ?? "");
  const contratoId = Number(fd.get("contrato_id"));
  const reporte = await cargarReporte(placa, contratoId);
  if (!reporte) return falla("No se encontró el reporte.");
  if (reporte.migracionPendiente) return falla(SIN_MIGRACION);
  if (reporte.pendientes.length > 0)
    return falla(`Aún hay ${reporte.pendientes.length} pendiente(s) por corregir.`);
  if (reporte.paginas.length === 0) return falla("El reporte no tiene páginas.");

  const { error } = await supabaseAdmin()
    .from("reportes_revision")
    .upsert({ placa, contrato_id: contratoId, marcado_por: admin.email, marcado_at: new Date().toISOString() });
  if (error) return falla(`No se pudo marcar: ${error.message}`);

  await auditar("reporte_listo", admin.email, placa, null, {
    numero: reporte.contrato.numero,
    paginas: reporte.paginas.length,
  });
  return ok();
}

export async function reabrirReporte(_prev: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);

  const placa = String(fd.get("placa") ?? "");
  const contratoId = Number(fd.get("contrato_id"));
  const { error } = await supabaseAdmin()
    .from("reportes_revision")
    .delete()
    .eq("placa", placa)
    .eq("contrato_id", contratoId);
  if (error) return falla(`No se pudo reabrir: ${error.message}`);
  await auditar("reporte_reabierto", admin.email, placa, null, { contrato_id: contratoId });
  return ok();
}
