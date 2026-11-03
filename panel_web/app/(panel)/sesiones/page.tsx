import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { aFecha } from "@/lib/fechas";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  StatCard,
  Avatar,
  BOTON,
  CAMPO,
  CAMPO_FILTRO,
} from "../ui";
import { KeyIcon, UserIcon, TruckIcon, SearchIcon, LogOutIcon, PhoneIcon } from "../icons";
import { fechaHora } from "../formato";
import { FormModal, FiltroForm } from "../formularios";
import { cerrarSesion } from "../acciones";

export const dynamic = "force-dynamic";

export default async function SesionesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; rol?: string; placa?: string; estado?: string }>;
}) {
  const sp = await searchParams;
  const db = supabaseAdmin();

  const [{ data: sesiones }, { data: cisternas }] = await Promise.all([
    db
      .from("sesiones_activas")
      .select("placa, rol, creada_at, expira_at, personal:personal_id (nombre, telefono)")
      .order("creada_at", { ascending: false }),
    db.from("cisternas").select("placa").order("placa"),
  ]);

  const ahora = new Date();
  const todas = (sesiones ?? []).map((s) => {
    const p = Array.isArray(s.personal) ? s.personal[0] : s.personal;
    const vigente = !s.expira_at || aFecha(s.expira_at) > ahora;
    return { ...s, persona: p, vigente };
  });
  const activas = todas.filter((s) => s.vigente);
  const choferes = activas.filter((s) => s.rol === "chofer").length;

  const estado = sp.estado ?? "activas";
  const q = (sp.q ?? "").trim().toLowerCase();
  const lista = todas.filter((s) => {
    if (estado === "activas" && !s.vigente) return false;
    if (estado === "expiradas" && s.vigente) return false;
    if (sp.rol && s.rol !== sp.rol) return false;
    if (sp.placa && s.placa !== sp.placa) return false;
    if (q && !`${s.placa} ${s.persona?.nombre ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const hayFiltros = !!(sp.q || sp.rol || sp.placa || sp.estado);

  return (
    <div>
      <PageHeader
        titulo="Sesiones"
        subtitulo="Personal conectado a la app móvil. Una sesión por placa y rol; puedes cerrarla si se pierde el celular (HU-03)."
        icon={<KeyIcon size={22} />}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Sesiones activas" value={activas.length} icon={<KeyIcon size={19} />} tono="navy" />
        <StatCard label="Choferes conectados" value={choferes} icon={<TruckIcon size={19} />} tono="brand" />
        <StatCard
          label="Ayudantes conectados"
          value={activas.length - choferes}
          icon={<UserIcon size={19} />}
          tono="muted"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line-soft px-5 py-4">
          <FiltroForm key={JSON.stringify(sp)} className="flex flex-wrap items-end gap-3">
            <div className="relative min-w-[220px] flex-1">
              <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input name="q" defaultValue={sp.q} placeholder="Buscar trabajador o placa…" className={`${CAMPO} pl-9`} />
            </div>
            <select name="placa" defaultValue={sp.placa ?? ""} className={CAMPO_FILTRO}>
              <option value="">Todas las placas</option>
              {(cisternas ?? []).map((c) => (
                <option key={c.placa} value={c.placa}>
                  {c.placa}
                </option>
              ))}
            </select>
            <select name="rol" defaultValue={sp.rol ?? ""} className={CAMPO_FILTRO}>
              <option value="">Chofer y ayudante</option>
              <option value="chofer">Solo choferes</option>
              <option value="ayudante">Solo ayudantes</option>
            </select>
            <select name="estado" defaultValue={estado} className={CAMPO_FILTRO}>
              <option value="activas">Activas</option>
              <option value="expiradas">Expiradas</option>
              <option value="todas">Todas</option>
            </select>
            <button type="submit" className={BOTON.secundario}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/sesiones" className={BOTON.fantasma}>
                Limpiar
              </Link>
            )}
          </FiltroForm>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>Placa</th>
                <th>Rol</th>
                <th>Inició</th>
                <th>Expira</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((s) => (
                <tr key={`${s.placa}|${s.rol}|${s.creada_at}`}>
                  <td>
                    <span className="flex items-center gap-3">
                      <Avatar nombre={s.persona?.nombre} />
                      <span>
                        <span className="block font-semibold text-ink">{s.persona?.nombre ?? "—"}</span>
                        {s.persona?.telefono && (
                          <span className="tnum flex items-center gap-1 text-xs text-muted">
                            <PhoneIcon size={11} />
                            {s.persona.telefono}
                          </span>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="tnum font-semibold text-ink">{s.placa}</td>
                  <td>
                    <Badge tono={s.rol === "chofer" ? "brand" : "muted"}>
                      {s.rol === "chofer" ? "Chofer" : "Ayudante"}
                    </Badge>
                  </td>
                  <td className="tnum whitespace-nowrap text-muted">{fechaHora(s.creada_at)}</td>
                  <td className="tnum whitespace-nowrap text-muted">{fechaHora(s.expira_at)}</td>
                  <td>
                    <Badge tono={s.vigente ? "ok" : "muted"} dot>
                      {s.vigente ? "Activa" : "Expirada"}
                    </Badge>
                  </td>
                  <td className="text-right">
                    <FormModal
                      boton={
                        <>
                          <LogOutIcon size={14} />
                          Cerrar sesión
                        </>
                      }
                      claseBoton={BOTON.fantasmaPeligro}
                      titulo="Cerrar sesión remota"
                      descripcion={`${s.persona?.nombre ?? "Trabajador"} · ${s.placa} · ${s.rol}`}
                      accion={cerrarSesion}
                      textoEnviar="Cerrar sesión"
                      peligro
                    >
                      <input type="hidden" name="placa" value={s.placa} />
                      <input type="hidden" name="rol" value={s.rol} />
                      <p className="text-sm text-body">
                        La app del celular quedará desconectada de inmediato y el trabajador tendrá que
                        volver a ingresar con un código nuevo. Úsalo si se perdió o cambió el celular.
                      </p>
                    </FormModal>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lista.length === 0 && (
          <EmptyState
            icon={<KeyIcon size={24} />}
            titulo={hayFiltros ? "Ninguna sesión coincide con los filtros" : "No hay sesiones activas"}
            detalle="Cuando un chofer o ayudante inicie sesión en la app aparecerá aquí."
          />
        )}
        {lista.length > 0 && (
          <div className="border-t border-line-soft bg-slate-50/60 px-5 py-3 text-xs text-muted">
            <b className="tnum font-semibold text-ink">{lista.length}</b> sesión
            {lista.length === 1 ? "" : "es"}
          </div>
        )}
      </Card>
    </div>
  );
}
