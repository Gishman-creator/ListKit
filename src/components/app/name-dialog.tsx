"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRun } from "@/hooks"
import type { Result } from "@/lib/types"

type Props = { title: string; label: string; value: string; save: (v: string) => Promise<Result>; trigger: React.ReactElement; hideName?: boolean; children?: React.ReactNode }
export function NameDialog({ title, label, value, save, trigger, hideName, children }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(value)
  const [pending, run] = useRun()
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setName(value) }}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <form className="flex min-h-0 flex-col" onSubmit={(e) => { e.preventDefault(); run(() => save(name), () => setOpen(false)) }}>
          <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
          <DialogBody>
            {!hideName && (
              <div className="grid gap-1.5">
                <Label htmlFor="edit-name">{label}</Label>
                <Input id="edit-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            {children}
          </DialogBody>
          <DialogFooter><Button type="submit" disabled={pending || !name.trim()}>Save</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
