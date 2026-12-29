import Link from "next/link"
import { LockLists, TermNotice } from "@/components/app/controls"
import { Nothing } from "@/components/app/nothing"
import { GHOST, TotalPanel } from "@/components/app/total-panel"
import { Welcome } from "@/components/app/welcome"
import { Button } from "@/components/ui/button"
import { getLang, getTerms, getWorkspace } from "@/lib/data"
import { enter } from "@/lib/session"
import { CATEGORIES, CATEGORY_KEYS, declinedOf, kept, money, plural, totalOf, type Role } from "@/lib/types"

export default async function Overview({ params, searchParams }: PageProps<"/[role]">) {
  const { role } = await params
  const [lang, { terms, term }, me, { welcome }] = await Promise.all([getLang(), getTerms(), enter(role), searchParams])
  const until = new Date(me.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Kigali" })
  if (!term)
    return (
      <Nothing title="No term yet" text="Open the first term, and everyone can start their list.">
        {role === "organizer" && <Button nativeButton={false} render={<Link href="/organizer/terms" />}>Open a term</Button>}
      </Nothing>
    )
  const { children, items, materials } = await getWorkspace(term.id)
  const cat = new Map(materials.map((m) => [m.id, m.category]))
  const buy = kept(items), total = totalOf(buy) || 1
  const most = Math.max(1, ...children.map((c) => items.filter((i) => i.childId === c.id).reduce((s, i) => s + i.qty * i.price, 0)))
  return (
    <div className="grid gap-10">
      {welcome && <Welcome name={me.name} role={me.role} until={until} />}
      <TermNotice terms={terms} term={term} role={role as Role} />
      <TotalPanel label={`${term.name}, whole family`} items={items}>
        {role === "father" && <LockLists term={term} className="h-13 bg-highlight px-5 text-base text-foreground hover:bg-highlight/85" />}
        <Button variant="outline" className={GHOST} nativeButton={false} render={<Link href={`/${role}/table`} />}>See full table</Button>
      </TotalPanel>
      <section>
        <h2 className="mb-4 text-2xl wide">Each person</h2>
        {children.some((c) => !c.shared) ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {children.map((c) => {
              const mine = items.filter((i) => i.childId === c.id), no = declinedOf(mine)
              return (
                <li key={c.id}>
                  <Link href={`/${role}/child/${c.id}`} className="notch grid h-full gap-1 bg-muted p-4 pb-5 outline-none hover:bg-secondary focus-visible:bg-highlight">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-lg wide">{c.name}</span>
                      {(c.shared || c.role === "organizer") && <span className="text-sm text-muted-foreground">{c.shared ? "for everyone" : "organizer"}</span>}
                    </span>
                    <span className="text-2xl wide">{money(totalOf(kept(mine)))}</span>
                    <span className="my-1 flex h-2 overflow-hidden rounded-full bg-background" aria-hidden>
                      <span className="bg-leaf" style={{ width: `${(totalOf(kept(mine)) / most) * 100}%` }} />
                      <span className="bg-destructive" style={{ width: `${(totalOf(no) / most) * 100}%` }} />
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {plural(kept(mine).length, "material")}
                      {no.length > 0 && <span className="font-semibold text-destructive">, {no.length} declined</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <Nothing title="Nobody is in this term" text="Choose who has a list, or add more people.">
            {role === "organizer" && <Button nativeButton={false} render={<Link href="/organizer/people" />}>Choose people</Button>}
          </Nothing>
        )}
      </section>
      {buy.length > 0 && (
        <section>
          <h2 className="mb-2 text-2xl wide">Where the money goes</h2>
          <ul>
            {CATEGORY_KEYS.map((c) => ({ c, sum: totalOf(buy.filter((i) => cat.get(i.materialId) === c)) })).filter((x) => x.sum).sort((a, b) => b.sum - a.sum).map(({ c, sum }) => (
              <li key={c} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b py-3 sm:grid-cols-[14rem_1fr_7rem]">
                <span className="font-semibold">{CATEGORIES[c][lang]}</span>
                <span className="order-3 col-span-2 h-2.5 sm:order-none sm:col-span-1" aria-hidden><span className="block h-full min-w-1 bg-primary" style={{ width: `${(sum / total) * 100}%` }} /></span>
                <span className="text-right font-bold">{money(sum)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
