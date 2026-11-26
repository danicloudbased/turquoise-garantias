import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Las fotos se comprimen en el teléfono antes de subir (≈300 KB c/u).
      // Vercel limita el cuerpo de la petición a 4.5 MB.
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
