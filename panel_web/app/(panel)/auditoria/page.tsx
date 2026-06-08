import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card } from "../ui";

export const dynamic = "force-dynamic";

const EVENTO_LABEL: Record<string, { txt: string; cls: string; icon: string }> = {
  login: { txt: "Inicio de sesión", cls: "bg-emerald-50 text-emerald-700", icon: "🔓" },
  inicio_sesion: { txt: "Inicio de sesión", cls: "bg-emerald-50 text-emerald-700", icon: "🔓" },
  logout: { txt: "Cierre de sesión", cls: "bg-gray-100 text-gray-600", icon: "🔒" },
  viaje_iniciado: { txt: "Viaje iniciado", cls: "bg-brand-soft text-brand", icon: "🚚" },
  foto_subida: { txt: "Foto capturada", cls: "bg-violet-50 text-violet-700", icon: "📷" },
  viaje_completado: { txt: "Viaje completado", cls: "bg-emerald-50 text-emerald-700", icon: "✅" },
  viaje_finalizado: { txt: "Viaje finalizado", cls: "bg-emerald-50 text-emerald-700", icon: "✅" },
  viaje_cancelado: { txt: "Viaje cancelado", cls: "bg-red-50 text-red-700", icon: "🚫" },
  cambio_estado_cisterna: { txt: "Cambio de estado", cls: "bg-amber-50 text-amber-700", icon: "🛠️" },
};

function fecha(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "medium" });
  } catch {
    return "—";
  }
}

export default async function AuditoriaPage() {
  const db = supabaseAdmin();
  const { data: eventos } = await db
    .from("auditoria")
    .select("id, placa, rol, evento, registrado_at")
    .order("registrado_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <PageHeader
        titulo="Auditoría"
        subtitulo="Registro de eventos del sistema para trazabilidad (RNF-11). Últimos 100."
        icon="🕵️"
      />

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-navy/[0.03] text-left text-xs uppercase tracking-wide text-faint">
            <tr>
              <th className="px-4 py-3 font-semibold">Evento</th>
              <th className="px-4 py-3 font-semibold">Placa</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Fecha y hora</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(eventos ?? []).map((e) => {
              const info = EVENTO_LABEL[e.evento] ?? {
                txt: e.evento,
                cls: "bg-gray-100 text-gray-600",
                icon: "•",
              };
              return (
                <tr key={e.id} className="transition hover:bg-navy/[0.02]">
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${info.cls}`}
                    >
                      <span>{info.icon}</span>
                      {info.txt}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-navy">{e.placa ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{e.rol ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{fecha(e.registrado_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(eventos ?? []).length === 0 && (
          <p className="px-4 py-10 text-center text-muted">Sin eventos registrados.</p>
        )}
      </Card>
    </div>
  );
}
