import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { buscarViajes, tieneFoto } from "@/lib/viajes-filtro";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  Dot,
  BOTON,
  CAMPO,
  ChipFiltro,
  Paginacion,
  conParams,
} from "../ui";
import { RouteIcon, ChevronRightIcon, DownloadIcon, CalendarIcon } from "../icons";
import { estadoViaje, fechaCorta, hora, hoyLima, sumarDias } from "../formato";
import { FiltroForm, VisorFotos } from "../formularios";

export const dynamic = "force-dynamic";

const POR_PAGINA = 25;

type Params = {
  placa?: string;
  item?: string;
  estado?: string;
  destino?: string;
  desde?: string;
  hasta?: string;
  evidencias?: string;
  pagina?: string;
};

export default async function ViajesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const db = supabaseAdmin();

  const [viajes, { data: cisternas }, { data: destinos }] = await Promise.all([
    buscarViajes(sp),
    db.from("cisternas").select("placa").order("placa"),
    db.from("destinos").select("id, nombre, item").order("item").order("nombre"),
  ]);

  const completados = viajes.filter((v) => v.estado === "completado").length;
  const enCurso = viajes.filter((v) => v.estado === "en_curso").length;
  const cancelados = viajes.filter((v) => v.estado === "cancelado").length;
  const conEvidencias = viajes.filter(
    (v) => tieneFoto(v.foto_llenado_url) && tieneFoto(v.foto_conformidad_url)
  ).length;

  const total = viajes.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(Math.max(1, Number(sp.pagina) || 1), paginas);
  const visibles = viajes.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const hoy = hoyLima();
  const rangos = [
    { label: "Hoy", desde: hoy, hasta: hoy },
    { label: "Ayer", desde: sumarDias(hoy, -1), hasta: sumarDias(hoy, -1) },
    { label: "Últimos 7 días", desde: sumarDias(hoy, -6), hasta: hoy },
    { label: "Este mes", desde: `${hoy.slice(0, 7)}-01`, hasta: hoy },
  ];
  const base = "/viajes";
  const filtros = { ...sp, pagina: undefined };
  const hayFiltros = Object.values(filtros).some(Boolean);
  const sinFecha = !sp.desde && !sp.hasta;
  const csv = conParams("/api/admin/viajes/csv", filtros, {});

  return (
    <div>
      <PageHeader
        titulo="Viajes"
        subtitulo="Registro de viajes de la flota con sus evidencias. Filtra por fecha, placa, ítem, destino o estado."
        icon={<RouteIcon size={22} />}
        accion={
          <a href={csv} className={BOTON.secundario}>
            <DownloadIcon size={15} />
            Exportar CSV
          </a>
        }
      />

      <Card className="overflow-hidden">
        <div className="space-y-4 border-b border-line-soft px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-faint">
              <CalendarIcon size={14} />
              Periodo
            </span>
            {rangos.map((r) => (
              <ChipFiltro
                key={r.label}
                href={conParams(base, filtros, { desde: r.desde, hasta: r.hasta })}
                activo={sp.desde === r.desde && sp.hasta === r.hasta}
              >
                {r.label}
              </ChipFiltro>
            ))}
            <ChipFiltro href={conParams(base, filtros, { desde: undefined, hasta: undefined })} activo={sinFecha}>
              Todo
            </ChipFiltro>
          </div>

          <FiltroForm key={JSON.stringify(sp)} className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
            <Filtro label="Desde">
              <input type="date" name="desde" defaultValue={sp.desde} max={hoy} className={CAMPO} />
            </Filtro>
            <Filtro label="Hasta">
              <input type="date" name="hasta" defaultValue={sp.hasta} max={hoy} className={CAMPO} />
            </Filtro>
            <Filtro label="Placa">
              <select name="placa" defaultValue={sp.placa?.toUpperCase() ?? ""} className={CAMPO}>
                <option value="">Todas</option>
                {(cisternas ?? []).map((c) => (
                  <option key={c.placa} value={c.placa}>
                    {c.placa}
                  </option>
                ))}
              </select>
            </Filtro>
            <Filtro label="Ítem">
              <select name="item" defaultValue={sp.item ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                <option value="9">Ítem 9</option>
                <option value="10">Ítem 10</option>
              </select>
            </Filtro>
            <Filtro label="Destino" className="col-span-2">
              <select name="destino" defaultValue={sp.destino ?? ""} className={CAMPO}>
                <option value="">Todos los destinos</option>
                {(destinos ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre} (ítem {d.item})
                  </option>
                ))}
              </select>
            </Filtro>
            <Filtro label="Estado">
              <select name="estado" defaultValue={sp.estado ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                <option value="en_curso">En curso</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </Filtro>
            <Filtro label="Evidencias">
              <select name="evidencias" defaultValue={sp.evidencias ?? ""} className={CAMPO}>
                <option value="">Todas</option>
                <option value="completas">Fotos completas</option>
                <option value="incompletas">Faltan fotos</option>
              </select>
            </Filtro>
          </FiltroForm>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted">
              <span>
                <b className="tnum font-semibold text-ink">{total}</b> viaje{total === 1 ? "" : "s"}
              </span>
              <span className="flex items-center gap-1.5">
                <Dot tono="ok" />
                <b className="tnum font-semibold text-ink">{completados}</b> completados
              </span>
              <span className="flex items-center gap-1.5">
                <Dot tono="accent" />
                <b className="tnum font-semibold text-ink">{enCurso}</b> en curso
              </span>
              <span className="flex items-center gap-1.5">
                <Dot tono="muted" />
                <b className="tnum font-semibold text-ink">{cancelados}</b> cancelados
              </span>
              <span className="flex items-center gap-1.5">
                <Dot tono="brand" />
                <b className="tnum font-semibold text-ink">{conEvidencias}</b> con fotos completas
              </span>
            </div>
            {hayFiltros && (
              <Link href={base} className={BOTON.fantasma}>
                Limpiar filtros
              </Link>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Viaje</th>
                <th>Placa</th>
                <th>Fecha</th>
                <th>Destino</th>
                <th>Evidencias</th>
                <th>Estado</th>
                <th className="text-right">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((v) => {
                const e = estadoViaje(v.estado);
                return (
                  <tr key={v.id}>
                    <td>
                      <span className="tnum inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-navy/[0.06] px-2 text-xs font-bold text-navy">
                        #{v.numero_viaje}
                      </span>
                    </td>
                    <td>
                      <span className="tnum block font-semibold text-ink">{v.placa}</span>
                      {v.item != null && <span className="text-xs text-muted">Ítem {v.item}</span>}
                    </td>
                    <td className="tnum whitespace-nowrap">
                      <span className="block text-ink">{fechaCorta(v.fecha)}</span>
                      <span className="text-xs text-faint">
                        {hora(v.inicio_at)}
                        {v.fin_at ? ` – ${hora(v.fin_at)}` : ""}
                      </span>
                    </td>
                    <td className="max-w-[260px]">
                      <span className="block truncate text-body">{v.destino?.nombre ?? "—"}</span>
                      {v.destino?.distrito && (
                        <span className="block truncate text-xs text-muted">{v.destino.distrito}</span>
                      )}
                    </td>
                    <td>
                      <VisorFotos
                        titulo={`Viaje #${v.numero_viaje} · ${v.placa} · ${fechaCorta(v.fecha)}`}
                        fotos={[
                          { label: "Llenado", url: tieneFoto(v.foto_llenado_url) ? v.foto_llenado_url : null },
                          {
                            label: "Conformidad",
                            url: tieneFoto(v.foto_conformidad_url) ? v.foto_conformidad_url : null,
                          },
                        ]}
                      />
                      {v.justificacion && (
                        <p className="mt-1 max-w-[220px] truncate text-xs text-warn" title={v.justificacion}>
                          Justificación: {v.justificacion}
                        </p>
                      )}
                    </td>
                    <td>
                      <Badge tono={e.tono} dot>
                        {e.txt}
                      </Badge>
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/placa/${v.placa}`}
                        className="inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-brand transition hover:bg-brand-soft"
                      >
                        Placa
                        <ChevronRightIcon size={15} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {total === 0 ? (
          <EmptyState
            icon={<RouteIcon size={24} />}
            titulo="No hay viajes para estos filtros"
            detalle="Prueba con otro periodo o limpia los filtros."
          />
        ) : (
          <Paginacion base={base} params={filtros} pagina={pagina} porPagina={POR_PAGINA} total={total} />
        )}
      </Card>
    </div>
  );
}

function Filtro({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">{label}</span>
      {children}
    </label>
  );
}
