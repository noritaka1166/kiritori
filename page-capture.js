// These functions are serialized by chrome.scripting.executeScript.
// Each function must remain self-contained and use only its arguments and page globals.

export function scrollScrollableArea(jobId, y) {
  const state = window.__kiritoriScrollCapture;
  if (!state || state.jobId !== jobId || !state.element?.isConnected) return null;
  const element = state.element;
  const bounds = element.getBoundingClientRect();
  const scaleY = element.offsetHeight ? bounds.height / element.offsetHeight : 1;
  element.scrollTop = y / (scaleY || 1);
  const readMetrics = () => {
    const rect = element.getBoundingClientRect();
    const currentScaleX = element.offsetWidth ? rect.width / element.offsetWidth : 1;
    const currentScaleY = element.offsetHeight ? rect.height / element.offsetHeight : 1;
    return {
      scrollTop: element.scrollTop * currentScaleY,
      scrollHeight: element.scrollHeight * currentScaleY,
      clientHeight: element.clientHeight * currentScaleY,
      clientWidth: element.clientWidth * currentScaleX,
      rect: {
        x: rect.left + element.clientLeft * currentScaleX,
        y: rect.top + element.clientTop * currentScaleY,
        width: element.clientWidth * currentScaleX,
        height: element.clientHeight * currentScaleY
      }
    };
  };
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => resolve(readMetrics()), 160))));
}

export function readScrollableAreaMetrics(jobId) {
  const state = window.__kiritoriScrollCapture;
  const element = state?.element;
  if (!element || state.jobId !== jobId || !element.isConnected) return null;
  const bounds = element.getBoundingClientRect();
  const scaleX = element.offsetWidth ? bounds.width / element.offsetWidth : 1;
  const scaleY = element.offsetHeight ? bounds.height / element.offsetHeight : 1;
  return {
    scrollTop: element.scrollTop * scaleY,
    scrollHeight: element.scrollHeight * scaleY,
    clientHeight: element.clientHeight * scaleY,
    clientWidth: element.clientWidth * scaleX,
    rect: {
      x: bounds.left + element.clientLeft * scaleX,
      y: bounds.top + element.clientTop * scaleY,
      width: element.clientWidth * scaleX,
      height: element.clientHeight * scaleY
    }
  };
}

export function hideScrollableAreaSticky(jobId) {
  const state = window.__kiritoriScrollCapture;
  if (!state || state.jobId !== jobId || !state.element?.isConnected) return 0;
  let hidden = 0;
  for (const element of state.element.querySelectorAll("*")) {
    const position = getComputedStyle(element).position;
    if ((position !== "fixed" && position !== "sticky") || element.dataset.kiritoriScrollSticky !== undefined) continue;
    const saved = {
      owner: "kiritori", version: 1, jobId,
      visibility: element.style.getPropertyValue("visibility"),
      visibilityPriority: element.style.getPropertyPriority("visibility"),
      hadStyle: element.hasAttribute("style"),
      previousMarker: element.dataset.kiritoriScrollSticky ?? null
    };
    element.dataset.kiritoriScrollSticky = JSON.stringify(saved);
    element.style.setProperty("visibility", "hidden", "important");
    hidden += 1;
  }
  return hidden;
}

export function suppressScrollableAreaHover(jobId) {
  const state = window.__kiritoriScrollCapture;
  if (!state || state.jobId !== jobId || !state.element?.isConnected || state.interactionStyle) return false;
  const style = document.createElement("style");
  style.dataset.kiritoriScrollInteraction = JSON.stringify({ owner: "kiritori", version: 1, jobId });
  style.textContent = "body, body * { pointer-events: none !important; }";
  document.documentElement.appendChild(style);
  state.interactionStyle = style;
  return true;
}

