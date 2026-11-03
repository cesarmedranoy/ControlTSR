import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { Card, CardHeader, Badge, EmptyState } from "../../ui";
import {
  TruckIcon,
  DownloadIcon,
  ArrowLeftIcon,
  MapPinIcon,
  ClockIcon,
  RouteIcon,
  BarChartIcon,
  ImageIcon,
} from "../../icons";
import { estadoViaje, fechaCorta, hora } from "../../formato";

export const dynamic = "force-dynamic";

const MES_LARGO = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function mesLargo(mes: string) {
  const [y, m] = mes.split("-").map(Number);
  return `${MES_LARGO[m - 1]} ${y}`;
}

function tieneFoto(url: string | null) {
  return !!url && url.trim() !== "";
}

function Foto({ url, label }: { url: string | null; label: string }) {
  const tiene = tieneFoto(url);
  return (
    <figure className="min-w-0 flex-1">
      {tiene ? (
        <a
          href={url!}
          target="_blank"
          rel="noreferrer"
          className="group relative block overflow-hidden rounded-xl border border-line"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url!}
            alt={label}
            className="aspect-video w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2 pt-6 text-xs font-semibold text-white">
            {label}
          </span>
        </a>
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-canvas text-faint">
          <ImageIcon size={22} />
          <span className="text-xs font-medium">{label}: sin foto</span>
        </div>
      )}
    </figure>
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

  const item = cisterna?.item;
  const op = cisterna?.estado !== "mantenimiento";

  // Agrupar viajes completados por día y por mes para las descargas.
  const completados = (viajes ?? []).filter((v) => v.estado === "completado");
  const porDia = new Map<string, number>();
  for (const v of completados) porDia.set(v.fecha, (porDia.get(v.fecha) ?? 0) + 1);
  const dias = [...porDia.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const porMes = new Map<string, number>();
  for (const [f, n] of porDia) {
    const mes = f.slice(0, 7);
    porMes.set(mes, (porMes.get(mes) ?? 0) + n);
  }
  const meses = [...porMes.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  const conEvidencias = (viajes ?? []).filter(
    (v) => tieneFoto(v.foto_llenado_url) && tieneFoto(v.foto_conformidad_url)
  ).length;

  return (
    <div>
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-navy"
      >
        <ArrowLeftIcon size={16} />
        Volver a la flota
      </Link>

      {/* Cabecera de la placa */}
      <div className="relative mb-6 overflow-hidden rounded-2xl bg-navy-deep text-white shadow-pop">
        <div className="tsr-grid pointer-events-none absolute inset-0 opacity-[0.05]" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(40rem 20rem at 100% 0%, rgba(239,108,43,0.18), transparent 60%)",
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-6 p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <TruckIcon size={30} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="tnum text-3xl font-bold tracking-wide">{placa}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                    op
                      ? "bg-emerald-400/15 text-emerald-200 ring-emerald-300/25"
                      : "bg-amber-400/15 text-amber-200 ring-amber-300/25"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${op ? "bg-emerald-300" : "bg-amber-300"}`} />
                  {op ? "Operativa" : "Mantenimiento"}
                </span>
              </div>
              <p className="mt-1 text-sm text-white/60">
                Ítem {item ?? "—"}
                {cisterna?.capacidad_litros
                  ? ` · ${cisterna.capacidad_litros.toLocaleString("es-PE")} litros`
                  : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-xl bg-white/[0.05] ring-1 ring-inset ring-white/10">
            <HeroDato label="Viajes" valor={viajes?.length ?? 0} />
            <HeroDato label="Completados" valor={completados.length} />
            <HeroDato label="Con evidencias" valor={conEvidencias} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {/* Viajes y evidencias */}
        <div className="space-y-4 xl:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <span>Viajes y evidencias</span>
            <span className="tnum rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-muted">
              {viajes?.length ?? 0}
            </span>
          </h2>

          {(viajes ?? []).map((v) => {
            const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
            const e = estadoViaje(v.estado);
            return (
              <Card key={v.id} className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="tnum flex h-10 min-w-10 items-center justify-center rounded-xl bg-navy px-2 text-sm font-bold text-white">
                      #{v.numero_viaje}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{d?.nombre ?? "Sin destino"}</p>
                      <p className="tnum text-xs text-muted">{fechaCorta(v.fecha)}</p>
                    </div>
                  </div>
                  <Badge tono={e.tono} dot>
                    {e.txt}
                  </Badge>
                </div>

                <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl bg-canvas p-3.5 text-sm sm:grid-cols-4">
                  <Meta icon={<RouteIcon size={13} />} label="Origen" valor={v.origen ?? "—"} />
                  <Meta
                    icon={<MapPinIcon size={13} />}
                    label="Distrito"
                    valor={d?.distrito ?? "—"}
                  />
                  <Meta icon={<ClockIcon size={13} />} label="Inicio" valor={hora(v.inicio_at)} />
                  <Meta icon={<ClockIcon size={13} />} label="Fin" valor={hora(v.fin_at)} />
                </div>

                <div className="flex gap-3">
                  <Foto url={v.foto_llenado_url} label="Llenado" />
                  <Foto url={v.foto_conformidad_url} label="Conformidad" />
                </div>

                {v.justificacion && (
                  <p className="mt-3 rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-sm text-warn">
                    <b className="font-semibold">Justificación:</b> {v.justificacion}
                  </p>
                )}
              </Card>
            );
          })}

          {(viajes ?? []).length === 0 && (
            <Card>
              <EmptyState
                icon={<RouteIcon size={24} />}
                titulo="Sin viajes registrados"
                detalle="Esta placa todavía no tiene viajes ni evidencias fotográficas."
              />
            </Card>
          )}
        </div>

        {/* Reportes PPT: por mes y por día, generados al descargar */}
        <Card className="xl:sticky xl:top-24">
          <CardHeader
            titulo="Reportes fotográficos"
            detalle="PPT con las fotos estampadas GPS de cada viaje"
            icon={<BarChartIcon size={16} />}
          />
          <div className="p-5">
            {item != null && dias.length > 0 ? (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Por mes
                  </p>
                  <div className="space-y-2">
                    {meses.map(([mes, n]) => (
                      <a
                        key={mes}
                        href={`/api/admin/reportes?item=${item}&mes=${mes}`}
                        className="flex items-center justify-between gap-3 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-soft"
                      >
                        <span className="flex items-center gap-2.5">
                          <DownloadIcon size={16} />
                          {mesLargo(mes)}
                        </span>
                        <span className="tnum rounded-full bg-white/15 px-2 py-0.5 text-xs">
                          {n} viaje{n === 1 ? "" : "s"}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Por día
                  </p>
                  <div className="overflow-hidden rounded-xl border border-line">
                    <div className="max-h-80 divide-y divide-line-soft overflow-y-auto">
                      {dias.map(([f, n]) => (
                        <div
                          key={f}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-slate-50/70"
                        >
                          <span className="text-sm">
                            <span className="tnum block font-semibold text-ink">{fechaCorta(f)}</span>
                            <span className="tnum text-xs text-muted">
                              {n} viaje{n === 1 ? "" : "s"}
                            </span>
                          </span>
                          <a
                            href={`/api/admin/reportes?item=${item}&dia=${f}`}
                            title={`Descargar PPT del ${fechaCorta(f)}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[13px] font-semibold text-navy transition hover:border-brand/40 hover:text-brand"
                          >
                            <DownloadIcon size={14} />
                            PPT
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={<BarChartIcon size={22} />}
                titulo="Sin reportes disponibles"
                detalle="Aparecerán cuando haya viajes completados con fotos."
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function HeroDato({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="px-5 py-3 text-center">
      <p className="tnum text-2xl font-bold leading-none">{valor}</p>
      <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-white/50">{label}</p>
    </div>
  );
}

function Meta({
  icon,
  label,
  valor,
}: {
  icon: React.ReactNode;
  label: string;
  valor: string;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-0.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
        {icon}
        {label}
      </p>
      <p className="tnum truncate font-semibold text-ink">{valor}</p>
    </div>
  );
}
