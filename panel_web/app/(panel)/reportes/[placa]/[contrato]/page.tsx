import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import { aFecha } from "@/lib/fechas";
import { cargarReporte, TEXTO_PENDIENTE, Pagina, Pendiente } from "@/lib/reportes";
import { Card, CardHeader, Badge, EmptyState, BOTON, CAMPO, Campo } from "../../../ui";
import {
  ArrowLeftIcon,
  DownloadIcon,
  CheckCircleIcon,
  WrenchIcon,
  ImageIcon,
  PencilIcon,
  HistoryIcon,
  CameraIcon,
  BarChartIcon,
  MapPinIcon,
} from "../../../icons";
import { fechaCorta, fechaHora } from "../../../formato";
import { FormModal } from "../../../formularios";
import {
  reemplazarFoto,
  editarDatosPagina,
  procesarPagina,
  descartarFoto,
  restaurarVersion,
  marcarListo,
  reabrirReporte,
} from "../../acciones";
import AvisoMigracion from "../../aviso-migracion";

export const dynamic = "force-dynamic";

type Version = {
  id: number;
  viaje_id: number;
  version: number;
  cambio: string;
  admin_email: string | null;
  created_at: string;
  datos: { url_estampada?: string | null } | null;
};

function horaLima(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
  }).format(aFecha(iso));
}

