# Manual E2E checklist

Run in a real bound document after `pnpm run push`. Check every line before
calling the MVP done.

## Setup

- [ ] `pnpm run push` uploads 11 files.
- [ ] In the Apps Script editor, **Deploy → Test deployments** → gear → **Editor
      Add-on** → **Install** succeeds (the default type is "Google Workspace
      Add-on" and will not show under Extensions).
- [ ] Open any Google Doc: **Extensions → Poetry Formatter → Open Poetry
      Formatter** is present.
- [ ] First run shows the authorization prompt; scopes are the current document
      and the UI only.
- [ ] `pnpm test` passes locally.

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

## Format (crown)

- [ ] Type real lines over placeholders; preview shows the linking changes only.
- [ ] Apply: the linked copies match; nothing else changed.
- [ ] Re-run Format: "Everything is already formatted".
- [ ] Auto Format on: edit one linked copy, wait ~10 s without pressing anything —
      the other copies update and the panel shows "Auto-formatted N lines".
- [ ] Auto Format does not write while you keep typing (fingerprint changes each poll).
- [ ] Conflicting edits stop Auto Format, show the conflict banner, and Review opens
      the chooser.
- [ ] Toggling Auto Format off stops the polling; toggling on resumes it.
- [ ] Deleting a line (sonnet has 13) shows "Structure changed" and pauses polling;
      restoring the line brings the panel back to Ready without rebuilding anything.
- [ ] Edit the **second** copy of a linked line (e.g. sonnet 2 line 1) and sync:
      the change propagates back to sonnet 1 line 14.
- [ ] Edit two copies of the same group differently: preview shows a conflict,
      apply is blocked until a radio is chosen, then the chosen text wins.
- [ ] Closing line: editing sonnet 1 line 1 updates sonnet 7 line 14.
- [ ] Clearing a linked line warns (`BLANKING`) but is applied when confirmed.
- [ ] A punctuation-only seam edit (`Love.` → `Love,`) is treated as in sync; a
      word change (`Immensitie` → `Immensity`) is offered as a change.

## Format (heroic)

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
- [ ] Lines formatted as a bulleted list report unsupported instead of crashing.
- [ ] Uneven line counts report unsupported with actionable guidance.

## Structure drift

- [ ] Delete a line paragraph from a bound doc → state is "Structure changed" and
      Format is hidden.
- [ ] Restore the line → Refresh → Ready; no rebuild step exists.
- [ ] Hand-edit config/baseline properties (script editor) → app recovers without
      corrupting text.

## Safety and edges

- [ ] View-only doc: the panel opens, sync fails with `READ_ONLY_ACCESS`.
- [ ] Preview, then edit the doc in another window, then apply → `STALE`.
- [ ] 20-sonnet crown template creation completes and is timed (< 40 s).
- [ ] New poem on a written document: destructive warning appears, Create stays
      disabled until the checkbox is ticked, Cancel returns to the poem, and
      confirming replaces the document in place with a fresh template and
      baseline.

## Distribution

- [ ] Share the doc with an editor who has the add-on installed: they can open the
      menu, authorize, and sync.
- [ ] After `clasp push`, the add-on serves the new build with no redeploy step.
