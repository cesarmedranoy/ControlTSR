"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Error de conexión.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-ink">
          Correo
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@controltsr.com"
          className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-ink outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-ink">
          Contraseña
        </label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-ink outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
        />
      </div>
      <button
        type="submit"
        disabled={cargando}
        className="w-full rounded-xl bg-navy py-3.5 font-bold text-white shadow-lg shadow-navy/20 transition hover:bg-navy-soft disabled:opacity-60"
      >
        {cargando ? "Ingresando..." : "Ingresar al panel"}
      </button>
    </form>
  );
}
