import { ReactNode } from "react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import {
  PageHeader,
  Card,
  CardHeader,
  EmptyState,
  Tono,
  BADGE,
  BOTON,
  CAMPO,
  ChipFiltro,
  Paginacion,
  conParams,
} from "../ui";
import {
  LogInIcon,
  LockIcon,
  TruckIcon,
  CameraIcon,
  CheckCircleIcon,
  BanIcon,
  WrenchIcon,
  HistoryIcon,
  ShieldIcon,
  FileTextIcon,
  MapPinIcon,
  UsersIcon,
  LogOutIcon,
  CalendarIcon,
} from "../icons";
import { fechaHora, hoyLima, sumarDias } from "../formato";
import { FiltroForm } from "../formularios";

export const dynamic = "force-dynamic";

const POR_PAGINA = 50;

type InfoEvento = { txt: string; tono: Tono; icon: ReactNode; grupo: "App móvil" | "Panel web" };

const EVENTO: Record<string, InfoEvento> = {
  login: { txt: "Inicio de sesión", tono: "ok", icon: <LogInIcon size={13} />, grupo: "App móvil" },
  inicio_sesion: { txt: "Inicio de sesión", tono: "ok", icon: <LogInIcon size={13} />, grupo: "App móvil" },
  logout: { txt: "Cierre de sesión", tono: "muted", icon: <LockIcon size={13} />, grupo: "App móvil" },
  viaje_iniciado: { txt: "Viaje iniciado", tono: "brand", icon: <TruckIcon size={13} />, grupo: "App móvil" },
  foto_subida: { txt: "Foto capturada", tono: "accent", icon: <CameraIcon size={13} />, grupo: "App móvil" },
  viaje_completado: { txt: "Viaje completado", tono: "ok", icon: <CheckCircleIcon size={13} />, grupo: "App móvil" },
  viaje_finalizado: { txt: "Viaje finalizado", tono: "ok", icon: <CheckCircleIcon size={13} />, grupo: "App móvil" },
  viaje_cancelado: { txt: "Viaje cancelado", tono: "danger", icon: <BanIcon size={13} />, grupo: "App móvil" },
  cambio_estado_cisterna: { txt: "Cambio de estado", tono: "warn", icon: <WrenchIcon size={13} />, grupo: "App móvil" },
  cisterna_creada: { txt: "Cisterna registrada", tono: "brand", icon: <TruckIcon size={13} />, grupo: "Panel web" },
  cisterna_editada: { txt: "Cisterna editada", tono: "navy", icon: <TruckIcon size={13} />, grupo: "Panel web" },
  cisterna_activada: { txt: "Cisterna reactivada", tono: "ok", icon: <TruckIcon size={13} />, grupo: "Panel web" },
  cisterna_desactivada: { txt: "Cisterna dada de baja", tono: "danger", icon: <TruckIcon size={13} />, grupo: "Panel web" },
  personal_habilitado: { txt: "Acceso habilitado", tono: "ok", icon: <UsersIcon size={13} />, grupo: "Panel web" },
  personal_bloqueado: { txt: "Acceso bloqueado", tono: "danger", icon: <UsersIcon size={13} />, grupo: "Panel web" },
  sesion_cerrada_admin: { txt: "Sesión cerrada por oficina", tono: "warn", icon: <LogOutIcon size={13} />, grupo: "Panel web" },
  contrato_creado: { txt: "Contrato registrado", tono: "brand", icon: <FileTextIcon size={13} />, grupo: "Panel web" },
  contrato_editado: { txt: "Contrato editado", tono: "navy", icon: <FileTextIcon size={13} />, grupo: "Panel web" },
  contrato_activado: { txt: "Contrato vigente", tono: "ok", icon: <FileTextIcon size={13} />, grupo: "Panel web" },
  contrato_finalizado: { txt: "Contrato finalizado", tono: "muted", icon: <FileTextIcon size={13} />, grupo: "Panel web" },
  destino_creado: { txt: "Destino registrado", tono: "brand", icon: <MapPinIcon size={13} />, grupo: "Panel web" },
  destino_editado: { txt: "Destino editado", tono: "navy", icon: <MapPinIcon size={13} />, grupo: "Panel web" },
  destino_activado: { txt: "Destino activado", tono: "ok", icon: <MapPinIcon size={13} />, grupo: "Panel web" },
  destino_desactivado: { txt: "Destino desactivado", tono: "muted", icon: <MapPinIcon size={13} />, grupo: "Panel web" },
};

