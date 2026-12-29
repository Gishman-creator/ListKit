import type { MetadataRoute } from "next"

/** What a phone or computer needs to install ListKit as an app. It opens at /join, which sends anyone signed in to their own page. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "ListKit", short_name: "ListKit", description: "One school list for the whole family.",
    start_url: "/join", scope: "/", display: "standalone", lang: "en",
    background_color: "#ffffff", theme_color: "#154229", categories: ["productivity", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
