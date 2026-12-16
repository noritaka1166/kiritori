export const toolKeys = {
  select: "V", crop: "C", arrow: "A", rect: "R", ellipse: "O", line: "L",
  number: "N", text: "T", mosaic: "B", redact: "F", marker: "M"
};

const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function editorCommand(event, bindings = toolKeys) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      event.target?.closest?.("input, textarea, select, [contenteditable], [role=textbox]")) return;
  if (Object.hasOwn(directions, event.key)) {
    if (event.target?.closest?.("button, a, summary")) return;
    const [x, y] = directions[event.key];
    const step = event.shiftKey ? 10 : 1;
    return { x: x * step, y: y * step };
  }
  if (event.repeat || event.shiftKey) return;
  if (event.key === "Delete" || event.key === "Backspace") return { remove: true };
  const tool = Object.keys(toolKeys).find(name => bindings[name] && bindings[name] === event.key.toUpperCase());
  if (tool) return { tool };
}

// Keep a cropped viewport inside the original image, without resizing it.
export function shiftCrop(crop, delta, image) {
  const x = Math.max(0, Math.min(crop.x + delta.x, image.naturalWidth - crop.width));
  const y = Math.max(0, Math.min(crop.y + delta.y, image.naturalHeight - crop.height));
  return x === crop.x && y === crop.y ? null : { ...crop, x, y };
}

const choices = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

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
    if (typeof key === "string" && /^[A-Z0-9]?$/.test(key)) bindings[tool] = key;
  }
  return duplicateKeys(bindings).size ? { ...toolKeys } : bindings;
}

export function attachShortcutSettings(buttons) {
  const storageKey = "editorToolKeys";
  const bindings = {};
  const dialog = document.querySelector("#shortcut-dialog");
  const form = document.querySelector("#shortcut-form");
  const list = document.querySelector("#shortcut-list");
  const error = document.querySelector("#shortcut-error");
  const save = document.querySelector("#shortcut-save");
  const fields = new Map();

  for (const button of buttons) {
    const label = document.createElement("label");
    const select = document.createElement("select");
    select.name = button.dataset.tool;
    select.add(new Option(kiriT("割り当てなし"), ""));
    for (const key of choices) select.add(new Option(key, key));
    label.append(button.querySelector("svg").cloneNode(true), button.textContent.trim(), select);
    list.append(label);
    fields.set(select.name, select);
  }

  function apply(values) {
    Object.assign(bindings, values);
    for (const button of buttons) {
      const key = bindings[button.dataset.tool];
      if (key) button.setAttribute("aria-keyshortcuts", key);
      else button.removeAttribute("aria-keyshortcuts");
    }
    document.querySelector("#tool-tip").hidden = true;
  }

  function validate() {
    const duplicates = duplicateKeys(Object.fromEntries(new FormData(form)));
    for (const select of fields.values()) {
      select.setAttribute("aria-invalid", String(duplicates.has(select.value)));
    }
    save.disabled = duplicates.size > 0;
    error.hidden = !save.disabled;
    error.textContent = save.disabled ? kiriT("キーが重複しています（$1）。", [...duplicates].join(", ")) : "";
  }

  function fill(values) {
    for (const [name, select] of fields) select.value = values[name];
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
  form.addEventListener("change", validate);
  form.addEventListener("submit", event => {
    event.preventDefault();
    validate();
    if (save.disabled) return;
    const values = Object.fromEntries(new FormData(form));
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
