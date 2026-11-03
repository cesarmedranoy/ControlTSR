"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar, { seccionActual } from "./sidebar";
import LogoutButton from "./logout-button";
import Asistente from "./asistente";
import { CalendarIcon, ChevronRightIcon, MenuIcon, XIcon } from "./icons";

export default function AppShell({
  email,
  fecha,
  children,
}: {
  email: string;
  fecha: string;
  children: React.ReactNode;
}) {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const path = usePathname();
  const seccion = seccionActual(path);
  const subseccion =
    path.startsWith("/placa/") || path.startsWith("/reportes/") || path.startsWith("/conformidades/")
      ? decodeURIComponent(path.split("/")[2] ?? "")
      : null;
  const inicial = (email?.[0] ?? "A").toUpperCase();

  useEffect(() => {
    if (!menuAbierto) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuAbierto(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuAbierto]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 md:block">
        <Sidebar email={email} />
      </aside>

      {menuAbierto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar menú"
            className="absolute inset-0 cursor-default bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMenuAbierto(false)}
          />
          <aside className="tsr-slide relative h-full w-72 shadow-2xl">
            <button
              onClick={() => setMenuAbierto(false)}
              aria-label="Cerrar menú"
              className="absolute right-3 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
            >
              <XIcon size={18} />
            </button>
            <Sidebar email={email} onNavigate={() => setMenuAbierto(false)} />
          </aside>
        </div>
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-white/85 px-4 backdrop-blur-md md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMenuAbierto(true)}
              aria-label="Abrir menú"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-body transition hover:bg-slate-50 md:hidden"
            >
              <MenuIcon size={18} />
            </button>
            <nav className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-muted sm:inline">{seccion.grupo}</span>
              <ChevronRightIcon size={14} className="hidden text-faint sm:inline" />
              {subseccion ? (
                <>
                  <span className="hidden text-muted sm:inline">{seccion.label}</span>
                  <ChevronRightIcon size={14} className="hidden text-faint sm:inline" />
                  <span className="tnum truncate font-semibold text-ink">{subseccion}</span>
                </>
              ) : (
                <span className="truncate font-semibold text-ink">{seccion.label}</span>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-body lg:inline-flex">
              <CalendarIcon size={15} className="text-faint" />
              {fecha}
            </span>
            <span className="hidden h-6 w-px bg-line sm:block" />
            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                {inicial}
              </span>
              <div className="hidden leading-tight xl:block">
                <p className="text-[13px] font-semibold text-ink">{email}</p>
                <p className="text-[11px] text-muted">Administrador</p>
              </div>
            </div>
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-8 md:px-8">
          <div key={path} className="tsr-fade">
            {children}
          </div>
        </main>
      </div>

      <Asistente />
    </>
  );
}
