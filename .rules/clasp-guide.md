# clasp + Vite 開発ガイドライン（container-bound）

このプロジェクトは **ドキュメントにバインドされた Apps Script** です。
`doGet` も Web アプリデプロイも使いません。メニュー → ダイアログで UI を出します。

- Source: https://developers.google.com/apps-script/guides/bound
- Source: https://github.com/google/clasp/blob/master/README.md#create

## 初回セットアップ 【MUST】

1. clasp にログイン:
   ```bash
   pnpm exec clasp login
   ```
2. Poems を書く Google ドキュメントを用意し、そのドキュメントにスクリプトを
   バインドする。次のどちらか:
   ```bash
   pnpm exec clasp create-script --parentId <docId> --rootDir dist --title "Poetry Formatter"
   ```
   またはドキュメントの **Extensions → Apps Script** でプロジェクトを作成し、
   スクリプト ID をコピーして:
   ```bash
   pnpm exec clasp clone-script <scriptId>
   ```
3. `.clasp.json` の `rootDir` が `dist` であることを確認する。

> `.clasp.json` は `.gitignore` 済み。コミットしないこと。
> `clasp create-script` はスタンドアロンのプロジェクトを作るので、必ず
> `--parentId` を指定する。

## 開発サイクル 【MUST】

1. **コードの修正**: ブラウザ側は `src/web/`、Apps Script 側は `src/gas/`。
2. **セルフテスト**:
   ```bash
   pnpm run test:gas
   ```
3. **ビルド + 同期 (Push)**:
   ```bash
   pnpm run push
   ```
   `pnpm run build` が `dist/`（`index.html` + 全 `.gs`）を生成し、
   `clasp push --force` が実行されます。
4. **動作確認**: ドキュメントを再読み込みし、`Poetry Formatter` メニューから
   ダイアログを開く。初回は認可プロンプトが出ます。

## デプロイについて

- バインドスクリプトの UI は **プロジェクトから直接配信** されるため、
  バージョン作成やデプロイは不要です。`clasp push` がそのまま反映されます。
- `clasp deploy` / `clasp list-deployments` は Editor Add-on 公開時のみ必要
  （MVP 対象外）。

## 開発上の注意点 【SHOULD】

- **アクセス権限**: スクリプトはドキュメントの権限を継承する。編集権を持つ人は
  コードも閲覧・実行できる。秘密情報を置かないこと。閲覧のみのユーザーは
  実行できるが書き込みは失敗する（`READ_ONLY_ACCESS`）。
- **`webapp` ブロックを追加しない**。スコープは `documents.currentonly` と
  `script.container.ui` のみ。
- **サーバー関数**: `onOpen` / `openFormatter` / `api*` はトップレベル関数とし、
  `export` しない。`src/gas/` 内では ESM import/export を使わない。
- **HTML の配信**: `HtmlService.createHtmlOutputFromFile("index")` は push 後の
  `dist/index.html` を参照する（ソースは `src/web/index.html`）。
- **ダイアログサイズ**: `setWidth(780).setHeight(640)`。Docs はこれを初期サイズと
  して尊重する。必要なら `google.script.host.setWidth/setHeight` で変更する。
- **新しいドキュメント**: バインドスクリプトはコピーに付いてくるので、
  File → Make a copy で新しい詩を始める（アプリの "New poem" リンク）。
- **依存関係**: npm パッケージは GAS ランタイムでは動きません。GAS ライブラリか
  Web 側 CDN を使う。

## 便利なコマンド

- `pnpm exec clasp open-script`: GAS エディタを開く
- `pnpm exec clasp logs --watch`: 実行ログをリアルタイム確認
- `pnpm exec clasp status`: push 対象ファイルの確認
