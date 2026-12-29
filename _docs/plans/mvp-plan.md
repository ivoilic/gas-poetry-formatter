# MVP Plan — Poetry Formatter (Crown & Heroic Crown of Sonnets)

Status: implemented (pending real-document E2E)
Last updated: 2025-12-29
Decided: Editor Add-on + menu/sidebar (§3) · bidirectional sync (§5) ·
user-selectable sonnet counts (§2.4) · stanza layout (§2.5) · arbitrary documents
(§4.2–4.3) · US English UI
Source of form rules: https://en.wikipedia.org/wiki/Crown_of_sonnets

## 1. Goal

Turn this GAS starter into a working MVP that applies two poetry formats inside a
Google Doc:

- **Crown of Sonnets** — _N_ sonnets × 14 lines, default 7. Each sonnet's last
  line is the next sonnet's first line; the Nth sonnet's last line repeats the
  1st sonnet's first line (the crown closes).
- **Heroic Crown of Sonnets** — _A_ authored sonnets + a generated master, default
  15 total. Sonnets 1–A are chained like a crown (sonnet A's last line closes back
  to sonnet 1's first line). The final sonnet is the **master sonnet**, generated
  entirely from the authored sonnets, so the user never types it.
- **Sonnet counts are user-selectable** in the UI for both formats (§2.4), with
  the canonical 7 / 15 as defaults.
- In an empty doc, the app offers to **create a template** with explicit
  placeholders (`[Sonnet 1 - Line 1]`), never sample poetry.
- **Arbitrary documents are supported**: any doc that segments into 14-line
  sonnets (headings or blank-line separation) is parsed, shown for confirmation,
  then bound — no template required (§4.2–4.3).
- Sync is **explicit and previewable**: the app shows what will change before
  writing to the doc.
- Sync is **bidirectional** (decision Q3 = B): a linked line can be edited in any
  of its copies, and the app propagates the edited value to the others by
  comparing the document against a baseline snapshot from the last sync.

Out of scope for MVP (see §12): font/justification/page-break styling, resizing a
bound document (adding/removing sonnets afterwards), configurable lines per
sonnet, auto-sync triggers, multi-tab docs, Editor Add-on distribution, sidebar
UI.

## 2. Format model

Slots are `(sonnet, line)`, 1-indexed, 14 lines per sonnet.

### Crown (_N_ sonnets)

| Source  | Destination | Rule                                   |
| :------ | :---------- | :------------------------------------- |
| (n, 14) | (n+1, 1)    | last line → next first line, n = 1…N-1 |
| (N, 14) | (1, 1)      | closure: closing line → opening        |

N links forming N groups over 2N slots (14N slots total → 12N free lines). Every
linked line must equal its peers, so links are modelled as **equivalence groups**
(§2.3), not one-way copies.

### Heroic crown (_A_ authored + 1 master = _T_ total)

Authored: 1–A. Generated: A+1.

| Source  | Destination | Rule                                |
| :------ | :---------- | :---------------------------------- |
| (n, 14) | (n+1, 1)    | chain, n = 1…A-1                    |
| (A, 14) | (1, 1)      | ring closure                        |
| (m, 14) | (A+1, m)    | master, "last lines" build, m = 1…A |

**Master sonnet order (resolved by research).** A heroic crown's first fourteen
sonnets form a _closed_ ring, so the master's fourteen lines are **always the
same fourteen linking lines** — the two definitions in circulation differ only in
which line the master starts with:

- `master: "last"` (**default**) — master line _m_ = sonnet _m_'s last line, i.e.
  "the repeated lines … in the same order in which they appeared" (Poetry
  Foundation). Because the ring closes, master line 14 = sonnet 1 line 1, so the
  poem ends on the line it began.
- `master: "first"` — master line _m_ = sonnet _m_'s first line (Marilyn Nelson's
  definition; also the Prešeren-translation scholarship). With the ring closed
  this is the _same fourteen lines rotated by one_:
  `[1/1, 2/1, …, 14/1]` becomes `[2/1, 3/1, …, 14/1, 1/1]`.

The setting is therefore presentational, never a content difference — which is
why sources appear to disagree. Wikipedia's "first or the last lines" is exactly
this rotation. Default `last`; expose it as a radio at creation/confirmation.

