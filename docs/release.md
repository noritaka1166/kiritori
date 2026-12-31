# KiriTori の配布用 ZIP 作成とリリース

| 目的 | 操作 | テスト成功後の成果物 |
| --- | --- | --- |
| 変更を検証する | PR を作成・更新するか、`main` に push | [CI](../.github/workflows/ci.yml) でビルドまで確認。成果物は保存しない |
| 公開せずに ZIP を取得する | [Release](https://github.com/noritaka1166/kiritori/actions/workflows/release.yml) を手動実行 | Artifacts に ZIP と SHA-256 ファイルを保存 |
| GitHub で公開する | `v<version>` タグを push | 上記の2ファイルを添付し、CHANGELOG の該当バージョンの本文を GitHub Releases に掲載 |

**Chrome ウェブストアへの提出は手動です。** GitHub で公開した場合は、同じリリースに添付された ZIP を提出に使います。

## リリース準備

公開前に、次のファイルを同じバージョンの内容にそろえます。準備だけを依頼された場合は、公開を開始するタグのプッシュやストア提出まで進めません。

1. `git status --short` で既存の変更を確認し、最新のリリースタグからの変更を調べます。バージョンは依頼内容と変更範囲に合わせて決めます。
2. `manifest.json` の `version` を更新します。
3. `CHANGELOG.md` の Unreleased にある内容と前回リリース以降の変更を確認し、新しいバージョンの見出しと本文を追加します。日付は UTC、リンクは新しいタグに合わせ、Unreleased の比較元も新しいタグに更新します。本文は実装済みの変更を記載します。
4. `popup.html` の `#updates` にある「新機能」を、今回の変更を代表する短い説明に更新します。新機能がない場合も、古い説明を新バージョンの新機能として表示せず、今回の主な改善や修正を正確に紹介します。見出しのバージョンは `popup-extras.js` が `manifest.json` から表示するため、手入力しません。
5. ポップアップの文言に対応する `i18n.js` のキーと `_locales/en`、`ja`、`zh_CN`、`zh_TW` のメッセージを更新します。使用しなくなったキーや、`tests/locales.test.mjs` の新機能表示テストも確認します。
6. `node scripts/release-notes.mjs` で新しいバージョンの本文を抽出し、`node --test tests/*.test.mjs` と、変更に関連する E2E テストを実行します。E2E の依存関係を追加インストールする必要がある場合は、実行前にユーザーへ知らせます。対象コミットの CI と SonarQube など、利用している品質チェックの結果も確認します。
7. 通常の Chrome で拡張機能を再読み込みし、今回変更した操作を試します。撮影の変更はプレビューだけでなく保存画像も確認します。実施できなかった確認はリリース判断に残します。
8. 配布 ZIP をビルド・検証する場合、既存の `dist/KiriTori-<version>.zip` がないか先に確認します。`scripts/release.py` は同名の ZIP を置き換えるため、既存の成果物を保護する必要がある場合は一時コピーで検証します。古いバージョンの ZIP を新しいリリースに流用しません。

## 公開せずに ZIP を取得する

1. GitHub の **Actions → Release → Run workflow** で対象ブランチを選んで実行します。
2. 実行結果の **Artifacts** から `kiritori` をダウンロードします。手動実行では `github-release` ジョブはスキップされます。
3. 外側の `kiritori.zip` だけを展開し、`KiriTori-<version>.zip` と `KiriTori-<version>.zip.sha256` を同じフォルダーに置きます。

## GitHub Releases に公開する

1. 上記の「リリース準備」を完了し、`manifest.json`、[CHANGELOG.md](../CHANGELOG.md)、ポップアップの「新機能」と翻訳が一致していることを確認します。

   見出しは既存の `## [0.3.2](...)` と同じ形式で記載します。見出しの次の行から次の `## ` 見出しの直前までが公開本文です。小見出しには `###` を使えます。対象の見出しがない場合、重複している場合、本文が空の場合はタグの CI が失敗し、公開されません。

   リポジトリ直下で本文をプレビューし、公開が指示されている場合は、必要な変更をコミットして `main` に反映します。

   ```sh
   node scripts/release-notes.mjs
   ```

2. ローカルで公開対象のコミットをチェックアウトし、次のコマンドでコミットとバージョンを確認します。

   ```sh
   git status --short
   git log -1 --oneline
   node -p "require('./manifest.json').version"
   ```

3. 未コミットの変更がなく、対象コミットの CI が成功していることを確認してから、リポジトリ直下で次を実行します。**タグを push すると公開処理が始まります。**

   ```sh
   tag="v$(node -p "require('./manifest.json').version")" &&
     git tag "$tag" &&
     git push origin "refs/tags/$tag"
   ```

4. [Release ワークフロー](../.github/workflows/release.yml) が完了したら、[Releases](https://github.com/noritaka1166/kiritori/releases) の対象タグでリリースノートと **Assets** を確認し、配布用 ZIP と対応する `.sha256` をダウンロードします。

タグ名は `manifest.json` のバージョンに `v` を付けた値と完全に一致する必要があります。例えば `0.3.2` なら `v0.3.2` です。公開ジョブは CI が作成した ZIP の SHA-256 を照合し、その ZIP を再ビルドせずに添付します。

## SHA-256 の確認とストアへの提出

ダウンロードした2ファイルのあるフォルダーで、OS に合ったコマンドを実行します。`0.3.2` は提出するバージョンに置き換えてください。

**macOS**

```sh
shasum -a 256 -c KiriTori-0.3.2.zip.sha256
```

**Linux**

```sh
sha256sum --check KiriTori-0.3.2.zip.sha256
```

`OK` と表示されたら、**内側の配布用 ZIP（`KiriTori-<version>.zip`）を展開せずに** Chrome ウェブストアにアップロードします。提出用 ZIP の直下には `manifest.json` があります。GitHub が自動生成する **Source code (zip)** や、Artifacts の外側の ZIP は提出に使えません。

## ローカルでビルドする

Node.js 24 と Python 3.9 以降（CI は 3.12）を用意し、リポジトリ直下で実行します。

```sh
python3 scripts/release.py
```

構文チェック、自動テスト、ZIP の検証に成功すると、`dist/KiriTori-<version>.zip` のパスと SHA-256 が表示されます。ローカルのスクリプトは `.sha256` ファイルを作成・更新しません。
