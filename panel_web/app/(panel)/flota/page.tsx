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
import {
  UsersIcon,
  TruckIcon,
  PlusIcon,
  PencilIcon,
  PowerIcon,
  SearchIcon,
  KeyIcon,
  WrenchIcon,
  PhoneIcon,
} from "../icons";
import { FormModal, FiltroForm } from "../formularios";
import {
  guardarCisterna,
  cambiarEstadoCisterna,
  cambiarEstadoPersonal,
} from "../acciones";
import CisternaCampos, { ContratoOpcion } from "./cisterna-campos";

export const dynamic = "force-dynamic";

type Persona = {
  id: number;
  placa: string;
  rol: string;
  nombre: string;
  dni: string | null;
  telefono: string;
  activo: boolean;
};

export default async function FlotaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; item?: string; estado?: string; alta?: string }>;
}) {
  const sp = await searchParams;
  const db = supabaseAdmin();

  const [{ data: cisternas }, { data: personal }, { data: sesiones }, { data: contratos }] =
    await Promise.all([
      db.from("cisternas").select("placa, item, capacidad_litros, estado, activo").order("placa"),
      db.from("personal").select("id, placa, rol, nombre, dni, telefono, activo"),
      db.from("sesiones_activas").select("placa, rol, expira_at"),
      db.from("contratos").select("item, numero, zona, activo").order("item"),
    ]);

  const ahora = new Date();
  const conectados = new Set(
    (sesiones ?? [])
      .filter((s) => !s.expira_at || aFecha(s.expira_at) > ahora)
      .map((s) => `${s.placa}|${s.rol}`)
  );
  const personaDe = (placa: string, rol: string) =>
    (personal ?? []).find((p) => p.placa === placa && p.rol === rol) as Persona | undefined;
  const contratoVigente = (item: number) =>
    (contratos ?? []).find((c) => c.item === item && c.activo);

  const q = (sp.q ?? "").trim().toLowerCase();
  const lista = (cisternas ?? []).filter((c) => {
    if (sp.item && String(c.item) !== sp.item) return false;
    if (sp.estado && c.estado !== sp.estado) return false;
    if (sp.alta === "activas" && !c.activo) return false;
    if (sp.alta === "inactivas" && c.activo) return false;
    if (q) {
      const texto = [
        c.placa,
        personaDe(c.placa, "chofer")?.nombre,
        personaDe(c.placa, "ayudante")?.nombre,
        personaDe(c.placa, "chofer")?.dni,
        personaDe(c.placa, "ayudante")?.dni,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  });

  const activas = (cisternas ?? []).filter((c) => c.activo);
  const enMantenimiento = activas.filter((c) => c.estado === "mantenimiento").length;
  const hayFiltros = !!(sp.q || sp.item || sp.estado || sp.alta);

  return (
    <div>
      <PageHeader
        titulo="Flota y personal"
        subtitulo="Registra las cisternas, su ítem de contrato, el chofer y el ayudante con sus celulares (HU-04)."
        icon={<UsersIcon size={22} />}
        accion={
          <FormModal
            boton={
              <>
                <PlusIcon size={16} />
                Nueva cisterna
              </>
            }
            titulo="Registrar cisterna"
            descripcion="Da de alta la unidad y el personal que podrá ingresar a la app."
            accion={guardarCisterna}
            textoEnviar="Registrar cisterna"
            ancho="lg"
          >
            <CisternaCampos contratos={(contratos ?? []) as ContratoOpcion[]} />
          </FormModal>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Cisternas activas" value={activas.length} icon={<TruckIcon size={19} />} tono="navy" />
        <StatCard
          label="En mantenimiento"
          value={enMantenimiento}
          icon={<WrenchIcon size={19} />}
          tono="warn"
        />
        <StatCard
          label="Personal habilitado"
          value={(personal ?? []).filter((p) => p.activo).length}
          icon={<UsersIcon size={19} />}
          tono="brand"
        />
        <StatCard label="Conectados ahora" value={conectados.size} icon={<KeyIcon size={19} />} tono="ok" />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line-soft px-5 py-4">
          <FiltroForm key={JSON.stringify(sp)} className="flex flex-wrap items-end gap-3">
            <div className="relative min-w-[220px] flex-1">
              <SearchIcon
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                name="q"
                defaultValue={sp.q}
                placeholder="Buscar placa, nombre o DNI…"
                className={`${CAMPO} pl-9`}
              />
            </div>
            <select name="item" defaultValue={sp.item ?? ""} className={CAMPO_FILTRO}>
              <option value="">Todos los ítems</option>
              <option value="9">Ítem 9</option>
              <option value="10">Ítem 10</option>
            </select>
            <select name="estado" defaultValue={sp.estado ?? ""} className={CAMPO_FILTRO}>
              <option value="">Cualquier estado</option>
              <option value="operativa">Operativa</option>
              <option value="mantenimiento">En mantenimiento</option>
            </select>
            <select name="alta" defaultValue={sp.alta ?? ""} className={CAMPO_FILTRO}>
              <option value="">Activas e inactivas</option>
              <option value="activas">Solo activas</option>
              <option value="inactivas">Solo inactivas</option>
            </select>
            <button type="submit" className={BOTON.secundario}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/flota" className={BOTON.fantasma}>
                Limpiar
              </Link>
            )}
          </FiltroForm>
        </div>

        <div className="overflow-x-auto">
          <table className="tsr-table">
            <thead>
              <tr>
                <th>Unidad</th>
                <th>Contrato</th>
                <th>Estado</th>
                <th>Chofer</th>
                <th>Ayudante</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const chofer = personaDe(c.placa, "chofer");
                const ayudante = personaDe(c.placa, "ayudante");
                const contrato = contratoVigente(c.item);
                return (
                  <tr key={c.placa} className={c.activo ? "" : "opacity-60"}>
                    <td>
                      <Link href={`/placa/${c.placa}`} className="group flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white">
                          <TruckIcon size={17} />
                        </span>
                        <span>
                          <span className="tnum block font-bold text-ink group-hover:text-brand">
                            {c.placa}
                          </span>
                          <span className="tnum text-xs text-muted">
                            {c.capacidad_litros?.toLocaleString("es-PE") ?? "—"} L
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <Badge tono="brand">Ítem {c.item}</Badge>
                      <p className="mt-1 text-xs text-muted">
                        {contrato ? contrato.numero : "Sin contrato vigente"}
                      </p>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <Badge tono={c.estado === "operativa" ? "ok" : "warn"} dot>
                          {c.estado === "operativa" ? "Operativa" : "Mantenimiento"}
                        </Badge>
                        {!c.activo && <Badge tono="danger">Dada de baja</Badge>}
                      </div>
                    </td>
                    <td>
                      <CeldaPersona persona={chofer} conectado={conectados.has(`${c.placa}|chofer`)} />
                    </td>
                    <td>
                      <CeldaPersona persona={ayudante} conectado={conectados.has(`${c.placa}|ayudante`)} />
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
                          titulo={`Editar cisterna ${c.placa}`}
                          descripcion="Actualiza la unidad y su tripulación."
                          accion={guardarCisterna}
                          textoEnviar="Guardar cambios"
                          ancho="lg"
                        >
                          <CisternaCampos
                            contratos={(contratos ?? []) as ContratoOpcion[]}
                            cisterna={{
                              placa: c.placa,
                              item: c.item,
                              capacidad_litros: c.capacidad_litros,
                              estado: c.estado,
                            }}
                            chofer={chofer}
                            ayudante={ayudante}
                          />
                        </FormModal>
                        <FormModal
                          boton={
                            <>
                              <PowerIcon size={14} />
                              {c.activo ? "Dar de baja" : "Reactivar"}
                            </>
                          }
                          claseBoton={c.activo ? BOTON.fantasmaPeligro : BOTON.fantasmaOk}
                          titulo={c.activo ? `Dar de baja ${c.placa}` : `Reactivar ${c.placa}`}
                          accion={cambiarEstadoCisterna}
                          textoEnviar={c.activo ? "Dar de baja" : "Reactivar"}
                          peligro={c.activo}
                        >
                          <input type="hidden" name="placa" value={c.placa} />
                          <input type="hidden" name="activo" value={c.activo ? "false" : "true"} />
                          <p className="text-sm text-body">
                            {c.activo
                              ? "La unidad dejará de operar: su chofer y ayudante no podrán ingresar a la app y se cerrarán sus sesiones abiertas. El historial de viajes se conserva."
                              : "La unidad volverá a operar y su personal podrá ingresar nuevamente a la app."}
                          </p>
                        </FormModal>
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
            icon={<TruckIcon size={24} />}
            titulo={hayFiltros ? "Ninguna cisterna coincide con los filtros" : "No hay cisternas registradas"}
            detalle={hayFiltros ? "Prueba con otros criterios o limpia los filtros." : "Registra la primera con el botón “Nueva cisterna”."}
          />
        )}
      </Card>
    </div>
  );
}

