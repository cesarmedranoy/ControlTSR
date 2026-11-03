import { ReactNode } from "react";
import Link from "next/link";

export type Tono =
  | "navy"
  | "brand"
  | "accent"
  | "ok"
  | "warn"
  | "danger"
  | "muted";

const ICONO: Record<Tono, string> = {
  navy: "bg-navy text-white",
  brand: "bg-brand-soft text-brand",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  muted: "bg-slate-100 text-slate-500",
};

/** Contenedor cuadrado para un icono, con fondo tonal. */
export function IconBox({
  children,
  tono = "navy",
  size = "md",
  className = "",
}: {
  children: ReactNode;
  tono?: Tono;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "h-8 w-8 rounded-lg",
    md: "h-10 w-10 rounded-xl",
    lg: "h-12 w-12 rounded-xl",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${sizes[size]} ${ICONO[tono]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Encabezado de página: icono + título + subtítulo, con acción opcional. */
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
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4">
        {icon && (
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-navy shadow-card sm:inline-flex">
            {icon}
          </span>
        )}
        <div>
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">
            {titulo}
          </h1>
          {subtitulo && (
            <p className="mt-1 text-sm text-muted">{subtitulo}</p>
          )}
        </div>
      </div>
      {accion}
    </div>
  );
}

/** Tarjeta blanca con borde y sombra sutil. */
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
      className={`rounded-2xl border border-line bg-white shadow-card ${
        hover
          ? "transition duration-200 hover:-translate-y-0.5 hover:border-brand/25 hover:shadow-pop"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** Cabecera interna de una tarjeta: título, detalle y acción. */
export function CardHeader({
  titulo,
  detalle,
  icon,
  accion,
}: {
  titulo: ReactNode;
  detalle?: ReactNode;
  icon?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <IconBox tono="muted" size="sm">
            {icon}
          </IconBox>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-ink">{titulo}</h2>
          {detalle && <p className="truncate text-xs text-muted">{detalle}</p>}
        </div>
      </div>
      {accion}
    </div>
  );
}

/** Tarjeta de métrica (KPI) para los resúmenes. */
export function StatCard({
  label,
  value,
  icon,
  tono = "navy",
  hint,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tono?: Tono;
  hint?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className="tnum mt-2 text-3xl font-bold leading-none tracking-tight text-ink">
            {value}
          </p>
        </div>
        {icon && <IconBox tono={tono}>{icon}</IconBox>}
      </div>
      {hint && (
        <p className="mt-3 border-t border-line-soft pt-3 text-xs text-muted">{hint}</p>
      )}
    </Card>
  );
}

export const BADGE: Record<Tono, string> = {
  navy: "bg-navy/[0.06] text-navy ring-navy/15",
  brand: "bg-brand-soft text-brand ring-brand/20",
  accent: "bg-accent-soft text-accent ring-accent/20",
  ok: "bg-ok-soft text-ok ring-ok/20",
  warn: "bg-warn-soft text-warn ring-warn/25",
  danger: "bg-danger-soft text-danger ring-danger/20",
  muted: "bg-slate-50 text-slate-600 ring-slate-500/15",
};

const DOT: Record<Tono, string> = {
  navy: "bg-navy",
  brand: "bg-brand",
  accent: "bg-accent",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  muted: "bg-slate-400",
};

/** Etiqueta de estado sobria, con punto opcional. */
export function Badge({
  children,
  tono = "muted",
  dot = false,
}: {
  children: ReactNode;
  tono?: Tono;
  dot?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[tono]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT[tono]}`} />}
      {children}
    </span>
  );
}

/** Punto de estado simple. */
export function Dot({ tono = "muted" }: { tono?: Tono }) {
  return <span className={`inline-block h-2 w-2 rounded-full ${DOT[tono]}`} />;
}

/** Indicador "en vivo" con halo pulsante. */
export function LiveBadge({
  children,
  tono = "accent",
}: {
  children: ReactNode;
  tono?: Tono;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[tono]}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span
          className={`tsr-ping absolute inline-flex h-full w-full rounded-full ${DOT[tono]} opacity-75`}
        />
        <span
          className={`relative inline-flex h-1.5 w-1.5 rounded-full ${DOT[tono]}`}
        />
      </span>
      {children}
    </span>
  );
}

