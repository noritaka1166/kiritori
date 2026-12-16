export const toolKeys = {
  select: "V", crop: "C", arrow: "A", rect: "R", ellipse: "O", line: "L",
  number: "N", text: "T", mosaic: "B", redact: "F", marker: "M"
};

const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function editorCommand(event, bindings = toolKeys) {
  if (event.defaultPrevented || event.isComposing ||
      event.target?.closest?.("input, textarea, select, [contenteditable], [role=textbox]")) return;
  const key = shortcutKey(event);
  const tool = key && Object.keys(toolKeys).find(name => bindings[name] === key);
  if (tool) return event.repeat ? undefined : { tool };
  if (event.ctrlKey || event.metaKey || event.altKey || event.getModifierState?.("Fn")) return;
  if (Object.hasOwn(directions, event.key)) {
    if (event.target?.closest?.("button, a, summary")) return;
    const [x, y] = directions[event.key];
    const step = event.shiftKey ? 10 : 1;
    return { x: x * step, y: y * step };
  }
  if (event.repeat || event.shiftKey) return;
  if (event.key === "Delete" || event.key === "Backspace") return { remove: true };
}

// Keep a cropped viewport inside the original image, without resizing it.
export function shiftCrop(crop, delta, image) {
  const x = Math.max(0, Math.min(crop.x + delta.x, image.naturalWidth - crop.width));
  const y = Math.max(0, Math.min(crop.y + delta.y, image.naturalHeight - crop.height));
  return x === crop.x && y === crop.y ? null : { ...crop, x, y };
}

