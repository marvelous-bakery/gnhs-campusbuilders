# Gumaca NHS Campus Builders

Static Campus Builders website on **Cloudflare Pages + Pages Functions + D1**. Netlify Forms and Netlify Functions are being replaced.

> **Deployment note:** The Cloudflare API and D1 backend are committed. Before deploying, add the public and admin frontend files from the Cloudflare conversion bundle: `index.html`, `campus-ledger-7e2c9b4a.html`, `campus-ledger.css`, `campus-ledger.js`, and the optimized WebP assets.

## Architecture
- Public registration posts to `/api/register`; the server validates and saves records in D1.
- Private workspace: `/campus-ledger-7e2c9b4a.html` (not linked from public navigation).
- Protected endpoints: `/api/admin-session` and `/api/admin/submissions`.
- D1 is the source of truth; no Netlify API token or Site ID is required.

## Cloudflare setup
1. Create a D1 database named `gnhs-campusbuilders-db`.
2. Execute all SQL in `migrations/0001_initial.sql` using D1 Console.
3. In Pages → Settings → Functions → D1 database bindings, add binding name **`DB`** and select the database.
4. Connect this repository to Cloudflare Pages. Use production branch `main`, no build command, and build output directory `.`.
5. Add Production secrets `CAMPUS_ADMIN_PASSWORD_HASH` and `CAMPUS_ADMIN_SESSION_SECRET`.
6. Generate the PBKDF2-SHA-256 password hash locally (Python 3; password input is not echoed):

```sh
python3 - <<'PY'
import base64, getpass, hashlib, secrets
password = getpass.getpass("Campus Builders admin password: ").encode()
salt = secrets.token_bytes(16)
digest = hashlib.pbkdf2_hmac("sha256", password, salt, 100_000, dklen=32)
print(f"pbkdf2-sha256$100000$${base64.b64encode(salt).decode()}$${base64.b64encode(digest).decode()}")
PY
```

7. Generate a separate signing secret with `python3 -c 'import secrets; print(secrets.token_urlsafe(48))'`. Save both outputs as Cloudflare Secrets. Never commit the plaintext password.

## Security and data
- Admin cookies are HMAC-signed, HttpOnly, Secure, SameSite=Strict, and expire after eight hours. Rotating the session secret invalidates existing sessions.
- Sign-in is throttled after five failures per hashed client IP in 15 minutes; raw IPs are not stored.
- Student contact details are personal information. Restrict Cloudflare/D1 access to trusted coordinators, export only when necessary, and delete old records according to school policy.
- Deleting a registration is permanent. Export a CSV backup first if the record must be retained.

## Local checks
Requires Node.js 20+: `npm test`. No frontend framework or build step is required.