export async function waitForScrollableAreaStable(jobId) {
  const readMetrics = () => {
    const state = window.__kiritoriScrollCapture;
    const element = state?.element;
    if (!element || state.jobId !== jobId || !element.isConnected) return null;
    const rect = element.getBoundingClientRect();
    const scaleX = element.offsetWidth ? rect.width / element.offsetWidth : 1;
    const scaleY = element.offsetHeight ? rect.height / element.offsetHeight : 1;
    return {
      scrollTop: element.scrollTop * scaleY,
      scrollHeight: element.scrollHeight * scaleY,
      clientHeight: element.clientHeight * scaleY,
      clientWidth: element.clientWidth * scaleX,
      rect: {
        x: rect.left + element.clientLeft * scaleX,
        y: rect.top + element.clientTop * scaleY,
        width: element.clientWidth * scaleX,
        height: element.clientHeight * scaleY
      }
    };
  };
  let metrics = readMetrics();
  if (!metrics) return null;
  let stableChecks = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    const next = readMetrics();
    if (!next) return null;
    stableChecks = next.scrollHeight === metrics.scrollHeight ? stableChecks + 1 : 0;
    metrics = next;
    if (stableChecks >= 2) break;
  }
  return metrics;
}

export function restoreScrollableArea(jobId) {
  const state = window.__kiritoriScrollCapture;
  if (!state || state.jobId !== jobId) return false;
  if (state.interactionStyle?.isConnected) state.interactionStyle.remove();
  document.querySelectorAll("style[data-kiritori-scroll-interaction]").forEach(restoreInteractionStyle);
  document.querySelectorAll("[data-kiritori-scroll-sticky]").forEach(restoreStickyElement);
  restoreSelectedArea();
  delete window.__kiritoriScrollCapture;
  return true;

  function restoreInteractionStyle(style) {
    if (parseMarker(style, "kiritoriScrollInteraction", true)) style.remove();
  }

  function restoreStickyElement(element) {
    const saved = parseMarker(element, "kiritoriScrollSticky", true);
    if (!saved) return;
    if (element.style.getPropertyValue("visibility") === "hidden" && element.style.getPropertyPriority("visibility") === "important") {
      if (saved.visibility) element.style.setProperty("visibility", saved.visibility, saved.visibilityPriority);
      else element.style.removeProperty("visibility");
      if (!saved.hadStyle && !element.getAttribute("style")?.trim()) element.removeAttribute("style");
    }
    if (saved.previousMarker === null) delete element.dataset.kiritoriScrollSticky;
    else element.dataset.kiritoriScrollSticky = saved.previousMarker;
  }

  function restoreSelectedArea() {
    const captureState = state;
    const element = captureState.element;
    if (!element?.isConnected) return;
    element.scrollTop = captureState.originalTop;
    element.scrollLeft = captureState.originalLeft;
    if (element.style.getPropertyValue("scroll-behavior") === "auto" && element.style.getPropertyPriority("scroll-behavior") === "important") {
      if (captureState.scrollBehavior) element.style.setProperty("scroll-behavior", captureState.scrollBehavior, captureState.scrollPriority);
      else element.style.removeProperty("scroll-behavior");
      if (!captureState.hadStyle && !element.getAttribute("style")?.trim()) element.removeAttribute("style");
    }
    if (!captureState.markerName) return;
    const saved = parseMarker(element, "kiritoriScrollState", false);
    if (!saved) return;
    if (saved.previousMarker === null) delete element.dataset.kiritoriScrollState;
    else element.dataset.kiritoriScrollState = saved.previousMarker;
  }

  function parseMarker(element, key, requireJob) {
    let saved;
    try {
      saved = JSON.parse(element.dataset[key] || "null");
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // Ignore malformed marker data left by a page or an interrupted capture.
      return null;
    }
    if (saved?.owner !== "kiritori" || saved.version !== 1) return null;
    if (requireJob && saved.jobId !== jobId) return null;
    return saved;
  }
}
export function restoreManualHiddenElements(jobId) {
  if (window.__kiritoriManualHide?.jobId === jobId) window.__kiritoriManualHide.restore();
  if (window.__kiritoriManualCancelJob === jobId) delete window.__kiritoriManualCancelJob;
}

