"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, Badge, EmptyState, BOTON, CAMPO, Campo } from "../ui";
import { FileTextIcon, PlusIcon, ChevronRightIcon } from "../icons";
import { fechaCorta, fechaHora } from "../formato";
import { API, EN_PROCESO, ESTADO, Lote } from "./tipos";
import SelectorArchivos from "./selector-archivos";

export default function ListaLotes() {
  const router = useRouter();
  const [lotes, setLotes] = useState<Lote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [plantilla, setPlantilla] = useState<File[]>([]);
  const [hojas, setHojas] = useState<File[]>([]);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch(API, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? j.detail ?? "No se pudo cargar");
      setLotes(j);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar");
      setLotes([]);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      await cargar();
      if (activo) timer = setTimeout(tick, 5000);
    };
    tick();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [cargar]);

  async function subir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!plantilla.length) return setError("Selecciona la plantilla .xlsm.");
    if (!hojas.length) return setError("Selecciona al menos un PDF o foto.");
    const fd = new FormData();
    fd.set("fecha", String(new FormData(e.currentTarget).get("fecha") ?? ""));
    fd.set("plantilla", plantilla[0]);
    for (const f of hojas) fd.append("archivos", f);
    setSubiendo(true);
    try {
      const r = await fetch(API, { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail ?? j.error ?? "No se pudo subir");
      router.push(`/conformidades/${j.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir");
      setSubiendo(false);
    }
  }

  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-1">
        <CardHeader titulo="Nuevo lote" detalle="Hojas de un día de trabajo" icon={<PlusIcon size={16} />} />
        <form onSubmit={subir} className="space-y-4 p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <Campo label="Fecha de las hojas">
            <input type="date" name="fecha" required defaultValue={hoy} max={hoy} className={CAMPO} />
          </Campo>
          <SelectorArchivos
            titulo="Plantilla (.xlsm)"
            ayuda="La última versión de la plantilla con la base de beneficiarios."
            aceptar={["xlsm"]}
            archivos={plantilla}
            onCambio={setPlantilla}
          />
          <SelectorArchivos
            titulo="Hojas escaneadas"
            ayuda="Uno o varios PDF o fotos (JPG/PNG), en orden."
            aceptar={["pdf", "jpg", "jpeg", "png"]}
            multiple
            archivos={hojas}
            onCambio={setHojas}
          />
          <button type="submit" disabled={subiendo} className={`${BOTON.primario} w-full`}>
            {subiendo ? "Subiendo…" : "Subir y leer con IA"}
          </button>
          <p className="text-xs text-muted">
            La IA solo propone: nada se escribe en la base ni en el Excel hasta que confirmes.
          </p>
        </form>
      </Card>

      <Card className="overflow-hidden xl:col-span-2">
        <CardHeader titulo="Lotes procesados" detalle="Los más recientes primero" icon={<FileTextIcon size={16} />} />
        {lotes === null ? (
          <p className="p-6 text-sm text-muted">Cargando…</p>
        ) : lotes.length === 0 ? (
          <EmptyState
            icon={<FileTextIcon size={24} />}
            titulo="Aún no hay lotes"
            detalle="Sube las hojas de conformidad de un día para empezar."
          />
        ) : (
          <ul className="divide-y divide-line-soft">
            {lotes.map((l) => {
              const e = ESTADO[l.estado] ?? ESTADO.error;
              const proc = EN_PROCESO.includes(l.estado);
              const p = l.progreso;
              return (
                <li key={l.id}>
                  <Link href={`/conformidades/${l.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50/70">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">Hojas del {fechaCorta(l.fecha)}</p>
                        <Badge tono={e.tono} dot>
                          {e.txt}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {l.archivos.join(", ")} · subido {fechaHora(l.creado_at)}
                        {l.creado_por ? ` por ${l.creado_por}` : ""}
                      </p>
                      {proc && p && p.total > 0 && (
                        <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full bg-accent transition-all" style={{ width: `${(p.hechas / p.total) * 100}%` }} />
                        </div>
                      )}
                    </div>
                    {l.resumen && (
                      <div className="hidden text-right text-xs text-muted sm:block">
                        <p>
                          <b className="tnum text-ink">{l.resumen.beneficiarios}</b> beneficiarios
                        </p>
                        <p>
                          <b className="tnum text-warn">{l.resumen.prioridad.Alta}</b> por revisar (alta)
                        </p>
                      </div>
                    )}
                    <ChevronRightIcon size={16} className="text-faint" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
