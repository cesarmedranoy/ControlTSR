import { supabaseAdmin } from "@/lib/supabase";
import { PageHeader, Card, Badge } from "../ui";

export const dynamic = "force-dynamic";

function fecha(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return "—";
  }
}

export default async function SesionesPage() {
  const db = supabaseAdmin();
  const { data: sesiones } = await db
    .from("sesiones_activas")
    .select("placa, rol, creada_at, expira_at, personal:personal_id (nombre)")
    .order("creada_at", { ascending: false });

  const activas = (sesiones ?? []).filter(
    (s) => !s.expira_at || new Date(s.expira_at) > new Date()
  );

  return (
    <div>
      <PageHeader
        titulo="Sesiones activas"
        subtitulo={`Una sesión activa por placa y rol (RNF-03). ${activas.length} activa(s).`}
        icon="🔑"
      />

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-navy/[0.03] text-left text-xs uppercase tracking-wide text-faint">
            <tr>
              <th className="px-4 py-3 font-semibold">Placa</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Trabajador</th>
              <th className="px-4 py-3 font-semibold">Inició</th>
              <th className="px-4 py-3 font-semibold">Expira</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {activas.map((s, i) => {
              const p = Array.isArray(s.personal) ? s.personal[0] : s.personal;
              return (
                <tr key={i} className="transition hover:bg-navy/[0.02]">
                  <td className="px-4 py-3 font-bold text-navy">{s.placa}</td>
                  <td className="px-4 py-3">
                    <Badge tono="brand">
                      {s.rol === "chofer" ? "Chofer" : "Ayudante"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-ink">{p?.nombre ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{fecha(s.creada_at)}</td>
                  <td className="px-4 py-3 text-muted">{fecha(s.expira_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {activas.length === 0 && (
          <p className="px-4 py-10 text-center text-muted">
            No hay sesiones activas.
          </p>
        )}
      </Card>
    </div>
  );
}
