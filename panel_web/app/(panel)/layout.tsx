import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getAdmin } from "@/lib/admin-auth";
import LogoutButton from "./logout-button";
import Sidebar from "./sidebar";
import AutoRefresh from "./auto-refresh";

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdmin();
  if (!admin) redirect("/login");

  const inicial = (admin.email?.[0] ?? "A").toUpperCase();

  return (
    <div className="min-h-screen bg-canvas">
      <AutoRefresh />
      <header className="sticky top-0 z-30 bg-gradient-to-r from-navy-deep via-navy to-navy-soft text-white shadow-[0_2px_12px_rgba(20,32,56,0.18)]">
        <div className="flex items-center justify-between px-5 py-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white/10 ring-1 ring-white/20">
              <Image
                src="/sisterna.png"
                alt="ControlTSR"
                width={36}
                height={36}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight">
                Control<span className="text-accent">TSR</span>
              </span>
              <span className="rounded-md bg-white/12 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white/80 ring-1 ring-white/15">
                Admin
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/90 text-sm font-bold text-white">
                {inicial}
              </span>
              <span className="text-sm font-medium text-white/85">
                {admin.email}
              </span>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px]">
        <Sidebar />
        <main className="min-w-0 flex-1 px-6 py-8">
          <div className="tsr-fade">{children}</div>
        </main>
      </div>
    </div>
  );
}
