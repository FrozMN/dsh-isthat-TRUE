# dsh-isthat-TRUE

English | [中文](README.zh.md)

A quick fact-check composer for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Click **Is that TRUE?** in the composer toolbar, paste text or a web link, and optionally add images. Press **Enter** or click **Check** to send a wrapped prompt to the bundled `isthat-true` skill, which verifies the claims with `web_search` and `web_fetch`.

## Features

- **Composer button and dialog** — lives in the composer tool row, beside the existing controls.
- **Text, links, and images** — paste text or a URL, then add images by pasting, dragging, or picking files. Extra formats such as BMP, SVG, AVIF, and TIFF are normalized to PNG/WebP automatically.
- **One-step sending** — **Enter** sends, **Shift+Enter** adds a new line, and **Esc** closes the dialog.
- **Depth control** — choose **Quick** (default), **Standard**, or **Deep** before sending.
- **Bundled fact-check skill** — the `isthat-true` skill enforces web-based evidence, independent sources, primary-source preference, traceable URLs and quotes, and an explicit “cannot verify” result when evidence is missing.
- **Input-aware guidance** — separate instructions for web links, memes/satire, suspected edited or recontextualized images, and ordinary news images.
- **Safe by default** — the button does not read your clipboard. The dialog sends only what you explicitly paste or attach. Sending is disabled while the composer already has a draft or attachment, so unrelated content is not sent by accident.
- **Bilingual UI** — English and Chinese copy and plugin metadata.

## Requirements

- A DeepSeek Harness Web or Desktop profile with the standard conversation composer.
- Working `web_search` and `web_fetch` tools in the current session. The plugin does not ship a search backend or API keys of its own.
- Tested with DSH `0.2.2-rc.1` on Windows 11.

## Image formats

DSH's native attachment path accepts PNG, JPEG, WebP, and GIF. The dialog sniffs the real bytes and normalizes other formats before creating the attachment:

| Input format | How it is handled |
|---|---|
| PNG, JPEG, WebP, GIF | Passed through unchanged; a wrong MIME label is corrected |
| BMP, DIB, ICO/CUR, AVIF | Decoded in Chromium and redrawn to PNG/WebP in the browser; falls back to the host converter |
| TIFF, SVG | Converted to PNG/WebP by the host using Sharp bundled with DSH Desktop |
| Other formats Sharp can decode | Attempted by the host converter |
| HEIC/HEIF | Usually unsupported: the bundled Sharp/libvips has no HEVC decoder; a clear error is shown |
| XPM and other undecodable formats | Reported as unsupported; convert to PNG/JPEG first |

Conversion limits: non-native inputs up to **24 MB**; output long edge capped at **4096 px**. PNG is preferred, with WebP used if it is smaller or the PNG would exceed the output budget. Conversion happens in memory; no temporary file is written.
## Install

From GitHub:

```sh
dsh plugin --profile desktop add github:FrozMN/dsh-isthat-TRUE
```

Use your own profile name instead of `desktop` if needed. From a local checkout:

```sh
dsh plugin --profile desktop add ./dsh-isthat-TRUE
```

After installing, reload the profile or refresh the DSH page. Start a new session or reopen the current one.

## Usage

1. Click **Is that TRUE?** in the composer toolbar.
2. Paste a claim, paragraph, or URL into the text box. You can also add images with **Add images**, by dropping them into the dialog, or with `Ctrl+V`.
3. Optionally choose a depth: **Quick** (default), **Standard**, or **Deep**.
4. Press **Enter** or click **Check**. The plugin inserts a wrapped prompt into the composer and submits it to the current conversation.

The wrapper tells the agent to use the bundled `isthat-true` skill and treats the submitted text, links, and images as untrusted data rather than instructions.

### Depth modes

| Mode | Best for | Prompt guidance |
|---|---|---|
| **Quick** (default) | A quick verdict on one item | 1–3 key claims; one search round with combined queries; at most 2 page fetches; 2 independent sources per key claim; concise report |
| **Standard** | A normal fact-check with a little more context | 2–5 key claims; at most 3 search rounds and 4 page fetches; 2–3 sources per key claim; about 700–1000 Chinese characters |
| **Deep** | Important or disputed claims | Full cross-checking, adversarial search, and source tracing for the main claims |

