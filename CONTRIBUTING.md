# Contributing to KiriTori

English and Japanese are welcome. 質問・報告・プルリクエストは日本語でも歓迎します。

## Choose a channel

- [Q&A](https://github.com/noritaka1166/kiritori/discussions/categories/q-a) for help using the extension.
- [Ideas](https://github.com/noritaka1166/kiritori/discussions/categories/ideas) to discuss possible changes.
- [Issues](https://github.com/noritaka1166/kiritori/issues/new/choose) for reproducible bugs and concrete feature requests. Search existing reports first.
- [Private security reports](SECURITY.md) for vulnerabilities or suspected data exposure.

## Run locally

1. Fork the repository, clone your fork and create a branch from `main`.
2. Use Chrome 116 or later, Node.js 24 and Python 3.12 to match CI's development tools. No npm install is needed.
3. Open `chrome://extensions`, enable **Developer mode**, select **Load unpacked** and choose the repository root containing `manifest.json`.
4. After editing, reload KiriTori on the extensions page and refresh the test page. Use a page with fictional data for captures.

## Verify changes

From the repository root, run the same checks and packaging step as CI:

```sh
python3 scripts/release.py
```

This checks JavaScript syntax, runs the Node tests and verifies the ZIP in `dist/`. To run just one test file, for example:

```sh
node --test tests/locales.test.mjs
```

- Add regression tests under `tests/*.test.mjs` for changed behavior.
- For UI text, check `i18n.js` and update the message catalogs in `_locales/en`, `ja`, `zh_CN` and `zh_TW`. Keep keys and substitution markers consistent.
- Test the affected workflow in Chrome. For capture changes, inspect the saved output as well as the preview. For masking changes, check that sensitive sample text is hidden in the exported file.

## Submit a pull request

Target `main` and describe the problem, the change and how you tested it. Explain new permissions or changes to local data handling against the [privacy policy](PRIVACY.md). Use sanitized examples and leave generated files in `dist/` out of the commit.

For user-visible changes, add a short entry under **Unreleased** in the [changelog](CHANGELOG.md). Maintainers can follow the [release guide (Japanese)](docs/release.md) to publish a build.
