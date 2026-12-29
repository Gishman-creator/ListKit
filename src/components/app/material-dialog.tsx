"use client"
import { useState } from "react"
import { toast } from "sonner"
import { createMaterial, updateMaterial } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CATEGORIES, CATEGORY_KEYS, isPersonal, type Category, type Lang, type Material } from "@/lib/types"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  lang: Lang
  material?: Material
  /** What was typed in the search box, to save typing it twice. */
  start?: string
  onCreated?: (m: Material) => void
}

export function MaterialDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{props.material ? "Edit material" : "New material"}</DialogTitle>
          <DialogDescription>One name is enough. Add both so everyone finds it in their language.</DialogDescription>
        </DialogHeader>
        <MaterialForm {...props} />
      </DialogContent>
    </Dialog>
  )
}

function MaterialForm({ onOpenChange, lang, material, start = "", onCreated }: Props) {
  const [rw, setRw] = useState(material?.rw ?? (lang === "rw" ? start : ""))
  const [en, setEn] = useState(material?.en ?? (lang === "en" ? start : ""))
  const [category, setCategory] = useState<Category>(material?.category ?? "books")
  const [price, setPrice] = useState(String(material?.price || ""))
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={async (e) => {
        e.preventDefault()
        e.stopPropagation() // the picker behind this dialog must not submit too
        setBusy(true)
        try {
          const input = { rw, en, category, price: Math.min(100_000_000, Number(price) || 0) }
          const r = material ? await updateMaterial(material.id, input) : await createMaterial(input)
          if (!r.ok) return void toast.error(r.error)
          if ("id" in r && typeof r.id === "string") onCreated?.({ id: r.id, ...input, alias: "", priceBy: null, removed: false })
          onOpenChange(false)
        } catch {
          toast.error("Not saved. Check the connection and try again.")
        } finally {
          setBusy(false)
        }
      }}
    >
      <DialogBody>
        <Field>
          <FieldLabel htmlFor="m-rw">Kinyarwanda name</FieldLabel>
          <Input id="m-rw" lang="rw" value={rw} maxLength={80} onChange={(e) => setRw(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="m-en">English name</FieldLabel>
          <Input id="m-en" value={en} maxLength={80} onChange={(e) => setEn(e.target.value)} />
          <FieldDescription>For a notebook, write its lines and pages too: Notebook, lined, 200 pages.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="m-cat">Group</FieldLabel>
          <Select value={category} items={CATEGORY_KEYS.map((c) => ({ value: c, label: CATEGORIES[c][lang] }))} onValueChange={(c) => c && setCategory(c)}>
            <SelectTrigger id="m-cat" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              {CATEGORY_KEYS.map((c) => <SelectItem key={c} value={c}>{CATEGORIES[c][lang]}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="m-price">Recommended price for one, RWF</FieldLabel>
          <Input id="m-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 9))} />
          <FieldDescription>{isPersonal(category) ? "Everyone sees this one. Leave it empty if it differs for each child." : "Filled in for whoever adds it next. They can still type their own."}</FieldDescription>
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" disabled={busy || !(rw.trim() || en.trim())}>{material ? "Save" : "Add material"}</Button>
      </DialogFooter>
    </form>
  )
}
