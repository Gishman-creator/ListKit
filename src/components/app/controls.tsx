"use client"
import { CalendarDays, Eye, Lock, LockOpen, LogOut, Settings, UserRound } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useTransition } from "react"
import { toast } from "sonner"
import { leave, setLang, setLocked, setTerm } from "@/app/actions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { IconButton } from "@/components/ui/icon-button"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { canEdit, ROLE_INFO, type Lang, type PersonRole, type Term } from "@/lib/types"
import { Confirm } from "./confirm"

/** Which language material names are shown in. */
export function LangToggle({ lang }: { lang: Lang }) {
  const [pending, start] = useTransition()
  return (
    <ToggleGroup
      aria-label="Language for material names"
      value={[lang]}
      disabled={pending}
      onValueChange={(v) => v[0] && start(() => setLang(v[0] as Lang))}
      spacing={0}
      className="h-10 shrink-0 rounded-lg bg-muted p-1"
    >
      {(["rw", "en"] as const).map((l) => (
        <ToggleGroupItem key={l} value={l} aria-label={l === "rw" ? "Kinyarwanda" : "English"}
          className="h-8 rounded-md! px-2.5! text-sm font-semibold hover:bg-background aria-pressed:bg-background aria-pressed:shadow-sm sm:px-3!">
          <span className="sm:hidden">{l === "rw" ? "RW" : "EN"}</span>
          <span className="hidden sm:inline">{l === "rw" ? "Kinyarwanda" : "English"}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function TermSelect({ terms, term }: { terms: Term[]; term: Term | null }) {
  const [pending, start] = useTransition()
  if (!term) return null
  const now = terms.filter((t) => t.open), past = terms.filter((t) => !t.open)
  return (
    <Select value={term.id} disabled={pending} items={terms.map((t) => ({ value: t.id, label: t.name }))}
      onValueChange={(id) => id && start(() => setTerm(id))}>
      <SelectTrigger size="sm" aria-label="Term" className="max-w-44 min-w-0 rounded-lg! border-border font-semibold sm:max-w-64">
        <CalendarDays className="hidden text-leaf sm:block" aria-hidden />
        <SelectValue className="block! min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="min-w-56">
        {[["Current term", now], ["Past terms, view only", past]].map(([label, list]) =>
          (list as Term[]).length ? (
            <SelectGroup key={label as string}>
              <SelectLabel>{label as string}</SelectLabel>
              {(list as Term[]).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
            </SelectGroup>
          ) : null
        )}
      </SelectContent>
    </Select>
  )
}

/** Who is signed in, their settings, and the way out. */
export function AccountMenu({ name, role }: { name: string; role: PersonRole }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<IconButton label="Your account" variant="outline" className="size-10" />}><UserRound /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel><span className="block text-base font-bold text-foreground">{name}</span><span className="text-sm">{ROLE_INFO[role].label}</span></DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="py-2.5 text-base" render={<Link href="/settings" />}><Settings aria-hidden /> Settings</DropdownMenuItem>
        <DropdownMenuItem className="py-2.5 text-base" onClick={() => void leave()}><LogOut aria-hidden /> Leave</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Father's switch: stops everyone from adding or changing materials while he reviews. */
export function LockLists({ term, className }: { term: Term; className?: string }) {
  if (!term.open) return null
  return term.locked ? (
    <Confirm title="Unlock the lists?" text="Everyone can add and change their materials again. What you declined stays declined." action="Unlock lists" run={() => setLocked(term.id, false)}
      after={() => toast.success("The lists are unlocked")} trigger={<Button className={className}><LockOpen aria-hidden /> Unlock lists</Button>} />
  ) : (
    <Confirm title="Lock the lists?" text="Nobody can add, change or remove materials until you unlock them. You can still decline." action="Lock lists" run={() => setLocked(term.id, true)}
      after={() => toast.success("The lists are locked")} trigger={<Button className={className}><Lock aria-hidden /> Lock lists</Button>} />
  )
}

/** Says why nothing can be changed: the term is over, or Father has locked the lists. */
export function TermNotice({ terms, term, role }: { terms: Term[]; term: Term | null; role: PersonRole }) {
  const [pending, start] = useTransition()
  if (!term || canEdit(term)) return null
  const now = terms.find((t) => t.open)
  const Icon = term.open ? Lock : Eye
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-highlight py-2 pr-2 pl-4">
      <p className="flex min-h-9 items-center gap-2 font-semibold">
        <Icon className="size-5 shrink-0" aria-hidden />
        {!term.open ? `${term.name} is a past term. You can look, but not change it.`
          : role === "father" ? "The lists are locked. Nobody can add or change materials while you review."
          : "The lists are locked for review. Nobody can add or change materials now."}
      </p>
      {!term.open && now && <Button size="sm" disabled={pending} onClick={() => start(() => setTerm(now.id))}>Go to {now.name}</Button>}
    </div>
  )
}

/** Picks up what the rest of the family changed: every 20 seconds, and on coming back to the page. */
export function KeepFresh() {
  const router = useRouter()
  useEffect(() => {
    const go = () => document.visibilityState === "visible" && router.refresh()
    const t = setInterval(go, 20_000)
    document.addEventListener("visibilitychange", go)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", go)
    }
  }, [router])
  return null
}