export default async function ReportePage({
  params,
}: {
  params: Promise<{ placa: string; contrato: string }>;
}) {
  const { placa: placaParam, contrato: contratoParam } = await params;
  const placa = decodeURIComponent(placaParam).toUpperCase();
  const reporte = await cargarReporte(placa, Number(contratoParam));
  if (!reporte) notFound();

  const { contrato, paginas, pendientes, listo, migracionPendiente } = reporte;
  const ids = [...paginas.map((p) => p.viaje.id), ...pendientes.map((p) => p.viaje.id)];
  const { data: versionesData } = ids.length
    ? await supabaseAdmin()
        .from("reporte_versiones")
        .select("id, viaje_id, version, cambio, admin_email, created_at, datos")
        .in("viaje_id", ids)
        .order("version", { ascending: false })
    : { data: [] };
  const versiones = new Map<number, Version[]>();
  for (const v of (versionesData ?? []) as Version[]) {
    versiones.set(v.viaje_id, [...(versiones.get(v.viaje_id) ?? []), v]);
  }

  const diapositivas: Pagina[][] = [];
  paginas.forEach((p, i) => {
    if (i % 4 === 0) diapositivas.push([]);
    diapositivas[diapositivas.length - 1].push(p);
  });
  const correcciones = (versionesData ?? []).length;
  const bloqueado = migracionPendiente;

  return (
    <div>
      <Link
        href="/reportes"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-navy"
      >
        <ArrowLeftIcon size={16} />
        Volver a reportes
      </Link>

      {migracionPendiente && <AvisoMigracion />}

      <div className="relative mb-6 overflow-hidden rounded-2xl bg-navy-deep text-white shadow-pop">
        <div className="tsr-grid pointer-events-none absolute inset-0 opacity-[0.05]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6 p-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="tnum text-2xl font-bold tracking-wide">Reporte {placa}</h1>
              {pendientes.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200 ring-1 ring-inset ring-amber-300/25">
                  {pendientes.length} pendiente{pendientes.length === 1 ? "" : "s"}
                </span>
              ) : listo ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-300/25">
                  Listo para SEDAPAL
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 px-2.5 py-0.5 text-xs font-semibold text-sky-200 ring-1 ring-inset ring-sky-300/25">
                  Completo · por revisar
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-white/60">
              Contrato {contrato.numero} · Ítem {contrato.item} · {fechaCorta(contrato.fecha_inicio)} al{" "}
              {fechaCorta(contrato.fecha_fin)}
            </p>
            {listo && (
              <p className="mt-1 text-xs text-white/45">
                Marcado por {listo.marcado_por} el {fechaHora(listo.marcado_at)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-4 divide-x divide-white/10 rounded-xl bg-white/[0.05] ring-1 ring-inset ring-white/10">
            <Dato label="Páginas" valor={paginas.length} />
            <Dato label="Diapositivas" valor={diapositivas.length} />
            <Dato label="Pendientes" valor={pendientes.length} />
            <Dato label="Correcciones" valor={correcciones} />
          </div>
        </div>
        <div className="relative flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-white/[0.03] px-6 py-3">
          <a
            href={`/api/admin/reportes?placa=${placa}&contrato=${contrato.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
          >
            <DownloadIcon size={15} />
            Descargar PPT
          </a>
          {listo ? (
            <FormModal
              boton="Reabrir reporte"
              claseBoton="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/10"
              titulo="Reabrir reporte"
              accion={reabrirReporte}
              textoEnviar="Reabrir"
            >
              <input type="hidden" name="placa" value={placa} />
              <input type="hidden" name="contrato_id" value={contrato.id} />
              <p className="text-sm text-body">
                El reporte dejará de figurar como listo para SEDAPAL hasta que vuelvas a marcarlo.
              </p>
            </FormModal>
          ) : pendientes.length > 0 || bloqueado || paginas.length === 0 ? (
            <button
              type="button"
              disabled
              title={
                pendientes.length > 0
                  ? "Resuelve los pendientes antes de marcarlo como listo"
                  : "No disponible"
              }
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-accent/40 px-3.5 py-2 text-sm font-semibold text-white/70"
            >
              <CheckCircleIcon size={15} />
              Marcar listo para SEDAPAL
            </button>
          ) : (
            <FormModal
              boton={
                <>
                  <CheckCircleIcon size={15} />
                  Marcar listo para SEDAPAL
                </>
              }
              claseBoton="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
              titulo="Marcar listo para SEDAPAL"
              descripcion={`${placa} · ${contrato.numero}`}
              accion={marcarListo}
              textoEnviar="Confirmar"
            >
              <input type="hidden" name="placa" value={placa} />
              <input type="hidden" name="contrato_id" value={contrato.id} />
              <p className="text-sm text-body">
                Confirmas que revisaste las {paginas.length} páginas del reporte y que está listo para
                entregarse a SEDAPAL. Si después se corrige alguna página, la marca se quitará sola.
              </p>
            </FormModal>
          )}
        </div>
      </div>

      {pendientes.length > 0 && (
        <Card className="mb-6 overflow-hidden border-warn/30">
          <CardHeader
            titulo="Pendientes por corregir"
            detalle="Hasta resolverlos no se puede marcar el reporte como listo para SEDAPAL (HU-15)."
            icon={<WrenchIcon size={16} />}
          />
          <ul className="divide-y divide-line-soft">
            {pendientes.map((p) => (
              <FilaPendiente key={`${p.tipo}-${p.viaje.id}`} p={p} bloqueado={bloqueado} />
            ))}
          </ul>
        </Card>
      )}

      {paginas.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarChartIcon size={24} />}
            titulo="Este reporte aún no tiene páginas"
            detalle="Se agregan solas cuando la placa completa viajes dentro del contrato."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {diapositivas.map((grupo, i) => (
            <section key={i}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                Diapositiva {i + 1}
                <span className="text-xs font-normal text-muted">
                  · {fechaCorta(grupo[0].viaje.fecha)}
                  {grupo.at(-1)!.viaje.fecha !== grupo[0].viaje.fecha
                    ? ` – ${fechaCorta(grupo.at(-1)!.viaje.fecha)}`
                    : ""}
                </span>
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {grupo.map((p) => (
                  <TarjetaPagina
                    key={p.viaje.id}
                    p={p}
                    historial={versiones.get(p.viaje.id) ?? []}
                    bloqueado={bloqueado}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Dato({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="px-4 py-3 text-center">
      <p className="tnum text-xl font-bold leading-none">{valor}</p>
      <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-white/50">{label}</p>
    </div>
  );
}

function CampoFoto({ viajeId }: { viajeId: number }) {
  return (
    <>
      <input type="hidden" name="viaje_id" value={viajeId} />
      <Campo label="Foto de llenado" ayuda="JPG o PNG de hasta 8 MB. Se estampará con los datos GPS de la página.">
        <input
          type="file"
          name="foto"
          accept="image/jpeg,image/png"
          required
          className="block w-full text-sm text-body file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3.5 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-navy-soft"
        />
      </Campo>
    </>
  );
}

function FilaPendiente({ p, bloqueado }: { p: Pendiente; bloqueado: boolean }) {
  const t = TEXTO_PENDIENTE[p.tipo];
  const v = p.viaje;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warn-soft text-warn">
          {p.tipo === "foto_sin_viaje" ? <ImageIcon size={16} /> : <CameraIcon size={16} />}
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">
            {t.titulo} · Viaje #{v.numero_viaje} del {fechaCorta(v.fecha)}
          </p>
          <p className="text-xs text-muted">
            {t.detalle} {v.destino ? `Destino: ${v.destino}.` : ""}{" "}
            {p.tipo === "foto_sin_viaje" ? `Estado del viaje: ${v.estado.replace("_", " ")}.` : ""}
          </p>
        </div>
      </div>
      {bloqueado ? null : p.tipo === "sin_foto" ? (
        <FormModal
          boton={
            <>
              <CameraIcon size={14} />
              Subir foto
            </>
          }
          claseBoton={BOTON.secundario}
          titulo={`Agregar foto · viaje #${v.numero_viaje}`}
          descripcion={`${v.placa} · ${fechaCorta(v.fecha)}`}
          accion={reemplazarFoto}
          textoEnviar="Subir y estampar"
        >
          <CampoFoto viajeId={v.id} />
        </FormModal>
      ) : p.tipo === "sin_procesar" ? (
        <FormModal
          boton="Procesar ahora"
          claseBoton={BOTON.secundario}
          titulo={`Procesar foto · viaje #${v.numero_viaje}`}
          accion={procesarPagina}
          textoEnviar="Procesar"
        >
          <input type="hidden" name="viaje_id" value={v.id} />
          <p className="text-sm text-body">
            Se estampará la foto de llenado del viaje con sus datos GPS y se agregará al reporte.
          </p>
        </FormModal>
      ) : (
        <FormModal
          boton="Descartar foto"
          claseBoton={BOTON.fantasmaPeligro}
          titulo={`Descartar foto · viaje #${v.numero_viaje}`}
          accion={descartarFoto}
          textoEnviar="Descartar"
          peligro
        >
          <input type="hidden" name="viaje_id" value={v.id} />
          <p className="text-sm text-body">
            La foto pertenece a un viaje que no se completó y no debe ir en el reporte. Se guardará una
            versión por si necesitas recuperarla.
          </p>
        </FormModal>
      )}
    </li>
  );
}

function TarjetaPagina({
  p,
  historial,
  bloqueado,
}: {
  p: Pagina;
  historial: Version[];
  bloqueado: boolean;
}) {
  const { viaje: v, foto } = p;
  const titulo = `Viaje #${v.numero_viaje} · ${fechaCorta(v.fecha)}`;
  return (
    <Card className="flex flex-col overflow-hidden">
      {foto?.url_estampada ? (
        <a href={foto.url_estampada} target="_blank" rel="noreferrer" className="group block bg-canvas">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={foto.url_estampada}
            alt={titulo}
            loading="lazy"
            className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90"
          />
        </a>
      ) : (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 bg-canvas text-faint">
          <ImageIcon size={24} />
          <span className="text-xs font-medium">Sin foto estampada</span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="tnum text-sm font-bold text-ink">{titulo}</p>
          {historial.length > 0 && <Badge tono="brand">Corregida</Badge>}
        </div>
        <p className="truncate text-xs text-muted">
          {horaLima(foto?.capturada_at ?? v.inicio_at)} · {v.destino ?? "Sin destino"}
        </p>
        {foto?.direccion && (
          <p className="mt-1 flex items-start gap-1 text-xs text-body" title={foto.direccion}>
            <MapPinIcon size={12} className="mt-0.5 shrink-0 text-faint" />
            <span className="line-clamp-2">{foto.direccion}</span>
          </p>
        )}
        {foto?.indice != null && <p className="tnum mt-1 text-[11px] text-faint">Índice {foto.indice}</p>}

        {!bloqueado && (
          <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-line-soft pt-3">
            <FormModal
              boton={
                <>
                  <CameraIcon size={13} />
                  Foto
                </>
              }
              claseBoton={BOTON.fantasma}
              tituloBoton="Reemplazar foto"
              titulo={`Reemplazar foto · ${titulo}`}
              accion={reemplazarFoto}
              textoEnviar="Reemplazar"
            >
              <CampoFoto viajeId={v.id} />
            </FormModal>
            {foto && (
              <FormModal
                boton={
                  <>
                    <PencilIcon size={13} />
                    Datos
                  </>
                }
                claseBoton={BOTON.fantasma}
                tituloBoton="Corregir datos estampados"
                titulo={`Corregir datos · ${titulo}`}
                descripcion="La página se vuelve a estampar con los datos corregidos."
                accion={editarDatosPagina}
                textoEnviar="Guardar y estampar"
              >
                <input type="hidden" name="viaje_id" value={v.id} />
                <Campo label="Dirección">
                  <input name="direccion" required defaultValue={foto.direccion ?? ""} className={CAMPO} />
                </Campo>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Campo label="Distrito">
                    <input name="distrito" defaultValue={foto.distrito ?? ""} className={CAMPO} />
                  </Campo>
                  <Campo label="Provincia">
                    <input name="provincia" defaultValue={foto.provincia ?? ""} className={CAMPO} />
                  </Campo>
                  <Campo label="Hora" ayuda={`Del ${fechaCorta(v.fecha)}`}>
                    <input
                      name="hora"
                      type="time"
                      required
                      defaultValue={horaLima(foto.capturada_at ?? v.inicio_at)}
                      className={`${CAMPO} tnum`}
                    />
                  </Campo>
                </div>
              </FormModal>
            )}
            <FormModal
              boton={
                <>
                  <HistoryIcon size={13} />
                  {historial.length}
                </>
              }
              claseBoton={BOTON.fantasma}
              tituloBoton="Historial de versiones"
              titulo={`Historial · ${titulo}`}
              descripcion="Elige una versión anterior para restaurarla. El estado actual se guarda antes."
              accion={restaurarVersion}
              textoEnviar="Restaurar versión"
              ancho="lg"
            >
              {historial.length === 0 ? (
                <p className="text-sm text-muted">Esta página no tiene correcciones todavía.</p>
              ) : (
                <ul className="space-y-2">
                  {historial.map((h) => (
                    <li key={h.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 transition has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                        <input type="radio" name="version_id" value={h.id} className="accent-[var(--color-brand)]" />
                        {h.datos?.url_estampada ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={h.datos.url_estampada}
                            alt=""
                            className="h-12 w-16 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-canvas text-[10px] text-faint">
                            Sin página
                          </span>
                        )}
                        <span className="min-w-0 text-sm">
                          <span className="block font-semibold text-ink">
                            Versión {h.version} · antes de “{h.cambio}”
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {fechaHora(h.created_at)} · {h.admin_email ?? "—"}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </FormModal>
          </div>
        )}
      </div>
    </Card>
  );
}
