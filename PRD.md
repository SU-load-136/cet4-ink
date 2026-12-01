# CET4-Ink — 平板手写优先的四级真题精读 PWA（完整 V1 PRD 与反重力开工指南）

本文档整合了完整的 **V1 产品与技术规格（PRD）**、**核心手写防误触与坐标方案**、**IndexedDB 数据模型** 以及 **4 阶段 Google Antigravity 分步开工 Prompt**。你可以直接将本文件放入项目根目录（重命名为 `PRD.md` 或保留原名），然后按文末的 4 条 Prompt 顺序发给反重力逐步落地。

---

## 第一部分：V1 产品与技术规格（PRD）

### 1. 产品定位与核心痛点

**CET4-Ink** 是一款面向平板设备（iPad / 安卓平板 / 鸿蒙平板）的英语四级（CET-4）真题刷题与精读 PWA 应用，融合「自由笔记（FreeNotes）」的纸感手写批注体验与 AI 精读能力，重点解决四级刷题中的三大核心痛点：

- **生词多**：切词典打断思路，且普通词典释义冗长、不贴合当前真题语境。
- **长难句语法看不懂**：从句嵌套、非谓语动词、倒装结构看不出主干。
- **固定搭配不认识**：动词短语、介词搭配隐蔽，刷完一套卷子下一套遇到还是不认识。

### 2. 开源架构借鉴与优化方向

本项目综合借鉴以下开源项目的成熟工程思路，并针对四级平板刷题场景做了整合优化：

