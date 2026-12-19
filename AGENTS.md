# Pi Web 开发笔记

## 快速开始

```bash
npm run dev   # 默认端口 30241
```

类型检查：`node_modules/.bin/tsc --noEmit` · 代码检查：`npm run lint` · 测试：`npm test`

**开发期间绝不要运行 `next build`**：它会污染 `.next/` 并破坏 `npm run dev`。

### 开发服务器排障

- 先运行 `lsof -nP -iTCP:30241 -sTCP:LISTEN`，复用健康的 Pi Web 进程。换端口再起一个 `next dev` 不是办法：两个进程会争抢 `.next/dev/lock`。
- 只出现在浏览器里的 `Module ... factory is not available` 浮层，一般是该标签页的 Turbopack/HMR 图过期，不是服务器或源码坏了。先在浏览器里强制刷新，再对比服务器日志与直接 HTTP/API 请求。
- 只有全新页面仍复现且服务器侧检查也失败时才重启：优雅停掉那个确切的 dev 进程，把 `.next` 移到 `mktemp -d` 备份，再用 `npm run dev` 启动。
- 不要退回 `next dev --webpack`：dev 图可能因 `undici` 导入（如 `node:console`）失败。开发使用 Turbopack。
- `next dev` 可能在 `AGENTS.md` 末尾追加自动生成的 `BEGIN:nextjs-agent-rules` 块。这是工具输出：检查 `git status`，不要把它带进无关提交。

### Windows / 本机环境注意

- 仓库根为 `D:\AI\PI\pi-web`，是 `LQFHUB/pi-web`（`agegr/pi-web` 的 fork）。上游约每周发一版，改动尽量小、集中在新文件与少量钩子，便于 rebase。
- **本机 30141 端口常被全局安装的旧版 `@agegr/pi-web` 占用**，不是本仓库源码；本 fork 的默认端口已改为 `30241`（`npm run dev` / `pi-web` 默认）。验证本仓库改动时可用 `.\node_modules\.bin\next.cmd dev -H 127.0.0.1 -p 30143`，或直接用默认的 `30241`。停端口：`Get-NetTCPConnection -LocalPort 30143 -State Listen | % { Stop-Process -Id $_.OwningProcess -Force }`。
- 本机 `core.autocrlf=true` 会使部分 `indexOf("...\n...")` 类测试与 symlink/目录联接权限测试失败，这是 Windows 基线噪声；用定向测试验证改动（见下）。
- 提交时本机 Git 没有全局 `user.name`/`user.email`，需要临时 `git -c user.name=... -c user.email=... commit`（不要写进仓库配置）。

---

## 原则

- **`demo/` 已冻结**：GitHub Pages 的 demo 保留着自己 2026 年 11 月的 UI 副本，不再与应用同步。改动 `components/`、`hooks/`、`lib/` 时不需要动 `demo/`；除非任务本身针对这个 demo。
- **`site/` 是首页**：静态 HTML/CSS/JS，加上 `site/scene/` 里自带小构建的 Three.js 场景。`.github/workflows/site-pages.yml` 构建场景并把页面发布在 Pages 根目录、demo 发布在 `demo/` 下。它的下载链接必须和 release 工作流附带的 zip 一致（`site/site.test.mjs`）。
- **产品边界**：围绕 pi 的轻量 Web 包装，不是 IDE 也不是独立平台。新增功能前先看 [CONTRIBUTING.md](CONTRIBUTING.md) 里的 out-of-scope 列表。
- **扩展兼容**：为 pi CLI 写的扩展在这里必须行为一致。显示问题在 Web 客户端修；绝不给扩展 API（`ctx.ui.*` 选项、`extension_ui_request`）加 pi-web 专属选项或字段。唯一例外是 web card 通过 pi 事件总线发的两条 `pi-web/v1/*` 消息，CLI 会忽略（[ADR 0008](docs/adr/0008-web-plugins.md)）；服务端给自家页面在事件上加的字段（`webCard`）属于显示层，不是扩展 API。pi 的 TUI（`node_modules/@earendil-works/pi-tui`）是理解扩展诉求语义的参考。
- **修 Bug**：从根因、第一性原理与成熟实践出发修复，不要盖症状。
- **UI 文案**：避免多余的次级标签与说明，让布局自己解释。

