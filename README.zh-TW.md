# KiriTori

[![從 Chrome 線上應用程式商店安裝 KiriTori](https://img.shields.io/badge/Chrome_Web_Store-KiriTori-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![Chrome 線上應用程式商店使用者人數](https://img.shields.io/chrome-web-store/users/aiibdpdkfncgjcmimiedhcchdpgpfcgb?label=Chrome%20users)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![CI](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml)
[![最新版本](https://img.shields.io/github/v/release/noritaka1166/kiritori)](https://github.com/noritaka1166/kiritori/releases/latest)
[![MIT 授權條款](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*輕鬆擷取，自由編輯，留在本機。*

![KiriTori](docs/images/marquee-1400x560.png)

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | 繁體中文

KiriTori 是 Chrome 的螢幕截圖擴充功能。截圖與影像處理都在瀏覽器內完成，網頁內容不會上傳至外部服務。

介面會跟隨 Chrome 的顯示語言，支援繁體中文、簡體中文、日文及英文。其他語言預設顯示英文。變更顯示語言後，必要時請重新啟動 Chrome。

## 安裝

**[從 Chrome 線上應用程式商店安裝 KiriTori](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)**

### 使用 ZIP 檔案手動安裝

**[下載最新版本](https://github.com/noritaka1166/kiritori/releases/latest)**

在 **Assets** 中選擇 `KiriTori-<版本號>.zip`。若沒有此檔案，可使用 **Source code (zip)**。

<details>
<summary>解壓縮前驗證 SHA-256（選用）</summary>

僅適用於打包發行的 ZIP。將相同版本的 `.zip.sha256` 檔案儲存到同一資料夾，在該資料夾中執行以下指令。請將 `0.3.1` 換成下載的版本號。

**macOS**

```sh
shasum -a 256 -c KiriTori-0.3.1.zip.sha256
```

**Linux**

```sh
sha256sum -c KiriTori-0.3.1.zip.sha256
```

**Windows (PowerShell)**

```powershell
$zip = 'KiriTori-0.3.1.zip'
$expected = (Get-Content "$zip.sha256" -Raw -ErrorAction Stop).Split(' ')[0]
(Get-FileHash $zip -Algorithm SHA256 -ErrorAction Stop).Hash -eq $expected -and $expected -match '^[a-f0-9]{64}$'
```

僅在結果為 `OK` 或 `True` 時繼續解壓縮。

</details>

在 Chrome 116 或更新版本中手動安裝：

1. 解壓縮 ZIP 檔案，找到包含 `manifest.json` 的資料夾。
2. 開啟 `chrome://extensions` 並啟用「開發人員模式」。
3. 點選載入未封裝的擴充功能，選擇上述資料夾。
4. 在一般網頁開啟 KiriTori，選擇「可見區域」，按「截圖並輸出」。預設會開啟預覽。

## 畫面範例

[查看加上標註的編輯畫面](docs/images/zh-TW/01-editor.png)

<p>
  <a href="docs/images/zh-TW/02-capture.png"><img src="docs/images/zh-TW/02-capture.png" width="49%" alt="選擇截圖範圍"></a>
  <a href="docs/images/zh-TW/03-privacy.png"><img src="docs/images/zh-TW/03-privacy.png" width="49%" alt="自動遮蔽個人資訊"></a>
</p>
<p>
  <a href="docs/images/zh-TW/04-export.png"><img src="docs/images/zh-TW/04-export.png" width="49%" alt="圖片與 PDF 儲存設定"></a>
  <a href="docs/images/zh-TW/05-shortcuts.png"><img src="docs/images/zh-TW/05-shortcuts.png" width="49%" alt="鍵盤快速鍵"></a>
</p>

## 截圖與輸出

<details>
<summary>觀看示範（日文介面） · 選取元素並擴大截圖範圍</summary>

![選取元素並擴大截圖範圍](docs/zenn/images/kiritori/element.gif)

</details>

- **可見區域**會擷取目前畫面。選擇**選取範圍**後，可在網頁上拖曳框選。
- **頁面元素**會標示游標下的圖片或卡片。按一下或按 Enter 擷取畫面中可見的矩形範圍，包含遮擋的內容。按 ↑ 選擇上層元素，↓ 返回，Esc 取消。
- **整個頁面**會垂直捲動並拼接影像。固定或隨頁面移動的元素可能會暫時隱藏，以免重複出現。
- **可捲動區域**適用於表格或清單。點選區域後按「擷取此區域」。整個區域必須在畫面內，固定表頭只保留在第一個畫面。完成或取消後會還原捲動位置。兩種捲動模式都不會拼接水平捲動才看得到的內容，也無法選取其他框架內的捲動區域。
- **翻頁截圖**可依序擷取多個頁面，詳見下節。

可立即截圖、延遲 3 或 5 秒，或自訂 1～999 秒的延遲。網頁與擴充功能圖示會顯示倒數，可趁此時開啟選單或工具提示。倒數結束後才會開始選取範圍或元素。右鍵選單、快速鍵和網站設定也會使用此延遲。

可輸出 PNG、JPEG 或 PDF。複製到剪貼簿的圖片一律為 PNG，PDF 僅能儲存為檔案。關閉預覽後，儲存或複製成功時，原網頁下方預設會顯示 3 秒通知。選擇「保存並複製」時，兩項操作都完成後才會通知。

複製時請讓截圖網頁或編輯器保持在前景。如果原網頁不支援剪貼簿 API，即使關閉預覽也會開啟編輯器，此時不會儲存草稿。

## 翻頁截圖

<details>
<summary>觀看示範（日文介面） · 連續擷取三頁並在儲存 PDF 前預覽</summary>

![連續擷取三頁並在儲存 PDF 前預覽](docs/zenn/images/kiritori/pages.gif)

</details>

先選擇每一頁的擷取範圍。若要擷取可捲動區域，請先選好區域，再點選網頁上的「下一頁」按鈕。PNG、JPEG 會依序儲存為編號圖片，PDF 則會儲存為一份多頁檔案。頁數上限為 1～50 頁，預設 20 頁。翻頁後等待時間為 500～10000 毫秒，預設 1500 毫秒。

如果按鈕停用或消失、頁面重複、無法確認頁面變化，或無法重新找到指定區域，程式會停止並保留已擷取的頁面。載入較慢時可延長等待時間。請勿切換分頁或調整視窗大小。不支援跨來源連結、另開分頁及部分網站的特殊翻頁方式。

可逐頁預覽或垂直排列檢視，逐頁預覽時可按 ← / → 翻頁。此模式不支援編輯、複製到剪貼簿、隱藏廣告或手動隱藏元素。

## 檔名與長頁面

可調整網頁標題、日期時間和網站網域的排列順序。儲存路徑相對於 Chrome 的下載資料夾，例如 `Screenshots/Research`。請在 Chrome 設定中變更下載資料夾的位置。

整頁或可捲動區域截圖可以按畫面或區域高度分割儲存。PNG、JPEG 會輸出編號圖片，PDF 會輸出多頁檔案。分割位置可能切到文字或圖片。複製時仍會使用完整圖片。

捲動截圖上限為 1～200 個畫面，預設 80 個。達到上限時會輸出已擷取的部分。即使選擇分割儲存，影像總計仍以 8000 萬像素為限，單邊不得超過 32000 像素。

捲動後可額外等待 200、600 或 1500 毫秒，或自訂 0～10000 毫秒。等待捲動穩定與 Chrome 的截圖頻率限制可能讓實際間隔更長。

## 自動遮蔽個人資訊

<details>
<summary>觀看示範（日文介面） · 遮蔽電子郵件地址和員工編號</summary>

![遮蔽電子郵件地址和員工編號](docs/zenn/images/kiritori/mask.gif)

</details>

開啟後可分別選擇電子郵件地址、日本電話號碼、疑似信用卡號、IPv4 位址及密碼欄位。預設全選。一般文字欄位只要有內容符合條件，就會遮蔽整個欄位。

自訂規則需填寫名稱和正規表示式，例如員工編號 `EMP-\d{6}`。規則儲存在本機，也可依網站設定。使用 JavaScript Unicode 模式比對原文，區分大小寫，無須加上前後斜線。最多 200 個字元，不支援可比對空字串的運算式、反向參照或重複群組。

**輸出前請檢查預覽是否有遺漏。** 每次擷取前會在本機檢查文字和部分輸入欄位，將相符區域塗黑。自動遮蔽會強制開啟預覽，不儲存編輯草稿，也不能在編輯器中復原遮蔽。圖片中的文字不在偵測範圍內，框架內、跨元素或移動中的文字也可能遺漏。網頁標題、網址及檔名不會遮蔽。若擷取尺寸變動導致無法確認遮蔽位置，程式會停止輸出。

## 隱藏廣告和其他元素

「截圖時隱藏廣告」預設關閉。開啟後會依常見標籤、ID、類別與廣告框架暫時隱藏廣告。可能會漏掉廣告或誤隱藏其他內容。返回頁首按鈕也可能無法辨識。

開啟「截圖前選擇要隱藏的元素」，可點選多個元素、復原上一次選取、按 ↑ 或 ↓ 在上層與原元素之間切換，或按 Esc 取消。隱藏元素可能改變版面。截圖完成或取消後會還原。

## 預覽與編輯

<details>
<summary>觀看示範（日文介面） · 加入紅框、箭頭和編號</summary>

![加入紅框、箭頭和編號](docs/zenn/images/kiritori/edit.gif)

</details>

「輸出前預覽和編輯」預設開啟，截圖後會在新分頁開啟編輯器。關閉後通常會直接輸出。可裁剪、加入箭頭、文字、矩形、橢圓、直線及數字標記。數字標記會從現有最大編號接續。點選圖片即可輸入文字，按 Enter 確認。

使用「選擇和調整」移動、變更顏色或刪除標註。拖曳白色控制點可調整文字、矩形或橢圓的大小，拖曳藍色控制點可旋轉文字。拖曳箭頭或直線的端點可調整長度與方向。本機最多可儲存 12 個自訂顏色。

「填滿遮蓋」會畫出不透明矩形。「標記」是半透明的，無法隱藏內容。「模糊」使用 2～160 像素的馬賽克方塊，數值越小越細緻。文字仍可能被辨識，分享前請確認。

浮動工具列會保持在畫面上。按點狀把手旁的按鈕切換方向，或拖曳到左右邊緣垂直停靠、上下邊緣水平停靠。在中間放開會保留方向。點選把手可切換停靠側，也能用方向鍵移動。位置和方向會儲存在本機。按減號縮小，點選小鳥即可還原。關閉設定面板後，再選一次工具即可開啟。

按「重新擷取」會回到原分頁，確認或修改上次的設定後即可再次擷取。若設定未自動開啟，請點選擴充功能圖示。範圍和手動隱藏的元素需重新選取。原分頁已關閉、已切換網頁或正在編輯復原的草稿時，無法重新擷取。

## 編輯快速鍵

按 `?` 查看目前的快速鍵。點選鍵盤圖示，選取工具欄位後直接按下想要的按鍵。按 Delete 或 Backspace 清除，再儲存。常用瀏覽器快速鍵和截圖快速鍵無法指派給工具。作業系統可能會攔截 Fn 等按鍵。

| 預設按鍵 | 工具 |
| --- | --- |
| V / C | 選擇和調整 / 裁剪 |
| A / R / O / L | 箭頭 / 矩形 / 橢圓 / 直線 |
| N / T | 數字標記 / 文字 |
| B / F / M | 模糊 / 填滿遮蓋 / 標記 |

方向鍵可將選取的標註或裁剪範圍移動 1 像素，按住 Shift 時每次移動 10 像素。Delete 或 Backspace 可刪除選取的標註，Esc 取消選取。按 `Ctrl+Z` 復原，`Ctrl+Shift+Z` 或 `Ctrl+Y` 重做。Mac 使用 `⌘Z` 和 `⌘⇧Z`。工具按鈕取得焦點時，可按方向鍵、Home 或 End 移動焦點，按 Enter 或空白鍵選取。

## 編輯草稿

在「編輯草稿」中可選擇不儲存或保留 1、7、30 天，預設 7 天。設定變更會套用至之後開啟的編輯器。草稿包含手動遮蓋前的原圖及編輯內容。輸出後仍會保留，可在彈出視窗復原、逐一刪除或全部刪除。過期的草稿會在下次開啟 KiriTori 時清除。

## 截圖預設與網站設定

按「儲存與管理」為目前的截圖、輸出及遮罩設定命名。選擇預設後，若啟用網站設定，則只套用至目前網站，否則套用至共用設定。要更新預設，請在「儲存與管理」中選取預設並按「覆寫」。刪除預設不會改變目前的截圖設定。

在「進階設定」中啟用「儲存此網站的設定」後，會依主機名稱儲存設定。子網域會分開處理。關閉此選項會刪除目前網站的設定並恢復共用設定。

## 快速操作與進度

- 在彈出視窗中使用 Tab 和方向鍵選擇範圍與格式。在文字欄位和下拉選單以外按 `Ctrl+Enter`（Mac 為 `⌘+Enter`）開始截圖。
- 右鍵選單可指定截圖範圍，其他選項沿用已儲存的設定。預設截圖快速鍵為 `Ctrl+Shift+8`（Mac 為 `Command+Shift+8`），可在 `chrome://extensions/shortcuts` 變更。
- 開始截圖時彈出視窗會自動關閉。再次點選圖示即可查看進度或取消支援取消的操作。輸出開始後無法取消。

## 使用指南與設定

在彈出視窗底部點選「使用指南」或「新功能」，可再次查看首次使用指南和更新說明。點選截圖按鈕上方的摘要，可確認輸出位置和遮蔽對象。

在「進階設定」中，開啟「外觀」可選擇跟隨系統（預設）、淺色或深色。「儲存和複製完成通知」可設為 2、3、5 或 10 秒。關閉通知後仍會顯示錯誤。

- 「匯出或匯入設定」會開啟新分頁。請妥善保管包含網站名稱和自訂規則的 JSON 檔案。僅匯入自己匯出的檔案，檢查內容後再按「取代設定」。這會覆寫目前的設定和預設。圖片、草稿、失敗記錄和 Chrome 的截圖快速鍵不會移轉。
- 「重設設定」會清除網站設定和自訂規則，關閉自動遮蔽，並將草稿保留期恢復為 7 天。只有勾選「同時刪除截圖預設」才會刪除預設。現有草稿、失敗記錄和下載的檔案都會保留。

## 限制與權限

Chrome 內部網頁、Chrome 線上應用程式商店及其他無法存取的頁面不能截圖。若要擷取本機檔案，請在擴充功能詳細資料中允許存取檔案網址。

本機最多保留 10 筆失敗記錄，包括時間、範圍、階段及已知的原因和建議。記錄不含截圖、網址、標題或原始錯誤訊息。可在彈出視窗清除記錄。若輸出中途失敗，部分檔案或剪貼簿內容可能已產生。

- `activeTab` 可暫時存取啟動截圖的分頁。
- `scripting` 用於顯示選取介面與控制捲動。
- `downloads` 用於儲存檔案。
- `offscreen` 用於拼接圖片與轉換格式。
- `clipboardWrite` 用於複製圖片。
- `contextMenus` 用於顯示右鍵截圖指令。
- `storage` 用於在本機儲存設定，供彈出視窗、右鍵選單和快速鍵共用。

[隱私權政策（日文、英文）](PRIVACY.md)

## 社群與支援

[提問](https://github.com/noritaka1166/kiritori/discussions/categories/q-a) · [討論構想](https://github.com/noritaka1166/kiritori/discussions/categories/ideas) · [回報問題與功能需求](https://github.com/noritaka1166/kiritori/issues/new/choose)

[參與開發](CONTRIBUTING.md) · [私下回報安全漏洞](SECURITY.md) · [更新紀錄](CHANGELOG.md)
