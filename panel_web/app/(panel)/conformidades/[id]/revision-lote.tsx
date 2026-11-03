"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardHeader, Badge, StatCard, EmptyState, BOTON, CAMPO, CAMPO_FILTRO, Campo, Tono } from "../../ui";
import {
  FileTextIcon,
  CheckCircleIcon,
  UsersIcon,
  WrenchIcon,
  DownloadIcon,
  SearchIcon,
  ImageIcon,
  PencilIcon,
} from "../../icons";
import { fechaCorta, fechaHora } from "../../formato";
import { EVENTO_PREGUNTAR } from "../../asistente";
import { API, EN_PROCESO, ESTADO, Lote, Resumen } from "../tipos";

type Registro = {
  clave: string;
  pagina: number;
  n: number;
  placa: string;
  viaje: number;
  localidad: string;
  tipo: "existe" | "corregido" | "nuevo";
  dni: string;
  nombre: string;
  direccion: string;
  codigo: string;
  origen: "IA" | "persona";
  notas: string[];
  hoja: {
    nombre: string;
    direccion: string;
    dni: string;
    codigo_hogar: string;
    nombre_legible: boolean;
    dni_legible: boolean;
    direccion_legible: boolean;
    codigo_legible: boolean;
  };
  correccion?: { autor?: string; at?: string };
};
type Punto = { pagina: number; n?: number; clave?: string; tipo: string; prioridad: "Alta" | "Media" | "Baja"; detalle: string };
type Datos = { meta: Lote; resumen?: Resumen; revisar?: Punto[]; registro?: Registro[] };

const TONO_PRIORIDAD: Record<string, Tono> = { Alta: "danger", Media: "warn", Baja: "muted" };
const TIPO: Record<Registro["tipo"], { txt: string; tono: Tono }> = {
  existe: { txt: "En la base", tono: "ok" },
  corregido: { txt: "DNI corregido", tono: "brand" },
  nuevo: { txt: "Nuevo", tono: "accent" },
};

