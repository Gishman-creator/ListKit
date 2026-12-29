import { notFound } from "next/navigation"
import { MaterialsManager } from "@/components/app/materials-manager"
import { getLang, getWorkspace } from "@/lib/data"
import { enter } from "@/lib/session"

export const metadata = { title: "Materials" }

export default async function Materials({ params }: PageProps<"/[role]/materials">) {
  const { role } = await params
  await enter(role)
  if (role !== "organizer") notFound()
  const [lang, { materials }] = await Promise.all([getLang(), getWorkspace(null)])
  return <MaterialsManager lang={lang} materials={materials.filter((m) => !m.removed)} />
}
