import type { NextConfig } from "next"

const dev = process.env.NODE_ENV === "development"
/** Only ListKit's own files may load, nobody may show it inside another page, and addresses are not passed on. */
const security = [
  { key: "Content-Security-Policy", value: [
    "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self'", `connect-src 'self'${dev ? " ws:" : ""}`, "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ") },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" }, // browsers ignore it on plain http
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/(.*)", headers: security },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
  // Every screen past the landing page is live family data, so pages render per request.
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
