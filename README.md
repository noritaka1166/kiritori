# KiriTori

*Capture clearly. Edit freely. Keep it local.*

![KiriTori icon](icons/icon-bird.svg)

English | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

KiriTori is a local Chrome screenshot extension. Captures and image processing stay in your browser; page content is not uploaded.

The interface follows Chrome's display language: English, Japanese, Simplified Chinese, or Traditional Chinese. Other languages fall back to English. Restart Chrome after changing its display language if necessary.

## Install

1. Open `chrome://extensions` and enable Developer mode.
2. Select **Load unpacked** and choose this folder.
3. Open KiriTori from the Chrome toolbar.

Capture the visible area, a selected region, a vertically scrolling page, or a scrollable area inside a page such as a table. For a scrollable area, select it on the page; KiriTori scrolls that area and stitches its visible width from top to bottom, then restores its original scroll position. Sticky headers inside the area appear only in the first frame to avoid repeating them. The whole area must fit in the viewport when selected. Horizontal overflow and scroll areas inside frames are not captured. Choose PNG, JPEG, or PDF; save under Downloads or copy to the clipboard. PDF is save-only.

Choose an immediate capture or a 3- or 5-second delay in the popup. The page and extension badge show the countdown; open the popup to cancel. Use the delay to open a page menu or tooltip. Region and element selection starts after the delay. The setting also applies to context-menu and shortcut captures and can be saved per site.

Choose paginated capture and select the page’s Next button. Choose the visible area, full page, or a scrollable area on each page. Select a scrollable area once before selecting Next; if it cannot be safely identified on a later page, capture stops and saves the pages already captured. KiriTori saves each page as numbered PNG/JPEG files or a multipage PDF. Set a limit of 1–50 pages and a wait after each click. Capture stops when the button is disabled or hidden, a page repeats, or the page change or button cannot be verified; captured pages are saved. Increase the wait for slow pages. Keep the tab active and the viewport size unchanged. Cross-origin links, new tabs, and some site-specific navigation are not supported. The overall image-size limit applies. Copying and ad hiding are unavailable for this mode. With preview enabled, review pages one at a time or in a vertical list before saving. Editing is unavailable in this preview.

The popup provides local editor drafts under **Editing drafts**. Choose no saving or retention for 1, 7, or 30 days (default 7). Drafts contain the original image and edits; restore or delete individual drafts, or delete all drafts from the popup. Drafts remain after output until their expiry or deletion. Expired drafts are removed the next time KiriTori opens. Retention changes apply to subsequently opened editors.

The popup offers optional ad hiding, manual selection of elements to hide, and a preview editor. In the editor, choose **Text** and click the image to type. Use **Select and adjust** to move annotations; drag the white handle to resize text and the blue handle to rotate it. Confirm text with Enter before adjusting its handles. For pixelation, set the block size from 2 to 160 pixels before drawing; smaller values produce finer blocks. Pixelation may not fully conceal text, so review the result before sharing.

The toolbar stays visible as you scroll. Use the button next to the dotted handle to rotate it. Drag the handle to a side for a vertical toolbar or to the top or bottom for a horizontal one. Drop in the middle to keep its orientation. Position and orientation are saved locally. Click the handle to switch sides or move it with the arrow keys. Horizontal tool settings open above or below the bar depending on space. Use the minus button to minimize and the bird icon to reopen. Reselect a tool to reopen its settings.

In a fresh capture preview, **Retake** captures the original tab again with the same settings. Re-select any region or manually hidden elements. The original tab must still be on the same page. A saved editing draft is retained; retaking is unavailable from a restored draft.

Choose a basic color or use the color picker for text and arrows. Save up to 12 custom colors locally for later use; remove a saved color with the adjacent × button. Select an existing annotation before choosing a color to change it.

Use **Fill** and drag over an area to cover it with an opaque rectangle in the selected color. Use **Marker** to highlight with a translucent color; the content remains visible. Before sharing, check that every sensitive part is covered.

Choose **Number marker** and click the image to place sequential numbered circles. Choose their color and size, then use Select and adjust to move, recolor, resize or delete them. The next number follows the highest existing number.

Drag to draw a **Rectangle**, **Ellipse**, or **Line** using the selected color and size. Use **Select and adjust** to move, recolor, or delete a shape; drag the white handle to resize a rectangle or ellipse, or drag either end of a line. Undo and redo are available via buttons or Cmd+Z / Cmd+Shift+Z on Mac and Ctrl+Z / Ctrl+Shift+Z or Ctrl+Y on Windows. Reset can also be undone.

Choose an additional post-scroll wait: Fast (200 ms), Normal (600 ms), Slow (1500 ms), or a custom value from 0 to 10000 ms. The wait applies to page and scrollable-area capture, including context menu and shortcut capture. Scroll settling and Chrome capture limits can make the actual interval longer.

