<p align="center"><img src="public/icons/icon-192.png" width="96" alt="ListKit"></p>

# ListKit

One school list for the whole family. The organizer opens a term, each sibling adds what they need with a price, and a parent declines what won't be bought. Everything that isn't declined counts in the total.

It works on phones and computers, can be installed as an app, and shows material names in English or Kinyarwanda.

## What it does

- **Lists by term.** Only the current term can be changed. Past terms stay for looking back, and a new one can start as a copy.
- **The All list.** What all the siblings need, bought once and counted once, like the All column of a spreadsheet. Siblings see it below their own list.
- **Parents with permissions.** The organizer chooses what each parent can do.
- **Shared prices.** When one sibling prices something, the next one gets that price filled in and can change it. School fees stay private.
- **Declining.** In full or in part (1 pair of shoes out of 2), one at a time, several together, or from the full table.
- **Declining a price.** Whoever may decline can also turn down only the price and type a new one. The table and the sibling's own list then show what it was and who changed it.
- **Locking.** The organizer or a parent can lock every list during a review. Declining still works.
- **Exports.** The full table as .xlsx, .xls or .ods with colours and formulas, or as .csv, .png or .jpg. Each list as an image, after a preview.
- **Signing in.** Six-character codes for siblings; Google or a password for everyone else, by invitation.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui on Base UI, and Turso (libSQL).

## Run it

You need Node.js 22 or newer and a free [Turso](https://turso.tech) database.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in:

   | Name | What it is |
   |---|---|
   | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | From the database's page on Turso |
   | `APP_URL` | Where ListKit runs, without a slash at the end. Invitation links and Google use it |
   | `ORGANIZER_NAME`, `ORGANIZER_EMAIL` | The main organizer, who never needs an invitation |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Without them the Google buttons are hidden |

3. `npm run db:setup` creates the tables, the starting materials and the organizer. It is safe to run again: it never overwrites anything.
4. `npm run dev`, then open http://localhost:3100
5. If you left Google out, `npm run organizer:link` prints a link where the organizer chooses a password.

For Google, make a "Web application" OAuth client in Google Cloud Console. The authorized JavaScript origin is the value of `APP_URL`, and the authorized redirect URI is the same followed by `/api/auth/google/callback`.

## Who can do what

| | Organizer | Parent | Sibling |
|---|---|---|---|
| Opens at | `/organizer` | `/parent` | `/me` |
| Signs in with | Google or password | Google or password | Code, Google or password |
| Has a list | if they want one | no | yes |
| Sees every list | yes | *See every list* | their own and the All list |
| Adds, edits and removes items | every list | *Edit siblings’ lists* | their own, until declined |
| Changes the All list | yes | *Edit the All list* | no |
| Declines, and puts back | yes | *Decline materials* | no |
| Locks the lists | yes | *Lock the lists* | no |
| Changes materials and prices | yes | *Edit materials and prices* | can add a missing material |
| Manages people, permissions and terms | yes | no | no |

What is in *italics* is a permission. The organizer ticks or unticks each one for each parent on the People page, and it counts from the parent's next click. A new parent starts with seeing, declining and locking. Nothing works without *See every list*. Changing something that was declined also needs *Decline materials*.

Every page and every action checks this on the server.

## Install it on a phone

Once ListKit is online on an `https` address, phones that can install it show an **Install ListKit** bar at the top, and Settings has the same option. On an iPhone, use the browser's Share button, then Add to Home Screen. ListKit needs a connection: lists are never stored on the device.

## Tests

```
npm test
```

It builds ListKit, then runs three files, two at a time. It takes a few minutes. Each starts its own copy on a throwaway database with made-up people, so your own data is never touched. Chrome or Edge has to be installed.

| File | Checks |
|---|---|
| `tests/app.test.mjs` | What each role does, from signing in to exporting |
| `tests/buttons.test.mjs` | Every kind of button on every page, on a computer and a phone, and installing |
| `tests/security.test.mjs` | Every action called directly by people who may not use it, sign-in, invitations and guessing |

## More

- [How it is built](docs/ARCHITECTURE.md)
- [Security](docs/SECURITY.md)
- [Putting it online](docs/DEPLOYMENT.md)
- [Version history](docs/VERSION-HISTORY.md)

A new feature raises the middle number of the version, anything else the last one, and going online makes it v1.0.0. `npm run version:next -- "feat: ..."` records a change.