由检查而非文字约束的事项：旧 Safari（`app/build-targets.test.mjs`、`eslint.config.mjs` 里的 lookbehind 规则）、锁定的 pi 包（`lib/pi-packages.test.mjs`）、状态色对比度（`app/status-color-contrast.test.mjs`），以及本笔记里点名的路径（`lib/agent-docs.test.mjs`）。

---

## 主题笔记

设计决策与陷阱放在 `docs/agents/`，每个领域一篇。改到某领域文件前先读对应笔记；新笔记加到该领域的文件里，不要写到这里。

- [sessions.md](docs/agents/sessions.md)：AgentSession 生命周期、`!` 命令、fork 与分支、会话文件读写、SSE 重连与运行态、历史缓存、Debug 面板。文件：`lib/rpc-manager.ts`、`lib/agent-session-wrapper.ts`、`lib/extension-ui-host.ts`、`lib/extension-frame.ts`、`lib/rpc-session-lifecycle.ts`、`lib/startup-issues.ts`、`lib/session-reader.ts`、`lib/session-fork*.ts`、`lib/session-file-write.ts`、`lib/session-delete.ts`、`lib/normalize.ts`、`lib/types.ts`、`lib/image-content.ts`、`lib/idle-message-read.ts`、`lib/session-view-cache.ts`、`lib/session-view-prefetch.ts`、`lib/highlight-queue.ts`、`hooks/useAgentSession.ts`、`hooks/useExtensionUi.ts`、`hooks/useSessionEventStream.ts`、`app/api/agent/**`、`app/api/sessions/**`、`components/BranchNavigator.tsx`、`lib/debug-*.ts`、`lib/chat-toolbar-feed.ts`、`lib/agent-events.ts`、`app/debug-panel.css`、`app/session-info.css`、`lib/stream-client.ts`、`lib/page-stream-registry.ts`、`lib/page-debug.ts`、`lib/file-watch-registry.ts`、`components/DebugPanel.tsx`、`components/debug-panel-state.ts`。
- [chat-transcript.md](docs/agents/chat-transcript.md)：聊天记录的渲染（消息、工具卡及其 SSE 事件、Markdown、代码、数学公式、图表、提示、流式、回合分组、行性能）与输入框的聚焦和自动增高。文件：`components/MessageView.tsx`、`lib/message-display.ts`、`lib/message-keys.ts`、`lib/patch.ts`、`components/FileViewer.tsx`（diff）、`lib/file-viewer-source.ts`、`components/MarkdownBody.tsx`、`lib/markdown.ts`、`lib/markdown-blocks.ts`、`lib/streaming-message.ts`、`hooks/useStreamingSelector.ts`、`hooks/useSkipOffscreenRows.ts`、`lib/turn-duration.ts`、`lib/tool-clock.ts`、`lib/tool-fields.ts`、`components/MermaidBlock.tsx`、`components/SvgBlock.tsx`、`lib/prism-languages.ts`、`lib/prism-language-table.ts`、`hooks/usePrismLanguages.ts`、`components/CodemodeToolView.tsx`、`components/ExpandableBlock.tsx`、`components/ExtensionStatusBar.tsx`、`components/ExtensionWidgets.tsx`、`components/CustomUiKeyInput.tsx`、`hooks/useTerminalColumns.ts`、`lib/extension-ui-theme.ts`、`components/AnsiText.tsx`、`lib/transcript-notices*.ts`、`lib/notice-queue.ts`、`hooks/useNoticeQueue.ts`、`components/TranscriptNotices.tsx`、`app/api/notices/**`、`lib/draft-store.ts`、`components/ChatWindow.tsx`、`lib/chat-lazy-load.ts`、`lib/chat-drop.ts`、`hooks/useTranscriptScroll.ts`、`components/ChatInput.tsx`、`lib/composer-*.ts`、`hooks/useTokenMenu.ts`、`lib/file-fuzzy.ts`、`lib/at-path.ts`、`hooks/useDebouncedQuery.ts`。
- [session-sidebar.md](docs/agents/session-sidebar.md)：会话侧栏（项目分组、置顶、归档、行、工具栏与布局）、会话搜索、新会话栏、`#` 会话提及、已消失的会话或文件夹。文件：`lib/session-tree.ts`、`lib/session-ui-state*.ts`、`lib/unread-markers.ts`、`hooks/useDropReadMarks.ts`、`lib/user-attention.ts`、`lib/sidebar-prefs.ts`、`lib/sidebar-actions.ts`、`lib/forget-requested-cwd.ts`、`lib/panel-tab-order.ts`、`lib/sidebar-menus.ts`、`lib/sidebar-open.ts`、`lib/session-links.ts`、`lib/session-search*.ts`、`lib/session-reference*.ts`、`lib/session-markdown.ts`、`lib/session-fuzzy.ts`、`lib/session-drag.ts`、`components/SessionReferenceBlock.tsx`、`components/open-session-context.ts`、`lib/favicon-badge.ts`、`lib/new-session-context.ts`、`lib/initial-navigation.ts`、`lib/tab-session.ts`、`hooks/useSessionUiState.ts`、`hooks/useSessionCatalog.ts`、`hooks/useWorktreeListing.ts`、`hooks/useCustomProjectPath.ts`、`hooks/useSidebarMotion.ts`、`hooks/useGroupDrag.ts`、`hooks/useFilesPlacement.ts`、`hooks/useResizablePanel.ts`、`components/SessionSidebar.tsx`、`components/PiWebTitle.tsx`、`components/SessionTree.tsx`、`components/SidebarMenu.tsx`、`components/SidebarToast.tsx`、`components/SidebarIcons.tsx`、`components/ProjectWorktreePicker.tsx`、`components/NewSessionContextBar.tsx`、`components/WorktreeCreateForm.tsx`、`components/AppShell.tsx` 里的 `handleNewSession` / `handleSelectSession` 以及新会话栏的处理函数。
- [tools.md](docs/agents/tools.md)：工具预设与 Chat only、精确系统提示词、工具暴露、codemode / tool-search / mcp 内置、只读 MCP 策略、Code mode 与 PowerShell 开关。文件：`lib/tool-presets.ts`、`lib/tool-preset-preference.ts`、`lib/chat-only.ts`、`lib/exact-system-prompt.ts`、`lib/builtin-extensions.ts`、`lib/mcp-read-only-policy.ts`、`lib/codemode-settings.ts`、`lib/powershell-settings.ts`、`lib/global-settings-file.ts`、`app/api/agent/new/route.ts`、`app/api/tools/settings/route.ts`、`lib/rpc-manager.ts` 与 `lib/agent-session-wrapper.ts` 里的工具选择、`app/system-panels.css`。
- [mcp-runtime.md](docs/agents/mcp-runtime.md)：每会话的 MCP 宿主与输入框里的 `/mcp`。文件：`lib/mcp-host.ts`、`lib/mcp-transport.ts`、`lib/mcp-status.ts`、`lib/mcp-command.ts`、`lib/mcp-config-key.ts`、`lib/rpc-manager.ts`、`lib/agent-session-wrapper.ts` 与 `lib/builtin-extensions.ts` 里的 MCP 接线、`hooks/useAgentSession.ts` 里的 `/mcp` 处理。
- [mcp-settings.md](docs/agents/mcp-settings.md)：设置 › MCP：不执行任何东西的读取、掩码、行状态与提示、Code mode 选择、信任、每次 `mcp.json` 写入与撤销。文件：`app/api/mcp/route.ts`、`app/api/project-trust/route.ts`、`lib/mcp-config-read.ts`、`lib/mcp-config-file.ts`、`lib/mcp-override.ts`、`lib/mcp-undo.ts`、`lib/mcp-secrets.ts`、`lib/mcp-server-display.ts`、`lib/mcp-json-error.ts`、`lib/project-trust.ts`、`lib/regular-file.ts`、`lib/stacked-dialog.ts`、`lib/settings-navigation.ts`、`components/McpConfig.tsx`、`components/mcp-config-helpers.ts`、`components/ProjectTrustDialog.tsx`、`components/SettingsPanel.tsx`。
- [mcp-test-sign-in.md](docs/agents/mcp-test-sign-in.md)：设置 › MCP 的测试与 OAuth 登录/登出。文件：`app/api/mcp/test/**`、`app/api/mcp/sign-in/**`、`lib/mcp-test.ts`、`lib/mcp-entry-request.ts`、`lib/mcp-status.ts`、`lib/mcp-sign-in.ts`、`lib/mcp-sign-out.ts`、`components/McpSignIn.tsx`、`components/mcp-sign-in-helpers.ts`、`components/OAuthPastePanel.tsx`。
- [mcp-add.md](docs/agents/mcp-add.md)：设置 › MCP 添加面板与粘贴导入器。文件：`lib/mcp-add.ts`、`lib/mcp-import*.ts`、`lib/shell-words.ts`、`lib/project-trust.ts` 里的新文件夹信任、`components/McpAddServer.tsx`、`components/mcp-add-helpers.ts`、`app/api/mcp/route.ts` 的 `add` 动作。
- [models.md](docs/agents/models.md)：默认模型与推理级别、首次运行的服务商列表与登录后的默认值、服务商目录与凭证、`enabledModels`、models.json 编辑器。文件：`hooks/useSessionModels.ts`、`app/api/models/**`、`app/api/models-config/**`、`app/api/auth/**`、`lib/model-runtime.ts`、`lib/default-preferences.ts`、`lib/model-scope.ts`、`lib/enabled-models*.ts`、`lib/model-context.ts`、`lib/model-image-limits.ts`、`lib/model-provider-check.ts`、`lib/model-catalog-refresh.ts`、`lib/deferred-provider-models.ts`、`lib/provider-listing*.ts`、`components/ModelsConfig.tsx`、`components/EnabledModelsSection.tsx`、`lib/provider-default-model.ts`、`lib/model-onboarding.ts`、`components/ModelOnboarding.tsx`、`components/GetStarted.tsx`、`components/ModelContextWindow.tsx`、`components/ModelSelector.tsx`、`components/SelectorRow.tsx`。
- [files-and-access.md](docs/agents/files-and-access.md)：`/api/files` 白名单（安全边界）、worktree 与项目分组、文件树、新建文件夹/重命名/移动/删除、原地文本编辑（ADR 0009）、上传与聊天拖放、文件预览、Web 密码限流。文件：`app/api/files/**`、`app/api/cwd/**`、`app/api/worktrees/**`、`app/api/file-index/**`、`app/api/web-auth/**`、`app/api/default-cwd/**`、`app/api/starter-project/**`、`lib/default-cwd*.ts`、`lib/starter-project.ts`、`components/GetStarted.tsx`、`proxy.ts`、`lib/path-security.ts`、`lib/file-access.ts`、`lib/linked-directory.ts`、`lib/session-file-references*.ts`、`lib/path-listing.ts`、`lib/file-tree-visibility.ts`、`lib/file-tree-expansion.ts`、`lib/file-upload-client.ts`、`lib/file-manage.ts`、`lib/file-manage-client.ts`、`lib/text-edit*.ts`、`lib/text-editor.ts`、`lib/file-drafts.ts`、`components/FileTextEditor.tsx`、`lib/file-version.ts`、`lib/file-languages.ts`、`lib/file-viewer-source.ts`、`lib/chat-drop.ts`、`lib/html-sandbox-polyfill.ts`、`lib/worktree.ts`、`hooks/useWorktreeListing.ts`、`hooks/useCustomProjectPath.ts`、`lib/paths.ts`、`lib/auth-throttle.ts`、`components/ProjectWorktreePicker.tsx`、`components/NewSessionContextBar.tsx`、`components/FileExplorer.tsx`、`hooks/useFileWatch.ts`、`lib/html-preview.ts`、`lib/html-preview-sandbox.ts`、`lib/html-preview-pick.ts`、`lib/html-preview-pick-client.ts`、`app/api/html-preview/**`、`lib/file-stream-response.ts`、`lib/delimited-table.ts`、`components/DelimitedTable.tsx`、`components/FileViewer.tsx` 的表格分支、`hooks/useDragDrop.ts`、`components/DirectoryPicker.tsx`。
- [settings-ui.md](docs/agents/settings-ui.md)：通用设置、插件与技能路由、侧栏分组开关、共享的 `SettingsUi` 区块。文件：`app/api/plugins/**`、`app/api/skills/**`、`app/api/queue-modes/**`、`lib/skills-service.ts`、`components/SettingsUi.tsx`、`components/settings-ui-helpers.ts`、`components/SkillsConfig.tsx`、`components/PluginsConfig.tsx`、`hooks/useFilesPlacement.ts`、`lib/settings-draft.ts`；新增设置区块或添加面板前也先读。
- [side-sessions.md](docs/agents/side-sessions.md)：侧聊（ADR 0007）：fork 副本、工具白名单、隐藏的边界消息、共享标签页、用量。文件：`lib/side-session.ts`、`lib/session-fork.ts`、`lib/session-family.ts`、`lib/session-delete.ts`、`lib/session-reader.ts`、`lib/rpc-manager.ts` 与 `lib/agent-session-wrapper.ts` 的侧聊处理、`app/api/sessions/[id]/fork/route.ts`、`app/api/sessions/stats/route.ts`、`components/SessionChatPanel.tsx`、`components/TabBar.tsx`、`components/AgentSessionPanel.tsx`、`components/ChatInput.tsx`、`components/QuoteSelectionPopover.tsx`、`hooks/useAgentSession.ts`、`lib/side-chat-client.ts`、`components/AppShell.tsx` 的侧聊处理。
- [subagents.md](docs/agents/subagents.md)：内置子代理设置、profile、运行状态、完成通知、子代理标签页、Agents 条。文件：`lib/subagent*.ts`、`app/api/subagents/**`、`components/AgentsConfig.tsx`、`components/agents-config-helpers.ts`、`components/SessionChatPanel.tsx`、`components/AgentMiniStrip.tsx`、`lib/agent-strip-lock.ts`、`components/LockToggle.tsx`。
- [web-plugins.md](docs/agents/web-plugins.md)：扩展工具与命令的 web card（ADR 0008）：会话事件总线上的注册与认领、card 根与模块、沙箱 frame、回退、命令 card 的位置及其右面板标签。文件：`lib/web-plugins.ts`、`lib/web-card-shell.ts`、`app/api/web-plugins/**`、`components/WebCardFrame.tsx`、`components/PluginToolCard.tsx`、`components/PluginUiCard.tsx`、`components/LongLivedUiTab.tsx`、`lib/long-lived-ui-feed.ts`、`components/web-card-context.ts`、`hooks/useWebCards.ts`、`examples/pi-ask-user/**`、`examples/pi-tic-tac-toe/**`、`lib/rpc-manager.ts` 与 `lib/extension-ui-host.ts` 的 web card 部分、`hooks/useAgentSession.ts`、`hooks/useExtensionUi.ts`、`components/ChatWindow.tsx`（悬浮面板、标签页 feed）与 `components/AppShell.tsx`（`extension:` 标签页），以及 `components/MessageView.tsx` 里的 `ToolCallBlock`。
- [client-platform.md](docs/agents/client-platform.md)：全局快捷键、悬停与打开动效、移动端键盘与视口、双指缩放后的页面平移、地址栏里的侧栏开关状态及关闭态停止做的事、侧栏隐藏时顶栏的会话标题、终端（shell、按键、粘贴、主题、字号）、完成提示音、启动器。文件：`hooks/useKeyboardShortcuts.ts`、`hooks/useViewportHeight.ts`、`lib/composer-paste.ts`、`hooks/useAudio.ts`、`lib/done-chime.ts`、`app/globals.css` 的 Motion 区块、`hooks/useTheme.ts` 的 `applyDomTheme()`、`lib/terminal-manager.ts` 的 `terminalShell()`、`components/TerminalExtraKeys.tsx`、`lib/terminal-extra-keys.ts`、`lib/terminal-touch-paste.ts`、`lib/terminal-theme.ts`、`hooks/useTerminalTheme.ts`、`hooks/useChatAppearance.ts` 的 `terminalFontSize()`、键盘打开的 CSS、`bin/browser-opener.js`、`bin/pi-web.js` 里的浏览器打开、`bin/process-lifecycle.js`、`lib/server-process.ts`。

