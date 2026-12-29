// Stands in for Google's token address, so signing in with Google can be tested without a real account.
const real = globalThis.fetch
globalThis.fetch = async (to, options) => {
  if (!String(to?.url ?? to).startsWith("https://oauth2.googleapis.com/token")) return real(to, options)
  const claims = JSON.parse(Buffer.from(new URLSearchParams(options.body).get("code"), "base64url"))
  const id = { iss: "https://accounts.google.com", aud: "test-client", exp: Date.now() / 1000 + 600, email_verified: true, ...claims }
  return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(id)).toString("base64url")}.x` })
}
