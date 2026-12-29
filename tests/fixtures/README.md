# Public-domain poem fixtures

These are real English crowns of sonnets used by `scripts/run-poem-tests.mjs`.
Every file is one paragraph per line, with blank lines between sonnets, and no
headings (the tests also derive a heading-labelled variant on the fly).

## Provenance

| File                  | Poem                                                                 | Text source                                                                                   | Public domain because                             |
| :-------------------- | :------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :------------------------------------------------ |
| `donne-la-corona.txt` | John Donne, _La Corona_ (7 sonnets)                                  | _The Poems of John Donne_, ed. H. J. C. Grierson (1912), 1633 text — Project Gutenberg #48688 | Donne died 1631; the edition is from 1912         |
| `wroth-crown.txt`     | Lady Mary Wroth, _A Crown of Sonnets Dedicated to Love_ (14 sonnets) | Wikisource, `A Crown of Sonnets Dedicated to Love` (PD-old-100)                               | Wroth died 1651/1653; transcription is PD-old-100 |
| `wroth-heroic.txt`    | Wroth's 14 sonnets + a master sonnet (**constructed**)               | Derived from `wroth-crown.txt` by concatenating the first line of each sonnet, in order       | Underlying lines are public domain                |

Only English, original-language texts are used — no translations.

### About `wroth-heroic.txt`

No public-domain **heroic** crown of sonnets in English is known: Wikipedia's
examples (Nelson, Sears, Taylor, Jess, McDonough) and the Poetry Foundation's are
all in copyright, and the older crowns (Donne, Wroth, Prešeren) are 7- or 14-sonnet
crowns. To exercise the 15-sonnet path with genuine English poetry, the fixture
appends a fifteenth sonnet assembled verbatim from the first lines of Wroth's
fourteen. It is a mechanical construction for testing, not a historical poem, and
is labelled as such.

Wroth's ring closes (sonnet 14 ends with the line that opens sonnet 1), so the
constructed sequence satisfies the heroic form: 14 authored sonnets, closed ring,
master built from the first lines.

## Edition variants preserved

The seams below differ by more than punctuation/capitalisation, so the app treats
them as real differences and offers to unify them:

| Fixture | Seam  | Variant                                   |
| :------ | :---- | :---------------------------------------- |
| Donne   | 2 → 3 | `Immensity` / `Immensitie`                |
| Donne   | 7 → 1 | `crowne` / `crown`                        |
| Wroth   | 2 → 3 | `bands` / `bandes`                        |
| Wroth   | 5 → 6 | `profitt` / `Prophett`                    |
| Wroth   | 6 → 7 | `blest` / `bless'd`, `favours` / `favors` |

Everything else (closing punctuation, capitalisation at the seam, `Love.`/`Love,`)
is typographic and is considered already in sync.
