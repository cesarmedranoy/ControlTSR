import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * CORS para las API routes, para que la app móvil pueda llamar al backend
 * desde otro origen. La app usa tokens Bearer (no cookies), por lo que un
 * origen abierto es seguro aquí.
 */
function cors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}

export function proxy(req: NextRequest) {
  const esApi = req.nextUrl.pathname.startsWith("/api");

  // El panel admin es SOLO local. Si la petición llega por el túnel de
  // Cloudflare (añade los headers CF-Ray / CF-Connecting-IP), se bloquean las
  // páginas del admin. La API sí se permite por el túnel porque la app móvil
  // la necesita; el acceso local (localhost) nunca trae esos headers.
  const viaCloudflare =
    req.headers.get("cf-ray") !== null ||
    req.headers.get("cf-connecting-ip") !== null;

  if (!esApi && viaCloudflare) {
    return new NextResponse("No disponible.", { status: 404 });
  }

  // Para las API routes: manejar CORS.
  if (esApi) {
    if (req.method === "OPTIONS") {
      return new NextResponse(null, { status: 204, headers: cors() });
    }
    const res = NextResponse.next();
    for (const [k, v] of Object.entries(cors())) res.headers.set(k, v);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  // Corre en todo menos los assets estáticos de Next y la subida de lotes de
  // conformidades: el proxy guarda en memoria solo los primeros 10 MB del
  // cuerpo y la plantilla .xlsm ya pesa más que eso.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/admin/conformidades).*)"],
};
