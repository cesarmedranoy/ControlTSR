import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card, Badge, EmptyState, BOTON, CAMPO, CAMPO_FILTRO, Campo } from "../ui";
import { MapPinIcon, PlusIcon, PencilIcon, PowerIcon, SearchIcon } from "../icons";
import { FormModal, FiltroForm } from "../formularios";
import { guardarDestino, cambiarEstadoDestino } from "../acciones";

export const dynamic = "force-dynamic";

type Destino = {
  id: number;
  item: number;
  nombre: string;
  distrito: string | null;
  lat: number | null;
  lng: number | null;
  activo: boolean;
};

function DestinoCampos({ destino }: { destino?: Destino }) {
  return (
    <>
      {destino && <input type="hidden" name="id" value={destino.id} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo label="Nombre del destino" className="sm:col-span-2">
          <input name="nombre" required defaultValue={destino?.nombre} placeholder="Huanta - Sector A" className={CAMPO} />
        </Campo>
        <Campo label="Ítem">
          <select name="item" required defaultValue={destino?.item ?? ""} className={CAMPO}>
            <option value="" disabled>
              Selecciona…
            </option>
            <option value="9">Ítem 9</option>
            <option value="10">Ítem 10</option>
          </select>
        </Campo>
        <Campo label="Distrito">
          <input name="distrito" defaultValue={destino?.distrito ?? ""} placeholder="San Juan de Lurigancho" className={CAMPO} />
        </Campo>
        <Campo label="Latitud" ayuda="Opcional. Para mostrarlo en el mapa.">
          <input name="lat" inputMode="decimal" defaultValue={destino?.lat ?? ""} placeholder="-12.0215" className={`${CAMPO} tnum`} />
        </Campo>
        <Campo label="Longitud" ayuda="Ej. desde Google Maps.">
          <input name="lng" inputMode="decimal" defaultValue={destino?.lng ?? ""} placeholder="-76.9921" className={`${CAMPO} tnum`} />
        </Campo>
      </div>
      <label className="flex items-center gap-3 rounded-lg border border-line bg-slate-50/60 p-3.5">
        <input
          type="checkbox"
          name="activo"
          defaultChecked={destino ? destino.activo : true}
          className="h-4 w-4 accent-[var(--color-navy)]"
        />
        <span className="text-sm font-semibold text-ink">Disponible en la app para iniciar viajes</span>
      </label>
    </>
  );
}

export default async function DestinosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; item?: string; estado?: string }>;
}) {
  const sp = await searchParams;
  const db = supabaseAdmin();

  const [{ data: destinos }, { data: viajes }] = await Promise.all([
    db.from("destinos").select("id, item, nombre, distrito, lat, lng, activo").order("item").order("nombre"),
    db.from("viajes").select("destino_id"),
  ]);

  const viajesPorDestino = new Map<number, number>();
  for (const v of viajes ?? []) {
    if (v.destino_id != null) viajesPorDestino.set(v.destino_id, (viajesPorDestino.get(v.destino_id) ?? 0) + 1);
  }

  const q = (sp.q ?? "").trim().toLowerCase();
  const lista = ((destinos ?? []) as Destino[]).filter((d) => {
    if (sp.item && String(d.item) !== sp.item) return false;
    if (sp.estado === "activos" && !d.activo) return false;
    if (sp.estado === "inactivos" && d.activo) return false;
    if (q && !`${d.nombre} ${d.distrito ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const hayFiltros = !!(sp.q || sp.item || sp.estado);

  return (
    <div>
      <PageHeader
        titulo="Destinos"
        subtitulo="Puntos de descarga que el ayudante elige al iniciar un viaje, según el ítem de su cisterna."
        icon={<MapPinIcon size={22} />}
        accion={
          <FormModal
            boton={
              <>
                <PlusIcon size={16} />
                Nuevo destino
              </>
            }
            titulo="Registrar destino"
            accion={guardarDestino}
            textoEnviar="Registrar destino"
          >
            <DestinoCampos />
          </FormModal>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line-soft px-5 py-4">
          <FiltroForm key={JSON.stringify(sp)} className="flex flex-wrap items-end gap-3">
            <div className="relative min-w-[220px] flex-1">
              <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input name="q" defaultValue={sp.q} placeholder="Buscar destino o distrito…" className={`${CAMPO} pl-9`} />
            </div>
            <select name="item" defaultValue={sp.item ?? ""} className={CAMPO_FILTRO}>
              <option value="">Todos los ítems</option>
              <option value="9">Ítem 9</option>
              <option value="10">Ítem 10</option>
            </select>
            <select name="estado" defaultValue={sp.estado ?? ""} className={CAMPO_FILTRO}>
              <option value="">Activos e inactivos</option>
              <option value="activos">Solo activos</option>
              <option value="inactivos">Solo inactivos</option>
            </select>
            <button type="submit" className={BOTON.secundario}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/destinos" className={BOTON.fantasma}>
                Limpiar
              </Link>
            )}
          </FiltroForm>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Destino</th>
                <th>Ítem</th>
                <th>Ubicación</th>
                <th>Viajes</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((d) => (
                <tr key={d.id} className={d.activo ? "" : "opacity-60"}>
                  <td>
                    <p className="font-semibold text-ink">{d.nombre}</p>
                    <p className="text-xs text-muted">{d.distrito ?? "Sin distrito"}</p>
                  </td>
                  <td>
                    <Badge tono="brand">Ítem {d.item}</Badge>
                  </td>
                  <td className="tnum text-xs text-muted">
                    {d.lat != null && d.lng != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${d.lat},${d.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand hover:underline"
                      >
                        {Number(d.lat).toFixed(4)}, {Number(d.lng).toFixed(4)}
                      </a>
                    ) : (
                      "Sin coordenadas"
                    )}
                  </td>
                  <td className="tnum font-semibold text-ink">{viajesPorDestino.get(d.id) ?? 0}</td>
                  <td>
                    <Badge tono={d.activo ? "ok" : "muted"} dot>
                      {d.activo ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <FormModal
                        boton={
                          <>
                            <PencilIcon size={14} />
                            Editar
                          </>
                        }
                        claseBoton={BOTON.fantasma}
                        titulo={`Editar destino`}
                        descripcion={d.nombre}
                        accion={guardarDestino}
                        textoEnviar="Guardar cambios"
                      >
                        <DestinoCampos destino={d} />
                      </FormModal>
                      <FormModal
                        boton={
                          <>
                            <PowerIcon size={14} />
                            {d.activo ? "Desactivar" : "Activar"}
                          </>
                        }
                        claseBoton={d.activo ? BOTON.fantasmaPeligro : BOTON.fantasmaOk}
                        titulo={d.activo ? "Desactivar destino" : "Activar destino"}
                        descripcion={d.nombre}
                        accion={cambiarEstadoDestino}
                        textoEnviar={d.activo ? "Desactivar" : "Activar"}
                        peligro={d.activo}
                      >
                        <input type="hidden" name="id" value={d.id} />
                        <input type="hidden" name="activo" value={d.activo ? "false" : "true"} />
                        <p className="text-sm text-body">
                          {d.activo
                            ? "Dejará de aparecer en la app al iniciar viajes. Los viajes ya registrados se conservan."
                            : "Volverá a aparecer en la app para los viajes del ítem."}
                        </p>
                      </FormModal>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lista.length === 0 && (
          <EmptyState
            icon={<MapPinIcon size={24} />}
            titulo={hayFiltros ? "Ningún destino coincide con los filtros" : "No hay destinos registrados"}
          />
        )}
        {lista.length > 0 && (
          <div className="border-t border-line-soft bg-slate-50/60 px-5 py-3 text-xs text-muted">
            <b className="tnum font-semibold text-ink">{lista.length}</b> destino{lista.length === 1 ? "" : "s"}
          </div>
        )}
      </Card>
    </div>
  );
}
