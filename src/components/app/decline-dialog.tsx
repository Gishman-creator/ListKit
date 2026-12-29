"use client"
import { Minus, Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { money, type Decline, type Item } from "@/lib/types"
import { cn } from "@/lib/utils"
import { toPrice } from "./material-picker"
import { PriceNote } from "./price-note"

type Props = { title: string; rows: { item: Item; name: string }[]; onClose: () => void; onSave: (changes: Decline[]) => void }

/** One material, for one child or several: its price, ready to be changed. Saving without changing anything declines it, or puts it back, unless there is a quantity to choose. */
export function DeclineDialog(props: Props) {
  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent><Form {...props} /></DialogContent>
    </Dialog>
  )
}

function Form({ title, rows, onClose, onSave }: Props) {
  /** How many are declined, for those where that was chosen here. */
  const [no, setNo] = useState<Record<string, number>>({})
  const [price, setPrice] = useState<Record<string, string>>(() => Object.fromEntries(rows.map(({ item }) => [item.id, String(item.price || "")])))
  /** Left empty, the price stays as it was. */
  const costs = (i: Item) => (price[i.id] ? toPrice(price[i.id]) : i.price)
  const of = (i: Item) => Math.min(no[i.id] ?? i.no, i.qty)
  const changes = rows.filter(({ item }) => of(item) !== item.no || costs(item) !== item.price).map(({ item }) => ({ id: item.id, no: of(item), ...(costs(item) === item.price ? {} : { price: costs(item) }) }))
  const all = rows.every(({ item }) => item.no === item.qty)
  const choose = rows.some(({ item }) => item.qty > 1)
  const untouched = !choose && !changes.length
  const flipped = rows.filter(({ item }) => all || item.no < item.qty).map(({ item }) => ({ id: item.id, no: all ? 0 : item.qty }))
  /** What Save will leave declined, so the window never shows something else than what happens. */
  const planned = (i: Item) => (untouched ? (all ? 0 : i.qty) : of(i))
  const step = (i: Item, by: number) => setNo({ ...no, [i.id]: of(i) + by })
  const type = (i: Item, el: HTMLInputElement) => {
    const after = el.value.slice(el.selectionStart ?? el.value.length).replace(/\D/g, "").length
    setPrice({ ...price, [i.id]: el.value.replace(/\D/g, "").slice(0, 9) })
    // the commas move while typing, so put the cursor back where it was
    requestAnimationFrame(() => {
      let at = el.value.length
      for (let n = after; at > 0 && n > 0; at--) if (/\d/.test(el.value[at - 1])) n--
      el.setSelectionRange(at, at)
    })
  }
  const sum = (count: (i: Item) => number) => money(rows.reduce((s, { item }) => s + count(item) * costs(item), 0))
  return (
    <form className="flex min-h-0 flex-col" onSubmit={(e) => { e.preventDefault(); const now = untouched ? flipped : changes; if (now.length) onSave(now); onClose() }}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Type a new price, or {choose ? "choose how many to decline" : all ? "just save to put it back" : "just save to decline it"}.</DialogDescription>
      </DialogHeader>
      <DialogBody className="gap-0 py-2">
        {rows.map(({ item, name }) => {
          const no = planned(item), diff = costs(item) - item.price, several = rows.length > 1
          return (
            <section key={item.id} className="grid gap-3 border-b py-4 last:border-0">
              {several && (
                <h3 className="flex items-baseline justify-between gap-3 font-semibold">
                  {name} {no === item.qty ? <span className="text-sm text-destructive">{item.no === item.qty ? "Declined" : "Will be declined"}</span> : <span className="text-sm text-muted-foreground">{money((item.qty - no) * costs(item))} to buy</span>}
                </h3>
              )}
              <PriceNote item={item} />
              <div className="grid gap-1.5">
                <Label htmlFor={`price-${item.id}`}>{item.qty > 1 ? "Price for one" : "Price"}</Label>
                <div className="relative">
                  <Input id={`price-${item.id}`} aria-label={several ? `Price for ${name}, RWF` : undefined} inputMode="numeric" autoComplete="off" className="h-14 pr-16 text-2xl font-bold md:text-2xl"
                    placeholder={item.price ? money(item.price) : "0"} value={price[item.id] && money(Number(price[item.id]))} onChange={(e) => type(item, e.target)} />
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted-foreground">RWF</span>
                </div>
                {diff !== 0 && item.price > 0 && (
                  <p aria-live="polite" className="flex items-center justify-between gap-3 text-sm">
                    <span><span className="rounded bg-highlight px-1.5">was <s>{money(item.price)}</s></span> {money(Math.abs(diff))} {diff < 0 ? "less" : "more"}</span>
                    <Button type="button" size="sm" variant="ghost" aria-label={`Keep the price ${money(item.price)}${several ? ` for ${name}` : ""}`} onClick={() => setPrice({ ...price, [item.id]: String(item.price) })}>Keep old price</Button>
                  </p>
                )}
              </div>
              {item.qty > 1 && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-secondary py-2 pr-2 pl-4" role="group" aria-label={`Declined for ${name}`}>
                  <p className="leading-tight font-semibold">Decline <span className="block text-sm font-normal text-muted-foreground">out of {item.qty}</span></p>
                  <div className="flex items-center gap-1">
                    <IconButton type="button" size="icon" variant="outline" label="Decline one less" disabled={no === 0} onClick={() => step(item, -1)}><Minus /></IconButton>
                    <span aria-live="polite" className={cn("min-w-12 text-center text-xl font-bold", no > 0 && "text-destructive")}>{no}</span>
                    <IconButton type="button" size="icon" variant="outline" label="Decline one more" disabled={no === item.qty} onClick={() => step(item, 1)}><Plus /></IconButton>
                  </div>
                </div>
              )}
            </section>
          )
        })}
      </DialogBody>
      <DialogFooter className="justify-between">
        <p aria-live="polite">
          {untouched && <span className="text-muted-foreground">{all ? "Puts back " : "Declines "}</span>}
          <b className="text-lg">{untouched ? sum((i) => (all ? i.qty : i.qty - i.no)) : sum((i) => i.qty - of(i))} RWF</b>
          {!untouched && <span className="text-muted-foreground"> to buy</span>}
        </p>
        <Button type="submit" disabled={!untouched && !changes.length}>Save</Button>
      </DialogFooter>
    </form>
  )
}
