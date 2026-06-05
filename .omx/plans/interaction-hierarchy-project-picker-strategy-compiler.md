# 交互层次重构方案：主窗口为策略编译台，详情页抽成子窗口

## 0. 修正后的目标

根据最新方向，窗口层级调整为：

1. **主窗口 = 策略编译台**：这是产品的核心操作面。用户打开项目后，主窗口应直接用于整理策略、选择策略、生成执行 brief。
2. **子窗口 = 策略详情页**：详情页不是主工作台，而是从编译台打开的辅助阅读窗口，用于展开某个策略的证据、链路、运行细节和历史。
3. **项目选择 = 独立启动窗口**：保留当前 `project-picker`，但重构为更轻、更实用的项目选择板块。
4. **整体风格 = 精简实用**：主窗口优先服务“选策略 / 编译策略 / 生成任务”，详情和诊断都降级为辅助窗口或二级入口。

本方案替换上一版“主窗口为详情页、编译台为子窗口”的方向。

## 1. 当前代码依据

- 当前 `Page` 已包含 `compiler`、`overview`、`details` 等主窗口页面：`ui/src/App.tsx:20`。
- 当前选择项目后会 `setPage("compiler")`，这与修正后的目标一致，应保留：`ui/src/App.tsx:410-415`。
- 当前主窗口侧边栏把 `Strategy Compiler` 放在 PROJECT 第一项：`ui/src/App.tsx:756-759`。方向正确，但导航层级过重，需要精简。
- 当前顶部 tab 也以 `Strategy Compiler` 为主 tab：`ui/src/App.tsx:787-792`。方向正确，但应把 `Details` 从主 tab 移为“打开详情窗口”。
- 当前主内容 `page === "compiler"` 渲染 `StrategyCompilerPage`：`ui/src/App.tsx:814-815`。这是主窗口主页面，应强化而不是抽走。
- 当前 `StrategyCompilerPage` 已包含策略整理、策略选择、生成交付说明、推荐策略：`ui/src/components/StrategyCompilerPage.tsx:110-190`。
- 当前 `OverviewPage` 有详情页骨架：Desire / Pain / Feedback / Strategy / Evidence chain / Workspace：`ui/src/components/OverviewPage.tsx:70-153`。它适合作为详情子窗口的基础。
- 当前已有独立项目选择窗口 `project-picker`：`src-tauri/tauri.conf.json:27-37`，React 入口也按 window label 渲染 `ProjectPickerWindow`：`ui/src/main.tsx:14-19`。
- 当前 `ProjectPickerWindow` 内容偏 setup wizard，包含最近项目、浏览文件夹、手动路径、AI 目标、系统检查等：`ui/src/components/ProjectPickerWindow.tsx:133-242`，应瘦身。

## 2. 目标信息架构

### 2.1 窗口层级

| 窗口 | Label | 角色 | 默认出现时机 | 主要动作 |
| --- | --- | --- | --- | --- |
| 项目选择 | `project-picker` | 启动器 / 切换工作区 | 无项目、切换项目 | 打开最近项目、选择文件夹、可选填写目标 |
| 策略编译台主窗口 | `main` | 核心操作台 | 项目选择完成后 | 整理策略、选择策略、生成执行 brief、打开详情 |
| 策略详情子窗口 | `strategy-details` | 辅助阅读/证据窗口 | 点击某个策略详情 | 查看证据、链路、运行细节、历史 |

### 2.2 主窗口核心结构

主窗口不再承担完整详情阅读，而聚焦“策略编译”：

- 顶部：当前项目、引擎状态、刷新/重新整理、设置。
- 主体：推荐策略、候选策略列表、选择状态、生成 brief。
- 侧边或底部：当前选中策略的极简摘要：标题、优先级、状态、证据数量。
- 主操作：
  - `开始整理 / 重新整理`
  - `生成执行说明`
  - `打开详情`（打开子窗口）

