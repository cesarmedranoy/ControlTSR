"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import LogoutButton from "./logout-button";
import {
  TruckIcon,
  MapIcon,
  RouteIcon,
  FileTextIcon,
  KeyIcon,
  HistoryIcon,
  UsersIcon,
  MapPinIcon,
  BarChartIcon,
} from "./icons";

const GRUPOS = [
  {
    titulo: "Operación",
    items: [
      { href: "/", label: "Cisternas", Icon: TruckIcon },
      { href: "/mapa", label: "Mapa en vivo", Icon: MapIcon },
      { href: "/viajes", label: "Viajes", Icon: RouteIcon },
      { href: "/reportes", label: "Reportes SEDAPAL", Icon: BarChartIcon },
      { href: "/conformidades", label: "Conformidades IA", Icon: FileTextIcon },
    ],
  },
  {
    titulo: "Administración",
    items: [
      { href: "/flota", label: "Flota y personal", Icon: UsersIcon },
      { href: "/contratos", label: "Contratos", Icon: FileTextIcon },
      { href: "/destinos", label: "Destinos", Icon: MapPinIcon },
      { href: "/sesiones", label: "Sesiones", Icon: KeyIcon },
      { href: "/auditoria", label: "Auditoría", Icon: HistoryIcon },
    ],
  },
];

function esActivo(href: string, path: string) {
  return href === "/" ? path === "/" || path.startsWith("/placa") : path.startsWith(href);
}

/** Nombre de la sección actual, para la barra superior. */
export function seccionActual(path: string) {
  for (const g of GRUPOS) {
    for (const it of g.items) {
      if (esActivo(it.href, path)) return { grupo: g.titulo, label: it.label };
    }
  }
  return { grupo: "Panel", label: "Inicio" };
}

export default function Sidebar({
  email,
  onNavigate,
}: {
  email: string;
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const inicial = (email?.[0] ?? "A").toUpperCase();

  return (
    <div className="flex h-full flex-col bg-navy-deep text-white">
      <Link
        href="/"
        onClick={onNavigate}
        className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.07] px-5"
      >
        <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/15">
          <Image
            src="/sisterna.png"
            alt="ControlTSR"
            width={36}
            height={36}
            className="h-full w-full object-cover"
          />
        </span>
        <span className="leading-tight">
          <span className="block text-[16px] font-bold tracking-tight">
            Control<span className="text-accent">TSR</span>
          </span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
            Panel administrativo
          </span>
        </span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {GRUPOS.map((g) => (
          <div key={g.titulo}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
              {g.titulo}
            </p>
            <div className="space-y-0.5">
              {g.items.map(({ href, label, Icon }) => {
                const activo = esActivo(href, path);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    aria-current={activo ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      activo
                        ? "bg-white/[0.09] text-white"
                        : "text-white/60 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    {activo && (
                      <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />
                    )}
                    <Icon
                      size={18}
                      className={
                        activo ? "text-accent" : "text-white/40 transition group-hover:text-white/80"
                      }
                    />
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-white/[0.07] p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5 sm:hidden">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
            {inicial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-white/90">{email}</p>
            <p className="text-[11px] text-white/40">Administrador</p>
          </div>
          <LogoutButton variant="icono" />
        </div>
        <div className="rounded-lg bg-white/[0.04] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <span className="relative flex h-1.5 w-1.5">
              <span className="tsr-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            <span>Sincronizado en vivo</span>
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/45">
            Los cambios de la app se reflejan al instante.
          </p>
        </div>
      </div>
    </div>
  );
}
