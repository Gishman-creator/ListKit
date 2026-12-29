"use client"
import { ArrowDown, Undo2 } from "lucide-react"
import { useOptimistic, useState } from "react"
import { toast } from "sonner"
import { setDeclines } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRun } from "@/hooks"
import { columnName, type Picture, type Sheet } from "@/lib/export"
import { declinedOf, kept, money, nameOf, totalOf, type Child, type Decline, type Item, type Lang, type Material } from "@/lib/types"
import { cn } from "@/lib/utils"
import { DeclineDialog } from "./decline-dialog"
import { ExportMenu } from "./export-menu"
import { PriceNote } from "./price-note"
import { GHOST, TotalPanel } from "./total-panel"

type Props = { lang: Lang; label: string; term: string; children?: React.ReactNode; people: Child[]; materials: Material[]; items: Item[]; canDecline: boolean }

export function FamilyTable({ lang, label, term, children, people, materials, items: saved, canDecline }: Props) {
  // Totals move the moment something is declined, and go back by themselves if saving fails.
  const [items, show] = useOptimistic(saved, (now, changes: Decline[]) => now.map((i) => ({ ...i, no: changes.find((c) => c.id === i.id)?.no ?? i.no, price: changes.find((c) => c.id === i.id)?.price ?? i.price })))
  const [open, setOpen] = useState<{ title: string; ids: string[]; byChild: boolean } | null>(null)
  const [, run] = useRun()
  const child = new Map(people.map((c) => [c.id, c.name])), material = new Map(materials.map((m) => [m.id, nameOf(m, lang)]))
  const rows = materials.filter((m) => items.some((i) => i.materialId === m.id))
  const cell = (m: string, c: string) => items.find((i) => i.materialId === m && i.childId === c)
  const no = declinedOf(items), buy = kept(items)

  const save = (changes: Decline[]) => {
    const before = changes.map((c) => { const i = items.find((x) => x.id === c.id); return { id: c.id, no: i?.no ?? 0, ...(c.price === undefined ? {} : { price: i?.price ?? 0 }) } })
    const first = items.find((i) => i.id === changes[0]?.id)
    if (!first) return
    const did = changes.some((c) => c.price !== undefined) ? "price changed" : changes.every((c, n) => c.no < before[n].no) ? "put back" : changes.every((c, n) => c.no > before[n].no) ? "declined" : "changed"
    run(() => { show(changes); return setDeclines(changes) }, () => {
      toast(`${material.get(first.materialId)}${changes.length === 1 ? ` for ${child.get(first.childId)}` : ""}: ${did}`, {
        action: { label: "Undo", onClick: () => run(() => { show(before); return setDeclines(before) }) },
      })
    })
  }
  const press = (i: Item) => setOpen({ title: `${material.get(i.materialId)}, ${child.get(i.childId)}`, ids: [i.id], byChild: true })

  const bought = rows.filter((m) => buy.some((i) => i.materialId === m.id))
  /** The same layout as the family's old spreadsheet. Totals are formulas, so they keep up if a number is edited. */
  const sheets = (): Sheet[] => {
    const at = (x: number) => columnName(2 + x * 2), end = 2 + people.length * 2, last = bought.length + 1
    return [
      {
        name: "Full table", left: [1], quiet: [0, ...people.map((_, x) => 3 + x * 2)], freeze: 2, total: bought.length > 0,
        changed: new Set(bought.flatMap((m, y) => people.flatMap((c, x) => (buy.some((i) => i.materialId === m.id && i.childId === c.id && i.changed) ? [`${2 + x * 2},${y + 1}`] : [])))),
        note: buy.some((i) => i.changed) ? "Yellow: somebody changed this price." : undefined,
        rows: [
          ["#", "Description/Names", ...people.flatMap((c) => [c.name, "Qte"]), "Total"],
          ...bought.map((m, y) => [
            y + 1, nameOf(m, lang),
            ...people.flatMap((c) => { const i = buy.find((x) => x.materialId === m.id && x.childId === c.id); return i ? [i.count * i.price, i.count] : [null, null] }),
            { value: totalOf(buy.filter((i) => i.materialId === m.id)), formula: people.map((_, x) => `${at(x)}${y + 2}`).join("+") },
          ]),
          ...(bought.length ? [[
            null, "Total",
            ...people.flatMap((c, x) => [{ value: totalOf(buy.filter((i) => i.childId === c.id)), formula: `SUM(${at(x)}2:${at(x)}${last})` }, null]),
            { value: totalOf(buy), formula: `SUM(${columnName(end)}2:${columnName(end)}${last})` },
          ]] : []),
        ],
      },
      {
        name: "Declined", left: [0, 1], quiet: [2], freeze: 2, red: true, total: no.length > 0,
        rows: [
          ["Name", "Description", "Qte", "Price", "Amount"],
          ...no.map((i, y) => [child.get(i.childId) ?? "", material.get(i.materialId) ?? "", i.count, i.price, { value: i.count * i.price, formula: `C${y + 2}*D${y + 2}` }]),
          ...(no.length ? [["Total", null, null, null, { value: totalOf(no), formula: `SUM(E2:E${no.length + 1})` }]] : []),
        ],
      },
    ]
  }
  const picture = (): Picture => ({
    title: "Full table", subtitle: term, total: money(totalOf(buy)),
    tables: [
      {
        columns: [{ label: "Material" }, ...people.map((c) => ({ label: c.name, number: true })), { label: "Total", number: true }],
        rows: bought.map((m) => [
          nameOf(m, lang),
          ...people.map((c) => { const i = buy.find((x) => x.materialId === m.id && x.childId === c.id); return i ? (i.count > 1 ? `${i.count} for ${money(i.count * i.price)}` : money(i.price)) : "" }),
          money(totalOf(buy.filter((i) => i.materialId === m.id))),
        ]),
        foot: ["Total", ...people.map((c) => money(totalOf(buy.filter((i) => i.childId === c.id)))), money(totalOf(buy))],
      },
      ...(no.length ? [{
        title: "Declined",
        columns: [{ label: "Material" }, { label: "Name", number: true }, { label: "How many", number: true }, { label: "Amount", number: true }],
        rows: no.map((i) => [material.get(i.materialId) ?? "", child.get(i.childId) ?? "", String(i.count), money(i.count * i.price)]),
        foot: ["Total", "", "", money(totalOf(no))],
      }] : []),
    ],
  })
  // A leading = + - @ would run as a formula once pasted into a spreadsheet.
  const flat = (v: Sheet["rows"][number][number]) => String((typeof v === "object" ? v?.value : v) ?? "").replace(/[\t\r\n]+/g, " ").replace(/^[=+\-@]/, "'$&")
  const copy = () => navigator.clipboard.writeText(sheets()[0].rows.map((r) => r.map(flat).join("\t")).join("\n"))
    .then(() => toast.success("Copied. Paste it into a spreadsheet."), () => toast.error("The browser didn’t allow copying."))
  const tap = "rounded-md outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring"

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <TotalPanel label={label} items={items}>
        {children}
        {no.length > 0 && <Button nativeButton={false} variant="outline" className={GHOST} render={<a href="#declined" />}><ArrowDown aria-hidden /> See what’s declined</Button>}
      </TotalPanel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl wide">Full table</h1>
          <p className="mt-1 max-w-prose text-muted-foreground">
            {canDecline ? "Tap an amount to change its price or decline it, or a material to do it for several people." : "Crossed-out amounts are declined and not counted."}{items.some((i) => i.changed) && " Yellow shows a price somebody changed."}
          </p>
        </div>
        <ExportMenu file={`Full table, ${term}`} sheets={sheets} picture={picture} copy={copy} />
      </div>
      <div className="isolate overflow-hidden rounded-lg border [&>div]:max-h-[75dvh] [&>div]:overflow-auto">
        <Table className="text-base">
          <TableHeader>
            <TableRow className="hover:bg-transparent [&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:h-12 [&>th]:bg-foreground [&>th]:text-background">
              <TableHead className="left-0 z-20! min-w-32 pl-4">Material</TableHead>
              {people.map((c) => <TableHead key={c.id} className="pr-3 text-right">{c.name}</TableHead>)}
              <TableHead className="pr-4 text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((m) => {
              const mine = items.filter((i) => i.materialId === m.id)
              return (
                <TableRow key={m.id} className="hover:bg-transparent">
                  <TableHead scope="row" className="sticky left-0 z-10 h-px max-w-36 bg-background p-1 shadow-[inset_0_-1px_0_var(--border)] font-semibold whitespace-normal sm:max-w-56">
                    {canDecline ? (
                      <button type="button" className={cn(tap, "flex h-full min-h-12 w-full items-center px-3 text-left")} onClick={() => setOpen({ title: nameOf(m, lang), ids: mine.map((i) => i.id), byChild: false })}>{nameOf(m, lang)}</button>
                    ) : <span className="block px-3 py-2">{nameOf(m, lang)}</span>}
                  </TableHead>
                  {people.map((c) => {
                    const i = cell(m.id, c.id)
                    if (!i) return <TableCell key={c.id} />
                    const left = i.qty - i.no
                    const body = (
                      <>
                        <span className={cn("block", !left && "text-destructive line-through")}>{money((left || i.qty) * i.price)}</span>
                        <span className="block text-sm text-muted-foreground">
                          {left && i.no ? <>× {left} <span className="font-semibold text-destructive">{i.no} declined</span></> : `× ${i.qty}`}
                        </span>
                        {i.changed && <span className="mt-0.5 inline-block rounded bg-highlight px-1.5 text-sm" title={`Price changed by ${i.changed.by}`}>was <s>{money((left || i.qty) * i.changed.was)}</s></span>}
                      </>
                    )
                    return (
                      <TableCell key={c.id} className="p-1 text-right">
                        {canDecline ? (
                          <button type="button" className={cn(tap, "min-h-12 w-full min-w-16 px-2 py-1 text-right")} onClick={() => press(i)}
                            aria-label={`${nameOf(m, lang)}, ${c.name}: ${left} of ${i.qty} to buy, ${money(left * i.price)}.${i.changed ? ` Price changed by ${i.changed.by}, was ${money(i.changed.was)}.` : ""} Decline or put back`}>{body}</button>
                        ) : <div className="px-2 py-1">{body}</div>}
                      </TableCell>
                    )
                  })}
                  <TableCell className="pr-4 text-right font-bold">{money(totalOf(kept(mine)))}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          <TableFooter>
            <TableRow className="[&>*]:sticky [&>*]:bottom-0 [&>*]:z-10 [&>*]:h-12 [&>*]:bg-secondary [&>*]:font-bold">
              <TableHead scope="row" className="left-0 z-20! pl-4">Total</TableHead>
              {people.map((c) => <TableCell key={c.id} className="pr-3 text-right">{money(totalOf(buy.filter((i) => i.childId === c.id)))}</TableCell>)}
              <TableCell className="pr-4 text-right">{money(totalOf(buy))}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <section id="declined" className="scroll-mt-24">
        <header className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl wide">Declined</h2>
          {no.length > 0 && <p className="font-bold text-destructive">{money(totalOf(no))} RWF</p>}
        </header>
        {no.length ? (
          <div className="mt-3 grid gap-x-10 gap-y-6 md:grid-cols-2">
            {people.map((c) => {
              const mine = no.filter((i) => i.childId === c.id)
              return mine.length ? (
                <section key={c.id}>
                  <h3 className="flex justify-between border-b-2 border-foreground pb-1 text-lg wide">{c.name} <span>{money(totalOf(mine))}</span></h3>
                  <ul>
                    {mine.map((i) => (
                      <li key={i.id} className="flex items-center gap-3 border-b py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="leading-snug font-semibold">{material.get(i.materialId)}</p>
                          <p className="text-sm text-muted-foreground">{i.count < i.qty ? `${i.count} of ${i.qty}` : i.count} × {money(i.price)}</p>
                          <PriceNote item={i} />
                        </div>
                        <span className="font-bold">{money(i.count * i.price)}</span>
                        {canDecline && <Button size="sm" variant="outline" onClick={() => save([{ id: i.id, no: 0 }])}><Undo2 aria-hidden /> Put back</Button>}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null
            })}
          </div>
        ) : <p className="mt-2 text-muted-foreground">Nothing is declined.</p>}
      </section>

      {open && (
        <DeclineDialog key={open.ids.join()} title={open.title} onClose={() => setOpen(null)} onSave={save}
          rows={people.flatMap((c) => items.filter((i) => i.childId === c.id && open.ids.includes(i.id))).map((item) => ({ item, name: open.byChild ? child.get(item.childId) ?? "" : child.get(item.childId) ?? "" }))} />
      )}
    </div>
  )
}
