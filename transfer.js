import { exportSettings, importSettings, validateBackup } from "./settings-backup.js";

kiriLocalizeDocument();
const file = document.querySelector("#file");
const review = document.querySelector("#review");
const status = document.querySelector("output");
const backup = document.querySelector("#backup");
const apply = document.querySelector("#apply");
const cancel = document.querySelector("#cancel");
const contents = document.querySelector("#contents");
let pending;

function clearReview() {
  pending = null;
  review.hidden = true;
  contents.textContent = "";
  status.textContent = "";
}

backup.onclick = async () => {
  try {
    const data = await exportSettings(chrome.storage.local, localStorage);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    link.download = "KiriTori-settings-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    status.textContent = kiriT("ダウンロードを開始しました。");
  } catch {
    status.textContent = kiriT("設定をエクスポートできませんでした。");
  }
};

file.onchange = async () => {
  clearReview();
  const selected = file.files[0];
  if (!selected) return;
  try {
    if (selected.size > 16 * 1024 * 1024) throw new Error("file size");
    const text = await selected.text();
    if (file.files[0] !== selected) return;
    pending = validateBackup(JSON.parse(text));
    const { capturePresets, siteCaptureSettings } = pending.settings;
    document.querySelector("#counts").textContent = kiriT("プリセット $1 件・サイト別設定 $2 件", capturePresets.length, Object.keys(siteCaptureSettings).length);
    contents.textContent = JSON.stringify(pending, null, 2);
    review.hidden = false;
  } catch {
    file.value = "";
    status.textContent = kiriT("有効なKiriTori設定ファイルを選んでください。");
  }
};
cancel.onclick = () => { clearReview(); file.value = ""; file.focus(); };
apply.onclick = async () => {
  if (!pending) return;
  const controls = [file, apply, cancel, backup];
  for (const control of controls) control.disabled = true;
  try {
    await importSettings(pending, chrome.storage.local, localStorage);
    clearReview();
    file.value = "";
    status.textContent = kiriT("設定を取り込みました。拡張機能を開き直してください。");
  } catch {
    status.textContent = kiriT("設定を取り込めませんでした。");
  } finally {
    for (const control of controls) control.disabled = false;
  }
};
