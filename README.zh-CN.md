# oh-my-product

[English](./README.md)

`oh-my-product` 是一个**本地优先的路线图智能体**，面向桌面产品的产品路线规划。

它读取代码仓库、观察正在运行的产品、记住历史上下文，并持续回答一个核心问题：

> **如果下一阶段只能推进一个路线图项，最值得做的是什么？**

这个路线图项可以是：

- 新功能扩展
- 关键能力补全
- 严重问题修复
- 为下一阶段增长所需的结构性重构

它**不是**通用项目管理工具，不是 bug 跟踪器，也不是自动写代码的外壳。
它更像是帮助产品团队判断**下一步该做什么**的本地规划系统。

---

## 产品定位

一句话：

> **它不是管理 roadmap，而是生成下一步 roadmap。**

展开说：

> `oh-my-product` 是一个本地优先的路线图智能层。它把仓库证据、运行态观察、产品目标和历史反馈放到同一个判断框架里，比较不同类型的候选动作，然后输出最值得推进的下一个路线图项，并编译成可执行提案。

---

## 它解决什么问题

很多团队缺的不是更多数据，而是更清晰的判断：

- 下一步应该扩展新能力，还是先修关键阻塞？
- 是先补齐核心闭环，还是先开拓新的使用场景？
- 哪个动作最能推动产品进入下一阶段？
- 哪个问题严重到足以压过功能开发？

`oh-my-product` 的职责，就是把这些信号压缩成一个有证据支撑的推荐。

---

## 核心循环

```text
Observe -> Analyze -> Rank -> Compile -> Review/Dispatch -> Verify -> Remember
```

- **Observe**：检查仓库、产品界面和运行态证据
- **Analyze**：理解产品目标、当前能力、阻塞和机会
- **Rank**：在统一框架下比较不同类型的路线图候选项
- **Compile**：把胜出的路线图项整理成执行提案
- **Verify**：确认这个动作是否真的让产品更进一步
- **Remember**：把结果写回长期产品记忆

---

## 路线图项模型

产品对外应该围绕统一的 `RoadmapItem`，而不是只围绕 bug 或 pain。

建议的 4 类路线图项：

- **Expand**：新功能或新场景扩展
- **Complete**：关键能力补全
- **Repair**：严重缺陷或阻塞体验修复
- **Reshape**：结构或体验重构

产品真正要回答的是：

> **现在最能推动产品前进的那个路线图项是什么？**

---

## 架构

当前技术栈：

- **桌面壳层**：Tauri + Rust
- **界面**：React + TypeScript + Vite
- **本地引擎**：Python
- **持久化**：SQLite

高层结构：

```text
Desktop UI (Tauri + React)
        ↓
IPC / JSON-RPC bridge
        ↓
Python local engine
  ├─ ingest
  ├─ observe
  ├─ memory
  ├─ reason
  ├─ arbiter
  ├─ compile
  ├─ verify
  └─ adapter
```

重要约束：

- 与体验质量相关的最终验证应在**真实桌面应用**里完成，而不是只用浏览器替代

---

## 仓库结构

```text
.
├─ ui/                # React + TypeScript 桌面渲染层
├─ src-tauri/         # Tauri 壳层、窗口、原生桥接
├─ engine/            # Python 路线图引擎
├─ docs/              # 设计、IPC、Schema、DB 参考
├─ dist/              # 前端构建输出
└─ roadmap.md         # 产品与技术路线图
```

关键目录：

- `ui/`：用户看到的桌面产品体验
- `src-tauri/`：原生壳层、窗口、sidecar 生命周期、IPC
- `engine/`：项目理解、推理、排序、提案编译、验证、记忆

---

## 本地开发

### 前置要求

- Node.js
- Python 3.11+
- Rust / Cargo

### 安装依赖

```bash
npm install
```

### 启动桌面应用

```bash
npm run dev
```

### 常用命令

```bash
npm run ui:dev
npm run ui:typecheck
npm run ui:build
npm run build
npm run tauri:smoke
```

当前 `tauri:smoke` 会运行：

- `cargo check --manifest-path src-tauri/Cargo.toml`
- `cargo test --manifest-path src-tauri/Cargo.toml`

---

## 文档入口

- `docs/design.md` — 产品定位、架构意图、术语桥接
- `docs/ipc.openrpc.json` — IPC 合同
- `docs/artifacts.schema.json` — 结构化产物 schema
- `docs/db.dbml` — 数据库结构
- `roadmap.md` — 产品 / 技术路线图与实现顺序

---

## 产品语言与内部语言

当前仓库仍保留一些历史 `pain` 术语，主要存在于引擎和 schema 中。

面对用户与产品定位时，优先使用：

- roadmap item
- recommendation
- next move
- roadmap direction
- product opportunity

像 `pain`、`final_pain`、`PainArtifact` 这些名称，应视为兼容旧实现的内部字段，直到未来真的值得发起整轮迁移。

---

## 仓库清理约定

- 不要提交本地运行态和临时验证产物
- 桌面截图、随手日志不要进入源码版本库
- `.omx/`、`.omc/`、`.neuralmemory/` 视为本地运行目录
- repo 内的长期文档和本地 skill 应保留；过时的阶段性规划快照可以直接清理

---

## 许可证

本项目使用 [Apache License 2.0](./LICENSE)。
