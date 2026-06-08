import Image from "next/image";
import LoginForm from "./login-form";

export const metadata = { title: "ControlTSR — Panel administrativo" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-navy-deep via-navy to-navy-soft p-4">
      {/* Brillos decorativos */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl border border-white/10 bg-white/95 p-8 shadow-2xl backdrop-blur">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-navy shadow-lg ring-1 ring-black/5">
              <Image
                src="/sisterna.png"
                alt="ControlTSR"
                width={80}
                height={80}
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-navy">
              Control<span className="text-accent">TSR</span>
            </h1>
            <p className="text-sm text-muted">Panel administrativo</p>
          </div>
          <LoginForm />
        </div>
        <p className="mt-5 text-center text-xs font-medium text-white/60">
          Transportes y Servicios Rafael S.A.C.
        </p>
      </div>
    </main>
  );
}
