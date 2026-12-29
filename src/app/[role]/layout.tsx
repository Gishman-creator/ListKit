import { Settings } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { AccountMenu, KeepFresh, LangToggle, TermSelect } from "@/components/app/controls"
import { InstallBar } from "@/components/app/install"
import { Nav } from "@/components/app/nav"
import { SetupNotice } from "@/components/app/setup-notice"
import { Button } from "@/components/ui/button"
import { Logo, Mark, Version } from "@/components/logo"
import { leave } from "@/app/actions"
import { getLang, getTerms, inTerm } from "@/lib/data"
import { enter } from "@/lib/session"
import { isConfigured, one } from "@/lib/db"
import { ROLE_INFO, ROLES, type Role } from "@/lib/types"

export default async function RoleLayout({ children, params }: LayoutProps<"/[role]">) {
  const role = (await params).role as Role
  if (!ROLES.includes(role)) notFound()
  if (!isConfigured()) return <SetupNotice />
  const me = await enter(role, null), sees = me.can.includes("view")
  const [lang, { terms, term }] = await Promise.all([getLang(), getTerms()])
  const no = sees ? Number(
    (await one(`SELECT count(*) n FROM items i JOIN children c ON c.id = i.child_id AND ${inTerm("i.term_id")} WHERE i.term_id = ? AND declined_qty > 0`, [term?.id ?? null]))?.n ?? 0
  ) : 0
  return (
    <div className="flex-1 lg:pl-60">
      <KeepFresh />
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col gap-8 bg-primary p-4 text-white lg:flex">
        <Link href="/" className="flex items-baseline gap-2 px-2 pt-2"><Logo tone="light" /><Version className="text-white/80" /></Link>
        <Nav role={role} can={me.can} declined={no} />
        <div className="mt-auto grid gap-2">
          <Link href="/settings" className="flex h-11 items-center gap-3 rounded-lg px-3 font-semibold text-white/80 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-highlight"><Settings className="size-5" aria-hidden /> Settings</Link>
          <form action={leave} className="flex items-center justify-between gap-2 rounded-lg bg-white/12 py-2 pr-2 pl-3">
            <span className="min-w-0 leading-tight"><b className="block truncate">{me.name}</b><span className="text-sm text-white/80">{ROLE_INFO[role].label}</span></span>
            <Button type="submit" size="sm" variant="ghost" className="hover:bg-white/15 hover:text-white">Leave</Button>
          </form>
        </div>
      </aside>
      <InstallBar />
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 sm:px-8">
          <Link href="/" className="mr-1 lg:hidden" aria-label="ListKit"><Mark /></Link>
          {sees && <TermSelect terms={terms} term={term} />}
          <div className="ml-auto flex items-center gap-2">
            <LangToggle lang={lang} />
            <div className="lg:hidden"><AccountMenu name={me.name} role={role} /></div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-44 sm:px-8 lg:pb-28">{children}</main>
      <div className={sees ? "fixed inset-x-0 bottom-0 z-20 border-t bg-background px-1 pb-[env(safe-area-inset-bottom)] lg:hidden" : "hidden"}>
        <Nav role={role} can={me.can} bar declined={no} />
      </div>
    </div>
  )
}
