"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { linkDaMesa } from "@/lib/teste";

/** QR da mesa 7 da página inicial. Leva o teste deste visitante: o pedido feito no celular chega na cozinha aberta aqui. */
export function QrTeste({ inicial, className }: { inicial: string; className: string }) {
  const [svg, setSvg] = useState(inicial);
  useEffect(() => {
    QRCode.toString(linkDaMesa("demo-7"), { type: "svg", margin: 0, color: { dark: "#3a1230", light: "#ffffff" } }).then(setSvg).catch(() => {});
  }, []);
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}