/** Avatar con iniciales del nombre. */
export function Avatar({
  nombre,
  size = "md",
}: {
  nombre?: string | null;
  size?: "sm" | "md";
}) {
  const iniciales =
    (nombre ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  const dim = size === "sm" ? "h-7 w-7 text-[11px]" : "h-9 w-9 text-xs";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-navy/[0.07] font-bold text-navy ring-1 ring-inset ring-navy/10 ${dim}`}
    >
      {iniciales}
    </span>
  );
}

/** Variantes de botón compartidas (también para disparadores de modales). */
export const BOTON = {
  primario:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-60",
  secundario:
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-[13px] font-semibold text-body shadow-card transition hover:border-brand/30 hover:text-navy",
  peligro:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-danger px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60",
  fantasma:
    "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-brand transition hover:bg-brand-soft",
  fantasmaPeligro:
    "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-danger transition hover:bg-danger-soft",
  fantasmaOk:
    "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-ok transition hover:bg-ok-soft",
} as const;

/** Clases compartidas por inputs y selects de formularios y filtros. */
const CAMPO_BASE =
  "rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink shadow-card outline-none transition placeholder:text-faint focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-slate-50 disabled:text-muted";
export const CAMPO = `w-full ${CAMPO_BASE}`;
/** Select compacto para barras de filtros en línea. */
export const CAMPO_FILTRO = `w-auto min-w-[150px] ${CAMPO_BASE}`;

/** Etiqueta + control + ayuda opcional. */
export function Campo({
  label,
  ayuda,
  children,
  className = "",
}: {
  label: string;
  ayuda?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink">{label}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-muted">{ayuda}</span>}
    </label>
  );
}

/** Título de sección dentro de un formulario largo. */
export function SeccionForm({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 w-full border-b border-line-soft pb-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
        {titulo}
      </legend>
      {children}
    </fieldset>
  );
}

/** Construye la URL de la página actual con otros parámetros de búsqueda. */
export function conParams(
  base: string,
  params: Record<string, string | undefined>,
  cambios: Record<string, string | undefined>
) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...cambios })) {
    if (v) sp.set(k, v);
  }
  const q = sp.toString();
  return q ? `${base}?${q}` : base;
}

/** Paginación numérica con anterior/siguiente; conserva los filtros. */
export function Paginacion({
  base,
  params,
  pagina,
  porPagina,
  total,
}: {
  base: string;
  params: Record<string, string | undefined>;
  pagina: number;
  porPagina: number;
  total: number;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);

  const visibles = new Set([1, paginas, pagina - 1, pagina, pagina + 1]);
  const numeros = [...visibles].filter((n) => n >= 1 && n <= paginas).sort((a, b) => a - b);

  const btn =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2.5 text-[13px] font-semibold transition";
  const enlace = (n: number) => conParams(base, params, { pagina: n > 1 ? String(n) : undefined });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-slate-50/60 px-5 py-3">
      <p className="text-xs text-muted">
        Mostrando <b className="tnum font-semibold text-ink">{desde}</b>–<b className="tnum font-semibold text-ink">{hasta}</b>{" "}
        de{" "}
        <b className="tnum font-semibold text-ink">{total}</b>
      </p>
      {paginas > 1 && (
        <nav className="flex items-center gap-1" aria-label="Paginación">
          {pagina > 1 ? (
            <Link href={enlace(pagina - 1)} className={`${btn} text-body hover:bg-white hover:shadow-card`}>
              Anterior
            </Link>
          ) : (
            <span className={`${btn} cursor-not-allowed text-faint`}>Anterior</span>
          )}
          {numeros.map((n, i) => (
            <span key={n} className="flex items-center gap-1">
              {i > 0 && n - numeros[i - 1] > 1 && <span className="px-1 text-faint">…</span>}
              <Link
                href={enlace(n)}
                aria-current={n === pagina ? "page" : undefined}
                className={`${btn} tnum ${
                  n === pagina ? "bg-navy text-white" : "text-body hover:bg-white hover:shadow-card"
                }`}
              >
                {n}
              </Link>
            </span>
          ))}
          {pagina < paginas ? (
            <Link href={enlace(pagina + 1)} className={`${btn} text-body hover:bg-white hover:shadow-card`}>
              Siguiente
            </Link>
          ) : (
            <span className={`${btn} cursor-not-allowed text-faint`}>Siguiente</span>
          )}
        </nav>
      )}
    </div>
  );
}

/** Enlace tipo "chip" para filtros rápidos (Hoy, 7 días…). */
export function ChipFiltro({
  href,
  activo,
  children,
}: {
  href: string;
  activo: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1 text-[13px] font-semibold transition ${
        activo
          ? "bg-navy text-white shadow-sm"
          : "bg-white text-muted ring-1 ring-inset ring-line hover:text-navy hover:ring-brand/30"
      }`}
    >
      {children}
    </Link>
  );
}

/** Estado vacío elegante para listas/tablas sin datos. */
export function EmptyState({
  icon,
  titulo,
  detalle,
}: {
  icon?: ReactNode;
  titulo: string;
  detalle?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-canvas text-faint">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-ink">{titulo}</p>
      {detalle && <p className="mt-1 max-w-sm text-sm text-muted">{detalle}</p>}
    </div>
  );
}
