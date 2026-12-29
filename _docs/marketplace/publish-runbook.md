# Publish to the Google Workspace Marketplace

The code side is done: version **1** and a Marketplace deployment exist. The
remaining steps are in the Google Cloud console (they require your account and
cannot be scripted from this repo).

| Item                      | Value                                                                        |
| :------------------------ | :--------------------------------------------------------------------------- |
| Apps Script project       | `1ka2OeL43iJ0a6qiIb96HrQOQ8sB7J-YrMRZwBMqlZkx25zBJAuxHlT84`                  |
| Version                   | `2` — "Poetry Formatter 1.0.1 (post-GCP link)"                               |
| Marketplace deployment ID | `AKfycbyOiZrljUzGOiDna6n8omNGbpz0ZCIucfhiZ9DoVvxnQ9Tg9Hj1dQvC5gknEBtuvG61hA` |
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

## 1. Link the standard Google Cloud project — DONE

Linked to the Apps Script project and verified: `pnpm run push` succeeded after
the switch, and a fresh version/deployment was created against the linked project:

```
Project ID:     poetry-formatter-52a89e
Project number: 70750041154
Enabled:        script.googleapis.com, appsmarket-component.googleapis.com
Version:        2
Deployment:     AKfycbyOiZrljUzGOiDna6n8omNGbpz0ZCIucfhiZ9DoVvxnQ9Tg9Hj1dQvC5gknEBtuvG61hA
```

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

1. **Docs add-on** (editor add-on), filled as:
   - **Project Script ID**: `1ka2OeL43iJ0a6qiIb96HrQOQ8sB7J-YrMRZwBMqlZkx25zBJAuxHlT84`
   - **Script version**: `2` (the numeric version, not the deployment ID)

   Editor add-ons use **script ID + numeric version**. The **Deployment ID** field
   belongs to the _Google Workspace add-on_ integration (card-based); this project
   is an editor add-on, so it should stay empty. Verified via the Apps Script API:
   deployment `AKfycbyOi…` exists, points at version 2, and has one `ADD_ON`
   entry point — if the editor form ever asks for it, that is the correct value,
   and a truncated paste is the usual cause of "Failed to get details".
   - **OAuth Scopes**: keep `userinfo.email` / `userinfo.profile`, and add
     `https://www.googleapis.com/auth/documents.currentonly` and
     `https://www.googleapis.com/auth/script.container.ui`.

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
# then update the deployment ID in the Marketplace SDK app configuration
```

## 5. OAuth verification (the long pole)

In the Marketplace SDK app configuration, a scope can show an **"Unverified"**
badge with the note "You can still save your app as a draft, but you're not able
to publish your draft app listing." That is expected before the app is verified:
save the draft, complete the store listing, then submit OAuth verification; the
badge clears after approval and you can publish.

Because of the document and container-UI scopes, submit the app for **OAuth
verification** from the consent screen ("Publish app" / "Prepare for
verification"):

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

## Review status

**Submitted for review.** While it is pending:

- Track the listing in **Marketplace SDK → App configuration / Store listing**
  (status shows Draft/In review/Published).
- OAuth verification has its own status in **Google Auth platform → Verification
  centre**; approval there is what clears the "Unverified" scope badge.
- Google sends decisions to the support email and the project owner's address.
  Check spam.

### If the reviewer asks for changes

Common bounces for this app:

- screenshots that do not show the add-on inside Google Docs (the dev captures
  are placeholders — replace them with real sidebar-in-Docs screenshots);
- scope mismatch between the Marketplace SDK form, the manifest, and the consent
  screen's Data access page;
- privacy policy/terms/homepage unreachable without login (they are public now);
- missing demo video (OAuth verification).

After a change, re-submit and mention the previous review ID.

### After approval

- The "Unverified" badge clears and the listing can be published.
- Later code changes require a **new version + deployment**; update the version
  number in the Marketplace SDK config (editor add-ons use the numeric version)
  and the deployment if the add-on is ever switched to a Workspace add-on.
- Do not delete version 2 until the listing points at a newer version.
