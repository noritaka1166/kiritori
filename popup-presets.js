// Chrome storage can return object keys in a different order.
export function sameSettings(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && sameSettings(a[key], b[key]));
}

export function preparePreset(items, id, name, settings) {
  name = name.trim();
  if (!name) throw new Error("プリセット名を入力してください。");
  if (items.some(item => item.id !== id && item.name === name)) {
    throw new Error("同じ名前のプリセットがあります。");
  }
  const preset = { id: id || crypto.randomUUID(), name, settings };
  return id ? items.map(item => item.id === id ? preset : item) : [...items, preset];
}

export function createPresetControls(storage, read, apply, valid) {
  const picker = document.querySelector("#preset-picker");
  const open = document.querySelector("#preset-open");
  const dialog = document.querySelector("#preset-dialog");
  const form = document.querySelector("#preset-form");
  const target = document.querySelector("#preset-target");
  const name = document.querySelector("#preset-name");
  const save = document.querySelector("#preset-save");
  const remove = document.querySelector("#preset-delete");
  const confirmation = document.querySelector("#preset-delete-dialog");
  const error = document.querySelector("#preset-error");
  let items = [];
  let busy = false;

  function populate(select, label) {
    select.replaceChildren(new Option(kiriT(label), ""), ...items.map(item => new Option(item.name, item.id)));
  }

  function load(data) {
    items = Array.isArray(data) ? data : [];
    populate(picker, "撮影プリセット");
    picker.options[0].disabled = true;
    picker.disabled = !items.length;
    open.disabled = false;
  }

  function sync(settings) {
    const matches = item => sameSettings({ ...item.settings, fixedElements: item.settings?.fixedElements ?? "hide" }, settings);
    if (!items.some(item => item.id === picker.value && matches(item))) {
      picker.value = items.find(matches)?.id || "";
    }
  }

  function resetEditor() {
    const item = items.find(item => item.id === target.value);
    name.value = item?.name || "";
    remove.hidden = !item;
    save.textContent = kiriT(item ? "上書き保存" : "保存");
    error.hidden = true;
  }

  function warn(message) {
    error.textContent = kiriT(message);
    error.hidden = false;
  }

  async function commit(next) {
    if (busy) return;
    busy = true;
    for (const control of form.elements) control.disabled = true;
    try {
      await storage.set({ capturePresets: next });
      load(next);
      sync(read());
      dialog.close();
    } catch {
      warn("設定を保存できませんでした。");
    } finally {
      busy = false;
      for (const control of form.elements) control.disabled = false;
    }
  }

  picker.addEventListener("change", () => {
    const item = items.find(item => item.id === picker.value);
    if (item) apply(item.settings);
  });
  open.addEventListener("click", () => {
    populate(target, "新規作成");
    resetEditor();
    dialog.showModal();
    name.focus();
  });
  target.addEventListener("change", resetEditor);
  document.querySelector("#preset-cancel").addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!valid()) return warn(document.querySelector("#mask-warning").textContent);
    try {
      void commit(preparePreset(items, target.value, name.value, read()));
    } catch (cause) {
      warn(cause.message);
      name.focus();
    }
  });
  remove.addEventListener("click", () => {
    const item = items.find(item => item.id === target.value);
    if (!item || busy) return;
    document.querySelector("#preset-delete-title").textContent = kiriT("撮影プリセット「$1」を削除しますか？", item.name);
    confirmation.returnValue = "";
    confirmation.addEventListener("close", () => {
      if (confirmation.returnValue === "delete") void commit(items.filter(other => other !== item));
    }, { once: true });
    confirmation.showModal();
  });
  return { load, sync };
}
