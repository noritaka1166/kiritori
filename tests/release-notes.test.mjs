import assert from "node:assert/strict";
import test from "node:test";
import { releaseNotes } from "../scripts/release-notes.mjs";

const changelog = `# History

## [Unreleased]
- Future

## [0.3.20](url)
- Later

## [0.3.2](url) — 2026-12-28

### Improvements

- **Retake** settings

## [0.3.1]
- Previous`;

test("extracts only the exact release and preserves Markdown", () => {
  assert.equal(releaseNotes(changelog, "0.3.2"), "### Improvements\n\n- **Retake** settings");
  assert.equal(releaseNotes(changelog, "0.3.1"), "- Previous");
});

test("rejects missing, duplicate and empty release sections", () => {
  assert.throws(() => releaseNotes(changelog, "0.3.0"), /found 0/);
  assert.throws(() => releaseNotes(changelog + "\n## [0.3.2]", "0.3.2"), /found 2/);
  assert.throws(() => releaseNotes("## [0.3.2]\n \n## [0.3.1]\n- Previous", "0.3.2"), /Empty/);
});
