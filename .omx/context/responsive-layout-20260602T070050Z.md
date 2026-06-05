# Ralph Context Snapshot: responsive-layout

- task statement: $ralph 确保响应式布局（需要兼容小尺寸），确保默认尺寸合适。
- desired outcome: 所有必要页面在小尺寸窗口可直接使用，不出现破坏性溢出/不可访问内容；默认桌面尺寸合适。
- known facts/evidence: Tauri config 当前默认窗口 1180x780，最小 640x480；前端是 React/Tailwind/Vite，主应用文件 ui/src/App.tsx 和 components。
- constraints: 不新增依赖；禁止 mock 数据；项目之前明确禁止长页面滚动效果，必须尽量完整展示；需验证再完成。
- unknowns/open questions: 哪些组件在 640x480/小宽度溢出；当前页面是否有固定宽/固定高导致内容截断。
- likely codebase touchpoints: ui/src/App.tsx, ui/src/components/*.tsx, ui/src/index.css, src-tauri/tauri.conf.json.
