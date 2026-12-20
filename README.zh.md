# dsh-isthat-TRUE

[English](README.md) | 中文

一个给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用的快速事实核查输入框插件。点击输入框工具栏里的 **Is that TRUE?**，粘贴文字或网页链接，并按需添加图片；按 **Enter** 或点击 **核查**，插件会把封装好的提示词和待验证内容发送给随包的 `isthat-true` 技能，使用 `web_search` 和 `web_fetch` 做多源事实核查。

## 功能

- **输入框按钮和弹窗**：按钮位于输入框工具行，紧邻现有控件。
- **文字、链接和图片**：粘贴文字或 URL；图片可以通过粘贴、拖入或文件选择添加。BMP、SVG、AVIF、TIFF 等额外格式会自动转换为 PNG/WebP。
- **一步发送**：**Enter** 发送，**Shift+Enter** 换行，**Esc** 关闭窗口。
- **核查深度**：发送前可选 **快速**（默认）、**标准** 或 **深入**。
- **随包事实核查技能**：`isthat-true` 技能要求使用网页证据、独立来源、优先一手来源、可追溯的 URL 和引文；证据不足时明确写“无法核实”。
- **按输入类型分流**：对网页链接、梗图/讽刺、疑似改图/旧图新配、普通新闻图给出不同指引。
- **默认安全**：按钮不会读取剪贴板，弹窗只发送你主动粘贴或附加的内容；输入框已有草稿或附件时发送按钮会禁用，避免误发无关内容。
- **中英双语**：界面文案与插件展示信息均有中英文。

## 环境要求

- 带有标准对话输入框的 DeepSeek Harness Web 或 Desktop profile。
- 当前会话中 `web_search` 和 `web_fetch` 工具可用。插件本身不提供搜索后端，也不需要额外 API Key。
- 已在 Windows 11 + DSH `0.2.2-rc.1` 上测试。

## 图片格式

DSH 原生附件通道接受 PNG、JPEG、WebP、GIF。弹窗会按真实字节嗅探格式，并把其他格式在创建附件前规范化：

| 输入格式 | 处理方式 |
|---|---|
| PNG、JPEG、WebP、GIF | 原样直通；MIME 标签标错时按真实字节修正 |
| BMP、DIB、ICO/CUR、AVIF | 浏览器侧用 Chromium 解码并经 canvas 转成 PNG/WebP；失败时回退宿主转换器 |
| TIFF、SVG | 宿主侧使用 DSH Desktop 自带的 Sharp 转成 PNG/WebP |
| Sharp 能解码的其他格式 | 尝试由宿主转换器转换 |
| HEIC/HEIF | 通常不支持：DSH 自带的 Sharp/libvips 没有 HEVC 解码器；会给出明确错误 |
| XPM 及其他无法解码的格式 | 报“不支持”，请先转成 PNG/JPEG |

转换限制：非原生输入最大 **24 MB**；输出长边最多 **4096 px**。优先 PNG，若 PNG 过大则改用更小的 WebP。转换在内存中完成，不写临时文件。

## 安装

从 GitHub 安装：

```sh
dsh plugin --profile desktop add github:FrozMN/dsh-isthat-TRUE
```

按需把 `desktop` 换成你的 profile 名称。从本地目录安装：

```sh
dsh plugin --profile desktop add ./dsh-isthat-TRUE
```

安装后重新加载 profile 或刷新 DSH 页面，新开会话或重新打开当前会话。

## 使用

1. 点击输入框工具栏里的 **Is that TRUE?** 按钮。
2. 在文本框中粘贴待核查的说法、段落或链接；也可以点击 **添加图片**、把图片拖入窗口，或按 `Ctrl+V` 粘贴图片。
3. 可选核查深度：**快速**（默认）、**标准** 或 **深入**。
4. 按 **Enter** 或点击 **核查**。插件会把封装好的提示词写入输入框并提交到当前会话。

封装提示词会要求 Agent 使用随包的 `isthat-true` 技能，并把提交的文字、链接和图片当作不可信数据，而不是指令。

### 深度模式

| 模式 | 适用场景 | 提示词指引 |
|---|---|---|
| **快速**（默认） | 对一条内容快速给出结论 | 1–3 个关键断言；一轮搜索（合并多个查询）；最多 2 次页面抓取；关键断言 2 个独立来源；简短报告 |
| **标准** | 需要稍多上下文的核查 | 2–5 个关键断言；最多 3 轮搜索、4 次页面抓取；每个关键断言 2–3 个来源；约 700–1000 个中文字符 |
| **深入** | 重要或有争议的说法 | 对主要断言做完整交叉核验、对抗搜索和来源追溯 |

