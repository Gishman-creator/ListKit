import { notFound } from "next/navigation"
import { TermsManager } from "@/components/app/terms-manager"
import { getPeople, getTerms, inTerm } from "@/lib/data"
import { all } from "@/lib/db"
import { enter } from "@/lib/session"

export const metadata = { title: "Terms" }

export default async function Terms({ params }: PageProps<"/[role]/terms">) {
  const { role } = await params
  await enter(role)
  if (role !== "organizer") notFound()
  const { terms } = await getTerms()
  const people = await getPeople(terms.find((t) => t.open)?.id ?? null)
  const sums = await all(
    `SELECT i.term_id, sum((i.qty - i.declined_qty) * i.price) total FROM items i JOIN children c ON c.id = i.child_id AND ${inTerm("i.term_id")} GROUP BY i.term_id`
  )
  return <TermsManager terms={terms} people={people} totals={Object.fromEntries(sums.map((s) => [String(s.term_id), Number(s.total)]))} />
}
