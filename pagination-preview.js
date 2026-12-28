import { showCompletion } from "./completion-notice.js";
import { closeCaptureView } from "./capture-view.js";

kiriLocalizeDocument();
const jobId = new URLSearchParams(location.search).get("job");
const pages = document.querySelector("#pages");
const scrollArea = document.querySelector("#preview-scroll-area");
const scrollControl = document.querySelector("#preview-scroll-control");
const scrollInput = document.querySelector("#preview-scroll");
function updateScrollControl() {
  const max = Math.max(0, scrollArea.scrollWidth - scrollArea.clientWidth);
  scrollArea.tabIndex = max > 0 || scrollArea.scrollHeight > scrollArea.clientHeight ? 0 : -1;
  scrollControl.hidden = max === 0;
  scrollInput.max = String(max);
  scrollInput.value = String(scrollArea.scrollLeft);
}
scrollInput.addEventListener("input", () => { scrollArea.scrollLeft = Number(scrollInput.value); });
scrollArea.addEventListener("scroll", updateScrollControl, { passive: true });
window.addEventListener("resize", updateScrollControl);
const statusOutput = document.querySelector("#status");
const warning = document.querySelector("#warning");
const save = document.querySelector("#save");
const cancel = document.querySelector("#cancel");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const single = document.querySelector("#single");
const stacked = document.querySelector("#stacked");
const pager = document.querySelector("#pager");
const pageAnnouncement = document.querySelector("#page-announcement");
const counter = document.querySelector("#counter");
const pageNumber = document.querySelector("#page-number");
const previewZoom = document.querySelector("#preview-zoom");
let port, heartbeat, data, current = 0, mode = "single", submitted = false, terminal = false;

function render() {
  if (!data) return;
  const displayMode = String(mode);
  single.setAttribute("aria-pressed", String(displayMode === "single"));
  stacked.setAttribute("aria-pressed", String(displayMode === "stacked"));
  pager.hidden = displayMode !== "single";
  previous.disabled = current === 0;
  next.disabled = current >= data.pagination.count - 1;
  pageNumber.disabled = false;
  pageNumber.max = String(data.pagination.count);
  pageNumber.value = String(current + 1);
  counter.textContent = `/ ${data.pagination.count}`;
  pageAnnouncement.textContent = kiriT("$1ページ目", current + 1);
  const indices = displayMode === "single" ? [current] : Array.from({ length: data.pagination.count }, (_, index) => index);
  const fragment = document.createDocumentFragment();
  for (const index of indices) {
    const figure = document.createElement("figure"); figure.className = "page";
    const caption = document.createElement("figcaption"); caption.textContent = kiriT("$1ページ目", index + 1);
    const viewport = document.createElement("div"); viewport.className = "page-window";
    const page = data.pagination.pages?.[index];
    viewport.style.aspectRatio = page ? `${page.width} / ${page.height}` : `${data.pagination.width} / ${data.pagination.pageHeight}`;
    const image = document.createElement("img"); image.src = page ? page.url : data.url; image.alt = kiriT("$1ページ目", index + 1);
    image.style.top = page ? "0" : `${-index * 100}%`;
    viewport.append(image); figure.append(caption, viewport); fragment.append(figure);
  }
  pages.replaceChildren(fragment);
  updateScrollControl();
}

