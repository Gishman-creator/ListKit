"use client"
import { Ban, Pencil, Undo2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { myRemoveItem, myUpdateItem, removeItem, setDeclines, updateItem } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRun } from "@/hooks"
import {
  CATEGORIES, CATEGORY_KEYS, declinedOf, kept, money, nameOf, otherNameOf, plural, totalOf,
  type Child, type Decline, type Item, type Lang, type Material, type OwnPrice, type Part,
} from "@/lib/types"
import { cn } from "@/lib/utils"
import { DeclineDialog } from "./decline-dialog"
import { suggestedPrice, toPrice } from "./material-picker"
import { PriceNote } from "./price-note"

type Props = {
  /** The lists that can be changed here, by who they belong to. Leave it out when nothing can be. */
  edit?: string[]
  /** Shows the ways to decline, and lets something declined be changed. */
  decline?: boolean
  /** Someone's own list, which has its own rules on the server. */
  own?: boolean
  lang: Lang
  items: Item[]
  materials: Material[]
  prices: OwnPrice[]
  /** Leave out what was declined, or show only that. */
  only?: "kept" | "declined"
  /** Group by person instead of by the kind of material. */
  people?: Child[]
}

/** Every list in ListKit. What can be done with it depends on `edit` and `decline`. */
export function ItemList({ edit = [], decline = false, own = false, lang, items, materials, prices, only, people }: Props) {
  const [picked, setPicked] = useState<string[]>([])
  const [editing, setEditing] = useState<Item | null>(null)
  const [declining, setDeclining] = useState<Item | null>(null)
  const [pending, run] = useRun()
  const byId = new Map(materials.map((m) => [m.id, m]))
  const parts = [...(only === "declined" ? [] : kept(items)), ...(only === "kept" ? [] : declinedOf(items))]
  // an item declined in part shows twice, so the selection needs to know which half was ticked
  const keyOf = (i: Part) => `${i.id}/${i.declined ? "no" : "yes"}`
  const sel = picked.filter((k) => parts.some((i) => keyOf(i) === k)) // drops anything that has moved away since
  const selected = parts.filter((i) => sel.includes(keyOf(i))), selKept = selected.filter((i) => !i.declined), selDeclined = selected.filter((i) => i.declined)
  const shown = (
    people?.map((c) => ({ title: c.name, items: parts.filter((i) => i.childId === c.id) })) ?? [
      ...CATEGORY_KEYS.map((c) => ({ title: CATEGORIES[c][lang] as string, items: parts.filter((i) => !i.declined && byId.get(i.materialId)?.category === c) })),
      { title: "Declined", items: parts.filter((i) => i.declined) },
    ]
  ).filter((g) => g.items.length)

  const save = (changes: Decline[], did: string) => {
    const before = changes.map((c) => { const i = items.find((x) => x.id === c.id); return { id: c.id, no: i?.no ?? 0, ...(c.price === undefined ? {} : { price: i?.price ?? 0 }) } })
    run(() => setDeclines(changes), () => {
      setPicked([])
      toast(`${plural(changes.length, "material")} ${did}`, { action: { label: "Undo", onClick: () => run(() => setDeclines(before)) } })
    })
  }
  const mark = (some: Part[], declined: boolean) => save(some.map((i) => ({ id: i.id, no: declined ? i.qty : 0 })), declined ? "declined" : "put back")
  const flip = (ids: string[], on: boolean) => setPicked(on ? [...new Set([...sel, ...ids])] : sel.filter((x) => !ids.includes(x)))

  return (
    <>
      <div className="grid gap-7">
        {shown.map((g) => {
          const ids = g.items.map(keyOf)
          const on = ids.filter((id) => sel.includes(id)).length
          return (
            <section key={g.title}>
              <header className="flex min-h-11 items-center gap-3 border-b-2 border-foreground pb-1">
                {decline && <Checkbox aria-label={`Select all in ${g.title}`} checked={on === ids.length} indeterminate={on > 0 && on < ids.length} onCheckedChange={(v) => flip(ids, v)} />}
                <h3 className="flex-1 text-lg wide">{g.title}</h3>
                <span className="font-bold">{money(totalOf(g.items))}</span>
              </header>
              <ul>
                {g.items.map((i) => {
                  const m = byId.get(i.materialId)
                  if (!m) return null
                  const name = nameOf(m, lang), changes = edit.includes(i.childId) && (decline || !i.no)
                  return (
                    <li key={keyOf(i)} className={cn("flex items-center gap-3 border-b py-2.5", sel.includes(keyOf(i)) && "bg-secondary")}>
                      {decline && <Checkbox aria-label={`Select ${name}`} checked={sel.includes(keyOf(i))} onCheckedChange={(v) => flip([keyOf(i)], v)} />}
                      <Row className="min-w-0 flex-1" name={name} onPress={decline ? () => setDeclining(i) : undefined}>
                        <p className={cn("leading-snug font-semibold", i.declined && "text-muted-foreground line-through decoration-destructive decoration-1")}>{name}</p>
                        <p className="text-sm text-muted-foreground">
                          {i.price ? `${i.count < i.qty ? `${i.count} of ${i.qty}` : i.count} × ${money(i.price)}` : <span className="font-semibold text-destructive">{i.count} needed, no price yet</span>}
                          <span className="hidden sm:inline">{otherNameOf(m, lang) && `, ${otherNameOf(m, lang)}`}</span>
                        </p>
                        <PriceNote item={i} />
                      </Row>
                      <span className={cn("font-bold", i.declined && "text-muted-foreground line-through")}>{money(i.count * i.price)}</span>
                      {/* with the pencil beside it, a phone only has room for the icon */}
                      {decline && (i.declined ? (
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => mark([i], false)}><Undo2 aria-hidden /> <span className={cn(changes && "sr-only sm:not-sr-only")}>Put back</span></Button>
                      ) : (
                        <Button size="sm" variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive hover:text-white" disabled={pending} onClick={() => (i.qty > 1 ? setDeclining(i) : mark([i], true))}>
                          {changes && <Ban className="sm:hidden" aria-hidden />}<span className={cn(changes && "sr-only sm:not-sr-only")}>Decline</span>
                        </Button>
                      ))}
                      {changes && <IconButton label={`Edit ${name}`} className="-mr-2" onClick={() => setEditing(i)}><Pencil /></IconButton>}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      {decline && sel.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-30 bg-foreground text-background lg:bottom-0 lg:left-60">
          <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3 sm:px-8">
            <p className="flex-1 leading-tight" aria-live="polite">
              <b>{sel.length} selected</b>
              <span className="block text-sm">{money(totalOf(selected))} RWF</span>
            </p>
            <Button variant="ghost" className="hover:bg-white/15 hover:text-white" onClick={() => setPicked([])}>Clear</Button>
            {selDeclined.length > 0 && (
              <Button className="bg-highlight text-foreground hover:bg-highlight/85" disabled={pending} onClick={() => mark(selDeclined, false)}>Put back</Button>
            )}
            {selKept.length > 0 && (
              <Button variant="destructive" disabled={pending} onClick={() => mark(selKept, true)}>Decline</Button>
            )}
          </div>
        </div>
      )}

      {declining && byId.get(declining.materialId) && (
        <DeclineDialog key={declining.id} title={nameOf(byId.get(declining.materialId)!, lang)} rows={[{ item: declining, name: "Asked for" }]}
          onClose={() => setDeclining(null)} onSave={(c) => save(c, c[0].price !== undefined ? "changed" : c[0].no > declining.no ? "declined" : "put back")} />
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          {editing && byId.get(editing.materialId) && (
            <EditForm key={editing.id} item={editing} material={byId.get(editing.materialId)!} lang={lang} mine={own}
              tip={suggestedPrice(prices, byId.get(editing.materialId)!, editing.childId)} close={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The name and price of an item. For someone who may decline, pressing it opens the ways to. */
function Row({ name, onPress, className, children }: { name: string; onPress?: () => void; className: string; children: React.ReactNode }) {
  return onPress ? (
    <div role="button" tabIndex={0} aria-label={`Review ${name}`} className={cn(className, "cursor-pointer rounded-md outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring")} onClick={onPress}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPress() } }}>{children}</div>
  ) : <div className={className}>{children}</div>
}

function EditForm({ item, material, lang, mine, tip, close }: { item: Item; material: Material; lang: Lang; mine: boolean; tip: ReturnType<typeof suggestedPrice>; close: () => void }) {
  const [qty, setQty] = useState(String(item.qty))
  const [price, setPrice] = useState(String(item.price || ""))
  const [pending, run] = useRun()
  const n = Number(qty) || 0
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => (mine ? myUpdateItem : updateItem)(item.id, n, toPrice(price)), close)
      }}
    >
      <DialogHeader>
        <DialogTitle>{nameOf(material, lang)}</DialogTitle>
        <DialogDescription>Total: {money(n * toPrice(price))} RWF</DialogDescription>
      </DialogHeader>
      <DialogBody>
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="e-qty">How many</Label>
          <Input id="e-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="e-price">Price for one, RWF</Label>
          <Input id="e-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 9))} />
        </div>
      </div>
      {tip && tip.price !== toPrice(price) && (
        <Button type="button" variant="outline" className="justify-self-start" onClick={() => setPrice(String(tip.price))}>Use {money(tip.price)} from {tip.from}</Button>
      )}
      </DialogBody>
      <DialogFooter className="justify-between">
        <Button type="button" variant="ghost" className="text-destructive" disabled={pending} onClick={() => run(() => (mine ? myRemoveItem : removeItem)(item.id), close)}>Remove from list</Button>
        <Button type="submit" disabled={pending || n < 1}>Save</Button>
      </DialogFooter>
    </form>
  )
}