---

## 本 fork 的视觉改造（Spatial 主题）

本仓库 `ui-refresh` 分支在 upstream v0.23.0 上叠加了 macOS / Arc 风格的「连续烟雾表面 + 液态磨砂」视觉层，尽量只加新文件与少量 class/属性钩子，便于随上游 rebase。

### 新增样式文件（`app/layout.tsx` 末尾引入，顺序在既有 CSS 之后）

- `app/design-tokens.css`：`html[data-theme="light"]`（Pearl Mist）与 `html[data-theme="dark"]`（Obsidian Smoke）覆盖完整色板与 `--sp-*` 令牌（`--sp-shell-image` 四层拉伸椭圆极光 + 偏心 conic 薄纱、`--sp-glass-edge`、侧栏/面板/顶栏/输入岛/弹窗/语法色/CTA 等）；`html.dark` 给其余暗色主题补暗色玻璃边；`html[data-theme="contrast-light"]` / `contrast-dark` 还原 100% 实色、关掉极光/颗粒/毛玻璃；`zenburn` 提高各层不透明度；其余主题通过 `color-mix` 从 `--accent`/`--success` 推导。
- `app/design-overrides.css`：整窗连续烟雾底板 + 颗粒、侧栏/右面板半透明薄纱 + 发丝线、顶栏与右面板 tab 条磨砂、悬浮输入岛（测量 `--chat-bottom-height` 作底部留白）、消息气泡/思考块/工具卡沉降槽、设置弹窗玻璃、Prism `.token.*` 语法色（仅 light/dark）、渐变 CTA、`@supports not` 回退、`prefers-reduced-motion` 关闭位移。

