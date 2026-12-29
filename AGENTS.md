# Agent Instructions

## Project

Poetry Formatter is a **Google Docs Editor Add-on** that keeps the linked lines
of a Crown of Sonnets / Heroic Crown of Sonnets in sync inside a Google Doc. It
adds a `Poetry Formatter` submenu under Extensions that opens a React sidebar
panel built with Vite, TypeScript, Tailwind CSS, and shadcn/ui (Base UI). Use
**pnpm**.

Design and decisions: `_docs/plans/mvp-plan.md`. Manual checklist:
`_docs/e2e-checklist.md`.

## Core Commands

```bash
pnpm install
pnpm run dev        # browser UI against src/web/lib/mock-server.ts
pnpm run test:gas   # runs src/gas/selftest.gs in Node
pnpm run lint
pnpm run typecheck
pnpm run build
pnpm run push       # build + clasp push --force
pnpm run open       # clasp open-script
```

Use `package.json` for the complete script list. clasp commands run from the
project root after `.clasp.json` has been configured with a **bound** script ID.

## Key Locations

- Browser source: `src/web/`
- React entry point: `src/web/main.tsx`
- Root component: `src/web/App.tsx`
- shadcn/ui components: `src/web/components/ui/`
- GAS source: `src/gas/` (plain JS, no imports or exports)
- Generated clasp target: `dist/`
- Project manifest: `src/gas/appsscript.json`
- clasp workflow: `.rules/clasp-guide.md`
- TypeScript conventions: `.rules/typescript.md`
- Readability and review: `.rules/readable-code.md`, `.rules/styleguide.md`

## Architecture Rules

- **Editor Add-on only.** The project is standalone with an `addOns.docs`
  manifest, `createAddonMenu`, and `onInstall`. There is no `doGet`, no web app
  deployment, and no per-document binding. Do not add a `webapp` block, and do
  not pass document IDs into server functions — operate on
  `DocumentApp.getActiveDocument()`, which works because add-ons execute in the
  active document.
- **Document properties are available** to add-ons, so `pf:config` and the sync
  baseline keep working; do not replace them with script properties.
- **Scopes stay minimal:** `documents.currentonly` +
  `script.container.ui`. Adding broader scopes needs a concrete reason.
- **Line identity comes from parsing**, not from the template. `structure-parser.gs`
  is pure and takes `{ text, heading }` arrays. **Line identity is always derived
  by parsing**; there are no document anchors. Editing text must never invalidate
  the structure, and `detectState()` only reports `drift` when the parse itself no
  longer yields the configured sonnets × 14 lines.
- **Format rules live server-side only** (`formats.gs`). The web layer and the dev
  mock must not re-implement linkage.
- **Sync safety:** decide against one snapshot, write only changed lines, hold the
  script lock, and require a matching fingerprint.
- **Line equality is typographic** (`normalizeLine` in `formats.gs`): case,
  punctuation, and whitespace are ignored so seam variants survive. Do not
  compare lines with `===` in sync or inference paths.
- **Auto Format is polling, not triggers.** Docs has no edit trigger; the open
  panel polls `apiAutoSync` and commits on the first detection (`"*"`). Keep the
  authoritative re-confirmation before writing, read only constrained slots, keep
  polling on the transient `incomplete` status, and stop on conflicts or
  non-`BUSY` errors.
- **The panel flow is an XState machine** (`src/web/lib/formatter-machine.ts`).
  Add views/transitions there and render from `snapshot.matches(...)`; do not
  reintroduce ad-hoc `useState` flow flags in `App.tsx`. Side effects go through
  the injected `FormatterApi`.
- **Config and baseline live in document properties** (`pf:config`,
  `pf:baseline:v1:*`, chunked at 8 KB). Changing their shape is a schema
  migration.
- Keep `onOpen`, `onInstall`, `openFormatter`, and `api*` functions top-level
  without `export`.
- `createTemplate()` is a reset action: it removes legacy `pf:v1:*` ranges,
  config, and baseline and clears the body before rendering. The panel shows a
  destructive confirmation when the user deliberately starts a new poem over an
  existing one; do not reintroduce a `NOT_EMPTY` guard.
- UI copy is **US English**. The copy is a product surface, not a translation
  layer.

## Workflow and Safety

- Edit `src/web/` for browser code and `src/gas/` for Apps Script code; treat
  `dist/` as disposable build output.
- `vite.config.ts` copies **every** `src/gas/*.gs` file into `dist/`; new server
  files need no extra wiring, but they must not use ES modules.
- `HtmlService.createHtmlOutputFromFile("index")` serves the built
  `dist/index.html`; edit `src/web/index.html`.
- Call server functions from React through `src/web/lib/gas-api.ts`.
- Add shadcn components with `pnpm dlx shadcn@latest add <component>` (Base UI
  primitives). Check that generated imports use `@/lib/utils`, not the registry's
  `cn` package.
- Interactive primitives must show a pointer cursor: keep `cursor-pointer` on
  `Button`, `SelectTrigger`, `SelectItem`, and radio items, and add it to native
  labels/selects you introduce.
- Run `pnpm test` (web machine/UI, GAS self-tests, integration, poem fixtures),
  `pnpm run lint`, and `pnpm run typecheck` before committing.
- Do not commit `.clasp.json`, `dist/`, or credentials.

## Tests and Examples

- Never use real poetry examples or lorem ipsum in placeholders.
- For testing only use English poems that are in the public domain. Do not use translations.

## Communication

- Write code review comments and all documentation in US English
- Do not use Japanese. If you find any Japanese text replace it with English.
