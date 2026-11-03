import Link from "next/link";
import { listarReportes } from "@/lib/reportes";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  StatCard,
  ChipFiltro,
  conParams,
  BOTON,
} from "../ui";
import {
  BarChartIcon,
  CheckCircleIcon,
  WrenchIcon,
  FileTextIcon,
  ChevronRightIcon,
  DownloadIcon,
} from "../icons";
import { fechaCorta } from "../formato";
import AvisoMigracion from "./aviso-migracion";

export const dynamic = "force-dynamic";

type Params = { estado?: string; vigencia?: string };

export default async function ReportesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { reportes, migracionPendiente } = await listarReportes();

  const estadoDe = (r: (typeof reportes)[number]) =>
    r.pendientes > 0 ? "pendientes" : r.listoAt ? "listos" : "revision";
  const conPendientes = reportes.filter((r) => estadoDe(r) === "pendientes").length;
  const listos = reportes.filter((r) => estadoDe(r) === "listos").length;

  const vigencia = sp.vigencia ?? "vigentes";
  const lista = reportes.filter((r) => {
    if (vigencia === "vigentes" && !r.contrato.activo) return false;
    if (sp.estado && estadoDe(r) !== sp.estado) return false;
    return true;
  });
  const base = "/reportes";

  return (
    <div>
      <PageHeader
        titulo="Reportes SEDAPAL"
        subtitulo="Reporte fotográfico de cada placa por contrato. Revísalo, corrige lo que falte y márcalo como listo para SEDAPAL."
        icon={<BarChartIcon size={22} />}
      />

      {migracionPendiente && <AvisoMigracion />}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Reportes" value={reportes.length} icon={<FileTextIcon size={19} />} tono="navy" />
        <StatCard
          label="Con pendientes"
          value={conPendientes}
          icon={<WrenchIcon size={19} />}
          tono={conPendientes > 0 ? "warn" : "ok"}
          hint="Viajes sin foto o fotos sin viaje"
        />
        <StatCard
          label="Listos para SEDAPAL"
          value={listos}
          icon={<CheckCircleIcon size={19} />}
          tono="ok"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line-soft px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-faint">Contratos</span>
            <ChipFiltro href={conParams(base, sp, { vigencia: undefined })} activo={vigencia === "vigentes"}>
              Vigentes
            </ChipFiltro>
            <ChipFiltro href={conParams(base, sp, { vigencia: "todos" })} activo={vigencia === "todos"}>
              Todos
            </ChipFiltro>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-faint">Estado</span>
            <ChipFiltro href={conParams(base, sp, { estado: undefined })} activo={!sp.estado}>
              Todos
            </ChipFiltro>
            <ChipFiltro href={conParams(base, sp, { estado: "pendientes" })} activo={sp.estado === "pendientes"}>
              Con pendientes
            </ChipFiltro>
            <ChipFiltro href={conParams(base, sp, { estado: "revision" })} activo={sp.estado === "revision"}>
              Por revisar
            </ChipFiltro>
            <ChipFiltro href={conParams(base, sp, { estado: "listos" })} activo={sp.estado === "listos"}>
              Listos
            </ChipFiltro>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Placa</th>
                <th>Contrato</th>
                <th>Vigencia</th>
                <th>Páginas</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => {
                const estado = estadoDe(r);
                const href = `/reportes/${r.placa}/${r.contrato.id}`;
                return (
                  <tr key={`${r.placa}|${r.contrato.id}`}>
                    <td className="tnum font-bold text-ink">{r.placa}</td>
                    <td>
                      <p className="font-semibold text-ink">{r.contrato.numero}</p>
                      <p className="text-xs text-muted">
                        Ítem {r.contrato.item}
                        {r.contrato.activo ? "" : " · finalizado"}
                      </p>
                    </td>
                    <td className="tnum whitespace-nowrap text-muted">
                      {fechaCorta(r.contrato.fecha_inicio)} – {fechaCorta(r.contrato.fecha_fin)}
                    </td>
                    <td>
                      <span className="tnum font-semibold text-ink">{r.paginas}</span>
                      {r.ultimaFecha && (
                        <span className="block text-xs text-muted">último viaje {fechaCorta(r.ultimaFecha)}</span>
                      )}
                    </td>
                    <td>
                      {estado === "pendientes" ? (
                        <Badge tono="warn" dot>
                          {r.pendientes} pendiente{r.pendientes === 1 ? "" : "s"}
                        </Badge>
                      ) : estado === "listos" ? (
                        <Badge tono="ok" dot>
                          Listo para SEDAPAL
                        </Badge>
                      ) : (
                        <Badge tono="brand" dot>
                          Completo · por revisar
                        </Badge>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={`/api/admin/reportes?placa=${r.placa}&contrato=${r.contrato.id}`}
                          className={BOTON.fantasma}
                          title="Descargar PPT"
                        >
                          <DownloadIcon size={14} />
                          PPT
                        </a>
                        <Link href={href} className={BOTON.fantasma}>
                          Revisar
                          <ChevronRightIcon size={15} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {lista.length === 0 && (
          <EmptyState
            icon={<BarChartIcon size={24} />}
            titulo="No hay reportes para este filtro"
            detalle="Los reportes aparecen cuando una placa completa viajes dentro de un contrato."
          />
        )}
      </Card>
    </div>
  );
}
