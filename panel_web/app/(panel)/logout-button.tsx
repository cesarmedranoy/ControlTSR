"use client";

import { useRouter } from "next/navigation";
import { LogOutIcon } from "./icons";

export default function LogoutButton({
  variant = "boton",
}: {
  variant?: "boton" | "icono";
}) {
  const router = useRouter();
  async function salir() {
    await fetch("/api/admin/logout", { method: "POST" });
    try {
      sessionStorage.removeItem("ctsr_asistente");
      sessionStorage.removeItem("ctsr_analisis");
    } catch {}
    router.push("/login");
    router.refresh();
  }

  if (variant === "icono") {
    return (
      <button
        onClick={salir}
        title="Cerrar sesión"
        aria-label="Cerrar sesión"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white"
      >
        <LogOutIcon size={16} />
      </button>
    );
  }

  return (
    <button
      onClick={salir}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-body shadow-card transition hover:border-danger/30 hover:bg-danger-soft hover:text-danger"
    >
      <LogOutIcon size={15} />
      <span className="hidden sm:inline">Salir</span>
    </button>
  );
}
