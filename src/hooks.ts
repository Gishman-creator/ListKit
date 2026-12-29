"use client"
import { useCallback, useTransition } from "react"
import { toast } from "sonner"
import type { Result } from "@/lib/types"

/** Runs a server action, shows what went wrong, and says whether it worked. */
export function useRun() {
  const [pending, start] = useTransition()
  const run = useCallback(
    (action: () => Promise<Result>, after?: () => void) =>
      start(async () => {
        try {
          const r = await action()
          if (r.ok) after?.()
          else toast.error(r.error)
        } catch {
          toast.error("Not saved. Check the connection and try again.")
        }
      }),
    []
  )
  return [pending, run] as const
}
