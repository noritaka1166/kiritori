import { noticeOptions } from "./completion-notice.js";
import { defaults, siteKey } from "./popup-settings.js";
import { maskLabels, maskSettings, patternError } from "./mask-settings.js";
import { readBindings, toolKeys } from "./editor-shortcuts.js";

export const backupKeys = ["captureSettings", "capturePresets", "siteCaptureSettings", "draftRetentionDays",
  "customAnnotationColors", "editorToolbarPosition", "noticeSeconds"];

function check(ok) {
  if (!ok) throw new Error("invalid settings");
}
function record(value) {
  check(value && typeof value === "object" && !Array.isArray(value));
  return value;
}
function unique(values) {
  check(new Set(values).size === values.length);
}
const options = {
  mode: ["viewport", "region", "element", "full", "scroll-area", "pagination"],
  format: ["png", "jpeg", "pdf"], destination: ["save", "copy", "both"],
  paginationScope: ["viewport", "full", "scroll-area"],
  filenamePattern: ["title-date", "date-site-title", "site-date-title"],
  scrollSpeed: ["fast", "normal", "slow", "custom"], fixedElements: ["hide", "first"]
};
const ranges = { captureDelay: [0, 999], paginationLimit: [1, 50], paginationWait: [500, 10000],
  maxFrames: [1, 200], scrollWaitMs: [0, 10000] };

function capture(value) {
  record(value);
  const settings = { ...defaults };
  for (const name of Object.keys(defaults)) {
    if (!Object.hasOwn(value, name)) continue;
    const v = value[name];
    if (options[name]) check(options[name].includes(v));
    else if (ranges[name]) check(Number.isInteger(v) && v >= ranges[name][0] && v <= ranges[name][1]);
    else if (name === "folder") check(typeof v === "string" && v.length <= 100);
    else check(typeof v === "boolean");
    settings[name] = v;
  }
  if (settings.mode === "pagination" || settings.format === "pdf") check(settings.destination === "save");
  const { types, rules } = value.maskSettings === undefined ? maskSettings() : record(value.maskSettings);
  check(Array.isArray(types) && types.every(t => typeof t === "string" && Object.hasOwn(maskLabels, t)));
  unique(types);
  check(Array.isArray(rules));
  settings.maskSettings = { types, rules: rules.map(({ name, source, enabled }) => {
    check(typeof name === "string" && name.trim() && name.length <= 40 && typeof enabled === "boolean");
    check(typeof source === "string" && !patternError(source));
    return { name, source, enabled };
  }) };
  unique(rules.map(rule => rule.name));
  return settings;
}

export function validateBackup(file) {
  check(file?.app === "KiriTori" && file.schema === 1);
  const data = record(file.settings);
  for (const name of backupKeys) check(Object.hasOwn(data, name));
  const requireCapture = value => {
    check(Object.keys(defaults).every(name => name === "fixedElements" || Object.hasOwn(record(value), name)) && Object.hasOwn(value, "maskSettings"));
    return capture(value);
  };
  const captureSettings = requireCapture(data.captureSettings);
  const siteCaptureSettings = Object.create(null);
  for (const [host, value] of Object.entries(record(data.siteCaptureSettings))) {
    check(siteKey("https://" + host) === host && !Object.hasOwn(Object.prototype, host));
    siteCaptureSettings[host] = requireCapture(value);
  }
  check(Array.isArray(data.capturePresets));
  const capturePresets = data.capturePresets.map(({ id, name, settings }) => {
    check(typeof id === "string" && id && typeof name === "string" && name.trim());
    return { id, name, settings: requireCapture(settings) };
  });
  unique(capturePresets.map(p => p.id));
  unique(capturePresets.map(p => p.name.trim()));
  const { draftRetentionDays, customAnnotationColors, noticeSeconds } = data;
  check([0, 1, 7, 30].includes(draftRetentionDays) && noticeOptions.includes(noticeSeconds));
  check(Array.isArray(customAnnotationColors) && customAnnotationColors.length <= 12 &&
    customAnnotationColors.every(c => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c)));
  let editorToolbarPosition = null;
  if (data.editorToolbarPosition !== null) {
    const { x, y, horizontal = false } = record(data.editorToolbarPosition);
    check([x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 1) && typeof horizontal === "boolean");
    editorToolbarPosition = { x, y, horizontal };
  }
  check(["system", "dark", "light"].includes(file.theme));
  const keys = record(file.shortcuts);
  const shortcuts = readBindings(JSON.stringify(keys));
  check(Object.keys(toolKeys).every(name => shortcuts[name] === keys[name]));
  return { app: "KiriTori", schema: 1, theme: file.theme, shortcuts, settings: { captureSettings,
    siteCaptureSettings, capturePresets, draftRetentionDays, customAnnotationColors, editorToolbarPosition, noticeSeconds } };
}

export async function exportSettings(storage, local) {
  const data = await storage.get(backupKeys);
  const base = data.captureSettings ?? { ...defaults, folder: local.getItem("capture-folder") || defaults.folder,
    removeAds: local.getItem("remove-ads") === "true" };
  return validateBackup({ app: "KiriTori", schema: 1, theme: local.getItem("interfaceTheme") || "system",
    shortcuts: readBindings(local.getItem("editorToolKeys")), settings: {
      draftRetentionDays: 7, customAnnotationColors: [], editorToolbarPosition: null, noticeSeconds: 3, ...data,
      captureSettings: capture(base),
      siteCaptureSettings: Object.fromEntries(Object.entries(data.siteCaptureSettings ?? {}).map(([host, value]) => [host, capture(value)])),
      capturePresets: (data.capturePresets ?? []).map(preset => ({ ...preset, settings: capture(preset.settings) }))
    } });
}

export async function importSettings(file, storage, local) {
  const { settings, theme, shortcuts } = validateBackup(file);
  const before = ["interfaceTheme", "editorToolKeys"].map(k => [k, local.getItem(k)]);
  try {
    local.setItem("interfaceTheme", theme);
    local.setItem("editorToolKeys", JSON.stringify(shortcuts));
    await storage.set(settings);
  } catch (error) {
    for (const [key, value] of before) {
      if (value === null) local.removeItem(key);
      else local.setItem(key, value);
    }
    throw error;
  }
}
