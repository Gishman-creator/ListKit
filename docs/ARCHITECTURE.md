# How ListKit is built

Pages are React Server Components that read the database directly. Everything that changes data is a server action. There is no separate API, apart from the two addresses Google sign-in needs.

## Where things are

| Path | What it holds |
|---|---|
| `src/app/actions.ts` | Lists, declines, materials, people and terms |
| `src/app/account-actions.ts` | Signing in, invitations and settings |
| `src/app/api/auth/google/` | The trip to Google and back |
| `src/app/[role]/` | Pages for the organizer and parents |
| `src/app/me/` | A sibling's own list |
| `src/lib/types.ts` | Roles, permissions, and the sums every page uses |
| `src/lib/data.ts` | Everything that reads lists, including who is in a term |
| `src/lib/session.ts` | Who is signed in, which pages they may open, and the limits on guessing |
| `src/lib/auth.ts` | Passwords, invitation links and Google |
| `src/lib/export.ts` | Spreadsheets and images, made in the browser |
| `src/lib/spreadsheet.ts` | Colours, layout and formulas of the .xlsx, .xls and .ods files, which the free SheetJS leaves out |
| `src/components/app/install.tsx`, `src/app/manifest.ts`, `public/sw.js` | Installing it as an app |
| `scripts/schema.sql`, `scripts/setup.mjs` | The tables, and upgrades for older databases |
| `data/materials.json` | The starting materials with their prices |

## Tables

- `terms`: exactly one is current (`is_open`). `locked_at` is set while the lists are locked.
- `children`: everyone who uses ListKit, with their role. `permissions` holds what a parent may do, such as `view,decline,lock`. One row is the All list (`is_shared`): it is in every term and nobody signs in as it.
- `term_people`: who has a list in which term.
- `materials`: what can be added, in both languages, each with one recommended price.
- `items`: one material on one person's list in one term. `price` is for one piece, and `declined_qty` says how many of `qty` won't be bought. `price_was` and `price_by` are set when someone other than the sibling changes the price, and emptied when it goes back.
- `invites`, `sessions`, `join_attempts`: signing in. See [Security](SECURITY.md).

## Rules worth knowing

- Total = (quantity − declined) × price. Nothing else changes it.
- Adding something already on a list leaves it as it is, so nobody can undo a decline by adding it again.
- A sibling's price becomes the recommended one. The organizer's and parents' only fill a missing price. Fees are never shared.
- An item on the All list counts once in the family total, and in no sibling's total.
- A page opens with `enter(role, permission)` and an action starts with `may(permission)`. To add a permission, add it to `PERMISSIONS` in `types.ts` and check it in both places.
- A person who is removed keeps their lists in past terms.
- An open page picks up other people's changes every 20 seconds.
