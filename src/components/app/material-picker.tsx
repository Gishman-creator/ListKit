"use client"
import { Check, Minus, Plus, Search } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useRun } from "@/hooks"
import {
  CATEGORIES, CATEGORY_KEYS, isPersonal, matches, money, nameOf, otherNameOf, plural,
  type Category, type Child, type Item, type Lang, type Material, type OwnPrice, type Pick, type Result,
} from "@/lib/types"
import { cn } from "@/lib/utils"
import { MaterialDialog } from "./material-dialog"

type Props = {
  lang: Lang
  materials: Material[]
  items: Item[]
  prices: OwnPrice[]
  /** The list being filled in. */
  child: { id: string; name: string }
  /** Lets one choice go to several lists at once. */
  everyone?: Child[]
  onAdd: (picks: Pick[], childIds: string[]) => Promise<Result>
}
type Draft = Record<string, { qty: number; price: string }>

/** The price to offer: for a fee, what this child paid last. Otherwise, or failing that, the material's recommended price. */
export function suggestedPrice(prices: OwnPrice[], m: Material, childId: string) {
  const own = isPersonal(m.category) ? prices.find((p) => p.materialId === m.id && p.childId === childId) : undefined
  if (own) return { price: own.price, from: "last time" }
  return m.price ? { price: m.price, from: m.priceBy ?? "the materials list" } : undefined
}
export const toPrice = (s: string) => Math.min(100_000_000, Number(s.replace(/\D/g, "")) || 0)

