import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * RF-07 — Perfil del usuario.
 *
 * GET /api/perfil?placa=B2V826&rol=chofer
 *
 * Devuelve los datos del trabajador, la placa asignada, el estado de la
 * cisterna (En Operación / En mantenimiento) y el contrato vigente.
 *
 * Nota: la identidad (placa + rol) debería provenir del JWT de la sesión
 * emitido en el login (RF-01). Mientras el login no esté integrado se aceptan
 * como parámetros de consulta para poder desarrollar y probar la pantalla.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const placa = (searchParams.get("placa") ?? "").trim().toUpperCase();
  const rol = (searchParams.get("rol") ?? "").trim().toLowerCase();

  if (!placa || (rol !== "chofer" && rol !== "ayudante")) {
    return NextResponse.json(
      { error: "Parámetros inválidos: se requiere 'placa' y 'rol' (chofer|ayudante)." },
      { status: 400 }
    );
  }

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
