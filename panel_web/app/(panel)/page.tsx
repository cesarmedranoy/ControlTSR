import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card, Badge } from "./ui";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const db = supabaseAdmin();

  const [{ data: cisternas }, { data: ppts }, { data: viajes }] = await Promise.all([
    db.from("cisternas").select("placa, item, estado, capacidad_litros, activo").order("placa"),
    db.from("ppt_reportes").select("placa, total_slides"),
    db.from("viajes").select("placa, estado"),
  ]);

  const slidesPorPlaca = new Map((ppts ?? []).map((p) => [p.placa, p.total_slides]));
  const viajesPorPlaca = new Map<string, number>();
  const enCursoPorPlaca = new Map<string, number>();
  for (const v of viajes ?? []) {
    viajesPorPlaca.set(v.placa, (viajesPorPlaca.get(v.placa) ?? 0) + 1);
    if (v.estado === "en_curso")
      enCursoPorPlaca.set(v.placa, (enCursoPorPlaca.get(v.placa) ?? 0) + 1);
  }

  const total = (cisternas ?? []).length;
  const operativas = (cisternas ?? []).filter((c) => c.estado === "operativa").length;
  const enRuta = enCursoPorPlaca.size;

  return (
    <div>
      <PageHeader
        titulo="Flota de cisternas"
        subtitulo="Selecciona una placa para ver sus viajes y evidencias fotográficas."
        icon="🚛"
      />

      {/* Resumen */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Resumen label="Cisternas" valor={total} tono="navy" icon="🚛" />
        <Resumen label="Operativas" valor={operativas} tono="success" icon="✅" />
        <Resumen label="En ruta ahora" valor={enRuta} tono="accent" icon="🛰️" />
        <Resumen
          label="Viajes totales"
          valor={(viajes ?? []).length}
          tono="brand"
          icon="📋"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(cisternas ?? []).map((c) => {
          const op = c.estado === "operativa";
          const enCurso = (enCursoPorPlaca.get(c.placa) ?? 0) > 0;
          return (
            <Link key={c.placa} href={`/placa/${c.placa}`} className="block">
              <Card hover className="h-full p-5">
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy/5 text-xl">
                      🚛
                    </div>
                    <div>
                      <span className="block text-xl font-extrabold tracking-wide text-navy">
                        {c.placa}
                      </span>
                      <span className="text-xs font-semibold text-muted">
                        Ítem {c.item}
                        {c.capacidad_litros
                          ? ` · ${c.capacidad_litros.toLocaleString()} L`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <Badge tono={op ? "success" : "warning"}>
                    {op ? "Operativa" : "Mant."}
                  </Badge>
                </div>

                {enCurso && (
                  <div className="mb-3 flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-bold text-accent">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                    </span>
                    En ruta ahora mismo
                  </div>
                )}

                <div className="flex justify-between border-t border-line pt-3 text-sm">
                  <span className="text-muted">
                    Viajes:{" "}
                    <b className="text-ink">{viajesPorPlaca.get(c.placa) ?? 0}</b>
                  </span>
                  <span className="text-muted">
                    Slides PPT:{" "}
                    <b className="text-ink">{slidesPorPlaca.get(c.placa) ?? 0}</b>
                  </span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {(cisternas ?? []).length === 0 && (
        <p className="text-muted">No hay cisternas registradas.</p>
      )}
    </div>
  );
}

function Resumen({
  label,
  valor,
  tono,
  icon,
}: {
  label: string;
  valor: number;
  tono: "navy" | "success" | "accent" | "brand";
  icon: string;
}) {
  const c = {
    navy: "text-navy",
    success: "text-emerald-600",
    accent: "text-accent",
    brand: "text-brand",
  }[tono];
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-lg">
        {icon}
      </div>
      <div>
        <p className={`text-2xl font-extrabold leading-none ${c}`}>{valor}</p>
        <p className="mt-1 text-xs font-medium text-muted">{label}</p>
      </div>
    </Card>
  );
}
