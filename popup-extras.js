import { noticeSeconds } from "./completion-notice.js";
import { maskLabels } from "./mask-settings.js";
import { normalizeFolder } from "./popup-settings.js";

export async function setupExtras(store, busy) {
  const notice = document.querySelector("#notice-seconds");
  const welcome = document.querySelector("#welcome");
  const guide = document.querySelector("#guide");
  const updates = document.querySelector("#updates");
  const close = document.querySelector("#welcome-close");
  const version = chrome.runtime.getManifest().version;
  const status = document.querySelector("#status");
  for (const label of document.querySelectorAll(".version")) label.textContent = "v" + version;

  function open(section, manual) {
    guide.hidden = section !== guide;
    updates.hidden = section !== updates;
    welcome.hidden = false;
    if (manual) {
      welcome.scrollIntoView({ block: "start" });
      close.focus({ preventScroll: true });
    }
  }
  document.querySelector("#show-guide").onclick = () => open(guide, true);
  document.querySelector("#show-updates").onclick = () => open(updates, true);
  close.onclick = () => {
    welcome.hidden = true;
    document.querySelector("#preset-open").focus({ preventScroll: true });
  };
  document.querySelector("#open-transfer").onclick = async () => {
    await store.wait();
    await chrome.tabs.create({ url: chrome.runtime.getURL("transfer.html") });
  };
  notice.value = String(await noticeSeconds());
  notice.disabled = false;
  notice.onchange = async () => {
    notice.disabled = true;
    try {
      await chrome.storage.local.set({ noticeSeconds: Number(notice.value) });
    } catch {
      notice.value = String(await noticeSeconds());
      status.textContent = kiriT("設定を保存できませんでした。");
    } finally {
      notice.disabled = false;
    }
  };
  const { seenVersion, previousVersion, captureSettings } = await chrome.storage.local.get(["seenVersion", "previousVersion", "captureSettings"]);
  if (seenVersion !== version && !busy()) {
    open(seenVersion || previousVersion || captureSettings ? updates : guide, false);
    await chrome.storage.local.set({ seenVersion: version });
  }
}

export function renderSummary(settings) {
  const summary = document.querySelector("#capture-summary");
  const destination = { save: "保存", copy: "コピー", both: "保存＋コピー" }[settings.destination];
  const format = settings.destination === "copy" ? "PNG" : settings.format.toUpperCase();
  const preview = settings.autoMask || settings.preview;
  const mode = document.querySelector("#capture-mode :checked + span").textContent.trim();
  const mask = kiriT(settings.autoMask ? "マスクあり" : "マスクなし");
  summary.textContent = [mode, format + " " + kiriT(destination), mask, kiriT(preview ? "確認あり" : "即出力")].join(" · ");
  const list = document.querySelector("#summary-details");
  list.replaceChildren();
  function row(label, text) {
    const term = document.createElement("dt");
    const value = document.createElement("dd");
    term.textContent = kiriT(label);
    value.textContent = text;
    list.append(term, value);
  }
  row("撮影範囲", mode);
  row("出力先", document.querySelector("#destination").selectedOptions[0].textContent);
  if (settings.destination !== "copy") {
    row("保存フォルダー", ["Downloads", normalizeFolder(settings.folder)].filter(Boolean).join(" / "));
  }
  row("出力形式", settings.destination === "both" && format !== "PNG" ? format + " + PNG" : format);
  row("プレビュー", kiriT(preview ? "オン" : "オフ"));
  const { types, rules } = settings.maskSettings;
  const targets = [...types.map(type => kiriT(maskLabels[type])), ...rules.filter(rule => rule.enabled).map(rule => rule.name)];
  row("自動マスキング", settings.autoMask ? targets.join(", ") || kiriT("マスキング対象を選択してください。") : kiriT("オフ"));
  if (settings.captureDelay) row("撮影前の待ち時間", kiriT("$1秒", settings.captureDelay));
  summary.title = kiriT("撮影前の確認");
}
