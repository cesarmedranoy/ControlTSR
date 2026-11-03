import MapaLoader from "./mapa-loader";
import { PageHeader } from "../ui";
import { MapIcon } from "../icons";

export default function MapaPage() {
  return (
    <div>
      <PageHeader
        titulo="Mapa en vivo"
        subtitulo="Posición de las cisternas en trayectoria, actualizada en tiempo real."
        icon={<MapIcon size={22} />}
      />
      <MapaLoader />
    </div>
  );
}