### 组件钩子（最小改动）

- `components/AppShell.tsx`：`app-shell`、`app-center`、`app-top-bar-wrap`、`app-top-bar`、`right-panel-tabs`。
- `components/ChatWindow.tsx`：`data-chat-state="messages|empty"`、`chat-bottom-area`（悬浮底栏，ResizeObserver 写 `--chat-bottom-height`）、prompt anchor spacer 计算扣除滚动容器 `padding-bottom`（否则发送后用户消息会被顶到顶栏后面）。
- `components/ChatInput.tsx`：composer 行 `data-composer-box` / `data-compact` / `data-bash` / `data-streaming-queue`；发送键 `chat-send-button` + `data-ready`。
- `components/MessageView.tsx`：`message-user-bubble`（+ `data-editing`）、`thinking-block`、`tool-card`。
- `components/ChatMinimap.tsx`：根节点 `zIndex: 30`，位于悬浮输入岛（z 25）之上。
- `components/ModelSelector.tsx`：下拉浮层 `createPortal` 到 `document.body`（含浮层内 Esc 关闭）。

### 最终回答可读性层（`app/readability-overrides.css`）

在 `app/layout.tsx` 末尾、`design-overrides.css` 之后引入，作用域限定 `[data-message-role="assistant"] [data-message-text] .markdown-body`（不污染用户气泡、工具卡、压缩摘要、扩展对话框）：标题层级与 h2 底线、正文/列表节拍、行内代码去框降噪、blockquote callout、代码块/表格接入 `--sp-slot-bg`/`--sp-slot-border` 与 10px 圆角、表格横向滚动条线索与桌面/手机单元格最大宽度、`details/summary` 卡片、过程区展开导轨与 sticky 头圆角底、`.assistant-message-footer` 默认 0.36 透明度悬停/聚焦恢复；`contrast-*` 主题还原实色并去阴影。`MessageView.tsx` 只给底部统计行加了 `className="assistant-message-footer"`。

