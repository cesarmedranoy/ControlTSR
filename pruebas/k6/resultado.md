# Resultado de la prueba de carga (k6)

**Fecha:** 3 nov 2026 · **Script:** `pruebas/k6/carga.js` · **Objetivo:** contenedor `panel` (Next.js 16, imagen de producción) dentro de la red de Docker, con la base Supabase en `us-east-2` (Ohio).

**Escenario:** 0 → 10 → 50 → 100 → 200 usuarios virtuales en 4 minutos. Cada uno hace el recorrido de la app (inicio, historial del día, destinos, perfil) y abre el login del panel. Solo lectura.

| Métrica | Resultado | Umbral | Estado |
|---|---|---|---|
| Usuarios virtuales máximos | 200 | — | — |
| Peticiones totales | 17 058 (≈ 69 por segundo) | — | — |
| Peticiones fallidas | 0 % | < 1 % | ✅ |
| Verificaciones correctas | 17 055 de 17 055 (100 %) | > 98 % | ✅ |
| Tiempo de respuesta: mediana | 472 ms | — | — |
| Tiempo de respuesta: p95 | 1.12 s | < 1.5 s | ✅ |
| API de la app: p95 | 1.18 s | < 1.2 s | ✅ (al límite) |
| Máximo puntual | 11.2 s | — | Pico aislado durante la subida a 200 usuarios |

**Interpretación**
- El sistema aguanta **200 usuarios simultáneos sin errores**. La flota real tiene una cisterna por placa con 2 personas, así que hay un margen de más de 50 veces.
- Con 200 usuarios, el p95 de la API (1.18 s) llega justo al umbral: **ese es el techo cómodo con un solo contenedor**. Más allá, el tiempo de respuesta sube antes de que aparezcan errores.
- La mayor parte de cada respuesta es el viaje de ida y vuelta a la base en Ohio, no el procesamiento del servidor. Para escalar: más réplicas del panel detrás de nginx (la API no guarda estado), una región de Supabase más cercana (São Paulo) o caché para destinos y perfil, que cambian poco.

Datos crudos: `pruebas/k6/resumen.json`.
