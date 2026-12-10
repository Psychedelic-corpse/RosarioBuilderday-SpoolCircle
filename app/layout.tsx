import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpoolCircle — Red Cooperativa de Emprendimientos 3D en Tiempo Real",
  description:
    "Inventario compartido de filamentos Bambu Lab, delegacion inteligente de ordenes de impresion 3D y compensacion cooperativa de saldos en tiempo real con Supabase.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased bg-neutral-950 text-neutral-100">
        {children}
      </body>
    </html>
  );
}
