"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MailIcon, LockIcon, EyeIcon, EyeOffIcon, ArrowRightIcon } from "../(panel)/icons";
import Turnstile from "./turnstile";

const INPUT =
  "w-full rounded-lg border border-line bg-white py-2.5 pl-10 pr-3.5 text-sm text-ink shadow-card outline-none transition placeholder:text-faint focus:border-brand focus:ring-4 focus:ring-brand/10";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  // Cloudflare Turnstile (anti-bots). Si no hay site key, no se exige.
  const exigeTurnstile = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [tsToken, setTsToken] = useState<string | null>(null);
  const [tsReset, setTsReset] = useState(0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, turnstile_token: tsToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        setTsReset((n) => n + 1); // el token es de un solo uso
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Error de conexión.");
      setTsReset((n) => n + 1);
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </div>
      )}
      <div>
        <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold text-ink">
          Correo electrónico
        </label>
        <div className="relative">
          <MailIcon
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
          />
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@controltsr.com"
            className={INPUT}
          />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold text-ink">
          Contraseña
        </label>
        <div className="relative">
          <LockIcon
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
          />
          <input
            id="password"
            type={verPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={`${INPUT} pr-11`}
          />
          <button
            type="button"
            onClick={() => setVerPassword((v) => !v)}
            aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-faint transition hover:bg-slate-100 hover:text-body"
          >
            {verPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
          </button>
        </div>
      </div>
      <Turnstile onToken={setTsToken} resetKey={tsReset} />
      <button
        type="submit"
        disabled={cargando || (exigeTurnstile && !tsToken)}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-navy py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {cargando ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            <span>Ingresando…</span>
          </>
        ) : (
          <>
            Ingresar al panel
            <ArrowRightIcon size={16} />
          </>
        )}
      </button>
    </form>
  );
}
