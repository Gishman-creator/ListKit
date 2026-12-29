# How ListKit is built

Pages are React Server Components that read the database directly. Everything that changes data is a server action. There is no separate API, apart from the two addresses Google sign-in needs.

## Where things are

| Path | What it holds |
|---|---|
| `src/app/actions.ts` | Lists, declines, materials, people and terms |
| `src/app/account-actions.ts` | Signing in, invitations and settings |
| `src/app/api/auth/google/` | The trip to Google and back |
| `src/app/[role]/` | Pages for the organizer, father and viewer |
| `src/app/me/` | A sibling's own list |
| `src/lib/data.ts` | Everything that reads lists, including who is in a term |
| `src/lib/session.ts` | Who is signed in, which pages they may open, and the limits on guessing |
| `src/lib/auth.ts` | Passwords, invitation links and Google |
| `src/lib/export.ts` | Spreadsheets and images, made in the browser |
| `src/components/app/install.tsx`, `src/app/manifest.ts`, `public/sw.js` | Installing it as an app |
| `scripts/schema.sql`, `scripts/setup.mjs` | The tables, and upgrades for older databases |
| `data/materials.json` | The starting materials with their prices |

## Tables

- `terms`: exactly one is current (`is_open`). `locked_at` is set while Father reviews.
- `children`: everyone who uses ListKit, with their role. One row can be a list shared by everyone (`is_shared`).
- `term_people`: who has a list in which term.
- `materials`: what can be added, in both languages, each with one recommended price.
- `items`: one material on one person's list in one term. `price` is for one piece, and `declined_qty` says how many of `qty` won't be bought.
- `invites`, `sessions`, `join_attempts`: signing in. See [Security](SECURITY.md).

## Rules worth knowing

- Total = (quantity − declined) × price. Nothing else changes it.
- Adding something already on a list leaves it as it is, so nobody can undo a decline by adding it again.
- A sibling's price becomes the recommended one. The organizer's and viewer's only fill a missing price. Fees are never shared.
- A person who is removed keeps their lists in past terms.
- An open page picks up other people's changes every 20 seconds.
