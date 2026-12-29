"use client"
import { Copy, Link2, Pencil, RefreshCw, Trash2, UserPlus } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { addPerson, inviteLink, removePerson, replaceCode, setInTerm, setPermission, updatePerson } from "@/app/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRun } from "@/hooks"
import { canHaveList, PARENT_START, PERMISSION_KEYS, PERMISSIONS, PERSON_ROLES, ROLE_INFO, type Permission, type Person, type PersonRole, type Term } from "@/lib/types"
import { Confirm } from "./confirm"
import { NameDialog } from "./name-dialog"

const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
const copy = (name: string, code: string) =>
  navigator.clipboard.writeText(code).then(() => toast.success(`${name}’s code copied`), () => toast.error("The browser didn’t allow copying."))

function RoleSelect({ id, value, onChange }: { id: string; value: PersonRole | null; onChange: (r: PersonRole) => void }) {
  return (
    <Select value={value} items={PERSON_ROLES.map((r) => ({ value: r, label: ROLE_INFO[r].label }))} onValueChange={(r) => r && onChange(r)}>
      <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Choose a role" /></SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="min-w-72">
        {PERSON_ROLES.map((r) => (
          <SelectItem key={r} value={r}>
            <span className="grid leading-snug"><span className="font-semibold">{ROLE_INFO[r].label}</span><span className="text-sm">{ROLE_INFO[r].about}</span></span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** What a parent may do. Seeing the lists comes with everything else. */
function Permissions({ name, can, disabled, onChange }: { name?: string; can: Permission[]; disabled?: boolean; onChange: (p: Permission, on: boolean) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-bold">{name ? `What ${name} can do` : "What they can do"}</legend>
      <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
        {PERMISSION_KEYS.map((p) => (
          <label key={p} className="flex min-h-9 cursor-pointer items-center gap-2.5">
            <Checkbox checked={can.includes(p)} disabled={disabled} onCheckedChange={(v) => onChange(p, v)} /> {PERMISSIONS[p]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const LOCAL = /^https?:\/\/(localhost|127\.)/
/** The link, ready to send. While ListKit runs on one computer, it says so. */
function LinkBox({ link }: { link: string }) {
  return (
    <div className="grid gap-2">
      <div className="flex gap-2">
        <Input readOnly aria-label="Invitation link" value={link} onFocus={(e) => e.target.select()} className="bg-background" />
        <Button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"), () => toast.error("The browser didn’t allow copying."))}><Copy aria-hidden /> Copy link</Button>
      </div>
      <p className="text-sm text-muted-foreground">It works once, for 7 days.{LOCAL.test(link) && " For now it only opens on this computer, because ListKit isn’t online yet."}</p>
    </div>
  )
}

function InviteButton({ person: p }: { person: Person }) {
  const [link, setLink] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const make = async () => {
    const r = await inviteLink(p.id).catch(() => ({ ok: false as const, error: "No link was made. Check the connection and try again." }))
    if (!r.ok) return void toast.error(r.error)
    setLink(r.link)
    setOpen(true)
  }
  return (
    <>
      <IconButton label={p.joined ? `New sign-in link for ${p.name}` : `Invitation link for ${p.name}`} onClick={make}><Link2 /></IconButton>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{p.joined ? "New sign-in link" : "Invitation link"}</DialogTitle>
            <DialogDescription>{p.joined ? `${p.name} can use it to choose a new password.` : `Send it to ${p.email}.`} Any link you made before stops working.</DialogDescription>
          </DialogHeader>
          <DialogBody>{link && <LinkBox link={link} />}</DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function PeopleManager({ people, term }: { people: Person[]; term: Term | null }) {
  const [name, setName] = useState(""), [email, setEmail] = useState("")
  const [role, setRole] = useState<PersonRole | null>(null)
  const [can, setCan] = useState<Permission[]>(PARENT_START)
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState<{ name: string; code: string | null; link: string | null } | null>(null)
  const sibling = role === "sibling"
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-3xl wide">People</h1>
        <p className="mt-1 max-w-prose text-muted-foreground">Siblings get a code, and can add an email later. Everyone else joins with a link you send them.</p>
      </div>
      <form
        className="notch grid gap-4 bg-muted p-5 pb-7"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!role) return
          setBusy(true)
          try {
            const r = await addPerson({ name: sibling ? name : "", email, role, can })
            if (!r.ok) return void toast.error(r.error)
            setFresh(r)
            setName("")
            setEmail("")
            setCan(PARENT_START)
          } catch {
            toast.error("Not saved. Check the connection and try again.")
          } finally {
            setBusy(false)
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="new-role" className="font-bold">Role</Label>
            <RoleSelect id="new-role" value={role} onChange={setRole} />
          </div>
          {sibling && (
            <div className="grid gap-1.5">
              <Label htmlFor="new-name" className="font-bold">Name</Label>
              <Input id="new-name" className="bg-background" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          {role && (
            <div className="grid gap-1.5">
              <Label htmlFor="new-email" className="font-bold">Email{sibling && " (optional)"}</Label>
              <Input id="new-email" type="email" className="bg-background" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          {role === "parent" && <div className="sm:col-span-2"><Permissions can={can} onChange={(p, on) => setCan((s) => (on ? [...new Set<Permission>([...s, "view", p])] : p === "view" ? [] : s.filter((x) => x !== p)))} /></div>}
          {role && <Button type="submit" className="self-end justify-self-start" disabled={busy || !(sibling ? name : email).trim()}><UserPlus aria-hidden /> {sibling ? "Add" : "Make invitation"}</Button>}
        </div>
        {fresh && (
          <div className="grid gap-4 border-t border-foreground/15 pt-4" role="status">
            {fresh.code && (
              <div className="flex flex-wrap items-center gap-3">
                <p>{fresh.name}’s code is <b className="rounded bg-highlight px-2 py-1 text-xl tracking-widest">{spaced(fresh.code)}</b></p>
                <Button type="button" variant="outline" size="sm" onClick={() => copy(fresh.name, fresh.code!)}><Copy aria-hidden /> Copy code</Button>
              </div>
            )}
            {fresh.link && <div className="grid gap-2"><p className="font-semibold">{fresh.code ? "They can also join by email with this link." : `Send this link to ${fresh.name}.`}</p><LinkBox link={fresh.link} /></div>}
          </div>
        )}
      </form>
      <ul className="border-t">
        {people.map((p) => <PersonRow key={p.id} person={p} term={term} />)}
      </ul>
    </div>
  )
}

function PersonRow({ person: p, term }: { person: Person; term: Term | null }) {
  const [role, setRole] = useState(p.role), [email, setEmail] = useState(p.email)
  const [pending, run] = useRun()
  // Until they join, they are called after their email, and choose their own name when they accept.
  const unnamed = role !== "sibling" && !p.joined
  const keep = p.email && p.name === p.email.split("@")[0].slice(0, 40) ? "" : p.name
  return (
    <li className="grid gap-x-6 gap-y-2 border-b py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
      <div className="grid min-w-0 justify-items-start gap-1.5">
        <p className="flex max-w-full flex-wrap items-center gap-2 text-lg wide">
          <span className="min-w-0 break-words">{p.name}</span> <Badge variant={p.role === "sibling" ? "outline" : "secondary"} className="tracking-normal">{ROLE_INFO[p.role].label}</Badge>
          {p.email && !p.joined && <Badge className="bg-highlight tracking-normal text-foreground">Hasn’t signed in by email</Badge>}
        </p>
        {p.email ? <p className="max-w-full text-muted-foreground [overflow-wrap:anywhere]">{p.email}</p> : p.role !== "sibling" && <p className="font-semibold text-destructive">Add an email with the pencil, then send an invitation link.</p>}
        {canHaveList(p.role) && term && (
          <label className="flex min-h-8 cursor-pointer items-center gap-2.5">
            <Checkbox checked={p.inTerm} disabled={pending} onCheckedChange={(v) => run(() => setInTerm(p.id, v))} /> Has a list in {term.name}
          </label>
        )}
        {p.role === "parent" && <Permissions name={p.name} can={p.can} disabled={pending} onChange={(permission, on) => run(() => setPermission(p.id, permission, on))} />}
      </div>
      <span className="text-lg font-bold tracking-widest empty:hidden sm:empty:block">{p.code && spaced(p.code)}</span>
      <span className="-ml-2 flex gap-1 sm:ml-0 sm:justify-end">
        {p.code && <IconButton label={`Copy ${p.name}’s code`} onClick={() => copy(p.name, p.code)}><Copy /></IconButton>}
        {p.email && <InviteButton person={p} />}
        <NameDialog title="Edit person" label="Name" value={p.name} hideName={unnamed} save={(v) => updatePerson(p.id, { name: unnamed ? keep : v, email, role })}
          trigger={<IconButton label={`Edit ${p.name}`} onClick={() => { setRole(p.role); setEmail(p.email) }}><Pencil /></IconButton>}>
          <div className="grid gap-1.5">
            <Label htmlFor={`email-${p.id}`}>Email{role === "sibling" && " (optional)"}</Label>
            <Input id={`email-${p.id}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`role-${p.id}`}>Role</Label>
            <RoleSelect id={`role-${p.id}`} value={role} onChange={setRole} />
          </div>
        </NameDialog>
        {p.code && <Confirm title={`New code for ${p.name}?`} text="The old code stops working, and every device they use is signed out." action="Make new code" run={() => replaceCode(p.id)} trigger={<IconButton label={`New code for ${p.name}`}><RefreshCw /></IconButton>} />}
        <Confirm danger title={`Remove ${p.name}?`} text="They can’t sign in any more, and they leave the current term. Past terms keep their list." action="Remove" run={() => removePerson(p.id)} trigger={<IconButton label={`Remove ${p.name}`}><Trash2 /></IconButton>} />
      </span>
    </li>
  )
}
