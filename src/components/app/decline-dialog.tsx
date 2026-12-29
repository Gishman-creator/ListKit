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

/** Decline all or some of one material, for one child or several, or only decline its price and type the new one. */
export function DeclineDialog(props: Props) {
  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent><Form {...props} /></DialogContent>
    </Dialog>
  )
}

function Form({ title, rows, onClose, onSave }: Props) {
  const [no, setNo] = useState<Record<string, number>>(() => Object.fromEntries(rows.map(({ item }) => [item.id, item.no])))
  /** The new price, for those whose price is declined. */
  const [price, setPrice] = useState<Record<string, string>>({})
  const costs = (i: Item) => (price[i.id] ? toPrice(price[i.id]) : i.price)
  const of = (i: Item) => Math.min(no[i.id] ?? i.no, i.qty)
  const changes = rows.filter(({ item }) => of(item) !== item.no || costs(item) !== item.price).map(({ item }) => ({ id: item.id, no: of(item), ...(costs(item) === item.price ? {} : { price: costs(item) }) }))
  const single = rows.length === 1 && rows[0].item.qty === 1
  const all = rows.every(({ item }) => of(item) === item.qty)
  const left = rows.reduce((s, { item }) => s + (item.qty - of(item)) * costs(item), 0)
  return (
    <form className="flex min-h-0 flex-col" onSubmit={(e) => { e.preventDefault(); onSave(changes); onClose() }}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Decline the material, or only its price.</DialogDescription>
      </DialogHeader>
      <DialogBody className="gap-0 py-2">
        {rows.map(({ item, name }) => (
          <div key={item.id} className="grid gap-3 border-b py-3 last:border-0">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className={cn("text-sm text-muted-foreground", of(item) === item.qty && "text-destructive line-through")}>{item.qty} × {money(costs(item))}</p>
              <PriceNote item={item} />
            </div>
            {!single && <div className="flex items-center gap-1" role="group" aria-label={`Declined for ${name}`}>
              <IconButton type="button" size="icon" variant="outline" label="Decline one less" disabled={of(item) === 0} onClick={() => setNo({ ...no, [item.id]: of(item) - 1 })}><Minus /></IconButton>
              <span aria-live="polite" className={cn("w-16 text-center font-bold", of(item) > 0 && "text-destructive")}>{of(item)} of {item.qty}</span>
              <IconButton type="button" size="icon" variant="outline" label="Decline one more" disabled={of(item) === item.qty} onClick={() => setNo({ ...no, [item.id]: of(item) + 1 })}><Plus /></IconButton>
            </div>}
          </div>
          {price[item.id] === undefined ? (
            <Button type="button" size="sm" variant="outline" className="justify-self-start" aria-label={rows.length > 1 ? `Decline the price for ${name}` : undefined} onClick={() => setPrice({ ...price, [item.id]: "" })}>Decline the price</Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={`new-${item.id}`}>New price for one, RWF</Label>
              <Input id={`new-${item.id}`} autoFocus inputMode="numeric" className="w-32" placeholder={money(item.price)} value={price[item.id]} onChange={(e) => setPrice({ ...price, [item.id]: e.target.value.replace(/\D/g, "").slice(0, 9) })} />
              <Button type="button" size="sm" variant="ghost" onClick={() => setPrice(Object.fromEntries(Object.entries(price).filter(([id]) => id !== item.id)))}>Keep {money(item.price)}</Button>
            </div>
          )}
          </div>
        ))}
        <Button type="button" variant="outline" className={cn("my-3 justify-self-start", !all && "border-destructive/50 text-destructive hover:bg-destructive hover:text-white")}
          onClick={() => setNo(Object.fromEntries(rows.map(({ item }) => [item.id, all ? 0 : item.qty])))}>
          {single ? (all ? "Put back" : "Decline the material") : all ? "Put all back" : "Decline all"}
        </Button>
      </DialogBody>
      <DialogFooter className="justify-between">
        <p aria-live="polite"><b className="text-lg">{money(left)} RWF</b> <span className="text-muted-foreground">to buy</span></p>
        <Button type="submit" disabled={!changes.length}>Save</Button>
      </DialogFooter>
    </form>
  )
}
