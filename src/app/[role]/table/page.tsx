import { LockLists, TermNotice } from "@/components/app/controls"
import { FamilyTable } from "@/components/app/family-table"
import { Nothing } from "@/components/app/nothing"
import { getLang, getTerms, getWorkspace } from "@/lib/data"
import { enter } from "@/lib/session"
import { canEdit, type Role } from "@/lib/types"

export const metadata = { title: "Full table" }

export default async function FullTable({ params }: PageProps<"/[role]/table">) {
  const { role } = await params
  await enter(role)
  const [lang, { terms, term }] = await Promise.all([getLang(), getTerms()])
  const { children, items, materials } = await getWorkspace(term?.id ?? null)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <TermNotice terms={terms} term={term} role={role as Role} />
      {term && items.length ? (
        <FamilyTable key={term.id} lang={lang} label={`${term.name}, whole family`} people={children} materials={materials} items={items} term={term.name} canDecline={role === "father" ? term.open : role === "organizer" && canEdit(term)}>
          {role === "father" && <LockLists term={term} className="h-13 bg-highlight px-5 text-base text-foreground hover:bg-highlight/85" />}
        </FamilyTable>
      ) : (
        <Nothing title="The table is empty" text="It fills up as materials are added to the lists." />
      )}
    </div>
  )
}
