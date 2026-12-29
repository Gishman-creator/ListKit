"use client"
import { useActionState, useState } from "react"
import { acceptInvite, signIn } from "@/app/account-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** A plain link on purpose: Google's page must be a full page load, never fetched ahead. */
export function GoogleButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button variant="outline" size="lg" className="w-full" nativeButton={false} render={<a href={href} />}>
      <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {children}
    </Button>
  )
}

export const Or = () => <p className="my-5 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>

type FieldProps = React.ComponentProps<typeof Input> & { id: string; label: string; hint?: string }
export function Field({ id, label, hint, ...props }: FieldProps) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="font-bold">{label}</Label>
      <Input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}
const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="font-semibold text-destructive empty:hidden">{children}</p>

export function SignInForm() {
  const [error, action, pending] = useActionState(signIn, null)
  const [email, setEmail] = useState("")
  return (
    <form action={action} className="grid gap-4">
      <Field id="email" name="email" label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field id="password" name="password" label="Password" type="password" autoComplete="current-password" required maxLength={128} />
      <Problem>{pending ? "" : error}</Problem>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Checking" : "Sign in"}</Button>
    </form>
  )
}

export function InviteForm({ token, email, name: known }: { token: string; email: string | null; name: string }) {
  const [error, action, pending] = useActionState(acceptInvite.bind(null, token), null)
  const [name, setName] = useState(known), [typed, setTyped] = useState("")
  return (
    <form action={action} className="grid gap-4">
      <Field id="name" name="name" label="Your name" autoComplete="name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      {email
        ? <Field id="email" label="Email" type="email" autoComplete="username" readOnly value={email} className="bg-muted" />
        : <Field id="email" name="email" label="Email" type="email" autoComplete="username" required value={typed} onChange={(e) => setTyped(e.target.value)} />}
      <Field id="password" name="password" label="Choose a password" hint="At least 8 characters." type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      <Problem>{pending ? "" : error}</Problem>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Setting up" : "Join ListKit"}</Button>
    </form>
  )
}
