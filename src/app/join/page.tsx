import { redirect } from "next/navigation"
import { connection } from "next/server"
import { GoogleButton, Or, SignInForm } from "@/components/app/auth-forms"
import { Door } from "@/components/app/door"
import { JoinForm } from "@/components/app/join-form"
import { SetupNotice } from "@/components/app/setup-notice"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { googleReady } from "@/lib/auth"
import { isConfigured } from "@/lib/db"
import { getPerson } from "@/lib/session"
import { homeOf } from "@/lib/types"

export const metadata = { title: "Sign in" }

const ERRORS: Record<string, string> = {
  unknown: "That Google account isn’t on the family’s list. Ask the organizer to invite you with that email.",
  google: "Google sign-in didn’t work. Try again.",
  "google-off": "Google sign-in isn’t set up yet. Use your email and password.",
}

export default async function Join({ searchParams }: PageProps<"/join">) {
  await connection() // never freeze this page at build time
  if (!isConfigured()) return <SetupNotice />
  const me = await getPerson()
  if (me) redirect(homeOf(me.role))
  const { with: how, error } = await searchParams
  return (
    <Door title="Sign in" text="Use your email, or the code the organizer gave you." error={ERRORS[String(error)]}>
      <Tabs defaultValue={how === "code" ? "code" : "email"} className="gap-6">
        <TabsList className="w-full">
          <TabsTrigger value="email">Email</TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
        </TabsList>
        <TabsContent value="email" className="text-base">
          {googleReady() && <><GoogleButton href="/api/auth/google">Continue with Google</GoogleButton><Or /></>}
          <SignInForm />
          <p className="mt-5 text-sm text-muted-foreground">Forgot your password? Ask the organizer for a new link.</p>
        </TabsContent>
        <TabsContent value="code" className="text-base">
          <p className="mb-5 text-muted-foreground">Codes are for siblings. Yours has six letters and numbers.</p>
          <JoinForm />
        </TabsContent>
      </Tabs>
    </Door>
  )
}
