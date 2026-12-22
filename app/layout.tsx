import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Gabarito } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import { Cookies } from "@/components/Cookies";
import "./globals.css";

const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });
const atkinson = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Mesaí",
  description: "Cardápio e pedido direto da mesa. O cliente pede sem esperar o garçom olhar.",
};

export const viewport: Viewport = {
  themeColor: "#3a1230",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${gabarito.variable} ${atkinson.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans">
        <Script id="js-flag" strategy="beforeInteractive">{`document.documentElement.classList.add('js')`}</Script>
        {children}
        <Suspense fallback={null}><Cookies /></Suspense>
      </body>
    </html>
  );
}
