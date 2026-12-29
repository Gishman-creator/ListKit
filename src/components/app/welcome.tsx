"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Mark } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { homeOf, type PersonRole } from "@/lib/types"

const TEXT: Record<PersonRole, [string, string]> = {
  sibling: ["Add what you need for school, and check back to see what will be bought.", "Start my list"],
  organizer: ["Open a term, choose who is in it, and invite the family.", "Open the lists"],
  father: ["Look through every list, and decline what won’t be bought. The total follows.", "See the lists"],
  viewer: ["Look through every list, and add or remove what the children need.", "See the lists"],
}

export function Welcome({ name, role, until }: { name: string; role: PersonRole; until: string }) {
  const [open, setOpen] = useState(true)
  const router = useRouter()
  const close = () => {
    setOpen(false)
    router.replace(homeOf(role), { scroll: false })
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent showCloseButton={false} className="gap-4 bg-primary p-7 text-white sm:p-8">
        <Mark tone="light" className="absolute -right-12 -bottom-14 h-60 opacity-10" />
        <DialogTitle className="relative text-4xl">Murakaza neza, {name}!</DialogTitle>
        <DialogDescription className="relative text-white/90">{TEXT[role][0]} You stay signed in here until {until}.</DialogDescription>
        <Button size="lg" className="relative self-start bg-highlight text-foreground hover:bg-highlight/85" onClick={close}>{TEXT[role][1]}</Button>
      </DialogContent>
    </Dialog>
  )
}
