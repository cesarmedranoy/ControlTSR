"use server";

import { revalidatePath } from "next/cache";
import { getAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * Mutaciones del panel administrativo (HU-03, HU-04, contratos y destinos).
 * Cada acción valida la sesión del admin: las Server Actions son alcanzables
 * por POST directo, no solo desde la UI.
 */
export type EstadoAccion = { ok: boolean; error?: string; ts: number };

const ITEMS = [9, 10];

function ok(): EstadoAccion {
  revalidatePath("/", "layout");
  return { ok: true, ts: Date.now() };
}
function falla(error: string): EstadoAccion {
  return { ok: false, error, ts: Date.now() };
}

const SIN_SESION = "Tu sesión de administrador expiró. Vuelve a iniciar sesión.";

function texto(fd: FormData, campo: string) {
  return String(fd.get(campo) ?? "").trim();
}

function normalizarPlaca(v: string) {
  return v.toUpperCase().replaceAll(/[\s-]/g, "");
}

/** Celular peruano de 9 dígitos → +51XXXXXXXXX; acepta también formato internacional. */
function normalizarTelefono(v: string) {
  const limpio = v.replaceAll(/[\s()-]/g, "");
  if (/^9\d{8}$/.test(limpio)) return `+51${limpio}`;
  if (/^51\d{9}$/.test(limpio)) return `+${limpio}`;
  return limpio;
}

function mensajeDb(error: { code?: string; message: string }) {
  if (error.code === "23505") return "Ya existe un registro con esos datos.";
  if (error.code === "23514") return "Algún valor no está permitido por las reglas de la base de datos.";
  if (error.code === "23503") return "El registro está relacionado con otros datos y no se puede modificar así.";
  return `No se pudo guardar: ${error.message}`;
}

async function auditar(
  evento: string,
  admin: { email: string },
  datos: { placa?: string | null; detalle?: Record<string, unknown> } = {}
) {
  await supabaseAdmin()
    .from("auditoria")
    .insert({
      placa: datos.placa ?? null,
      evento,
      detalle: { admin: admin.email, ...(datos.detalle ?? {}) },
    });
}

// --------------------------------------------------------------------------
// Cisternas y personal (HU-04)
// --------------------------------------------------------------------------

type Tripulante = { nombre: string; dni: string; telefono: string };

function leerTripulante(fd: FormData, rol: "chofer" | "ayudante"): Tripulante {
  return {
    nombre: texto(fd, `${rol}_nombre`),
    dni: texto(fd, `${rol}_dni`),
    telefono: normalizarTelefono(texto(fd, `${rol}_telefono`)),
  };
}

function validarTripulante(t: Tripulante, etiqueta: string, obligatorio: boolean) {
  const vacio = !t.nombre && !t.dni && !t.telefono;
  if (vacio) return obligatorio ? `Completa los datos del ${etiqueta}.` : null;
  if (t.nombre.length < 3) return `Escribe el nombre completo del ${etiqueta}.`;
  if (t.dni && !/^\d{8}$/.test(t.dni)) return `El DNI del ${etiqueta} debe tener 8 dígitos.`;
  if (!/^\+\d{8,15}$/.test(t.telefono))
    return `El celular del ${etiqueta} no es válido. Usa 9 dígitos (ej. 987654321).`;
  return null;
}

export async function guardarCisterna(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();

  const modo = texto(fd, "modo") === "editar" ? "editar" : "crear";
  const placa = normalizarPlaca(texto(fd, "placa"));
  const item = Number(texto(fd, "item"));
  const capacidad = Number(texto(fd, "capacidad_litros"));
  const estado = texto(fd, "estado") === "mantenimiento" ? "mantenimiento" : "operativa";
  const chofer = leerTripulante(fd, "chofer");
  const ayudante = leerTripulante(fd, "ayudante");

  if (!/^[A-Z0-9]{6}$/.test(placa))
    return falla("La placa debe tener 6 caracteres (letras y números), por ejemplo B2V826.");
  if (!ITEMS.includes(item)) return falla("Selecciona el ítem del contrato.");
  if (!Number.isInteger(capacidad) || capacidad <= 0)
    return falla("La capacidad debe ser un número entero de litros mayor a 0.");
  const errChofer = validarTripulante(chofer, "chofer", true);
  if (errChofer) return falla(errChofer);
  const errAyudante = validarTripulante(ayudante, "ayudante", false);
  if (errAyudante) return falla(errAyudante);

  if (modo === "crear") {
    const { data: existe } = await db.from("cisternas").select("placa").eq("placa", placa).maybeSingle();
    if (existe) return falla(`La placa ${placa} ya está registrada.`);
    const { error } = await db
      .from("cisternas")
      .insert({ placa, item, capacidad_litros: capacidad, estado, activo: true });
    if (error) return falla(mensajeDb(error));
  } else {
    const { error } = await db
      .from("cisternas")
      .update({ item, capacidad_litros: capacidad, estado, updated_at: new Date().toISOString() })
      .eq("placa", placa);
    if (error) return falla(mensajeDb(error));
  }

  const { data: actuales } = await db.from("personal").select("id, rol").eq("placa", placa);
  for (const [rol, t] of [
    ["chofer", chofer],
    ["ayudante", ayudante],
  ] as const) {
    const actual = (actuales ?? []).find((p) => p.rol === rol);
    if (!t.nombre) {
      if (actual) {
        await db.from("personal").update({ activo: false }).eq("id", actual.id);
        await db.from("sesiones_activas").delete().eq("placa", placa).eq("rol", rol);
      }
      continue;
    }
    const fila = { nombre: t.nombre, dni: t.dni || null, telefono: t.telefono };
    const { error } = actual
      ? await db.from("personal").update(fila).eq("id", actual.id)
      : await db.from("personal").insert({ ...fila, placa, rol, activo: true });
    if (error) return falla(`Cisterna guardada, pero falló el ${rol}: ${mensajeDb(error)}`);
  }

  await auditar(modo === "crear" ? "cisterna_creada" : "cisterna_editada", admin, {
    placa,
    detalle: { item, capacidad_litros: capacidad, estado },
  });
  return ok();
}

/** Alta/baja de una cisterna. La baja también bloquea el acceso de su personal. */
export async function cambiarEstadoCisterna(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();
  const placa = normalizarPlaca(texto(fd, "placa"));
  const activo = texto(fd, "activo") === "true";

  const { error } = await db
    .from("cisternas")
    .update({ activo, updated_at: new Date().toISOString() })
    .eq("placa", placa);
  if (error) return falla(mensajeDb(error));

  await db.from("personal").update({ activo }).eq("placa", placa);
  if (!activo) await db.from("sesiones_activas").delete().eq("placa", placa);

  await auditar(activo ? "cisterna_activada" : "cisterna_desactivada", admin, { placa });
  return ok();
}

/** Habilita o bloquea el acceso de un trabajador; al bloquear cierra su sesión. */
export async function cambiarEstadoPersonal(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();
  const id = Number(texto(fd, "id"));
  const activo = texto(fd, "activo") === "true";

  const { data: persona, error } = await db
    .from("personal")
    .update({ activo })
    .eq("id", id)
    .select("placa, rol, nombre")
    .maybeSingle();
  if (error) return falla(mensajeDb(error));
  if (!persona) return falla("No se encontró al trabajador.");

  if (!activo) {
    await db.from("sesiones_activas").delete().eq("placa", persona.placa).eq("rol", persona.rol);
  }
  await auditar(activo ? "personal_habilitado" : "personal_bloqueado", admin, {
    placa: persona.placa,
    detalle: { rol: persona.rol, nombre: persona.nombre },
  });
  return ok();
}

// --------------------------------------------------------------------------
// Sesiones (HU-03)
// --------------------------------------------------------------------------

export async function cerrarSesion(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();
  const placa = normalizarPlaca(texto(fd, "placa"));
  const rol = texto(fd, "rol");
  if (!placa || (rol !== "chofer" && rol !== "ayudante")) return falla("Sesión no válida.");

  const { data: sesiones, error } = await db
    .from("sesiones_activas")
    .delete()
    .eq("placa", placa)
    .eq("rol", rol)
    .select("placa");
  if (error) return falla(mensajeDb(error));
  if (!sesiones?.length) return falla("La sesión ya no existe.");

  await auditar("sesion_cerrada_admin", admin, { placa, detalle: { rol } });
  return ok();
}

// --------------------------------------------------------------------------
// Contratos SEDAPAL (uno vigente por ítem)
// --------------------------------------------------------------------------

export async function guardarContrato(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();

  const id = Number(texto(fd, "id")) || null;
  const item = Number(texto(fd, "item"));
  const numero = texto(fd, "numero").toUpperCase();
  const zona = texto(fd, "zona");
  const fecha_inicio = texto(fd, "fecha_inicio");
  const fecha_fin = texto(fd, "fecha_fin");
  const activo = fd.get("activo") === "on";

  if (!ITEMS.includes(item)) return falla("Selecciona el ítem del contrato.");
  if (numero.length < 3) return falla("Escribe el número del contrato (ej. CTR-2027-09).");
  if (!fecha_inicio || !fecha_fin) return falla("Indica la fecha de inicio y de fin.");
  if (fecha_fin < fecha_inicio) return falla("La fecha de fin no puede ser anterior a la de inicio.");

  const fila = { item, numero, zona: zona || null, fecha_inicio, fecha_fin, activo };
  const { data, error } = id
    ? await db.from("contratos").update(fila).eq("id", id).select("id").maybeSingle()
    : await db.from("contratos").insert(fila).select("id").maybeSingle();
  if (error) return falla(mensajeDb(error));

  if (activo && data) {
    await db.from("contratos").update({ activo: false }).eq("item", item).neq("id", data.id);
  }
  await auditar(id ? "contrato_editado" : "contrato_creado", admin, {
    detalle: { numero, item, vigente: activo },
  });
  return ok();
}

export async function cambiarEstadoContrato(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();
  const id = Number(texto(fd, "id"));
  const activo = texto(fd, "activo") === "true";

  const { data: contrato, error } = await db
    .from("contratos")
    .update({ activo })
    .eq("id", id)
    .select("id, item, numero")
    .maybeSingle();
  if (error) return falla(mensajeDb(error));
  if (!contrato) return falla("No se encontró el contrato.");

  if (activo) {
    await db.from("contratos").update({ activo: false }).eq("item", contrato.item).neq("id", id);
  }
  await auditar(activo ? "contrato_activado" : "contrato_finalizado", admin, {
    detalle: { numero: contrato.numero, item: contrato.item },
  });
  return ok();
}

// --------------------------------------------------------------------------
// Destinos por ítem
// --------------------------------------------------------------------------

function coordenada(v: string, min: number, max: number) {
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : Number.NaN;
}

export async function guardarDestino(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();

  const id = Number(texto(fd, "id")) || null;
  const item = Number(texto(fd, "item"));
  const nombre = texto(fd, "nombre");
  const distrito = texto(fd, "distrito");
  const lat = coordenada(texto(fd, "lat"), -90, 90);
  const lng = coordenada(texto(fd, "lng"), -180, 180);
  const activo = fd.get("activo") === "on";

  if (!ITEMS.includes(item)) return falla("Selecciona el ítem al que pertenece el destino.");
  if (nombre.length < 3) return falla("Escribe el nombre del destino.");
  if (Number.isNaN(lat) || Number.isNaN(lng))
    return falla("Las coordenadas no son válidas (latitud -90 a 90, longitud -180 a 180).");
  if ((lat === null) !== (lng === null)) return falla("Completa latitud y longitud, o deja ambas vacías.");

  const fila = { item, nombre, distrito: distrito || null, lat, lng, activo };
  const { error } = id
    ? await db.from("destinos").update(fila).eq("id", id)
    : await db.from("destinos").insert(fila);
  if (error) return falla(mensajeDb(error));

  await auditar(id ? "destino_editado" : "destino_creado", admin, { detalle: { nombre, item } });
  return ok();
}

export async function cambiarEstadoDestino(
  _prev: EstadoAccion,
  fd: FormData
): Promise<EstadoAccion> {
  const admin = await getAdmin();
  if (!admin) return falla(SIN_SESION);
  const db = supabaseAdmin();
  const id = Number(texto(fd, "id"));
  const activo = texto(fd, "activo") === "true";

  const { data, error } = await db
    .from("destinos")
    .update({ activo })
    .eq("id", id)
    .select("nombre, item")
    .maybeSingle();
  if (error) return falla(mensajeDb(error));
  if (!data) return falla("No se encontró el destino.");

  await auditar(activo ? "destino_activado" : "destino_desactivado", admin, {
    detalle: { nombre: data.nombre, item: data.item },
  });
  return ok();
}
