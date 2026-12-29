# Project Overview — Poetry Formatter

Google Docs にバインドした Apps Script + React ダイアログで、Crown of Sonnets /
Heroic Crown of Sonnets のリンク行を同期するアプリ。

## 技術スタック

| Category | Technology                                              |
| -------- | ------------------------------------------------------- |
| Runtime  | Google Apps Script (V8), container-bound                |
| UI       | React 19 + Vite 8, Tailwind CSS v4, shadcn/ui (Base UI) |
| Tooling  | clasp 3, Oxlint, Oxfmt, pnpm                            |
| Tests    | `src/gas/selftest.gs` + `scripts/run-selftest.mjs`      |

## ディレクトリ構造

- `src/web/`: ダイアログ UI（`.tsx`, `.css`, `index.html`）
- `src/gas/`: Apps Script 側（`.gs`, `appsscript.json`）。ESM 禁止
- `dist/`: ビルド成果物（clasp 同期対象、disposable）
- `scripts/`: セルフテスト用 Node ハーネス
- `_docs/`: プランと手動テストチェックリスト

## 主要な設計

- 行の同一性は **ドキュメントのパース結果** から決まる。テンプレートは必須ではない
- 名前付きレンジ `pf:v1:line:*` はパース結果をキャッシュするだけ
- 設定と同期ベースラインはドキュメントプロパティ（共有・コピーに追随）
- 双方向同期。競合はプレビューで明示的に解決する

## ガイドライン参照

| Topic               | File                      |
| ------------------- | ------------------------- |
| clasp 操作          | `.rules/clasp-guide.md`   |
| TypeScript 開発基準 | `.rules/typescript.md`    |
| コードスタイル      | `.rules/readable-code.md` |
| コードレビュー      | `.rules/styleguide.md`    |
| MVP プラン          | `_docs/plans/mvp-plan.md` |
