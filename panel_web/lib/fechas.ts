/**
 * Las columnas `timestamp without time zone` de Supabase guardan la hora en
 * UTC pero llegan sin zona ("2026-11-03T05:26:00"). `new Date()` las leería
 * como hora local del servidor (Lima, UTC-5) y quedarían corridas 5 horas.
 */
export function aFecha(iso: string) {
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
}