### 2.3 详情子窗口结构

详情页从主窗口抽出，成为辅助窗口：

- 标题：策略名称 + 当前项目。
- 第一屏：策略摘要、目标、当前 Pain、为什么现在做。
- 证据区：Evidence refs 列表，来源、claim、weight。
- 链路区：Desire → Pain → Feedback → Strategy。
- 运行区：RunDetails / Workflow / Terminal / History 的入口或摘要。
- 操作区：反馈按钮、重新整理、生成 brief（可选；建议第一版只读 + 打开主窗口）。

## 3. 交互方案

### 3.1 启动 / 项目选择

保持当前启动模式：

1. App 启动后显示 `project-picker`。
2. 用户选择项目。
3. 主窗口显示，默认进入 `StrategyCompilerPage`。
4. 后台执行 `autoInitProject` / `refreshStrategies`。
5. 若已有策略，主窗口直接展示推荐策略和候选列表；若无策略，主 CTA 是 `开始整理`。

### 3.2 主窗口策略编译台

保留 `StrategyCompilerPage` 作为主页面，但简化层级：

- 保留：当前工作区、产品方向、策略列表、推荐策略、生成交付说明。
- 强化：选中策略后的“生成 brief”和“打开详情”动作。
- 删除/降级：主窗口中的完整详情链接、复杂导航、Overview Details 主 tab。
- 详情按钮行为：打开 `strategy-details` 子窗口，不再 `setPage("details")` 或 `setPage("overview")`。

建议主窗口按钮分级：

1. Primary：`生成执行说明` 或在无策略时 `开始整理`。
2. Secondary：`打开详情`。
3. Utility：`重新整理`、`设置`。

### 3.3 详情页子窗口

新增 `strategy-details` window。

打开方式：

- 策略卡片内：`详情`
- 推荐策略侧栏：`打开详情`
- 快捷键建议：`Ctrl/Cmd + Enter` 展开当前选中策略详情

数据同步建议：

- 主窗口维护当前 `selectedStrategy`。
- 打开详情时写入 localStorage：
  - `oh-my-product.currentProjectContext`
  - `oh-my-product.currentStrategyId`
- 同时 `emitTo("strategy-details", "strategy-details-context", payload)`。
- 详情窗口监听 context；若没收到事件，则从 localStorage 恢复并通过 IPC 拉取数据。

详情窗口刷新规则：

- 主窗口切换策略后，如果详情窗口已打开，发送 `strategy-selected` 事件。
- 详情窗口只展示当前 strategy id 的详情；不要自己改变主窗口选中策略，除非用户在详情中点击“设为当前策略”。

### 3.4 项目选择板块重构

项目选择仍是独立窗口，但更像快速启动器：

```text
┌────────────────────────────────────┐
│ 选择项目                            │
│ 打开最近项目，或选择一个本地文件夹。   │
├────────────────────────────────────┤
│ 最近项目                            │
│  oh-my-product       ...\oh-my...  │
│  another-project     D:\work\...   │
│                                    │
│ [选择文件夹...]                     │
│ 当前选择：C:\...\project           │
│                                    │
│ ▸ 可选：本次产品目标                 │
├────────────────────────────────────┤
│ 诊断        [打开项目]               │
└────────────────────────────────────┘
```

精简规则：

- 最近项目从卡片网格改为紧凑列表。
- AI goal 默认折叠，只保留“本次产品目标（可选）”。
- System Check 默认不展示，点击“诊断”才展开。
- 手动路径不做大段说明；路径输入与“选择文件夹”合并成一个区域。

## 4. 视觉与风格原则

基于 `ui-ux-pro-max` 查询结果：

