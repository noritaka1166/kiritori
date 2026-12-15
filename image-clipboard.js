// Also injected into the source tab's isolated world for captures without an
// editor. Keep this function self-contained and never put pixels in the DOM.
export async function writeClipboardPng(png) {
  if (!document.hasFocus() || !navigator.clipboard?.write) return false;
  try {
    const blob = typeof png === "string" ? await (await fetch(png)).blob() : png;
    if (blob.type !== "image/png" || !blob.size) return false;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}
