import Link from "next/link"
import { connection } from "next/server"
import { GoogleButton, InviteForm, Or } from "@/components/app/auth-forms"
import { Door } from "@/components/app/door"
import { SetupNotice } from "@/components/app/setup-notice"
import { Button } from "@/components/ui/button"
import { getInvite, googleReady, nameFromEmail } from "@/lib/auth"
import { isConfigured } from "@/lib/db"
import { ROLE_INFO } from "@/lib/types"

// The address holds a secret, so it is never passed on to other sites or search engines.
export const metadata = { title: "Join ListKit", referrer: "no-referrer", robots: { index: false } }

export default async function Invite({ params, searchParams }: PageProps<"/invite/[token]">) {
  await connection()
  if (!isConfigured()) return <SetupNotice />
  const { token } = await params, { error } = await searchParams
  const p = await getInvite(token)
  if (!p)
    return (
      <Door title="This link doesn’t work" text="It has expired, was already used, or was replaced by a newer one. Ask the organizer for a new link.">
        <Button size="lg" nativeButton={false} render={<Link href="/join" />}>Sign in</Button>
      </Door>
    )
  const errors: Record<string, string> = {
    "other-email": `This invitation is for ${p.email}. Choose that Google account, or join with a password.`,
    taken: "That Google account already belongs to someone else here.",
    google: "Google sign-in didn’t work. Try again.",
  }
  const waiting = p.email && p.name === nameFromEmail(p.email)
  return (
    <Door title={waiting ? "Join ListKit" : `Hello, ${p.name}`} text={`You’re invited as ${ROLE_INFO[p.role].label.toLowerCase()}. ${ROLE_INFO[p.role].about}.`} error={errors[String(error)]}>
      {googleReady() && <><GoogleButton href={`/api/auth/google?invite=${encodeURIComponent(token)}`}>Continue with Google</GoogleButton><Or /></>}
      <InviteForm token={token} email={p.email} name={waiting ? "" : p.name} />
    </Door>
  )
}
