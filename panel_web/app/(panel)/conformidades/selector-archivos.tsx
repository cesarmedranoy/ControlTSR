"use client";

import { ChangeEvent, DragEvent, useId, useRef, useState } from "react";
import { FileTextIcon, ImageIcon, UploadIcon, XIcon } from "../icons";

function tamano(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extension(nombre: string) {
  return nombre.split(".").pop()?.toLowerCase() ?? "";
}

/** Recorta por el medio: lo que distingue a los archivos suele estar al final ("(1).pdf", "-02.pdf"). */
function nombreCorto(nombre: string, max = 22) {
  if (nombre.length <= max) return nombre;
  const fin = Math.ceil(max * 0.55);
  return `${nombre.slice(0, max - 1 - fin)}…${nombre.slice(-fin)}`;
}

/**
 * Zona para arrastrar o elegir archivos que muestra la lista elegida. Los
 * archivos se guardan en el estado del padre (el input nativo queda oculto),
 * así se pueden quitar o reordenar antes de subir.
 */
export default function SelectorArchivos({
  titulo,
  ayuda,
  aceptar,
  multiple = false,
  archivos,
  onCambio,
}: {
  titulo: string;
  ayuda: string;
  aceptar: string[];
  multiple?: boolean;
  archivos: File[];
  onCambio: (archivos: File[]) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function agregar(nuevos: File[]) {
    const validos = nuevos.filter((f) => aceptar.includes(extension(f.name)));
    setAviso(
      validos.length < nuevos.length ? `Solo se aceptan archivos ${aceptar.map((a) => "." + a).join(", ")}.` : null
    );
    if (!validos.length) return;
    if (!multiple) return onCambio([validos[0]]);
    const ya = new Set(archivos.map((f) => `${f.name}|${f.size}`));
    onCambio([...archivos, ...validos.filter((f) => !ya.has(`${f.name}|${f.size}`))]);
  }

  function alElegir(e: ChangeEvent<HTMLInputElement>) {
    agregar(Array.from(e.target.files ?? []));
    e.target.value = "";
  }

  function alSoltar(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setEncima(false);
    agregar(Array.from(e.dataTransfer.files));
  }

  function mover(i: number, d: -1 | 1) {
    const copia = [...archivos];
    [copia[i], copia[i + d]] = [copia[i + d], copia[i]];
    onCambio(copia);
  }

  const vacio = archivos.length === 0;

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-ink">{titulo}</p>

      {(vacio || multiple) && (
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            setEncima(true);
          }}
          onDragLeave={() => setEncima(false)}
          onDrop={alSoltar}
          className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-4 transition ${
            vacio ? "py-5" : "py-3"
          } ${encima ? "border-brand bg-brand-soft" : "border-line bg-slate-50/60 hover:border-brand/40 hover:bg-white"}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand shadow-card ring-1 ring-line">
            <UploadIcon size={17} />
          </span>
          <span className="min-w-0 text-sm">
            <span className="block font-semibold text-ink">
              {vacio ? "Arrastra aquí o haz clic para elegir" : "Agregar más archivos"}
            </span>
            <span className="block text-xs text-muted">{aceptar.map((a) => a.toUpperCase()).join(", ")}</span>
          </span>
        </label>
      )}
      <input
        ref={input}
        id={id}
        type="file"
        accept={aceptar.map((a) => "." + a).join(",")}
        multiple={multiple}
        onChange={alElegir}
        className="sr-only"
      />

      {!vacio && (
        <ul className={`space-y-1.5 ${multiple ? "mt-2" : ""}`}>
          {archivos.map((f, i) => {
            const esImagen = ["jpg", "jpeg", "png"].includes(extension(f.name));
            return (
              <li
                key={`${f.name}-${f.size}-${i}`}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-white px-2.5 py-2 shadow-card"
              >
                {multiple && <span className="tnum w-5 shrink-0 text-center text-xs font-semibold text-faint">{i + 1}</span>}
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                    esImagen ? "bg-sky-50 text-sky-600" : extension(f.name) === "xlsm" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                  }`}
                >
                  {esImagen ? <ImageIcon size={16} /> : <FileTextIcon size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink" title={f.name}>
                    {nombreCorto(f.name)}
                  </span>
                  <span className="block text-[11px] text-muted">
                    {extension(f.name).toUpperCase()} · {tamano(f.size)}
                  </span>
                </span>
                {multiple && archivos.length > 1 && (
                  <span className="flex shrink-0 flex-col">
                    <button
                      type="button"
                      onClick={() => mover(i, -1)}
                      disabled={i === 0}
                      aria-label={`Subir ${f.name} en el orden`}
                      className="rounded px-1 text-[10px] leading-4 text-muted hover:bg-slate-100 hover:text-ink disabled:invisible"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={() => mover(i, 1)}
                      disabled={i === archivos.length - 1}
                      aria-label={`Bajar ${f.name} en el orden`}
                      className="rounded px-1 text-[10px] leading-4 text-muted hover:bg-slate-100 hover:text-ink disabled:invisible"
                    >
                      ▼
                    </button>
                  </span>
                )}
                {!multiple && (
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-soft"
                  >
                    Cambiar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCambio(archivos.filter((_, j) => j !== i))}
                  aria-label={`Quitar ${f.name}`}
                  className="shrink-0 rounded-md p-1 text-faint transition hover:bg-danger-soft hover:text-danger"
                >
                  <XIcon size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {aviso && <p className="mt-1 text-xs text-danger">{aviso}</p>}
      <p className="mt-1 text-xs text-muted">
        {multiple && archivos.length > 1
          ? `${archivos.length} archivos · ${tamano(archivos.reduce((s, f) => s + f.size, 0))} en total. Se leen en este orden.`
          : ayuda}
      </p>
    </div>
  );
}
