import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSesion, noAutorizado } from "@/lib/sesion";
import { LIMITE_DIARIO } from "@/lib/viajes";

const ORIGEN_POR_DEFECTO = "Planta SEDAPAL La Atarjea";

function hoyLima(): string {
  const lima = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return lima.toISOString().slice(0, 10);
}

/** Resta días a una fecha YYYY-MM-DD. */
function restarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// RF-06 — Historial de viajes con filtros por fecha.
// GET /api/viajes?filtro=hoy|semana|mes|todos
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  const db = supabaseAdmin();
  const filtro = new URL(req.url).searchParams.get("filtro") ?? "todos";
  const hoy = hoyLima();

  let q = db
    .from("viajes")
    .select(
      "id, numero_viaje, fecha, estado, origen, inicio_at, fin_at, foto_llenado_url, foto_conformidad_url, destinos:destino_id (nombre, distrito)"
    )
    .eq("placa", sesion.placa);

  if (filtro === "hoy") q = q.eq("fecha", hoy);
  else if (filtro === "semana") q = q.gte("fecha", restarDias(hoy, 6));
  else if (filtro === "mes") q = q.gte("fecha", hoy.slice(0, 8) + "01");

  const { data, error } = await q
    .order("fecha", { ascending: false })
    .order("numero_viaje", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const viajes = (data ?? []).map((v) => {
    const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
    return {
      id: v.id,
      numero_viaje: v.numero_viaje,
      fecha: v.fecha,
      estado: v.estado,
      origen: v.origen,
      destino: d?.nombre ?? null,
      distrito: d?.distrito ?? null,
      inicio_at: v.inicio_at,
      fin_at: v.fin_at,
      tiene_foto_llenado: !!v.foto_llenado_url,
      tiene_foto_conformidad: !!v.foto_conformidad_url,
    };
  });

  return NextResponse.json({ filtro, total: viajes.length, viajes });
}

// ---------------------------------------------------------------------------
// RF-03 — Registrar un nuevo viaje (correlativo diario) + RF-09 (límite 10/día).
// POST /api/viajes  body: { destino_id, origen?, observaciones?, inicio_at? }
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  const sesion = await getSesion(req);
  if (!sesion) return noAutorizado();

  let body: {
    destino_id?: number;
    origen?: string;
    observaciones?: string;
    inicio_at?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const destinoId = Number(body.destino_id);
  if (!destinoId) {
    return NextResponse.json({ error: "Selecciona un destino." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { placa, rol } = sesion;
  const hoy = hoyLima();

  // HU-05 — la hora de inicio se llena sola, pero el ayudante puede corregirla:
  // debe ser de hoy (hora de Lima) y no estar en el futuro.
  let inicioAt = new Date();
  if (body.inicio_at) {
    const editada = new Date(body.inicio_at);
    const diaEditado = Number.isNaN(editada.getTime())
      ? ""
      : editada.toLocaleDateString("en-CA", { timeZone: "America/Lima" });
    if (diaEditado !== hoy || editada.getTime() > Date.now() + 60_000) {
      return NextResponse.json(
        { error: "La hora de inicio debe ser de hoy y no puede ser posterior a la hora actual." },
        { status: 400 }
      );
    }
    inicioAt = editada;
  }

  // Cisterna del usuario (ítem + estado actual).
  const { data: cisterna } = await db
    .from("cisternas")
    .select("item, estado, activo")
    .eq("placa", placa)
    .maybeSingle();

  if (!cisterna || !cisterna.activo) {
    return NextResponse.json(
      { error: "La cisterna no está disponible para registrar viajes." },
      { status: 400 }
    );
  }

  // El destino debe pertenecer al ítem de la cisterna.
  const { data: destino } = await db
    .from("destinos")
    .select("id, nombre, item")
    .eq("id", destinoId)
    .maybeSingle();

  if (!destino || destino.item !== cisterna.item) {
    return NextResponse.json(
      { error: "El destino no corresponde al ítem de tu cisterna." },
      { status: 400 }
    );
  }

  // No se puede iniciar otro viaje si ya hay uno en curso con esta placa.
  // (El chofer debe finalizar el viaje actual antes de registrar el siguiente.)
  const { data: enCurso } = await db
    .from("viajes")
    .select("id, numero_viaje")
    .eq("placa", placa)
    .eq("estado", "en_curso")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (enCurso) {
    return NextResponse.json(
      {
        error: `Ya tienes el viaje #${enCurso.numero_viaje} en curso. Finalízalo antes de iniciar otro.`,
        viaje_en_curso_id: enCurso.id,
        viaje_en_curso: true,
      },
      { status: 409 }
    );
  }

  // RF-09 — límite de 10 viajes por día (excluye cancelados).
  const { data: viajesHoy } = await db
    .from("viajes")
    .select("id")
    .eq("placa", placa)
    .eq("fecha", hoy)
    .neq("estado", "cancelado");

  const totalHoy = viajesHoy?.length ?? 0;
  if (totalHoy >= LIMITE_DIARIO) {
    return NextResponse.json(
      {
        error: `Límite alcanzado: ya registraste ${LIMITE_DIARIO} viajes hoy con esta placa.`,
        limite_alcanzado: true,
      },
      { status: 409 }
    );
  }

  // Correlativo diario: incluye cancelados para no repetir números.
  const { data: todosHoy } = await db
    .from("viajes")
    .select("numero_viaje")
    .eq("placa", placa)
    .eq("fecha", hoy);

  const maxNumero = (todosHoy ?? []).reduce(
    (m, v) => Math.max(m, v.numero_viaje ?? 0),
    0
  );
  const numeroViaje = maxNumero + 1;

  // Origen autocompletado: el del último viaje de la placa, o un valor por defecto.
  let origen = (body.origen ?? "").trim();
  if (!origen) {
    const { data: ultimo } = await db
      .from("viajes")
      .select("origen")
      .eq("placa", placa)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    origen = ultimo?.origen || ORIGEN_POR_DEFECTO;
  }

  const { data: nuevo, error } = await db
    .from("viajes")
    .insert({
      placa,
      item: cisterna.item,
      numero_viaje: numeroViaje,
      fecha: hoy,
      destino_id: destinoId,
      origen,
      inicio_at: inicioAt.toISOString(),
      estado: "en_curso",
      estado_cisterna: cisterna.estado,
      // Las fotos se capturan en ruta (RF-04); placeholder vacío hasta entonces
      // (foto_llenado es NOT NULL y hay un CHECK conformidad-o-justificación).
      foto_llenado_url: "",
      foto_conformidad_url: "",
      observaciones: body.observaciones ?? null,
    })
    .select("id, numero_viaje, fecha, origen, estado, item")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // RNF-11 — trazabilidad.
  await db.from("auditoria").insert({
    placa,
    rol,
    item: cisterna.item,
    evento: "viaje_iniciado",
    viaje_id: nuevo.id,
    detalle: { numero_viaje: nuevo.numero_viaje, destino: destino.nombre },
  });

  return NextResponse.json({
    ...nuevo,
    destino: destino.nombre,
    restantes_hoy: Math.max(0, LIMITE_DIARIO - (totalHoy + 1)),
  });
}
