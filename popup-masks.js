import { maskLabels, maskSettings, hasMaskTargets, patternError } from "./mask-settings.js";

export function createMaskControls(onChange, refresh) {
  const panel = document.querySelector("#mask-options");
  const list = document.querySelector("#mask-list");
  const editor = document.querySelector("#mask-editor");
  const name = document.querySelector("#mask-name");
  const source = document.querySelector("#mask-source");
  const error = document.querySelector("#mask-error");
  const save = document.querySelector("#mask-save");
  let settings = maskSettings();
  let editing = null;

  function resetEditor() {
    editing = null;
    editor.open = false;
    name.value = source.value = error.textContent = "";
    save.textContent = kiriT("追加");
  }

  function button(label, action) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = kiriT(label);
    node.addEventListener("click", action);
    return node;
  }

  function row(title, checked, change) {
    const item = document.createElement("div");
    const label = document.createElement("label");
    label.className = "toggle";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", () => {
      change(input.checked);
      onChange();
    });
    label.append(input, title);
    item.append(label);
    list.append(item);
    return item;
  }

  function render() {
    list.replaceChildren();
    for (const [key, title] of Object.entries(maskLabels)) {
      row(kiriT(title), settings.types.includes(key), checked => {
        settings.types = settings.types.filter(type => type !== key);
        if (checked) settings.types.push(key);
      });
    }
    for (const rule of settings.rules) {
      const item = row(rule.name, rule.enabled, checked => { rule.enabled = checked; });
      item.title = rule.source;
      item.append(button("編集", () => {
        editing = rule;
        editor.open = true;
        name.value = rule.name;
        source.value = rule.source;
        error.textContent = "";
        save.textContent = kiriT("更新");
        name.focus();
      }), button("削除", () => {
        if (editing === rule) resetEditor();
        settings.rules = settings.rules.filter(other => other !== rule);
        render();
        onChange();
      }));
    }
  }

  save.addEventListener("click", () => {
    const title = name.value.trim();
    if (!title || settings.rules.some(rule => rule !== editing && rule.name === title)) {
      error.textContent = kiriT("重複しない対象名を入力してください。");
      name.focus();
      return;
    }
    const issue = patternError(source.value);
    if (issue) {
      error.textContent = kiriT(issue);
      source.focus();
      return;
    }
    const values = { name: title, source: source.value };
    if (editing) Object.assign(editing, values);
    else settings.rules.push({ ...values, enabled: true });
    resetEditor();
    render();
    onChange();
  });
  document.querySelector("#mask-cancel").addEventListener("click", () => { resetEditor(); refresh(); });
  editor.addEventListener("input", () => { error.textContent = ""; refresh(); });

  render();
  return {
    load(value) { settings = maskSettings(value); resetEditor(); render(); },
    value() { return maskSettings(settings); },
    show(enabled) { panel.hidden = !enabled; },
    valid() {
      const warning = document.querySelector("#mask-warning");
      const pending = (name.value || source.value) &&
        (!editing || name.value !== editing.name || source.value !== editing.source);
      let message = "";
      if (!hasMaskTargets(settings)) message = "マスキング対象を選択してください。";
      else if (pending) message = "ルールを保存するか、キャンセルしてください。";
      warning.textContent = kiriT(message);
      warning.hidden = !message;
      return !message;
    }
  };
}
