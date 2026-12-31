import { showCompletion } from "./completion-notice.js";
import { editorCommand, shiftCrop, attachShortcutSettings } from "./editor-shortcuts.js";
import { writeClipboardPng } from "./image-clipboard.js";
import { attachFloatingTools } from "./floating-tools.js";
import { appendHistory, navigateHistoryStacks, historyForDraft } from "./editor-history.js";
import { closeCaptureView } from "./capture-view.js";
import { drawOperation, hitObject, hitRadius, textBounds, textPoint } from "./editor-annotations.js";

kiriLocalizeDocument();
const jobId = new URLSearchParams(location.search).get("job");
const restoredDraftId = new URLSearchParams(location.search).get("draft");
const canvas = document.querySelector("#canvas");
const wrap = document.querySelector("#canvas-wrap");
const workspace = document.querySelector("#workspace");
const workspaceScroll = document.querySelector("#workspace-scroll");
const workspaceScrollControl = document.querySelector("#workspace-scroll-control");
function updateWorkspaceScroll() {
  const max = Math.max(0, workspace.scrollWidth - workspace.clientWidth);
  workspace.tabIndex = max > 0 || workspace.scrollHeight > workspace.clientHeight ? 0 : -1;
  workspaceScrollControl.hidden = max === 0;
  workspaceScroll.max = String(max);
  workspaceScroll.value = String(workspace.scrollLeft);
}
workspaceScroll.addEventListener("input", () => { workspace.scrollLeft = Number(workspaceScroll.value); });
workspace.addEventListener("scroll", updateWorkspaceScroll, { passive: true });
const editorZoom = document.querySelector("#editor-zoom");
const overlay = document.querySelector("#overlay");
const selection = document.querySelector("#selection");
const ellipsePreview = document.querySelector("#ellipse-preview");
const arrowPreview = document.querySelector("#arrow-preview");
const arrowHead = document.querySelector("#arrow-head-path");
const hint = document.querySelector("#hint");
const toolGuide = document.querySelector("#tool-guide");
const draftStatus = document.querySelector("#draft-status");
let draftNoticeTimer;
function showDraftStatus(message) {
  clearTimeout(draftNoticeTimer);
  draftStatus.textContent = kiriT(message);
  if (message === "下書きを保存しました。") {
    draftNoticeTimer = setTimeout(() => { draftStatus.textContent = ""; }, 2500);
  }
}
const colorInput = document.querySelector("#color");
const presetColors = document.querySelector("#preset-colors");
const savedColorsRow = document.querySelector("#saved-colors-row");
const savedColorsElement = document.querySelector("#saved-colors");
const saveColorButton = document.querySelector("#save-color");
const paletteStatus = document.querySelector("#palette-status");
const sizeInput = document.querySelector("#size");
const sizeLabel = document.querySelector("#size-label");
const sizeLabelText = document.querySelector("#size-label-text");
const palettePanel = document.querySelector("#palette-panel");
const mosaicBlockInput = document.querySelector("#mosaic-block");
const mosaicBlockLabel = document.querySelector("#mosaic-block-label");
const inlineText = document.querySelector("#inline-text");
const undoButton = document.querySelector("#undo");
const redoButton = document.querySelector("#redo");
const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform || "");
document.querySelector("#undo-shortcut").textContent = isMac ? "⌘Z" : "Ctrl+Z";
document.querySelector("#redo-shortcut").textContent = isMac ? "⇧⌘Z" : "Ctrl+Shift+Z";
const resetButton = document.querySelector("#reset");
const exportButton = document.querySelector("#export");
const retakeButton = document.querySelector("#retake");
const cancelButton = document.querySelector("#cancel");
const fallback = document.querySelector("#fallback");
const objectControls = document.querySelector("#object-controls");
const objectLabel = document.querySelector("#object-label");
const objectSize = document.querySelector("#object-size");
const objectSizeLabel = document.querySelector("#object-size-label");
const objectMosaicBlock = document.querySelector("#object-mosaic-block");
const objectMosaicBlockLabel = document.querySelector("#object-mosaic-block-label");
const objectSizeLabelText = document.querySelector("#object-size-label-text");
const objectAngle = document.querySelector("#object-angle");
const objectAngleLabel = document.querySelector("#object-angle-label");
const objectLength = document.querySelector("#object-length");
const objectLengthLabel = document.querySelector("#object-length-label");
const objectText = document.querySelector("#object-text");
const objectTextLabel = document.querySelector("#object-text-label");
const objectDeselect = document.querySelector("#object-deselect");
const objectDelete = document.querySelector("#object-delete");
const objectSelection = document.querySelector("#object-selection");
const objectLine = document.querySelector("#object-line");
const objectStart = document.querySelector("#object-start");
const objectEnd = document.querySelector("#object-end");
const objectBox = document.querySelector("#object-box");
const textResizeHandle = document.querySelector("#text-resize-handle");
const textRotateHandle = document.querySelector("#text-rotate-handle");
const textRotateLine = document.querySelector("#text-rotate-line");
const toolButtons = [...document.querySelectorAll("[data-tool]")];
const toolsPanel = document.querySelector("#tools-panel");
const floatingTools = attachFloatingTools(toolsPanel);
const currentToolName = document.querySelector("#current-tool-name");
const context = canvas.getContext("2d", { alpha: false });

let draftDb, draftData, draftSourceUrl;
let draftWrite = Promise.resolve();
let draftClosed = false;
let draftRevision = 0;
let draftUpdateFailed = false;
function saveDraft() {
  if (!draftDb || !draftData || draftClosed || !history.length) return;
  const savedHistory = historyForDraft(history, inlineEdit, inlineText.value);
  const revision = ++draftRevision;
  const update = chrome.runtime.sendMessage({ type: "draft:update", id: draftData.id, history: savedHistory, redoStack: savedHistory.length > history.length ? [] : structuredClone(redoStack), retentionDays: draftData.retentionDays }).then((response) => { if (!response?.ok) throw new Error("Draft update failed"); });
  draftWrite = Promise.all([draftWrite.catch(() => undefined), update]).then(() => undefined);
  draftWrite.then(() => {
    if (revision === draftRevision && draftUpdateFailed) { draftUpdateFailed = false; showDraftStatus(""); }
  }).catch(() => {
    if (revision === draftRevision) { draftUpdateFailed = true; showDraftStatus("下書きを保存できませんでした。"); }
  });
}
async function deleteDraft() {
  draftClosed = true;
  await draftWrite.catch(() => undefined);
  if (draftDb && draftData) await draftDb.delete(draftData.id);
}
let sourceImage;
let sourceTabId = null;
let history = [];
let redoStack = [];
let tool = "crop";
let selectedIndex = null;
let cycledSelection = false;
let drag = null;
let pendingDragFrame = null;
let inlineEdit = null;
let outputUrl = null;
let submitted = false;
let terminal = false;
let port;
let heartbeat;
const presetPalette = [
  ["#e53935", "赤"], ["#fb8c00", "オレンジ"], ["#fdd835", "黄色"],
  ["#43a047", "緑"], ["#00acc1", "水色"], ["#1e88e5", "青"],
  ["#8e24aa", "紫"], ["#202124", "黒"], ["#ffffff", "白"]
];
const paletteStorageKey = "customAnnotationColors";
const maxSavedColors = 12;
let savedColors = [];
let paletteReady = false;
let paletteSaving = false;
let paletteDisabled = false;
let paletteRevision = 0;
let swatchButtons = [];

function normalizedColors(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)).map((color) => color.toLowerCase()))].slice(0, maxSavedColors);
}

function syncPalette() {
  const selected = colorInput.value.toLowerCase();
  for (const { button, color } of swatchButtons) button.setAttribute("aria-pressed", String(color === selected));
}

