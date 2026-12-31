# KiriTori changelog

This log covers tagged GitHub releases starting with v0.3.0. Dates use UTC.

## [Unreleased](https://github.com/noritaka1166/kiritori/compare/v0.4.0...HEAD)

## [0.4.0](https://github.com/noritaka1166/kiritori/releases/tag/v0.4.0) — 2026-12-31

- Choose whether fixed and sticky elements are hidden or shown on the first screen of a full-page capture, including full-page pagination captures.
- Select and confirm page elements before capturing, with parent navigation and visible element details.
- Improve annotation editing: select shapes by their interiors, cycle through overlapping annotations with Alt-click (Option-click on Mac), and move, resize or delete mosaic, redaction and marker areas. Adjust mosaic grain after placement.
- Support multiline text annotations with Shift+Enter, including editing, drafts and export. Clarify annotation settings and keyboard shortcuts.
- Fix region selection overlays appearing in captured images and prevent a released drag from changing the selection during pointer movement.
- Fix full-page captures on quirks-mode pages that could leave the area below the first screen blank.
- Reduce routine draft-save notifications while continuing to report save failures. Improve automatic masking when phone numbers overlap other detected patterns.
- Add end-to-end capture and editor tests to CI, including checks of saved images.

## [0.3.2](https://github.com/noritaka1166/kiritori/releases/tag/v0.3.2) — 2026-12-28

- **Retake** now returns to the original tab so you can review or change capture settings before taking another screenshot.
- Improved validation of custom masking patterns containing character classes and escaped characters.
- Added localized screenshots and operation demos to the installation guides.
- Added pull request checks, translation tests and CodeQL analysis. Tagged builds now publish the tested extension ZIP and its SHA-256 checksum to GitHub Releases.

## [0.3.1](https://github.com/noritaka1166/kiritori/releases/tag/v0.3.1) — 2026-12-19

- Updated the extension description in all four languages to cover element capture, annotation, masking and local export.
- Added a packaging check that verifies the ZIP contains the expected `manifest.json` at its root.
- Added the MIT license.

## [0.3.0](https://github.com/noritaka1166/kiritori/releases/tag/v0.3.0) — 2026-12-16

First tagged GitHub release. Highlights available in this version:

- Capture visible areas, selected regions, page elements, scrollable areas and multiple pages.
- Mask personal information, hide unwanted elements and annotate captures.
- Save editing drafts, copy images to the clipboard and export images or PDFs locally.
- Configure capture presets, site-specific settings, keyboard shortcuts and light or dark themes.