function CeldaPersona({ persona, conectado }: { persona?: Persona; conectado: boolean }) {
  if (!persona) return <span className="text-xs text-faint">Sin asignar</span>;
  const tono = !persona.activo ? "danger" : conectado ? "ok" : "muted";
  const estado = !persona.activo ? "Bloqueado" : conectado ? "Conectado" : "Sin sesión";

  return (
    <div className="flex items-start gap-2.5">
      <Avatar nombre={persona.nombre} size="sm" />
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{persona.nombre}</p>
        <p className="tnum flex items-center gap-1 text-xs text-muted">
          <PhoneIcon size={11} />
          {persona.telefono}
          {persona.dni && <span className="text-faint">· DNI {persona.dni}</span>}
        </p>
        <div className="mt-1 flex items-center gap-1.5">
          <Badge tono={tono} dot>
            {estado}
          </Badge>
          <FormModal
            boton={persona.activo ? "Bloquear" : "Habilitar"}
            claseBoton={`text-[11px] font-semibold hover:underline ${persona.activo ? "text-danger" : "text-ok"}`}
            titulo={`${persona.activo ? "Bloquear" : "Habilitar"} acceso de ${persona.nombre}`}
            accion={cambiarEstadoPersonal}
            textoEnviar={persona.activo ? "Bloquear acceso" : "Habilitar acceso"}
            peligro={persona.activo}
          >
            <input type="hidden" name="id" value={persona.id} />
            <input type="hidden" name="activo" value={persona.activo ? "false" : "true"} />
            <p className="text-sm text-body">
              {persona.activo
                ? "No podrá pedir código ni usar la app, y su sesión abierta se cerrará al instante."
                : "Podrá volver a pedir su código de acceso y usar la app."}
            </p>
          </FormModal>
        </div>
      </div>
    </div>
  );
}
