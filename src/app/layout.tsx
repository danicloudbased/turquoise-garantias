import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { PROJECT_NAME } from "@/lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `Garantías · ${PROJECT_NAME}`, template: `%s · ${PROJECT_NAME}` },
  description: `Reporte y seguimiento de reclamos de garantía de ${PROJECT_NAME}`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
