# Security

Found a problem? Please contact the owner privately through their [GitHub profile](https://github.com/Gishman-creator) instead of opening an issue.

## What protects the lists

- **Roles are checked on the server**, in every page and every action, from the session and never from the page.
- **Permissions are read again on every request**, so taking one back works at once, without signing the parent out. Only the organizer can change them.
- **Siblings only receive their own list and the All list.** Other siblings' fees, codes and emails are never sent to them.
- **Sessions** last 30 days. The cookie can't be read by scripts, and the database only holds its hash.
- **Passwords** are stored with scrypt and a random salt. An unknown email and a wrong password get the same answer.
- **Invitation links** work once, for 7 days, and only the newest one works. Only their hash is stored.
- **Google sign-in** uses PKCE, state and a nonce, and only accepts verified emails that are already on the People page.
- **Guessing** stops after 10 wrong tries in 10 minutes, from one address or on one account. Codes also stop after 300 wrong tries from everywhere together.
- **Browser rules** let only ListKit's own files load, and stop other sites from showing it inside their pages.
- **Exports** can't run formulas hidden in a material's name.

## What to know

- A code has six characters and is all a sibling needs, so treat it like a password. The organizer can replace one at any time, which signs out every device that used it.
- Someone who guesses on purpose can use up the 300 tries and block signing in with a code for up to ten minutes. People already signed in are not affected.
- The limit per address trusts the `x-forwarded-for` header, so run ListKit behind a host that sets it itself.
- The script rule allows inline scripts, because Next.js puts its own in each page.

## Keys

Keys belong in `.env.local`, which git ignores, like `data/*.local.json`. If one is ever published, make a new one straight away.