export async function hideBackToTopButtons() {
  if (window.__localCaptureBackToTopStyle) return;
  const selectors = [
    ".to-top", ".to-top-button", "#to-top",
    ".back-to-top", "#back-to-top", ".backtotop", "#backtotop",
    ".scroll-to-top", "#scroll-to-top", ".scrolltop", "#scrolltop",
    ".pagetop", "#pagetop", ".page-top-button", "#page-top-button",
    "[aria-label*='ページトップ']", "[title*='ページトップ']",
    "[aria-label*='ページ上部へ']", "[title*='ページ上部へ']",
    "[aria-label*='先頭へ戻']", "[title*='先頭へ戻']",
    "[aria-label*='トップへ戻']", "[title*='トップへ戻']",
    "[aria-label*='上へ戻']", "[title*='上へ戻']",
    "[aria-label*='back to top' i]", "[title*='back to top' i]",
    "[aria-label*='scroll to top' i]", "[title*='scroll to top' i]"
  ];
  const selector = selectors.join(",");
  const style = document.createElement("style");
  style.textContent = `:is(${selector}), :is(${selector}) * { visibility: hidden !important; }`;
  window.__localCaptureBackToTopStyle = style;
  document.documentElement.appendChild(style);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

export function restoreBackToTopButtons() {
  const style = window.__localCaptureBackToTopStyle;
  if (!style) return;
  style.remove();
  delete window.__localCaptureBackToTopStyle;
}

export async function applyAdFilter() {
  if (window.__localCaptureAdFilter) return window.__localCaptureAdFilter.elements.length;

  const selectors = [
    "[data-ad]",
    "[data-ad-client]",
    "[data-ad-slot]",
    "[data-ad-unit]",
    "[data-google-query-id]",
    "ins.adsbygoogle",
    "iframe[id*='google_ads_iframe' i]",
    "iframe[src*='doubleclick.net' i]",
    "iframe[src*='googlesyndication.com' i]",
    "iframe[src*='adservice.google' i]",
    "iframe[title*='advert' i]",
    "iframe[title*='sponsor' i]",
    "[aria-label*='広告']",
    "[aria-label*='スポンサー']",
    "[aria-label*='sponsored' i]"
  ];
  const selectorText = selectors.join(",");
  const state = {
    elements: [],
    style: document.createElement("style"),
    observer: null
  };
  state.style.textContent = "[data-localcapture-ad-hidden='1']{display:none!important;visibility:hidden!important}";
  (document.head || document.documentElement).appendChild(state.style);
  window.__localCaptureAdFilter = state;

  const isNamedAd = (element) => {
    const className = typeof element.className === "string" ? element.className : "";
    const label = `${element.id || ""} ${className}`;
    return /(^|[^a-z0-9])(?:ad|ads|advert|advertising|advertisement|advertorial|sponsor|sponsored|sponsorship|promo|promotion|promoted|pr)(?=$|[^a-z0-9])/i.test(label)
      || /広告|スポンサー/.test(label);
  };

  const markAd = (element) => {
    if (!(element instanceof Element) || /^(HTML|HEAD|BODY|SCRIPT|STYLE)$/.test(element.tagName)) return;
    if (element.dataset.localcaptureAdHidden !== undefined) return;
    if (!element.matches(selectorText) && !isNamedAd(element)) return;
    element.dataset.localcaptureAdHidden = "1";
    state.elements.push(element);
  };

  const scanAddedNode = (node) => {
    if (!(node instanceof Element)) return;
    markAd(node);
    for (const child of node.querySelectorAll("*")) markAd(child);
  };

  for (const element of document.querySelectorAll("body *")) markAd(element);
  state.observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        markAd(record.target);
      } else {
        for (const node of record.addedNodes) scanAddedNode(node);
      }
    }
  });
  state.observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["id", "class", "data-ad", "data-ad-client", "data-ad-slot", "data-ad-unit", "aria-label"]
  });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return state.elements.length;
}

export function restoreAdFilter() {
  const state = window.__localCaptureAdFilter;
  if (!state) return false;
  state.observer.disconnect();
  for (const element of state.elements) delete element.dataset.localcaptureAdHidden;
  state.style.remove();
  delete window.__localCaptureAdFilter;
  return true;
}

