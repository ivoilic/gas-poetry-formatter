# clasp + Vite Development Guide (container-bound)

This project is a **document-bound Apps Script**. It has no `doGet` and no web app
deployment; the UI is opened from a menu item as a dialog.

- Source: https://developers.google.com/apps-script/guides/bound
- Source: https://github.com/google/clasp/blob/master/README.md#create

## First-time setup [MUST]

1. Log in to clasp:

   ```bash
   pnpm exec clasp login
   ```

2. Prepare the Google Doc that will hold the poems and bind a script project to
   it, either:

   ```bash
   pnpm exec clasp create-script --parentId <docId> --rootDir dist --title "Poetry Formatter"
   ```

   or open **Extensions → Apps Script** in the document, copy the script ID, and
   run:

   ```bash
   pnpm exec clasp clone-script <scriptId>
   ```

3. Confirm that `.clasp.json` has `rootDir` set to `dist`.

> `.clasp.json` is gitignored. Do not commit it.
> `clasp create-script` creates a standalone project, so `--parentId` is
> required to bind it to a document.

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
4. **Verify**: reload the document, open the `Poetry Formatter` menu, and open
   the dialog. The first run shows the authorization prompt.

## About deployment

- A bound UI is served **straight from the project**, so creating a version or a
  deployment is unnecessary; `clasp push` is live for the owner.
- `clasp deploy` / `clasp list-deployments` are only needed to publish an Editor
  Add-on (post-MVP).

## Development notes [SHOULD]

- **Access**: the script inherits the document's permissions. Anyone with edit
  access can view and run the code, so keep secrets out of it. View-only users
  can run it, but writes fail with `READ_ONLY_ACCESS`.
- **Do not add a `webapp` block.** Scopes stay at `documents.currentonly` and
  `script.container.ui`.
- **Server functions**: `onOpen`, `openFormatter`, and `api*` are top-level
  functions without `export`. Do not use ESM imports or exports inside
  `src/gas/`.
- **HTML delivery**: `HtmlService.createHtmlOutputFromFile("index")` serves the
  pushed `dist/index.html` (source: `src/web/index.html`).
- **Dialog size**: `setWidth(780).setHeight(640)`; Docs honors this as the
  initial size. Use `google.script.host.setWidth/setHeight` to resize.
- **New poem**: a bound script travels with a copy of the document, so use
  File → Make a copy (the app's "New poem" link) to start another poem.
- **Dependencies**: npm packages do not run in the Apps Script runtime. Use GAS
  libraries or a CDN on the web side.

## Useful commands

- `pnpm exec clasp open-script`: open the Apps Script editor
- `pnpm exec clasp logs --watch`: tail execution logs
- `pnpm exec clasp status`: list files that would be pushed
