# Marketplace listing copy

Paste these into the Google Workspace Marketplace SDK **Store listing** form.

## Basics

| Field                         | Value                                                                                                                                                                |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App name                      | Poetry Formatter                                                                                                                                                     |
| Short description (200 chars) | Format Crown of Sonnets and Heroic Crown of Sonnets in Google Docs. Linked lines stay in sync, the master sonnet is generated, and templates use clear placeholders. |
| Category                      | Productivity                                                                                                                                                         |
| Pricing                       | Free                                                                                                                                                                 |
| Regions                       | All regions                                                                                                                                                          |
| Languages                     | English (US)                                                                                                                                                         |
| Homepage                      | https://ivoilic.github.io/gas-poetry-formatter/                                                                                                                      |
| Privacy policy                | https://ivoilic.github.io/gas-poetry-formatter/privacy.html                                                                                                          |
| Terms of service              | https://ivoilic.github.io/gas-poetry-formatter/terms.html                                                                                                            |
| Support                       | https://github.com/ivoilic/gas-poetry-formatter/issues                                                                                                               |
| Developer name                | Ivo Ilić                                                                                                                                                             |
| Developer website             | https://github.com/ivoilic/gas-poetry-formatter                                                                                                                      |

## Detailed description

Poetry Formatter is an editor add-on for Google Docs that handles two linked
poetry forms:

**Crown of Sonnets** — any number of sonnets (seven by default). The closing line
of each sonnet becomes the opening line of the next, and the last sonnet closes
the ring by repeating the first sonnet's opening line.

**Heroic Crown of Sonnets** — the authored sonnets are chained like a crown, and
the final master sonnet is generated from their linking lines, in either
closing-line or opening-line order.

Features:

- Create a template in an empty document with explicit placeholders such as
  `[Sonnet 1 - Line 1]` — never sample poetry.
- Paste or write an existing poem: the add-on reads the document, shows the
  detected structure, and links it after you confirm.
- **Format** checks the linked lines and previews every change before writing.
- **Auto Format** keeps the open sidebar in sync as you write, about twice a
  second, without pressing a button.
- Conflicting edits are never guessed: the add-on stops and asks which version
  to keep.
- The line grid shows colour-coded link groups and a character count for every
  line.
- Typographic variants at seams are preserved — capitalisation and punctuation
  differences are not treated as changes.

Your poems never leave your document. Configuration and sync history are stored
in the document's own properties; there are no servers, analytics, or third-party
services. The add-on asks only for access to the current document and for the
Docs UI.

## Assets

| Asset            | File                                                  | Notes                                          |
| :--------------- | :---------------------------------------------------- | :--------------------------------------------- |
| Logo 128×128 PNG | `_docs/marketplace/assets/logo-128.png`               | Public-domain heraldic crown (Debrett's, 1865) |
| Screenshot 1     | `_docs/marketplace/assets/screenshot-empty.png`       | Template chooser                               |
| Screenshot 2     | `_docs/marketplace/assets/screenshot-bound.png`       | Bound document with the coloured line grid     |
| Screenshot 3     | `_docs/marketplace/assets/screenshot-parsed.png`      | Confirming a detected structure                |
| Screenshot 4     | `_docs/marketplace/assets/screenshot-unsupported.png` | Unsupported-document guidance                  |

The screenshots are 1280×800 dev captures of the panel. Before submitting the
store listing, **replace them with real Google Docs screenshots** (open the
sidebar next to a document) so reviewers see the add-on in context. The
marketplace accepts 1280×800 or 640×400 PNG/JPG, 1–5 images.

## Scope justification

| Scope                                                   | Why                                                                                                                                             |
| :------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| `https://www.googleapis.com/auth/documents.currentonly` | Read the paragraphs of the document the add-on is opened in and rewrite only the linked lines during formatting. No other document is accessed. |
| `https://www.googleapis.com/auth/script.container.ui`   | Add the **Extensions → Poetry Formatter** submenu and display the sidebar in Docs.                                                              |

No user data is collected; the add-on has no backend.

## Privacy questionnaire (if asked)

- Does the app store user data? **No** — only document-local properties inside
  the user's own file.
- Does the app share data with third parties? **No.**
- Does the app use data for advertising? **No.**
- Does the app use data to determine creditworthiness? **No.**
