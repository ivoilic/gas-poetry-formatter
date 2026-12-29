# clasp + Vite Development Guide (Editor Add-on)

This project is a **Google Docs Editor Add-on**: a standalone Apps Script project
with an `addOns.docs` manifest. It has no `doGet`, no web app deployment, and no
per-document binding; the UI opens in the document's right-side panel from an
Extensions submenu.

- Source: https://developers.google.com/apps-script/guides/bound
- Source: https://github.com/google/clasp/blob/master/README.md#create

## First-time setup [MUST]

1. Log in to clasp:

   ```bash
   pnpm exec clasp login
   ```

2. Point clasp at the add-on project:

   ```bash
   pnpm exec clasp clone-script <scriptId>
   ```

   (or `pnpm exec clasp create-script --rootDir dist --title "Poetry Formatter"`
   for a brand-new project, then add the `addOns` block to
   `src/gas/appsscript.json`).

3. Confirm that `.clasp.json` has `rootDir` set to `dist`.

> `.clasp.json` is gitignored. Do not commit it.
> An add-on is a **standalone** project; never bind it with `--parentId`.

## Development cycle [MUST]

1. **Edit code**: browser code lives in `src/web/`, Apps Script code in
   `src/gas/`.
2. **Self-tests**:
   ```bash
   pnpm run test:gas
   ```
   (`pnpm test` runs all four suites.)
3. **Build + push**:
   ```bash
   pnpm run push
   ```
   `pnpm run build` produces `dist/` (`index.html` plus every `.gs` file), then
   `clasp push --force` runs.
4. **Install once per account**: in the Apps Script editor, **Deploy → Test
   deployments**, open the gear (Select type) and choose **Editor Add-on** (not
   the default "Google Workspace Add-on" — that type is card-based and cannot run
   this HTML sidebar UI), then **Install** and approve the prompt.
5. **Verify**: in any document, **Extensions → Poetry Formatter → Open Poetry
   Formatter**.

## About deployment

- A test deployment serves the **current project head**, so `clasp push` is live
  without creating a version or redeploying. Create a version/deployment only
  when publishing to the Marketplace.
- `clasp deploy` / `clasp list-deployments` are only needed to publish an Editor
  Add-on (post-MVP).

## Development notes [SHOULD]

- **Access**: each user authorizes the add-on for their own account; it only
  receives the current document scope. A view-only document still opens the
  panel, but writes fail with `READ_ONLY_ACCESS`.
- **Do not add a `webapp` block.** Scopes stay at `documents.currentonly` and
  `script.container.ui`.
- **Server functions**: `onOpen`, `openFormatter`, and `api*` are top-level
  functions without `export`. Do not use ESM imports or exports inside
  `src/gas/`.
- **HTML delivery**: `HtmlService.createHtmlOutputFromFile("index")` serves the
  pushed `dist/index.html` (source: `src/web/index.html`).
- **Sidebar size**: editor add-on sidebars are a fixed ~300 px wide, and
  `setWidth`/`setHeight` have no effect. Design for a narrow column and scroll
  inside it; do not add wide tables.
- **New poem**: starts over in the current document. The panel shows a
  destructive warning, and creating a template always replaces the document
  content (old ranges, config, and baseline included); the add-on is installed
  account-wide, so no copy of the document is needed.
- **Dependencies**: npm packages do not run in the Apps Script runtime. Use GAS
  libraries or a CDN on the web side.

## Useful commands

- `pnpm exec clasp open-script`: open the Apps Script editor
- `pnpm exec clasp logs --watch`: tail execution logs
- `pnpm exec clasp status`: list files that would be pushed
