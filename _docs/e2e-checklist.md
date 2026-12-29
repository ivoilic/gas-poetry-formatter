# Manual E2E checklist

Run in a real bound document after `pnpm run push`. Check every line before
calling the MVP done.

## Setup

- [ ] Reload the document: `Poetry Formatter` menu appears.
- [ ] First run shows the authorization prompt; scopes are "current document" and
      "display UI" only.
- [ ] `pnpm run test:gas` passes locally.

## Templates

- [ ] Empty doc → Crown card → standard 7, `4/4/4/2` → template renders with
      `[Sonnet N - Line M]` placeholders, headings, and stanza blanks.
- [ ] Empty doc → Heroic card → 15 total, master "Closing lines" → sonnet 15 is
      headed "(Master Sonnet)".
- [ ] Non-standard counts: crown N = 9 renders 9 sonnets; heroic T = 8 shows
      the partial-master warning and generates a 7-line master.
- [ ] Layouts: `8/6`, `4/4/3/3`, continuous all render as selected.
- [ ] Bounds: crown 1 and 21, heroic 2 and 16 are rejected in the UI and by the
      server (`INVALID_SONNET_COUNT`).

## Sync (crown)

- [ ] Type real lines over placeholders; preview shows the linking changes only.
- [ ] Apply: the linked copies match; nothing else changed.
- [ ] Re-preview: "Everything is in sync".
- [ ] Edit the **second** copy of a linked line (e.g. sonnet 2 line 1) and sync:
      the change propagates back to sonnet 1 line 14.
- [ ] Edit two copies of the same group differently: preview shows a conflict,
      apply is blocked until a radio is chosen, then the chosen text wins.
- [ ] Closing line: editing sonnet 1 line 1 updates sonnet 7 line 14.
- [ ] Clearing a linked line warns (`BLANKING`) but is applied when confirmed.
- [ ] A punctuation-only seam edit (`Love.` → `Love,`) is treated as in sync; a
      word change (`Immensitie` → `Immensity`) is offered as a change.

## Sync (heroic)

- [ ] Master sonnet regenerates from the chosen order.
- [ ] Both master orders produce the same 14 lines, rotated by one.
- [ ] Editing a master line propagates to the authored sonnet (or shows a
      conflict).

## Arbitrary documents

- [ ] Hand-written doc with `Sonnet 1…7` headings confirms and syncs.
- [ ] Doc separated only by blank paragraphs (no headings) confirms and syncs.
- [ ] Roman-numeral headings (`I.`, `II.`) are recognized.
- [ ] Title + epigraph before sonnet 1 does not swallow the title.
- [ ] Prose document reports "No sonnet structure found".
- [ ] Poem inside a table reports unsupported (no partial reads).
- [ ] Uneven line counts report unsupported with actionable guidance.

## Structure drift and repair

- [ ] Delete a line paragraph from a bound doc → state is "Structure changed".
- [ ] Preview is disabled while drifted; "Rebuild structure" repairs it.
- [ ] Hand-edit config/baseline properties (script editor) → app recovers without
      corrupting text.

## Safety and edges

- [ ] View-only doc: dialog opens, sync fails with `READ_ONLY_ACCESS`.
- [ ] Preview, then edit the doc in another window, then apply → `STALE`.
- [ ] 20-sonnet crown template creation completes and is timed (< 40 s).
- [ ] File → Make a copy: menu is present in the copy, config/baseline come along,
      and the first sync in the copy behaves sanely.

## Distribution

- [ ] Share the doc with an editor: they can open the menu, authorize, and sync.
- [ ] After `clasp push`, the dialog serves the new build with no deploy step.
