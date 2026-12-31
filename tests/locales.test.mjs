import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const readJson = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const manifest = readJson("manifest.json");
const messages = locale => readJson(`_locales/${locale}/messages.json`);
const reference = messages(manifest.default_locale);

test("manifest message references exist", () => {
  for (const [, key] of JSON.stringify(manifest).matchAll(/__MSG_(\w+?)__/g)) {
    assert.ok(Object.hasOwn(reference, key), key);
  }
});

test("v0.4.0 update highlights are localized in every supported language", () => {
  const html = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
  const source = readFileSync(new URL("../i18n.js", import.meta.url), "utf8");
  const updates = html.match(/<div id="updates" hidden>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(updates);
  const items = [...updates.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]);
  const keys = ["new_040_fixed", "new_040_element", "new_040_annotations"];
  assert.equal(items.length, keys.length);
  for (const lang of ["ja", "en", "zh_CN", "zh_TW"]) {
    const catalog = messages(lang);
    const context = vm.createContext({ chrome: { i18n: { getMessage: key => catalog[key]?.message || "" } } });
    vm.runInContext(source, context);
    for (const [index, item] of items.entries()) {
      assert.ok(catalog[keys[index]]?.message, `${lang}: ${keys[index]}`);
      assert.equal(context.kiriT(item), catalog[keys[index]].message, `${lang}: ${item}`);
    }
  }
});

function placeholders(entry) {
  assert.equal(typeof entry.message, "string");
  return (entry.message.match(/\$\d+|\$\w+\$/g) ?? []).sort();
}

for (const dir of readdirSync(new URL("../_locales/", import.meta.url), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  test(`${dir.name} matches default message keys and placeholders`, () => {
    const catalog = messages(dir.name);
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(reference).sort());
    for (const key of Object.keys(reference)) {
      assert.deepEqual(placeholders(catalog[key]), placeholders(reference[key]), key);
    }
  });
}
