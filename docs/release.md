# 配布用ZIPの作成

Node.js 24とPython 3.9以降がある環境で、リポジトリ直下から `python3 scripts/release.py` を実行します。構文チェックと自動テストが通ると、manifest.jsonのバージョンを使って `dist/KiriTori-<version>.zip` を生成し、SHA-256を表示します。

GitHub Actions の「Build extension ZIP」は手動実行、またはバージョンに一致するタグ（例 `v0.3.0`）のプッシュで起動します。ストアへの公開は行いません。

実行結果の「Artifacts」から `KiriTori-<version>.zip` をダウンロードし、解凍せずに Chrome ウェブストアにアップロードします。

旧形式の `KiriTori-extension.zip` は一度だけ解凍し、中の `KiriTori-<version>.zip` をアップロードしてください。どちらの場合も、提出する ZIP の直下に `manifest.json` があります。
