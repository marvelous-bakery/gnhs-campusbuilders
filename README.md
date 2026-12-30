# Gumaca NHS Campus Builders

Static Campus Builders website with Netlify Forms and a private registration workspace.

## Public site

- `index.html` is the public single-page website.
- `logo.webp` and `img1.webp`–`img10.webp` are optimized versions of the supplied images.
- The public registration form keeps the Netlify form name `registration` and the field names `fullName`, `gradeLevel`, `section`, `contact`, and `facebookUser`.

## Private registration workspace

The admin page is intentionally not linked from the public navigation or footer:

`/campus-ledger-7e2c9b4a.html`

It follows the private-dashboard approach used in the Marvelous Bakery project: an unlisted route, a password sign-in screen, and server-side authorization on every data request. The page is also marked `noindex` and disallowed in `robots.txt`. The hidden URL and crawler settings are not security controls by themselves; the password and protected function endpoints are the actual access controls.

After a successful sign-in, the workspace can:

- List registrations from the Netlify `registration` form.
- Search the loaded result page and filter verified or spam entries.
- View a student's submitted details.
- Export the visible result page to CSV.
- Mark a submission as spam, restore it as verified, or permanently delete it.

The dashboard manages the real Netlify Forms records. It does not create a separate student database or store a second copy of contact details. Netlify Forms remains the source of truth.

## Netlify setup

1. Connect this repository to the intended Netlify site and use the repository root as the publish directory. `netlify.toml` already declares `publish = "."` and `netlify/functions`.
2. In the Netlify project, open **Forms** and make sure form detection is enabled. Deploy this version once so Netlify can detect the static `registration` form. Submit one test registration and confirm it appears in the Netlify Forms tab before relying on the custom workspace.
3. Find the site's **Project ID** in Project configuration → General → Project information. Add it as the `NETLIFY_SITE_ID` environment variable.
4. Create a Netlify Personal Access Token from your Netlify user settings. Use an account that has access to this site, and keep the token private. Add it as the `NETLIFY_AUTH_TOKEN` secret.
5. Generate a password hash for the administrator password. Run this locally in a terminal; the password is entered without being echoed:

   ```sh
   python3 - <<'PY'
   import base64, getpass, hashlib, secrets
   password = getpass.getpass("Campus Builders admin password: ").encode()
   salt = secrets.token_bytes(16)
   iterations = 100_000
   digest = hashlib.pbkdf2_hmac("sha256", password, salt, iterations, dklen=32)
   print(f"pbkdf2-sha256${iterations}${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}")
   PY
   ```

   Add the printed value as the `CAMPUS_ADMIN_PASSWORD_HASH` secret. Do not put the plaintext password in the repository.
6. Generate a separate signing secret:

   ```sh
   python3 -c 'import secrets; print(secrets.token_urlsafe(48))'
   ```

   Add the output as the `CAMPUS_ADMIN_SESSION_SECRET` secret. It must be at least 32 characters. Changing this secret invalidates every existing dashboard session.
7. Set these four variables/secrets for the **Production** deploy context:

   | Variable | Type | Purpose |
   |---|---|---|
   | `NETLIFY_SITE_ID` | Variable | Netlify Project ID / API site ID |
   | `NETLIFY_AUTH_TOKEN` | Secret | Token used by the server function to read and manage form submissions |
   | `CAMPUS_ADMIN_PASSWORD_HASH` | Secret | Salted PBKDF2-SHA-256 administrator password hash |
   | `CAMPUS_ADMIN_SESSION_SECRET` | Secret | HMAC signing key for short-lived admin cookies |

8. Trigger a new deploy after setting the environment values. Open the unlisted dashboard URL above and sign in.

## Security notes

- The Netlify API token and password hash are read only by Netlify Functions. They are never sent to browser JavaScript.
- Admin cookies are `HttpOnly`, `Secure` on HTTPS, `SameSite=Strict`, and expire after eight hours. All protected API calls verify the signed session on the server. Signing out clears the browser cookie; rotating `CAMPUS_ADMIN_SESSION_SECRET` revokes all sessions.
- Failed login attempts are not persisted or rate-limited by this static-only implementation. Use a strong, unique admin password and keep the dashboard URL private. For stricter protection, place the workspace behind Netlify's additional access-control layer or add a persistent auth/rate-limit store.
- Do not collect sensitive information that is not necessary for Campus Builders registration. Netlify Forms can contain student contact details; restrict Netlify account access to trusted coordinators, export only when needed, and remove old submissions according to your school's data-handling rules.
- Deleting a submission is permanent. Export a backup from Netlify first if records must be retained.
- A `noindex` directive or hidden route is not a substitute for authentication. The server functions remain protected even if someone discovers the URL.

## Local checks

Run the unit tests with Node.js 20 or newer:

```sh
npm test
```

The site is static and uses no frontend framework. No build step is needed.
