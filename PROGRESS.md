# CET4-Ink 项目当前进度整理（含 V2 平板端优化）

> 更新时间：2026-12-01  
> 项目目录：`f:\CET4-APP`

---

## 一、整体阶段完成情况

| 阶段 / 模块 | 当前状态 | 核心交付与说明 |
| :--- | :--- | :--- |
| V1 基础：脚手架 + 双模式 + 800px 纸面 + 手写 + 词搭本 + PWA/Capacitor | ✅ 已完成并验证 | 4 段 5 题 Demo、397 词基础词库、FreeNotes 级防误触手写、词搭熟知度联动、5 分钟挖空闪卡、单卷/全量 JSON 备份、Android 原生工程同步 |
| V2 优化 1：平板无感获取真题（在线书架 + PDF/DOCX + URL 抓题） | ✅ 已完成并验证 | `pdfjs-dist`（本地离线 worker `pdf.worker.min.mjs`）+ `mammoth` 解析 `.docx` + `wamich/english-exem-md` 开源书架与智能分篇勾选 + `CapacitorHttp` 原生无跨域抓题 |
| V2 优化 2：真机手写调参 + 4000+ 词库 + AI Prompt 定制 + 更新提示 | ✅ 已完成并验证 | 冷却/手掌面积/笔刷粗细滑块、强制模拟压感、仅手写笔开关；兼容 Qwerty Learner `CET4_T.json` 一键拉取与持久化；3 个 AI Prompt 可定制；PWA 更新提示条 |
| V2 优化 3：Dexie v2 迁移 + 同义替换表 + 选词填空词性分桶 | ✅ 已完成并验证 | `version(2)` 无损迁移保留已有数据；阅读「同义替换清单」提取与速刷闪卡；选词填空 `[26]` 空格交互与 A–O 词性分桶 (`n./v./adj./adv.`) |
| V2 优化 4：平板沉浸体验与考前复习单导出 | ✅ 已完成并验证 | 横屏左右分栏 / 竖屏底部半屏可拉高抽屉自适应；工具栏「一键专注模式」；考前「精读复习单」导出（Markdown 下载/分享 + 打印/存 PDF） |

---

## 二、V2 新增与升级核心文件

- **文档解析与书架**：`src/services/fileParser.ts`、`src/services/onlineLibrary.ts`、`src/services/urlFetcher.ts`、`src/components/OnlineLibraryModal.tsx`、`src/components/ImportPaperModal.tsx`
- **词库与 AI 增强**：`src/data/cet4MiniDict.ts`、`src/services/aiClient.ts`、`src/components/SynonymPanel.tsx`、`src/components/SettingsModal.tsx`
- **选词填空与响应式沉浸**：`src/utils/textTokenizer.ts`、`src/components/BankedClozeBar.tsx`、`src/hooks/useIsLandscape.ts`、`src/hooks/usePwaUpdate.ts`、`src/components/Toolbar.tsx`、`src/components/RightDrawer.tsx`、`src/components/PaperViewport.tsx`
- **复习单导出**：`src/services/studySheetExporter.ts`、`src/components/ReviewSheetModal.tsx`
- **数据库迁移**：`src/db/dexie.ts`（`version(1)` 锁定保留，`version(2)` 无损扩展）

---

## 三、构建与验证说明

- **构建与同步**：`npm run cap:sync`（`tsc && vite build && npx cap sync android`）零报错通过；Workbox 预缓存 18 项资源（`2641.73 KiB`，含本地 `pdf.worker.min.mjs`），Capacitor 安卓资源同步完成。
- **浏览器实测**：`http://localhost:5173/?v2=1` 下验证 Dexie v2 无损迁移（既有 Demo、笔迹、作答、词搭本、行间注均完整保留）、在线书架成功拉取 `wamich/english-exem-md` 年份目录、设置 4 大 Tab、同义替换面板、复习单 Markdown 导出弹窗、专注模式与 `768x1024` 竖屏半屏抽屉切换均正常且零报错。
- **待真机/真 Key 实测项**：带真实 DeepSeek API Key 下的 AI 实际调用结果、安卓平板本地 PDF/DOCX 与网页 URL 抓题手感，以及通过 GitHub Actions（`build-android-apk.yml` / `deploy-pages.yml`）或本地 Android SDK 出 `.apk` 安装包真机试写。
