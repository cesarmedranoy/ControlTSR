"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Cisternas", icon: "🚛" },
  { href: "/mapa", label: "Mapa en vivo", icon: "🗺️" },
  { href: "/viajes", label: "Viajes", icon: "📋" },
  { href: "/contratos", label: "Contratos", icon: "📄" },
  { href: "/sesiones", label: "Sesiones", icon: "🔑" },
  { href: "/auditoria", label: "Auditoría", icon: "🕵️" },
];

export default function Sidebar() {
  const path = usePathname();
  return (
    <aside className="hidden w-60 shrink-0 border-r border-line bg-white md:block">
      <nav className="sticky top-[60px] space-y-1 p-4">
        <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-faint">
          Monitoreo
        </p>
        {ITEMS.map((it) => {
          const activo =
            it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                activo
                  ? "bg-navy text-white shadow-[0_4px_14px_rgba(27,42,74,0.22)]"
                  : "text-muted hover:bg-navy/5 hover:text-navy"
              }`}
            >
              {activo && (
                <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />
              )}
              <span
                className={`text-lg transition group-hover:scale-110 ${
                  activo ? "" : "grayscale group-hover:grayscale-0"
                }`}
              >
                {it.icon}
              </span>
              {it.label}
            </Link>
          );
        })}

        <div className="mt-6 rounded-xl border border-line bg-canvas px-3 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            EN VIVO
          </p>
          <p className="mt-1 text-[11px] leading-snug text-muted">
            El panel se actualiza solo cuando hay actividad en la app.
          </p>
        </div>
      </nav>
    </aside>
  );
}
