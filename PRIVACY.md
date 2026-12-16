# KiriTori Privacy Policy / プライバシーポリシー

Last updated / 最終更新日: 2026-12-16

[日本語](#日本語) | [English](#english)

## 日本語

KiriTori は、ユーザーが指定したウェブページを撮影、編集、保存する Chrome 拡張機能です。このポリシーは KiriTori によるデータの取扱いを説明します。

### 取り扱うデータと利用目的

自動マスキングを有効にすると、各撮影直前にページの文字と一部の入力欄をブラウザー内で調べ、検出位置を画像上で黒塗りします。検出した文字列の一覧は保存しません。編集下書きは作成しません。ページタイトルや URL、ファイル名はマスキングの対象外です。

- **ページの内容と撮影画像:** ユーザーが撮影を開始したとき、対象タブの表示内容やページ情報にアクセスし、撮影範囲の選択、スクロール撮影、ページ送り、ファイル名の作成などに利用します。画像には個人情報や機密情報が含まれる場合があります。撮影と画像処理はブラウザー内で行います。
- **編集下書き:** 編集画面の元画像、編集内容、ページタイトルと URL などの情報、出力設定、更新日時を端末内に保存して、編集の復元に利用します。URL には検索語や識別子などが含まれる場合があります。元画像には、塗りつぶしやぼかしを適用する前の内容が含まれます。
- **設定:** 撮影や出力の設定、撮影プリセットの名前と設定、マスキング対象とカスタムルール（対象名と正規表現）、下書きの保存期間、完了通知の表示時間、ガイド・更新情報の表示に使うバージョン、表示テーマ、編集ツールのショートカット、登録した色、編集ツールバーの位置と向きを端末内に保存します。サイト別設定を有効にした場合は、設定を適用するためにサイトのホスト名も保存します。
- **失敗履歴:** 撮影の失敗を確認できるよう、日時、撮影範囲、処理段階、利用可能な原因と対処方法を端末内に最大 10 件保存します。撮影画像、ページの URL・タイトル、エラーの原文は失敗履歴に記録しません。

### 保存期間と削除

編集下書きは初期設定で 7 日間保存されます。ポップアップの「編集下書き」で、保存しない、または 1 日・7 日・30 日を選べます。保存期間は下書きの更新時から計算され、設定の変更はその後に開く編集画面から適用されます。期限が過ぎた下書きは、次に KiriTori を開いたときに削除されます。出力後も、期限切れまたは削除まで下書きは残ります。

「詳細設定」の「設定を初期化」で、端末内の撮影設定、サイト別設定、マスキングルール、表示・編集設定を削除できます。撮影プリセットは削除を選択した場合だけ削除されます。既存の下書きと失敗履歴は残ります。

下書きはポップアップから個別に削除するか、すべて削除できます。失敗履歴もポップアップから削除できます。サイト別設定は、対象サイトで「このサイトの設定を保存」をオフにすると削除されます。拡張機能を削除すると、拡張機能内の保存データも削除されます。

設定のエクスポートで作成するJSONにはサイト名やカスタムルールが含まれます。画像・下書き・失敗履歴は含みません。インポートは端末内で処理します。設定を初期化してもエクスポート済みのファイルは削除されません。

ダウンロードしたファイルやクリップボードにコピーした画像は、下書きとは別に管理されます。不要になったファイルやクリップボードの内容は、利用者がそれぞれ削除・変更してください。端末のバックアップや同期サービスがこれらのファイルを扱う場合は、そのサービスの設定やポリシーが適用されます。

### 外部送信と第三者への提供

KiriTori は撮影画像、ページ内容、下書き、設定、失敗履歴を開発者や外部サービスに送信せず、第三者に販売・提供しません。ユーザーが保存・コピーした画像を別のサービスで共有する場合の取扱いは、そのサービスに従います。

KiriTori による Google API から取得した情報の使用は、Chrome ウェブストアのユーザーデータポリシー（Limited Use 要件を含む）に従います。

### お問い合わせと変更

このポリシーについては、[KiriTori の GitHub Issues](https://github.com/noritaka1166/kiritori/issues) からお問い合わせください。Issues は公開されるため、撮影画像や個人情報を投稿しないでください。

機能やデータの取扱いが変わる場合は、このポリシーを更新し、最終更新日を変更します。

## English

KiriTori is a Chrome extension for capturing, editing, and saving web pages selected by the user. This policy explains how KiriTori handles data.

### Data handled and purposes

When automatic masking is enabled, KiriTori checks page text and certain form fields locally before each frame and blacks out matching areas in the image. It stores no list of matches and creates no editing drafts for these captures. Titles, URLs and file names are not masked.

- **Page content and captures:** When you initiate a capture, KiriTori accesses the target tab's visible content and page information to select the capture area, capture scrolling content, navigate pages, and create file names. Captures may contain personal or sensitive information. Capturing and image processing take place in your browser.
- **Editing drafts:** KiriTori stores the original image, edits, information such as the page title and URL, output settings, and update time on your device so you can restore your work. URLs may contain search terms, identifiers, or other information. The original image contains content from before any fill or blur was applied.
- **Settings:** Capture and output settings, preset names and settings, masking choices and custom rules (names and regular expressions), draft retention preferences, notification duration, version information for onboarding and release notes, display theme, editor shortcut assignments, saved colors, and the editor toolbar position and orientation are stored on your device. If you enable site-specific settings, the site's hostname is also stored to apply those settings.
- **Failure history:** Up to 10 entries are stored on your device to help you understand capture failures. These include the time, capture scope, processing stage, and available reasons and suggestions. Captures, page URLs and titles, and raw error messages are not recorded in this history.

### Retention and deletion

Editing drafts are retained for 7 days by default. Under **Editing drafts** in the popup, you can choose not to save drafts or retain them for 1, 7, or 30 days. Retention is calculated from the last draft update; changes to the setting apply to editors opened afterward. Expired drafts are deleted the next time KiriTori opens. Drafts remain after output until they expire or are deleted.

Under **Advanced settings**, **Reset settings** removes local capture preferences, site settings, masking rules, display and editor preferences. Capture presets are removed only if selected. Existing drafts and failure history are retained.

You can delete individual drafts or all drafts from the popup, and clear failure history there as well. To remove a site's settings, turn off **Save settings for this site** on that site. Removing the extension also removes its stored extension data.

Exported settings files include site names and custom masking rules. They exclude images, drafts and failure history. Imports are processed locally. Resetting settings does not delete exported files.

Downloaded files and images copied to the clipboard are managed separately from drafts. Delete or replace them yourself when no longer needed. If a device backup or synchronization service handles these files, its settings and policies apply.

### Transmission and third parties

KiriTori does not transmit captures, page content, drafts, settings, or failure history to the developer or external services, and does not sell or share them with third parties. If you share a saved or copied image using another service, that service's practices apply.

KiriTori's use of information received from Google APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

### Contact and changes

For questions about this policy, contact us through [KiriTori GitHub Issues](https://github.com/noritaka1166/kiritori/issues). Issues are public; please do not post captures or personal information.

We will update this policy and its last-updated date if features or data practices change.
