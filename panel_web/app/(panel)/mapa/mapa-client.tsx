"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Camion = {
  placa: string;
  lat: number;
  lng: number;
  estado: string;
  numero_viaje: number;
  destino: string | null;
  registrado_at: string;
};
type Destino = { nombre: string; lat: number; lng: number };

const LIMA: [number, number] = [-12.0464, -77.0428];

// Refresco adaptativo: rápido cuando hay camiones en ruta, lento cuando no hay
// actividad (de noche / fuera de operación) para ahorrar recursos.
const REFRESCO_ACTIVO = 8000; // 8s con camiones en trayectoria
const REFRESCO_REPOSO = 30000; // 30s cuando no hay ninguno activo

export default function MapaClient() {
  const [mounted, setMounted] = useState(false);
  const [camiones, setCamiones] = useState<Camion[]>([]);
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [actualizado, setActualizado] = useState<string>("");
  const [ventanaMin, setVentanaMin] = useState(20);

  async function cargar(): Promise<number> {
    try {
      const res = await fetch("/api/admin/mapa", { cache: "no-store" });
      if (!res.ok) return camiones.length;
      const data = await res.json();
      const cs: Camion[] = data.camiones ?? [];
      setCamiones(cs);
      setDestinos(data.destinos ?? []);
      setVentanaMin(data.ventana_min ?? 20);
      setActualizado(new Date().toLocaleTimeString("es-PE"));
      return cs.length;
    } catch {
      /* sin conexión: se reintenta en el siguiente tick */
      return camiones.length;
    }
  }

  useEffect(() => {
    setMounted(true);
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const n = await cargar();
      // Si no hay camiones en ruta, el mapa entra en reposo (poll lento).
      timer = setTimeout(tick, n > 0 ? REFRESCO_ACTIVO : REFRESCO_REPOSO);
    };
    tick();
    return () => clearTimeout(timer);
  }, []);

  if (!mounted) {
    return (
      <div className="flex h-[70vh] items-center justify-center rounded-2xl border border-line bg-white text-faint">
        Cargando mapa...
      </div>
    );
  }

  const centro: [number, number] =
    camiones.length > 0 ? [camiones[0].lat, camiones[0].lng] : LIMA;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="relative flex h-2.5 w-2.5">
            {camiones.length > 0 && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                camiones.length > 0 ? "bg-accent" : "bg-gray-300"
              }`}
            />
          </span>
          <b className="text-navy">{camiones.length}</b> camión(es) en
          trayectoria
          {actualizado && (
            <span className="text-faint">· actualizado {actualizado}</span>
          )}
          {camiones.length === 0 && <span className="text-faint">· en reposo</span>}
        </p>
        <div className="flex gap-4 text-xs font-medium text-muted">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-accent" /> En ruta
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-brand" /> Destino
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line shadow-sm">
        <MapContainer
          center={centro}
          zoom={12}
          style={{ height: "70vh", width: "100%" }}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; OpenStreetMap"
          />
          {destinos.map((d, i) => (
            <CircleMarker
              key={`d${i}`}
              center={[d.lat, d.lng]}
              radius={7}
              pathOptions={{ color: "#3b5bdb", fillColor: "#3b5bdb", fillOpacity: 0.7 }}
            >
              <Popup>📍 {d.nombre}</Popup>
            </CircleMarker>
          ))}
          {camiones.map((c) => (
            <CircleMarker
              key={c.placa}
              center={[c.lat, c.lng]}
              radius={11}
              pathOptions={{ color: "#f97316", fillColor: "#f97316", fillOpacity: 0.85 }}
            >
              <Popup>
                <b>🚛 {c.placa}</b>
                <br />
                En ruta · Viaje #{c.numero_viaje}
                <br />
                {c.destino && `Destino: ${c.destino}`}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      {camiones.length === 0 && (
        <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600">
          🌙 No hay camiones en trayectoria ahora mismo. El mapa está en reposo
          (refresco cada 30s) y volverá a mostrar las unidades en cuanto un
          chofer inicie un viaje. Solo se muestran las que reportaron GPS en los
          últimos {ventanaMin} minutos.
        </p>
      )}
    </div>
  );
}
