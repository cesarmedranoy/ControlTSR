import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagen Docker mínima (solo afecta a `next build`).
  output: "standalone",
  // Reemplazo de fotos de reportes desde el panel (HU-14).
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  // Hay un package-lock.json en C:\Users\Jhnn; sin esto Next toma toda la
  // carpeta de usuario como raíz y Turbopack se queda sin memoria.
  turbopack: {
    root: path.resolve(__dirname),
  },
  poweredByHeader: false,
  // HSTS lo pone nginx, que es quien termina HTTPS en producción.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
