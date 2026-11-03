import { Card } from "../ui";

/** Aviso mientras no se haya creado el esquema de revisión en Supabase. */
export default function AvisoMigracion() {
  return (
    <Card className="mb-6 border-warn/30 bg-warn-soft p-5 text-warn">
      <p className="font-semibold">Falta un paso en la base de datos</p>
      <p className="mt-1 text-sm">
        Para guardar versiones y marcar reportes como listos, ejecuta{" "}
        <code className="rounded bg-warn/10 px-1 font-mono">panel_web/migrations/0006_revision_reportes.sql</code>{" "}
        en Supabase → SQL Editor. Mientras tanto puedes revisar los reportes, pero no corregirlos.
      </p>
    </Card>
  );
}
