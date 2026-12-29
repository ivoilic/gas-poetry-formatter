# Project Overview — Poetry Formatter

A Google Docs Editor Add-on with a React sidebar panel that keeps the linked lines
of a Crown of Sonnets / Heroic Crown of Sonnets in sync.

## Tech stack

| Category | Technology                                              |
| -------- | ------------------------------------------------------- |
| Runtime  | Google Apps Script (V8), Docs Editor Add-on             |
| UI       | React 19 + Vite 8, Tailwind CSS v4, shadcn/ui (Base UI) |
| Tooling  | clasp 3, Oxlint, Oxfmt, pnpm                            |
| Tests    | Node harnesses + vitest (machine and panel)             |

## Directory structure

- `src/web/`: sidebar UI (`.tsx`, `.css`, `index.html`)
- `src/gas/`: Apps Script sources (`.gs`, `appsscript.json`); no ESM
- `dist/`: build output, pushed by clasp (disposable)
- `scripts/`: Node harnesses for the self-tests and fixtures
- `tests/fixtures/`: public-domain poem fixtures
- `_docs/`: plan and manual test checklist

## Key design decisions

- Line identity comes from **parsing the document**; a template is not required
- Line identity comes from parsing on every call; no anchors to invalidate
- Config and the baseline live in document properties (shared, copied)
- Formatting is bidirectional; conflicts are resolved explicitly in the preview
- The panel flow is an XState machine with injected side effects

## Guideline index

| Topic                | File                      |
| -------------------- | ------------------------- |
| clasp workflow       | `.rules/clasp-guide.md`   |
| TypeScript standards | `.rules/typescript.md`    |
| Code style           | `.rules/readable-code.md` |
| Code review          | `.rules/styleguide.md`    |
| MVP plan             | `_docs/plans/mvp-plan.md` |
