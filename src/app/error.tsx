"use client"
import { Button } from "@/components/ui/button"

export default function ErrorPage() {
  return (
    <main className="mx-auto grid max-w-md flex-1 content-center justify-items-start gap-4 p-6">
      <h1 className="text-3xl wide">The lists couldn’t be opened</h1>
      <p>Check the internet connection. If this is a new database, run <code className="rounded bg-muted px-1">npm run db:setup</code> first.</p>
      <Button onClick={() => location.reload()}>Try again</Button>
    </main>
  )
}
