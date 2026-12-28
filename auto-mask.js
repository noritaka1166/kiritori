// Injected independently into the top frame. Only geometry leaves the page.
export function collectMaskRects(settings) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const rects = [];
  const email = /[\w.!#$%&'*+/=?^`{|}~-]{1,64}@[\w-]+(?:\.[\w-]+)+/;
  const ipv4 = /(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/;
  const card = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/;
  const phone = /(?<!\d)(?:\+81[ -]?(?:\(0\)[ -]?)?|0)(?:\d[ -]?){8,9}\d(?!\d)/;
  const enabled = key => !settings || settings.types.includes(key);
  const builtins = Object.entries({ email, ipv4, card, phone })
    .filter(([key]) => enabled(key))
    .map(([, re]) => new RegExp(re.source, "g"));
  const custom = (settings?.rules || []).filter(rule => rule.enabled).map(rule => new RegExp(rule.source, "gu"));
  function* matches(text) {
    for (const re of custom) {
      for (const match of text.matchAll(re)) {
        if (match[0].length) yield match;
      }
    }
    if (!builtins.length) return;
    // Keep offsets aligned with the original UTF-16 text for Range.
    const normalized = text.replace(/[！-～]/g, c => String.fromCodePoint(c.codePointAt(0) - 0xfee0))
      .replace(/[‐‑–−ー]/g, "-").replace(/[\u00a0\u3000]/g, " ");
    if (!/[@0-9]/.test(normalized)) return;
    // A card candidate can consume the start of a neighboring phone number.
    const hits = builtins.flatMap(re => [...normalized.matchAll(re)]);
    for (const match of hits.sort((a, b) => a.index - b.index)) {
      const value = match[0];
      if (!value.includes("@") && value.includes(".") && value.split(".").some(part => Number(part) > 255)) continue;
      yield match;
    }
  }
  function add({ left, top, right, bottom }) {
    if (right > left && bottom > top && right > 0 && bottom > 0 && left < width && top < height) {
      rects.push({ left, top, right, bottom });
    }
  }
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.matches("script,style,noscript,template")) continue;
    for (const match of matches(node.data)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      for (const rect of range.getClientRects()) add(rect);
    }
  }
  for (const field of document.querySelectorAll("input,textarea")) {
    const type = { password: "password", email: "email", tel: "phone" }[field.type];
    if ((type && enabled(type)) ||
        (["text", "search", "url", "number", "textarea"].includes(field.type) && !matches(field.value).next().done)) {
      add(field.getBoundingClientRect());
    }
  }
  return { width, height, rects };
}

// Apply opaque masks before cropping, stitching, previewing or encoding.
export function maskFrame(bitmap, masks) {
  if (!masks) return bitmap;
  // The viewport must scale uniformly. A clipped frame would move the masks.
  const scale = bitmap.width / masks.width;
  const roundingTolerance = 1 + masks.height / masks.width;
  if (!(masks.width > 0 && masks.height > 0) || Math.abs(bitmap.height - masks.height * scale) > roundingTolerance) {
    throw new Error("撮影サイズが変わり、マスキング位置を確認できないため中止しました。");
  }
  if (!masks.rects.length) return bitmap;
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("画像処理用Canvasを作成できませんでした。");
  ctx.drawImage(bitmap, 0, 0);
  ctx.fillStyle = "#000";
  const sx = bitmap.width / masks.width;
  const sy = bitmap.height / masks.height;
  for (const rect of masks.rects) {
    const x = Math.floor((rect.left - 3) * sx);
    const y = Math.floor((rect.top - 3) * sy);
    ctx.fillRect(x, y, Math.ceil((rect.right + 3) * sx) - x, Math.ceil((rect.bottom + 3) * sy) - y);
  }
  return canvas;
}