export function MaterialPicker(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="lg" className="bg-highlight text-foreground hover:bg-highlight/85" />}>
        <Plus aria-hidden /> Add materials
      </SheetTrigger>
      <SheetContent className="w-full! gap-0 text-base sm:max-w-xl!">
        <Body {...props} close={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

function Body({ lang, materials, items, prices, child, everyone, onAdd, close }: Props & { close: () => void }) {
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<Category | null>(null)
  const [draft, setDraft] = useState<Draft>({})
  const [kids, setKids] = useState([child.id])
  const [made, setMade] = useState<Material[]>([])
  const [creating, setCreating] = useState(false)
  const [pending, run] = useRun()

  const list = useMemo(() => {
    const known = new Set(materials.map((m) => m.id))
    return [...materials.filter((m) => !m.removed), ...made.filter((m) => !known.has(m.id))]
  }, [materials, made])
  // a fee belongs to one child, so none is offered when adding for several
  const tipFor = (m: Material) => suggestedPrice(prices, m, kids.length === 1 ? kids[0] : "")
  const has = (kid: string, id: string) => items.some((i) => i.childId === kid && i.materialId === id)
  const shown = list.filter((m) => (!cat || m.category === cat) && matches(m, q))
  const chosen = Object.entries(draft)
  const sum = chosen.reduce((s, [id, d]) => s + d.qty * toPrice(d.price) * kids.filter((k) => !has(k, id)).length, 0)

  const toggle = (m: Material) =>
    setDraft((d) => {
      const { [m.id]: old, ...rest } = d
      if (old) return rest
      return { ...d, [m.id]: { qty: 1, price: String(tipFor(m)?.price ?? "") } }
    })
  const edit = (id: string, change: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [id]: { ...d[id], ...change } }))

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        const picks = chosen.map(([materialId, d]) => ({ materialId, qty: d.qty, price: toPrice(d.price) }))
        run(() => onAdd(picks, kids), () => {
          toast.success(`${plural(picks.length, "material")} added`)
          close()
        })
      }}
    >
      <SheetHeader>
        <SheetTitle>Add materials</SheetTitle>
        <SheetDescription>{everyone ? `Tap who needs them, then the materials.${everyone.some((k) => k.shared) ? " What goes on All is bought once, for everyone." : ""}` : "Tap everything you need. Change any price that’s different for you."}</SheetDescription>
      </SheetHeader>
      <div className="grid gap-3 border-b px-4 py-3">
        {everyone && (
          <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="For">
            {everyone.map((k) => (
              <Button key={k.id} type="button" size="sm" variant={kids.includes(k.id) ? "default" : "outline"} aria-pressed={kids.includes(k.id)}
                onClick={() => setKids((s) => (s.includes(k.id) ? s.filter((x) => x !== k.id) : [...s, k.id]))}>
                {k.name}
              </Button>
            ))}
          </div>
        )}
        <div className="relative">
          <Search className="absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden />
          <Input type="search" className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search materials"
            placeholder={lang === "rw" ? "Inkweto, ikayi, isabune" : "Shoes, notebook, soap"} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
        </div>
        <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Group">
          <Button type="button" size="sm" variant={cat ? "outline" : "secondary"} aria-pressed={!cat} onClick={() => setCat(null)}>
            {lang === "rw" ? "Byose" : "Everything"}
          </Button>
          {CATEGORY_KEYS.map((c) => (
            <Button key={c} type="button" size="sm" variant={cat === c ? "secondary" : "outline"} aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>
              {CATEGORIES[c][lang]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-6">
        {CATEGORY_KEYS.map((c) => {
          const group = shown.filter((m) => m.category === c)
          return group.length ? (
            <section key={c}>
              <h3 className="pt-5 pb-1 font-bold text-leaf">{CATEGORIES[c][lang]}</h3>
              <ul>
                {group.map((m) => {
                  const d = draft[m.id]
                  const already = kids.length > 0 && kids.every((k) => has(k, m.id))
                  const tip = tipFor(m)
                  return (
                    <li key={m.id} id={`pick-${m.id}`} className={cn("border-b last:border-0", d && "-mx-2 my-1 rounded-lg border-0 bg-secondary px-2")}>
                      <button type="button" disabled={already && !d} aria-pressed={!!d} onClick={() => toggle(m)}
                        className="flex min-h-14 w-full items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-55">
                        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md border-2", d || already ? "border-primary bg-primary text-white" : "border-input")}>
                          {(d || already) && <Check className="size-4" strokeWidth={3} aria-hidden />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug font-semibold">{nameOf(m, lang)}</span>
                          <span className="block text-sm leading-snug text-muted-foreground">{already ? "Already on the list" : otherNameOf(m, lang)}</span>
                        </span>
                        {tip && !d && <span className="text-sm text-muted-foreground">{money(tip.price)}</span>}
                      </button>
                      {d && (
                        <div className="flex flex-wrap items-end gap-3 pb-3 pl-9">
                          <div>
                            <label htmlFor={`q-${m.id}`} className="text-sm">How many</label>
                            <div className="flex items-center">
                              <IconButton type="button" variant="outline" size="icon" className="rounded-r-none" label="One less" disabled={d.qty <= 1} onClick={() => edit(m.id, { qty: d.qty - 1 })}><Minus /></IconButton>
                              <Input id={`q-${m.id}`} inputMode="numeric" className="w-14 rounded-none border-x-0 bg-background text-center" value={d.qty || ""}
                                onChange={(e) => edit(m.id, { qty: Math.min(9999, Number(e.target.value.replace(/\D/g, ""))) })} onBlur={() => d.qty || edit(m.id, { qty: 1 })} />
                              <IconButton type="button" variant="outline" size="icon" className="rounded-l-none" label="One more" onClick={() => edit(m.id, { qty: d.qty + 1 })}><Plus /></IconButton>
                            </div>
                          </div>
                          <div className="w-32 flex-1">
                            <label htmlFor={`p-${m.id}`} className="text-sm">Price for one</label>
                            <Input id={`p-${m.id}`} inputMode="numeric" className="bg-background" placeholder="RWF" value={d.price} onChange={(e) => edit(m.id, { price: e.target.value.replace(/\D/g, "") })} />
                          </div>
                          {tip && (
                            <p className="w-full text-sm">
                              {toPrice(d.price) === tip.price ? (
                                <span className="rounded bg-highlight px-1.5 py-0.5">Price from {tip.from}. Change it if yours is different.</span>
                              ) : (
                                <button type="button" className="min-h-9 font-semibold text-primary underline underline-offset-4" onClick={() => edit(m.id, { price: String(tip.price) })}>Use {money(tip.price)} from {tip.from}</button>
                              )}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null
        })}
        <div className="mt-6 grid justify-items-start gap-2 bg-muted p-4 notch">
          <p>{shown.length ? "Can’t find it?" : "Nothing on the list matches that."}</p>
          <Button type="button" variant="outline" onClick={() => setCreating(true)}><Plus aria-hidden /> {q.trim() ? `Create “${q.trim()}”` : "Create a new material"}</Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div aria-live="polite">
          <p className="text-xl leading-tight wide">{money(sum)} RWF</p>
          <p className="text-sm text-muted-foreground">{chosen.length ? `${plural(chosen.length, "material")} chosen` : "Nothing chosen yet"}</p>
        </div>
        <Button type="submit" size="lg" disabled={pending || !chosen.length || !kids.length}>{pending ? "Adding" : "Add to list"}</Button>
      </div>
      <MaterialDialog open={creating} onOpenChange={setCreating} lang={lang} start={q.trim()}
        onCreated={(m) => {
          setMade((s) => [...s, m])
          setQ("")
          setCat(null)
          if (kids.every((k) => has(k, m.id))) return void toast.info("That one is already on the list.")
          setDraft((d) => ({ ...d, [m.id]: d[m.id] ?? { qty: 1, price: String(tipFor(m)?.price ?? "") } }))
          setTimeout(() => document.getElementById(`pick-${m.id}`)?.scrollIntoView({ block: "center" }), 250)
        }} />
    </form>
  )
}
