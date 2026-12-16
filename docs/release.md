# 配布用ZIPの作成

Node.js 24とPython 3.9以降がある環境で、リポジトリ直下から `python3 scripts/release.py` を実行します。構文チェックと自動テストが通ると、manifest.jsonのバージョンを使って `dist/KiriTori-<version>.zip` を生成し、SHA-256を表示します。

GitHub Actions の「Build extension ZIP」は手動実行、またはバージョンに一致するタグ（例 `v0.3.0`）のプッシュで起動します。成果物 `KiriTori-extension` を展開し、中の配布用ZIPを使用してください。ストアへの公開は行いません。
