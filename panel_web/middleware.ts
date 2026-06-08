import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * CORS para las API routes, para que la app móvil (compilada a web en Chrome
 * durante el desarrollo) pueda llamar al backend desde otro origen. La app usa
 * tokens Bearer (no cookies), por lo que un origen abierto es seguro aquí.
 */
function cors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}

export function middleware(req: NextRequest) {
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: cors() });
  }
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(cors())) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