L1 协同配置在本机 `~/.pi/agent/`（不进仓库）：精简输出规范 `AGENTS.md`、`extensions/web-readability.ts`（`message_end` 把反引号内的 `path/File:42` 转可点链接并修 `</summary>` 缺空行，用 `PI_WEB_LAUNCHER_IPC` 仅在 pi-web 生效）。改后 `/reload` 或新开会话生效。

### 视觉层硬约束（测试/兼容）

- browserslist 支持 chrome/edge/firefox 111、safari 16.2（`app/build-targets.test.mjs`）：**禁止裸 CSS 嵌套、`oklch()`、`light-dark()`、`@property`**；每个 `backdrop-filter` 必须带 `-webkit-` 前缀与 `@supports not` 回退。
- **`backdrop-filter` 元素会成为 `position: fixed` 后代的包含块与层叠上下文**：顶栏、右面板 tab 条、设置弹窗的模糊必须放在 `::before` 伪元素上，否则其中的固定定位下拉（Agents/系统/工具面板）会错位并被聊天区盖住。
- 不改 `lib/theme.ts` 的 13 个主题 ID 与顺序；`--chat-content-max-width` / `--chat-content-font-size` 由 JS 内联写入，不要用 CSS `:root` 覆盖；`--row-height` 与 `lib/session-tree.ts` 的 `ROW_SIZES` 双重耦合。
- 多层 `background` 的非末层必须是 `<image>`（如 `linear-gradient(color, color)`），纯 `<color>` 变量展开会让整条声明失效（contrast/zenburn 主题曾因此丢背景）。
- WCAG AA：`--danger`/`--warning`/`--success`、三级文本、accent、语法色对 `--bg`/`--bg-panel`/`--tool-bg` ≥ 4.5:1；由 `app/status-color-contrast.test.mjs` 守卫（目前只扫 `globals.css` 顶层 hex/rgb 令牌，改色板时同步检查）。
- 既有测试对源码字符串有约束：`ChatWindow.column-align.test.mjs` 要求 `className="chat-content ` 前缀；`ChatWindow.notices.test.mjs` 匹配聊天行 className 原文；`MessageView.paper-style.test.mjs` 要求内联 `border:1px solid var(--user-border, ...)` 等字符串保持；`MobilePwaLayout.test.mjs` 双向检查 `.mcp-*` 类。改这些组件时保留原 class/style 字符串，只追加新钩子。
- demo 静态画廊草稿（未跟踪，不进正式提交）原在 public 下的 style-demos 目录，曾用零依赖 `serve.mjs` 跑在 30142；`package.json` 的 `files` 包含 `public`，发布前务必排除。

