---
title: "I built a Chrome extension that redacts screenshots locally with regex"
published: false
description: "How KiriTori turns regex matches into black boxes using the DOM Range API, and where that approach can miss sensitive data."
tags: javascript, opensource, webdev, showdev
---

Imagine you need to show a teammate where to click **Export CSV**. That should take one screenshot and one arrow.

Then you notice the table underneath the button. Every row has someone's email address and employee ID.

Drawing the arrow is easy. Finding every piece of information you need to hide takes longer. And when I started looking for a screenshot tool to help, I had another question.

**Where does the screenshot go before I redact it?**

I built [KiriTori](https://chromewebstore.google.com/detail/aiibdpdkfncgjcmimiedhcchdpgpfcgb), a free, [MIT-licensed Chrome extension](https://github.com/noritaka1166/kiritori). Capture, redaction, editing, and PDF generation all run in your browser. No account, no uploads, no telemetry.

Here's what happens when I turn on email masking and add one regex for employee IDs.

![Before and after capture, black rectangles cover the email and employee ID columns while names and departments remain visible.](https://static.zenn.studio/user-upload/f4b0e7f404a7-20261219.gif)

*The demos use fictional data and the Japanese UI. KiriTori also has an English UI.*

## One regex for the whole table

KiriTori has built-in rules for email addresses, Japanese phone numbers, potential payment card numbers, IPv4 addresses, and password fields. But it can't know what an employee ID looks like at your company.

In this demo, the IDs look like `EMP-123456`. I named a custom rule **Employee ID** and entered this pattern without the surrounding slashes.

```regex
EMP-\d{6}
```

With site-specific settings enabled, I can save that rule for the admin dashboard and reuse it every time I capture the page.

## How does a regex match become a black rectangle?

A regex gives me character offsets. To cover those characters in a screenshot, I need pixel coordinates.

The browser already knows where it laid out each character. I can ask it for the rectangles occupied by a matching substring using [Range.getClientRects()](https://developer.mozilla.org/en-US/docs/Web/API/Range/getClientRects).

Here's a simplified version of the text-matching step. It collects rectangles for employee IDs visible in the current viewport.

```js
function findEmployeeIdRects() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rects = [];

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.matches("script, style, noscript, template")) continue;

    for (const match of node.data.matchAll(/EMP-\d{6}/gu)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);

      for (const rect of range.getClientRects()) {
        if (rect.right > 0 && rect.bottom > 0 &&
            rect.left < innerWidth && rect.top < innerHeight) {
          rects.push(rect);
        }
      }
    }
  }

  return rects;
}
```

Why multiple rectangles? A match can wrap across two lines. A single bounding box could cover unrelated text at the end of one line and the start of the next. With separate rectangles, I can cover each fragment individually.

The [actual implementation](https://github.com/noritaka1166/kiritori/blob/main/auto-mask.js) also checks certain form fields. The masking step passes the rectangle coordinates and viewport dimensions back to the extension. It doesn't keep a list of the strings it found.

KiriTori paints opaque black boxes onto each captured frame **before** cropping, stitching, or opening the editor. You can't undo those automatic masks in the editor.

## Where this approach falls short

Here's a small example that can slip through the rule above.

```html
<span>EMP-</span><span>123456</span>
```

You see one employee ID. The walker sees two text nodes, and neither matches the full pattern.

Text baked into an image is also out of reach. Content inside frames or moving during capture can be missed, too. And if you look back at the first GIF, you'll see that **the names are still visible**. The two rules I chose don't cover them.

That's why automatic masking always opens a preview. I check the result and use **Fill** to cover anything sensitive that remains. I also check the filename, since masking doesn't apply to page titles, URLs, or filenames.

What about the original image? With automatic masking on, KiriTori skips editing drafts. With it off, the editor keeps a local draft for seven days by default, including the original image before manual edits. You can disable draft saving before capturing.

## Three shortcuts for writing bug reports

### Capture just the table

I hover over a cell and press **↑** to select its parent row, then **↑** again to select the table. If I go too far, **↓** takes me back. **Enter** captures the visible part of the selected element.

![The selection expands from an email address to a row and then the whole table. The preview contains just the table.](https://static.zenn.studio/user-upload/68b8668bfbb2-20261219.gif)

If a floating chat widget covers the table, I can temporarily hide it before capturing. There's also an option to hide likely ads.

### Capture the rows behind a Next button

A full-page screenshot won't help when the missing rows are on page two.

In **Multi-page** mode, I select the site's **Next** button once. KiriTori captures each page, advances through the results, and lets me review them before saving a single PDF or numbered images.

![KiriTori advances through three pages of employee records and opens a preview of all three pages.](https://static.zenn.studio/user-upload/0c5390f075db-20261219.gif)

This works best when the site stays in the same tab and the Next button is easy to identify. If KiriTori can't verify a page change, it stops and keeps the pages already captured. Multi-page preview doesn't support annotation or element hiding.

### Show exactly where to click

Back to that CSV button. I press **R** to draw a rectangle, **A** for an arrow, and **N** to number the steps. Then I can copy the result straight into an issue.

![The editor adds a red rectangle, arrow, and numbered marker around the CSV button, then pixelates departments and covers names with a solid fill.](https://static.zenn.studio/user-upload/30aa250ab25a-20261219.gif)

## What would you want to hide?

I'm curious what you find yourself redacting over and over. Ticket IDs? Internal hostnames? Something that's hard to describe with a regex? I'd love to hear about it in the comments. Please use made-up examples.

KiriTori is still new, and I haven't tested every site or accessibility setup. If keyboard focus gets lost, a screen reader announces an unclear button label, or a capture stops halfway through, even a short description of what you tried and what happened would help.

[Try KiriTori on the Chrome Web Store](https://chromewebstore.google.com/detail/aiibdpdkfncgjcmimiedhcchdpgpfcgb) or [browse the source on GitHub](https://github.com/noritaka1166/kiritori). You're welcome to fork it, review the code, or [open an issue](https://github.com/noritaka1166/kiritori/issues). If it saves you time, a store review or a GitHub star would mean a lot to me.

*I also wrote [a Japanese introduction to KiriTori on Zenn](https://zenn.dev/noritaka1166/articles/65d89c911ee98a).*
