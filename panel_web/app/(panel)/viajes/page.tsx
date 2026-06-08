import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card, Badge, Dot } from "../ui";

export const dynamic = "force-dynamic";

function estadoTono(estado: string): "success" | "warning" | "muted" {
  if (estado === "completado") return "success";
  if (estado === "en_curso") return "warning";
  return "muted";
}
function estadoTxt(estado: string) {
  return estado === "completado"
    ? "Completado"
    : estado === "en_curso"
      ? "En curso"
      : "Cancelado";
}

export default async function ViajesPage({
  searchParams,
}: {
  searchParams: Promise<{ placa?: string }>;
}) {
  const { placa } = await searchParams;
  const db = supabaseAdmin();

  let q = db
    .from("viajes")
    .select(
      "id, placa, numero_viaje, fecha, estado, origen, foto_llenado_url, foto_conformidad_url, destinos:destino_id (nombre)"
    )
    .order("fecha", { ascending: false })
    .order("numero_viaje", { ascending: false })
    .limit(200);
  if (placa) q = q.eq("placa", placa.toUpperCase());

  const [{ data: viajes }, { data: cisternas }] = await Promise.all([
    q,
    db.from("cisternas").select("placa").order("placa"),
  ]);

  return (
    <div>
      <PageHeader
        titulo="Viajes"
        subtitulo={`Todos los viajes registrados ${
          placa ? `de la placa ${placa}` : "de la flota"
        }.`}
        icon="📋"
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Link
          href="/viajes"
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
            !placa
              ? "bg-navy text-white shadow-sm"
              : "border border-line bg-white text-muted hover:border-brand/40 hover:text-navy"
          }`}
        >
          Todas
        </Link>
        {(cisternas ?? []).map((c) => (
          <Link
            key={c.placa}
            href={`/viajes?placa=${c.placa}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              placa === c.placa
                ? "bg-navy text-white shadow-sm"
                : "border border-line bg-white text-muted hover:border-brand/40 hover:text-navy"
            }`}
          >
            {c.placa}
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-navy/[0.03] text-left text-xs uppercase tracking-wide text-faint">
            <tr>
              <th className="px-4 py-3 font-semibold">Placa</th>
              <th className="px-4 py-3 font-semibold">N°</th>
              <th className="px-4 py-3 font-semibold">Fecha</th>
              <th className="px-4 py-3 font-semibold">Destino</th>
              <th className="px-4 py-3 font-semibold">Fotos</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(viajes ?? []).map((v) => {
              const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
              const ll = !!v.foto_llenado_url && v.foto_llenado_url.trim() !== "";
              const co =
                !!v.foto_conformidad_url && v.foto_conformidad_url.trim() !== "";
              return (
                <tr key={v.id} className="transition hover:bg-navy/[0.02]">
                  <td className="px-4 py-3 font-bold text-navy">{v.placa}</td>
                  <td className="px-4 py-3 text-muted">#{v.numero_viaje}</td>
                  <td className="px-4 py-3 text-muted">{v.fecha}</td>
                  <td className="px-4 py-3 text-ink">{d?.nombre ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Dot tono={ll ? "success" : "muted"} />
                      <Dot tono={co ? "success" : "muted"} />
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tono={estadoTono(v.estado)}>{estadoTxt(v.estado)}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/placa/${v.placa}`}
                      className="font-semibold text-brand hover:underline"
                    >
                      Ver
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(viajes ?? []).length === 0 && (
          <p className="px-4 py-10 text-center text-muted">No hay viajes.</p>
        )}
      </Card>
    </div>
  );
}
