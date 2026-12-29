import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { emailTaken, getInvite, googleReady, googleUser, nameFromEmail, claimInvite, type GoogleUser } from "@/lib/auth"
import { one, run } from "@/lib/db"
import { getPerson, startSession } from "@/lib/session"
import { homeOf, type PersonRole } from "@/lib/types"

type Trip = { state: string; nonce: string; verifier: string; invite: string; link: boolean }

export async function GET(req: NextRequest) {
  const jar = await cookies(), q = req.nextUrl.searchParams
  let trip: Trip | null = null
  try {
    trip = JSON.parse(jar.get("listkit-google")?.value ?? "null")
  } catch {}
  jar.set("listkit-google", "", { path: "/api/auth/google", maxAge: 0 })
  const back = trip?.link ? "/settings" : trip?.invite ? `/invite/${encodeURIComponent(trip.invite)}` : "/join"
  if (!googleReady() || !trip?.state || q.get("state") !== trip.state) redirect(`${back}?error=google`)
  const code = q.get("code")
  if (!code) redirect(back) // they pressed cancel
  const user = await googleUser(code, trip.verifier, trip.nonce).catch(() => null)
  if (!user) redirect(`${back}?error=google`)
  redirect(trip.link ? await connect(user) : trip.invite ? await accept(user, trip.invite, back) : await signIn(user))
}

const linkedTo = async (sub: string) => (await one("SELECT id FROM children WHERE google_id = ?", [sub]))?.id

async function signIn(user: GoogleUser) {
  const p =
    (await one("SELECT id, name, email, role FROM children WHERE google_id = ? AND removed_at IS NULL", [user.sub])) ??
    // the first time, Google vouches for the email the organizer or the person entered
    (await one("SELECT id, name, email, role FROM children WHERE email = ? AND google_id IS NULL AND removed_at IS NULL", [user.email]))
  if (!p) return "/join?error=unknown"
  await finish(String(p.id), user, String(p.name), p.email as string | null)
  return `${homeOf(p.role as PersonRole)}?welcome=1`
}

async function accept(user: GoogleUser, token: string, back: string) {
  const p = await getInvite(token)
  if (!p) return back
  if (p.email && p.email !== user.email) return `${back}?error=other-email`
  const owner = await linkedTo(user.sub)
  if ((owner && owner !== p.id) || (await emailTaken(user.email, p.id))) return `${back}?error=taken`
  if (!(await claimInvite(token))) return back
  await run("DELETE FROM sessions WHERE child_id = ?", [p.id])
  await finish(p.id, user, p.name, p.email)
  return `${homeOf(p.role)}?welcome=1`
}

/** Saves the Google account and signs in. Someone still named after their email gets the name from Google. */
async function finish(id: string, user: GoogleUser, name: string, email: string | null) {
  const better = user.name && email && name === nameFromEmail(email) ? user.name : name
  await run("UPDATE children SET google_id = ?, email = coalesce(email, ?), name = ? WHERE id = ?", [user.sub, user.email, better, id])
  await run("DELETE FROM invites WHERE child_id = ?", [id])
  await startSession(id)
}

async function connect(user: GoogleUser) {
  const me = await getPerson()
  if (!me) return "/join"
  const owner = await linkedTo(user.sub)
  const { email } = (await one("SELECT email FROM children WHERE id = ?", [me.id]))!
  if ((owner && owner !== me.id) || (!email && (await emailTaken(user.email, me.id)))) return "/settings?error=taken"
  await run("UPDATE children SET google_id = ?, email = coalesce(email, ?) WHERE id = ?", [user.sub, user.email, me.id])
  return "/settings?done=google"
}
