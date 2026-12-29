# GAS Poetry Formatter

A Google Docs add-on for various poetry for**Crown of Sonnets** and **Heroic Crown of Sonnets**.
It keeps the linked lines of the crown identical and generates the master sonnet,
without leaving the document.

> Plan and design decisions: [`_docs/plans/mvp-plan.md`](_docs/plans/mvp-plan.md)
> Manual test checklist: [`_docs/e2e-checklist.md`](_docs/e2e-checklist.md)
> Marketplace publishing: [`_docs/marketplace/publish-runbook.md`](_docs/marketplace/publish-runbook.md)

## What it does

- **Crown of Sonnets** — _N_ sonnets (default 7). The last line of each sonnet is
  the first line of the next; the last sonnet closes the ring by repeating the
  first sonnet's opening line.
- **Heroic Crown of Sonnets** — _A_ authored sonnets plus a generated master
  sonnet (default 15 total). The master is built from the fourteen linking lines,
  in either closing-line or opening-line order.
- **Templates** in an empty document, with explicit placeholders such as
  `[Sonnet 1 - Line 1]` — never sample poetry.
- **Arbitrary documents**: a poem that already segments into 14-line sonnets
  (headings like `Sonnet 1`, or consistent line counts) is parsed, shown for
  confirmation, then bound.
- **Format** — one prominent button at the top of the panel. It checks the linked
  lines and either updates them or shows a preview of the changes.
- **Auto Format** — a checkbox next to it (on by default). While the panel is open
  it polls for changes about twice a second and updates the linked copies without
  pressing anything. A change is applied on the first poll that sees it (roughly
  0.5 s after you pause), and the write is re-confirmed before it happens;
  conflicting edits pause Auto Format and ask you to choose. Auto Format starts once a baseline exists — templates seed one; for a
  poem bound from an existing document, press **Format** once.
- **Bidirectional**: edit any copy of a linked line; the app compares against the
  last run and copies your change to the other copies. Conflicts are surfaced,
  never guessed.
- **Preview before writing** stays available: the Format preview lists every line
  that will change and lets you confirm.
- **Colour-coded links**: in the line grid, lines that must match share one colour
  (hover a linked box to highlight its partners), and every box shows that line's
  character count.

Options that vary between valid forms are inputs, with sensible defaults:
sonnet count, stanza layout (`4/4/4/2` default, `8/6`, `4/4/3/3`, continuous), and
master order (`last` default, `first`).

## How it works

- The app is a **Google Docs Editor Add-on**: a standalone Apps Script project
  with an `addOns.docs` manifest. Once installed for your account it adds a
  `Poetry Formatter` submenu under **Extensions** in every document and opens a
  React sidebar panel. There is no web app deployment and no per-document
  binding.
- Line identity is derived from the document on every call: non-empty paragraphs
  are grouped into sonnets of exactly 14 lines. There are no document anchors to
  lose, so editing text never invalidates the structure.
- Google Docs has no edit trigger, so Auto Format is polling: the open panel calls
  `apiAutoSync` about twice a second and only reads the linked slots (42 for a
  heroic crown, 14 for a crown), not the whole poem. If a sonnet is mid-edit and does not
  currently have 14 non-empty lines, polling simply waits.
- Format configuration and the sync baseline live in the document's
  **properties**, so collaborators see the same history and a copied poem brings
  its own structure along.
- Only changed lines are written, inside a script lock, with a content
  fingerprint so a document edited mid-flow is rejected rather than clobbered.
- Line equality is **typographic**: case, punctuation, and whitespace are
  ignored, because crowns adapt the repeated line's punctuation and capitalisation
  at each seam. Word changes still sync.

## Setup

Requirements: Node 20+, pnpm 10+, and a Google account.

1. Install dependencies and authenticate:

   ```bash
   pnpm install
   pnpm exec clasp login
   ```

