import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";

/**
 * RF-07 — Perfil del usuario.
 *
 * GET /api/perfil   (Authorization: Bearer <jwt>)
 *
 * Devuelve los datos del trabajador, la placa asignada y el estado de la
 * cisterna (En Operación / En mantenimiento). La identidad sale de la sesión.
 */
export async function GET(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();
  const { placa, rol } = sesion;

  const db = supabaseAdmin();

  // Trabajador (chofer o ayudante) de esa placa.
  const { data: persona, error: errPersona } = await db
    .from("personal")
    .select("nombre, rol, telefono")
    .eq("placa", placa)
    .eq("rol", rol)
    .eq("activo", true)
    .maybeSingle();

  if (errPersona) {
    return NextResponse.json({ error: errPersona.message }, { status: 500 });
  }
  if (!persona) {
    return NextResponse.json(
      { error: "No se encontró el personal para esa placa y rol." },
      { status: 404 }
    );
  }

  // Cisterna (el estado es la columna 'estado': operativa | mantenimiento).
  const { data: cisterna, error: errCisterna } = await db
    .from("cisternas")
    .select("placa, item, estado, capacidad_litros, activo")
    .eq("placa", placa)
    .maybeSingle();

  if (errCisterna) {
    return NextResponse.json({ error: errCisterna.message }, { status: 500 });
  }
  if (!cisterna) {
    return NextResponse.json({ error: "Cisterna no encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    usuario: {
      nombre: persona.nombre,
      rol: persona.rol,
      telefono: persona.telefono,
    },
    cisterna: {
      placa: cisterna.placa,
      item: cisterna.item,
      estado: cisterna.estado, // 'operativa' | 'mantenimiento'
      capacidad_litros: cisterna.capacidad_litros,
      activo: cisterna.activo,
    },
  });
}
