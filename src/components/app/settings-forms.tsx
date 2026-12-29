"use client"
import { useState } from "react"
import { toast } from "sonner"
import { disconnectGoogle, saveName, saveSignIn, signOutOthers } from "@/app/account-actions"
import { Button } from "@/components/ui/button"
import { useRun } from "@/hooks"
import { ROLE_INFO, type PersonRole } from "@/lib/types"
import { Field, GoogleButton } from "./auth-forms"
import { Confirm } from "./confirm"
import { InstallApp } from "./install"

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 border-t py-7 sm:grid-cols-[14rem_1fr] sm:gap-8">
      <div>
        <h2 className="text-xl wide">{title}</h2>
        {text && <p className="mt-1 text-muted-foreground">{text}</p>}
      </div>
      <div className="grid content-start gap-4">{children}</div>
    </section>
  )
}

type Props = { name: string; role: PersonRole; email: string; code: string; hasPassword: boolean; google: boolean; googleReady: boolean; error?: string }
export function SettingsForms({ name: saved, role, email: savedEmail, code, hasPassword, google, googleReady, error }: Props) {
  const [name, setName] = useState(saved)
  const [email, setEmail] = useState(savedEmail), [password, setPassword] = useState(""), [current, setCurrent] = useState("")
  const [pending, run] = useRun()
  const fresh = !savedEmail
  return (
    <>
      <h1 className="text-3xl wide sm:text-4xl">Settings</h1>
      <p className="mt-1 mb-7 text-muted-foreground">{ROLE_INFO[role].label}. {ROLE_INFO[role].about}.</p>
      {error && <p role="alert" className="mb-7 rounded-lg bg-highlight px-4 py-3 font-semibold">{error}</p>}

      <Section title="Profile" text="Your name on every list and table.">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(() => saveName(name), () => toast.success("Name saved")) }}>
          <Field id="name" label="Name" autoComplete="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" className="justify-self-start" disabled={pending || !name.trim() || name.trim() === saved}>Save name</Button>
        </form>
      </Section>

      <Section title={fresh ? "Sign in with email" : "Email and password"}
        text={fresh ? "Set this up, and next time you won’t need your code." : hasPassword ? undefined : "You don’t have a password yet. Add one to sign in without Google."}>
        <form className="grid gap-4" onSubmit={(e) => {
          e.preventDefault()
          run(() => saveSignIn({ email, password, current }), () => { setPassword(""); setCurrent(""); toast.success(password ? "Saved. Other devices are signed out." : "Email saved") })
        }}>
          <Field id="email" label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field id="password" label={hasPassword ? "New password" : "Password"} hint={hasPassword ? "Leave it empty to keep the one you have." : "At least 8 characters."} type="password" autoComplete="new-password"
            required={fresh} minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
          {hasPassword && <Field id="current" label="Current password" type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={(e) => setCurrent(e.target.value)} />}
          <Button type="submit" className="justify-self-start" disabled={pending || !email.trim() || (!password && email.trim().toLowerCase() === savedEmail)}>Save</Button>
        </form>
      </Section>

      {(googleReady || google) && (
        <Section title="Google" text={google ? "Connected. You can sign in with one tap." : "Sign in with one tap instead of a password."}>
          {google ? (
            <Confirm title="Disconnect Google?" text="You’ll sign in with your password or code instead." action="Disconnect" run={disconnectGoogle} after={() => toast.success("Google is disconnected")}
              trigger={<Button variant="outline" className="justify-self-start">Disconnect Google</Button>} />
          ) : (
            <div className="sm:max-w-xs"><GoogleButton href="/api/auth/google?link=1">Connect Google</GoogleButton></div>
          )}
        </Section>
      )}

      {code && (
        <Section title="Your code" text="It keeps working, with or without an email.">
          <p className="text-2xl font-bold tracking-widest">{code.slice(0, 3)} {code.slice(3)}</p>
        </Section>
      )}

      <Section title="Install ListKit" text="Open it from your home screen, like any other app.">
        <InstallApp className="justify-self-start" />
      </Section>

      <Section title="Other devices" text="If you signed in on a phone or computer you no longer use.">
        <Confirm title="Sign out everywhere else?" text="Every other phone and computer will have to sign in again. This one stays signed in." action="Sign them out" run={signOutOthers} after={() => toast.success("Other devices are signed out")}
          trigger={<Button variant="outline" className="justify-self-start">Sign out other devices</Button>} />
      </Section>
    </>
  )
}
