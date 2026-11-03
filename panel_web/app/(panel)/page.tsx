import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import {
  PageHeader,
  Card,
  CardHeader,
  Badge,
  StatCard,
  LiveBadge,
  EmptyState,
} from "./ui";
import {
  TruckIcon,
  SignalIcon,
  RouteIcon,
  ChevronRightIcon,
  CalendarIcon,
  MapIcon,
  ActivityIcon,
  ArrowRightIcon,
} from "./icons";
import { estadoViaje, fechaCorta, hora, hoyLima } from "./formato";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const db = supabaseAdmin();

  const [{ data: cisternas }, { data: ppts }, { data: viajes }] = await Promise.all([
    db.from("cisternas").select("placa, item, estado, capacidad_litros, activo").order("placa"),
    db.from("ppt_reportes").select("placa, total_slides"),
    db
      .from("viajes")
      .select("id, placa, estado, fecha, numero_viaje, inicio_at, destinos:destino_id (nombre)")
      .order("fecha", { ascending: false })
      .order("numero_viaje", { ascending: false }),
  ]);

  const slidesPorPlaca = new Map((ppts ?? []).map((p) => [p.placa, p.total_slides]));
  const viajesPorPlaca = new Map<string, number>();
  const completadosPorPlaca = new Map<string, number>();
  const enCursoPorPlaca = new Map<string, number>();
  for (const v of viajes ?? []) {
    viajesPorPlaca.set(v.placa, (viajesPorPlaca.get(v.placa) ?? 0) + 1);
    if (v.estado === "completado")
      completadosPorPlaca.set(v.placa, (completadosPorPlaca.get(v.placa) ?? 0) + 1);
    if (v.estado === "en_curso")
      enCursoPorPlaca.set(v.placa, (enCursoPorPlaca.get(v.placa) ?? 0) + 1);
  }

  const hoy = hoyLima();
  const viajesHoy = (viajes ?? []).filter((v) => v.fecha === hoy);
  const completadosHoy = viajesHoy.filter((v) => v.estado === "completado").length;
  const recientes = (viajes ?? []).slice(0, 6);

  const flota = (cisternas ?? []).filter((c) => c.activo !== false);
  const total = flota.length;
  const operativas = flota.filter((c) => c.estado === "operativa");
  const placasHoy = new Set(viajesHoy.map((v) => v.placa));
  const trabajandoHoy = flota.filter((c) => placasHoy.has(c.placa)).length;
  const noSalieron = operativas.filter((c) => !placasHoy.has(c.placa));
  const enRuta = enCursoPorPlaca.size;

  return (
    <div>
      <PageHeader
        titulo="Resumen de operación"
        subtitulo="Cómo va el día: unidades trabajando, viajes acumulados y unidades que no salieron."
        accion={
          <Link
            href="/mapa"
            className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-soft"
          >
            <MapIcon size={16} />
            Ver mapa en vivo
          </Link>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Trabajando hoy"
          value={trabajandoHoy}
          icon={<TruckIcon size={19} />}
          tono="navy"
          hint={
            <>
              de <b className="tnum font-semibold text-ink">{total}</b> cisterna{total === 1 ? "" : "s"} activa
              {total === 1 ? "" : "s"} · {total - operativas.length} en mantenimiento
            </>
          }
        />
        <StatCard
          label="En ruta ahora"
          value={enRuta}
          icon={<SignalIcon size={19} />}
          tono="accent"
          hint={enRuta > 0 ? "Unidades con viaje en curso" : "Ninguna unidad en trayectoria"}
        />
        <StatCard
          label="Viajes de hoy"
          value={viajesHoy.length}
          icon={<CalendarIcon size={19} />}
          tono="brand"
          hint={
            <Link href={`/viajes?desde=${hoy}&hasta=${hoy}`} className="hover:text-brand">
              <b className="tnum font-semibold text-ink">{completadosHoy}</b> completado
              {completadosHoy === 1 ? "" : "s"} · ver detalle →
            </Link>
          }
        />
        <StatCard
          label="No salieron hoy"
          value={noSalieron.length}
          icon={<RouteIcon size={19} />}
          tono={noSalieron.length > 0 ? "warn" : "ok"}
          hint={
            noSalieron.length === 0
              ? "Todas las unidades operativas salieron"
              : `Operativas sin viajes: ${noSalieron
                  .slice(0, 3)
                  .map((c) => c.placa)
                  .join(", ")}${noSalieron.length > 3 ? "…" : ""}`
          }
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            titulo="Flota de cisternas"
            detalle="Selecciona una placa para ver sus viajes, evidencias y reportes."
            icon={<TruckIcon size={16} />}
          />
          {total > 0 ? (
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              {flota.map((c) => {
                const op = c.estado === "operativa";
                const enCurso = (enCursoPorPlaca.get(c.placa) ?? 0) > 0;
                return (
                  <Link
                    key={c.placa}
                    href={`/placa/${c.placa}`}
                    className="group block rounded-xl border border-line bg-white p-4 transition hover:border-brand/30 hover:shadow-pop"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-white">
                          <TruckIcon size={21} />
                        </span>
                        <div>
                          <p className="tnum text-lg font-bold tracking-wide text-ink">
                            {c.placa}
                          </p>
                          <p className="text-xs text-muted">
                            Ítem {c.item}
                            {c.capacidad_litros
                              ? ` · ${c.capacidad_litros.toLocaleString("es-PE")} L`
                              : ""}
                          </p>
                        </div>
                      </div>
                      {enCurso ? (
                        <LiveBadge>En ruta</LiveBadge>
                      ) : (
                        <Badge tono={op ? "ok" : "warn"} dot>
                          {op ? "Operativa" : "Mantenimiento"}
                        </Badge>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-3 divide-x divide-line-soft rounded-lg bg-canvas py-2.5 text-center">
                      <Mini label="Viajes" valor={viajesPorPlaca.get(c.placa) ?? 0} />
                      <Mini label="Completados" valor={completadosPorPlaca.get(c.placa) ?? 0} />
                      <Mini label="Slides PPT" valor={slidesPorPlaca.get(c.placa) ?? 0} />
                    </div>

                    <p className="mt-3 flex items-center justify-end gap-1 text-[13px] font-semibold text-brand">
                      Ver detalle
                      <ChevronRightIcon
                        size={15}
                        className="transition group-hover:translate-x-0.5"
                      />
                    </p>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<TruckIcon size={24} />}
              titulo="No hay cisternas registradas"
              detalle="Cuando registres cisternas en la base de datos aparecerán aquí."
            />
          )}
        </Card>

        <Card>
          <CardHeader
            titulo="Últimos viajes"
            detalle="Actividad más reciente de la flota"
            icon={<ActivityIcon size={16} />}
            accion={
              <Link
                href="/viajes"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
              >
                Ver todos
                <ArrowRightIcon size={14} />
              </Link>
            }
          />
          {recientes.length > 0 ? (
            <ul className="divide-y divide-line-soft">
              {recientes.map((v) => {
                const d = Array.isArray(v.destinos) ? v.destinos[0] : v.destinos;
                const e = estadoViaje(v.estado);
                return (
                  <li key={v.id}>
                    <Link
                      href={`/placa/${v.placa}`}
                      className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50/70"
                    >
                      <span className="tnum flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy/[0.06] text-xs font-bold text-navy">
                        #{v.numero_viaje}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {d?.nombre ?? "Sin destino"}
                        </p>
                        <p className="tnum truncate text-xs text-muted">
                          {v.placa} · {fechaCorta(v.fecha)}
                          {v.inicio_at ? ` · ${hora(v.inicio_at)}` : ""}
                        </p>
                      </div>
                      <Badge tono={e.tono} dot>
                        {e.txt}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<RouteIcon size={24} />}
              titulo="Sin viajes todavía"
              detalle="Los viajes registrados desde la app aparecerán aquí."
            />
          )}
        </Card>
      </div>
    </div>
  );
}

function Mini({ label, valor }: { label: string; valor: number }) {
  return (
    <div>
      <p className="tnum text-base font-bold text-ink">{valor}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