function applyColor(color) {
  if (paletteDisabled || !/^#[0-9a-f]{6}$/i.test(color)) return;
  if (inlineEdit) finishInlineText();
  const normalized = color.toLowerCase();
  colorInput.value = normalized;
  syncPalette();
  const item = selectedIndex === null ? null : currentState()?.operations[selectedIndex];
  if (tool === "select" && item && ["text", "arrow", "line", "rect", "ellipse", "number", "redact", "marker"].includes(item.type) && item.color.toLowerCase() !== normalized) {
    updateSelectedObject((selected) => { selected.color = normalized; });
  }
}

function makeSwatch(color, name) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "swatch";
  button.style.setProperty("--swatch", color);
  button.setAttribute("aria-label", kiriT("色を選択: $1", name));
  button.title = name;
  button.disabled = paletteDisabled;
  button.addEventListener("click", () => applyColor(color));
  swatchButtons.push({ button, color });
  return button;
}

function renderPalette() {
  swatchButtons = [];
  presetColors.replaceChildren();
  savedColorsElement.replaceChildren();
  for (const [color, name] of presetPalette) presetColors.append(makeSwatch(color, kiriT(name)));
  for (const color of savedColors) {
    const wrapper = document.createElement("span");
    wrapper.className = "saved-swatch";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-color";
    remove.textContent = "×";
    remove.setAttribute("aria-label", kiriT("登録色 $1 を削除", color));
    remove.title = kiriT("登録色 $1 を削除", color);
    remove.disabled = paletteDisabled || !paletteReady || paletteSaving;
    remove.addEventListener("click", () => {
      void persistPalette(savedColors.filter((value) => value !== color), "登録した色を削除しました。").catch(reportPaletteFailure);
    });
    wrapper.append(makeSwatch(color, color), remove);
    savedColorsElement.append(wrapper);
  }
  savedColorsRow.hidden = savedColors.length === 0;
  saveColorButton.disabled = paletteDisabled || !paletteReady || paletteSaving;
  syncPalette();
}

async function persistPalette(next, successMessage) {
  if (paletteDisabled || !paletteReady || paletteSaving) return;
  paletteSaving = true;
  paletteStatus.textContent = "";
  renderPalette();
  const revision = paletteRevision;
  try {
    await chrome.storage.local.set({ [paletteStorageKey]: next });
    if (paletteRevision === revision) savedColors = normalizedColors(next);
    paletteStatus.textContent = kiriT(successMessage);
  } catch (error) {
    reportPaletteFailure(error);
  } finally {
    paletteSaving = false;
    renderPalette();
  }
}

function reportPaletteFailure(error) {
  console.error("Failed to save custom annotation colors.", error);
  paletteStatus.textContent = kiriT("登録色を保存できませんでした。");
}

saveColorButton.addEventListener("click", () => {
  if (!paletteReady || paletteSaving || paletteDisabled) return;
  const color = colorInput.value.toLowerCase();
  if (savedColors.includes(color)) { paletteStatus.textContent = kiriT("この色は既に登録されています。"); return; }
  if (savedColors.length >= maxSavedColors) { paletteStatus.textContent = kiriT("登録色は最大12色です。"); return; }
  void persistPalette([...savedColors, color], "色を登録しました。").catch(reportPaletteFailure);
});
colorInput.addEventListener("input", syncPalette);
colorInput.addEventListener("change", () => applyColor(colorInput.value));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes[paletteStorageKey]) return;
  paletteRevision += 1;
  savedColors = normalizedColors(changes[paletteStorageKey].newValue);
  renderPalette();
});
renderPalette();
const initialPaletteRevision = paletteRevision;
async function loadInitialPalette() {
  try {
    const data = await chrome.storage.local.get(paletteStorageKey);
    if (initialPaletteRevision === paletteRevision) savedColors = normalizedColors(data[paletteStorageKey]);
    paletteReady = true;
    renderPalette();
  } catch (error) {
    console.error("Failed to load custom annotation colors.", error);
    paletteStatus.textContent = kiriT("登録色を読み込めませんでした。");
  }
}

const labels = {
  select: kiriT("クリックで選択・移動。白い丸で大きさ、直線は両端を調整。Alt（MacはOption）を押しながらクリックすると、重なった要素を順に選べます。"),
  crop: kiriT("残したい範囲をドラッグしてください。"),
  arrow: kiriT("矢印の始点から終点までドラッグしてください。"),
  line: kiriT("直線の始点から終点までドラッグしてください。"),
  rect: kiriT("四角を描く範囲をドラッグしてください。"),
  ellipse: kiriT("丸を描く範囲をドラッグしてください。"),
  text: kiriT("クリックして入力。Enterで確定、Shift+Enterで改行。"),
  number: kiriT("画像をクリックすると、番号を順番に配置します。"),
  mosaic: kiriT("ドラッグでモザイクをかけます。出力前に文字が読めないか確認してください。"),
  redact: kiriT("ドラッグで不透明に塗りつぶします。隠したい部分をすべて覆ってください。"),
  marker: kiriT("ドラッグで半透明の色を重ねます。下の内容は見えます。")
};

function currentState() { return history.at(-1); }
function cloneState() { return structuredClone(currentState()); }

function sizeLabelFor(type) {
  if (type === "text") return kiriT("文字サイズ");
  if (type === "number") return kiriT("番号マーカーの大きさ");
  if (type === "arrow") return kiriT("線と矢印の大きさ（調整値）");
  return kiriT("線の太さ（調整値）");
}

function updateToolSettings(force = false) {
  const sizedTools = ["arrow", "line", "rect", "ellipse", "number", "text"];
  const coloredTools = [...sizedTools, "redact", "marker"];
  sizeLabel.hidden = !sizedTools.includes(tool);
  if (!sizeLabel.hidden) sizeLabelText.textContent = sizeLabelFor(tool);
  mosaicBlockLabel.hidden = tool !== "mosaic";
  const selected = tool === "select" && selectedIndex !== null && history.length
    ? selectedObject(currentState()) : null;
  palettePanel.hidden = !coloredTools.includes(tool) && (!selected || selected.type === "mosaic");
  const hasControls = !sizeLabel.hidden || !mosaicBlockLabel.hidden || !palettePanel.hidden || !!selected;
  const contextKey = selected ? `select-${selectedIndex}` : tool;
  floatingTools.show(hasControls ? contextKey : null, force);
}

let pendingCrop = null;
const cropHandles = Array.from({ length: 4 }, () => { const node = document.createElementNS("http://www.w3.org/2000/svg", "circle"); node.setAttribute("fill", "white"); node.setAttribute("stroke", "#1a73e8"); node.setAttribute("stroke-width", "2"); node.setAttribute("visibility", "hidden"); overlay.append(node); return node; });
const cropControls = document.createElement("div");
const cropApply = document.createElement("button"), cropCancel = document.createElement("button");
cropApply.type = cropCancel.type = "button";
cropApply.textContent = kiriT("選択完了"); cropCancel.textContent = kiriT("キャンセル");
cropControls.hidden = true; cropControls.append(cropApply, cropCancel);
document.querySelector("#workspace").before(cropControls);
function discardCrop() { pendingCrop = null; cropControls.hidden = true; cropHandles.forEach(node => node.setAttribute("visibility", "hidden")); clearOverlay(); }
function showCrop() {
  const base = currentState().crop;
  for (const [key, value] of Object.entries({ x: pendingCrop.x - base.x, y: pendingCrop.y - base.y, width: pendingCrop.width, height: pendingCrop.height, fill: "rgba(26,115,232,.15)", stroke: "#1a73e8", visibility: "visible" })) selection.setAttribute(key, value);
  const r = pendingCrop; [[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]].forEach(([x,y], index) => { const node = cropHandles[index]; node.setAttribute("cx", x-base.x); node.setAttribute("cy", y-base.y); node.setAttribute("r", hitRadius(canvas)); node.setAttribute("visibility", "visible"); });
  cropControls.hidden = false;
}
cropApply.addEventListener("click", () => {
  if (!pendingCrop) return;
  const next = { ...cloneState(), crop: pendingCrop };
  discardCrop(); addState(next);
});
cropCancel.addEventListener("click", discardCrop);
document.addEventListener("keydown", event => {
  if (!pendingCrop || drag) return;
  if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); discardCrop(); }
  else if (event.key === "Enter") { event.preventDefault(); event.stopImmediatePropagation(); cropApply.click(); }
}, true);

