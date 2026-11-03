import { CAMPO, Campo, SeccionForm } from "../ui";

export type ContratoOpcion = { item: number; numero: string; zona: string | null; activo: boolean };
type Tripulante = { nombre: string; dni: string | null; telefono: string } | undefined;

/** Teléfono guardado (+51987654321) → lo que escribe el usuario (987654321). */
function telefonoLocal(t?: string) {
  return t?.startsWith("+51") ? t.slice(3) : (t ?? "");
}

/** Campos del formulario de alta/edición de una cisterna con su tripulación. */
export default function CisternaCampos({
  contratos,
  cisterna,
  chofer,
  ayudante,
}: {
  contratos: ContratoOpcion[];
  cisterna?: { placa: string; item: number; capacidad_litros: number | null; estado: string };
  chofer?: Tripulante;
  ayudante?: Tripulante;
}) {
  const editar = !!cisterna;
  const items = [9, 10];

  return (
    <>
      <input type="hidden" name="modo" value={editar ? "editar" : "crear"} />

      <SeccionForm titulo="Unidad">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo label="Placa" ayuda={editar ? "La placa no se puede cambiar." : "6 caracteres, sin guion. Ej. B2V826"}>
            <input
              name="placa"
              required
              maxLength={7}
              defaultValue={cisterna?.placa}
              readOnly={editar}
              placeholder="B2V826"
              className={`${CAMPO} tnum uppercase ${editar ? "bg-slate-50 text-muted" : ""}`}
            />
          </Campo>
          <Campo label="Capacidad (litros)">
            <input
              name="capacidad_litros"
              type="number"
              min={1}
              step={1}
              required
              defaultValue={cisterna?.capacidad_litros ?? 10000}
              className={`${CAMPO} tnum`}
            />
          </Campo>
          <Campo label="Ítem / contrato" ayuda="Define los destinos y el reporte PPT de la unidad.">
            <select name="item" required defaultValue={cisterna?.item ?? ""} className={CAMPO}>
              <option value="" disabled>
                Selecciona…
              </option>
              {items.map((i) => {
                const vigente = contratos.find((c) => c.item === i && c.activo);
                return (
                  <option key={i} value={i}>
                    Ítem {i}
                    {vigente ? ` — ${vigente.numero}${vigente.zona ? ` (${vigente.zona})` : ""}` : " — sin contrato vigente"}
                  </option>
                );
              })}
            </select>
          </Campo>
          <Campo label="Estado de la unidad">
            <select name="estado" defaultValue={cisterna?.estado ?? "operativa"} className={CAMPO}>
              <option value="operativa">Operativa</option>
              <option value="mantenimiento">En mantenimiento</option>
            </select>
          </Campo>
        </div>
      </SeccionForm>

      {(
        [
          ["chofer", "Chofer", chofer, true],
          ["ayudante", "Ayudante", ayudante, false],
        ] as const
      ).map(([rol, etiqueta, datos, obligatorio]) => (
        <SeccionForm key={rol} titulo={`${etiqueta}${obligatorio ? "" : " (opcional)"}`}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <Campo label="Nombre completo" className="sm:col-span-6">
              <input
                name={`${rol}_nombre`}
                defaultValue={datos?.nombre}
                placeholder={rol === "chofer" ? "Juan Pérez" : "Luis Soto"}
                className={CAMPO}
              />
            </Campo>
            <Campo label="DNI" className="sm:col-span-3">
              <input
                name={`${rol}_dni`}
                inputMode="numeric"
                maxLength={8}
                defaultValue={datos?.dni ?? ""}
                placeholder="40000001"
                className={`${CAMPO} tnum`}
              />
            </Campo>
            <Campo label="Celular (WhatsApp)" ayuda="Recibe el código de acceso." className="sm:col-span-3">
              <div className="flex">
                <span className="inline-flex items-center rounded-l-lg border border-r-0 border-line bg-slate-50 px-3 text-sm text-muted">
                  +51
                </span>
                <input
                  name={`${rol}_telefono`}
                  inputMode="tel"
                  defaultValue={telefonoLocal(datos?.telefono)}
                  placeholder="987654321"
                  className={`${CAMPO} tnum rounded-l-none`}
                />
              </div>
            </Campo>
          </div>
          {editar && !obligatorio && (
            <p className="text-xs text-muted">
              Si dejas el nombre vacío, el ayudante actual queda bloqueado. Para habilitar o
              bloquear el acceso usa los botones de la tabla.
            </p>
          )}
        </SeccionForm>
      ))}
    </>
  );
}
