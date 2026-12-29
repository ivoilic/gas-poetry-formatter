# Publish to the Google Workspace Marketplace

The code side is done: version **1** and a Marketplace deployment exist. The
remaining steps are in the Google Cloud console (they require your account and
cannot be scripted from this repo).

| Item                      | Value                                                                        |
| :------------------------ | :--------------------------------------------------------------------------- |
| Apps Script project       | `1ka2OeL43iJ0a6qiIb96HrQOQ8sB7J-YrMRZwBMqlZkx25zBJAuxHlT84`                  |
| Version                   | `1` — "Poetry Formatter 1.0.0"                                               |
| Marketplace deployment ID | `AKfycbyAqNd9Pf30E9jfD4szKX2-d2VGFlB6-Jh14j5H-DIImuX8qhjlEcIQdHDgwJy2RUS0dA` |
| Store listing copy        | [`listing.md`](listing.md)                                                   |
| Logo                      | `assets/logo-128.png`                                                        |
| Screenshots               | `assets/screenshot-*.png` (replace with real Docs captures first)            |

## 0. Host the homepage, privacy policy, and terms

The repo root now contains `index.html`, `privacy.html`, `terms.html`, and
`.nojekyll`.

1. GitHub → repo → **Settings → Pages** → Source: **Deploy from a branch** →
   Branch `main`, folder `/ (root)` → Save.
2. Wait for the deployment; check:
   - `https://ivoilic.github.io/gas-poetry-formatter/`
   - `https://ivoilic.github.io/gas-poetry-formatter/privacy.html`
   - `https://ivoilic.github.io/gas-poetry-formatter/terms.html`
3. In [Google Search Console](https://search.google.com/search-console), add
   property `https://ivoilic.github.io/` (URL prefix) and verify it (Google
   provides an HTML file or meta tag; tell me and I'll commit it). OAuth
   verification requires ownership of the privacy-policy/homepage domain.

## 1. Link a standard Google Cloud project

The add-on currently uses an Apps Script-managed project, which cannot be used
with the Marketplace SDK.

1. Open the script editor: `pnpm run open`.
2. **Project Settings → Google Cloud Platform (GCP) Project → Change project.**
3. Create/select a standard project, e.g. `poetry-formatter`.
4. In [Google Cloud Console](https://console.cloud.google.com/) for that project,
   enable **Apps Script API** (clasp keeps working) and later
   **Google Workspace Marketplace SDK**.

## 2. OAuth consent screen

In Cloud Console → **APIs & Services → OAuth consent screen** (External):

- App name: **Poetry Formatter**
- User support email: your address (it becomes the listing's support contact)
- App logo: `assets/logo-128.png`
- Application home page, privacy policy, terms: the GitHub Pages URLs above
- Authorized domains: `ivoilic.github.io`
- Scopes: `.../auth/documents.currentonly`, `.../auth/script.container.ui`
- Developer contact: your address

Publish the app (it starts in "Testing"). `documents.currentonly` is a
**sensitive** scope for external users, so Google requires OAuth verification
before the listing can be public — see step 5.

## 3. Google Workspace Marketplace SDK

In Cloud Console → **APIs & Services → Enable APIs → Google Workspace
Marketplace SDK**, then open **Marketplace SDK → App configuration**:

1. **Docs add-on**, using the deployment ID above (not the `@HEAD` one).
2. Store listing (copy in `listing.md`): name, descriptions, category
   Productivity, free, all regions, support/privacy/terms URLs, 128×128 icon,
   1280×800 screenshots.
3. Save, then **Publish** and submit the draft for review.

## 4. Versioning

Any code change after this point needs a new version and deployment, and the
deployment ID in the SDK config updated:

```bash
pnpm run push
pnpm exec clasp create-version "Poetry Formatter 1.0.x"
pnpm exec clasp create-deployment --versionNumber <n> --description "Poetry Formatter 1.0.x"
```

## 5. OAuth verification (the long pole)

Because of `documents.currentonly`, submit the app for **OAuth verification**
from the consent screen ("Publish app" / "Prepare for verification"):

- Privacy policy and terms URLs (live above)
- Scope justification (in `listing.md`)
- **Demo video** (YouTube, unlisted is fine, 2–3 minutes). Suggested script:
  1. Install the add-on from the Marketplace (or the test deployment).
  2. Show the OAuth consent screen and that only _current document_ + _UI_ are
     requested; accept.
  3. Open a Doc → **Extensions → Poetry Formatter**; create a Crown template.
  4. Type a line; show Auto Format updating the linked copy.
  5. Open the Format preview, apply, then show a conflict being resolved.
  6. Show that the poem content stays in the document (no network calls).
- Respond to reviewer questions; timeline is typically days to a few weeks for a
  sensitive scope (CASA is not required for `documents.currentonly`).

## 6. After approval

- The listing becomes installable from the Marketplace for any Google account.
- Keep the test deployment for your own development; it and the public listing
  can coexist.
- Users install once and then use **Extensions → Poetry Formatter** in any doc.