function selectTool(next) {
  discardCrop();
  if (inlineEdit) finishInlineText();
  cancelDragPreview();
  drag = null;
  clearOverlay();
  tool = next;
  if (next !== "select") selectedIndex = null;
  for (const button of toolButtons) button.setAttribute("aria-pressed", String(button.dataset.tool === tool));
  currentToolName.textContent = toolButtons.find((button) => button.dataset.tool === tool)?.textContent || "";
  updateToolSettings(true);
  hint.textContent = "";
  toolGuide.textContent = labels[tool];
  if (tool === "select" || tool === "crop") {
    toolGuide.textContent += " " + kiriT("矢印キーで1px、Shift＋矢印キーで10px移動します。");
  }
  if (sourceImage) renderObjectSelection(currentState());
}

function updateButtons() {
  undoButton.disabled = history.length < 2 || submitted;
  redoButton.disabled = redoStack.length === 0 || submitted;
  resetButton.disabled = history.length < 2 || submitted || JSON.stringify(currentState()) === JSON.stringify(history[0]);
}

function updateCanvasDisplaySize(crop) {
  const style = getComputedStyle(workspace);
  const available = Math.max(1, workspace.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight));
  const scale = Number(editorZoom.value) / 100;
  wrap.style.width = `${Math.min(crop.width, 1100, available) * scale}px`;
  updateWorkspaceScroll();
}

function refreshCanvasDisplaySize() {
  if (!sourceImage || !history.length) return;
  updateCanvasDisplaySize(currentState().crop);
  positionInlineText();
  renderObjectSelection(currentState());
}
const zoomOut = document.querySelector("#zoom-out");
const zoomIn = document.querySelector("#zoom-in");
function updateZoom() {
  zoomOut.disabled = editorZoom.selectedIndex === 0;
  zoomIn.disabled = editorZoom.selectedIndex === editorZoom.length - 1;
  const before = wrap.getBoundingClientRect();
  const center = innerHeight / 2;
  const ratio = (center - before.top) / before.height;
  refreshCanvasDisplaySize();
  if (ratio > 0 && ratio < 1) {
    const after = wrap.getBoundingClientRect();
    window.scrollBy(0, after.top + after.height * ratio - center);
  }
}
zoomOut.addEventListener("click", () => { editorZoom.selectedIndex--; updateZoom(); });
zoomIn.addEventListener("click", () => { editorZoom.selectedIndex++; updateZoom(); });
document.querySelector("#zoom-fit").addEventListener("click", () => {
  editorZoom.value = "100";
  workspace.scrollLeft = 0;
  updateZoom();
});
editorZoom.addEventListener("change", updateZoom);
window.addEventListener("resize", refreshCanvasDisplaySize);

function render(state = currentState(), excludedIndex = null) {
  const crop = state.crop;
  if (canvas.width !== crop.width) canvas.width = crop.width;
  if (canvas.height !== crop.height) canvas.height = crop.height;
  updateCanvasDisplaySize(crop);
  overlay.setAttribute("viewBox", `0 0 ${crop.width} ${crop.height}`);
  context.drawImage(sourceImage, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);

  for (const [index, operation] of state.operations.entries()) {
    if (index === excludedIndex) continue;
    drawOperation(operation, crop, canvas, context);
  }
  renderObjectSelection(state);
  updateButtons();
}

function positionInlineText() {
  if (!inlineEdit) return;
  const item = inlineEdit.item;
  const crop = currentState().crop;
  const scale = canvas.getBoundingClientRect().width / canvas.width;
  if (!Number.isFinite(scale) || scale <= 0) return;
  const sample = { ...item, text: inlineText.value || " " };
  const width = Math.max(textBounds(sample, context).width, textBounds(item, context).width);
  inlineText.style.left = `${(item.x - crop.x) * scale}px`;
  inlineText.style.top = `${(item.y - crop.y) * scale}px`;
  inlineText.style.fontSize = `${Math.max(12, item.size * scale)}px`;
  inlineText.style.width = `${Math.max(24, Math.min(600, width * scale + 12))}px`;
  inlineText.style.height = `${Math.max(12, item.size * scale) * 1.25 * sample.text.split("\n").length + 2}px`;
  inlineText.style.color = item.color;
  inlineText.style.transform = `rotate(${item.angle || 0}deg)`;
}

function startInlineText(item, index = null) {
  if (inlineEdit) finishInlineText();
  inlineEdit = { item: { ...item }, index };
  if (index !== null) render(currentState(), index);
  else hideObjectSelection();
  inlineText.value = item.text || "";
  inlineText.hidden = false;
  positionInlineText();
  inlineText.focus({ preventScroll: true });
  inlineText.setSelectionRange(inlineText.value.length, inlineText.value.length);
  toolGuide.textContent = kiriT("Enterまたは別の場所をクリックして確定。Shift+Enterで改行。");
}

function addInlineText(edit, value, next) {
  if (!value) return;
  next.operations.push({ ...edit.item, text: value });
  selectTool("select");
  selectedIndex = next.operations.length - 1;
  addState(next);
}

function updateExistingInlineText(edit, value, next) {
  const item = next.operations[edit.index];
  if (item?.type !== "text") {
    render();
    return false;
  }
  if (!value) {
    next.operations.splice(edit.index, 1);
    if (selectedIndex === edit.index) selectedIndex = null;
    else if (selectedIndex !== null && selectedIndex > edit.index) selectedIndex -= 1;
    addState(next);
  } else if (value !== item.text) {
    item.text = value;
    addState(next);
  } else {
    render();
  }
  return true;
}

function finishInlineText() {
  if (!inlineEdit) return;
  const edit = inlineEdit;
  const raw = inlineText.value.slice(0, 200);
  const value = raw.trim() ? raw : "";
  inlineEdit = null;
  inlineText.hidden = true;
  if (!sourceImage || submitted || terminal) return;
  const next = cloneState();
  let shouldUpdateHint = true;
  if (edit.index === null) addInlineText(edit, value, next);
  else shouldUpdateHint = updateExistingInlineText(edit, value, next);
  if (shouldUpdateHint) toolGuide.textContent = labels[tool];
}