previewZoom.addEventListener("change", () => {
  const scale = Number(previewZoom.value) / 100;
  pages.style.setProperty("--preview-width", `${scale * 100}%`);
  pages.style.setProperty("--preview-max-width", `${scale * 1000}px`);
  updateScrollControl();
});
function goToPage() {
  if (!data) return;
  const value = Number(pageNumber.value);
  if (pageNumber.value !== "" && Number.isFinite(value)) {
    current = Math.min(data.pagination.count, Math.max(1, Math.floor(value))) - 1;
  }
  render();
}
pageNumber.addEventListener("change", goToPage);
pageNumber.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); goToPage(); }
});
document.addEventListener("keydown", event => {
  if (!data || mode !== "single" || terminal || submitted || event.isComposing || event.defaultPrevented ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      event.target.closest?.("input, select, textarea, [contenteditable], #preview-scroll-area")) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const button = event.key === "ArrowLeft" ? previous : next;
  if (!button || button.disabled) return;
  event.preventDefault();
  button.click();
});
single.addEventListener("click", () => { mode = "single"; render(); });
stacked.addEventListener("click", () => { mode = "stacked"; render(); });
previous.addEventListener("click", () => { current = Math.max(0, current - 1); render(); });
next.addEventListener("click", () => { if (data) { current = Math.min(data.pagination.count - 1, current + 1); render(); } });
save.addEventListener("click", async () => {
  if (!data || submitted || terminal) return;
  submitted = true; save.disabled = true; cancel.disabled = true;
  statusOutput.textContent = kiriT("撮影した画像を出力しています…");
  try {
    const response = await chrome.runtime.sendMessage({ type: "capture:pagination:accept", jobId });
    if (!response?.ok) throw new Error(response?.error || kiriT("画像を出力できませんでした。"));
  } catch (error) {
    submitted = false; save.disabled = false; cancel.disabled = false;
    statusOutput.textContent = kiriT(error?.message || "画像を出力できませんでした。");
  }
});
cancel.addEventListener("click", handleCancelClick);

async function handleCancelClick() {
  if (terminal) {
    await closeCaptureView(data?.sourceTabId);
    return;
  }
  await cancelCapture();
}

async function cancelCapture() {
  cancel.disabled = true;
  try {
    const response = await chrome.runtime.sendMessage({ type: "capture:cancel", jobId });
    if (!response?.ok) throw new Error(response?.error || kiriT("キャンセルできませんでした。"));
  } catch (error) {
    cancel.disabled = false;
    statusOutput.textContent = kiriT(error?.message || "キャンセルできませんでした。");
  }
}

chrome.runtime.onMessage.addListener(message => {
  const state = message?.type === "capture:progress" && message.status;
  if (state?.jobId !== jobId) return;
  if (state.active) {
    if (state.phase === "saving" && state.totalFiles > 1) statusOutput.textContent = kiriT("$1件中$2件の保存が完了しました。", state.totalFiles, state.savedFiles || 0);
    return;
  }
  terminal = true; clearInterval(heartbeat); save.disabled = true; cancel.disabled = false;
  cancel.textContent = kiriT("閉じる");
  if (state.phase === "completed") void showCompletion(statusOutput, state.message || kiriT("出力しました。"));
  else statusOutput.textContent = state.message || kiriT("撮影を終了しました。");
});
window.addEventListener("beforeunload", () => clearInterval(heartbeat));
async function initialize() {
  if (!jobId) throw new Error(kiriT("編集する画像が見つかりません。"));
  port = chrome.runtime.connect({ name: "kiritori-editor" });
  port.onDisconnect.addListener(() => {
    if (terminal) return;
    terminal = true; clearInterval(heartbeat); save.disabled = true; cancel.disabled = false; cancel.textContent = kiriT("閉じる");
    statusOutput.textContent = kiriT("プレビューの接続が切れました。もう一度撮影してください。");
  });
  port.postMessage({ type: "hello", jobId });
  heartbeat = setInterval(() => { try { port.postMessage({ type: "heartbeat" }); } catch (_) {} }, 20_000);
  const response = await chrome.runtime.sendMessage({ type: "capture:editor:load", jobId });
  if (!response?.ok || !response.pagination?.count || (!response.pagination.pages && (!response.pagination.pageHeight || !response.pagination.width))) throw new Error(response?.error || kiriT("画像を読み込めませんでした。"));
  const image = new Image(); image.src = response.url; await image.decode();
  if (terminal) return;
  data = response;
  if (response.meta?.paginationWarning) { warning.textContent = response.meta.paginationWarning; warning.hidden = false; }
  statusOutput.textContent = kiriT("画像を確認して保存してください。");
  save.disabled = false; render();
}
try {
  await initialize();
} catch (error) {
  statusOutput.textContent = kiriT(error?.message || "画像を読み込めませんでした。");
  terminal = true; clearInterval(heartbeat); cancel.disabled = false; cancel.textContent = kiriT("閉じる");
  if (jobId) {
    try {
      await chrome.runtime.sendMessage({ type: "capture:cancel", jobId });
    } catch (_) {
      // The editor is already closing, so cancellation is best effort.
    }
  }
}
