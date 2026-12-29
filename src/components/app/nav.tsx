"use client"
import { Ban, CalendarDays, LayoutGrid, NotebookPen, Table2, Users } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"

const LINKS = [
  { to: "", label: "Overview", icon: LayoutGrid, for: ["organizer", "father", "viewer"] },
  { to: "/declined", label: "Declined", icon: Ban, for: ["organizer", "father", "viewer"] },
  { to: "/table", label: "Full table", short: "Table", icon: Table2, for: ["organizer", "father", "viewer"] },
  { to: "/materials", label: "Materials", icon: NotebookPen, for: ["organizer"] },
  { to: "/people", label: "People", icon: Users, for: ["organizer"] },
  { to: "/terms", label: "Terms", icon: CalendarDays, for: ["organizer"] },
]

export function Nav({ role, bar, declined }: { role: Role; bar?: boolean; declined: number }) {
  const path = usePathname()
  const base = `/${role}`
  return (
    <nav aria-label="Sections" className={bar ? "flex justify-around" : "grid gap-1"}>
      {LINKS.filter((l) => l.for.includes(role)).map((l) => {
        const on = l.to ? path.startsWith(base + l.to) : path === base || path.startsWith(base + "/child")
        return (
          <Link
            key={l.to}
            href={base + l.to}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative font-semibold outline-none focus-visible:ring-3 focus-visible:ring-highlight",
              bar
                ? "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs text-muted-foreground aria-[current]:text-primary"
                : "flex h-11 items-center gap-3 rounded-lg px-3 text-white/80 hover:bg-white/10 hover:text-white aria-[current]:bg-white aria-[current]:text-primary"
            )}
          >
            <l.icon className="size-5" aria-hidden />
            {bar ? l.short ?? l.label : l.label}
            {l.to === "/declined" && declined > 0 && (
              <span className={cn("rounded-full bg-highlight px-1.5 text-xs leading-5 font-bold text-foreground", bar ? "absolute top-1 left-1/2 ml-2" : "ml-auto")}>{declined}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
