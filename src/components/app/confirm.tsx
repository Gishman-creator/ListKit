"use client"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useState } from "react"
import { useRun } from "@/hooks"
import type { Result } from "@/lib/types"

type Props = { trigger: React.ReactElement; title: string; text: string; action: string; danger?: boolean; run: () => Promise<Result>; after?: () => void }
export function Confirm({ trigger, title, text, action, danger, run, after }: Props) {
  const [open, setOpen] = useState(false)
  const [pending, go] = useRun()
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={trigger} />
      <AlertDialogContent>
        <AlertDialogHeader className={danger ? "bg-destructive" : ""}>
          <AlertDialogTitle>{title}</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription>{text}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={danger ? "destructive" : "default"} disabled={pending} onClick={() => go(run, () => { setOpen(false); after?.() })}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
