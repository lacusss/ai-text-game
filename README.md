# AI Text Adventure · AI 文游

**👉 Play / 立即游玩: https://lacusss.github.io/ai-text-game/**

[English](#english) · [中文](#中文)

---

## English

**Bring your own AI. Write your own story.**

AI Text Adventure is a game screen for text adventures and role-play, built for any AI you choose. You give it a world and rules; the AI plays the world and every character; you act by clicking options or typing whatever you want. Instead of a plain chat window, you get clickable choices, a status panel (time, weather, location, stats, characters) and tools that keep the AI on track.

Free, open source, no sign-up, no server. Everything runs in your browser.

### Features

- **Any OpenAI-compatible API**: presets for OpenRouter, DeepSeek, OpenAI, Google Gemini, SiliconFlow and local Ollama, or any custom endpoint. A demo mode lets you look around without a key.
- **Your own setting**: paste or import your world and story instructions (txt / md / json, including common character cards and world books). Three examples are built in.
- **No rigid format**: the app detects options and status in the AI's replies (numbered lists, "Time: …", "[Status]" blocks, JSON, …) and shows them as buttons and panels. If it can't, the reply is shown as plain story. An optional helper template asks the AI to format nicely.
- **Reply preferences**: length, how much time may pass per turn, narration style, point of view and number of options, reminded to the AI every turn.
- **Rulebook**:
  - **Core rules** are sent every turn with the highest priority.
  - Long settings are split into keyword entries, and only the relevant ones are sent each turn.
  - Out-of-range or negative values are flagged automatically.
  - An optional "check rules" button asks the AI to review a reply, and "rewrite following the rules" fixes it.
- **Memory**: an automatic "story so far", a character list, your own notes, and the current status are included in every request.
- **Game tools**:
  - undo, answer again, branch from any turn, continue
  - quick actions
  - stop and keep partial text
  - retry on errors
- **Saves**: multiple saves in your browser; export / import save files; export the story as text.
- **Comfort**: token usage and estimated cost; font size, line spacing, dark / sepia / light themes; works on phones; English / Chinese interface.
- **Install it like an app**: add it to your phone home screen or install it on your computer; it opens full screen from its own icon and works offline (talking to the AI needs internet). After the first visit it opens instantly from the copy on your device, even where GitHub is slow or blocked; updates download in the background.

### Privacy

- Saves and API keys stay in your browser (keys are forgotten when you close the page unless you choose to remember them).
- Your setting and story are sent only to the AI provider you connect.
- There is no server of ours in between.

### Run it yourself

It is a static site: `index.html`, `style.css` and a few `.js` files. Serve the folder with any static web server (or fork the repo and turn on GitHub Pages).

### Feedback

Open an issue on GitHub.

### License

[MIT](LICENSE)

---

## 中文

**连接你自己的 AI，写下属于你的故事。**

AI 文游是一个专门为文字冒险、跑团、角色扮演设计的游戏界面，可以接入你选的任何 AI。你给它世界观和规则，AI 负责扮演整个世界和所有人物，你可以点选项，也可以自由输入行动。它不是普通的聊天框：有可以点击的选项、状态面板（时间、天气、地点、数值、人物），还有帮 AI 不跑偏的工具。

免费、开源、不用注册、没有服务器，全部在浏览器里运行。

### 功能

- **支持任何 OpenAI 兼容接口**：内置 OpenRouter、DeepSeek、OpenAI、Google Gemini、硅基流动、本地 Ollama，也可以填自定义地址。另有不用 Key 的演示模式。
- **用你自己的设定**：粘贴或导入世界观和剧情指令（txt / md / json，常见的角色卡、世界书也能读）。内置 3 个示例。
- **不强制固定格式**：自动从 AI 回复里识别选项和状态（编号列表、「时间：…」、【状态】块、JSON 等），变成按钮和面板；认不出来就当普通剧情显示。可选的「界面辅助模板」会请 AI 写得更规整。
- **回复偏好**：回复长度、每回合时间跨度、叙述风格、人称、选项数量，每回合都会提醒 AI。
- **规则书**：
  - **基本准则**每回合都发给 AI，优先级最高。
  - 设定很长时自动切成词条，每回合只按关键词发送相关部分。
  - 数值超上限、变负数会自动标出。
  - 可以点「按准则检查」让 AI 复查这一回合，再一键「按准则重写」。
- **记忆**：自动整理的前情提要、人物列表、你的备忘和当前状态，每回合都会带上。
- **游戏工具**：
  - 撤回、重新回答、从任意回合分支、继续
  - 快捷行动
  - 停止并保留已生成的内容
  - 出错后重试
- **存档**：多个存档保存在浏览器里；存档可以导出、导入；故事可以导出成文本。
- **阅读体验**：显示用了多少 tokens、估算花费；字号、行距、深色 / 护眼 / 浅色主题；手机也能用；中英文界面。
- **像 App 一样安装**：可以添加到手机主屏幕，或安装到电脑上，从自己的图标打开、全屏显示，没网也能打开（和 AI 对话需要联网）。第一次打开后，以后直接用手机里存的版本秒开，访问不了 GitHub 也没关系；新版本会在后台自动下载。

### 隐私

- 存档和 API Key 只保存在你的浏览器里（Key 默认关掉网页就忘记，除非你选择记住）。
- 你的设定和剧情只会发给你自己连接的 AI 服务商。
- 中间没有我们的服务器。

### 自己运行

这是纯静态网站：`index.html`、`style.css` 和几个 `.js` 文件。用任何静态网页服务器打开这个文件夹即可（或者 fork 这个仓库，打开 GitHub Pages）。

### 反馈

在 GitHub 上提 Issue。

### 开源协议

[MIT](LICENSE)