inlineText.addEventListener("input", () => { positionInlineText(); saveDraft(); });
inlineText.addEventListener("blur", finishInlineText);
inlineText.addEventListener("keydown", (event) => {
  if (event.isComposing || event.key === "Process" || event.keyCode === 229 || (event.key === "Enter" && event.shiftKey)) return;
  if (event.key !== "Enter" && event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  finishInlineText();
  if (event.key === "Escape") deselectObject();
  toolButtons.find((button) => button.dataset.tool === tool)?.focus({ preventScroll: true });
});
window.addEventListener("resize", positionInlineText);

function hideObjectSelection() {
  objectSelection.setAttribute("visibility", "hidden");
  setVisibility([objectLine, objectStart, objectEnd, objectBox, textResizeHandle, textRotateHandle, textRotateLine], "hidden");
}

function setVisibility(elements, visibility) {
  for (const element of elements) element.setAttribute("visibility", visibility);
}

function setAttributes(element, attributes) {
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
}

const selectableObjectTypes = new Set(["text", "arrow", "line", "rect", "ellipse", "number", "redact", "mosaic", "marker"]);
const objectControlLabels = {
  arrow: kiriT("矢印を調整"),
  text: kiriT("文字を調整"),
  line: kiriT("直線を調整"),
  rect: kiriT("四角を調整"),
  ellipse: kiriT("丸を調整"),
  number: kiriT("番号マーカーを調整"),
  redact: kiriT("塗りつぶし"),
  mosaic: kiriT("ぼかし"),
  marker: kiriT("マーカー")
};

function selectedObject(state) {
  if (tool !== "select" || selectedIndex === null) return null;
  const item = state.operations[selectedIndex];
  return selectableObjectTypes.has(item?.type) ? item : null;
}

function updateObjectControls(item) {
  objectLabel.textContent = objectControlLabels[item.type];
  objectSizeLabelText.textContent = sizeLabelFor(item.type);
  if (item.color && colorInput.value.toLowerCase() !== item.color.toLowerCase()) {
    colorInput.value = item.color;
    syncPalette();
  }
  objectSizeLabel.hidden = ["redact", "mosaic", "marker"].includes(item.type);
  objectSize.value = objectSizeLabel.hidden ? "" : Math.round(item.size);
  objectMosaicBlockLabel.hidden = item.type !== "mosaic";
  objectMosaicBlock.value = item.type === "mosaic" ? Math.max(2, Math.min(160, Number(item.blockSize ?? item.size) || 12)) : "";
  const isLine = ["arrow", "line"].includes(item.type);
  const angle = isLine ? Math.atan2(item.y2 - item.y1, item.x2 - item.x1) * 180 / Math.PI : item.angle || 0;
  objectAngle.value = Math.round(angle);
  objectAngleLabel.hidden = !isLine && item.type !== "text";
  objectLengthLabel.hidden = !isLine;
  objectTextLabel.hidden = item.type !== "text";
  objectLength.value = isLine ? Math.round(Math.hypot(item.x2 - item.x1, item.y2 - item.y1)) : "";
  objectText.value = item.type === "text" ? item.text : "";
}

function renderLineSelection(item, crop, radius) {
  setVisibility([objectBox, textResizeHandle, textRotateHandle, textRotateLine], "hidden");
  setVisibility([objectLine, objectStart, objectEnd], "visible");
  setAttributes(objectLine, { x1: item.x1 - crop.x, y1: item.y1 - crop.y, x2: item.x2 - crop.x, y2: item.y2 - crop.y });
  for (const [circle, x, y] of [[objectStart, item.x1, item.y1], [objectEnd, item.x2, item.y2]]) {
    setAttributes(circle, { cx: x - crop.x, cy: y - crop.y, r: radius });
  }
}

function renderTextSelection(item, crop, radius) {
  setVisibility([objectLine, objectStart, objectEnd], "hidden");
  objectBox.setAttribute("visibility", "visible");
  const box = textBounds(item, context);
  setAttributes(objectBox, {
    x: 0,
    y: 0,
    width: box.width,
    height: box.height,
    transform: `translate(${item.x - crop.x} ${item.y - crop.y}) rotate(${item.angle || 0})`
  });
  const corner = textPoint(item, box.width, box.height);
  let origin = textPoint(item, box.width / 2, 0);
  let rotate = textPoint(item, box.width / 2, -radius * 4);
  const rotateBelow = drag?.handle === "text-rotate" ? drag.rotateBelow : rotate.y < crop.y;
  if (rotateBelow) {
    origin = textPoint(item, box.width / 2, box.height);
    rotate = textPoint(item, box.width / 2, box.height + radius * 4);
  }
  for (const [circle, location] of [[textResizeHandle, corner], [textRotateHandle, rotate]]) {
    setAttributes(circle, { cx: location.x - crop.x, cy: location.y - crop.y, r: radius, visibility: "visible" });
  }
  setAttributes(textRotateLine, {
    x1: origin.x - crop.x,
    y1: origin.y - crop.y,
    x2: rotate.x - crop.x,
    y2: rotate.y - crop.y,
    visibility: "visible"
  });
}

function renderNumberSelection(item, crop) {
  setVisibility([objectLine, objectStart, objectEnd, textResizeHandle, textRotateHandle, textRotateLine], "hidden");
  objectBox.setAttribute("visibility", "visible");
  setAttributes(objectBox, {
    x: item.x - item.size / 2 - crop.x,
    y: item.y - item.size / 2 - crop.y,
    width: item.size,
    height: item.size,
    transform: ""
  });
}

function renderShapeSelection(item, crop, radius) {
  setVisibility([objectLine, objectStart, objectEnd, textRotateHandle, textRotateLine], "hidden");
  objectBox.setAttribute("visibility", "visible");
  setAttributes(objectBox, {
    x: item.x - crop.x,
    y: item.y - crop.y,
    width: item.width,
    height: item.height,
    transform: ""
  });
  setAttributes(textResizeHandle, {
    cx: item.x + item.width - crop.x,
    cy: item.y + item.height - crop.y,
    r: radius,
    visibility: "visible"
  });
}

function renderObjectSelection(state) {
  updateToolSettings();
  if (inlineEdit) {
    hideObjectSelection();
    return;
  }
  const item = selectedObject(state);
  if (!item) {
    hideObjectSelection();
    objectControls.hidden = true;
    return;
  }
  objectControls.hidden = false;
  updateObjectControls(item);
  objectSelection.setAttribute("visibility", "visible");
  const crop = state.crop;
  const radius = hitRadius(canvas) * .7;
  for (const shape of [objectLine, objectStart, objectEnd, objectBox, textResizeHandle, textRotateHandle, textRotateLine]) shape.setAttribute("vector-effect", "non-scaling-stroke");
  if (["arrow", "line"].includes(item.type)) renderLineSelection(item, crop, radius);
  else if (item.type === "text") renderTextSelection(item, crop, radius);
  else if (item.type === "number") renderNumberSelection(item, crop);
  else renderShapeSelection(item, crop, radius);
}

function point(event, clamp = true) {
  const box = canvas.getBoundingClientRect();
  const crop = currentState().crop;
  const x = (event.clientX - box.left) * canvas.width / box.width;
  const y = (event.clientY - box.top) * canvas.height / box.height;
  return {
    x: crop.x + (clamp ? Math.max(0, Math.min(canvas.width, x)) : x),
    y: crop.y + (clamp ? Math.max(0, Math.min(canvas.height, y)) : y)
  };
}

function rectangle(a, b) {
  return { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), width: Math.round(Math.abs(a.x - b.x)), height: Math.round(Math.abs(a.y - b.y)) };
}

