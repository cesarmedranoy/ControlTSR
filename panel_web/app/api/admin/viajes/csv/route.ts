import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin-auth";
import { buscarViajes, FiltrosViajes } from "@/lib/viajes-filtro";
import { aFecha } from "@/lib/fechas";

/**
 * Exporta a CSV los viajes con los mismos filtros de la tabla del panel.
 * Separador ";" y BOM UTF-8 para que Excel en español lo abra con tildes.
 */
const ZONA = "America/Lima";

function hora(iso: string | null) {
  if (!iso) return "";
  return aFecha(iso).toLocaleTimeString("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" });
}

function celda(v: unknown) {
  const s = v == null ? "" : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const filtros: FiltrosViajes = Object.fromEntries(
    ["placa", "item", "estado", "destino", "desde", "hasta", "evidencias"].map((k) => [
      k,
      sp.get(k) ?? undefined,
    ])
  );
  const viajes = await buscarViajes(filtros);

  const encabezado = [
    "Placa",
    "Ítem",
    "N° viaje",
    "Fecha",
    "Hora inicio",
    "Hora fin",
    "Origen",
    "Destino",
    "Distrito",
    "Estado",
    "Foto llenado",
    "Foto conformidad",
    "Justificación",
    "Observaciones",
  ];
  const filas = viajes.map((v) =>
    [
      v.placa,
      v.item,
      v.numero_viaje,
      v.fecha,
      hora(v.inicio_at),
      hora(v.fin_at),
      v.origen,
      v.destino?.nombre,
      v.destino?.distrito,
      v.estado,
      v.foto_llenado_url,
      v.foto_conformidad_url,
      v.justificacion,
      v.observaciones,
    ]
      .map(celda)
      .join(";")
  );

  const csv = "\uFEFF" + [encabezado.join(";"), ...filas].join("\r\n");
  const nombre = `viajes_${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre}"`,
    },
  });
}
