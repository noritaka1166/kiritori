import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function releaseNotes(markdown, version) {
  const sections = markdown.split(/^##[ \t]+/m).slice(1);
  const matches = sections.filter(section => section.startsWith(`[${version}]`));
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ## [${version}] in CHANGELOG.md, found ${matches.length}`);
  }
  const body = matches[0].split("\n").slice(1).join("\n").trim();
  if (!body) throw new Error(`Empty release notes for ${version} in CHANGELOG.md`);
  return body;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
  console.log(releaseNotes(changelog, version));
}