### 常用定向验证

```bash
node_modules/.bin/tsc --noEmit
npm run lint
node --test app/build-targets.test.mjs app/status-color-contrast.test.mjs lib/agent-docs.test.mjs lib/chat-lazy-load.test.mjs components/ChatWindow.column-align.test.mjs components/ChatWindow.notices.test.mjs components/MessageView.paper-style.test.mjs components/MobilePwaLayout.test.mjs components/ModelSelector.test.mjs components/ChatMinimap.test.mjs
```

Playwright 可用（`node_modules/playwright`），无头 Chrome 在 `C:/Program Files/Google/Chrome/Application/chrome.exe`；本机可用字体为 Segoe UI Variable / Noto Sans SC / Noto Sans Mono / Consolas，无 Inter / JetBrains Mono / Geist。

---

## 推送到 GitHub

- 远程：`origin` = `https://github.com/LQFHUB/pi-web.git`；当前工作分支 `ui-refresh` 跟踪 `origin/ui-refresh`。`main` 保持与上游 `agegr/pi-web` 对齐，只 fast-forward 上游，不直接在上面堆改动。
- 需要跟上游同步时加 `upstream` 远程：`git remote add upstream https://github.com/agegr/pi-web.git && git fetch upstream`，把 `ui-refresh` rebase 到 `upstream/main` 后再推（用 `--force-with-lease` 只覆盖自己的分支）。
- 推送分支：`git push -u origin ui-refresh`。
- **认证**：本机没有 `gh` CLI，Git 的 `credential.helper=manager` 在无交互环境会走设备码登录并失败（`fatal: could not read Username`）。GitHub 凭证在知识库 `Z:\Obsidian\note1\OneNote\AI\knowledge-base\autu.md` 的「### GitHub」一节（`GITHUB_TOKEN`，LQFHUB 账号）。**不要把 token 写进仓库、命令行参数或输出**；用临时 `GIT_ASKPASS` 脚本从环境变量传递，用完立即删除：

  ```bash
  TOKEN=$(node -e 'const fs=require("fs");const t=fs.readFileSync("Z:/Obsidian/note1/OneNote/AI/knowledge-base/autu.md","utf8").split(/\r?\n/).find(l=>/GITHUB_TOKEN/.test(l))||"";const m=t.match(/ghp_[A-Za-z0-9_]+/);process.stdout.write(m?m[0]:"")')
  ASKPASS=$(mktemp)
  printf '#!/bin/sh\ncase "$1" in\n  *Username*) echo x-access-token ;;\n  *Password*) echo "$GITHUB_TOKEN" ;;\nesac\n' > "$ASKPASS"
  chmod 700 "$ASKPASS"
  GIT_ASKPASS="$ASKPASS" GITHUB_TOKEN="$TOKEN" GIT_TERMINAL_PROMPT=0 \
    git -c credential.helper= push -u origin ui-refresh
  rm -f "$ASKPASS"
  ```

