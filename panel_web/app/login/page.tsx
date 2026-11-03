import Image from "next/image";
import LoginForm from "./login-form";
import { MapIcon, CameraIcon, BarChartIcon } from "../(panel)/icons";

export const metadata = { title: "ControlTSR — Panel administrativo" };

const PUNTOS = [
  {
    Icon: MapIcon,
    titulo: "Monitoreo GPS en vivo",
    detalle: "Ubicación de cada cisterna en trayectoria, al instante.",
  },
  {
    Icon: CameraIcon,
    titulo: "Evidencias fotográficas",
    detalle: "Fotos de llenado y conformidad estampadas con GPS.",
  },
  {
    Icon: BarChartIcon,
    titulo: "Reportes PPT automáticos",
    detalle: "Descarga por día o por mes, listos para SEDAPAL.",
  },
];

function Logo({ size = 44 }: { size?: number }) {
  return (
    <span
      className="flex items-center justify-center overflow-hidden rounded-xl bg-white/10 ring-1 ring-white/15"
      style={{ width: size, height: size }}
    >
      <Image
        src="/sisterna.png"
        alt="ControlTSR"
        width={size}
        height={size}
        className="h-full w-full object-cover"
        priority
      />
    </span>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* Panel de marca */}
      <section className="relative hidden overflow-hidden bg-navy-deep text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="tsr-grid pointer-events-none absolute inset-0 opacity-[0.05]" />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(45rem 30rem at 0% 0%, rgba(47,111,237,0.25), transparent 60%), radial-gradient(35rem 25rem at 100% 100%, rgba(239,108,43,0.18), transparent 60%)",
          }}
        />

        <div className="relative flex items-center gap-3">
          <Logo />
          <span className="text-xl font-bold tracking-tight">
            Control<span className="text-accent">TSR</span>
          </span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Gestión y control de la flota de cisternas.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/60">
            Supervisa viajes, evidencias y reportes de tus unidades desde un solo
            lugar.
          </p>

          <ul className="mt-10 space-y-5">
            {PUNTOS.map(({ Icon, titulo, detalle }) => (
              <li key={titulo} className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-accent ring-1 ring-inset ring-white/10">
                  <Icon size={19} />
                </span>
                <div>
                  <p className="font-semibold">{titulo}</p>
                  <p className="text-sm text-white/55">{detalle}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">
          © {new Date().getFullYear()} Transportes y Servicios Rafael S.A.C.
        </p>
      </section>

      {/* Formulario */}
      <section className="flex items-center justify-center bg-canvas px-5 py-12 lg:bg-white">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="rounded-xl bg-navy-deep p-1">
              <Logo size={40} />
            </span>
            <span className="text-xl font-bold tracking-tight text-ink">
              Control<span className="text-accent">TSR</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-ink">Iniciar sesión</h1>
          <p className="mt-1.5 text-sm text-muted">
            Ingresa con tu cuenta de administrador para acceder al panel.
          </p>

          <div className="mt-8">
            <LoginForm />
          </div>

          <p className="mt-8 border-t border-line pt-5 text-center text-xs text-faint">
            Acceso exclusivo para personal autorizado.
          </p>
        </div>
      </section>
    </main>
  );
}
