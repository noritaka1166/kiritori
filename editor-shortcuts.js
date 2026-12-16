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
  if (!mainKey.test(main) || modifiers.filter(m => parts.includes(m)).join("+") !== parts.join("+")) return false;
  // Keep undo and redo available in the editor.
  return !((main === "Z" || main === "Y") && !parts.includes("Alt") &&
    (parts.includes("Control") || parts.includes("Meta")));
}

export function shortcutKey(event) {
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

export function displayKey(key, mac) {
  const names = mac ? { Meta: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" } : { Control: "Ctrl", Meta: "Meta" };
  return key.split("+").map(part => names[part] || part).join(mac ? "" : "+");
}

export function duplicateKeys(bindings) {
  const keys = Object.values(bindings).filter(Boolean);
  return new Set(keys.filter((key, index) => keys.indexOf(key) !== index));
}

export function readBindings(raw) {
  let saved;
  try { saved = JSON.parse(raw); } catch { return { ...toolKeys }; }
  const bindings = { ...toolKeys };
  for (const tool of Object.keys(bindings)) {
    const key = saved?.[tool];
    if (typeof key === "string" && (!key || allowed(key))) bindings[tool] = key;
  }
  return duplicateKeys(bindings).size ? { ...toolKeys } : bindings;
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
      const key = shortcutKey(event);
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

  apply(readBindings(localStorage.getItem(storageKey)));
  window.addEventListener("storage", event => {
    if (event.key === storageKey || event.key === null) apply(readBindings(localStorage.getItem(storageKey)));
  });
  document.querySelector("#shortcut-open").addEventListener("click", () => {
    fill(bindings);
    dialog.showModal();
  });
  document.querySelector("#shortcut-reset").addEventListener("click", () => fill(toolKeys));
  document.querySelector("#shortcut-cancel").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", event => {
    event.preventDefault();
    validate();
    if (save.disabled) return;
    const values = pending();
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