- **Pattern**：Minimal Single Column / 单任务聚焦。
- **Style**：Micro-interactions，保留 150-300ms hover/focus/状态反馈。
- **Typography**：Inter 或系统 sans，减少字体混用。
- **Colors**：浅色实用桌面风格；主色 teal/blue，执行 CTA 可少量 orange。
- **避免**：复杂 onboarding、过慢动画、emoji icon、hover scale 造成布局位移。

落地规则：

1. 主窗口一屏优先回答：当前推荐什么策略？下一步怎么生成？
2. 详情只在用户主动打开时出现，不挤占主窗口。
3. 证据、链路、历史用列表/表格，不做装饰性大卡片。
4. 保持 640x480 Tauri 最小窗口可用。



## 4A. 仅项目选择参考 IDE Welcome / Open Recent

本轮“参考 IDE UI 设计”的范围只限定在 `ProjectPickerWindow`：项目选择窗口应像 IDE 启动页 / Welcome Screen / Open Recent，而不是让主窗口或详情页整体 IDE 化。

### 4A.1 项目选择目标形态

```text
┌──────────────────────────────────────────────┐
│ oh-my-product                                │
│ Open a product workspace                     │
├────────────────────┬─────────────────────────┤
│ Recent Workspaces   │ Actions                 │
│ project A           │ [Open Folder...]         │
│ project B           │ [Paste Path]             │
│ project C           │ Optional goal disclosure │
├────────────────────┴─────────────────────────┤
│ Diagnostics                         Open      │
└──────────────────────────────────────────────┘
```

### 4A.2 项目选择设计规则

- 最近项目用紧凑列表，不用大卡片网格。
- 左侧优先展示最近打开的 workspace：项目名、路径、最近使用状态。
- 右侧只放快捷动作：`Open Folder...`、路径输入/粘贴、可选目标折叠。
- “本次产品目标”默认折叠，不做大面积 AI goal 说明。
- “系统诊断”放在 footer 或次级按钮，点击后展开，不占默认首屏。
- 常规路径两步内完成：选择最近项目/选择文件夹 → 打开项目。
- 视觉上参考 IDE Welcome：白底、低对比边框、列表密度高、少阴影、少圆角、无营销 hero。

### 4A.3 不适用范围

- 不把主窗口改成 IDE workbench。
- 不把策略列表强行改成文件树/Explorer。
- 不把详情子窗口改成 IDE Inspector。
- 不新增 Activity Bar / Bottom Panel 作为本轮要求。

## 5. 实施步骤

### Step 1：明确主窗口为编译台

文件：`ui/src/App.tsx`

- 保留选择项目后的 `setPage("compiler")`。
- 保留 `StrategyCompilerPage` 为主窗口默认页面。
- 删除或降级顶部 `Details` tab，改为按钮触发 `openStrategyDetailsWindow()`。
- 侧边栏缩减为：
  - Strategy Compiler
  - Run / Workflow（可选）
  - Memory / History（可选）
  - Diagnostics / Settings（底部）
- 不再把 `Overview Details` 作为主窗口一级入口。

### Step 2：新增详情子窗口

文件：`src-tauri/tauri.conf.json`、`ui/src/main.tsx`、`ui/src/App.tsx`

- 新增窗口 label：`strategy-details`，建议默认 `visible: false` 或动态创建。
- 在 `main.tsx` 中判断 label：
  - `project-picker` → `ProjectPickerWindow`
  - `strategy-details` → 新 `StrategyDetailsWindow`
  - 其他 → `App`
- 在 `App.tsx` 新增 `openStrategyDetailsWindow(strategyId?)`。
- 主窗口关闭时销毁 `project-picker` 和 `strategy-details`。

### Step 3：抽出详情窗口组件

文件：新增 `ui/src/components/StrategyDetailsWindow.tsx`，改造 `OverviewPage.tsx`

- 第一版可复用 `OverviewPage` 数据结构，但作为 window root 使用。
- 更名建议：`OverviewPage` → `StrategyDetailsPage`，避免“overview”误导。
- 详情窗口接收 project context 和 strategy id，然后拉取/展示：
  - current strategy
  - current pain
  - evidence refs
  - run details link/summary

