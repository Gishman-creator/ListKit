"use client"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { removeMaterial } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { CATEGORIES, CATEGORY_KEYS, matches, money, nameOf, otherNameOf, type Lang, type Material } from "@/lib/types"
import { Confirm } from "./confirm"
import { MaterialDialog } from "./material-dialog"

export function MaterialsManager({ lang, materials }: { lang: Lang; materials: Material[] }) {
  const [q, setQ] = useState("")
  const [edit, setEdit] = useState<{ material?: Material; open: boolean }>({ open: false }) // the material stays put while the dialog closes
  const shown = materials.filter((m) => matches(m, q))
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl wide">Materials</h1>
          <p className="mt-1 text-muted-foreground">{materials.length} materials to pick from. Tap a price to change what’s recommended.</p>
        </div>
        <Button onClick={() => setEdit({ open: true })}><Plus aria-hidden /> New material</Button>
      </div>
      <Input type="search" aria-label="Search materials" placeholder="Search in either language" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
        {CATEGORY_KEYS.map((c) => {
          const group = shown.filter((m) => m.category === c)
          return group.length ? (
            <section key={c}>
              <h2 className="border-b-2 border-foreground pb-1 text-lg wide">{CATEGORIES[c][lang]}</h2>
              <ul>
                {group.map((m) => (
                  <li key={m.id} className="flex items-center gap-1 border-b py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug font-semibold">{nameOf(m, lang)}</p>
                      <p className="text-sm text-muted-foreground">{otherNameOf(m, lang) || (m.rw && m.en ? "Same in both languages" : `No ${lang === "en" ? "Kinyarwanda" : "English"} name yet`)}</p>
                    </div>
                    <Button variant="ghost" className="h-auto min-h-11 flex-col items-end gap-0 px-2" aria-label={`Change the price of ${nameOf(m, lang)}`} onClick={() => setEdit({ material: m, open: true })}>
                      {m.price ? <span className="text-base font-bold">{money(m.price)}</span> : <span className="font-normal text-muted-foreground">Add price</span>}
                      {m.price > 0 && m.priceBy && <span className="text-xs font-normal text-muted-foreground">from {m.priceBy}</span>}
                    </Button>
                    <IconButton label={`Edit ${nameOf(m, lang)}`} onClick={() => setEdit({ material: m, open: true })}><Pencil /></IconButton>
                    <Confirm danger title={`Remove ${nameOf(m, lang)}?`} text="Nobody will be able to add it any more. Lists that already have it keep it." action="Remove" run={() => removeMaterial(m.id)}
                      trigger={<IconButton label={`Remove ${nameOf(m, lang)}`}><Trash2 /></IconButton>} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null
        })}
      </div>
      {!shown.length && <p className="text-muted-foreground">Nothing matches “{q}”.</p>}
      <MaterialDialog open={edit.open} onOpenChange={(open) => setEdit((e) => ({ ...e, open }))} lang={lang} material={edit.material} start={shown.length ? "" : q.trim()} />
    </div>
  )
}
