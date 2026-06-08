import { ReactNode } from "react";

/** Encabezado de página con título, subtítulo y acción opcional. */
export function PageHeader({
  titulo,
  subtitulo,
  icon,
  accion,
}: {
  titulo: string;
  subtitulo?: string;
  icon?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-xl text-white shadow-sm">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">
            {titulo}
          </h1>
          {subtitulo && <p className="text-sm text-muted">{subtitulo}</p>}
        </div>
      </div>
      {accion}
    </div>
  );
}

/** Tarjeta blanca elegante con borde y sombra sutil. */
export function Card({
  children,
  className = "",
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-line bg-white shadow-[0_1px_3px_rgba(20,32,56,0.04)] ${
        hover ? "transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_8px_24px_rgba(27,42,74,0.10)]" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

type Tono = "navy" | "brand" | "accent" | "success" | "warning" | "muted" | "violet";

const TONOS: Record<Tono, string> = {
  navy: "bg-navy/10 text-navy",
  brand: "bg-brand-soft text-brand",
  accent: "bg-accent-soft text-accent",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-700",
  muted: "bg-gray-100 text-gray-500",
  violet: "bg-violet-50 text-violet-700",
};

/** Etiqueta tipo "pill". */
export function Badge({
  children,
  tono = "muted",
}: {
  children: ReactNode;
  tono?: Tono;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${TONOS[tono]}`}
    >
      {children}
    </span>
  );
}

/** Punto de estado con color. */
export function Dot({ tono = "muted" }: { tono?: Tono }) {
  const c: Record<Tono, string> = {
    navy: "bg-navy",
    brand: "bg-brand",
    accent: "bg-accent",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    muted: "bg-gray-300",
    violet: "bg-violet-500",
  };
  return <span className={`inline-block h-2 w-2 rounded-full ${c[tono]}`} />;
}
