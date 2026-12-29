import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { appUrl, getInvite, googleReady, googleUrl, newToken } from "@/lib/auth"

/** Sends someone to Google: to sign in, to accept an invitation (?invite=), or to connect their account (?link=1). */
export async function GET(req: NextRequest) {
  if (!googleReady()) redirect("/join?error=google-off")
  const invite = req.nextUrl.searchParams.get("invite") ?? "", link = req.nextUrl.searchParams.has("link")
  const state = newToken(), nonce = newToken(), verifier = newToken()
  ;(await cookies()).set("listkit-google", JSON.stringify({ state, nonce, verifier, invite, link }), {
    httpOnly: true, sameSite: "lax", secure: appUrl().startsWith("https:"), path: "/api/auth/google", maxAge: 600,
  })
  redirect(googleUrl(state, nonce, verifier, invite ? (await getInvite(invite))?.email : null))
}