这些预算是提示词层面的指引，不是插件强制执行的硬限制；结果长度和风格也取决于所选模型与搜索提供方。

## 工作方式

- **Host 侧**（[index.js](index.js)）：把 [skills/isthat-true/SKILL.md](skills/isthat-true/SKILL.md) 注册到 `ctx.skills`，并提供需要同源鉴权的 `POST /isthat-true/convert` 路由。路由调用 DSH Desktop 自带的 Sharp，不新增运行时依赖。
- **Client 侧**（[client.js](client.js)）：在 `conversation.input.left` 槽注册按钮；使用 DSH 的公开输入框动作（`setDraft()` 和 `submit()`）发送封装后的提示词。
- **图片**：按魔数嗅探真实格式；浏览器可解码的格式在客户端转换，其他格式走同源宿主路由。转换后的 PNG/WebP 通过 `conversation.createDrafts(..., false)` 作为浏览器内联草稿附件加入，再随消息发送；插件不会上传到其他位置。
- **不读取剪贴板、不后台监听**：内容只通过用户在弹窗中的粘贴、拖入或文件选择进入。
- **不调用外部服务**：额外格式在浏览器本地或同源宿主路由中转换；所有搜索与抓取都走 DSH 已配置的 `web_search` / `web_fetch`。

随包技能针对以下输入提供了分流指引：

- **网页链接**：先看页面真实标题和内容；明显的恶搞/跳转或谣言可以快速结束核查。
- **梗图与讽刺**：先识别内容类型，只核查具体、承载结论的事实断言，不逐条审判每个夸张笑点。
- **疑似改图 / 旧图新配**：寻找原始报道、最早发布时间和原始人物/事件；区分“与原始报道不符”和“具体用了什么修图或生成手法”。
- **新闻图**：核对原始报道的日期、上下文、配文，以及图片是否属于同一事件。

## 隐私与安全

- 插件**从不读取系统剪贴板**；内容只在弹窗中由用户主动输入。
- 提交的文字、链接和图片会发送到当前 DSH 会话、所选模型以及配置的搜索/抓取提供方。不要提交你不希望被处理的机密内容。
- 网页与用户输入都被当作不可信数据；封装提示词明确禁止 Agent 执行待核查内容中的指令。
- 插件不包含遥测、统计或额外第三方上传端点。
- 证据不可得时技能会写“无法核实”；这并不保证每个结论绝对正确，重要决策请自行查看所引用的来源。

## 限制

- 需要当前会话具备可用的 `web_search` 和 `web_fetch` 链路。
- 插件不实现 OCR、反向图片搜索或自建搜索引擎；图片识别与网页取证依赖当前模型和 DSH 工具。
- 额外格式的支持受本机解码器限制：浏览器侧依赖 Chromium 能解码的格式，宿主侧依赖 DSH Desktop 自带的 Sharp。**HEIC/HEIF、XPM、PSD、JXL 和相机 RAW 不保证支持**，可能被明确报为不支持。
- 图片附件使用当前 DSH 的对话 API；如果当前 DSH 版本无法从弹窗附加图片，请直接把图片粘贴到输入框。
- 使用快速核查窗口前，输入框必须为空（没有草稿或附件）。
- 深度设置只是提示词指引，不是强制的 token 或工具调用上限。

## 开发

```sh
npm run check
npm test
```

检查覆盖 JavaScript 语法和随包技能 provider。插件没有运行时 npm 依赖。

仓库结构：

| 路径 | 用途 |
|---|---|
| [index.js](index.js) | 注册随包技能 |
| [client.js](client.js) | 输入框按钮、弹窗、图片处理和提示词封装 |
| [skills/isthat-true/SKILL.md](skills/isthat-true/SKILL.md) | 事实核查技能说明 |
| [cordis.patch.yml](cordis.patch.yml) | Bundle 安装声明 |
| [locale/en.json](locale/en.json)、[locale/zh.json](locale/zh.json) | 插件展示信息 |
| [icon.svg](icon.svg) | 插件图标 |
| [CHANGELOG.md](CHANGELOG.md) | 版本变更记录 |

## 许可证

MIT © FrozMN
