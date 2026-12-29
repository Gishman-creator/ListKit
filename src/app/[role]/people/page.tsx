import { notFound } from "next/navigation"
import { PeopleManager } from "@/components/app/people-manager"
import { getPeople, getTerms } from "@/lib/data"
import { enter } from "@/lib/session"

export const metadata = { title: "People" }

export default async function People({ params }: PageProps<"/[role]/people">) {
  const { role } = await params
  await enter(role)
  if (role !== "organizer") notFound()
  const { terms } = await getTerms()
  const current = terms.find((t) => t.open) ?? null
  return <PeopleManager people={await getPeople(current?.id ?? null)} term={current} />
}