function coveringRectangle(a, b) {
  const left = Math.floor(Math.min(a.x, b.x));
  const top = Math.floor(Math.min(a.y, b.y));
  const right = Math.ceil(Math.max(a.x, b.x));
  const bottom = Math.ceil(Math.max(a.y, b.y));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function size() { return Math.max(12, Math.min(160, Number(sizeInput.value) || 36)); }

function addState(next) {
  redoStack = appendHistory(history, next);
  render();
  saveDraft();
}

function clearOverlay() {
  selection.setAttribute("visibility", "hidden");
  ellipsePreview.setAttribute("visibility", "hidden");
  arrowPreview.setAttribute("visibility", "hidden");
}

function movedObjectState(dragState, end) {
  const next = { ...dragState.base, operations: dragState.base.operations.slice() };
  const item = { ...next.operations[dragState.index] };
  next.operations[dragState.index] = item;
  const dx = end.x - dragState.start.x, dy = end.y - dragState.start.y;
  if (["arrow", "line"].includes(item.type)) {
    if (dragState.handle !== "end") { item.x1 += dx; item.y1 += dy; }
    if (dragState.handle !== "start") { item.x2 += dx; item.y2 += dy; }
  } else if (dragState.handle === "shape-resize") {
    item.width = Math.max(4, item.width + dx);
    item.height = Math.max(4, item.height + dy);
  } else if (dragState.handle === "text-resize") {
    const { width, height } = dragState.bounds;
    const angle = (item.angle || 0) * Math.PI / 180;
    const diagonalX = width * Math.cos(angle) - height * Math.sin(angle);
    const diagonalY = width * Math.sin(angle) + height * Math.cos(angle);
    const factor = 1 + (dx * diagonalX + dy * diagonalY) / (width * width + height * height);
    item.size = Math.max(12, Math.min(500, item.size * factor));
  } else if (dragState.handle === "text-rotate") {
    const center = dragState.center;
    const startAngle = Math.atan2(dragState.start.y - center.y, dragState.start.x - center.x);
    const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
    const angle = (item.angle || 0) * Math.PI / 180 + endAngle - startAngle;
    const normalized = Math.atan2(Math.sin(angle), Math.cos(angle));
    item.angle = normalized * 180 / Math.PI;
    item.x = center.x - (dragState.bounds.width / 2 * Math.cos(normalized) - dragState.bounds.height / 2 * Math.sin(normalized));
    item.y = center.y - (dragState.bounds.width / 2 * Math.sin(normalized) + dragState.bounds.height / 2 * Math.cos(normalized));
  } else {
    item.x += dx; item.y += dy;
  }
  return next;
}

function cancelDragPreview() {
  if (pendingDragFrame !== null) cancelAnimationFrame(pendingDragFrame);
  pendingDragFrame = null;
}

function scheduleDragPreview() {
  if (pendingDragFrame !== null) return;
  const currentDrag = drag;
  pendingDragFrame = requestAnimationFrame(() => {
    pendingDragFrame = null;
    if (drag !== currentDrag || tool !== "select") return;
    renderObjectSelection(movedObjectState(currentDrag, currentDrag.current));
  });
}

function startTextHandleDrag(event, handle) {
  if (!sourceImage || submitted || terminal || tool !== "select" || event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  if (inlineEdit) finishInlineText();
  if (objectControls.contains(document.activeElement)) document.activeElement.blur();
  const state = currentState();
  const item = selectedIndex === null ? null : state.operations[selectedIndex];
  if (!item || !["text", "rect", "ellipse", "redact", "mosaic", "marker"].includes(item.type) || (handle === "text-rotate" && item.type !== "text")) return;
  if (item.type !== "text") handle = "shape-resize";
  const bounds = item.type === "text" ? textBounds(item, context) : { width: item.width, height: item.height };
  const start = point(event, false);
  const rotateBelow = textPoint(item, bounds.width / 2, -hitRadius(canvas) * .7 * 4).y < state.crop.y;
  drag = { start, current: start, index: selectedIndex, handle, base: state, bounds, center: textPoint(item, bounds.width / 2, bounds.height / 2), rotateBelow };
  canvas.setPointerCapture(event.pointerId);
}

textResizeHandle.addEventListener("pointerdown", (event) => startTextHandleDrag(event, "text-resize"));
textRotateHandle.addEventListener("pointerdown", (event) => startTextHandleDrag(event, "text-rotate"));

function startSelectionDrag(event, start) {
  const state = currentState();
  if (event.altKey) {
    event.preventDefault();
    selectedIndex = hitObject(start, state, canvas, context, selectedIndex);
    cycledSelection = selectedIndex !== null;
    renderObjectSelection(state);
    return;
  }
  let index = selectedIndex;
  let item = index === null ? null : state.operations[index];
  let handle = "move";
  const radius = hitRadius(canvas);
  const isLine = ["arrow", "line"].includes(item?.type);
  const hitCycled = cycledSelection && item && hitObject(start, { operations: [item] }, canvas, context) === 0;
  cycledSelection = !!hitCycled;
  if (isLine && Math.hypot(start.x - item.x1, start.y - item.y1) <= radius) handle = "start";
  else if (isLine && Math.hypot(start.x - item.x2, start.y - item.y2) <= radius) handle = "end";
  else if (!hitCycled) {
    index = hitObject(start, state, canvas, context);
    item = index === null ? null : state.operations[index];
  }
  selectedIndex = index;
  renderObjectSelection(state);
  if (!item) return;
  // 調整欄が現れて画像が下に移動しても、クリックだけで要素が動かないようにする。
  const dragStart = point(event);
  drag = { start: dragStart, current: dragStart, index, handle, base: state };
  canvas.setPointerCapture(event.pointerId);
}

function placeNumberMarker(event, start) {
  event.preventDefault();
  const next = cloneState();
  const number = next.operations.reduce((max, item) => item.type === "number" ? Math.max(max, item.number) : max, 0) + 1;
  next.operations.push({ type: "number", x: start.x, y: start.y, size: size(), color: colorInput.value, number });
  addState(next);
}

canvas.addEventListener("pointerdown", (event) => {
  if (!sourceImage || submitted || terminal || event.button !== 0) return;
  if (inlineEdit) finishInlineText();
  if (objectControls.contains(document.activeElement)) document.activeElement.blur();
  const start = point(event);
  if (tool === "select") {
    startSelectionDrag(event, start);
    return;
  }
  if (tool === "number") {
    placeNumberMarker(event, start);
    return;
  }
  if (tool === "text") {
    event.preventDefault();
    startInlineText({ type: "text", x: start.x, y: start.y, text: "", size: size(), color: colorInput.value });
    return;
  }
  if (tool === "crop" && pendingCrop) {
    const r = pendingCrop, tolerance = hitRadius(canvas) * 2;
    const corners = [[r.x,r.y,r.x+r.width,r.y+r.height],[r.x+r.width,r.y,r.x,r.y+r.height],[r.x,r.y+r.height,r.x+r.width,r.y],[r.x+r.width,r.y+r.height,r.x,r.y]];
    const corner = corners.find(c => Math.hypot(start.x-c[0], start.y-c[1]) <= tolerance);
    if (corner) drag = { start: { x: corner[2], y: corner[3] }, current: start };
    else if (start.x >= r.x && start.x <= r.x+r.width && start.y >= r.y && start.y <= r.y+r.height) drag = { start, current:start, cropMove:{...r} };
    else drag = { start, current:start };
  } else drag = { start, current: start };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!drag) return;
  drag.current = point(event, !/^(text|shape)-/.test(drag.handle || ""));
  if (tool === "select") {
    scheduleDragPreview();
    return;
  }
  const crop = currentState().crop;
  if (tool === "crop" && drag.cropMove) {
    const r = drag.cropMove; pendingCrop = { ...r, x: Math.max(crop.x, Math.min(crop.x + crop.width - r.width, r.x + drag.current.x - drag.start.x)), y: Math.max(crop.y, Math.min(crop.y + crop.height - r.height, r.y + drag.current.y - drag.start.y)) }; showCrop(); return;
  }
  if (tool === "arrow" || tool === "line") {
    arrowPreview.setAttribute("x1", drag.start.x - crop.x); arrowPreview.setAttribute("y1", drag.start.y - crop.y);
    arrowPreview.setAttribute("x2", drag.current.x - crop.x); arrowPreview.setAttribute("y2", drag.current.y - crop.y);
    arrowPreview.setAttribute("stroke", colorInput.value); arrowHead.setAttribute("fill", colorInput.value);
    arrowPreview.setAttribute("marker-end", tool === "arrow" ? "url(#arrow-head)" : "none");
    arrowPreview.setAttribute("stroke-width", Math.max(3, size() * .13)); arrowPreview.setAttribute("visibility", "visible");
  } else if (tool === "ellipse") {
    const rect = rectangle(drag.start, drag.current);
    ellipsePreview.setAttribute("cx", rect.x - crop.x + rect.width / 2); ellipsePreview.setAttribute("cy", rect.y - crop.y + rect.height / 2);
    ellipsePreview.setAttribute("rx", rect.width / 2); ellipsePreview.setAttribute("ry", rect.height / 2);
    ellipsePreview.setAttribute("stroke", colorInput.value); ellipsePreview.setAttribute("stroke-width", Math.max(3, size() * .13));
    ellipsePreview.setAttribute("visibility", "visible");
  } else {
    const rect = rectangle(drag.start, drag.current);
    selection.setAttribute("x", rect.x - crop.x); selection.setAttribute("y", rect.y - crop.y);
    selection.setAttribute("width", rect.width); selection.setAttribute("height", rect.height);
    selection.setAttribute("fill", tool === "rect" ? "none" : "rgba(26,115,232,.15)");
    selection.setAttribute("stroke", tool === "rect" ? colorInput.value : "#1a73e8");
    selection.setAttribute("visibility", "visible");
  }
});

function finishSelectionDrag(event, originalDrag, end) {
  if (Math.hypot(end.x - originalDrag.start.x, end.y - originalDrag.start.y) >= 0.5) {
    addState(movedObjectState(originalDrag, end));
    return;
  }
  renderObjectSelection(currentState());
  const item = currentState().operations[selectedIndex];
  if (item?.type !== "text" || originalDrag.handle?.startsWith("text-")) return;
  event.preventDefault();
  startInlineText(item, selectedIndex);
}

function hasMinimumArea(rect) {
  return rect.width >= 4 && rect.height >= 4;
}

function createDragOperation(start, end, rect) {
  switch (tool) {
    case "mosaic": {
      if (!hasMinimumArea(rect)) return null;
      const blockSize = Math.max(2, Math.min(160, Math.floor(Number(mosaicBlockInput.value) || 12)));
      mosaicBlockInput.value = blockSize;
      return { type: "mosaic", ...rect, blockSize };
    }
    case "redact":
    case "marker": {
      if (!hasMinimumArea(rect)) return null;
      const area = tool === "redact" ? coveringRectangle(start, end) : rect;
      return { type: tool, ...area, color: colorInput.value };
    }
    case "rect":
    case "ellipse":
      if (!hasMinimumArea(rect)) return null;
      return { type: tool, ...rect, size: size(), color: colorInput.value };
    case "arrow":
    case "line":
      if (Math.hypot(end.x - start.x, end.y - start.y) < 4) return null;
      return { type: tool, x1: start.x, y1: start.y, x2: end.x, y2: end.y, size: size(), color: colorInput.value };
    default:
      return null;
  }
}

function createDragState(start, end) {
  const rect = rectangle(start, end);
  if (tool === "crop") return hasMinimumArea(rect) ? { ...cloneState(), crop: rect } : null;
  const operation = createDragOperation(start, end, rect);
  if (!operation) return null;
  const next = cloneState();
  next.operations.push(operation);
  return next;
}

canvas.addEventListener("pointerup", (event) => {
  if (!drag) return;
  const originalDrag = drag;
  const end = point(event, !/^(text|shape)-/.test(originalDrag.handle || ""));
  drag = null;
  if (tool === "select") {
    cancelDragPreview();
    finishSelectionDrag(event, originalDrag, end);
    return;
  }
  if (tool === "crop") {
    const rect = originalDrag.cropMove ? pendingCrop : rectangle(originalDrag.start, end);
    if (rect && hasMinimumArea(rect)) { pendingCrop = rect; showCrop(); } else if (pendingCrop) showCrop();
    return;
  }
  clearOverlay();
  const next = createDragState(originalDrag.start, end);
  if (next) addState(next);
});
canvas.addEventListener("pointercancel", () => { drag = null; cancelDragPreview(); clearOverlay(); if (sourceImage) renderObjectSelection(currentState()); });

const shortcuts = attachShortcutSettings(toolButtons, isMac);
const keyHelp = document.querySelector("#key-help");
function showKeyHelp() {
  const list = document.querySelector("#key-help-list");
  list.replaceChildren();
  function row(label, value) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    const key = document.createElement("kbd");
    term.textContent = label;
    key.textContent = value;
    description.append(key);
    list.append(term, description);
  }
  for (const button of toolButtons) row(button.textContent.trim(), button.dataset.shortcut || kiriT("割り当てなし"));
  row(kiriT("元に戻す"), document.querySelector("#undo-shortcut").textContent);
  row(kiriT("やり直す"), document.querySelector("#redo-shortcut").textContent);
  row(kiriT("1px移動"), "← ↑ ↓ →");
  row(kiriT("10px移動"), "Shift + ← ↑ ↓ →");
  row(kiriT("選択した要素を削除"), "Delete / Backspace");
  row(kiriT("選択解除"), "Esc");
  row(kiriT("ショートカット一覧"), "?");
  keyHelp.showModal();
}
document.querySelector("#key-help-open").onclick = showKeyHelp;
document.querySelector("#customize-keys").onclick = () => {
  keyHelp.close();
  document.querySelector("#shortcut-open").click();
};
document.addEventListener("keydown", event => {
  if (event.key !== "?" || event.defaultPrevented || event.isComposing || event.repeat ||
      event.ctrlKey || event.altKey || event.metaKey || drag || inlineEdit ||
      event.target.closest?.("input, textarea, select, [contenteditable]")) return;
  if (keyHelp.open) keyHelp.close();
  else if (!document.querySelector("dialog[open]")) showKeyHelp();
  else return;
  event.preventDefault();
});
for (const button of toolButtons) {
  button.addEventListener("click", () => selectTool(button.dataset.tool));
}

