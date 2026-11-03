"use client";

import dynamic from "next/dynamic";

// Leaflet usa `window`, que no existe en el servidor. Por eso el mapa se carga
// SOLO en el navegador (ssr: false), evitando el error "window is not defined".
const MapaClient = dynamic(() => import("./mapa-client"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[calc(100vh-14rem)] min-h-[480px] items-center justify-center rounded-2xl border border-line bg-white text-sm text-faint">
      Cargando mapa…
    </div>
  ),
});

export default function MapaLoader() {
  return <MapaClient />;
}
