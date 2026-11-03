import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";
import AppShell from "./app-shell";
import AutoRefresh from "./auto-refresh";

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdmin();
  if (!admin) redirect("/login");

  const hoy = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const fecha = hoy.charAt(0).toUpperCase() + hoy.slice(1);

  return (
    <div className="min-h-screen bg-canvas">
      <AutoRefresh />
      <AppShell email={admin.email} fecha={fecha}>
        {children}
      </AppShell>
    </div>
  );
}
