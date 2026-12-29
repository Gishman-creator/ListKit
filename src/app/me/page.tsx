import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { leave, myAddItems } from "@/app/actions"
import { AccountMenu, KeepFresh, LangToggle, TermNotice, TermSelect } from "@/components/app/controls"
import { ListExport } from "@/components/app/export-menu"
import { InstallBar } from "@/components/app/install"
import { ItemList } from "@/components/app/item-list"
import { MaterialPicker } from "@/components/app/material-picker"
import { Nothing } from "@/components/app/nothing"
import { SetupNotice } from "@/components/app/setup-notice"
import { GHOST, TotalPanel } from "@/components/app/total-panel"
import { Welcome } from "@/components/app/welcome"
import { Mark } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getLang, getTerms, getWorkspace } from "@/lib/data"
import { isConfigured } from "@/lib/db"
import { getPerson } from "@/lib/session"
import { canEdit, canHaveList, declinedOf, homeOf, kept } from "@/lib/types"

export const metadata = { title: "My list" }

export default async function Me({ searchParams }: PageProps<"/me">) {
  await connection() // never freeze this page at build time
  if (!isConfigured()) return <SetupNotice />
  const me = await getPerson()
  if (!me) redirect("/join")
  if (!canHaveList(me.role)) redirect(homeOf(me.role))
  const [lang, { terms, term }, { welcome }] = await Promise.all([getLang(), getTerms(), searchParams])
  const { children: lists, items: every, materials, prices } = await getWorkspace(term?.id ?? null, me.id)
  const items = every.filter((i) => i.childId === me.id), shared = every.filter((i) => i.childId !== me.id)
  const until = new Date(me.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Kigali" })
  const yes = kept(items), no = declinedOf(items)
  const list = (only: "kept" | "declined") => <ItemList own edit={canEdit(term) ? [me.id] : []} lang={lang} only={only} items={items} materials={materials} prices={prices} />
  return (
    <div className="flex-1">
      <KeepFresh />
      {welcome && <Welcome name={me.name} role="sibling" until={until} />}
      <InstallBar />
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-4">
          <Link href="/" className="mr-1" aria-label="ListKit"><Mark /></Link>
          <TermSelect terms={terms} term={term} />
          <div className="ml-auto flex items-center gap-2"><LangToggle lang={lang} /><AccountMenu name={me.name} role={me.role} /></div>
        </div>
      </header>
      <main className="mx-auto grid max-w-3xl gap-6 px-4 pt-7 pb-20">
        <h1 className="text-3xl wide sm:text-4xl">Hello, {me.name}</h1>
        <TermNotice terms={terms} term={term} />
        {term && !lists.some((c) => c.id === me.id) ? (
          <Nothing title={`You don’t have a list in ${term.name}`} text="Ask the organizer to add you, or look at another term at the top." />
        ) : term ? (
          <>
            <TotalPanel label={`Your list, ${term.name}`} items={items}>
              {canEdit(term) && <MaterialPicker key={term.id} lang={lang} materials={materials} items={items} prices={prices} child={me} onAdd={async (picks) => {
                "use server"
                return myAddItems(term.id, picks)
              }} />}
              <ListExport name={me.name} term={term.name} lang={lang} items={items} materials={materials} className={GHOST} />
            </TotalPanel>
            <Tabs defaultValue="list" key={`tabs-${term.id}`} className="gap-6">
              <TabsList className="w-full sm:w-fit">
                <TabsTrigger value="list">To buy ({yes.length})</TabsTrigger>
                <TabsTrigger value="declined">Declined ({no.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="list" className="text-base">
                {yes.length ? list("kept") : <Nothing title="Your list is empty" text="Add what you need for school. You can change it until the term is over." />}
              </TabsContent>
              <TabsContent value="declined" className="text-base">
                {no.length ? list("declined") : <Nothing title="Nothing declined" text="If something won’t be bought, you will see it here." />}
              </TabsContent>
            </Tabs>
            {shared.length > 0 && (
              <section className="notch bg-muted p-4 pb-7 sm:p-5 sm:pb-8">
                <h2 className="text-2xl wide">For everyone</h2>
                <p className="mt-1 mb-4 text-muted-foreground">Bought once for all of you, so you don’t need to add it. It isn’t in your total.</p>
                <ItemList lang={lang} items={shared} materials={materials} prices={prices} />
              </section>
            )}
          </>
        ) : (
          <Nothing title="No term is open yet" text="Come back when the organizer opens the next term." />
        )}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
          <p>This device remembers you until {until}.</p>
          <form action={leave}><Button type="submit" variant="ghost" size="sm">Not {me.name}? Leave</Button></form>
        </footer>
      </main>
    </div>
  )
}
