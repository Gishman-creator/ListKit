"use client"
import { Ban, CalendarDays, LayoutGrid, NotebookPen, Table2, Users } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { Permission, Role } from "@/lib/types"
import { cn } from "@/lib/utils"

/** `need` is the permission that shows it. Without one, only the organizer sees it. */
const LINKS: { to: string; label: string; short?: string; icon: typeof Ban; need?: Permission }[] = [
  { to: "", label: "Overview", icon: LayoutGrid, need: "view" },
  { to: "/declined", label: "Declined", icon: Ban, need: "view" },
  { to: "/table", label: "Full table", short: "Table", icon: Table2, need: "view" },
  { to: "/materials", label: "Materials", icon: NotebookPen, need: "materials" },
  { to: "/people", label: "People", icon: Users },
  { to: "/terms", label: "Terms", icon: CalendarDays },
]

export function Nav({ role, can, bar, declined }: { role: Role; can: Permission[]; bar?: boolean; declined: number }) {
  const path = usePathname()
  const base = `/${role}`
  return (
    <nav aria-label="Sections" className={bar ? "flex justify-around" : "grid gap-1"}>
      {LINKS.filter((l) => (l.need ? can.includes(l.need) : role === "organizer")).map((l) => {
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
