import React, { useRef, useState } from 'react';
import {
  BookPlus,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PenTool,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchOpenSourceCet4Dict,
  getDictCount,
  getExternalDictSnapshot,
  loadExternalDictFromJson,
} from '../data/cet4MiniDict';
import { DEFAULT_APP_SETTINGS, saveExternalDictToDb } from '../db/dexie';
import {
  DEFAULT_LONG_SENTENCE_PROMPT,
  DEFAULT_PARSE_PAPER_PROMPT,
  DEFAULT_WORD_CONTEXT_PROMPT,
} from '../services/aiClient';
import type { AppSettings, CustomAiPrompts, PaperTheme } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

type SettingsTab = 'api' | 'ink' | 'dict' | 'prompts';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('api');
  const [form, setForm] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [dictCount, setDictCount] = useState<number>(() => getDictCount());
  const [dictMsg, setDictMsg] = useState<string | null>(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [promptOpen, setPromptOpen] = useState<Record<keyof CustomAiPrompts, boolean>>({
    parseExamPaper: false,
    explainWordInContext: false,
    analyzeLongSentence: false,
  });
  const dictFileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setForm({
        ...settings,
        customPrompts: { ...(settings.customPrompts ?? {}) },
      });
      setDictCount(getDictCount());
      setDictMsg(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const isNight = form.paperTheme === 'night';

  const inputCls = isNight
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      apiBaseUrl: form.apiBaseUrl.trim() || DEFAULT_APP_SETTINGS.apiBaseUrl,
      apiModel: form.apiModel.trim() || DEFAULT_APP_SETTINGS.apiModel,
      apiKey: form.apiKey.trim(),
      onlineRepo: form.onlineRepo.trim() || DEFAULT_APP_SETTINGS.onlineRepo,
      githubMirrorPrefix: form.githubMirrorPrefix.trim(),
      allowFingerDraw: form.stylusOnlyMode ? false : form.allowFingerDraw,
    });
    onClose();
  };

  const handleFetchOnlineDict = async () => {
    setDictLoading(true);
    setDictMsg('正在拉取开源四级全量词库（约 4000+ 词）...');
    try {
      const count = await fetchOpenSourceCet4Dict(form.githubMirrorPrefix);
      await saveExternalDictToDb(getExternalDictSnapshot());
      const total = getDictCount();
      setDictCount(total);
      setDictMsg(`成功拉取并持久化 ${count} 词！当前本地词库共 ${total} 词，已支持离线 0ms 秒查。`);
    } catch (err) {
      setDictMsg(err instanceof Error ? err.message : '在线拉取词库失败，可改用本地导入 JSON。');
    } finally {
      setDictLoading(false);
    }
  };

  const handleImportDictFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDictLoading(true);
    try {
      const raw = JSON.parse(await file.text()) as unknown;
      const count = loadExternalDictFromJson(raw);
      if (count > 0) {
        await saveExternalDictToDb(getExternalDictSnapshot());
        const total = getDictCount();
        setDictCount(total);
        setDictMsg(`已导入并保存 ${count} 条词条（当前本地词库共 ${total} 词）`);
      } else {
        setDictMsg('未检测到有效词条，支持 Qwerty Learner CET4_T.json 或 word/meaning 结构');
      }
    } catch {
      setDictMsg('词库 JSON 解析失败，请检查文件格式');
    } finally {
      setDictLoading(false);
    }
  };

  const updateCustomPrompt = (key: keyof CustomAiPrompts, val: string) => {
    setForm((prev) => ({
      ...prev,
      customPrompts: {
        ...(prev.customPrompts ?? {}),
        [key]: val,
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API 接口、手写手感与词库设置"
    >
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isNight
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            isNight ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-base">
            <KeyRound className="w-5 h-5 text-sky-500" />
            <span>平板端深度设置（接口 · 手感 · 词库 · Prompt）</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 opacity-70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 设置分类 Tab */}
        <div
          className={`px-6 py-2.5 border-b flex flex-wrap gap-1.5 ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          {(
            [
              { id: 'api', label: 'AI 与书架源', icon: KeyRound },
              { id: 'ink', label: '手写手感调参', icon: PenTool },
              { id: 'dict', label: `四级词库 (${dictCount})`, icon: BookPlus },
              { id: 'prompts', label: 'AI 讲解 Prompt', icon: Sparkles },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-semibold transition-all ${
                  activeTab === t.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isNight
                    ? 'text-slate-400 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto thin-scrollbar p-6 space-y-4">
            {/* Tab 1: API 与书架配置 */}
            {activeTab === 'api' && (
              <>
                <div className="rounded-2xl p-3.5 text-xs leading-relaxed bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                  纯前端零后端：您的 API Key 仅保存于本机 IndexedDB。支持 DeepSeek 或任意 OpenAI 兼容接口（含平板局域网 HTTP 本地模型）。
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold">OpenAI 兼容接口 BaseURL</label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          apiBaseUrl: DEFAULT_APP_SETTINGS.apiBaseUrl,
                          apiModel: DEFAULT_APP_SETTINGS.apiModel,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-sky-600 hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      恢复 DeepSeek 默认
                    </button>
                  </div>
                  <input
                    type="url"
                    value={form.apiBaseUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, apiBaseUrl: e.target.value }))}
                    placeholder="https://api.deepseek.com/v1"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">API Key</label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={form.apiKey}
                      onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="sk-...（填写后即可开启 AI 语境深析、长难句拆解与真题导入）"
                      className={`w-full px-3.5 py-2.5 pr-11 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg opacity-60 hover:opacity-100"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">模型名称（Model）</label>
                    <input
                      type="text"
                      value={form.apiModel}
                      onChange={(e) => setForm((prev) => ({ ...prev, apiModel: e.target.value }))}
                      placeholder="deepseek-chat"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">默认纸张主题</label>
                    <select
                      value={form.paperTheme}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          paperTheme: e.target.value as PaperTheme,
                        }))
                      }
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    >
                      <option value="white">纯白纸面</option>
                      <option value="sepia">护眼米黄</option>
                      <option value="night">暗夜护眼</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      在线真题书架 GitHub 仓库
                    </label>
                    <input
                      type="text"
                      value={form.onlineRepo}
                      onChange={(e) => setForm((prev) => ({ ...prev, onlineRepo: e.target.value }))}
                      placeholder="wamich/english-exem-md"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      国内 GitHub 加速镜像前缀（可选）
                    </label>
                    <input
                      type="text"
                      value={form.githubMirrorPrefix}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, githubMirrorPrefix: e.target.value }))
                      }
                      placeholder="例如 https://mirror.ghproxy.com/"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                </div>
              </>
            )}

            {/* Tab 2: 平板真机手写手感调参 */}
            {activeTab === 'ink' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs opacity-75">
                    在平板上实时微调防误触与笔锋参数，无需重新编译 APK
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        palmCooldownMs: DEFAULT_APP_SETTINGS.palmCooldownMs,
                        palmSizeThreshold: DEFAULT_APP_SETTINGS.palmSizeThreshold,
                        penSize: DEFAULT_APP_SETTINGS.penSize,
                        highlighterSize: DEFAULT_APP_SETTINGS.highlighterSize,
                        forceSimulatePressure: DEFAULT_APP_SETTINGS.forceSimulatePressure,
                        stylusOnlyMode: DEFAULT_APP_SETTINGS.stylusOnlyMode,
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs text-sky-600 hover:underline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复默认手写参数</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>手掌防误触冷却时间</span>
                      <span className="text-sky-600 tabular-nums">{form.palmCooldownMs} ms</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={600}
                      step={20}
                      value={form.palmCooldownMs}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, palmCooldownMs: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-600"
                    />
                    <p className="text-[11px] opacity-60">抬笔后多久内屏蔽手指/手掌误触点词</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>手掌接触面积阈值</span>
                      <span className="text-sky-600 tabular-nums">{form.palmSizeThreshold} px</span>
                    </div>
                    <input
                      type="range"
                      min={16}
                      max={48}
                      step={2}
                      value={form.palmSizeThreshold}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          palmSizeThreshold: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-600"
                    />
                    <p className="text-[11px] opacity-60">触控宽高超过此值将判定为手掌并直接拦截</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>钢笔基础粗细</span>
                      <span className="text-sky-600 tabular-nums">{form.penSize.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={2.0}
                      max={5.5}
                      step={0.1}
                      value={form.penSize}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, penSize: Number(e.target.value) }))
                      }
                      className="w-full accent-sky-600"
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>荧光笔粗细</span>
                      <span className="text-sky-600 tabular-nums">{form.highlighterSize}</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={28}
                      step={1}
                      value={form.highlighterSize}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          highlighterSize: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-600"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.forceSimulatePressure}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, forceSimulatePressure: e.target.checked }))
                      }
                      className="mt-0.5 rounded accent-sky-600"
                    />
                    <div>
                      <div className="text-xs font-semibold">强制模拟速度压感</div>
                      <div className="text-[11px] opacity-65">
                        使用普通无压感安卓电容笔时推荐开启，根据运笔速度自动生成粗细变化笔锋。
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.stylusOnlyMode}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, stylusOnlyMode: e.target.checked }))
                      }
                      className="mt-0.5 rounded accent-sky-600"
                    />
                    <div>
                      <div className="text-xs font-semibold">仅手写笔模式（彻底禁用手指落笔）</div>
                      <div className="text-[11px] opacity-65">
                        开启后只允许主动笔/手写笔写字，手指仅负责滑动纸面与点击查词，防止误画。
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Tab 3: 全量四级词库扩容 */}
            {activeTab === 'dict' && (
              <div className="space-y-4">
                <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                  <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    当前本地词库容量：{dictCount} 词（0ms 离线秒查）
                  </div>
                  <p className="text-xs opacity-80">
                    导入或在线拉取的四级词库会自动持久化至 IndexedDB，不占用 localStorage 额度，重启 App 即刻生效。
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={dictLoading}
                    onClick={() => void handleFetchOnlineDict()}
                    className="min-h-[46px] px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
                  >
                    {dictLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CloudDownload className="w-4 h-4" />
                    )}
                    <span>在线一键拉取开源 4000+ 词库</span>
                  </button>

                  <input
                    ref={dictFileRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleImportDictFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={dictLoading}
                    onClick={() => dictFileRef.current?.click()}
                    className="min-h-[46px] px-4 rounded-2xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <BookPlus className="w-4 h-4 text-emerald-500" />
                    <span>选择本地 CET4_T.json 导入</span>
                  </button>
                </div>

                {dictMsg && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-800 p-3 text-xs text-sky-800 dark:text-sky-200">
                    {dictMsg}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: AI 讲解 Prompt 自定义 */}
            {activeTab === 'prompts' && (
              <div className="space-y-3">
                <p className="text-xs opacity-75">
                  可直接在平板端调整 3 个核心 AI 任务的提示词风格（留空即使用系统内置默认 Prompt，注意保留 JSON 字段要求）。
                </p>

                {(
                  [
                    {
                      key: 'parseExamPaper',
                      title: '1. 真题解析与搭配提取 Prompt (parseExamPaper)',
                      fallback: DEFAULT_PARSE_PAPER_PROMPT,
                    },
                    {
                      key: 'explainWordInContext',
                      title: '2. 单词语境深析 Prompt (explainWordInContext)',
                      fallback: DEFAULT_WORD_CONTEXT_PROMPT,
                    },
                    {
                      key: 'analyzeLongSentence',
                      title: '3. 长难句 X 光拆解 Prompt (analyzeLongSentence)',
                      fallback: DEFAULT_LONG_SENTENCE_PROMPT,
                    },
                  ] as const
                ).map((item) => {
                  const isOpen = promptOpen[item.key];
                  const val = form.customPrompts?.[item.key] ?? '';
                  return (
                    <div
                      key={item.key}
                      className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setPromptOpen((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span className="flex items-center gap-2">
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-sky-500" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-sky-500" />
                          )}
                          <span>{item.title}</span>
                        </span>
                        <span className="text-[11px] opacity-60">
                          {val.trim() ? '已自定义' : '默认'}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => updateCustomPrompt(item.key, '')}
                              className="inline-flex items-center gap-1 text-[11px] text-sky-600 hover:underline"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>恢复默认 Prompt</span>
                            </button>
                          </div>
                          <textarea
                            rows={6}
                            value={val || item.fallback}
                            onChange={(e) => updateCustomPrompt(item.key, e.target.value)}
                            className={`w-full rounded-xl border p-3 text-xs leading-relaxed outline-none ${inputCls}`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className={`px-6 py-4 border-t flex items-center justify-end gap-2.5 ${
              isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 min-h-[40px] rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>保存全部设置</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