| 借鉴方向 | 参考项目 | 本项目落地方式 |
| :--- | :--- | :--- |
| 压感手写笔锋 | [steveruizok/perfect-freehand](https://github.com/steveruizok/perfect-freehand) | 直接集成拟合钢笔与半透明荧光笔笔锋，兼容无压感电容笔自动速度模拟 |
| 无损侧车存档与 PDF 批注 | [mutlukurt/VeloraPDF](https://github.com/mutlukurt/VeloraPDF) / [techs-targe/pdfmark](https://github.com/techs-targe/pdfmark) | 每 5 秒防抖自动保存至 IndexedDB，支持单卷/全量无损 JSON 导出与恢复 |
| 纯前端本地 AI 精读 | [ChenChenyaqi/flow-reader](https://github.com/ChenChenyaqi/flow-reader) | 零后端部署，API Key 与阅读记录全存本地，支持长难句彩色语法结构可视化 |
| 跨文章词汇熟知度色阶 | [CimeM/lute-app](https://github.com/CimeM/lute-app) / [LuteOrg/lute-v3](https://github.com/LuteOrg/lute-v3) | 离线 PWA 形态，生词与固定搭配共享 3 档熟知度，新真题自动高亮历史薄弱点 |
| 四级本地词库与语境复习 | [RealKai42/qwerty-learner](https://github.com/realkai42/qwerty-learner) / [Owenwoow/cet4-vocab-courseware](https://github.com/Owenwoow/cet4-vocab-courseware) | 本地四级 JSON 词库 0ms 秒查基础义与音标，按需调用 AI 语境深析，原句挖空闪卡复习 |

### 3. 技术栈与运行约束

- **前端框架**：React 18 + TypeScript + Vite + Tailwind CSS + `lucide-react`
- **手写引擎**：`perfect-freehand` + SVG 矢量路径渲染
- **本地存储**：`dexie`（IndexedDB 封装），纯前端零后端，刷新不丢数据
- **平板 PWA 与联调**：`vite-plugin-pwa`（支持「添加到主屏幕」全屏离线运行）；开发态配置 `server.host = true`，支持电脑启动后平板同 Wi-Fi 直连测试
- **AI 接口**：OpenAI 兼容 Chat Completions API（默认预设 DeepSeek：`https://api.deepseek.com/v1`，模型 `deepseek-chat`，可在页面设置中随时修改 BaseURL / API Key / Model）
- **交互语言**：全简体中文 UI 与中文 AI 讲解

### 4. 界面布局与双模式设计

#### 4.1 顶部浮动工具栏（类自由笔记）

- **左侧**：卷库抽屉按钮、当前真题标题、纸张主题切换（纯白 / 护眼米黄 / 暗夜）
- **中间（绘图组）**：钢笔（黑 / 蓝 / 红）、荧光笔（黄 / 粉 / 蓝）、橡皮擦（按笔画相交删除）、撤销 / 重做、笔迹显隐开关、「允许手指写字」调试开关
- **右侧（学习组）**：**双模式切换（做题模式 ↔ 精读复盘模式）**、纸面缩放控制（70%–180%）、导入真题、JSON 导出 / 导入、API 设置

#### 4.2 横屏主视口（左 65% 卷面 + 右 35% 可折叠抽屉）

- **左侧真题纸面**：
  - 固定逻辑宽度 **`800px`**，行距固定 **`2.5`**（为手写批注和行间小注留足空间）。
  - 屏幕尺寸变化或用户缩放时，外层使用 CSS `transform: scale(zoom)` 等比缩放，**严禁文字重排换行**。
  - 每个段落渲染为独立 `<section data-para-id>`，自带一层贴合该段的 `<svg viewBox="0 0 800 H">` 手写层，保证展开/收起段下 AI 批注贴纸时，下方段落的文字与笔迹同步下移且零偏移。
- **右侧可折叠抽屉（3 个 Tab）**：
  1. **答题卡**：逐题精做模式（选 A/B/C/D + 可选填写一句定位依据，提交后解锁答案解析与同义替换）。
  2. **AI 精析**：展示当前选中的长难句语法拆解或固定搭配详解。
  3. **词搭本**：汇总收藏的生词与固定搭配，支持筛选与 5 分钟挖空原句闪卡复习。

#### 4.3 双模式行为差异

- **做题模式（模拟考场）**：关闭历史生词色阶和固定搭配下划线，仅保留干净纸面 + 自由手写 + 右侧答题卡。
- **精读复盘模式（AI 透视）**：自动点亮全文**固定搭配淡蓝虚下划线**与**跨真题生词熟知度淡底色**，显示句末长难句拆解按钮，支持将释义与语法拆解钉回卷面。

### 5. 五大核心功能规格

#### 5.1 真题导入与内置 Demo

- 首次启动自带 1 篇完整的英语四级仔细阅读 Demo（4 段正文、包含定语从句与非谓语长难句、至少 6 个高频固定搭配、5 道四选一阅读理解题及解析），无需填 API Key 即可完整体验手写与本地查词。
- 支持粘贴任意四级真题文本，调用 AI 自动解析为结构化 JSON（标题、段落数组、题目与选项、答案解析、全文固定搭配列表）。

#### 5.2 笔指分离、防误触与零偏移坐标方案

1. **画布默认穿透 + 容器捕获分流**：
   - 段落手写层 `<svg class="ink-layer">` 默认设 `pointer-events: none`，确保手指可以正常滚动与点按底层单词。
   - 在段落外层容器的 `onPointerDownCapture` 按 `e.pointerType` 分流：
     - **`pen`**（或工具栏开启「允许手指写字」）：锁定 `activePenId = e.pointerId`，调用 `setPointerCapture`，`e.preventDefault()`，进入绘制态。
     - **`touch`**（手指/手掌）：若正在书写（`activePenId !== null`）、处于抬笔后 `300ms` 冷却期内、或接触面积 `e.width > 28 || e.height > 28`（典型手掌压屏），阻止事件穿透到底层单词。
   - 挂载原生非被动监听器 `el.addEventListener('touchmove', (e) => { if (activePenId !== null) e.preventDefault(); }, { passive: false })`，防止 iPadOS Safari 书写时触发橡皮筋滚动。
2. **高精度采样与笔锋参数**：
   - `onPointerMove` 优先读取 `e.getCoalescedEvents?.()` 获取高刷合并点。
   - 使用 `perfect-freehand` 的 `getStroke()` 拟合并转为 SVG 二次贝塞尔平滑路径：
     - **钢笔**：`size: 3.2, thinning: 0.55, smoothing: 0.5, streamline: 0.5`；当 `e.pressure === 0 || e.pressure === 0.5` 时自动开启 `simulatePressure: true`。
     - **荧光笔**：`size: 18, thinning: 0, smoothing: 0.6, streamline: 0.6`，SVG 路径加 `mix-blend-mode: multiply` 和 `opacity: 0.35`。
3. **固定 800px 逻辑坐标换算**：
   - 落笔点通过段落容器实时 `getBoundingClientRect()` 换算回逻辑坐标系：
     - `xLogic = ((clientX - rect.left) / rect.width) * 800`
     - `yLogic = ((clientY - rect.top) / rect.height) * paraLogicHeight`
   - 笔迹数据全部以逻辑坐标存入 IndexedDB，任何缩放比例与横竖屏切换下与文字对齐误差恒为 0px。

#### 5.3 本地词库 + AI 混合查词

- 手指轻点任意英文单词弹出悬浮词卡：
  - **0ms 本地查询**：优先读内置 `cet4MiniDict`，立刻显示音标、基础中文义、Web Speech API 发音按钮。
  - **熟知度切换**：`1 陌生`（淡粉底）、`2 眼熟`（淡黄底）、`3 已掌握`（无色），点击即存入 `vocabItems` 并自动记录出处原句。
  - **AI 语境深析**：点击按钮将「目标词 + 所在完整句子」发给大模型，返回该语境下的精准中文义、熟词僻义提示与同义替换，结果缓存至 `aiCache`。
  - **钉到行间**：一键在单词正上方生成极简小字注义，持久保存在卷面上。

#### 5.4 固定搭配透视与跨真题熟知度联动

- 精读模式下，文中识别到的固定搭配显示淡蓝虚下划线，点击弹出搭配卡（搭配含义、四级常考用法、同义表达、3 档熟知度标记）。
- 每次导入或打开真题时，系统自动扫描本地 `vocabItems` 表，将历史标记为「陌生 / 眼熟」的单词和固定搭配在精读模式下自动着色提醒。

#### 5.5 长难句 X 光拆解 + 贴纸化 + JSON 存档

- 精读模式下手指长按任意句子（或点击句末拆解图标），调用 AI 返回结构化语法拆解：
  - **句子主干（主谓宾）**
  - **带彩色分类标签的修饰 / 从句成分数组**
  - **四级高频语法考点标签**（如定语从句、非谓语作状语、强调句、倒装等）
  - **直白中文翻译**
- 支持一键「钉在段下」，以可折叠便利贴形式持久附着在该段落底部。
- 所有真题、笔迹、贴纸、作答记录与词搭熟知度每 5 秒自动防抖落盘至 IndexedDB，并支持一键导出 / 导入单套真题或全量 `.json` 备份。

### 6. 核心 TypeScript 数据模型与 IndexedDB 表结构

```ts
export type MasteryLevel = 1 | 2 | 3; // 1=陌生, 2=眼熟, 3=已掌握

export interface CollocationMark {
  id: string;
  paraId: string;
  phrase: string;          // 原文中的固定搭配短语
  meaning: string;         // 中文释义
  examTip?: string;        // 四级考点或同义替换
}

export interface PinnedNote {
  id: string;
  paraId: string;
  type: 'word' | 'sentence';
  targetKey: string;       // 单词位置标识或句子索引
  title: string;           // 单词或原句预览
  content: string;         // 极简释义或序列化语法拆解
  collapsed?: boolean;
}

export interface ExamQuestion {
  id: string;
  number: number;
  stem: string;
  options: { label: 'A' | 'B' | 'C' | 'D'; text: string }[];
  answer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  userChoice?: 'A' | 'B' | 'C' | 'D';
  userReason?: string;     // 逐题精做定位依据
}

export interface ExamPaper {
  id: string;
  title: string;
  createdAt: number;
  paragraphs: { id: string; text: string }[];
  questions: ExamQuestion[];
  collocations: CollocationMark[];
  pinnedNotes: PinnedNote[];
  submitted?: boolean;
}

export interface InkStroke {
  id: string;
  paperId: string;
  paraId: string;
  tool: 'pen' | 'highlighter';
  color: string;
  size: number;
  points: [number, number, number][]; // [xLogic, yLogic, pressure]
  createdAt: number;
}

export interface VocabItem {
  key: string;             // 主键：小写单词或搭配
  type: 'word' | 'collocation';
  level: MasteryLevel;
  phonetic?: string;
  basicMeaning: string;
  aiNotes?: string;
  contexts: { paperId: string; sentence: string }[];
  updatedAt: number;
}

export interface AiCacheItem {
  hash: string;            // 主键：type:target:sentenceHash
  payload: string;         // JSON 字符串
  createdAt: number;
}
```

**Dexie 表索引定义**：
- `papers`: `'id, createdAt'`
- `strokes`: `'id, [paperId+paraId], paperId, createdAt'`
- `vocabItems`: `'key, type, level, updatedAt'`
- `aiCache`: `'hash, createdAt'`
- `settings`: `'key'`

---

## 第二部分：发给 Google Antigravity 的 4 阶段开工 Prompt

> 按顺序逐条发送；每完成一个阶段，先运行并在平板/浏览器里验收通过，再发下一阶段。

### 阶段 1：项目脚手架 + 数据层 + 800px 双栏纸面 + 内置 Demo

```text
请先完整阅读根目录的 PRD 文档。我们分 4 个阶段实现 CET4-Ink，现在只执行【阶段 1：项目脚手架、数据层与双栏纸面】：

1. 初始化 Vite + React 18 + TypeScript + Tailwind CSS 项目，安装依赖：lucide-react、perfect-freehand、dexie、vite-plugin-pwa。
   - 在 vite.config.ts 中开启 server.host = true，方便平板同 Wi-Fi 访问；配置基础 PWA manifest（全屏 standalone 模式）。
2. 创建 src/types/index.ts 和 src/db/dexie.ts，严格按 PRD 第 6 节实现 IndexedDB 5 张表（papers, strokes, vocabItems, aiCache, settings）。
3. 创建内置演示与词典数据：
   - src/data/demoPaper.ts：内置 1 篇完整的英语四级仔细阅读风格示例真题（4 段正文，含定语从句/非谓语长难句和至少 6 个高频固定搭配如 account for、be attributed to、in terms of、contribute to 等，附 5 道四选一阅读理解题及中文解析）。
   - src/data/cet4MiniDict.ts：内置覆盖 Demo 正文核心词及常见四级高频词（约 200 词）的轻量本地词典（含音标和简洁中文释义），并预留外部 JSON 词库扩展接口。
4. 搭建全中文简体平板横屏主界面：
   - 顶部浮动工具栏（卷库抽屉、纸张主题纯白/米黄/暗夜、绘图工具占位按钮、做题/精读双模式开关、缩放滑块 70%-180%、设置弹窗）。
   - 左侧 65% 纸面视口：固定逻辑宽度 800px、行距 2.5 倍，外层用 CSS transform: scale(zoom) 等比缩放；每个段落独立渲染为 <section data-para-id>，句子与单词独立拆分节点以便后续点击。
   - 右侧 35% 可折叠抽屉：实现「答题卡」Tab（支持选答案、填写定位依据、交卷核对答案解析）。

完成后请确保 npm run dev 无 TypeScript 或运行报错，浏览器打开即可看到 Demo 卷面并完成答题。
```

### 阶段 2：自由笔记级手写层（笔指分离 + 防误触 + 段落级零偏移）

```text
阶段 1 已验收通过，现在执行【阶段 2：平板手写画布、笔指分离与防误触】，请严格按以下规格实现：

1. 新建 src/components/ParagraphInkLayer.tsx，为每个段落 <section data-para-id> 叠加透明 <svg>，viewBox="0 0 800 {paraHeight}"，width="100%" height="100%"，默认 pointer-events: none。使用 ResizeObserver 跟踪段落逻辑高度变化。
2. 在段落容器上实现「笔指分离 + 防误触」状态机：
   - onPointerDownCapture：检测到 e.pointerType === 'pen'（或工具栏开启「允许手指写字」方便无笔/鼠标测试）时，锁定 activePenId = e.pointerId，调用 setPointerCapture，e.preventDefault()，开始采样。
   - 检测到 e.pointerType === 'touch' 且未开启手指写字时：若 activePenId !== null、或距离上次抬笔小于 300ms、或 e.width > 28 || e.height > 28（手掌压屏），调用 e.stopPropagation() 阻止误触底层查词。
   - 挂载原生非被动 touchmove 监听（{ passive: false }），当 activePenId !== null 时调用 e.preventDefault() 防止 iPadOS Safari 书写时滚动。
3. 坐标换算与笔锋渲染：
   - 优先读取 e.getCoalescedEvents?.() 获取高刷采样点；通过段落容器 getBoundingClientRect() 将屏幕坐标换算回 [0..800, 0..paraHeight] 逻辑坐标，保证任意缩放比例下零偏移。
   - 用 perfect-freehand 的 getStroke() 转 SVG 二次贝塞尔平滑路径：
     - 钢笔：size 3.2, thinning 0.55, smoothing 0.5, streamline 0.5（若 pressure 为 0 或 0.5 自动 simulatePressure: true）。
     - 荧光笔：size 18, thinning 0, smoothing 0.6, streamline 0.6，设置 mix-blend-mode: multiply 与 opacity: 0.35。
4. 激活顶部绘图工具栏全部功能：
   - 钢笔（黑/蓝/红）、荧光笔（黄/粉/蓝）、橡皮擦（笔划过即删除相交笔画）、撤销/重做（维护当前卷历史栈）、笔迹显隐开关。
   - 笔迹按 (paperId, paraId) 防抖保存到 Dexie 的 strokes 表，刷新页面完整恢复。
```

### 阶段 3：AI 接入 + 混合查词 + 固定搭配透视 + 长难句 X 光拆解

```text
手写层已就绪，现在执行【阶段 3：AI 精读引擎、混合查词与跨真题熟知度联动】：

1. 新建 src/services/aiClient.ts：
   - 封装 OpenAI 兼容 Chat Completions 接口（默认 DeepSeek BaseURL: https://api.deepseek.com/v1，模型 deepseek-chat），配置从 settings 表读取；所有请求先查 aiCache 表命中则直接返回。
   - 实现 3 个带严格 JSON 约束和容错解析（自动清理 markdown 代码块围栏）的函数：
     a) parseExamPaper(rawText)：将粘贴的四级真题解析为 ExamPaper 结构，并自动提取全文四级高频固定搭配（含所在段落、搭配短语、中文释义、四级考点）。
     b) explainWordInContext(word, sentence)：返回该词在当前句中的精准中文义、词性、熟词僻义提示和同义替换。
     c) analyzeLongSentence(sentence)：返回句子主干（主谓宾）、带颜色分类的修饰/从句片段数组、四级语法考点标签、直白中文翻译。
2. 本地词库 + AI 混合查词与跨真题熟知度色阶：
   - 手指轻点任意单词弹出悬浮词卡：0ms 优先读 cet4MiniDict 显示音标、基础中文义及 Web Speech API 发音；提供「1 陌生 / 2 眼熟 / 3 已掌握」按钮（写入 vocabItems 并保存出处原句）；提供「AI 语境深析」按钮按需调用大模型；提供「钉到行间」在单词正上方显示极简小字释义。
   - 切换至「精读复盘模式」时：自动根据 vocabItems 给全文历史陌生词（淡粉底）/ 眼熟词（淡黄底）着色，并用淡蓝虚下划线标出全文固定搭配（点击弹出搭配卡并支持 3 档熟知度标记）。
3. 长难句 X 光拆解与段下贴纸：
   - 精读模式下每个句子末尾显示轻量拆解图标（同时支持长按句子触发），在右侧「AI 精析」Tab 展示彩色语法结构可视化。
   - 点击「钉在段下」后，将可折叠语法贴纸持久挂载到对应段落底部（确保展开/收起贴纸时，下方段落手写笔迹随段落同步下移且不错位）。
4. 实现「导入真题」弹窗：粘贴任意真题文本即可调用 parseExamPaper 解析入库并自动打开。
```

### 阶段 4：词搭复习本 + JSON 存档 + 平板 PWA 细节打磨

```text
核心功能已完成，现在执行【阶段 4：复习闭环、数据备份与平板体验打磨】：

1. 完善右侧抽屉「词搭本」Tab：
   - 统一展示 vocabItems 中的生词与固定搭配，支持按类型（全部 / 生词 / 固定搭配）和熟知度（陌生 / 眼熟 / 已掌握）筛选。
   - 每条记录显示出处真题原句，点击可跳转高亮定位；内置「5 分钟速刷闪卡」模式（正面显示挖空原句，点击翻转看释义与考点，底部点陌生/眼熟/已掌握实时更新等级）。
2. 数据持久化与双轨备份：
   - 确保笔迹、作答、贴纸与词搭记录每 5 秒防抖自动保存至 IndexedDB，顶部显示极简保存状态提示。
   - 实现「导出 JSON」与「导入 JSON」（支持单套真题含笔迹/贴纸导出，以及全量数据备份与恢复）。
3. 平板真机细节打磨：
   - 适配 iOS Safari / Android Chrome 安全区（env(safe-area-inset-*)）与全屏 viewport，禁止双指误触放大顶部工具栏（仅缩放左侧纸面区域）。
   - 优化触控按钮热区（最小 40x40px），完善未配置 API Key 时的清晰中文引导提示。
```

---

## 第三部分：平板真机联调验收清单

1. 在电脑反重力终端执行 `npm run dev`，记下终端输出的局域网地址（例如 `http://192.168.x.x:5173`）。
2. 平板连接同一 Wi-Fi，用 Safari（iPad）或 Chrome（安卓/鸿蒙）打开该地址，点击浏览器菜单中的**「添加到主屏幕」**，从桌面全屏打开。
3. **重点实测 4 项手感**：
   - 手掌先贴屏再落笔，验证不触发底层单词弹窗、不带动页面滚动。
   - 拖动缩放滑块从 100% 到 150%，验证已有笔迹与对应英文单词对齐误差为 0。
   - 精读模式下在某一段底部钉一张长难句语法贴纸并展开/折叠，验证下面段落的笔迹跟着文字一起移动不偏移。
   - 在设置中填入 DeepSeek API Key，测试粘贴一套历年四级仔细阅读真题一键导入与解析。
