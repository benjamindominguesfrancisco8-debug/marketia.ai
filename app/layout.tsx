import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MARKETIA.AI — Inteligência para crescer",
  description: "Uma central inteligente para planejar, criar, organizar e melhorar o marketing do seu negócio.",
  applicationName: "MARKETIA.AI"
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#090811" };

export default function RootLayout({children}:{children:ReactNode}){
 return <html lang="pt-BR"><body>{children}</body></html>;
}
