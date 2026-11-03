import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin-auth";

const PPTX =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

/**
 * RF-08 — Descarga del reporte PPT por DÍA o por MES, generado bajo demanda.
 *
 * GET /api/admin/reportes?item=9&dia=2026-07-06   → PPT de ese día
 * GET /api/admin/reportes?item=9&mes=2026-07       → PPT de ese mes
 * GET /api/admin/reportes?placa=B2V826&contrato=2  → reporte completo del contrato
 *
 * Hace de proxy al servicio de reportes (Docker), que arma el .pptx en el
 * momento con solo las fotos de ese día/mes y lo devuelve. El backend lo
 * reenvía al navegador como descarga.
 */
export async function GET(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const item = Number(sp.get("item"));
  const dia = sp.get("dia");
  const mes = sp.get("mes");
  const placa = (sp.get("placa") ?? "").toUpperCase().replaceAll(/[^A-Z0-9]/g, "");
  const contrato = Number(sp.get("contrato"));
  const porContrato = !!placa && !!contrato;
  if (!porContrato && (!item || (!dia && !mes))) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const base = process.env.REPORTES_URL || "http://localhost:8000";
  const endpoint = porContrato ? "/ppt-reporte" : dia ? "/ppt-dia" : "/ppt-mes";
  const body = porContrato
    ? { placa, contrato_id: contrato }
    : dia
      ? { item, fecha: dia }
      : { item, mes };

  let r: Response;
  try {
    r = await fetch(`${base}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // Armar el PPT puede tardar unos segundos la primera vez (baja fotos).
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "El servicio de reportes no está disponible. Verifica que Docker esté corriendo.",
      },
      { status: 502 }
    );
  }

  if (!r.ok) {
    return NextResponse.json(
      { error: "No se pudo generar el reporte PPT." },
      { status: 502 }
    );
  }

  const buf = await r.arrayBuffer();
  const nombre = porContrato
    ? `reporte_${placa}_contrato${contrato}.pptx`
    : dia
      ? `item${item}_${dia}.pptx`
      : `item${item}_${mes}.pptx`;
  return new NextResponse(buf, {
    headers: {
      "Content-Type": PPTX,
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
