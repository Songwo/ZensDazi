# Auth configuration

## Overview

ZensDaZi currently uses two login paths:

- Main user login: GitHub OAuth or linux.do OIDC
- Admin login: direct superadmin username/password through Auth.js `Credentials`

Admin access can also still be granted to OAuth users through `AUTH_ADMIN_EMAILS`, but `/admin/login` now uses the dedicated superadmin credentials form.

---

## Quick start

1. Copy `.env.example` to `.env`
2. Fill `DATABASE_URL` and `AUTH_SECRET`
3. Create and fill GitHub OAuth credentials if you need public user login
4. Create and fill linux.do OIDC credentials if you need public user login
5. Set `AUTH_SUPERADMIN_USERNAME`
6. Generate `AUTH_SUPERADMIN_PASSWORD_HASH`
7. Optionally set `AUTH_SUPERADMIN_NAME`, `AUTH_SUPERADMIN_EMAIL`, and `AUTH_ADMIN_EMAILS`
8. Start the app and visit `/admin/login`

---

## Environment variables

### Database

- `DATABASE_URL`
  - Prisma database connection string

Example:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/zensdazi"
```

### NextAuth

- `AUTH_SECRET`
  - A long random secret used to sign auth state

Example:

```env
AUTH_SECRET="replace-with-a-long-random-string"
```

### GitHub OAuth

- `AUTH_GITHUB_ID`
- `AUTH_GITHUB_SECRET`

### linux.do OIDC

- `AUTH_LINUX_DO_ISSUER`
  - Default:

```env
AUTH_LINUX_DO_ISSUER="https://connect.linux.do"
```

- `AUTH_LINUX_DO_ID`
- `AUTH_LINUX_DO_SECRET`

### Superadmin credentials

- `AUTH_SUPERADMIN_USERNAME`
  - The username used on `/admin/login`
- `AUTH_SUPERADMIN_PASSWORD_HASH`
  - Required format: `scrypt:<salt-hex>:<derived-key-hex>`
- `AUTH_SUPERADMIN_NAME`
  - Optional display name shown inside the admin UI
- `AUTH_SUPERADMIN_EMAIL`
  - Optional email used to sync the admin user into Prisma
  - If omitted, the app falls back to `<username>@internal.zensdazi.local`

Example:

```env
AUTH_SUPERADMIN_USERNAME="superadmin"
AUTH_SUPERADMIN_NAME="ZensDaZi Superadmin"
AUTH_SUPERADMIN_EMAIL="superadmin@zensdazi.local"
AUTH_SUPERADMIN_PASSWORD_HASH="scrypt:<salt-hex>:<derived-key-hex>"
```

### Optional OAuth admin mapping

- `AUTH_ADMIN_EMAILS`
  - Optional comma-separated email list
  - Any OAuth user whose email matches one of these values will also be assigned the `ADMIN` role

Example:

```env
AUTH_ADMIN_EMAILS="you@example.com,second-admin@example.com"
```

---

## Generate the password hash

Run this command and replace the password string with your own:

```powershell
@'
const { randomBytes, scryptSync } = require("node:crypto");
const password = "replace-with-your-password";
const salt = randomBytes(16);
const key = scryptSync(password, salt, 64);
console.log("scrypt:" + salt.toString("hex") + ":" + key.toString("hex"));
'@ | node -
```

Copy the output into `AUTH_SUPERADMIN_PASSWORD_HASH`.

---

## Local callback URLs

If you run locally on `http://localhost:3000`, use:

### GitHub callback URL

```text
http://localhost:3000/api/auth/callback/github
```

### linux.do callback URL

```text
http://localhost:3000/api/auth/callback/linuxdo
```

---

## Production callback URLs

If your domain is `https://your-domain.com`, use:

### GitHub callback URL

```text
https://your-domain.com/api/auth/callback/github
```

### linux.do callback URL

```text
https://your-domain.com/api/auth/callback/linuxdo
```

---

## Admin behavior

- The admin login page at `/admin/login` only accepts the configured superadmin username/password
- Successful credentials login will upsert a Prisma user with `ADMIN` role and `ACTIVE` status
- If `AUTH_ADMIN_EMAILS` is configured, matching GitHub/linux.do users will also receive the `ADMIN` role
- If a logged-in user is not an admin and opens `/admin`, they are redirected to `/admin/login?denied=1`

### Role refresh behavior

Role assignment is recalculated during the auth/session flow. After changing `AUTH_ADMIN_EMAILS` or the superadmin identity, sign out and sign in again.

---

## Example `.env`

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/zensdazi"
AUTH_SECRET="replace-with-a-long-random-string"
AUTH_GITHUB_ID="your-github-client-id"
AUTH_GITHUB_SECRET="your-github-client-secret"
AUTH_LINUX_DO_ISSUER="https://connect.linux.do"
AUTH_LINUX_DO_ID="your-linuxdo-client-id"
AUTH_LINUX_DO_SECRET="your-linuxdo-client-secret"
AUTH_SUPERADMIN_USERNAME="superadmin"
AUTH_SUPERADMIN_NAME="ZensDaZi Superadmin"
AUTH_SUPERADMIN_EMAIL="superadmin@zensdazi.local"
AUTH_SUPERADMIN_PASSWORD_HASH="scrypt:<salt-hex>:<derived-key-hex>"
AUTH_ADMIN_EMAILS="you@example.com"
```

---

## Recommended verification flow

1. Fill `.env`
2. Start the app
3. Open `/admin/login`
4. Sign in with the configured superadmin username/password
5. Confirm you can reach `/admin/articles`
6. Optionally verify a non-admin OAuth user is redirected back to `/admin/login?denied=1`