let lastNudge;
document.addEventListener("keydown", event => {
  if (!history.length || terminal || submitted || drag || inlineEdit || document.querySelector("dialog[open]")) return;
  const command = editorCommand(event, shortcuts);
  if (!command) return;
  if (command.tool) {
    event.preventDefault();
    selectTool(command.tool);
    workspace.focus({ preventScroll: true });
    return;
  }
  const state = currentState();
  const item = selectedObject(state);
  if (command.remove) {
    if (!item) return;
    event.preventDefault();
    objectDelete.click();
    return;
  }
  nudgeSelection(event, command, state, item);
});

function nudgeSelection(event, command, state, item) {
  let next;
  if (item) {
    next = movedObjectState({ base: state, index: selectedIndex, start: { x: 0, y: 0 }, handle: "move" }, command);
  } else if (tool === "crop") {
    const crop = shiftCrop(state.crop, command, sourceImage);
    if (!crop && state.crop.width === sourceImage.naturalWidth && state.crop.height === sourceImage.naturalHeight) return;
    event.preventDefault();
    if (!crop) return;
    next = { ...state, crop };
  } else return;
  event.preventDefault();
  // Keep one undo step for a held key, even when the step size changes.
  if (event.repeat && lastNudge?.state === state && lastNudge.key === event.key &&
      lastNudge.index === selectedIndex && lastNudge.tool === tool) history.pop();
  addState(next);
  lastNudge = { state: next, key: event.key, index: selectedIndex, tool };
}

