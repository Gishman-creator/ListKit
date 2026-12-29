"use client"
import { useActionState, useRef, useState } from "react"
import { join } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { CODE_LENGTH, cleanCode } from "@/lib/types"

export function JoinForm() {
  const [error, action, pending] = useActionState(join, null)
  const [code, setCode] = useState("")
  const form = useRef<HTMLFormElement>(null)
  return (
    <form ref={form} action={action} className="grid gap-5">
      <InputOTP
        name="code" autoFocus maxLength={CODE_LENGTH} value={code} inputMode="text" autoCapitalize="characters" autoComplete="off" aria-label="Your code"
        aria-invalid={!!error} aria-describedby="code-error" pasteTransformer={cleanCode}
        onChange={(v) => setCode(cleanCode(v))} onComplete={() => setTimeout(() => form.current?.requestSubmit())}
      >
        {[0, 3].map((from) => (
          <InputOTPGroup key={from} className={from ? "ml-3" : ""}>
            {[0, 1, 2].map((i) => <InputOTPSlot key={i} index={from + i} />)}
          </InputOTPGroup>
        ))}
      </InputOTP>
      <p id="code-error" role="alert" className="font-semibold text-destructive empty:hidden">{pending ? "" : error}</p>
      <Button type="submit" size="lg" className="justify-self-start" disabled={pending || code.length < CODE_LENGTH}>{pending ? "Checking" : "Open ListKit"}</Button>
    </form>
  )
}