const ETIQUETAS: Record<string, string> = {
  admin: "Admin",
  estado: "Estado",
  item: "Ítem",
  numero: "Contrato",
  nombre: "Nombre",
  rol: "Rol",
  capacidad_litros: "Capacidad",
  vigente: "Vigente",
  numero_viaje: "Viaje",
  tipo: "Tipo",
};

/** Resume el JSON de detalle en "Clave: valor" legibles (omite datos técnicos). */
function resumenDetalle(detalle: unknown) {
  if (!detalle || typeof detalle !== "object") return [];
  return Object.entries(detalle as Record<string, unknown>)
    .filter(([k, v]) => v != null && v !== "" && !k.includes("token") && k !== "personal_id")
    .map(([k, v]) => {
      const valor = typeof v === "boolean" ? (v ? "sí" : "no") : typeof v === "object" ? JSON.stringify(v) : String(v);
      return `${ETIQUETAS[k] ?? k}: ${valor}`;
    });
}

type Params = {
  evento?: string;
  placa?: string;
  rol?: string;
  origen?: string;
  desde?: string;
  hasta?: string;
  pagina?: string;
};

export default async function AuditoriaPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const db = supabaseAdmin();
  const pagina = Math.max(1, Number(sp.pagina) || 1);

  let q = db
    .from("auditoria")
    .select("id, placa, rol, evento, detalle, registrado_at", { count: "exact" })
    .order("registrado_at", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);

  if (sp.evento) {
    q = q.eq("evento", sp.evento);
  } else if (sp.origen) {
    const eventos = Object.entries(EVENTO)
      .filter(([, info]) => (sp.origen === "panel" ? info.grupo === "Panel web" : info.grupo === "App móvil"))
      .map(([k]) => k);
    q = q.in("evento", eventos);
  }
  if (sp.placa) q = q.eq("placa", sp.placa);
  if (sp.rol) q = q.eq("rol", sp.rol);
  if (sp.desde && /^\d{4}-\d{2}-\d{2}$/.test(sp.desde)) q = q.gte("registrado_at", sp.desde);
  if (sp.hasta && /^\d{4}-\d{2}-\d{2}$/.test(sp.hasta)) q = q.lt("registrado_at", sumarDias(sp.hasta, 1));

  const [{ data: eventos, count }, { data: cisternas }] = await Promise.all([
    q,
    db.from("cisternas").select("placa").order("placa"),
  ]);

  const total = count ?? 0;
  const filtros = { ...sp, pagina: undefined };
  const hayFiltros = Object.values(filtros).some(Boolean);
  const base = "/auditoria";
  const hoy = hoyLima();
  const rangos = [
    { label: "Hoy", desde: hoy, hasta: hoy },
    { label: "Últimos 7 días", desde: sumarDias(hoy, -6), hasta: hoy },
    { label: "Este mes", desde: `${hoy.slice(0, 7)}-01`, hasta: hoy },
  ];
  const grupos = ["App móvil", "Panel web"] as const;

  return (
    <div>
      <PageHeader
        titulo="Auditoría"
        subtitulo="Trazabilidad de todo lo que ocurre en la app móvil y en el panel (RNF-11)."
        icon={<HistoryIcon size={22} />}
      />

      <Card className="overflow-hidden">
        <CardHeader
          titulo="Registro de eventos"
          detalle={`${total} evento${total === 1 ? "" : "s"}${hayFiltros ? " con los filtros aplicados" : " en total"}`}
          icon={<ShieldIcon size={16} />}
          accion={
            hayFiltros ? (
              <Link href={base} className={BOTON.fantasma}>
                Limpiar filtros
              </Link>
            ) : undefined
          }
        />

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
            <ChipFiltro
              href={conParams(base, filtros, { desde: undefined, hasta: undefined })}
              activo={!sp.desde && !sp.hasta}
            >
              Todo
            </ChipFiltro>
            <span className="mx-2 hidden h-5 w-px bg-line sm:block" />
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-faint">Origen</span>
            <ChipFiltro href={conParams(base, filtros, { origen: undefined })} activo={!sp.origen}>
              Todos
            </ChipFiltro>
            <ChipFiltro href={conParams(base, filtros, { origen: "app" })} activo={sp.origen === "app"}>
              App móvil
            </ChipFiltro>
            <ChipFiltro href={conParams(base, filtros, { origen: "panel" })} activo={sp.origen === "panel"}>
              Panel web
            </ChipFiltro>
          </div>

          <FiltroForm key={JSON.stringify(sp)} className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {sp.origen && <input type="hidden" name="origen" value={sp.origen} />}
            <label className="col-span-2 block md:col-span-1">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">Evento</span>
              <select name="evento" defaultValue={sp.evento ?? ""} className={CAMPO}>
                <option value="">Todos los eventos</option>
                {grupos.map((g) => (
                  <optgroup key={g} label={g}>
                    {Object.entries(EVENTO)
                      .filter(([k, info]) => info.grupo === g && k !== "inicio_sesion" && k !== "viaje_finalizado")
                      .map(([k, info]) => (
                        <option key={k} value={k}>
                          {info.txt}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">Placa</span>
              <select name="placa" defaultValue={sp.placa ?? ""} className={CAMPO}>
                <option value="">Todas</option>
                {(cisternas ?? []).map((c) => (
                  <option key={c.placa} value={c.placa}>
                    {c.placa}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">Rol</span>
              <select name="rol" defaultValue={sp.rol ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                <option value="chofer">Chofer</option>
                <option value="ayudante">Ayudante</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">Desde</span>
              <input type="date" name="desde" defaultValue={sp.desde} max={hoy} className={CAMPO} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-faint">Hasta</span>
              <input type="date" name="hasta" defaultValue={sp.hasta} max={hoy} className={CAMPO} />
            </label>
          </FiltroForm>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Placa</th>
                <th>Rol</th>
                <th>Detalle</th>
                <th>Fecha y hora</th>
              </tr>
            </thead>
            <tbody>
              {(eventos ?? []).map((e) => {
                const info = EVENTO[e.evento] ?? {
                  txt: e.evento,
                  tono: "muted" as Tono,
                  icon: null,
                  grupo: "App móvil",
                };
                const detalle = resumenDetalle(e.detalle);
                return (
                  <tr key={e.id}>
                    <td>
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[info.tono]}`}
                      >
                        {info.icon}
                        {info.txt}
                      </span>
                    </td>
                    <td className="tnum font-semibold text-ink">{e.placa ?? "—"}</td>
                    <td className="capitalize text-muted">{e.rol ?? "—"}</td>
                    <td className="max-w-[340px]">
                      {detalle.length > 0 ? (
                        <span className="block truncate text-xs text-muted" title={detalle.join(" · ")}>
                          {detalle.join(" · ")}
                        </span>
                      ) : (
                        <span className="text-xs text-faint">—</span>
                      )}
                    </td>
                    <td className="tnum whitespace-nowrap text-muted">{fechaHora(e.registrado_at, true)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {total === 0 ? (
          <EmptyState
            icon={<HistoryIcon size={24} />}
            titulo={hayFiltros ? "No hay eventos para estos filtros" : "Sin eventos registrados"}
            detalle="Las acciones de la app y del panel se registrarán aquí."
          />
        ) : (
          <Paginacion base={base} params={filtros} pagina={pagina} porPagina={POR_PAGINA} total={total} />
        )}
      </Card>
    </div>
  );
}