document.addEventListener("keyup", event => {
  if (event.key === lastNudge?.key) lastNudge = null;
});
window.addEventListener("blur", () => { lastNudge = null; });
toolsPanel.addEventListener("keydown", event => {
  const index = toolButtons.indexOf(event.target);
  if (index < 0 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const targets = {
    ArrowDown: (index + 1) % toolButtons.length,
    ArrowUp: (index + toolButtons.length - 1) % toolButtons.length,
    ArrowRight: (index + 1) % toolButtons.length,
    ArrowLeft: (index + toolButtons.length - 1) % toolButtons.length,
    Home: 0, End: toolButtons.length - 1
  };
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  toolButtons[targets[event.key]].focus();
});

function navigateHistory(direction) {
  if (submitted || terminal || !sourceImage) return;
  if (inlineEdit) finishInlineText();
  drag = null;
  cancelDragPreview();
  clearOverlay();
  selectedIndex = null;
  navigateHistoryStacks(history, redoStack, direction);
  render();
  saveDraft();
}

undoButton.addEventListener("click", () => navigateHistory("undo"));
redoButton.addEventListener("click", () => navigateHistory("redo"));
resetButton.addEventListener("click", () => {
  if (submitted || terminal || !sourceImage) return;
  if (inlineEdit) finishInlineText();
  if (history.length < 2 || JSON.stringify(currentState()) === JSON.stringify(history[0])) return;
  drag = null;
  cancelDragPreview();
  clearOverlay();
  selectedIndex = null;
  addState(structuredClone(history[0]));
});

document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]")) return;
  if (event.defaultPrevented || event.isComposing || event.key === "Process" || event.altKey || (!event.metaKey && !event.ctrlKey) || event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const key = event.key.toLowerCase();
  let direction = null;
  if (key === "z") direction = event.shiftKey ? "redo" : "undo";
  else if (key === "y" && !event.shiftKey) direction = "redo";
  if (!direction || submitted || terminal || !sourceImage) return;
  event.preventDefault();
  navigateHistory(direction);
});

function updateSelectedObject(change) {
  if (submitted || terminal || selectedIndex === null || !currentState()?.operations[selectedIndex]) return;
  const next = cloneState();
  const item = next.operations[selectedIndex];
  if (change(item) === false) { render(); return; }
  addState(next);
}

objectMosaicBlock.addEventListener("change", () => updateSelectedObject((item) => {
  if (item.type !== "mosaic") return false;
  const value = Number(objectMosaicBlock.value);
  if (!objectMosaicBlock.value || !Number.isFinite(value)) return false;
  const blockSize = Math.max(2, Math.min(160, Math.floor(value)));
  if (blockSize === Math.max(2, Math.min(160, Number(item.blockSize ?? item.size) || 12))) return false;
  item.blockSize = blockSize;
}));

objectSize.addEventListener("change", () => updateSelectedObject((item) => {
  const value = Number(objectSize.value);
  if (!objectSize.value || !Number.isFinite(value)) return false;
  item.size = Math.max(12, Math.min(500, value));
}));
objectAngle.addEventListener("change", () => updateSelectedObject((item) => {
  const value = Number(objectAngle.value);
  if (!objectAngle.value || !Number.isFinite(value)) return false;
  const angle = Math.max(-360, Math.min(360, value));
  if (item.type === "text") item.angle = angle;
  else {
    const length = Math.hypot(item.x2 - item.x1, item.y2 - item.y1);
    item.x2 = item.x1 + length * Math.cos(angle * Math.PI / 180);
    item.y2 = item.y1 + length * Math.sin(angle * Math.PI / 180);
  }
}));
objectLength.addEventListener("change", () => updateSelectedObject((item) => {
  if (!["arrow", "line"].includes(item.type)) return false;
  const value = Number(objectLength.value);
  if (!objectLength.value || !Number.isFinite(value)) return false;
  const length = Math.max(4, Math.min(100000, value));
  const angle = Math.atan2(item.y2 - item.y1, item.x2 - item.x1);
  item.x2 = item.x1 + length * Math.cos(angle);
  item.y2 = item.y1 + length * Math.sin(angle);
}));
objectText.addEventListener("change", () => updateSelectedObject((item) => {
  if (item.type !== "text" || !objectText.value.trim()) return false;
  item.text = objectText.value.slice(0, 200);
}));
function deselectObject() {
  if (inlineEdit) finishInlineText();
  if (submitted || terminal || selectedIndex === null) return;
  // 調整欄からフォーカスを移し、編集中の値を確定してから選択を解除する。
  if (objectControls.contains(document.activeElement)) {
    toolButtons.find((button) => button.dataset.tool === "select")?.focus();
  }
  drag = null;
  cancelDragPreview();
  selectedIndex = null;
  clearOverlay();
  renderObjectSelection(currentState());
}

objectDeselect.addEventListener("click", deselectObject);
document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]")) return;
  if (event.key !== "Escape" || event.isComposing || tool !== "select" || selectedIndex === null || submitted || terminal) return;
  event.preventDefault();
  deselectObject();
});
objectDelete.addEventListener("click", () => {
  if (inlineEdit) finishInlineText();
  if (submitted || terminal || selectedIndex === null) return;
  const next = cloneState();
  next.operations.splice(selectedIndex, 1);
  selectedIndex = null;
  addState(next);
});

function setEditingDisabled(disabled) {
  paletteDisabled = disabled;
  for (const element of [...toolButtons, colorInput, sizeInput, mosaicBlockInput, inlineText, objectSize, objectMosaicBlock, objectAngle, objectLength, objectText, objectDeselect, objectDelete, undoButton, redoButton, resetButton, retakeButton, exportButton]) element.disabled = disabled;
  if (!disabled && restoredDraftId) retakeButton.disabled = true;
  renderPalette();
  if (!disabled) updateButtons();
}

retakeButton.addEventListener("click", async () => {
  if (submitted || terminal || restoredDraftId || !sourceImage) return;
  if (inlineEdit) finishInlineText();
  setEditingDisabled(true);
  cancelButton.disabled = true;
  hint.textContent = kiriT("撮り直しを準備しています…");
  try {
    await draftWrite.catch(() => undefined);
    const response = await chrome.runtime.sendMessage({ type: "capture:editor:retake", jobId });
    if (!response?.ok) throw new Error(response?.error || kiriT("撮り直しを開始できませんでした。"));
    terminal = true;
    try {
      const tab = await chrome.tabs.getCurrent();
      if (tab?.id) await chrome.tabs.remove(tab.id);
      else window.close();
    } catch (error) {
      console.warn("Could not remove the editor tab after starting a retake; closing the window instead.", error);
      window.close();
    }
  } catch (error) {
    setEditingDisabled(false);
    cancelButton.disabled = false;
    hint.textContent = kiriT(error?.message || "撮り直しを開始できませんでした。");
  }
});

exportButton.addEventListener("click", async () => {
  if (submitted || !sourceImage) return;
  if (inlineEdit) finishInlineText();
  submitted = true;
  setEditingDisabled(true);
  cancelButton.disabled = true;
  hint.textContent = kiriT("編集した画像を出力しています…");
  try {
    const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error(kiriT("画像を作成できませんでした。"))), "image/png"));
    const destination = exportButton.dataset.destination;
    const copied = destination === "copy" || destination === "both";
    if (copied && !await writeClipboardPng(blob)) {
      throw new Error(kiriT("クリップボードにコピーできませんでした。"));
    }
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputUrl = URL.createObjectURL(blob);
    const response = restoredDraftId
      ? await chrome.runtime.sendMessage({ type: "draft:export", id: restoredDraftId, url: outputUrl, copied })
      : await chrome.runtime.sendMessage({ type: "capture:editor:commit", jobId, url: outputUrl, copied });
    if (!response?.ok) throw new Error(response?.error || kiriT("画像を出力できませんでした。"));
    if (restoredDraftId) { draftClosed = true; await draftWrite.catch(() => undefined); terminal = true; void showCompletion(hint, response.message || kiriT("出力しました。")); cancelButton.disabled = false; setCloseLabel(); }
  } catch (error) {
    submitted = false;
    setEditingDisabled(false);
    cancelButton.disabled = false;
    hint.textContent = kiriT(error?.message || "画像を出力できませんでした。");
  }
});

