# Putting ListKit online

Any host that runs Next.js works. With [Vercel](https://vercel.com):

1. Import the repository.
2. Add everything from `.env.example` under Environment Variables. Set `APP_URL` to the address ListKit gets, such as `https://listkit.example.com`, without a slash at the end. If it is missing or still says `localhost`, ListKit uses the address Vercel gave the project.
3. Deploy.
4. In Google Cloud Console, add the new address to the OAuth client: the origin is that address, and the redirect URI is the same followed by `/api/auth/google/callback`.
5. For a new database, run `npm run db:setup` once on your computer with that database in `.env.local`.
6. Record it: `npm run version:next -- "release: ListKit is online"` makes it v1.0.0.

Invitation links made before `APP_URL` changed still point to the old address, so make new ones on the People page.

## Upgrading

Run `npm run db:setup` before deploying a version that changes the tables. It adds what is missing and leaves the rest alone.

## Backups

Turso keeps backups of its own; see its dashboard for how far back your plan goes.
