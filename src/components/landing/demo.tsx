"use client"
import { Undo2, X } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { money, type Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

const SAMPLE = [
  { rw: "Inkweto", en: "Shoes", qty: 1, price: 25000 },
  { rw: "Ikayi y'imirongo, paji 200", en: "Notebook, lined, 200 pages", qty: 12, price: 650 },
  { rw: "Igikapu cy'ishuri", en: "School bag", qty: 1, price: 15000 },
  { rw: "Umuti w'amenyo", en: "Toothpaste", qty: 1, price: 2500 },
]

/** A working piece of the app: decline something and watch the total. */
export function Demo() {
  const [lang, setLang] = useState<Lang>("rw")
  const [no, setNo] = useState([2])
  const total = SAMPLE.reduce((s, x, i) => (no.includes(i) ? s : s + x.qty * x.price), 0)
  return (
    <div className="notch w-full bg-white p-5 pb-8 text-foreground sm:p-7 sm:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg wide">Keza’s list</p>
        <ToggleGroup aria-label="Language for material names" spacing={0} className="rounded-lg bg-muted p-1" value={[lang]} onValueChange={(v) => v[0] && setLang(v[0] as Lang)}>
          {(["rw", "en"] as const).map((l) => (
            <ToggleGroupItem key={l} value={l} className="h-9 rounded-md! px-3! text-sm font-semibold aria-pressed:bg-white aria-pressed:shadow-sm">{l === "rw" ? "Kinyarwanda" : "English"}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <ul className="my-4 border-t-2 border-foreground">
        {SAMPLE.map((x, i) => {
          const off = no.includes(i)
          return (
            <li key={x.en} className="flex min-h-15 items-center gap-3 border-b">
              <span className={cn("min-w-0 flex-1 leading-snug font-semibold", off && "text-muted-foreground line-through decoration-destructive decoration-1")}>{x[lang]}</span>
              <span className={cn("font-bold", off && "text-muted-foreground line-through")}>{money(x.qty * x.price)}</span>
              <Button size="icon-sm" variant="outline" aria-label={off ? `Put back ${x.en}` : `Decline ${x.en}`} className={off ? "" : "text-destructive"} onClick={() => setNo((s) => (off ? s.filter((n) => n !== i) : [...s, i]))}>
                {off ? <Undo2 /> : <X />}
              </Button>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted-foreground">To buy</p>
      <p className="text-4xl wide" aria-live="polite">{money(total)} <span className="text-base font-semibold tracking-normal">RWF</span></p>
      <p className="mt-2 text-sm text-muted-foreground">Sample list. Try declining something.</p>
    </div>
  )
}