Use **Save & manage** to save the current capture, output and masking settings as a named preset on this device. Selecting a preset applies it to the current site when site settings are enabled, or to shared settings otherwise. To update a preset, choose it under **Save & manage** and select **Overwrite**. Deleting a preset keeps your current settings.

Under **Advanced settings**, enable **Save settings for this site** to store capture options locally per hostname. They are used when reopening the popup and for shortcuts; context menu choices override only the capture mode. Uncheck to remove the site settings and return to the shared defaults. Subdomains are separate.

The popup closes automatically when capture starts. Reopen it from the toolbar to check progress or cancel when available.

In the popup, use Tab and arrow keys to choose the capture area and format. Press Ctrl+Enter (Mac: ⌘+Enter) to capture outside text fields and dropdowns. On editor tool buttons, use Left/Right or Home/End to move focus and Enter or Space to select. Use Left/Right in single-page preview to change pages.

Use the page context menu to choose a capture mode, including paginated capture, or use the keyboard shortcut configured at `chrome://extensions/shortcuts` to capture with saved settings. The popup displays progress, cancellation, and up to ten recent capture failures.

For full-page or scrollable-area PNG, JPEG, and PDF output, you can split the edited image by screen height. PNG and JPEG produce numbered files; PDF produces multiple pages. Set the capture limit from 1 to 200 screens (default 80); reaching it outputs the portion captured. The limits of 80 million pixels and 32,000 pixels on either side still apply, including when split output is selected. Some browser-internal pages and Chrome Web Store pages cannot be captured.

**Select an element** to highlight a card, image or other element. Click or press Enter to capture its bounding rectangle within the viewport, including any overlapping content. Use ↑ for the parent, ↓ to go back, or Esc to cancel.

When copying without preview, a confirmation appears at the bottom of the source page for three seconds. For Save and copy, it appears after both operations finish.

Keep the source tab or editor focused while copying. If the source page lacks the Clipboard API, the editor opens even when preview is off. No draft is created for this fallback.

## Settings and help

Reopen the first-run guide and release notes at the bottom of the popup. Select the summary above the capture button to check the output and masking targets. Press `?` in the editor for your current shortcuts.

In **Advanced settings**, choose how long save and copy notifications appear or turn them off. **Export or import settings** opens a separate tab. Review your JSON backup before replacing settings and presets. Keep it private because it includes site names and masking rules. Images, drafts, failure history and Chrome’s capture shortcut are excluded.

## File names and storage

Choose the order of the date, site name, and page title for file names. The site name is the domain and the timestamp uses local time. Files can be saved in a relative folder under Chrome's Downloads directory, such as `Screenshots/Research`. Change the location of Downloads in Chrome's settings.

## Mask personal information

Enable masking and select emails, Japanese phone numbers, possible card numbers, IPv4 addresses or password fields. All are initially selected. Matching ordinary text fields are masked in full.

Add a named custom rule such as Employee ID with `EMP-\d{6}`. Rules are stored locally and can be site-specific. Patterns use case-sensitive JavaScript Unicode matching on original text, without enclosing slashes (200 characters max). Empty matches, backreferences and repeated groups are unsupported.

Text in images is skipped. Drafts are off. Review the preview for missed details.

When automatic masking is enabled, KiriTori checks page text and certain form fields locally before each frame and blacks out matching areas in the image. It stores no list of matches and creates no editing drafts for these captures. Titles, URLs and file names are not masked. Images, frames, text split across elements and moving content can be missed. Automatic masks cannot be undone in the editor.

## Advertising and unwanted elements

Ad hiding is off by default. When enabled, KiriTori temporarily hides elements identified by common ad labels, IDs, classes, and known advertising iframes, and restores them after capture. Detection may miss ads or hide other content. You can also select unwanted elements manually before capture; use the arrow keys to select parent or child elements, undo the last selection, and finish or cancel. Elements are restored after capture or cancellation. Hiding elements can change the page layout.

## Failures and permissions

The popup keeps up to 10 recent capture failures locally, including the time, mode, stage, and an explanation when available. It does not store the page URL, title, screenshots, or raw error message in this history. You can clear it from the popup. If output fails partway through, some files or clipboard content may already have been created.

- `activeTab`: access the tab on which the extension was invoked.
- `scripting`: display selection controls and control scrolling on the page.
- `downloads`: save output under Downloads.
- `offscreen`: combine and convert images.
- `clipboardWrite`: copy output when requested.
- `contextMenus`: provide capture commands in the page context menu.
- `storage`: store capture preferences and share them with the popup, context menu, and shortcuts.