2. Point clasp at your add-on project (skip if `.clasp.json` already exists):

   ```bash
   pnpm exec clasp clone-script <scriptId>   # or clasp create-script for a new project
   ```

3. Build and push:

   ```bash
   pnpm run push
   ```

4. Install it once for your account: open the project in the Apps Script editor
   (`pnpm run open`), then **Deploy → Test deployments**. Open the gear (Select
   type) and choose **Editor Add-on** — the dialog defaults to "Google Workspace
   Add-on", which is the card-based UI and cannot run this HTML sidebar UI. Then
   **Install** and approve the prompt; it asks only for the current document and
   the UI.

5. In any Google Doc: **Extensions → Poetry Formatter → Open Poetry Formatter**.

> The add-on is installed per Google account, not per document. Later
> `clasp push` runs are live for the test deployment without reinstalling.
> The add-on icon is a public-domain heraldic crown from Wikimedia Commons
> (Debrett's Illustrated Peerage, 1865; see `src/gas/appsscript.json`).
> Document configuration and the sync baseline live in each document's
> properties, so copies of a poem carry their own structure.

## Development

```bash
pnpm run dev       # React UI in the browser with mocked server data
pnpm run build     # dist/ bundle + copies every src/gas/*.gs file
pnpm run push      # build + clasp push --force
pnpm run typecheck
pnpm run lint
pnpm run format
pnpm test          # self-tests + integration smoke + public-domain poem fixtures
pnpm run test:gas  # runs src/gas/selftest.gs in Node
```

The Vite dev server uses `src/web/lib/mock-server.ts` when `google.script.run` is
absent. Pick a UI state with `?mock=empty|parsed|bound|conflict|drift|unsupported`.
The mock contains no format rules on purpose: linkage logic lives only in
`src/gas/`.

To run the Apps Script self-tests inside Google, open the script editor and run
`runSelfTests`.

## Project layout

```text
src/web/                  React sidebar (Vite entry: src/web/main.tsx)
  components/ui/          shadcn/ui (Base UI) primitives
  components/             panel views: header, templates, confirm, map, preview
  lib/gas-api.ts          typed google.script.run client + envelope handling
  lib/formatter-machine.ts XState v5 machine for the panel flow
  lib/formatter-machine.test.ts  transition tests with a fake API
  App.test.tsx            panel rendering against the mock server (jsdom)
  lib/mock-server.ts      browser-only fixtures
src/gas/
  main.gs                 onOpen menu, openFormatter sidebar
  api.gs                  envelope API surface
  formats.gs              formats, bounds, equivalence groups
  structure-parser.gs     pure document segmentation + format inference
  doc-structure.gs        config, state detection, slot resolution, templates
  docs-io.gs              paragraph snapshots, hashing, lock, legacy cleanup
  sync.gs                 baseline diff, conflicts, apply
  snapshot-store.gs       chunked baseline in document properties
  selftest.gs             pure self-tests
scripts/run-selftest.mjs  Node harness for the self-tests
```

## Known limitations

- One poem structure per document; resize/extend is not supported yet.
- Poetry inside tables, lines formatted as bulleted/numbered list items (DocumentApp
  does not return those as paragraphs), prose mixed into the poem body, and lines
  separated by anything other than paragraphs are reported as unsupported.
- `setText` resets inline formatting (italics) on a line that sync rewrites.
- The UI is US English.
- Auto Format runs only while the panel is open (a closed panel cannot poll).
- Formatting needs each sonnet to have exactly 14 non-empty lines at that moment.

## Credits

This project started from
[YunosukeYoshino/google-apps-script-starter](https://github.com/YunosukeYoshino/google-apps-script-starter),
a Google Apps Script starter template with React, TypeScript, Vite, Tailwind CSS,
and shadcn/ui. The starter was converted to pnpm and to a Docs Editor Add-on, and
the Poetry Formatter app was built on top. See the original repository for its
license and attribution.

## License

MIT © Ivo Ilić — see [LICENSE](LICENSE).
