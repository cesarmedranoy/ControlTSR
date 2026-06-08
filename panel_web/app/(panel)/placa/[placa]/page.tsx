import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { Card, Badge } from "../../ui";

export const dynamic = "force-dynamic";

function hora(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("es-PE", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function Foto({ url, label }: { url: string | null; label: string }) {
  const tiene = !!url && url.trim() !== "";
  return (
    <div className="flex-1">
      <p className="mb-1 text-xs font-semibold text-muted">{label}</p>
      {tiene ? (
        <a href={url!} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url!}
            alt={label}
            className="h-36 w-full rounded-xl border border-line object-cover transition hover:opacity-90 hover:shadow-md"
          />
        </a>
      ) : (
        <div className="flex h-36 w-full items-center justify-center rounded-xl border border-dashed border-line bg-canvas text-xs text-faint">
          Sin foto
        </div>
      )}
    </div>
  );
}

export default async function PlacaPage({
  params,
}: {
  params: Promise<{ placa: string }>;
}) {
  const { placa } = await params;
  const db = supabaseAdmin();

  const [{ data: cisterna }, { data: viajes }] = await Promise.all([
    db.from("cisternas").select("placa, item, estado, capacidad_litros").eq("placa", placa).maybeSingle(),
    db
      .from("viajes")
      .select(
        "id, numero_viaje, fecha, estado, origen, inicio_at, fin_at, foto_llenado_url, foto_conformidad_url, justificacion, destinos:destino_id (nombre, distrito)"
      )
      .eq("placa", placa)
      .order("fecha", { ascending: false })
      .order("numero_viaje", { ascending: false }),
  ]);

  // RF-08 v2: el reporte PPT es POR ÍTEM (estilo GPS Map Camera, 4 por slide).
  let ppt: { ruta_archivo: string | null; total_fotos: number; total_slides: number } | null = null;
  if (cisterna?.item != null) {
    const { data } = await db
      .from("reportes_item")
      .select("ruta_archivo, total_fotos, total_slides")
      .eq("item", cisterna.item)
      .order("ultima_actualizacion", { ascending: false })
      .limit(1)
      .maybeSingle();
    ppt = data;
  }

  // URL firmada para descargar el PPT (bucket privado).
  let pptUrl: string | null = null;
  if (ppt?.ruta_archivo) {
    const { data: signed } = await db.storage
      .from("ppt-reportes")
      .createSignedUrl(ppt.ruta_archivo, 3600);
    pptUrl = signed?.signedUrl ?? null;
  }

  const op = cisterna?.estado !== "mantenimiento";

  return (
    <div>
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand transition hover:gap-2"
      >
        ← Volver a cisternas
      </Link>

      {/* Cabecera de la placa */}
      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-navy-deep via-navy to-navy-soft p-5 text-white">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-2xl ring-1 ring-white/20">
              🚛
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-wide">{placa}</h1>
              <p className="text-sm text-white/70">
                Ítem {cisterna?.item ?? "—"}
                {cisterna?.capacidad_litros
                  ? ` · ${cisterna.capacidad_litros.toLocaleString()} L`
                  : ""}{" "}
                · {op ? "En operación" : "En mantenimiento"}
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              op ? "bg-emerald-400/20 text-emerald-200" : "bg-amber-400/20 text-amber-200"
            }`}
          >
            {op ? "● Operativa" : "● Mantenimiento"}
          </span>
        </div>

        {/* Reporte del ítem */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-lg">
              📊
            </div>
            <div>
              <p className="text-sm font-bold text-ink">
                Reporte del Ítem {cisterna?.item}
              </p>
              <p className="text-xs text-muted">
                <b className="text-ink">{ppt?.total_fotos ?? 0}</b> fotos ·{" "}
                <b className="text-ink">{ppt?.total_slides ?? 0}</b> slides
              </p>
            </div>
          </div>
          {pptUrl ? (
            <a
              href={pptUrl}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-95"
            >
              ⬇ Descargar PPT del Ítem {cisterna?.item}
            </a>
          ) : (
            <span className="rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-semibold text-faint">
              Sin reporte aún
            </span>
          )}
        </div>
      </Card>

      <h2 className="mb-3 text-lg font-bold text-navy">
        Viajes y evidencias{" "}
        <span className="text-sm font-semibold text-muted">
          ({viajes?.length ?? 0})
        </span>
      </h2>

      <div className="space-y-4">
        {(viajes ?? []).map((v) => {
          const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
          const completado = v.estado === "completado";
          const enCurso = v.estado === "en_curso";
          return (
            <Card key={v.id} className="p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy/5 text-sm font-extrabold text-navy">
                    #{v.numero_viaje}
                  </span>
                  <span className="text-sm font-semibold text-muted">{v.fecha}</span>
                </div>
                <Badge tono={completado ? "success" : enCurso ? "warning" : "muted"}>
                  {completado ? "Completado" : enCurso ? "En curso" : "Cancelado"}
                </Badge>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-muted sm:grid-cols-4">
                <p>Origen: <b className="text-ink">{v.origen ?? "—"}</b></p>
                <p>Destino: <b className="text-ink">{d?.nombre ?? "—"}</b></p>
                <p>Inicio: <b className="text-ink">{hora(v.inicio_at)}</b></p>
                <p>Fin: <b className="text-ink">{hora(v.fin_at)}</b></p>
              </div>

              {/* RF-10: ambas fotos, llenado y conformidad */}
              <div className="flex gap-4">
                <Foto url={v.foto_llenado_url} label="Foto de llenado" />
                <Foto url={v.foto_conformidad_url} label="Foto de conformidad" />
              </div>

              {v.justificacion && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <b>Justificación:</b> {v.justificacion}
                </p>
              )}
            </Card>
          );
        })}

        {(viajes ?? []).length === 0 && (
          <Card className="p-10 text-center text-muted">
            Esta placa todavía no tiene viajes registrados.
          </Card>
        )}
      </div>
    </div>
  );
}