async function cancelActiveCapture() {
  cancelButton.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({ type: "capture:cancel", jobId });
    if (!result?.ok) throw new Error(result?.error || kiriT("キャンセルできませんでした。"));
    if (!terminal) hint.textContent = kiriT("キャンセルしています…");
    await deleteDraft().catch(() => undefined);
    await closeCaptureView(sourceTabId);
  } catch (error) {
    cancelButton.disabled = false;
    hint.textContent = kiriT(error?.message || "キャンセルできませんでした。");
  }
}

cancelButton.addEventListener("click", async () => {
  if (terminal || restoredDraftId) {
    await closeCaptureView(sourceTabId);
    return;
  }
  if (!window.confirm(kiriT("撮影をキャンセルしてプレビューを閉じますか？ この撮影の下書きがある場合は削除されます。"))) return;
  await cancelActiveCapture();
});

chrome.runtime.onMessage.addListener((message) => {
  const state = message?.status;
  if (message?.type !== "capture:progress") return;
  const progressJobId = restoredDraftId ? `draft-${restoredDraftId}` : jobId;
  if (state?.jobId !== progressJobId) return;
  if (state.active) {
    if (submitted && state.phase === "saving" && state.totalFiles > 1) hint.textContent = kiriT("$1件中$2件の保存が完了しました。", state.totalFiles, state.savedFiles || 0);
    return;
  }
  if (restoredDraftId) return;
  if (inlineEdit) finishInlineText();
  terminal = true;
  if (state.phase === "completed") draftClosed = true;
  clearInterval(heartbeat);
  if (state.phase === "completed") void showCompletion(hint, state.message || kiriT("出力しました。"));
  else hint.textContent = state.message || kiriT("撮影を終了しました。");
  cancelButton.disabled = false;
  setCloseLabel();
  setEditingDisabled(true);
  if (state.phase === "error" && outputUrl) { fallback.href = outputUrl; fallback.hidden = false; }
});

window.addEventListener("beforeunload", () => {
  clearInterval(heartbeat);
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  if (draftSourceUrl) URL.revokeObjectURL(draftSourceUrl);
});

async function initializeDraftStorage() {
  try {
    draftDb = (await import("./draft-store.js")).draftStore;
    await draftDb.deleteExpired();
  } catch (error) {
    console.error("Failed to initialize draft storage.", error);
    showDraftStatus("下書きを保存できませんでした。");
  }
}

function retentionDaysFromSettings(settings) {
  return [0, 1, 7, 30].includes(settings.draftRetentionDays) ? settings.draftRetentionDays : 7;
}

function setCloseLabel() {
  cancelButton.title = kiriT("閉じる");
  cancelButton.setAttribute("aria-label", cancelButton.title);
}

function setExportDestination(destination) {
  const labels = { save: kiriT("保存"), copy: kiriT("コピー"), both: kiriT("保存してコピー") };
  exportButton.dataset.destination = destination;
  exportButton.title = labels[destination] || kiriT("出力");
  exportButton.querySelector("span").textContent = exportButton.title;
}

async function initializeRestoredDraft() {
  retakeButton.title = kiriT("復元した下書きからは撮り直せません。元のページから撮影してください。");
  if (!draftDb) throw new Error(kiriT("下書きを読み込めませんでした。"));
  draftData = await draftDb.get(restoredDraftId);
  if (!draftData || draftData.expiresAt <= Date.now()) throw new Error(kiriT("下書きが見つからないか、保存期限が過ぎています。"));
  const settings = await chrome.storage.local.get("draftRetentionDays");
  const retentionDays = retentionDaysFromSettings(settings);
  if (retentionDays === 0) draftClosed = true;
  else draftData.retentionDays = retentionDays;
  draftSourceUrl = URL.createObjectURL(draftData.source);
  sourceImage = new Image();
  sourceImage.src = draftSourceUrl;
  await sourceImage.decode();
  history = draftData.history;
  redoStack = draftData.redoStack || [];
  render();
  setExportDestination(draftData.options.destination);
  exportButton.disabled = false;
  setCloseLabel();
  selectTool("crop");
}

function saveDisconnectFallback(blob) {
  if (!blob) return;
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = URL.createObjectURL(blob);
  fallback.href = outputUrl;
  fallback.hidden = false;
}

function handleEditorDisconnect() {
  if (terminal) return;
  if (inlineEdit) finishInlineText();
  terminal = true;
  clearInterval(heartbeat);
  hint.textContent = kiriT("編集の接続が切れました。編集画像をPNGとして保存できます。");
  setEditingDisabled(true);
  cancelButton.disabled = false;
  setCloseLabel();
  if (canvas.width && canvas.height && sourceImage) canvas.toBlob(saveDisconnectFallback, "image/png");
}

function connectToCapture() {
  port = chrome.runtime.connect({ name: "kiritori-editor" });
  port.onDisconnect.addListener(handleEditorDisconnect);
  port.postMessage({ type: "hello", jobId });
  heartbeat = setInterval(() => {
    try {
      port.postMessage({ type: "heartbeat" });
    } catch (error) {
      console.warn("Editor heartbeat failed; stopping the timer.", error);
      clearInterval(heartbeat);
    }
  }, 20_000);
}

async function loadCapture() {
  connectToCapture();
  const response = await chrome.runtime.sendMessage({ type: "capture:editor:load", jobId });
  if (!response?.ok) throw new Error(response?.error || kiriT("画像を読み込めませんでした。"));
  sourceTabId = Number.isInteger(response.sourceTabId) ? response.sourceTabId : null;
  sourceImage = new Image();
  sourceImage.src = response.url;
  await sourceImage.decode();
  return terminal ? null : response;
}

function sourceImageWidth(meta) {
  if (meta.mode === "scroll-area") return meta.scrollArea.clientWidth;
  if (meta.mode === "region") return meta.region.width;
  return meta.viewportWidth;
}

async function saveInitialDraft(response) {
  if (!draftDb || !response.meta || !response.options || response.options.autoMask || response.options.preview === false) return;
  try {
    const settings = await chrome.storage.local.get("draftRetentionDays");
    const retentionDays = retentionDaysFromSettings(settings);
    if (retentionDays <= 0) return;
    const source = await (await fetch(response.url)).blob();
    const width = sourceImageWidth(response.meta);
    draftData = { id: jobId, source, meta: response.meta, options: response.options, scale: sourceImage.naturalWidth / width, retentionDays };
    const now = Date.now();
    await draftDb.put({ ...draftData, history, redoStack, updatedAt: now, expiresAt: now + retentionDays * 86400000 });
    showDraftStatus("下書きを保存しました。");
  } catch (error) {
    console.error("Failed to save the initial draft.", error);
    showDraftStatus("下書きを保存できませんでした。");
  }
}

async function initializeCaptureEditor() {
  const response = await loadCapture();
  if (!response) return;
  history = [{ crop: { x: 0, y: 0, width: sourceImage.naturalWidth, height: sourceImage.naturalHeight }, operations: [] }];
  await saveInitialDraft(response);
  render();
  setExportDestination(response.destination);
  exportButton.disabled = false;
  retakeButton.disabled = false;
  selectTool("crop");
}

async function initialize() {
  if ((!jobId && !restoredDraftId) || !context) throw new Error(kiriT("編集する画像が見つかりません。"));
  await initializeDraftStorage();
  if (restoredDraftId) return initializeRestoredDraft();
  return initializeCaptureEditor();
}

function handleInitializationError(error) {
  console.error("Failed to initialize the editor.", error);
  hint.textContent = kiriT(error?.message || "画像を読み込めませんでした。");
  setCloseLabel();
  terminal = true;
  clearInterval(heartbeat);
  if (jobId) {
    void chrome.runtime.sendMessage({ type: "capture:cancel", jobId }).catch((cancelError) => {
      console.error("Failed to cancel capture after editor initialization failed.", cancelError);
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  void loadInitialPalette();
  void initialize().catch(handleInitializationError);
}, { once: true });
