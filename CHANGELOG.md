# Changelog

All notable changes to this project are documented here.

## 0.2.0 — 2026-12-20

### Added

- Built-in image-format adaptation for the fact-check dialog.
- Browser-side conversion using Chromium's image decoders and canvas for BMP/DIB, ICO/CUR, and AVIF, with a host fallback.
- Host-side conversion route (`POST /isthat-true/convert`, authenticated) using the Sharp build already shipped with DSH Desktop. Converts TIFF, SVG, AVIF, and other formats Sharp can decode to PNG/WebP.
- Format sniffing by magic bytes, including mislabeled files; native PNG/JPEG/WebP/GIF files pass through unchanged.
- Conversions cap the long edge at 4096px, input at 24 MB, and switch to WebP when PNG output would be too large.
- The send button is disabled while images are converting; closing the dialog cancels pending conversions without attaching them.
- Inline “converting” state and clear errors for HEIC/HEIF, unsupported formats, missing Sharp, or oversized images.

## 0.1.1 — 2026-12-17

### Fixed

- Dark-theme contrast: the active depth option and the primary **Check** button now use theme foreground/background tokens, so their labels stay readable instead of white-on-white.
- The dialog uses the raised surface token instead of the mid-gray overlay token, with stronger borders and clearer trigger/input surfaces in dark mode.
- Primary button hover and active depth states use the theme's button-primary tokens for consistent light and dark palettes.

## 0.1.0 — 2026-12-17

Initial release.

### Added

- Composer-toolbar **Is that TRUE?** button and quick fact-check dialog.
- Text and web-link input; image input via paste, drag-and-drop, or file picker (PNG / JPEG / WebP / GIF).
- Enter to send, Shift+Enter for a new line, Esc to close.
- Depth selector: **Quick** (default), **Standard**, **Deep**.
- Bundled `isthat-true` fact-check skill: web evidence via `web_search` / `web_fetch`, source cross-checking, primary-source preference, traceable URLs and quotes, and explicit “cannot verify” results.
- Input-specific guidance for web links, memes/satire, suspected edits or recontextualized images, and news images.
- Prompt-level quick-mode budget to keep routine fact checks concise.
- English and Chinese interface copy, plugin metadata, and documentation.
- Inline image attachment through DSH's current conversation input API.
- Guard against sending while the composer already has a draft or attachments; no system clipboard access.
