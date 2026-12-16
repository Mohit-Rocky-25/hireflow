# Security policy

## Supported versions

Only the current `main` branch, deployed at https://hireflowco.vercel.app, receives security fixes.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's **Report a vulnerability** form on this repository's
**Security** tab. Do not open a public issue for an unpatched problem.

Include what you found, how to reproduce it and the impact you expect. You will get an acknowledgement within
three working days, and a fix or a plan before anything is made public.

## Security model

### Data and privacy

- Resume parsing and scoring run in the browser. A resume leaves the device only when a signed-in user saves it or asks for AI reading.
- Before AI reading, names, email addresses, phone numbers and links are removed in the browser and again on the server.
- Every Postgres table has row-level security limited to the owner's `auth.uid()`, and grants are restricted to the operations each table needs (`supabase/migrations/`).
- Uploaded files go to a private Storage bucket with per-user folder policies.
- `erase_my_data()` deletes every row a user owns; the client also deletes their stored files.

### Secrets

- AI provider keys and server settings exist only as server environment variables. Browser variables use the `VITE_` prefix and hold only public values (the Supabase URL and publishable key).
- A pre-commit hook (`.githooks/pre-commit`) and CI scan every change for keys, tokens and private keys; a build-time scan checks the bundle for leaked secrets.
- `.env` files are ignored by git; `.env.example` lists names only.

### AI endpoint

- `POST /api/ats/extract` requires a valid Supabase access token in production.
- Per-account daily caps are stored as salted hashes of the user id and date, shared across instances through Upstash Redis.
- Requests are size-limited and time-limited. Providers are configured for free tiers, and OpenRouter accepts only `:free` model ids.
- AI output is never trusted: quotes must match the resume verbatim and be confirmed by the rule engine before they affect a score.

### Web application

- Strict Content-Security-Policy, `X-Frame-Options: DENY`, HSTS, `nosniff`, a restrictive Permissions-Policy and referrer policy (`vercel.json`).
- File uploads are checked by content signature, size (5 MB), page count and parse time; DOCX archives are checked for path traversal.
- External links use `rel="noopener noreferrer"`; URLs are sanitised to block script schemes; CSV exports are protected against formula injection.

### Verification

`npm run security:check` runs the secret scan, dependency audit, bundle scan and an AI red-team suite.
Security regression tests live in `src/__tests__/security/` and `tests/`.
