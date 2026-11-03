import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin-auth";

/**
 * Puente del panel al servicio de reportes para los lotes de hojas de
 * conformidad (HU-16..18). Solo para administradores; envía el correo del
 * admin en X-Autor para que cada corrección quede registrada con su autor.
 *
 *   /api/admin/conformidades/lotes[/...]  →  REPORTES_URL/conformidades/lotes[/...]
 */
type Ctx = { params: Promise<{ ruta?: string[] }> };

async function reenviar(req: NextRequest, { params }: Ctx) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { ruta = [] } = await params;
  if (ruta[0] !== "lotes" || ruta.some((p) => !/^[\w.-]+$/.test(p))) {
    return NextResponse.json({ error: "Ruta inválida" }, { status: 400 });
  }
  const base = process.env.REPORTES_URL || "http://localhost:8000";
  const destino = `${base}/conformidades/${ruta.join("/")}`;

  const headers: Record<string, string> = { "X-Autor": admin.email };
  const tipo = req.headers.get("content-type");
  if (tipo) headers["Content-Type"] = tipo;

  let res: Response;
  try {
    res = await fetch(destino, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
      signal: AbortSignal.timeout(300_000),
    });
  } catch {
    return NextResponse.json(
      { error: "El servicio de reportes no está disponible. Verifica que Docker esté corriendo." },
      { status: 502 }
    );
  }

  const salida = new Headers();
  for (const h of ["content-type", "content-disposition"]) {
    const v = res.headers.get(h);
    if (v) salida.set(h, v);
  }
  salida.set("Cache-Control", "no-store");
  return new NextResponse(res.body, { status: res.status, headers: salida });
}

export { reenviar as GET, reenviar as POST, reenviar as PUT, reenviar as DELETE };
