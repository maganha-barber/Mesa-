import type { NextConfig } from "next";

// fotos do cardápio ficam no Storage do Supabase
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

/*
 * De onde cada coisa pode carregar. O site só usa o próprio endereço, o Supabase, o reCAPTCHA e (com aceite) o Clarity.
 * 'unsafe-inline' em script fica porque as páginas são geradas prontas e o Next põe os dados delas em scripts na página;
 * mesmo assim, um XSS não consegue puxar script de fora (script-src) nem mandar dados pra fora (connect-src, form-action).
 */
const dev = process.env.NODE_ENV === "development";
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
const clarity = "https://*.clarity.ms https://c.bing.com";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://*.clarity.ms https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase} ${clarity}`,
  "font-src 'self' data:",
  "media-src 'self' blob:",
  `connect-src 'self' ${supabase} ${clarity} https://www.google.com/recaptcha/${dev ? " ws: wss:" : ""}`,
  "frame-src 'self' https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ").replace(/ +/g, " ");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/cardapio/**" }] : [],
  },
  cacheComponents: true,
  poweredByHeader: false,
  // Cabeçalhos de segurança em todas as páginas
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" }, // ninguém embute o painel ou a mesa em outro site (a landing embute as próprias telas)
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ],
    }, {
      // o leitor de cardápio (WebAssembly) roda num worker próprio: só ele ganha essa permissão, o resto do site não
      source: "/ocr/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'" },
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
