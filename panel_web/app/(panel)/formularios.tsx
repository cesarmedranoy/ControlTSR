"use client";

import {
  FormEvent,
  ReactNode,
  useActionState,
  useEffect,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import type { EstadoAccion } from "./acciones";
import { BOTON } from "./ui";
import { CameraIcon, XIcon } from "./icons";

type Accion = (prev: EstadoAccion, fd: FormData) => Promise<EstadoAccion>;

function Spinner() {
  return (
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
  );
}

/** Capa modal montada en <body> (fuera del contenedor animado del layout). */
function Capa({
  titulo,
  descripcion,
  ancho,
  onCerrar,
  children,
}: {
  titulo: string;
  descripcion?: string;
  ancho: "md" | "lg" | "xl";
  onCerrar: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onCerrar]);

  const anchos = { md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-5xl" };

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar"
        className="fixed inset-0 cursor-default bg-slate-950/50 backdrop-blur-sm"
        onClick={onCerrar}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`tsr-fade relative my-8 w-full ${anchos[ancho]} rounded-2xl bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line-soft px-6 py-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-ink">{titulo}</h2>
            {descripcion && <p className="mt-0.5 text-sm text-muted">{descripcion}</p>}
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-faint transition hover:bg-slate-100 hover:text-body"
          >
            <XIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

/**
 * Botón que abre un formulario en un modal y lo envía a una Server Action.
 * Se cierra solo al guardar con éxito; si hay error lo muestra sin borrar lo
 * que el usuario escribió.
 */
export function FormModal({
  boton,
  claseBoton = BOTON.primario,
  tituloBoton,
  titulo,
  descripcion,
  accion,
  textoEnviar = "Guardar",
  peligro = false,
  ancho = "md",
  children,
}: {
  boton: ReactNode;
  claseBoton?: string;
  tituloBoton?: string;
  titulo: string;
  descripcion?: string;
  accion: Accion;
  textoEnviar?: string;
  peligro?: boolean;
  ancho?: "md" | "lg";
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const [abiertoEn, setAbiertoEn] = useState(0);
  const [, startTransition] = useTransition();
  const [estado, enviar, pendiente] = useActionState(
    async (prev: EstadoAccion, fd: FormData) => {
      const r = await accion(prev, fd);
      if (r.ok) setAbierto(false);
      return r;
    },
    { ok: false, ts: 0 }
  );

  const error = !estado.ok && estado.ts > abiertoEn ? estado.error : undefined;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => enviar(fd));
  }

  return (
    <>
      <button
        type="button"
        title={tituloBoton}
        className={claseBoton}
        onClick={() => {
          setAbiertoEn(Date.now());
          setAbierto(true);
        }}
      >
        {boton}
      </button>
      {abierto && (
        <Capa
          titulo={titulo}
          descripcion={descripcion}
          ancho={ancho}
          onCerrar={() => setAbierto(false)}
        >
          <form onSubmit={onSubmit} noValidate>
            <div className="max-h-[calc(100vh-13rem)] space-y-5 overflow-y-auto px-6 py-5">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                >
                  {error}
                </div>
              )}
              {children}
            </div>
            <div className="flex justify-end gap-2 rounded-b-2xl border-t border-line-soft bg-slate-50/60 px-6 py-4">
              <button type="button" onClick={() => setAbierto(false)} className={BOTON.secundario}>
                Cancelar
              </button>
              <button
                type="submit"
                disabled={pendiente}
                className={peligro ? BOTON.peligro : BOTON.primario}
              >
                {pendiente && <Spinner />}
                {pendiente ? "Procesando…" : textoEnviar}
              </button>
            </div>
          </form>
        </Capa>
      )}
    </>
  );
}

/**
 * Formulario de filtros por URL (GET): los selects y fechas se aplican al
 * cambiar; los textos al presionar Enter o "Filtrar". Omite parámetros vacíos
 * y vuelve a la página 1.
 */
export function FiltroForm({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendiente, startTransition] = useTransition();

  function aplicar(form: HTMLFormElement) {
    const sp = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      if (typeof v === "string" && v.trim()) sp.set(k, v.trim());
    }
    const q = sp.toString();
    startTransition(() => router.push(q ? `${pathname}?${q}` : pathname));
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        aplicar(e.currentTarget);
      }}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.tagName === "SELECT" || t.type === "date") aplicar(e.currentTarget);
      }}
      className={`relative ${className}`}
    >
      {children}
      {pendiente && (
        <span className="absolute right-0 top-0 flex items-center gap-1.5 text-xs font-medium text-muted">
          <Spinner />
          Filtrando…
        </span>
      )}
    </form>
  );
}

/** Chips de evidencia que abren las fotos del viaje en grande. */
export function VisorFotos({
  titulo,
  fotos,
}: {
  titulo: string;
  fotos: { label: string; url: string | null }[];
}) {
  const [abierto, setAbierto] = useState(false);
  const hay = fotos.some((f) => f.url);

  return (
    <>
      <button
        type="button"
        disabled={!hay}
        onClick={() => setAbierto(true)}
        title={hay ? "Ver fotos del viaje" : "Sin fotos"}
        className="group flex items-center gap-1.5 rounded-lg disabled:cursor-default"
      >
        {fotos.map((f) => (
          <span
            key={f.label}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset transition ${
              f.url
                ? "bg-ok-soft text-ok ring-ok/20 group-hover:ring-ok/50"
                : "bg-slate-50 text-faint ring-slate-500/10"
            }`}
          >
            <CameraIcon size={12} />
            {f.label}
          </span>
        ))}
      </button>
      {abierto && (
        <Capa titulo={titulo} descripcion="Evidencias fotográficas del viaje" ancho="xl" onCerrar={() => setAbierto(false)}>
          <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
            {fotos.map((f) => (
              <figure key={f.label}>
                <figcaption className="mb-2 flex items-center justify-between text-sm font-semibold text-ink">
                  {f.label}
                  {f.url && (
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Abrir original
                    </a>
                  )}
                </figcaption>
                {f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={f.url}
                    alt={f.label}
                    className="max-h-[65vh] w-full rounded-xl border border-line bg-canvas object-contain"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-line bg-canvas text-sm text-faint">
                    Sin foto
                  </div>
                )}
              </figure>
            ))}
          </div>
        </Capa>
      )}
    </>
  );
}