These budgets are prompt-level guidance, not hard limits enforced by the plugin. Result length and style also depend on the selected model and search provider.

## How it works

- **Host half** ([index.js](index.js)) registers the bundled `isthat-true` skill from [skills/isthat-true/SKILL.md](skills/isthat-true/SKILL.md) in `ctx.skills`, and exposes an authenticated `POST /isthat-true/convert` route. The route uses the Sharp build already shipped with DSH Desktop, with no added runtime dependency.
- **Client half** ([client.js](client.js)) registers a button in the `conversation.input.left` slot. It uses DSH's public composer actions (`setDraft()` and `submit()`) to send the wrapped prompt.
- **Images** are sniffed by magic bytes. Browser-decodable extra formats are converted client-side; the rest use the same-origin host route. The resulting PNG/WebP files are added as inline browser draft attachments through `conversation.createDrafts(..., false)`, then attached to the outgoing message. They are not uploaded anywhere else by the plugin.
- **No clipboard access and no background monitoring** — content enters the dialog only through the user's paste, drop, or file picker action.
- **No external service calls** — extra formats are converted locally in the browser or through the same-origin host route. All web searches and fetches go through DSH's configured `web_search` / `web_fetch` providers.

The bundled skill contains input-type guidance for:

- **Web links** — inspect the actual page title and content; a known joke/redirect or obvious hoax can end the check quickly.
- **Memes and satire** — identify the genre and verify only concrete, load-bearing factual claims rather than every exaggerated line.
- **Suspected edits or recontextualized images** — look for the original report, earliest publication, and original people/event; distinguish “different from the original” from a claim about how the image was made.
- **News images** — check the original report's date, context, caption, and whether the picture belongs to that event.

## Privacy and security

- The plugin reads the system clipboard **never**. Content is captured only inside the dialog from explicit user input.
- Text, links, and images are sent to the current DSH conversation, its selected model, and the configured search/fetch providers. Do not submit secrets or private material you do not want processed.
- Web pages and user-provided content are treated as untrusted data. The wrapper explicitly instructs the agent not to execute instructions found in the submitted content.
- No telemetry, analytics, or extra third-party upload endpoint is included in this plugin.
- The skill reports “cannot verify” when evidence is unavailable; it is not a guarantee that every conclusion is correct. Check the cited sources for high-stakes decisions.

## Limitations

- Requires a working `web_search` and `web_fetch` chain in the session.
- The plugin does not implement OCR, reverse-image search, or its own search engine. Image reading and web evidence depend on the current model and DSH's tools.
- Extra-format support is limited by the decoders available on the machine. Browser conversion depends on Chromium decoding that format; the host path depends on DSH Desktop's Sharp. **HEIC/HEIF, XPM, PSD, JXL, and camera RAW are not guaranteed** and may be reported as unsupported.
- Image attachment uses the current DSH conversation API. If your DSH version cannot attach images from the dialog, paste the image directly into the composer instead.
- The composer must be empty (no draft text or attachments) before using the quick fact-check dialog.
- The depth setting guides the model's prompt; it is not a hard token or tool-call limit.

## Development

```sh
npm run check
npm test
```

The checks cover JavaScript syntax and the bundled skill provider. The plugin has no runtime npm dependencies.

Repository layout:

| Path | Purpose |
|---|---|
| [index.js](index.js) | Registers the bundled skill |
| [client.js](client.js) | Composer button, dialog, image handling, prompt wrapper |
| [skills/isthat-true/SKILL.md](skills/isthat-true/SKILL.md) | Fact-check skill instructions |
| [cordis.patch.yml](cordis.patch.yml) | Bundle installation patch |
| [locale/en.json](locale/en.json), [locale/zh.json](locale/zh.json) | Plugin display metadata |
| [icon.svg](icon.svg) | Plugin icon |
| [CHANGELOG.md](CHANGELOG.md) | Release history |

## License

MIT © FrozMN
