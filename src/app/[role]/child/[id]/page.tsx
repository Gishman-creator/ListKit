import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { addItems } from "@/app/actions"
import { TermNotice } from "@/components/app/controls"
import { ListExport } from "@/components/app/export-menu"
import { ItemList } from "@/components/app/item-list"
import { MaterialPicker } from "@/components/app/material-picker"
import { Nothing } from "@/components/app/nothing"
import { GHOST, TotalPanel } from "@/components/app/total-panel"
import { getLang, getTerms, getWorkspace } from "@/lib/data"
import { enter } from "@/lib/session"
import { editable } from "@/lib/types"

export default async function ChildPage({ params }: PageProps<"/[role]/child/[id]">) {
  const { role, id } = await params
  const me = await enter(role)
  const [lang, { terms, term }] = await Promise.all([getLang(), getTerms()])
  if (!term) notFound()
  const { children, items, materials, prices } = await getWorkspace(term.id)
  const child = children.find((c) => c.id === id)
  if (!child) redirect(`/${role}`) // not part of the term being looked at
  const lists = editable(me.can, children, term), changes = lists.includes(child)
  const mine = items.filter((i) => i.childId === id)
  return (
    <div className="grid gap-7">
      <TermNotice terms={terms} term={term} reviewing={me.can.includes("decline")} />
      <nav aria-label="People" className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4">
        {children.map((c) => (
          <Link key={c.id} href={`/${role}/child/${c.id}`} aria-current={c.id === id ? "page" : undefined}
            className="flex h-11 shrink-0 items-center rounded-lg border px-4 font-semibold outline-none hover:bg-muted focus-visible:border-ring focus-visible:bg-secondary aria-[current]:border-foreground aria-[current]:bg-foreground aria-[current]:text-background">
            {c.name}
          </Link>
        ))}
      </nav>
      <TotalPanel label={child.shared ? `${child.name}, bought once for everyone` : child.name} items={mine}>
        {changes && (
          <MaterialPicker key={id} lang={lang} materials={materials} items={items} prices={prices} child={child} everyone={lists} onAdd={async (picks, kids) => {
            "use server"
            return addItems(term.id, kids, picks)
          }} />
        )}
        <ListExport name={child.name} term={term.name} lang={lang} items={mine} materials={materials} className={GHOST} />
      </TotalPanel>
      {mine.length ? (
        <ItemList key={`${id}-${term.id}`} edit={lists.map((c) => c.id)} decline={me.can.includes("decline") && term.open} lang={lang} items={mine} materials={materials} prices={prices} />
      ) : (
        <Nothing title="Nothing on this list yet" text={changes ? (child.shared ? "Add what all the siblings need. It is bought once and counted once." : "Add materials here, or let them add their own.") : "It will show up here as soon as something is added."} />
      )}
    </div>
  )
}