export function selectRegion(hintText, labels = {}) {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important";
    const shadow = host.attachShadow({ mode: "closed" });
    const overlay = document.createElement("div"), box = document.createElement("div"), bar = document.createElement("div");
    const hint = document.createElement("span"), done = document.createElement("button"), cancel = document.createElement("button");
    overlay.style.cssText = "position:fixed;inset:0;cursor:crosshair;background:#0003;touch-action:none";
    box.style.cssText = "position:fixed;box-sizing:border-box;border:2px solid #1a73e8;background:#1a73e829;display:none;cursor:move";
    bar.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:10px;background:#202124;color:white;border-radius:8px;font:14px system-ui;display:flex;gap:8px;align-items:center";
    hint.textContent = hintText; done.textContent = labels.done || "OK"; cancel.textContent = labels.cancel || "Cancel"; done.disabled = true;
    bar.append(hint, done, cancel); shadow.append(overlay, box, bar); document.documentElement.appendChild(host);
    let rect = null, drag = null;
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    function render() {
      if (!rect) return;
      Object.assign(box.style, { display: "block", left: rect.x + "px", top: rect.y + "px", width: rect.width + "px", height: rect.height + "px" });
      done.disabled = rect.width < 4 || rect.height < 4;
    }
    function finish(value) {
      host.remove(); window.removeEventListener("keydown", key, true);
      if (!value) return resolve(null);
      const fallback = setTimeout(() => resolve(value), 300);
      requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(fallback); resolve(value); }));
    }
    function key(e) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); finish(null); } else if (e.key === "Enter" && !done.disabled) { e.preventDefault(); e.stopImmediatePropagation(); finish(rect); } }
    overlay.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY };
      overlay.setPointerCapture(e.pointerId);
    });
    overlay.addEventListener("pointermove", e => {
      if (!drag) return;
      if (!(e.buttons & 1)) { drag = null; return; }
      const x = clamp(e.clientX, innerWidth), y = clamp(e.clientY, innerHeight);
      rect = { x: Math.min(drag.x, x), y: Math.min(drag.y, y), width: Math.abs(x-drag.x), height: Math.abs(y-drag.y) };
      render();
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) overlay.addEventListener(event, () => { drag = null; });
    function track(element, event, update) {
      const stop = () => { element.removeEventListener("pointermove", move); for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) element.removeEventListener(type, stop); };
      const move = ev => {
        if (ev.pointerId !== event.pointerId) return;
        if (!(ev.buttons & 1)) return stop();
        update(ev);
        render();
      };
      element.setPointerCapture(event.pointerId);
      element.addEventListener("pointermove", move);
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) element.addEventListener(type, stop);
    }
    box.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      const start = { x:e.clientX, y:e.clientY, rect:{...rect} };
      track(box, e, ev => { rect.x = clamp(start.rect.x + ev.clientX-start.x, innerWidth-start.rect.width); rect.y = clamp(start.rect.y + ev.clientY-start.y, innerHeight-start.rect.height); });
    });
    for (const [hx, hy] of [[0,0],[1,0],[0,1],[1,1]]) {
      const handle = document.createElement("div"); handle.style.cssText = `position:absolute;width:14px;height:14px;background:white;border:2px solid #1a73e8;box-sizing:border-box;left:${hx*100}%;top:${hy*100}%;transform:translate(-50%,-50%);cursor:${hx === hy ? "nwse" : "nesw"}-resize`; box.append(handle);
      handle.addEventListener("pointerdown", e => {
        if (e.button !== 0) return;
        e.stopPropagation(); e.preventDefault();
        const anchor = { x: rect.x + (1-hx)*rect.width, y: rect.y + (1-hy)*rect.height };
        track(handle, e, ev => { const x=clamp(ev.clientX, innerWidth), y=clamp(ev.clientY, innerHeight); rect={x:Math.min(x,anchor.x),y:Math.min(y,anchor.y),width:Math.abs(x-anchor.x),height:Math.abs(y-anchor.y)}; });
      });
    }
    done.addEventListener("click", () => finish(rect)); cancel.addEventListener("click", () => finish(null)); window.addEventListener("keydown", key, true);
  });
}

