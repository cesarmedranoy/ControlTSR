"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { TruckIcon, MapPinIcon, SignalIcon } from "../icons";
import { aFecha } from "@/lib/fechas";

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
const ACCENT = "#ef6c2b";
const BRAND = "#2f6fed";

// HU-08: el mapa se refresca cada 30 s, al ritmo en que la app envía el GPS.
const REFRESCO_MS = 30_000;

// Este componente solo se monta en el navegador (mapa-loader usa ssr: false).
export default function MapaClient() {
  const [camiones, setCamiones] = useState<Camion[]>([]);
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [actualizado, setActualizado] = useState<string>("");
  const [ventanaMin, setVentanaMin] = useState(20);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let activo = true;
    const tick = async () => {
      try {
        const res = await fetch("/api/admin/mapa", { cache: "no-store" });
        if (res.ok && activo) {
          const data = await res.json();
          setCamiones(data.camiones ?? []);
          setDestinos(data.destinos ?? []);
          setVentanaMin(data.ventana_min ?? 20);
          setActualizado(new Date().toLocaleTimeString("es-PE"));
        }
      } catch {
        // Sin conexión: se reintenta en el próximo ciclo.
      }
      if (activo) timer = setTimeout(tick, REFRESCO_MS);
    };
    tick();
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, []);

  const hay = camiones.length > 0;
  const centro: [number, number] = hay
    ? [camiones[0].lat, camiones[0].lng]
    : LIMA;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px]">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="pointer-events-none absolute right-3 top-3 z-[500] flex flex-wrap gap-2">
          <span className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-pop ring-1 ring-line backdrop-blur">
            {hay ? (
              <span className="relative inline-flex h-2 w-2">
                <span className="tsr-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
            ) : (
              <span className="inline-flex h-2 w-2 rounded-full bg-slate-300" />
            )}
            {hay ? "En vivo" : "En reposo"}
            {actualizado && <span className="tnum font-medium text-faint">· {actualizado}</span>}
          </span>
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex gap-3 rounded-lg bg-white/95 px-3 py-2 text-xs font-medium text-body shadow-pop ring-1 ring-line backdrop-blur">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: ACCENT }} />
            <span>Cisterna en ruta</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: BRAND }} />
            <span>Destino</span>
          </span>
        </div>
        <MapContainer
          center={centro}
          zoom={12}
          className="h-[calc(100vh-14rem)] min-h-[480px] w-full"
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
              pathOptions={{ color: BRAND, fillColor: BRAND, fillOpacity: 0.75, weight: 2 }}
            >
              <Popup>
                <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <MapPinIcon size={15} /> {d.nombre}
                </span>
              </Popup>
            </CircleMarker>
          ))}
          {camiones.map((c) => (
            <CircleMarker
              key={c.placa}
              center={[c.lat, c.lng]}
              radius={11}
              pathOptions={{ color: ACCENT, fillColor: ACCENT, fillOpacity: 0.85, weight: 2 }}
            >
              <Popup>
                <span className="flex items-center gap-1.5 font-bold text-slate-800">
                  <TruckIcon size={16} /> {c.placa}
                </span>
                <span className="mt-0.5 block text-slate-600">
                  En ruta · Viaje #{c.numero_viaje}
                </span>
                {c.destino && (
                  <span className="block text-slate-600">Destino: {c.destino}</span>
                )}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      <aside className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Unidades en ruta</h2>
            <p className="text-xs text-muted">GPS de los últimos {ventanaMin} min</p>
          </div>
          <span
            className={`tnum flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-bold ${
              hay ? "bg-accent-soft text-accent" : "bg-slate-100 text-slate-400"
            }`}
          >
            {camiones.length}
          </span>
        </div>

        {hay ? (
          <ul className="flex-1 divide-y divide-line-soft overflow-y-auto">
            {camiones.map((c) => (
              <li key={c.placa} className="flex items-start gap-3 px-5 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <TruckIcon size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="tnum font-bold text-ink">{c.placa}</p>
                    <span className="tnum text-xs font-semibold text-muted">
                      Viaje #{c.numero_viaje}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-body">
                    <MapPinIcon size={13} className="shrink-0 text-faint" />
                    {c.destino ?? "Destino sin asignar"}
                  </p>
                  <p className="tnum mt-1 text-xs text-faint">
                    Último reporte{" "}
                    {aFecha(c.registrado_at).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-canvas text-faint">
              <SignalIcon size={24} />
            </span>
            <p className="text-sm font-semibold text-ink">Sin unidades en trayectoria</p>
            <p className="mt-1 text-sm text-muted">
              Las cisternas aparecerán aquí y en el mapa en cuanto un chofer inicie
              un viaje.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
