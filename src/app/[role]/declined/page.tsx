import { TermNotice } from "@/components/app/controls"
import { ItemList } from "@/components/app/item-list"
import { Nothing } from "@/components/app/nothing"
import { getLang, getTerms, getWorkspace } from "@/lib/data"
import { canEdit, declinedOf, money, totalOf, type Role } from "@/lib/types"
import { enter } from "@/lib/session"

export const metadata = { title: "Declined" }

export default async function Declined({ params }: PageProps<"/[role]/declined">) {
  const { role } = await params
  await enter(role)
  const [lang, { terms, term }] = await Promise.all([getLang(), getTerms()])
  const { children, items, materials, prices } = await getWorkspace(term?.id ?? null)
  const no = declinedOf(items)
  return (
    <div className="grid gap-7">
      <TermNotice terms={terms} term={term} role={role as Role} />
      <div>
        <h1 className="text-3xl wide">Declined</h1>
        <p className="mt-1 text-muted-foreground">{no.length ? `${money(totalOf(no))} RWF taken off the total.` : "Everything on the lists will be bought."}</p>
      </div>
      {no.length ? (
        <ItemList mode={role as Role} lang={lang} only="declined" people={children} items={items} materials={materials} prices={prices} readOnly={role === "father" ? !term?.open : !canEdit(term)} />
      ) : (
        <Nothing title="Nothing declined" text="When Father declines something, it moves here and the total goes down." />
      )}
    </div>
  )
}