### Step 4：强化 StrategyCompilerPage 主操作

文件：`ui/src/components/StrategyCompilerPage.tsx`

- 策略卡片增加 `详情` 按钮。
- 推荐策略侧栏的 `打开详情 →` 改为打开详情子窗口。
- `onOpenDetails` 从 `setPage("details")` 改为 `openStrategyDetailsWindow`。
- 主窗口内只保留策略摘要，不展开完整 evidence chain。

### Step 5：项目选择窗口瘦身

文件：`ui/src/components/ProjectPickerWindow.tsx`、`ui/src/index.css`

- 最近项目改为 compact list。
- AI goal、system check 默认折叠。
- 减少 setup 文案，保留“打开项目”的最短路径。
- Footer 简化为：`诊断` + `打开项目`。

### Step 6：样式局部化

文件：`ui/src/index.css`

- 为详情子窗口加 root class，例如 `.strategy-details-window`。
- 为项目选择加 `.project-picker-window`。
- 避免继续堆全局 responsive override。
- 对主窗口编译台只做必要的密度调整。



## 6. 验收标准

### 功能验收

- 选择项目后，主窗口默认是策略编译台。
- 主窗口不再把详情页作为一级主 tab。
- 点击策略详情后打开独立 `strategy-details` 子窗口。
- 主窗口切换选中策略后，已打开的详情子窗口能刷新到对应策略。
- 详情子窗口关闭不影响主窗口编译台。
- 主窗口关闭时不残留 `project-picker` 或 `strategy-details`。
- 项目选择窗口仍可打开最近项目、选择新文件夹、手动输入路径。

### UI/UX 验收

- 主窗口首屏聚焦策略编译：推荐策略、候选策略、生成 brief。
- 详情内容不挤在主窗口中，只通过子窗口打开。
- 项目选择窗口常规路径无需滚动即可完成。
- 项目选择窗口视觉参考 IDE Welcome / Open Recent：最近项目列表 + 快捷动作区 + 简洁 footer。
- 640x480、760x640、1240x760 三档可用。
- 所有按钮有 hover、focus、disabled 状态，不使用 emoji 图标。



### 技术验收

- `npm run ui:build` 通过。
- 若改 Tauri 配置，`npm run build` 或 Tauri 配置校验通过。
- TypeScript 无新增错误。
- 窗口 event listener 在卸载时清理。

## 7. 风险与缓解

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| 详情子窗口拿不到当前策略 | 子窗口空白或展示旧策略 | localStorage 兜底 + event payload + 通过 IPC 重新拉取 |
| 主窗口和详情窗口状态不同步 | 用户看到不同策略 | 主窗口作为唯一选中策略来源，详情窗口只响应事件 |
| CSS 全局 override 影响子窗口 | 子窗口布局异常 | window root class 局部化样式 |
| 详情窗口重复打开 | 多窗口混乱 | 复用 label `strategy-details`，已有则 focus + emit 更新 context |
| 项目选择过度精简 | 高级诊断入口找不到 | Footer 保留“诊断”，但默认不展开 |

## 8. 推荐执行顺序

1. 先保持主窗口 compiler 不动，新增 `strategy-details` 子窗口。
2. 把 `OverviewPage` 迁移/复用到详情子窗口。
3. 修改 `StrategyCompilerPage` 的详情入口，停止在主窗口内切到详情页。
4. 精简项目选择窗口。
5. 最后做 CSS 密度和导航瘦身。

## 9. 不建议本轮做的事

- 不把策略编译台抽离主窗口。
- 不新增 UI 库或图标依赖。
- 不重写 engine / IPC 数据结构。
- 不一次性删除所有分析/运行页面；先从主导航降级。
- 不大规模重写 CSS；优先新增局部 window class 和删除确认无用入口。
