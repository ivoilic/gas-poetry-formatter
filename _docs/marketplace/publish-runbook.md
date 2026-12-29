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

## 0. Host the homepage, privacy policy, and terms — DONE

GitHub Pages is enabled from `main` / root, and the site is live:

- https://ivoilic.github.io/gas-poetry-formatter/
- https://ivoilic.github.io/gas-poetry-formatter/privacy.html
- https://ivoilic.github.io/gas-poetry-formatter/terms.html

`.nojekyll` keeps the `_docs` asset paths working, so the 128 px icon is served
at `.../_docs/marketplace/assets/logo-128.png` (verified 200, image/png).

The domain owner confirmed `ivoilic.github.io` for Google. If Search Console
asks for an HTML verification file or meta tag, add it to the repo root and push
— Pages redeploys automatically.

## 1. Link the standard Google Cloud project — PROJECT READY, LINK MANUAL

Created with the active gcloud account (`ilicivo@gmail.com`):

```
Project ID:     poetry-formatter-52a89e
Project number: 70750041154
Enabled:        script.googleapis.com, appsmarket-component.googleapis.com
```

Linking the Apps Script project to a Cloud project has no public API, so this one
click is manual:

1. Open the script editor: `pnpm run open`.
2. **Project Settings → Google Cloud Platform (GCP) Project → Change project.**
3. Enter `poetry-formatter-52a89e` and confirm.
4. Reload the console: `https://console.cloud.google.com/?project=poetry-formatter-52a89e`

After linking, `clasp push` keeps working (Apps Script API is enabled), and the
consent screen / Marketplace SDK configuration below apply to this project. The
existing version/deployment are unchanged.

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
