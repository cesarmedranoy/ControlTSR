import Link from "next/link";
import { ArrowLeftIcon } from "../../icons";
import RevisionLote from "./revision-lote";

export default async function LotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div>
      <Link
        href="/conformidades"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-navy"
      >
        <ArrowLeftIcon size={16} />
        Volver a los lotes
      </Link>
      <RevisionLote id={id} />
    </div>
  );
}
