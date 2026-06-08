import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card, Badge } from "../ui";

export const dynamic = "force-dynamic";

function fmt(d: string) {
  try {
    return new Date(d).toLocaleDateString("es-PE", { dateStyle: "medium" });
  } catch {
    return d;
  }
}

export default async function ContratosPage() {
  const db = supabaseAdmin();

  const { data: contratos, error } = await db
    .from("contratos")
    .select("id, item, numero, zona, fecha_inicio, fecha_fin, activo")
    .order("item");

  if (error) {
    return (
      <div>
        <PageHeader titulo="Contratos SEDAPAL" icon="📄" />
        <Card className="border-amber-200 bg-amber-50 p-6 text-amber-800">
          <p className="font-semibold">Falta aplicar la migración de contratos.</p>
          <p className="mt-1 text-sm">
            Ejecuta <code className="rounded bg-amber-100 px-1">migrations/0002_contratos.sql</code> en el
            SQL Editor de Supabase para habilitar esta sección y el PPT por contrato.
          </p>
        </Card>
      </div>
    );
  }

  const [{ data: cisternas }, { data: ppts }] = await Promise.all([
    db.from("cisternas").select("placa, item"),
    db.from("ppt_reportes").select("contrato_id, total_slides"),
  ]);

  const cisternasPorItem = new Map<number, number>();
  for (const c of cisternas ?? []) {
    cisternasPorItem.set(c.item, (cisternasPorItem.get(c.item) ?? 0) + 1);
  }
  const slidesPorContrato = new Map<number, number>();
  for (const p of ppts ?? []) {
    if (p.contrato_id != null) {
      slidesPorContrato.set(
        p.contrato_id,
        (slidesPorContrato.get(p.contrato_id) ?? 0) + (p.total_slides ?? 0)
      );
    }
  }

  return (
    <div>
      <PageHeader
        titulo="Contratos SEDAPAL"
        subtitulo="Cada contrato tiene su propio reporte PPT acumulativo por cisterna."
        icon="📄"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(contratos ?? []).map((c) => (
          <Card key={c.id} hover className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-navy">{c.numero}</span>
                <Badge tono="brand">Ítem {c.item}</Badge>
              </div>
              <Badge tono={c.activo ? "success" : "muted"}>
                {c.activo ? "Activo" : "Finalizado"}
              </Badge>
            </div>
            <p className="mb-3 text-sm text-muted">{c.zona ?? "—"}</p>
            <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
              <p className="text-muted">
                Vigencia:{" "}
                <b className="text-ink">
                  {fmt(c.fecha_inicio)} → {fmt(c.fecha_fin)}
                </b>
              </p>
              <p className="text-muted">
                Cisternas:{" "}
                <b className="text-ink">{cisternasPorItem.get(c.item) ?? 0}</b>
              </p>
              <p className="text-muted">
                Slides en PPT:{" "}
                <b className="text-ink">{slidesPorContrato.get(c.id) ?? 0}</b>
              </p>
            </div>
          </Card>
        ))}
      </div>

      {(contratos ?? []).length === 0 && (
        <p className="text-muted">No hay contratos registrados.</p>
      )}
    </div>
  );
}
