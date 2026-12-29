"use client"
import { Pencil, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { createTerm, deleteTerm, makeCurrent, renameTerm } from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRun } from "@/hooks"
import { canHaveList, money, type Person, type Term } from "@/lib/types"
import { Confirm } from "./confirm"
import { NameDialog } from "./name-dialog"

export function TermsManager({ terms, totals, people }: { terms: Term[]; totals: Record<string, number>; people: Person[] }) {
  const able = people.filter((p) => canHaveList(p.role))
  const [name, setName] = useState("")
  const [from, setFrom] = useState("none")
  const [out, setOut] = useState(() => able.filter((p) => !p.inTerm && terms.some((t) => t.open)).map((p) => p.id))
  const [pending, run] = useRun()
  const chosen = able.filter((p) => !out.includes(p.id))
  const starts = [{ value: "none", label: "Empty lists" }, ...terms.map((t) => ({ value: t.id, label: `A copy of ${t.name}` }))]
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-3xl wide">Terms</h1>
        <p className="mt-1 max-w-prose text-muted-foreground">Lists can only be changed in the current term. Opening a new one turns the last one into a past term.</p>
      </div>
      <form className="notch grid gap-5 bg-muted p-5 pb-7"
        onSubmit={(e) => { e.preventDefault(); run(() => createTerm(name, chosen.map((p) => p.id), from === "none" ? null : from), () => { toast.success(`${name.trim()} is now the current term`); setName("") }) }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="t-name" className="font-bold">New term</Label>
            <Input id="t-name" className="bg-background" placeholder="2nd term 2027" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="t-from" className="font-bold">Start with</Label>
            <Select value={from} items={starts} onValueChange={(v) => v && setFrom(v)}>
              <SelectTrigger id="t-from" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>{starts.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            {from !== "none" && <p className="text-sm">Copies every list except what was declined.</p>}
          </div>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Who has a list</legend>
          <div className="flex flex-wrap gap-2">
            {able.map((p) => (
              <label key={p.id} className="flex h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-background px-3 font-semibold has-data-checked:border-primary">
                <Checkbox checked={!out.includes(p.id)} onCheckedChange={(v) => setOut((s) => (v ? s.filter((x) => x !== p.id) : [...s, p.id]))} />
                {p.name}{p.role === "organizer" && <span className="font-normal text-muted-foreground">organizer</span>}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" className="justify-self-start" disabled={pending || !name.trim()}>Open term</Button>
      </form>
      <ul className="border-t">
        {terms.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-4">
            <div className="min-w-44 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-lg wide">{t.name} {t.open && <Badge className="tracking-normal">Current</Badge>}</p>
              <p className="text-muted-foreground">{money(totals[t.id] ?? 0)} RWF</p>
            </div>
            <span className="flex items-center gap-1">
              {!t.open && <Confirm title={`Make ${t.name} the current term?`} text="Its lists can be changed again, and every other term becomes view only." action="Make current" run={() => makeCurrent(t.id)} trigger={<Button size="sm" variant="outline">Make current</Button>} />}
              <NameDialog title="Edit term" label="Name" value={t.name} save={(v) => renameTerm(t.id, v)} trigger={<IconButton label={`Rename ${t.name}`}><Pencil /></IconButton>} />
              <Confirm danger title={`Delete ${t.name}?`} text="Every list in this term is deleted for good." action="Delete term" run={() => deleteTerm(t.id)} trigger={<IconButton label={`Delete ${t.name}`}><Trash2 /></IconButton>} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
