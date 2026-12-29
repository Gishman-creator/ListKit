import app from "@/lib/app-version.json"
import { cn } from "@/lib/utils"

/** The ListKit mark. `tone="light"` is for dark or green grounds. */
export function Mark({ tone = "brand", className }: { tone?: "brand" | "light"; className?: string }) {
  const [ink, green] = tone === "light" ? ["#ffffff", "#ffffff"] : ["#23252c", "#154229"]
  return (
    <svg viewBox="0 0 471.5 401" aria-hidden className={cn("h-7 w-auto shrink-0", className)}>
      <polygon fill={ink} points="0,0 86,0 86,318 244,318 311,401 0,401" />
      <polygon fill={green} points="126,104 209,170 363,0 471.5,0 216,282 126,209" />
      <polygon fill={green} points="325,221 471,401 363,401 268,284" />
    </svg>
  )
}

export function Logo({ tone, className }: { tone?: "brand" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-xl wide", className)}>
      <Mark tone={tone} />
      ListKit
    </span>
  )
}

/** Made by `npm run version:next`. */
export const Version = ({ className }: { className?: string }) => <span className={cn("text-sm", className)} title={`Updated ${app.date}`}>v{app.version}</span>
