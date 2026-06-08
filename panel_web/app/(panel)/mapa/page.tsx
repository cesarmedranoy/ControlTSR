import MapaLoader from "./mapa-loader";
import { PageHeader } from "../ui";

export default function MapaPage() {
  return (
    <div>
      <PageHeader
        titulo="Mapa en vivo"
        subtitulo="Posición de las cisternas en trayectoria, en tiempo real."
        icon="🗺️"
      />
      <MapaLoader />
    </div>
  );
}
