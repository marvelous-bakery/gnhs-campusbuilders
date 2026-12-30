# Gumaca NHS Campus Builders

Static Campus Builders website on **Cloudflare Pages + Pages Functions + D1**. Netlify Forms and Netlify Functions have been removed.

## Public website
- `index.html` is the public single-page website.
- `logo.webp` and `img1.webp`–`img10.webp` are optimized images.
- Registration posts to `/api/register`, validates server-side, and stores records in Cloudflare D1.
- Fields: `fullName`, `gradeLevel`, `section`, `contact`, and `facebookUser`.

## Private registration workspace
The admin page is not linked from public navigation or footer: `/campus-ledger-7e2c9b4a.html`. It uses password sign-in and server-side authorization on every protected request. `noindex` and the hidden URL are not security controls; authentication is. The workspace lists/searches registrations, filters verified/spam, views details, exports the visible page to CSV, marks spam, restores, and permanently deletes records.

## Cloudflare setup
1. Create a Cloudflare D1 database named `gnhs-campusbuilders-db`.
2. In D1 Console, execute all SQL in `migrations/0001_initial.sql`.
3. Copy the D1 database ID into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`. In Pages → Settings → Functions → D1 database bindings, add binding name **`DB`** and select this database.
4. Connect `marvelous-bakery/gnhs-campusbuilders` to Cloudflare Pages. Use production branch `main`, no build command, and build output directory `.`.
5. Add Production secrets `CAMPUS_ADMIN_PASSWORD_HASH` and `CAMPUS_ADMIN_SESSION_SECRET`.
6. Generate the PBKDF2-SHA-256 password hash locally (Python 3; password input is not echoed):

```sh
python3 - <<'PY'
import base64, getpass, hashlib, secrets
password = getpass.getpass("Campus Builders admin password: ").encode()
salt = secrets.token_bytes(16)
digest = hashlib.pbkdf2_hmac("sha256", password, salt, 100_000, dklen=32)
print(f"pbkdf2-sha256$100000${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}")
PY
```

7. Generate a separate signing secret: `python3 -c 'import secrets; print(secrets.token_urlsafe(48))'`. Save both outputs as Cloudflare Secrets. Never commit the plaintext password. Deploy after configuring the binding and secrets.

## Security and data
- D1 is the source of truth; no Netlify API token or site ID is needed.
- Admin cookies are HMAC-signed, HttpOnly, Secure, SameSite=Strict, and expire after eight hours. Rotating the session secret invalidates existing sessions.
- Sign-in is throttled after five failures per hashed client IP in 15 minutes; raw IPs are not stored.
- Student contact details are personal information. Restrict Cloudflare/D1 access to trusted coordinators, export only when necessary, and delete old records according to school policy. Deletion is permanent.

## Local checks
Requires Node.js 20+: `npm test`. No frontend framework or build step is required.
