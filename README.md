# KiriTori

[![Install KiriTori from the Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-KiriTori-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![Chrome Web Store users](https://img.shields.io/chrome-web-store/users/aiibdpdkfncgjcmimiedhcchdpgpfcgb?label=Chrome%20users)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![CI](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/noritaka1166/kiritori)](https://github.com/noritaka1166/kiritori/releases/latest)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*Capture clearly. Edit freely. Keep it local.*

![KiriTori](docs/images/marquee-1400x560.png)

English | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md)

KiriTori is a local Chrome screenshot extension. Captures and image processing stay in your browser; page content is not uploaded.

The interface follows Chrome's display language: English, Japanese, Simplified Chinese, or Traditional Chinese. Other languages fall back to English. Restart Chrome after changing its display language if necessary.

## Install

**[Install KiriTori from the Chrome Web Store](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)**

### Install manually from a ZIP file

**[Download the latest release](https://github.com/noritaka1166/kiritori/releases/latest)**

Under **Assets**, choose `KiriTori-<version>.zip`. If it is missing, use **Source code (zip)** instead.

<details>
<summary>Verify SHA-256 before extracting (optional)</summary>

For the packaged ZIP only, save the matching `.zip.sha256` file in the same folder. Run the command there, replacing `0.3.1` with the downloaded version.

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

Continue only if the result is `OK` or `True`.

</details>

To install manually in Chrome 116 or later, extract the ZIP first.

1. Open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked** and choose the folder containing `manifest.json`.
3. On a regular web page, open KiriTori, select **Visible area**, then **Capture and output**. The preview opens by default.

## Screenshots

[Open the annotated screenshot](docs/images/en/01-editor.png)

<p>
  <a href="docs/images/en/02-capture.png"><img src="docs/images/en/02-capture.png" width="49%" alt="Capture modes"></a>
  <a href="docs/images/en/03-privacy.png"><img src="docs/images/en/03-privacy.png" width="49%" alt="Automatic masking"></a>
</p>
<p>
  <a href="docs/images/en/04-export.png"><img src="docs/images/en/04-export.png" width="49%" alt="Image and PDF output"></a>
  <a href="docs/images/en/05-shortcuts.png"><img src="docs/images/en/05-shortcuts.png" width="49%" alt="Keyboard shortcuts"></a>
</p>

## Capture and output

<details>
<summary>Watch demo (Japanese UI) · Select an element and expand the selection</summary>

![Select an element and expand the selection](docs/zenn/images/kiritori/element.gif)

</details>

Choose **Visible area**, **Region**, **Element**, **Full page**, **Scrollable area**, or **Multi-page**. Drag to select a region. For **Element**, point to a card or image and click or press Enter to capture its visible rectangle, including overlapping content. Use ↑ for the parent, ↓ to return, or Esc to cancel.

For **Scrollable area**, select a table or list and click **Capture this area**. KiriTori scrolls that area and stitches its visible width from top to bottom, then restores its original scroll position. Sticky headers inside the area appear only in the first frame to avoid repeating them. The whole area must fit in the viewport when selected. Horizontal overflow and scroll areas inside frames are not captured.

Save PNG, JPEG or PDF files under Downloads. Clipboard copies always use PNG, even if you save a JPEG. PDF is save-only.

Capture immediately or set a delay of 3 seconds, 5 seconds, or a custom 1–999 seconds in the popup. The page and extension badge show the countdown. Open the popup to cancel. Use the delay to open a page menu or tooltip. Region and element selection starts after the delay. The setting also applies to context-menu and shortcut captures and can be saved per site.

## Multi-page capture

<details>
<summary>Watch demo (Japanese UI) · Capture three pages and preview the PDF</summary>

![Capture three pages and preview the PDF](docs/zenn/images/kiritori/pages.gif)

</details>

Choose **Multi-page** and specify whether to capture the visible area, the full page, or a scrollable area on each page. Select the scrollable area if needed, then click the page’s Next button. If you selected an area and it cannot be safely identified on a later page, capture stops and saves the pages already captured. KiriTori saves each page as numbered PNG/JPEG files or a multipage PDF. Choose 1–50 pages (default 20) and a wait of 500–10,000 ms after each click (default 1,500 ms).

Capture stops when the button is disabled or hidden, a page repeats, or the page change or button cannot be verified; captured pages are saved. Increase the wait for slow pages. Keep the tab active and the viewport size unchanged. Cross-origin links, new tabs, and some site-specific navigation are not supported. The overall image-size limit applies. Copying, ad hiding and manual element hiding are unavailable for this mode. With preview enabled, review pages one at a time or in a vertical list before saving. Editing is unavailable in this preview.

## Preview, editing and drafts

<details>
<summary>Watch demo (Japanese UI) · Add a box, an arrow and a number</summary>

![Add a box, an arrow and a number](docs/zenn/images/kiritori/edit.gif)

</details>

The popup provides local editor drafts under **Editing drafts**. Choose no saving or retention for 1, 7, or 30 days (default 7). Drafts contain the original image before manual redaction as well as your edits. Restore or delete individual drafts, or delete all drafts from the popup. Drafts remain after output until their expiry or deletion. Expired drafts are removed the next time KiriTori opens. Retention changes apply to subsequently opened editors.

Leave **Preview and edit before output** enabled to crop and annotate your capture. Turning it off normally sends the capture directly to the selected destination. Masking and clipboard fallback still open a preview. In the editor, choose **Text** and click the image to type. Use **Select and adjust** to move annotations. Drag the white handle to resize text and the blue handle to rotate it. Confirm text with Enter before adjusting its handles. For **Blur** (pixelation), set the block size from 2 to 160 pixels before drawing; smaller values produce finer blocks. Pixelation may not fully conceal text, so review the result before sharing.

The toolbar stays visible as you scroll. Use the button next to the dotted handle to rotate it. Drag the handle to a side for a vertical toolbar or to the top or bottom for a horizontal one. Drop in the middle to keep its orientation. Position and orientation are saved locally. Click the handle to switch sides or move it with the arrow keys. Horizontal tool settings open above or below the bar depending on space. Use the minus button to minimize and the bird icon to reopen. Reselect a tool to reopen its settings.

In a fresh capture preview, **Retake** returns to the original tab so you can review or change the settings before capturing again. If the popup does not open automatically, click the extension icon. Re-select any region or manually hidden elements. The original tab must still be on the same page. A saved editing draft is retained; retaking is unavailable from a restored draft.

Choose a basic color or use the color picker for text and arrows. Save up to 12 custom colors locally for later use; remove a saved color with the adjacent × button. Select an existing annotation before choosing a color to change it.

Use **Fill** and drag over an area to cover it with an opaque rectangle in the selected color. Use **Marker** to highlight with a translucent color; the content remains visible. Before sharing, check that every sensitive part is covered.

Choose **Number marker** and click the image to place sequential numbered circles. Choose their color and size, then use Select and adjust to move, recolor, resize or delete them. The next number follows the highest existing number.

Drag to draw a **Rectangle**, **Ellipse**, or **Line** using the selected color and size. Use **Select and adjust** to move, recolor, or delete a shape; drag the white handle to resize a rectangle or ellipse, or drag either end of a line. Undo and redo are available via buttons or Cmd+Z / Cmd+Shift+Z on Mac and Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y on Windows. Reset can also be undone.

Press `?` to view your shortcuts. Use the keyboard icon to change a tool shortcut, press Delete or Backspace to clear it, then save. Common browser shortcuts and the capture command are reserved. Some keys, including Fn, may be intercepted by your device.

| Default keys | Tools |
| --- | --- |
| V / C | Select and adjust / Crop |
| A / R / O / L | Arrow / Rectangle / Ellipse / Line |
| N / T | Number marker / Text |
| B / F / M | Blur / Fill / Marker |

Use the arrow keys to move a selected annotation or adjust a crop by 1 px, or hold Shift for 10 px. Delete or Backspace removes the selection. Esc deselects it.

## Long captures

For the additional wait after scrolling, choose Fast (200 ms), Normal (600 ms), Slow (1,500 ms), or a custom value from 0 to 10,000 ms. The wait applies to page and scrollable-area capture, including context menu and shortcut capture. Scroll settling and Chrome capture limits can make the actual interval longer.

For full-page or scrollable-area PNG, JPEG, and PDF output, you can split the edited image by the height of the viewport or selected area. The clipboard always receives the complete image in PNG format. PNG and JPEG produce numbered files; PDF produces multiple pages. Set the capture limit from 1 to 200 screens (default 80); reaching it outputs the portion captured. The limits of 80 million pixels and 32,000 pixels on either side still apply, including when split output is selected. Chrome internal pages and Chrome Web Store pages cannot be captured.

## Presets and site settings

Use **Save & manage** to save the current capture, output and masking settings as a named preset on this device. Selecting a preset applies it to the current site when site settings are enabled, or to shared settings otherwise. To update a preset, choose it under **Save & manage** and select **Overwrite**. Deleting a preset keeps your current settings.

Under **Advanced settings**, enable **Save settings for this site** to store capture options locally per hostname. They apply when reopening the popup and using shortcuts. The context menu overrides the capture mode. Uncheck to remove the site settings and return to the shared defaults. Subdomains are separate.

## Keyboard and context menu

The popup closes automatically when capture starts. Reopen it from the toolbar to check progress or cancel when available.

In the popup, use Tab and arrow keys to choose the capture area and format. Press Ctrl+Enter (Mac: ⌘+Enter) to capture outside text fields and dropdowns. On editor tool buttons, use Left/Right or Home/End to move focus and Enter or Space to select. Use Left/Right in single-page preview to change pages.

Use the page context menu to choose a capture mode, including paginated capture, or press Ctrl+Shift+8 (Mac ⌘+Shift+8) to use saved settings. Change the shortcut at `chrome://extensions/shortcuts`. The popup displays progress, cancellation, and up to ten recent capture failures.

When saving or copying without preview, a confirmation appears at the bottom of the source page for three seconds by default. For Save and copy, it appears after both operations finish.

Keep the source tab or editor focused while copying. If the source page lacks the Clipboard API, the editor opens even when preview is off. No draft is created for this fallback.

## Settings and help

Select **Quick guide** or **What's new** at the bottom of the popup to revisit the first-run guide or release notes. Select the summary above the capture button to check the output and masking targets.

In **Advanced settings**, choose the system theme (default), light or dark under **Appearance**. Set **Save and copy notifications** to 2, 3, 5 or 10 seconds, or turn them off. Errors still appear.

**Export or import settings** opens a separate tab. Review your JSON backup before replacing settings and presets. Keep it private because it includes site names and masking rules. Images, drafts, failure history and Chrome’s capture shortcut are excluded.

**Reset settings** clears site settings and custom rules, turns off automatic masking and restores the 7-day draft retention period. Presets are kept unless you choose to delete them. Existing drafts, failure history and downloaded files are retained.

## File names and storage

Choose the order of the date, site name, and page title for file names. The site name is the domain and the timestamp uses local time. Files can be saved in a relative folder under Chrome's Downloads directory, such as `Screenshots/Research`. Change the location of Downloads in Chrome's settings.

## Mask personal information

<details>
<summary>Watch demo (Japanese UI) · Mask an email address and employee ID</summary>

![Mask an email address and employee ID](docs/zenn/images/kiritori/mask.gif)

</details>

Enable masking and select emails, Japanese phone numbers, possible card numbers, IPv4 addresses or password fields. All are initially selected. Matching ordinary text fields are masked in full.

Add a named custom rule such as Employee ID with `EMP-\d{6}`. Rules are stored locally and can be site-specific. Patterns use case-sensitive JavaScript Unicode matching on original text, without enclosing slashes (200 characters max). Empty matches, backreferences and repeated groups are unsupported.

**Review every masked capture before sharing.** Masking always opens a preview. Capture stops if a size change makes mask placement unreliable.

When automatic masking is enabled, KiriTori checks page text and certain form fields locally before each frame and blacks out matching areas in the image. It stores no list of matches and creates no editing drafts for these captures. Titles, URLs and file names are not masked. Images, frames, text split across elements and moving content can be missed. Automatic masks cannot be undone in the editor.

## Advertising and unwanted elements

**Hide ads during capture** is off by default. When enabled, KiriTori temporarily hides elements identified by common ad labels, IDs, classes, and known advertising iframes, and restores them after capture. Detection may miss ads or hide other content. You can also select unwanted elements manually before capture; use the arrow keys to select parent or child elements, undo the last selection, and finish or cancel. Elements are restored after capture or cancellation. Hiding elements can change the page layout.

## Failures and permissions

Enable file URL access in the extension details to capture local files.

The popup keeps up to 10 recent capture failures locally, including the time, mode, stage, and an explanation when available. It does not store the page URL, title, screenshots, or raw error message in this history. You can clear it from the popup. If output fails partway through, some files or clipboard content may already have been created.

- `activeTab`: access the tab on which the extension was invoked.
- `scripting`: display selection controls and control scrolling on the page.
- `downloads`: save output under Downloads.
- `offscreen`: combine and convert images.
- `clipboardWrite`: copy output when requested.
- `contextMenus`: provide capture commands in the page context menu.
- `storage`: store capture preferences and share them with the popup, context menu, and shortcuts.

[Privacy policy](PRIVACY.md)

## Community and support

[Questions](https://github.com/noritaka1166/kiritori/discussions/categories/q-a) · [Ideas](https://github.com/noritaka1166/kiritori/discussions/categories/ideas) · [Bug reports and feature requests](https://github.com/noritaka1166/kiritori/issues/new/choose)

[Contributing](CONTRIBUTING.md) · [Report a vulnerability privately](SECURITY.md) · [Changelog](CHANGELOG.md)