export default function RevisionLote({ id }: { id: string }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<"revisar" | "todos">("revisar");
  const [prioridad, setPrioridad] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [paginaVista, setPaginaVista] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await fetch(`${API}/${id}`, { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setError(j.detail ?? j.error ?? "No se pudo cargar el lote");
      return null;
    }
    setDatos(j);
    return j as Datos;
  }, [id]);

  useEffect(() => {
    let activo = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const d = await cargar();
      if (activo && d && EN_PROCESO.includes(d.meta.estado)) timer = setTimeout(tick, 3000);
    };
    tick();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [cargar]);

  const porClave = useMemo(() => new Map((datos?.registro ?? []).map((r) => [r.clave, r])), [datos]);
  const prioridadDe = useMemo(() => {
    const m = new Map<string, Punto>();
    for (const p of datos?.revisar ?? []) if (p.clave) m.set(p.clave, p);
    return m;
  }, [datos]);
  const cabeceras = (datos?.revisar ?? []).filter((p) => !p.clave);

  const hojas = useMemo(() => {
    const m = new Map<number, { placa: string; viaje: number; beneficiarios: number; nuevos: number; alta: number; media: number; baja: number }>();
    for (const r of datos?.registro ?? []) {
      const h = m.get(r.pagina) ?? { placa: r.placa, viaje: r.viaje, beneficiarios: 0, nuevos: 0, alta: 0, media: 0, baja: 0 };
      h.beneficiarios++;
      if (r.tipo === "nuevo") h.nuevos++;
      m.set(r.pagina, h);
    }
    for (const p of datos?.revisar ?? []) {
      const h = m.get(p.pagina) ?? { placa: "—", viaje: 0, beneficiarios: 0, nuevos: 0, alta: 0, media: 0, baja: 0 };
      if (p.prioridad === "Alta") h.alta++;
      else if (p.prioridad === "Media") h.media++;
      else h.baja++;
      m.set(p.pagina, h);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [datos]);

  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const orden = { Alta: 0, Media: 1, Baja: 2 } as const;
    return (datos?.registro ?? [])
      .filter((r) => {
        const p = prioridadDe.get(r.clave);
        if (vista === "revisar" && !p && r.origen !== "persona") return false;
        if (prioridad && p?.prioridad !== prioridad) return false;
        if (q && !`${r.nombre} ${r.dni} ${r.hoja.nombre} ${r.hoja.dni}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const pa = prioridadDe.get(a.clave), pb = prioridadDe.get(b.clave);
        return (pa ? orden[pa.prioridad] : 3) - (pb ? orden[pb.prioridad] : 3) || a.pagina - b.pagina || a.n - b.n;
      });
  }, [datos, vista, prioridad, busqueda, prioridadDe]);

  const actual = sel ? porClave.get(sel) : null;
  const pagina = actual?.pagina ?? paginaVista;

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!actual) return;
    const fd = new FormData(e.currentTarget);
    setGuardando(true);
    setAviso(null);
    const r = await fetch(`${API}/${id}/correcciones/${actual.clave}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(fd)),
    });
    const j = await r.json().catch(() => ({}));
    setGuardando(false);
    if (!r.ok) return setAviso(j.detail ?? j.error ?? "No se pudo guardar");
    setAviso("Corrección guardada. Se volvió a aplicar las reglas con tus datos.");
    await cargar();
  }

  async function deshacer() {
    if (!actual) return;
    setGuardando(true);
    await fetch(`${API}/${id}/correcciones/${actual.clave}`, { method: "DELETE" });
    setGuardando(false);
    setAviso("Se volvió a lo que leyó la IA.");
    await cargar();
  }

  async function generar() {
    setGenerando(true);
    setAviso(null);
    const r = await fetch(`${API}/${id}/generar`, { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setGenerando(false);
    if (!r.ok) return setAviso(j.detail ?? j.error ?? "No se pudo generar el Excel");
    await cargar();
    window.dispatchEvent(
      new CustomEvent(EVENTO_PREGUNTAR, {
        detail: `Ya se generó el Excel del lote ${id}. Dame las estadísticas: cuántas hojas están bien y qué hojas están mal y por qué.`,
      })
    );
  }

  if (error) {
    return (
      <Card>
        <EmptyState icon={<FileTextIcon size={24} />} titulo="No se pudo abrir el lote" detalle={error} />
      </Card>
    );
  }
  if (!datos) return <p className="text-sm text-muted">Cargando…</p>;

  const { meta, resumen } = datos;
  const estado = ESTADO[meta.estado] ?? ESTADO.error;
  const proc = EN_PROCESO.includes(meta.estado);
  const p = meta.progreso;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Hojas del {fechaCorta(meta.fecha)}</h1>
            <Badge tono={estado.tono} dot>
              {estado.txt}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            {meta.archivos.join(", ")} · subido {fechaHora(meta.creado_at)}
            {meta.creado_por ? ` por ${meta.creado_por}` : ""}
          </p>
        </div>
        {!proc && meta.estado !== "error" && (
          <div className="flex flex-wrap items-center gap-2">
            {meta.estado === "generado" && (
              <>
                <a href={`${API}/${id}/archivo/excel`} className={BOTON.primario}>
                  <DownloadIcon size={15} />
                  Excel (.xlsm)
                </a>
                <a href={`${API}/${id}/archivo/revision`} className={BOTON.secundario}>
                  <DownloadIcon size={15} />
                  Reporte de revisión
                </a>
              </>
            )}
            <button onClick={generar} disabled={generando} className={meta.estado === "generado" ? BOTON.secundario : BOTON.primario}>
              <CheckCircleIcon size={15} />
              {generando ? "Generando…" : meta.estado === "generado" ? "Volver a generar" : "Confirmar y generar Excel"}
            </button>
          </div>
        )}
      </div>

      {meta.estado === "generado" && meta.generado_at && (
        <p className="mb-4 rounded-lg border border-ok/20 bg-ok-soft px-4 py-2.5 text-sm text-ok">
          Excel generado el {fechaHora(meta.generado_at)}
          {meta.generado_por ? ` por ${meta.generado_por}` : ""}. Si corriges algo más, vuelve a generarlo.
        </p>
      )}
      {aviso && <p className="mb-4 rounded-lg border border-line bg-white px-4 py-2.5 text-sm text-body shadow-card">{aviso}</p>}

      {proc && (
        <Card className="mb-6 p-6">
          <p className="font-semibold text-ink">
            {meta.estado === "leyendo" ? "La IA está leyendo las hojas…" : meta.estado === "analizando" ? "Comparando con la base de beneficiarios…" : "En cola…"}
          </p>
          {p && p.total > 0 && (
            <>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-accent transition-all" style={{ width: `${(p.hechas / p.total) * 100}%` }} />
              </div>
              <p className="tnum mt-2 text-sm text-muted">
                {p.hechas} de {p.total} páginas leídas
              </p>
            </>
          )}
        </Card>
      )}
      {meta.estado === "error" && (
        <Card className="mb-6 border-danger/30 bg-danger-soft p-5 text-danger">
          <p className="font-semibold">No se pudo procesar el lote</p>
          <p className="mt-1 text-sm">{meta.error}</p>
        </Card>
      )}

      {resumen && datos.registro && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Beneficiarios" value={resumen.beneficiarios} icon={<UsersIcon size={19} />} tono="navy"
              hint={`${resumen.hojas} hojas · ${resumen.existentes} ya en la base`} />
            <StatCard label="DNI corregidos" value={resumen.corregidos} icon={<CheckCircleIcon size={19} />} tono="brand"
              hint="Error de lectura corregido con la base" />
            <StatCard label="Nuevos en la base" value={resumen.nuevos} icon={<UsersIcon size={19} />} tono="accent"
              hint={`${resumen.base_corregida} de la base corregidos según la hoja`} />
            <StatCard label="Por revisar" value={resumen.para_revisar} icon={<WrenchIcon size={19} />}
              tono={resumen.prioridad.Alta ? "danger" : "ok"}
              hint={`Alta ${resumen.prioridad.Alta} · Media ${resumen.prioridad.Media} · Baja ${resumen.prioridad.Baja} · ${resumen.corregidos_por_persona} corregidos por personas`} />
          </div>

          <Card className="mb-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Estadísticas por hoja</h2>
                <p className="text-xs text-muted">
                  {hojas.filter(([, h]) => !h.alta && !h.media).length} de {hojas.length} hojas sin observaciones importantes
                </p>
              </div>
              <button
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent(EVENTO_PREGUNTAR, {
                      detail: `Dame las estadísticas del lote de conformidades ${id}: qué hojas están mal y por qué.`,
                    })
                  )
                }
                className={BOTON.secundario}
              >
                Analizar con el asistente
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-faint">
                  <tr>
                    <th className="px-5 py-2">Hoja</th>
                    <th className="px-3 py-2">Placa · viaje</th>
                    <th className="px-3 py-2 text-right">Beneficiarios</th>
                    <th className="px-3 py-2 text-right">Nuevos</th>
                    <th className="px-3 py-2 text-right">Alta</th>
                    <th className="px-3 py-2 text-right">Media</th>
                    <th className="px-5 py-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {hojas.map(([pag, h]) => (
                    <tr
                      key={pag}
                      onClick={() => {
                        setSel(null);
                        setPaginaVista(pag);
                      }}
                      className="tnum cursor-pointer transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-2 font-semibold text-ink">{pag}</td>
                      <td className="px-3 py-2 text-body">{h.placa} · {h.viaje}</td>
                      <td className="px-3 py-2 text-right">{h.beneficiarios}</td>
                      <td className="px-3 py-2 text-right">{h.nuevos}</td>
                      <td className={`px-3 py-2 text-right ${h.alta ? "font-semibold text-danger" : "text-faint"}`}>{h.alta}</td>
                      <td className={`px-3 py-2 text-right ${h.media ? "font-semibold text-warn" : "text-faint"}`}>{h.media}</td>
                      <td className="px-5 py-2">
                        {h.alta ? <Badge tono="danger">Revisar</Badge> : h.media ? <Badge tono="warn">Verificar</Badge> : <Badge tono="ok">Bien</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {cabeceras.length > 0 && (
            <Card className="mb-6 overflow-hidden">
              <CardHeader titulo="Datos del viaje por verificar" detalle="Cabeceras de las hojas (placa, localidad, lecturas, horas, cloro)" icon={<WrenchIcon size={16} />} />
              <ul className="max-h-56 divide-y divide-line-soft overflow-y-auto">
                {cabeceras.map((c, i) => (
                  <li key={i}>
                    <button
                      onClick={() => {
                        setSel(null);
                        setPaginaVista(c.pagina);
                      }}
                      className="flex w-full items-start gap-3 px-5 py-2.5 text-left text-sm transition hover:bg-slate-50"
                    >
                      <span className="tnum shrink-0 font-semibold text-ink">Pág. {c.pagina}</span>
                      <span className="text-body">{c.detalle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Card className="overflow-hidden">
              <div className="space-y-3 border-b border-line-soft px-5 py-4">
                <div className="flex flex-wrap gap-2">
                  {(["revisar", "todos"] as const).map((v) => (
                    <button key={v} onClick={() => setVista(v)}
                      className={`rounded-full px-3 py-1 text-[13px] font-semibold transition ${vista === v ? "bg-navy text-white" : "bg-white text-muted ring-1 ring-inset ring-line hover:text-navy"}`}>
                      {v === "revisar" ? "Para revisar" : "Todos los registros"}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative min-w-[180px] flex-1">
                    <SearchIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                    <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre o DNI…" className={`${CAMPO} pl-8`} />
                  </div>
                  <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} className={CAMPO_FILTRO}>
                    <option value="">Toda prioridad</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Baja">Baja</option>
                  </select>
                </div>
              </div>
              <ul className="max-h-[70vh] divide-y divide-line-soft overflow-y-auto">
                {filas.map((r) => {
                  const pt = prioridadDe.get(r.clave);
                  return (
                    <li key={r.clave}>
                      <button onClick={() => { setSel(r.clave); setAviso(null); }}
                        className={`flex w-full items-center gap-3 px-5 py-3 text-left transition ${sel === r.clave ? "bg-brand-soft" : "hover:bg-slate-50"}`}>
                        <span className="tnum w-14 shrink-0 text-xs text-muted">Pág. {r.pagina}<br />N° {r.n}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{r.nombre}</span>
                          <span className="tnum block truncate text-xs text-muted">DNI {r.dni} · {r.placa} viaje {r.viaje}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          {pt && <Badge tono={TONO_PRIORIDAD[pt.prioridad]}>{pt.prioridad}</Badge>}
                          {r.origen === "persona" ? <Badge tono="ok">Persona</Badge> : <Badge tono={TIPO[r.tipo].tono}>{TIPO[r.tipo].txt}</Badge>}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {filas.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">Nada que mostrar con estos filtros.</li>}
              </ul>
            </Card>

            <div className="space-y-4 xl:sticky xl:top-24">
              {actual && (
                <Card className="overflow-hidden">
                  <CardHeader
                    titulo={`Pág. ${actual.pagina} · Beneficiario ${actual.n}`}
                    detalle={`${actual.placa} · viaje ${actual.viaje} · ${actual.localidad}`}
                    icon={<PencilIcon size={16} />}
                  />
                  <div className="space-y-4 p-5">
                    <div className="rounded-xl bg-canvas p-3.5 text-sm">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-faint">Lo que leyó la IA en la hoja</p>
                      <Leido etiqueta="Nombre" valor={actual.hoja.nombre} legible={actual.hoja.nombre_legible} />
                      <Leido etiqueta="DNI" valor={actual.hoja.dni} legible={actual.hoja.dni_legible} />
                      <Leido etiqueta="Dirección" valor={actual.hoja.direccion} legible={actual.hoja.direccion_legible} />
                      <Leido etiqueta="Código" valor={actual.hoja.codigo_hogar} legible={actual.hoja.codigo_legible} />
                    </div>
                    {actual.notas.length > 0 && (
                      <ul className="space-y-1 text-xs text-muted">
                        {actual.notas.map((n, i) => <li key={i}>• {n}</li>)}
                      </ul>
                    )}
                    <form key={actual.clave + actual.dni + actual.origen} onSubmit={guardar} className="space-y-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                        Se registrará así {actual.origen === "persona" ? "(corregido por una persona)" : "(propuesto por la IA)"}
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Campo label="DNI"><input name="dni" defaultValue={actual.dni} inputMode="numeric" maxLength={8} className={`${CAMPO} tnum`} /></Campo>
                        <Campo label="Código de hogar"><input name="codigo" defaultValue={actual.codigo} className={CAMPO} /></Campo>
                        <Campo label="Nombre completo" className="sm:col-span-2"><input name="nombre" defaultValue={actual.nombre} className={CAMPO} /></Campo>
                        <Campo label="Dirección" className="sm:col-span-2"><input name="direccion" defaultValue={actual.direccion} className={CAMPO} /></Campo>
                      </div>
                      {actual.correccion && (
                        <p className="text-xs text-ok">
                          Corregido por {actual.correccion.autor ?? "—"} el {actual.correccion.at ? fechaHora(actual.correccion.at) : "—"}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={guardando} className={BOTON.primario}>{guardando ? "Guardando…" : "Guardar corrección"}</button>
                        {actual.origen === "persona" && (
                          <button type="button" onClick={deshacer} disabled={guardando} className={BOTON.secundario}>Volver a lo de la IA</button>
                        )}
                      </div>
                    </form>
                  </div>
                </Card>
              )}
              {pagina ? (
                <Card className="overflow-hidden">
                  <CardHeader titulo={`Página ${pagina} del PDF`} detalle="Haz clic para abrirla en grande" icon={<ImageIcon size={16} />} />
                  <a href={`${API}/${id}/paginas/${pagina}`} target="_blank" rel="noreferrer" className="block bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${API}/${id}/paginas/${pagina}`} alt={`Página ${pagina}`} className="w-full" />
                  </a>
                </Card>
              ) : (
                <Card>
                  <EmptyState icon={<ImageIcon size={24} />} titulo="Elige un beneficiario" detalle="Verás la hoja escaneada al lado para comparar y corregir." />
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Leido({ etiqueta, valor, legible }: { etiqueta: string; valor: string; legible: boolean }) {
  return (
    <p className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-xs text-muted">{etiqueta}</span>
      <span className={`text-right font-medium ${legible ? "text-ink" : "text-warn"}`}>
        {valor || "—"} {!legible && <span className="text-[11px]">(dudoso)</span>}
      </span>
    </p>
  );
}