Ring closure is required in both modes (poets.org: the first fourteen form "a
perfect corona").

Sources: Poetry Foundation, _Sonnet_ glossary (sonnet redoublé: "all the repeated
lines … in the same order in which they appeared"); Academy of American Poets,
_Sonnet_ ("comprised of the fourteen linking lines in order"); Marilyn Nelson,
definitions for _A Wreath for Emmett Till_ ("made up of the first lines of the
previous 14 sonnets"); _Translating Prešeren's "Wreath of Sonnets"_ (first-lines
construction, master line _m_ = _m_/01).

With _A_ ≠ 14 the master carries _A_ lines instead of 14, which is not a sonnet.
The UI allows it (poets do write partial crowns) but warns; above 14 authored
sonnets the construction is impossible, so heroic totals are capped at 15 (§2.4).

### 2.3 Equivalence groups (the sync unit)

`buildGroups(format, options)` unions the links above into groups whose members
must all hold the same text. Because the master sonnet aliases lines that are
themselves linked, every group in a heroic crown has three members:

| Format | Mode               | Groups | Members per group                                                   |
| :----- | :----------------- | :----- | :------------------------------------------------------------------ |
| crown  | —                  | N      | 2: `(n,14)`, `(n+1,1)`; ring `(N,14)`, `(1,1)`                      |
| heroic | `master: "last"`   | A      | 3: e.g. `(1,14)`, `(2,1)`, `(A+1,1)`                                |
| heroic | `master: "first"`  | A      | 3: e.g. `(1,14)`, `(2,1)`, `(A+1,2)`                                |
| heroic | ring (either mode) | 1 of A | `(A,14)`, `(1,1)`, and `(A+1,A)` for `last` / `(A+1,1)` for `first` |

With the canonical sizes a heroic crown has 42 constrained slots (14 groups × 3)
and 168 free lines; in general, sync cost stays proportional to what changed,
never to poem size.

Group members are ordered in **authoring order** (lowest sonnet/line first); the
first member is the fallback winner when no change history exists. Group keys are
stable (`g1…gA`) and are what conflict resolutions reference.

### 2.4 Sonnet count is user-selectable

| Format | UI parameter      | Standard | Min | Max | Constraint                                    |
| :----- | :---------------- | :------- | :-- | :-- | :-------------------------------------------- |
| crown  | total sonnets _N_ | 7        | 2   | 20  | closure needs N ≥ 2                           |
| heroic | total sonnets _T_ | 15       | 3   | 15  | authored A = T-1; the master has 14 lines max |

- One number control per template card: input + stepper, clamped to the range,
  with a "Standard (7)" / "Standard (15)" reset link.
- Heroic label spells out the split: "15 sonnets — 14 authored + 1 master".
- When A < 14, show an amber (non-blocking) warning: "The master sonnet will have
  A lines instead of 14." It is a real document, not a broken one.
- **Server re-validates** and returns `INVALID_SONNET_COUNT`; the UI cap is
  convenience, never the only gate.
- Lines per sonnet stay fixed at 14 in MVP.
- Why a max at all: template creation is the slowest operation (one paragraph and
  one paragraph write per line, ~50 ms each). 20 crown sonnets ≈ 560 writes ≈ 30 s;
  unbounded N risks the 6-minute execution cap and a frozen-looking UI.
- The caps apply to **template generation only**. Binding an existing document
  with more sonnets is allowed: nothing is rendered, and resolution is a single
  paragraph read plus a parse.
- Count is fixed at creation and stored in the `pf:config` document property;
  resizing is backlog (§12).

### 2.5 Stanza layout

There is no single "standard": the layout follows the sonnet form the poet is
writing, and crowns are written in both.

| Layout    | Form                                            | Note                                             |
| :-------- | :---------------------------------------------- | :----------------------------------------------- |
| `4/4/4/2` | English / Shakespearean — 3 quatrains + couplet | **Default** (most common in English typesetting) |
| `8/6`     | Petrarchan — octave + sestet                    | Very common in crown tradition (Donne)           |
| `4/4/3/3` | Petrarchan sestet as two tercets, printed       | Alternative typography                           |
| `none`    | Continuous 14 lines                             | For poets who break stanzas elsewhere            |

- Stored as `stanzas` in `pf:config`; used **only when rendering a template**.
  Sync never depends on it: slots are identified by parsing non-empty
  paragraphs, so stanza blanks are irrelevant to linkage (§4.3).
- Layout is shown as a select next to the sonnet count, with the standard
  `4/4/4/2` pre-selected.
- Sources: Poetry Foundation, _Sonnet_ (English: "three quatrains and a
  concluding couplet"; Petrarchan: octave + sestet); poets.org, _Sonnet_.

### 2.6 Format options: defaults + UI inputs

Where the form allows more than one legitimate variant, the app **picks a
sensible default and exposes the variant as an input** — it never silently
chooses, and never blocks on the choice.

| Variant               | Default                         | UI input                                           |
| :-------------------- | :------------------------------ | :------------------------------------------------- |
| Format                | none — user picks               | two template cards / confirm screen                |
| Sonnet count          | 7 (crown), 15 (heroic)          | number stepper (§2.4)                              |
| Stanza layout         | `4/4/4/2`                       | select: 4/4/4/2 · 8/6 · 4/4/3/3 · none             |
| Master order (heroic) | `last` (linking lines in order) | radio: last lines · first lines                    |
| Master placement      | end (sonnet T)                  | **not exposed** — master-at-start is backlog (§12) |
| Crown closure         | on                              | **not exposed** — required by the definition       |
| Lines per sonnet      | 14                              | **not exposed** — fixed in MVP                     |

Inputs are only shown where they apply: master order only for heroic, stanza
layout only when a template is being generated (an existing document keeps its
own spacing), counts only at creation or confirmation.

## 3. Access & deployment model — menu + sidebar (shipped as an Editor Add-on)

> **Superseded on distribution (final):** the app ships as a **Google Docs
> Editor Add-on** — a standalone project with an `addOns.docs` manifest,
> `createAddonMenu`, and `onInstall`, installed once per account (Deploy → Test
> deployments → Install). Everything below about the UI, `getActiveDocument()`,
> document properties, and the absence of a web app still holds. Only the
> binding/deployment mechanics changed: no `--parentId`, no per-document script.

The script is **bound to the poetry document**. It adds a `Poetry Formatter` menu
whose items open an HTML sidebar panel served from the built `dist/index.html`.
The panel stays open while the poet edits the document.

Why this model:

- No doc ID plumbing, no URL paste step, no "share this doc with the app" copy
  problem: the script lives inside the document it edits and inherits its access
  list.
- `DocumentApp.getActiveDocument()` works when invoked from the add-on menu,
  sidebar, or trigger (add-ons execute inside the active document).
- No deployment or version pinning: a bound UI is served straight from the
  project, so `clasp push` is live for the owner.
- The narrow `documents.currentonly` scope is available, which produces a much
  friendlier consent screen ("view and edit the current document") than the
  broad `documents` scope a standalone app needs.

How it runs:

- `onOpen()` builds the menu via
  `DocumentApp.getUi().createAddonMenu(...).addToUi()`, and `onInstall()` calls
  it so the menu exists immediately after installation.
- `openFormatter()` calls
  `HtmlService.createHtmlOutputFromFile("index").setTitle("Poetry Formatter")` and
  `getUi().showSidebar(html)`. Editor add-on sidebars are a fixed ~300 px wide
  (`setWidth`/`setHeight` have no effect), so the panel is designed as a narrow,
  internally scrolling column.
- No `doGet`, no `webapp` block, no `USER_ACCESSING` decision; the add-on
  manifest declares `addOns.docs`.

Rejected: standalone web app + pasted doc URL (extra consent flow and anonymous
users can never authorize Docs access), and a hybrid of the two (more surface,
no benefit once the script is bound).

### Manifest (`src/gas/appsscript.json`)

```json
{
	"timeZone": "America/New_York",
	"exceptionLogging": "STACKDRIVER",
	"runtimeVersion": "V8",
	"oauthScopes": [
		"https://www.googleapis.com/auth/documents.currentonly",
		"https://www.googleapis.com/auth/script.container.ui"
	],
	"addOns": {
		"common": {
			"name": "Poetry Formatter",
			"logoUrl": "https://upload.wikimedia.org/.../Crown_icon_transparent.png"
		},
		"docs": {}
	}
}
```

- `documents.currentonly` covers the container doc (paragraph reads/writes and
  document properties). Fall back to `documents` only if a specific call rejects
  it; verify on install.
- `script.container.ui` is required for the menu and the sidebar.
- No `webapp` block. `AGENTS.md`'s "keep `webapp.access: ANYONE`" rule is replaced
  by "the UI is an add-on sidebar; do not add a web app deployment".
- **No Drive scope**: the app never opens or copies files (see below).

### Set up the add-on project (dev workflow)

1. Keep the **standalone** project (add-ons must not be bound to a document).
2. Point clasp at it: `pnpm exec clasp clone-script <scriptId>`, or create a new
   project with `pnpm exec clasp create-script` and add the `addOns` block to
   `src/gas/appsscript.json`.
3. `pnpm run push` (build + `clasp push --force`).
4. Install once per account: Apps Script editor → **Deploy → Test deployments** →
   gear → **Editor Add-on** → **Install**.

`package.json`: `deploy`, `deployments`, and `open-web-app` no longer mean
anything for a test deployment. Replace `open` with `clasp open-script` and drop
the deployment scripts (versions and Marketplace deployments are only needed for
public publishing, post-MVP).

### Distribution and "new poem"

- The add-on is installed once per account and appears in every document; the
  earlier copy-the-document path is no longer required.
- **"New poem" starts over in the current document.** The panel switches to the
  template chooser with a destructive warning, and a checkbox must be ticked
  before "Create template" is enabled. Creating a template always resets the
  document: it removes legacy `pf:v1:*` ranges, config, and baseline, clears the
  body, renders the chosen template, and seeds a fresh baseline. There is no
  "not empty" error path. The document itself is never replaced with a copy.
- One poem structure per document.
- The script project is private to its owners; no secrets belong in it.

### Consequences for the rest of this plan

No document IDs anywhere: server functions operate on the active document, the UI
has no connect step, and the sync baseline becomes **shared document properties**
(§5.1) instead of per-user state.

## 4. Document model

### 4.1 Template output

Title, then per sonnet: `Sonnet N` heading, 14 line paragraphs grouped 4/4/4/2, a
blank spacer paragraph, and (heroic only) a final `Sonnet T (Master Sonnet)`
section whose lines are generated. Heading suffixes are tolerated by the
parser (`/^Sonnet\s+(\d+)/`), so "(Master Sonnet)" never breaks detection.

```text
Crown of Sonnets

Sonnet 1
[Sonnet 1 - Line 1]
[Sonnet 1 - Line 2]
[Sonnet 1 - Line 3]
[Sonnet 1 - Line 4]

[Sonnet 1 - Line 5]
…
[Sonnet 1 - Line 14]

Sonnet 2
[Sonnet 2 - Line 1]
…
```

Optional single italic instruction paragraph at the top (deletable). Placeholders
are exactly `[Sonnet N - Line M]`; linkage is communicated in the app, not by
decorating the doc text.

### 4.2 Line identity: parsed structure, no anchors

**Identity is derived from document content on every call.** A line is
`(sonnet, line)` — its index among the non-empty paragraphs of a parsed sonnet.
Paraphrasing the earlier design: the app first bound invisible named ranges as a
cache, but Google Docs invalidated them on ordinary text edits, which made almost
every edit report `drift` and stop auto-format. The final build **removed named
ranges entirely**:

- `resolveSlots()` re-parses the body and maps every slot to the paragraph the
  parser found; there is nothing to invalidate when text changes.
- `detectState()` reports `drift` only when the parse itself no longer yields the
  configured sonnets × 14 non-empty lines (e.g. a line was deleted mid-edit).
- Legacy `pf:v1:*` ranges from earlier builds are removed on template creation;
  they are otherwise ignored.
- Consequence: formatting is refused (and auto-format waits) while a sonnet is
  temporarily incomplete, but ordinary edits never cause drift.

### 4.3 Detecting structure in arbitrary documents

Implemented as a **pure function** over paragraph metadata
(`{text, headingStyle, isListItem}`), so self-tests can feed it literal arrays.

1. **Collect**: `body.getParagraphs()` once; a paragraph is a _line candidate_ if
   it has non-whitespace text. Tables and embedded objects are not body
   paragraphs, so poems inside a table are `unsupported` (no silent partial reads).
2. **Segment**, in order of preference:
   - **Headings**: a paragraph starts a sonnet when it is a heading
     (`HEADING1`–`HEADING3`) or matches
     `/^(?:sonnet\s+)?(?:\d{1,2}|[ivxlcdm]{1,7})[.):\s-]*$/i`.
     Non-empty paragraphs after it, up to the next heading, are its lines.
   - **Blank-separated**: split on runs of blank paragraphs; groups of exactly 14
     non-empty paragraphs are sonnets. Used when no usable headings exist.
3. **Validate**: every sonnet has exactly 14 lines, all sonnets have 14, at least
   2 sonnets, and the poem's paragraphs are contiguous. A leading title or
   epigraph before the first sonnet is ignored (not part of any slot).
4. **Infer the format**:
   - Compare the last sonnet's lines with the inferred linking lines in `last`
     order and `first` order. Exactly one match → `heroic` with that master mode.
     Neither match → offer `heroic` (master will be regenerated) **and**
     `crown N`; the user chooses.
   - Otherwise → `crown` of _N_ sonnets.
5. **Return candidates**: `state`, `inferred`, per-sonnet first-line previews,
   paragraph indices for slot resolution, and a content fingerprint. Nothing is written.

**Binding** (`apiBindStructure`): re-verify the fingerprint, then write
`pf:config` and clear the baseline. Binding never edits line text; a brand-new
bind means the next format run has no baseline and therefore adopts the current text as
canonical (§5.3).

Explicitly **not** attempted: prose documents, mixed documents (poem + notes),
lines separated by something other than paragraphs, poems in tables, and sonnet
counts inferred from rhyme. Each returns `unsupported` with concrete guidance
("separate sonnets with a heading or a blank line; keep 14 lines per sonnet").

### 4.4 Configuration & baseline (document properties)

A bound script or an installed add-on can use
`PropertiesService.getDocumentProperties()`, which is
shared by every collaborator, travels with copies of the doc, and holds up to
9 KB per value. Two keys:

```text
pf:config = {"v":1,"format":"heroic","master":"last","sonnets":15,"stanzas":"4/4/4/2"}
pf:baseline:v1:<n> = chunk of {"v":1,"updatedAt":…,"slots":{…}}
```

- `sonnets` is the **total** section count (authoring + master for heroic) and,
  once bound, is authoritative over re-parsing for expected slot count
  (`14 × sonnets`) and group building.
- The config is written on bind (templates write it during creation).
- The baseline is shared rather than per user, which fixes the collaborator
  problem a standalone script would have had; chunking is still required because
  a heroic crown's poetry is ~17 KB (2–3 chunks at ≤8 KB).
- Both survive doc copies, so a duplicated poem starts with its own config and a
  stale baseline — detected and handled by the fingerprint/`STALE` path.

### 4.5 Reading and writing

- One `body.getParagraphs()` snapshot per call; resolve slots to paragraphs via
  the bound ranges, falling back to the parser when ranges are missing. Never
  re-query inside loops — DocumentApp calls are slow.
- **Write only diffs.** A typical sync changes 1–3 lines, so cost tracks the
  edit, not the poem size. Each write is `paragraph.setText(next)`; text
  containing `\n` is rejected (it would break the line model) and demoted to a
  warning.
- **Snapshot all texts before the first write**; all group decisions are made
  against that single snapshot, so writes never cascade within a pass.
- Guard with `LockService.getScriptLock()` (30 s wait) to serialize concurrent
  syncs on the same doc, covering read → write → baseline update.
- Catch document-locked and view-only failures and surface `READ_ONLY_ACCESS`
  instead of a stack trace.
- Known limitation: `setText` resets inline formatting (italics) on a changed
  line. Acceptable for MVP; text-range replacement is the post-MVP fix.

### 4.6 States

| State         | Meaning                                                      | UI action                        |
| :------------ | :----------------------------------------------------------- | :------------------------------- |
| `empty`       | no non-whitespace paragraphs                                 | offer template cards             |
| `parsed`      | a structure candidate exists but is unconfirmed              | confirm / choose format          |
| `bound`       | parse matches the configured sonnets × 14 lines              | Format / Auto Format             |
| `drift`       | the parse no longer yields that structure (broken lines)     | restore lines, Refresh, New poem |
| `unsupported` | cannot segment into 14-line sonnets, or poem sits in a table | guidance copy                    |

Formatting is refused outside `bound` (`STRUCTURE_NOT_BOUND`), so the app never
writes into a structure it cannot parse. Auto-format treats that state as
`incomplete` and keeps polling instead of stopping.

## 5. Sync semantics (bidirectional)

Editing any copy of a linked line is valid; the app detects which copy changed
and propagates that value to the group.

### 5.1 Baseline

- After every successful sync the app stores a **baseline**: the text of all slots
  at that moment, in `PropertiesService.getDocumentProperties()` (§4.4).
- **Shared, not per user**: because the script is bound to the doc, every
  collaborator sees the same history, and a copied poem brings its baseline with
  it (detected as stale by the fingerprint, then reconciled).
- **Chunked** because a single property value is capped at 9 KB (≈17 KB of
  poetry for a heroic crown → 3 chunks at ≤8 KB each). Keys:
  `pf:baseline:v1:meta` and `…:<n>`; a hard cap of 8 chunks (≈64 KB) produces an
  explicit error instead of silent truncation. Shrinking a baseline must delete
  surplus chunks.

### 5.2 Resolution per group

Compare each group member's current text with its baseline value:

| Changed members                    | Action                                       |
| :--------------------------------- | :------------------------------------------- |
| none                               | in sync; no write                            |
| ≥1, all to the **same** text       | already consistent; update baseline only     |
| exactly one **distinct** new value | that value wins; overwrite the other members |
| ≥2 **different** new values        | **conflict** — no write until the user picks |

- Conflicts are returned by preview with every distinct value and the slot that
  holds it; apply requires `resolutions[groupKey] = slotKey` for each one and
  fails with `CONFLICT` otherwise. UI default selection is the group's first
  member (authoring order), chosen explicitly by the user, never silently.
- **Line equality is typographic**: `normalizeLine` lowercases, strips
  punctuation, and collapses whitespace, so `"…Lovers might."` and `"…Lovers
might,"` are the same line. Crowns adapt capitalisation and punctuation at every
  seam, and the app must preserve that rather than "fix" it. Word-level variants
  (`Immensitie`/`Immensity`) still count as differences and are surfaced in the
  preview.
- Clearing a line is a change like any other; if the winner is whitespace-only
  while peers had text, preview emits a `blanking` warning.
- Placeholder text (`[Sonnet 3 - Line 1]`) is ordinary text for this comparison,
  so a first sync after `apiCreateTemplate` simply copies real lines over it.

### 5.3 First sync without a baseline

No baseline = no change history. The app then adopts **canonical direction** (the
first member of each group wins), writes the other members, and stores the
baseline. Preview flags this as `baseline: "initialized"` so the user is not
surprised by overwrites.

Template creation is the exception: it seeds the baseline with the placeholder
texts, so the first preview is empty and no placeholder is ever copied over
another.

### 5.4 Auto Format

Docs has no edit trigger, so the open panel polls `apiAutoSync` about twice a
second. The server
reads only constrained slots, analyzes against the baseline, and returns:

- `idle` — no change;
- `pending` — only used by the two-poll debounce; the shipped client sends the
  `"*"` sentinel and commits on the first detection instead (a change lands
  ~0.5 s after typing stops). The authoritative paragraph read still re-confirms
  the write before it happens;
- `applied` — the caller sent the fingerprint it saw last poll and the document was
  unchanged, so the linked copies were written inside the script lock;
- `conflicts` — no writes; the panel shows a review banner and the poll loop stops.

The **Auto Format** checkbox is in the panel (on by default, per-session). Polling pauses
when the panel is busy, previewing, hidden, or the tab is in the background. If no
baseline exists yet (a poem bound from an existing document), auto-sync reports
`idle` so the first sync stays an explicit, previewed decision.

### 5.5 Safety

- Preview → apply with a **fingerprint** (MD5 of slot texts + range IDs): a doc
  edited between preview and apply is rejected (`STALE`) rather than clobbered.
- Applying is idempotent: slots already equal to the winner are skipped.
- `LockService.getScriptLock()` covers read → write → baseline update.

## 6. Server API

All calls return an envelope (GAS mangles thrown `Error` objects, so errors are
data, not exceptions):

```ts
type ApiResult<T> =
	| { ok: true; data: T }
	| { ok: false; error: { code: string; message: string } };
```

No function takes a doc ID: every call acts on `DocumentApp.getActiveDocument()`.

| Function             | Args                           | Returns                                                                                                                                                                                                |
| :------------------- | :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apiGetDocState`     | —                              | `{ title, url, state: "empty" \| "parsed" \| "bound" \| "drift" \| "unsupported", format?, masterSource?, sonnetCount?, lineCount? }`                                                                  |
| `apiDetectStructure` | —                              | `{ state, inferred: { format, master }?, candidates: [{ name, format, sonnetCount, master }], previews: [{ sonnet, firstLine, lastLine }], fingerprint }`                                              |
| `apiBindStructure`   | `format, options, fingerprint` | `{ format, masterSource, sonnets, slotsCreated }`; fails with `AMBIGUOUS_STRUCTURE` / `STALE`; clears the baseline                                                                                     |
| `apiCreateTemplate`  | `format, sonnets, options`     | `{ format, sonnets, slotsCreated }`; validates bounds (`INVALID_SONNET_COUNT`); always resets and replaces the document content                                                                        |
| `apiPreviewSync`     | —                              | `{ format, masterSource, fingerprint, baseline: "ok" \| "initialized", autoChanges: [{ slot, winner, current, next }], conflicts: [{ groupKey, values: [{ slot, text }] }], groups: [...], warnings }` |
| `apiApplySync`       | `fingerprint, resolutions?`    | `{ applied, skipped, fingerprint, baseline: "ok" \| "initialized" }`; fails with `CONFLICT` / `STALE`                                                                                                  |
| `apiAutoSync`        | `commitFingerprint`            | `{ status: "idle" \| "pending" \| "applied" \| "conflicts" \| "incomplete" }`; the polled Auto Format path                                                                                             |

Menu entry points (also top-level, non-exported): `onOpen`, `onInstall`,
`openFormatter`, `showAbout`.

Error codes: `UNSUPPORTED_STRUCTURE`, `STRUCTURE_NOT_BOUND`,
`AMBIGUOUS_STRUCTURE`, `PARSE_FAILED`, `INVALID_SONNET_COUNT`, `CONFLICT`,
`STALE`, `BASELINE_QUOTA`, `READ_ONLY_ACCESS`. `READ_ONLY_ACCESS` covers view-only
users running the menu item (Docs lets them run it, but writes must fail
cleanly).

Server functions stay **top-level, non-exported** per AGENTS.md. Types are
mirrored in `src/web/lib/types.ts` (GAS cannot import TS).

## 7. UI

The panel opens directly on the active document — there is no connect screen.
Copy is **US English**. The viewport is a fixed ~300 px sidebar, so the layout is
a single narrow column that scrolls internally; no side-by-side cards, no wide
tables.

```text
loading → empty → template cards
        → parsed → confirm structure → bound → preview → apply
        → drift → restore lines / New poem
        → unsupported → guidance
```

1. **Header**: no document title (the panel already belongs to the doc) — just
   the structure summary, a state badge, and the actions: Refresh and **New poem**
   (document icon), which starts over in this document with the destructive
   confirmation described above.
2. **Format row**: directly under the header while a document is bound — the
   **Format** button (opens the preview) and an **Auto Format** checkbox beside
   it, plus the last auto-format result and conflict/paused banners. Polling is
   described in §5.4.
3. **Empty doc**: two cards — "Crown of Sonnets" and "Heroic Crown of Sonnets" —
   each with a **sonnet count control** (defaults 7 / 15, stepper + reset,
   warnings from §2.4), a **stanza layout select** (§2.5, default `4/4/4/2`),
   heroic additionally with a **master-order radio** (default "last lines"), and
   a "Create template" action. The card previews the shape before writing
   ("9 sonnets × 14 lines · 9 linked lines"). Every variant from §2.6 that
   applies is an input here; nothing is hidden behind a default.
4. **Parsed (arbitrary doc)**: "We found 9 sonnets × 14 lines" with a per-sonnet
   preview (first and last line), the **inferred format**, and explicit
   **Confirm structure**. The same inputs are shown when the inference is
   ambiguous: format (`Heroic crown (master will be regenerated)` vs `Crown of 9`)
   and master order for heroic. Nothing is written until confirmed.
5. **Bound doc**: structure summary from `pf:config`, and a compact sonnet grid
   where every box shows **that line's character count**; linked slots are
   highlighted (no "locked" lines — every linked copy is editable). Count and
   layout are read-only: they are properties of the document, not of the view.
6. **Format preview panel**:
   - auto-resolved changes: `Sonnet 2 · Line 1` will become the text of
     `Sonnet 1 · Line 14`, showing current → next;
   - **conflicts**: one row per group with ≥2 differing edited values, each a
     radio of `Sonnet N · Line M: "…"`, defaulting to the group's first member;
     apply stays disabled until every conflict has a choice;
   - warnings (blanking, `baseline: "initialized"` notice, duplicate ranges);
   - empty diff → "Everything is in sync" with a disabled confirm.
7. **Result**: applied/skipped count, link to the doc, re-preview.
8. States: loading, view-only (`READ_ONLY_ACCESS`), unsupported structure, stale
   fingerprint ("the doc changed — preview again"), dev-mock banner.
9. **Sidebar constraints**: ~300 px fixed width; no side-by-side cards, no wide
   tables (changes render as stacked rows), keep the primary action reachable, and
   scroll inside the panel.

Components (shadcn/Base UI, added via `pnpm dlx shadcn@latest add …`): `alert`,
`badge`, `alert`, `separator`, plus native selects and radios,
`spinner` (or `skeleton`), plus existing `button`/`card`/`input`. All copy is
US English; `data-icon` and `gap-*` conventions per `.rules`.

## 8. File-by-file plan

```text
src/gas/
  main.gs            REWRITE  onOpen menu, openFormatter sidebar, api* entry points
  api.gs             NEW      envelope helpers, arg coercion, error codes
  formats.gs         NEW      FORMATS registry, buildGroups(format, opts), slot keys,
                              sonnet-count bounds + validation errors
  structure-parser.gs NEW     pure parse of paragraph metadata → sonnet/line slots,
                              format + master inference, fingerprint
  doc-structure.gs   NEW      template rendering, parse-based slot resolution,
                              config property, state detection
  docs-io.gs         NEW      paragraph snapshots, diff writer, lock, fingerprint
  sync.gs            NEW      change detection against baseline, group resolution,
                              conflicts, blanking warnings
  snapshot-store.gs  NEW      chunked baseline in document properties (≤8 KB per
                              value, 8-chunk cap, chunk cleanup)
  selftest.gs        NEW      runSelfTests() asserting link groups + resolution cases
src/web/
  App.tsx            REWRITE  state machine shell
  lib/gas-api.ts     NEW      typed wrapper over runFunction + envelope unwrap
  lib/types.ts       NEW      API types (mirrors gas JSDoc)
  lib/formatter-machine.ts NEW XState v5 flow: routing, templates, binding,
                              preview/apply, failure/retry
  lib/formatter-machine.test.ts NEW transition tests with a fake FormatterApi
  lib/use-auto-sync.ts  NEW  polling loop: two-poll debounce, conflict/error stop
  lib/mock-server.ts NEW      dev-only fixtures of the active doc (empty / crown /
                              heroic); no rule logic
  components/*       NEW      doc-header, template-choices, structure-confirm,
                              structure-map, sync-preview-panel, conflict-resolver,
                              status-banner
vite.config.ts       EDIT     static copy: ../gas/*.gs (glob) instead of main.gs only
src/web/index.html   EDIT     title → "Poetry Formatter", lang
src/gas/appsscript.json EDIT  container scopes only, drop `webapp` (§3)
package.json         EDIT     name/description, scripts (drop deploy/open-web-app,
                              add open → clasp open-script), add vitest (optional)
README.md, AGENTS.md EDIT     product description, bound-script rules, setup flow
.rules/clasp-guide.md EDIT    bind via create-script --parentId / clone-script;
                              no deployment step
.rules/*.md          EDIT     replace starter boilerplate references
```

New AGENTS.md rules worth writing down explicitly:

- Line identity comes from re-parsing the document on every call; there are no
  document anchors. Never cache paragraph or slot objects across calls.
- The parser is pure and total: it takes paragraph metadata and returns candidates;
  it must never write. Binding and writes live in `doc-structure.gs`/`docs-io.gs`.
- Format rules live server-side only (`formats.gs`); the web layer must not
  re-implement linkage.
- Sync must decide against one snapshot, write only changed slots, and never
  write without a matching fingerprint.
- The sync baseline is stored in **document properties**, chunked; changing its
  shape is a schema migration (`pf:baseline:v1`).
- The app is an Editor Add-on: no `doGet`, no web app deployment, no doc IDs in
  server functions — everything acts on the active document. `onOpen` uses
  `createAddonMenu`; `onInstall` builds the menu immediately.

## 9. Phases

| Phase | Work                                                                                                                                                                                   | Deliverable                                                                     | Est.   |
| :---- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ | :----- |
| 0     | Add-on manifest, scopes, `onOpen` menu + sidebar shell, strip demo UI/`getServerTime`, English copy scaffold                                                                           | Menu appears; sidebar loads the built React app on the active doc               | 0.3 d  |
| 1     | `formats.gs` registry + parameterized `buildGroups`, bounds validation, `selftest.gs`                                                                                                  | Link groups proven by self-tests for both formats and both master modes         | 0.25 d |
| 2     | `structure-parser.gs` (pure parse, inference, fingerprint) + parser fixtures in `selftest.gs`                                                                                          | Parser correctly segments headings/blank-separated docs and infers heroic/crown | 0.6 d  |
| 3     | `docs-io.gs` + `doc-structure.gs`: template render for any count/layout, range binding, config property, drift detection, diff write, lock                                             | Templates can be created; arbitrary docs can be bound, all from the editor      | 1.5 d  |
| 4     | `sync.gs` + `snapshot-store.gs`: shared baseline, change detection, conflicts                                                                                                          | Bidirectional sync works via the editor, including conflict cases               | 0.75 d |
| 5     | `api.gs` + `main.gs` endpoints + `gas-api.ts`/`types.ts` + `mock-server.ts` fixtures                                                                                                   | Full API surface; `pnpm run dev` shows all states                               | 0.5 d  |
| 6     | UI: header, template cards with count/layout/master inputs, structure-confirm screen, structure map, preview + conflict panel, result/error states                                     | Usable sidebar                                                                  | 2.0 d  |
| 7     | Bound-script E2E on both formats at standard **and** non-standard counts, arbitrary-doc binding, template-creation timing at the 20-sonnet cap, auto-format checks, README/AGENTS/docs | MVP signed off                                                                  | 0.7 d  |

Total ≈ 6.6 focused dev-days (5–7 calendar days): 4.25 baseline + ~1.0 d for
bidirectional sync (Q3 = B) + ~0.25 d for selectable counts + ~1.1 d for
arbitrary-document parsing/binding, with the connect-panel work replaced by
menu/sidebar plumbing.

Sequencing rule: phases 1–5 are testable from the bound project's script editor
via `runSelfTests()` and ad-hoc function calls, so no UI work is blocked on the
Docs loop.

## 10. Dev workflow & testing

- `pnpm run dev` renders the panel UI in a plain browser, where
  `google.script.run` does not exist; `gas-api.ts` switches to `mock-server.ts`
  when `typeof google === "undefined"` and shows a dev banner. The mock is
  deliberately dumb (canned fixtures for the "active" doc) so format rules never
  drift.
- Fast loop for real GAS: `pnpm run push`, then reload the doc and reopen the menu
  item. No deployment step, no version — the sidebar always serves the pushed
  `dist/`.
- `src/gas/selftest.gs`: `runSelfTests()` checks exact link groups for
  crown/heroic × first/last **across parameterized counts** (crown N = 2, 7, 20;
  heroic T = 3, 8, 15), slot key round-trips, template line counts, bounds
  rejection (`INVALID_SONNET_COUNT` for 1, 21, 16, and non-integers), and the
  pure resolution matrix: no change, one member edited, two members edited to the
  same text, two members edited differently (conflict), missing baseline
  (canonical fallback), blanked line warning.
- Parser fixtures (literal paragraph arrays, no Docs calls): numbered headings,
  roman-numeral headings, bare numbers, `Sonnet N` headings with punctuation,
  plain heading-styled titles, blank-line-separated sonnets, 4/4/4/2 vs 8/6
  stanza blanks, title + epigraph before sonnet 1, a 15-sonnet doc whose master
  matches `last` order, one matching `first` order, one matching neither, uneven
  line counts, one sonnet only, a table-based poem, and a prose document. Each
  asserts state, inferred format/master, and paragraph indices.
- Binding self-test: expected range count, config written, baseline cleared, and
  a fingerprint mismatch rejected.
- Baseline store has its own self-test with a >9 KB fixture to exercise chunking,
  plus a >64 KB fixture expecting the explicit quota error, and a shrink case
  that must delete surplus chunks.
- `scripts/run-poem-tests.mjs` parses real public-domain English crowns and
  asserts their structure, seam variants, canonical adoption, propagation,
  conflicts and heading variants: Donne's _La Corona_ (7), Wroth's _A Crown of
  Sonnets Dedicated to Love_ (14), and a constructed 15-sonnet heroic version of
  Wroth. Provenance and edition variants: `tests/fixtures/README.md`.
- `scripts/integration-smoke.mjs` drives the server functions against a fake
  document object model: template render → bind → preview → apply, bidirectional
  propagation, conflict resolution, stale fingerprints, heroic master links, ring
  closure, arbitrary-doc binding, and drift. It runs in `pnpm test`.
- `vitest` covers the XState machine transitions and the panel rendering
  against the mock server (`test:web`); no GAS needed.
- Manual E2E checklist (`_docs/e2e-checklist.md`), required before sign-off:
  reload doc → menu present → empty doc → template (standard 7, 4/4/4/2) → type
  lines → sync → verify links → edit the **second** copy of a linked line and
  sync (bidirectional) → edit both copies differently and check the conflict
  panel → close crown → reopen panel → re-sync is a no-op → heroic master
  matches for both master orders → crown with N = 9 and heroic with T = 8
  (partial master warning) → stanza layout 8/6 renders correctly → count bounds
  rejected in UI and server → 20-sonnet template creation completes and is timed
  → **hand-written doc** with `Sonnet 1…N` headings confirms and syncs → doc
  separated only by blank lines confirms and syncs → doc with title + epigraph
  parses without swallowing the title → prose doc reports unsupported →
  `READ_ONLY_ACCESS` on a view-only doc → **New poem** shows the destructive
  warning, requires the checkbox, and replaces the document in place (old ranges,
  config, and baseline gone; new baseline seeded).

## 11. Risks

| Risk                                                         | Impact                 | Mitigation                                                                                                                    |
| :----------------------------------------------------------- | :--------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| `setText` wipes inline formatting (italics) on changed lines | Medium (poetry)        | Write only diffs; document; post-MVP use text-range replacement                                                               |
| Edits invalidating line identity                             | High                   | Identity is re-parsed on every call; no anchors to lose (this replaced named ranges)                                          |
| User edits several copies of one line differently            | Medium (ambiguity)     | Explicit conflict rows; apply blocked until resolved; nothing is guessed                                                      |
| Copied doc inherits a stale baseline                         | Medium (missed change) | Fingerprint/`STALE` path plus `baseline: "initialized"` when it is inconsistent                                               |
| Baseline exceeds document-property quota                     | Low                    | ≤8 KB chunks, 8-chunk cap, explicit error, chunk cleanup on shrink                                                            |
| DocumentApp call latency (14 × sonnets slots)                | Low–Medium             | Single snapshot, diff-only writes, script lock                                                                                |
| Large sonnet count makes template creation slow or time out  | Medium                 | Caps 20/15, ~560 writes worst case, progress copy, explicit timeout error instead of a dead button                            |
| Count edited by hand after creation                          | Medium                 | `sonnets` in `pf:config` is authoritative; a mismatch is reported as `drift` with guidance                                    |
| Parser false positives on prose or mixed documents           | High (wrong writes)    | Strict validation (14 lines every sonnet, ≥2 sonnets, contiguous), explicit confirm-before-bind gate, `unsupported` otherwise |
| User keeps notes inside the poem body                        | Medium                 | Only contiguous 14-line groups are bound; extra paragraphs surface as a warning and are never written to                      |
| Copy/paste brings duplicate `pf:v1:line:*` names             | Medium                 | Names are non-unique by design; resolver requires one range per slot and reports duplicates as `drift`                        |
| Duplicate rules between mock and server                      | Low                    | Mock contains no rules                                                                                                        |
| Bound model limits distribution                              | Medium (product)       | MVP shares/copies the doc (script travels with it); Editor Add-on is the post-MVP path                                        |
| Script code visible to every doc editor                      | Low                    | No secrets in the project; documented in README                                                                               |
| Sidebar too narrow for tables                                | Medium (UX)            | Fixed 300 px: stacked rows instead of tables, compact 10 px line map, one-column cards                                        |
| Auto Format writes while the poet is typing                  | Medium                 | Two-poll fingerprint stability check; conflicts stop the loop; visible toggle                                                 |
| Template creation is destructive                             | High                   | Destructive alert + required checkbox for "New poem"; the server always resets, so a stale empty view cannot error            |

## 12. Post-MVP backlog

Editor Add-on packaging for distribution to users who do not share the doc;
wider dialog variant for large screens; master-at-start
variation (Wikipedia's alternate placement); resizing an existing template
(add/remove sonnets in place, re-deriving config and ranges); configurable lines
per sonnet; background sync while the panel is closed; quick-sync menu item that skips the panel;
page breaks, fonts, justification, indentation presets; other formats (sonnet
sequence, wreath of wreaths, villanelle); multi-tab; i18n (the UI ships US
English); export to PDF/text.

## 13. Decisions (resolved)

All format/access questions are settled; defaults are recorded in §2.6 and each
variant is an input in the UI.

1. ~~**Access model**~~ — **Editor Add-on with a menu/sidebar** (§3). No web
   app deployment, no doc-ID plumbing, shared document-property baseline.
2. ~~**Heroic master order**~~ — **default `last`** (the linking lines in the
   order they appear, Poetry Foundation), with a **radio for first lines**. The
   two are the same fourteen lines rotated, so the choice is presentational (§2).
3. ~~**Sync direction**~~ — **change-detection bidirectional sync** (§5), with
   explicit conflict resolution in the preview panel.
4. ~~**Line identity**~~ — **parsed from document content**, then bound to
   by parsing, with no document anchors; arbitrary documents are supported after
   an explicit confirmation step (§4.2–4.3). The template is a convenience, no
   longer a requirement.
5. ~~**UI language**~~ — **US English** (§7).
6. ~~**Counts**~~ — **user-selectable**, defaults 7 / 15, bounds 2–20 (crown) and
   3–15 total (heroic) for template generation; binding arbitrary docs has no
   cap. Lines per sonnet stay fixed at 14 (§2.4).
7. ~~**Stanza layout**~~ — **`4/4/4/2` default**, selectable: `8/6`, `4/4/3/3`,
   continuous (§2.5).

No open questions remain for the MVP.

## 14. Implementation status

Built and committed. Verified locally with `pnpm test`, `pnpm run lint`,
`pnpm run typecheck`, and `pnpm run build`.

- Server: formats/groups, parser, binding, config, chunked baseline, sync with
  conflicts, API envelope, menu + sidebar, self-tests.
- Client: typed API client with mock fallback, template cards with all option
  inputs, structure confirmation, linked-line map, sync preview with conflict
  resolution, US English copy.
- Tests: 174 pure assertions, 26 integration checks against a fake document
  model, and fixture tests over Donne's _La Corona_ (7), Wroth's _A Crown of
  Sonnets Dedicated to Love_ (14), and a constructed 15-sonnet heroic version of
  Wroth.

### Deviations from this plan (both deliberate)

1. **Templates seed the baseline with their placeholder texts** (§5.3), so the
   first preview is empty instead of replacing one placeholder with another.
2. **Line equality is typographic** (`normalizeLine`) rather than exact: real
   crowns adapt punctuation and capitalisation at every seam (`"…might."` /
   `"…might,"`, `"Ran …"` / `"ran …"`). Without this, binding Donne or Wroth
   proposed rewriting every seam. Word-level edition variants
   (`Immensitie`/`Immensity`) still surface as changes.

The fixture work changed one product decision, not just the tests: exact
equality would have "corrected" the punctuation poets deliberately vary at
seams.

### Not built (blocked or post-MVP)

- Real-document E2E (`_docs/e2e-checklist.md`): needs the add-on test deployment
  installed for the account (one click in Deploy → Test deployments → Install)
  and the owner's authorization.
- Marketplace publishing (public listing) — the current install is a test
  deployment.
- Editor Add-on packaging, sidebar, resize/extend, i18n, quick-sync menu actions.

### Final implementation notes (post-MVP tweaks)

These differ from the design text above and are the shipped behavior:

1. **Named ranges were removed.** Docs invalidated them on normal text edits, so
   nearly every edit reported drift and disabled auto-format. Identity is parsed on
   every call; legacy ranges are cleaned up but not used.
2. **Rebuild/repair was removed** with the anchors; a broken layout is restored by
   fixing the lines (or New poem), and auto-format simply waits (`incomplete`).
3. **Sync is called Format in the UI.** "Format" is the big button at the top of the
   panel; "Auto Format" is the checkbox beside it. Internal API names still use
   `sync`.
4. **The line grid shows character counts** for every line, not just linked slots.
5. **Creating a template always replaces the document** (no `NOT_EMPTY` error).
