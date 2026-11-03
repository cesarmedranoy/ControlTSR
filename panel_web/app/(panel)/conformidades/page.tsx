import { PageHeader } from "../ui";
import { FileTextIcon } from "../icons";
import ListaLotes from "./lista-lotes";

export default function ConformidadesPage() {
  return (
    <div>
      <PageHeader
        titulo="Hojas de conformidad con IA"
        subtitulo="Sube la plantilla y las hojas escaneadas (PDF o fotos): la IA las lee, tú revisas y se genera el Excel."
        icon={<FileTextIcon size={22} />}
      />
      <ListaLotes />
    </div>
  );
}