- 不要用 `git push --tags`：本地可能带有从贡献者 fork 抓来的标签，`--tags` 会把它们推到 origin（上游文档记录过误推 `v0.10.5`）。需要推标签时按名字推 `git push origin v<version>`。
- 本机 Git 无全局 `user.name`/`user.email`，提交时临时指定：`git -c user.name="LQFHUB" -c user.email="<邮箱>" commit -m "..."`（不写进仓库配置）。

## 打包并推送到 npm

上游的正式发布流程见 `docs/release.md`：`npm run release`（即 `npm version patch -m "Release v%s"`，提交并打 `v<version>` 标签）→ `git push origin main v<version>` → GitHub Actions 的 `publish.yml` 用 npm Trusted Publishing（OIDC，无需 token）发布 `@agegr/pi-web`，同时构建 GHCR 镜像并触发 macOS/Windows 应用构建。**该 Trusted Publisher 绑定的是 `agegr/pi-web` 仓库与 `@agegr/pi-web` 包，fork 不能直接沿用**；`publish.yml` 也只在推送 `v*` 标签时触发。

本 fork 手动发布到 npm 时：

1. **先确定包名与版本**：本 fork 已改为 `"name": "@npm-liqingfeng/pi-web"`（`bin/pi-web-update.js` 从 `package.json` 读包名，不再硬编码上游包名）；版本仍跟随上游。发布到 npm 前确认版本号未被占用。版本查询：`npm view <包名> version --registry=https://registry.npmjs.org/`（E404 表示从未发布过；已发布的版本号不可复用）。
2. **停掉 dev 服务器并构建**：`next build` 会重写 `.next/`，不能在 `next dev` 使用同一份 `.next/` 时运行。先停 30241/30143 的 dev 进程，再 `npm run build`（即 `next build --webpack`）。
3. **确认打包内容**：`package.json` 的 `files` 已包含 `bin`、`.next`（排除 cache/dev/trace/types/js.map）、`public`、`next.config.ts`、`package.json`。因为 `.next` 在 `.gitignore` 中，若发现 tarball 里缺 `.next`，需要加一个覆盖用的 `.npmignore`（至少写 `next-env.d.ts`、`.git`、`.gitignore`）。发布前删掉或排除未跟踪的 demo 草稿（public 下的 style-demos 目录），避免混进包。用 `npm pack --dry-run` 检查清单（应含 `.next/server`、`.next/static`、`bin/pi-web.js` 等）。
4. **不要设置 `serverExternalPackages`**：`next.config.ts` 里不能放 `@earendil-works/*` 到 `serverExternalPackages`，否则 Turbopack 会编译成带 hash 的引用，其他机器找不到模块。
5. **认证与发布**：npm token 在知识库 `autu.md` 的「### npm（发布 @npm-liqingfeng/dsh-* 等包）」一节（`NPM_TOKEN`，publish 权限 + bypass 2FA；知识库里标注的旧 token 已失效/无 bypass 2FA，勿用）。只对 `@npm-liqingfeng` 等对应 scope 有效。用临时 userconfig 传递，不写入仓库或全局 `.npmrc`：

   ```bash
   NPMRC=$(mktemp)
   printf '//registry.npmjs.org/:_authToken=%s\n' "$NPM_TOKEN" > "$NPMRC"
   NPM_CONFIG_USERCONFIG="$NPMRC" NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ \
     npm publish --registry=https://registry.npmjs.org/ --access public
   rm -f "$NPMRC"
   ```

   必须显式指定官方 registry（本机默认可能是 npmmirror，镜像有延迟；`NPM_CONFIG_REGISTRY` 需大写才压过环境变量）。`--access public` 对 scoped 包必需。
6. **发布后验证**：`npm view <包名> version --registry=https://registry.npmjs.org/` 与 `npm view <包名> dist-tags --registry=https://registry.npmjs.org/`（registry 传播可能要几分钟，期间 E404 不等于失败，不要重复发布）；需要时用临时目录 `npm pack <包名>` 或 `npx --registry=https://registry.npmjs.org/ <包名>` 验证可安装。
7. **提交版本变更**：`git add package.json package-lock.json`（若有）→ `git commit -m "chore: release v<version>"` → 推送分支。

知识库参考：`归档/🤖 AI/PI/pi-web-打包发布.md`（旧 fork 的 `@npm-liqingfeng/pi-web` 打包记录，默认端口 13030、`npm version patch --no-git-tag-version && npm run build && npm publish --access public` 的流程与踩坑，可对照但以本仓库当前 `package.json` 为准）。

---

## 其他

- 知识库笔记《pi-web 可读性改造方案》记录了长回答可读性方案（L0 内置设置、L1 排版规范 + `/research` 模板 + `message_end` 扩展、L2 样式降噪），其中样式部分可直接在 fork 源码中实现，尚未落盘。
- 未跟踪目录 `.idea/` 是 IDE 配置，不要提交。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
