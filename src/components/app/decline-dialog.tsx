"use client"
import { Minus, Plus } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { IconButton } from "@/components/ui/icon-button"
import { money, type Decline, type Item } from "@/lib/types"
import { cn } from "@/lib/utils"

type Props = { title: string; rows: { item: Item; name: string }[]; onClose: () => void; onSave: (changes: Decline[]) => void }

/** Decline all, or only some, of one material: 1 pair of shoes out of 2, for one child or several. */
export function DeclineDialog(props: Props) {
  return (
    <Dialog open onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent><Form {...props} /></DialogContent>
    </Dialog>
  )
}

function Form({ title, rows, onClose, onSave }: Props) {
  const [no, setNo] = useState<Record<string, number>>(() => Object.fromEntries(rows.map(({ item }) => [item.id, item.no])))
  const of = (i: Item) => Math.min(no[i.id] ?? i.no, i.qty)
  const changes = rows.filter(({ item }) => of(item) !== item.no).map(({ item }) => ({ id: item.id, no: of(item) }))
  const all = rows.every(({ item }) => of(item) === item.qty)
  const left = rows.reduce((s, { item }) => s + (item.qty - of(item)) * item.price, 0)
  return (
    <form className="flex min-h-0 flex-col" onSubmit={(e) => { e.preventDefault(); onSave(changes); onClose() }}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Choose how many to decline.</DialogDescription>
      </DialogHeader>
      <DialogBody className="gap-0 py-2">
        {rows.map(({ item, name }) => (
          <div key={item.id} className="flex items-center gap-3 border-b py-3 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className="text-sm text-muted-foreground">{item.qty} × {money(item.price)}</p>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label={`Declined for ${name}`}>
              <IconButton type="button" size="icon" variant="outline" label="Decline one less" disabled={of(item) === 0} onClick={() => setNo({ ...no, [item.id]: of(item) - 1 })}><Minus /></IconButton>
              <span aria-live="polite" className={cn("w-16 text-center font-bold", of(item) > 0 && "text-destructive")}>{of(item)} of {item.qty}</span>
              <IconButton type="button" size="icon" variant="outline" label="Decline one more" disabled={of(item) === item.qty} onClick={() => setNo({ ...no, [item.id]: of(item) + 1 })}><Plus /></IconButton>
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" className={cn("my-3 justify-self-start", !all && "border-destructive/50 text-destructive hover:bg-destructive hover:text-white")}
          onClick={() => setNo(Object.fromEntries(rows.map(({ item }) => [item.id, all ? 0 : item.qty])))}>
          {all ? "Put all back" : "Decline all"}
        </Button>
      </DialogBody>
      <DialogFooter className="justify-between">
        <p aria-live="polite"><b className="text-lg">{money(left)} RWF</b> <span className="text-muted-foreground">to buy</span></p>
        <Button type="submit" disabled={!changes.length}>Save</Button>
      </DialogFooter>
    </form>
  )
}
