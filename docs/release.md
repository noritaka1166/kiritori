# KiriTori の配布用 ZIP 作成とリリース

| 目的 | 操作 | テスト成功後の成果物 |
| --- | --- | --- |
| 変更を検証する | PR を作成・更新するか、`main` に push | [CI](../.github/workflows/ci.yml) でビルドまで確認。成果物は保存しない |
| 公開せずに ZIP を取得する | [Release](https://github.com/noritaka1166/kiritori/actions/workflows/release.yml) を手動実行 | Artifacts に ZIP と SHA-256 ファイルを保存 |
| GitHub で公開する | `v<version>` タグを push | 上記の2ファイルを添付し、CHANGELOG の該当バージョンの本文を GitHub Releases に掲載 |

**Chrome ウェブストアへの提出は手動です。** GitHub で公開した場合は、同じリリースに添付された ZIP を提出に使います。

## 公開せずに ZIP を取得する

1. GitHub の **Actions → Release → Run workflow** で対象ブランチを選んで実行します。
2. 実行結果の **Artifacts** から `kiritori` をダウンロードします。手動実行では `github-release` ジョブはスキップされます。
3. 外側の `kiritori.zip` だけを展開し、`KiriTori-<version>.zip` と `KiriTori-<version>.zip.sha256` を同じフォルダーに置きます。

## GitHub Releases に公開する

1. `manifest.json` の `version` を更新し、[CHANGELOG.md](../CHANGELOG.md) の Unreleased の内容を新しいバージョンの見出しに移します。Unreleased の比較リンクも新しいタグを起点に更新してください。

   見出しは既存の `## [0.3.2](...)` と同じ形式で記載します。見出しの次の行から次の `## ` 見出しの直前までが公開本文です。小見出しには `###` を使えます。対象の見出しがない場合、重複している場合、本文が空の場合はタグの CI が失敗し、公開されません。

   リポジトリ直下で本文をプレビューし、変更をコミットして `main` に反映します。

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
