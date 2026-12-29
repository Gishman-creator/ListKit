import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { SettingsForms } from "@/components/app/settings-forms"
import { AccountMenu } from "@/components/app/controls"
import { Mark, Version } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { googleReady } from "@/lib/auth"
import { isConfigured, one } from "@/lib/db"
import { getPerson } from "@/lib/session"
import { homeOf } from "@/lib/types"

export const metadata = { title: "Settings" }

export default async function Settings({ searchParams }: PageProps<"/settings">) {
  await connection()
  if (!isConfigured()) redirect("/join")
  const me = await getPerson()
  if (!me) redirect("/join")
  const [{ error }, row] = await Promise.all([searchParams, one("SELECT email, code, password_hash, google_id FROM children WHERE id = ?", [me.id])])
  return (
    <div className="flex-1">
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-4">
          <Link href="/" className="mr-1" aria-label="ListKit"><Mark /></Link>
          <Button variant="outline" nativeButton={false} render={<Link href={homeOf(me.role)} />}><ArrowLeft aria-hidden /> Back</Button>
          <div className="ml-auto"><AccountMenu name={me.name} role={me.role} /></div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pt-7 pb-20">
        <SettingsForms name={me.name} role={me.role} email={String(row?.email ?? "")} code={String(row?.code ?? "")} hasPassword={Boolean(row?.password_hash)} google={Boolean(row?.google_id)} googleReady={googleReady()}
          error={error === "taken" ? "That Google account or email already belongs to someone else here." : error ? "Google didn’t connect. Try again." : undefined} />
        <p className="border-t pt-5 text-muted-foreground">ListKit <Version className="text-base" /></p>
      </main>
    </div>
  )
}
