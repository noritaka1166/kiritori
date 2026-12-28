import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const readJson = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const manifest = readJson("manifest.json");
const messages = locale => readJson(`_locales/${locale}/messages.json`);
const reference = messages(manifest.default_locale);

test("manifest message references exist", () => {
  for (const [, key] of JSON.stringify(manifest).matchAll(/__MSG_(\w+?)__/g)) {
    assert.ok(Object.hasOwn(reference, key), key);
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