export async function prepareFullPage(fixedElements = "hide") {
  const state = {
    x: window.scrollX,
    y: window.scrollY,
    keepFirst: fixedElements === "first",
    hidden: [],
    style: document.createElement("style")
  };
  state.style.textContent = "html{scroll-behavior:auto!important}[data-localcapture-hidden='1']{visibility:hidden!important}";
  document.documentElement.appendChild(state.style);
  window.__localCaptureState = state;

  const hideFixedElements = () => {
    for (const element of document.querySelectorAll("body *")) {
      const position = getComputedStyle(element).position;
      if ((position === "fixed" || position === "sticky") && element.dataset.localcaptureHidden === undefined) {
        element.dataset.localcaptureHidden = "1";
        state.hidden.push(element);
      }
    }
  };

  const dimensions = () => ({
    viewportWidth: (document.compatMode === "BackCompat" ? document.body : document.documentElement)?.clientWidth || innerWidth,
    viewportHeight: (document.compatMode === "BackCompat" ? document.body : document.documentElement)?.clientHeight || innerHeight,
    pageHeight: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0)
  });

  if (!state.keepFirst) hideFixedElements();
  const size = dimensions();
  return {
    title: document.title || "screenshot",
    url: location.href,
    viewportWidth: size.viewportWidth,
    viewportHeight: size.viewportHeight,
    pageHeight: size.pageHeight,
    originalScrollX: state.x,
    originalScrollY: state.y
  };
}

export async function scrollFullPage(y, firstFrame = false) {
  const state = window.__localCaptureState;
  const hideFixedElements = () => {
    for (const element of document.querySelectorAll("body *")) {
      const position = getComputedStyle(element).position;
      if ((position === "fixed" || position === "sticky") && element.dataset.localcaptureHidden === undefined) {
        element.dataset.localcaptureHidden = "1";
        state?.hidden.push(element);
      }
    }
  };
  const hide = !(state?.keepFirst && firstFrame);
  if (hide) hideFixedElements();
  window.scrollTo(state?.x || 0, y);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await new Promise((resolve) => setTimeout(resolve, 140));
  if (hide) hideFixedElements();

  return {
    scrollY: window.scrollY,
    viewportHeight: (document.compatMode === "BackCompat" ? document.body : document.documentElement)?.clientHeight || innerHeight,
    pageHeight: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0)
  };
}

export function readFullPageMetrics() {
  return {
    scrollY: window.scrollY,
    viewportHeight: (document.compatMode === "BackCompat" ? document.body : document.documentElement)?.clientHeight || innerHeight,
    pageHeight: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0)
  };
}

export async function waitForPageHeightStable() {
  const readMetrics = () => ({
    scrollY: window.scrollY,
    viewportHeight: (document.compatMode === "BackCompat" ? document.body : document.documentElement)?.clientHeight || innerHeight,
    pageHeight: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0)
  });
  let metrics = readMetrics();
  let stableChecks = 0;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    const next = readMetrics();
    stableChecks = next.pageHeight === metrics.pageHeight ? stableChecks + 1 : 0;
    metrics = next;
    if (stableChecks >= 2) break;
  }
  return metrics;
}

export function restoreFullPage() {
  const state = window.__localCaptureState;
  if (!state) return false;
  for (const element of state.hidden) delete element.dataset.localcaptureHidden;
  state.style.remove();
  window.scrollTo(state.x, state.y);
  delete window.__localCaptureState;
  return true;
}


// The progress host is hidden for each screenshot so it never appears in the output.
export function updateFullPageProgress(jobId, message, cancelText, action) {
  let state = window.__kiritoriFullProgress;
  if (action === "remove") { if (state?.jobId === jobId) { state.host.remove(); delete window.__kiritoriFullProgress; } return; }
  if (action === "hide" || action === "show") {
    if (state?.jobId === jobId) state.host.style.setProperty("display", action === "hide" ? "none" : "block", "important");
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
  if (!state || state.jobId !== jobId) {
    state?.host.remove();
    const host = document.createElement("div");
    host.style.cssText = "all:initial!important;position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483647!important";
    const shadow = host.attachShadow({ mode: "closed" }), panel = document.createElement("div"), text = document.createElement("span"), button = document.createElement("button");
    panel.style.cssText = "display:flex;gap:12px;align-items:center;padding:14px;background:#202124;color:white;border-radius:10px;box-shadow:0 3px 18px #0008;font:14px system-ui";
    panel.setAttribute("role", "status"); button.textContent = cancelText;
    button.addEventListener("click", () => { button.disabled = true; chrome.runtime.sendMessage({ type: "capture:cancel", jobId }).catch(() => { button.disabled = false; }); });
    panel.append(text, button); shadow.append(panel); document.documentElement.appendChild(host);
    state = window.__kiritoriFullProgress = { jobId, host, text };
  }
  state.text.textContent = message;
}
