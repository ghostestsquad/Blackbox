# BLACKBOX AI — Cloudflare Pages Secure Package

## Included
- `index.html` — original BLACKBOX UI, renamed for Cloudflare Pages.
- `functions/api/chat.js` — same-origin Cloudflare Pages Function. It keeps the Gemini API key server-side and validates requests before forwarding them.
- `_headers` — basic browser security headers.

## Deploy to Cloudflare Pages (Git integration)
1. Upload the **contents of this folder** to the root of your GitHub repository. The `index.html` file must be at repository root.
2. In Cloudflare Dashboard, open **Workers & Pages → Create → Pages → Connect to Git** and select the repository.
3. Framework preset: **None**. Build command: leave empty. Build output directory: `/` (or `.` if the UI asks for a relative directory).
4. Deploy the site.
5. Open the Pages project → **Settings → Variables and Secrets** (or Functions/Environment variables, depending on dashboard layout).
6. Add a secret named exactly `GEMINI_API_KEY` and paste your NEW Gemini API key. Do not put the key in `index.html`, GitHub, or any public file.
7. Trigger a new deployment after adding the secret.

## Important: revoke the exposed key
The original uploaded HTML contained a Gemini API key. Treat it as compromised:
- Revoke/delete that old key in Google AI Studio / Google Cloud.
- Create a new key.
- Restrict the new key to the Generative Language API if the Google key settings offer API restrictions.
- Add it only as the Cloudflare Pages secret `GEMINI_API_KEY`.

## Add abuse protection
The browser calls `/api/chat`, so the key is hidden but the endpoint is public. In Cloudflare, create a WAF rate-limiting rule for your Pages hostname and path `/api/chat` (POST), with a modest per-IP request limit. This reduces automated abuse; do not assume hiding the key alone prevents quota abuse.

## Notes / limitations
- Chat sessions and selected model are stored only in the visitor's browser `localStorage`; there is no account system or cloud-synced chat history.
- Image generation still uses the third-party Pollinations public URL service from the original app. Its availability, policies, and limits are controlled by that provider, not Cloudflare.
- This package has not been deployed against your Cloudflare account or tested with your private Gemini key. After deployment, test a text prompt and image prompt.
- The original model choices `gemini-3.5-flash` and `gemini-3.1-flash-lite` have been retained.
- Static Pages hosting does not need cron-job.org to stay awake.