const modifiers = ["Control", "Alt", "Shift", "Meta", "Fn"];
const mainKey = /^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Home|End|PageUp|PageDown|Insert|[.,;/=\\'`\[\]\-])$/;

function allowed(key) {
  const parts = key.split("+");
  const main = parts.pop();
  return mainKey.test(main) && modifiers.filter(m => parts.includes(m)).join("+") === parts.join("+");
}

// Match complete combinations so an extra modifier can still be used.
const browserKeys = new Set([
  "F1", "F3", "F5", "F6", "F7", "F11", "F12", "Shift+F3", "Shift+F5", "Shift+F6",
  "Alt+F4", "Alt+Home", "Control+F4", "Control+F5", "Control+PageUp", "Control+PageDown",
  "Meta+,", "Meta+[", "Meta+]", "Meta+Q", "Meta+M", "Meta+H", "Meta+W",
  "Alt+Meta+I", "Alt+Meta+J", "Alt+Meta+U", "Alt+Meta+C", "Alt+Meta+F",
  "Control+Meta+F", "Control+Insert", "Shift+Insert", "Alt+D", "Alt+E", "Alt+F"
]);

export function conflictReason(key) {
  if (/^(?:Control|Meta|Control\+Shift|Shift\+Meta)\+[ZY]$/.test(key)) return "履歴操作";
  if (/^(?:Control|Meta)\+[ACVX]$/.test(key) || /^(?:Control\+Shift|Shift\+Meta)\+V$/.test(key)) return "コピーなどの編集操作";
  if (browserKeys.has(key) || /^(?:Control|Meta)\+(?:[0-9DFGHJKLNOPRSTUW=\-])$/.test(key) ||
      /^(?:Control\+Shift|Shift\+Meta)\+[BCDFGIJMNORTW=]$/.test(key)) return "ブラウザの操作";
  return "";
}

function eventKey(event) {
  if (event.isComposing || event.key === "Process") return "";
  let main = event.key;
  // Option can produce a different character, e.g. Option+V on a Mac.
  if (/^[a-zA-Z]$/.test(main)) main = main.toUpperCase();
  else if (/^Key[A-Z]$/.test(event.code)) main = event.code.slice(3);
  else if (/^Digit[0-9]$/.test(event.code)) main = event.code.slice(5);
  const flags = [event.ctrlKey, event.altKey, event.shiftKey, event.metaKey, event.getModifierState?.("Fn")];
  const key = [...modifiers.filter((_, i) => flags[i]), main].join("+");
  return allowed(key) ? key : "";
}

export function shortcutKey(event) {
  const key = eventKey(event);
  return conflictReason(key) ? "" : key;
}

export function displayKey(key, mac) {
  const names = mac ? { Meta: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" } : { Control: "Ctrl", Meta: "Meta" };
  return key.split("+").map(part => names[part] || part).join(mac ? "" : "+");
}

export function duplicateKeys(bindings) {
  const keys = Object.values(bindings).filter(Boolean);
  return new Set(keys.filter((key, index) => keys.indexOf(key) !== index));
}

export function readBindings(raw, blocked = [], captureKey = "") {
  let saved;
  try { saved = JSON.parse(raw); } catch { return { ...toolKeys }; }
  const bindings = { ...toolKeys };
  for (const tool of Object.keys(bindings)) {
    const key = saved?.[tool];
    if (typeof key !== "string" || (key && !allowed(key))) continue;
    if (key && (key === captureKey || conflictReason(key))) {
      blocked.push(key);
      bindings[tool] = "";
    } else bindings[tool] = key;
  }
  return duplicateKeys(bindings).size ? { ...toolKeys } : bindings;
}

// Chrome may return Mac symbols or localized accelerator names.
export function commandKey(shortcut) {
  const flags = { "⌘": "Meta", "⌥": "Alt", "⇧": "Shift", "⌃": "Control", Cmd: "Meta", Command: "Meta", Ctrl: "Control", Option: "Alt" };
  const parts = shortcut.replace(/[⌘⌥⇧⌃]/g, symbol => flags[symbol] + "+").split("+").map(part => flags[part] || part);
  const main = parts.pop();
  return [...modifiers.filter(m => parts.includes(m)), main].join("+");
}

export function attachShortcutSettings(buttons, mac) {
  const storageKey = "editorToolKeys";
  const bindings = {};
  const dialog = document.querySelector("#shortcut-dialog");
  const form = document.querySelector("#shortcut-form");
  const list = document.querySelector("#shortcut-list");
  const error = document.querySelector("#shortcut-error");
  const save = document.querySelector("#shortcut-save");
  const fields = new Map();
  let captureKey = mac ? "Shift+Meta+8" : "Control+Shift+8";
  const blocked = [];

  function warnConflict(key) {
    const reason = key && (key === captureKey ? "撮影ショートカット" : conflictReason(key));
    if (!reason) return false;
    error.hidden = false;
    error.textContent = kiriT("$1 は$2と競合します。別のキーを押してください。", displayKey(key, mac), kiriT(reason));
    return true;
  }

  function setField(field, key) {
    field.dataset.binding = key;
    field.value = displayKey(key, mac);
  }

  function pending() {
    return Object.fromEntries([...fields].map(([name, field]) => [name, field.dataset.binding]));
  }

  for (const button of buttons) {
    const label = document.createElement("label");
    const field = document.createElement("input");
    field.readOnly = true;
    field.name = button.dataset.tool;
    field.placeholder = kiriT("割り当てなし");
    field.setAttribute("aria-describedby", "shortcut-help shortcut-error");
    field.addEventListener("keydown", event => {
      if (event.key === "Tab" || event.key === "Escape" || event.isComposing) return;
      event.preventDefault();
      if (event.repeat || modifiers.includes(event.key)) return;
      const clear = ["Backspace", "Delete"].includes(event.key);
      const key = eventKey(event);
      if (warnConflict(key)) return;
      if (!key && !clear) {
        error.hidden = false;
        error.textContent = kiriT("このキーは使えません。別のキーを押してください。");
        return;
      }
      setField(field, key);
      validate();
    });
    label.append(button.querySelector("svg").cloneNode(true), button.textContent.trim(), field);
    list.append(label);
    fields.set(field.name, field);
  }

  function apply(values) {
    Object.assign(bindings, values);
    for (const button of buttons) {
      const key = bindings[button.dataset.tool];
      button.dataset.shortcut = displayKey(key, mac);
      if (key) button.setAttribute("aria-keyshortcuts", key);
      else button.removeAttribute("aria-keyshortcuts");
    }
    document.querySelector("#tool-tip").hidden = true;
  }

  function validate() {
    const duplicates = duplicateKeys(pending());
    for (const field of fields.values()) {
      field.setAttribute("aria-invalid", String(duplicates.has(field.dataset.binding)));
    }
    save.disabled = duplicates.size > 0;
    error.hidden = !save.disabled;
    error.textContent = save.disabled ? kiriT("キーが重複しています（$1）。", [...duplicates].map(key => displayKey(key, mac)).join(", ")) : "";
  }

  function fill(values) {
    for (const [name, field] of fields) setField(field, values[name]);
    validate();
  }

  function reload() {
    blocked.length = 0;
    apply(readBindings(localStorage.getItem(storageKey), blocked, captureKey));
  }

  async function refreshCommand() {
    try {
      const commands = await chrome.commands.getAll();
      const capture = commands.find(command => command.name === "capture-current-settings");
      if (capture) captureKey = commandKey(capture.shortcut || "");
    } catch {
      // Keep the last known shortcut if Chrome cannot provide the command list.
    }
    reload();
  }

  reload();
  void refreshCommand();
  window.addEventListener("storage", event => {
    if (event.key === storageKey || event.key === null) reload();
  });
  document.querySelector("#shortcut-open").addEventListener("click", async () => {
    await refreshCommand();
    fill(bindings);
    if (blocked.length) {
      error.hidden = false;
      error.textContent = kiriT("競合する割り当てを無効にしました（$1）。", blocked.map(key => displayKey(key, mac)).join(", "));
    }
    dialog.showModal();
  });
  document.querySelector("#shortcut-reset").addEventListener("click", () => fill(toolKeys));
  document.querySelector("#shortcut-cancel").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", event => {
    event.preventDefault();
    validate();
    if (save.disabled) return;
    const values = pending();
    if (Object.values(values).some(warnConflict)) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      error.hidden = false;
      error.textContent = kiriT("設定を保存できませんでした。");
      return;
    }
    apply(values);
    dialog.close();
  });
  return bindings;
}
