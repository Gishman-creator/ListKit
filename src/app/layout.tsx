import type { Metadata, Viewport } from "next"
import { Archivo } from "next/font/google"
import { InstallReady } from "@/components/app/install"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import "./globals.css"

const archivo = Archivo({ variable: "--font-sans", subsets: ["latin"], axes: ["wdth"] })

export const metadata: Metadata = {
  title: { default: "ListKit", template: "%s | ListKit" },
  description: "One school list for the whole family. Every child adds what they need, and a parent decides what gets bought.",
  applicationName: "ListKit",
  appleWebApp: { capable: true, title: "ListKit", statusBarStyle: "default" },
}
export const viewport: Viewport = { themeColor: "#154229", viewportFit: "cover" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <TooltipProvider delay={300}>{children}</TooltipProvider>
        <InstallReady />
        <Toaster position="top-center" />
      </body>
    </html>
  )
}
