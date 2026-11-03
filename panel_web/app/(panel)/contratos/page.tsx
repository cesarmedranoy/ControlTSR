import { supabaseAdmin } from "@/lib/supabase";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  BOTON,
  CAMPO,
  Campo,
  ChipFiltro,
  conParams,
} from "../ui";
import {
  FileTextIcon,
  TruckIcon,
  BarChartIcon,
  CalendarIcon,
  MapPinIcon,
  PlusIcon,
  PencilIcon,
  PowerIcon,
} from "../icons";
import { fechaCorta, hoyLima } from "../formato";
import { FormModal } from "../formularios";
import { guardarContrato, cambiarEstadoContrato } from "../acciones";

export const dynamic = "force-dynamic";

type Contrato = {
  id: number;
  item: number;
  numero: string;
  zona: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
};

function ContratoCampos({ contrato }: { contrato?: Contrato }) {
  return (
    <>
      {contrato && <input type="hidden" name="id" value={contrato.id} />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo label="Número de contrato">
          <input
            name="numero"
            required
            defaultValue={contrato?.numero}
            placeholder="CTR-2027-09"
            className={`${CAMPO} uppercase`}
          />
        </Campo>
        <Campo label="Ítem SEDAPAL">
          <select name="item" required defaultValue={contrato?.item ?? ""} className={CAMPO}>
            <option value="" disabled>
              Selecciona…
            </option>
            <option value="9">Ítem 9</option>
            <option value="10">Ítem 10</option>
          </select>
        </Campo>
        <Campo label="Zona de servicio" className="sm:col-span-2">
          <input
            name="zona"
            defaultValue={contrato?.zona ?? ""}
            placeholder="Huanta - San Juan de Lurigancho"
            className={CAMPO}
          />
        </Campo>
        <Campo label="Fecha de inicio">
          <input name="fecha_inicio" type="date" required defaultValue={contrato?.fecha_inicio} className={CAMPO} />
        </Campo>
        <Campo label="Fecha de fin">
          <input name="fecha_fin" type="date" required defaultValue={contrato?.fecha_fin} className={CAMPO} />
        </Campo>
      </div>
      <label className="flex items-start gap-3 rounded-lg border border-line bg-slate-50/60 p-3.5">
        <input
          type="checkbox"
          name="activo"
          defaultChecked={contrato ? contrato.activo : true}
          className="mt-0.5 h-4 w-4 accent-[var(--color-navy)]"
        />
        <span>
          <span className="block text-sm font-semibold text-ink">Contrato vigente</span>
          <span className="block text-xs text-muted">
            Solo puede haber un contrato vigente por ítem: al marcarlo, el anterior del mismo ítem
            pasa a finalizado y las cisternas empiezan un reporte PPT nuevo.
          </span>
        </span>
      </label>
    </>
  );
}

export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string; estado?: string }>;
}) {
  const sp = await searchParams;
  const db = supabaseAdmin();

  const { data: contratos, error } = await db
    .from("contratos")
    .select("id, item, numero, zona, fecha_inicio, fecha_fin, activo")
    .order("activo", { ascending: false })
    .order("fecha_inicio", { ascending: false });

  if (error) {
    return (
      <div>
        <PageHeader titulo="Contratos SEDAPAL" icon={<FileTextIcon size={22} />} />
        <Card className="border-warn/30 bg-warn-soft p-6 text-warn">
          <p className="font-semibold">Falta aplicar la migración de contratos.</p>
          <p className="mt-1 text-sm">
            Ejecuta <code className="rounded bg-warn/10 px-1 font-mono">migrations/0002_contratos.sql</code> en el
            SQL Editor de Supabase para habilitar esta sección y el PPT por contrato.
          </p>
        </Card>
      </div>
    );
  }

  const [{ data: cisternas }, { data: ppts }] = await Promise.all([
    db.from("cisternas").select("placa, item, activo"),
    db.from("ppt_reportes").select("contrato_id, total_slides"),
  ]);

  const placasPorItem = new Map<number, string[]>();
  for (const c of cisternas ?? []) {
    if (!c.activo) continue;
    placasPorItem.set(c.item, [...(placasPorItem.get(c.item) ?? []), c.placa]);
  }
  const slidesPorContrato = new Map<number, number>();
  for (const p of ppts ?? []) {
    if (p.contrato_id != null) {
      slidesPorContrato.set(
        p.contrato_id,
        (slidesPorContrato.get(p.contrato_id) ?? 0) + (p.total_slides ?? 0)
      );
    }
  }

  const hoy = hoyLima();
  const lista = ((contratos ?? []) as Contrato[]).filter((c) => {
    if (sp.item && String(c.item) !== sp.item) return false;
    if (sp.estado === "vigentes" && !c.activo) return false;
    if (sp.estado === "finalizados" && c.activo) return false;
    return true;
  });
  const base = "/contratos";

  return (
    <div>
      <PageHeader
        titulo="Contratos SEDAPAL"
        subtitulo="Cada ítem tiene un contrato vigente; sus cisternas acumulan el reporte PPT de ese contrato."
        icon={<FileTextIcon size={22} />}
        accion={
          <FormModal
            boton={
              <>
                <PlusIcon size={16} />
                Nuevo contrato
              </>
            }
            titulo="Registrar contrato"
            descripcion="Datos del contrato suscrito con SEDAPAL."
            accion={guardarContrato}
            textoEnviar="Registrar contrato"
          >
            <ContratoCampos />
          </FormModal>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-faint">Estado</span>
          <ChipFiltro href={conParams(base, sp, { estado: undefined })} activo={!sp.estado}>
            Todos
          </ChipFiltro>
          <ChipFiltro href={conParams(base, sp, { estado: "vigentes" })} activo={sp.estado === "vigentes"}>
            Vigentes
          </ChipFiltro>
          <ChipFiltro
            href={conParams(base, sp, { estado: "finalizados" })}
            activo={sp.estado === "finalizados"}
          >
            Finalizados
          </ChipFiltro>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-faint">Ítem</span>
          <ChipFiltro href={conParams(base, sp, { item: undefined })} activo={!sp.item}>
            Todos
          </ChipFiltro>
          {["9", "10"].map((i) => (
            <ChipFiltro key={i} href={conParams(base, sp, { item: i })} activo={sp.item === i}>
              Ítem {i}
            </ChipFiltro>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {lista.map((c) => {
          const placas = c.activo ? (placasPorItem.get(c.item) ?? []) : [];
          const vencido = c.activo && c.fecha_fin < hoy;
          return (
            <Card key={c.id} className={`overflow-hidden ${c.activo ? "" : "opacity-75"}`}>
              <div className="flex items-start justify-between gap-3 p-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                      c.activo ? "bg-navy text-white" : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <FileTextIcon size={22} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-ink">{c.numero}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge tono="brand">Ítem {c.item}</Badge>
                      {c.zona && (
                        <span className="flex items-center gap-1 text-xs text-muted">
                          <MapPinIcon size={12} />
                          {c.zona}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tono={c.activo ? "ok" : "muted"} dot>
                    {c.activo ? "Vigente" : "Finalizado"}
                  </Badge>
                  {vencido && <Badge tono="warn">Fecha de fin vencida</Badge>}
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-line-soft border-y border-line-soft bg-slate-50/50">
                <Dato icon={<CalendarIcon size={13} />} label="Vigencia">
                  <span className="tnum block">{fechaCorta(c.fecha_inicio)}</span>
                  <span className="tnum block text-xs font-medium text-muted">al {fechaCorta(c.fecha_fin)}</span>
                </Dato>
                <Dato icon={<TruckIcon size={13} />} label="Cisternas">
                  <span className="tnum text-xl">{placas.length}</span>
                  {placas.length > 0 && (
                    <span className="tnum block truncate text-xs font-medium text-muted">
                      {placas.join(", ")}
                    </span>
                  )}
                </Dato>
                <Dato icon={<BarChartIcon size={13} />} label="Slides PPT">
                  <span className="tnum text-xl">{slidesPorContrato.get(c.id) ?? 0}</span>
                </Dato>
              </div>

              <div className="flex items-center justify-end gap-1 px-4 py-2.5">
                <FormModal
                  boton={
                    <>
                      <PencilIcon size={14} />
                      Editar
                    </>
                  }
                  claseBoton={BOTON.fantasma}
                  titulo={`Editar contrato ${c.numero}`}
                  accion={guardarContrato}
                  textoEnviar="Guardar cambios"
                >
                  <ContratoCampos contrato={c} />
                </FormModal>
                <FormModal
                  boton={
                    <>
                      <PowerIcon size={14} />
                      {c.activo ? "Finalizar" : "Marcar vigente"}
                    </>
                  }
                  claseBoton={c.activo ? BOTON.fantasmaPeligro : BOTON.fantasmaOk}
                  titulo={c.activo ? `Finalizar ${c.numero}` : `Marcar ${c.numero} como vigente`}
                  accion={cambiarEstadoContrato}
                  textoEnviar={c.activo ? "Finalizar contrato" : "Marcar vigente"}
                  peligro={c.activo}
                >
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="activo" value={c.activo ? "false" : "true"} />
                  <p className="text-sm text-body">
                    {c.activo
                      ? `El ítem ${c.item} quedará sin contrato vigente hasta que registres o actives otro.`
                      : `Pasará a ser el contrato vigente del ítem ${c.item}; si había otro vigente, se finalizará.`}
                  </p>
                </FormModal>
              </div>
            </Card>
          );
        })}
      </div>

      {lista.length === 0 && (
        <Card>
          <EmptyState
            icon={<FileTextIcon size={24} />}
            titulo="No hay contratos para este filtro"
            detalle="Registra uno nuevo con el botón “Nuevo contrato”."
          />
        </Card>
      )}
    </div>
  );
}

function Dato({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
        {icon}
        {label}
      </p>
      <div className="text-sm font-semibold text-ink">{children}</div>
    </div>
  );
}
