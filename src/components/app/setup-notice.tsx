import { Logo } from "@/components/logo"

/** Shown until the Turso address is filled in, so a fresh copy explains itself instead of crashing. */
export function SetupNotice() {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-5 p-6">
      <Logo />
      <h1 className="text-3xl wide">Connect the Turso database</h1>
      <ol className="grid list-decimal gap-3 pl-5">
        <li>Create a database on turso.tech, then copy its URL and create a token.</li>
        <li>Open <code className="rounded bg-muted px-1">.env.local</code> in this project and fill in both lines.</li>
        <li>Run <code className="rounded bg-muted px-1">npm run db:setup</code>, then start the app again.</li>
      </ol>
    </main>
  )
}
