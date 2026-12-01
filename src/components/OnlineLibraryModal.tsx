import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  CloudDownload,
  Loader2,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { MissingApiKeyError, parseExamPaper } from '../services/aiClient';
import {
  fetchOnlineMarkdownFile,
  fetchOnlineRepoCatalog,
  splitExamMarkdownSections,
  type MarkdownExamSection,
  type OnlineExamCatalogItem,
} from '../services/onlineLibrary';
import type { AppSettings, ExamPaper, PaperTheme } from '../types';

interface OnlineLibraryModalProps {
  open: boolean;
  paperTheme: PaperTheme;
  settings: AppSettings;
  existingPapers: ExamPaper[];
  onImported: (paper: ExamPaper) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const OnlineLibraryModal: React.FC<OnlineLibraryModalProps> = ({
  open,
  paperTheme,
  settings,
  existingPapers,
  onImported,
  onOpenSettings,
  onClose,
}) => {
  const [catalog, setCatalog] = useState<OnlineExamCatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isMissingKey, setIsMissingKey] = useState(false);

  // 选中试卷并拆选篇目步骤
  const [selectedItem, setSelectedItem] = useState<OnlineExamCatalogItem | null>(null);
  const [loadingMarkdown, setLoadingMarkdown] = useState(false);
  const [sections, setSections] = useState<MarkdownExamSection[]>([]);
  const [checkedSectionIds, setCheckedSectionIds] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);

  const isNight = paperTheme === 'night';

  const importedRefSet = useMemo(() => {
    const s = new Set<string>();
    for (const p of existingPapers) {
      if (p.sourceRef) s.add(p.sourceRef);
    }
    return s;
  }, [existingPapers]);

  const loadCatalog = async (forceRefresh = false) => {
    setLoadingCatalog(true);
    setError(null);
    setIsMissingKey(false);
    try {
      const res = await fetchOnlineRepoCatalog(
        settings.onlineRepo,
        settings.githubMirrorPrefix,
        forceRefresh
      );
      setCatalog(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '拉取在线真题书架失败。');
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    if (open && catalog.length === 0 && !loadingCatalog) {
      void loadCatalog(false);
    }
    if (!open) {
      setSelectedItem(null);
      setSections([]);
      setError(null);
      setIsMissingKey(false);
    }
  }, [open]);

  const groupedCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = catalog.filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.yearGroup.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );

    const groups = new Map<string, OnlineExamCatalogItem[]>();
    for (const item of filtered) {
      const list = groups.get(item.yearGroup) ?? [];
      list.push(item);
      groups.set(item.yearGroup, list);
    }
    return Array.from(groups.entries());
  }, [catalog, search]);

  if (!open) return null;

  const handleSelectItem = async (item: OnlineExamCatalogItem) => {
    setSelectedItem(item);
    setLoadingMarkdown(true);
    setError(null);
    setIsMissingKey(false);
    setSections([]);
    try {
      const md = await fetchOnlineMarkdownFile(item, settings.githubMirrorPrefix);
      const split = splitExamMarkdownSections(md);
      setSections(split);
      setCheckedSectionIds(new Set(split.filter((s) => s.defaultSelected).map((s) => s.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : '下载真题 Markdown 原文失败。');
    } finally {
      setLoadingMarkdown(false);
    }
  };

  const toggleSection = (id: string) => {
    setCheckedSectionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportSelected = async () => {
    if (!selectedItem) return;
    const chosen = sections.filter((s) => checkedSectionIds.has(s.id));
    if (chosen.length === 0) {
      setError('请至少勾选 1 个篇目（建议每次勾选 1 篇仔细阅读或选词填空，解析最精准）。');
      return;
    }

    setImporting(true);
    setError(null);
    setIsMissingKey(false);
    try {
      const combinedText = chosen.map((c) => c.text).join('\n\n---\n\n');
      const paperTypeHint =
        chosen.length === 1 && chosen[0].kind === 'banked_cloze'
          ? 'banked_cloze'
          : chosen.length === 1 && chosen[0].kind === 'reading'
          ? 'reading'
          : undefined;

      const parsed = await parseExamPaper(combinedText, settings, {
        paperTypeHint,
        sourceRef: selectedItem.id,
      });
      onImported(parsed);
      onClose();
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setIsMissingKey(true);
      }
      setError(err instanceof Error ? err.message : '解析真题失败，请重试。');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="在线四级真题书架"
    >
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] ${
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
            <BookOpenCheck className="w-5 h-5 text-sky-500" />
            <span>在线真题书架（{settings.onlineRepo}）</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl text-xs font-medium opacity-75 hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="修改仓库源或国内加速镜像"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>镜像/仓库</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 opacity-70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 未选定具体卷子时：展示按年份分组目录 */}
        {!selectedItem ? (
          <>
            <div
              className={`px-6 py-3 border-b flex items-center gap-2 ${
                isNight ? 'border-slate-800' : 'border-slate-100'
              }`}
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-45" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索年份或卷号（如 2024 / 2023.12）..."
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                    isNight
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <button
                type="button"
                disabled={loadingCatalog}
                onClick={() => void loadCatalog(true)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCatalog ? 'animate-spin' : ''}`} />
                <span>刷新目录</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar p-6 space-y-5">
              {loadingCatalog && (
                <div className="py-12 flex flex-col items-center gap-2.5 text-xs opacity-70">
                  <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
                  <span>正在从开源真题仓库加载四级年份目录...</span>
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-4 text-xs text-rose-700 dark:text-rose-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadCatalog(true)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                  >
                    重试拉取
                  </button>
                </div>
              )}

              {!loadingCatalog &&
                groupedCatalog.map(([year, items]) => (
                  <div key={year} className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wide opacity-65">
                      {year}（{items.length} 套）
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {items.map((item) => {
                        const imported = importedRefSet.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleSelectItem(item)}
                            className={`text-left p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                              isNight
                                ? 'border-slate-800 bg-slate-800/60 hover:border-sky-500'
                                : 'border-slate-200 bg-slate-50/70 hover:border-sky-500 hover:bg-sky-50/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{item.title}</div>
                              <div className="text-[11px] opacity-55 truncate">{item.path}</div>
                            </div>
                            {imported ? (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>已导入</span>
                              </span>
                            ) : (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-300">
                                <CloudDownload className="w-3 h-3" />
                                <span>未导入</span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </>
        ) : (
          /* 选定套卷后的智能分篇勾选界面 */
          <>
            <div
              className={`px-6 py-3 border-b flex items-center justify-between gap-2 ${
                isNight ? 'border-slate-800' : 'border-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedItem(null);
                  setSections([]);
                  setError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>返回年份列表</span>
              </button>
              <span className="text-xs font-bold truncate">{selectedItem.title}</span>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar p-6 space-y-3">
              {loadingMarkdown ? (
                <div className="py-12 flex flex-col items-center gap-2.5 text-xs opacity-70">
                  <Loader2 className="w-6 h-6 text-sky-500 animate-spin" />
                  <span>正在下载 Markdown 真题原文...</span>
                </div>
              ) : (
                <>
                  <p className="text-xs opacity-75 leading-relaxed">
                    为防止整套试卷文本过长导致 AI 解析截断，建议每次勾选{' '}
                    <strong>1 篇仔细阅读</strong> 或 <strong>选词填空</strong> 导入精读：
                  </p>
                  {sections.map((sec) => {
                    const checked = checkedSectionIds.has(sec.id);
                    const badgeLabel =
                      sec.kind === 'banked_cloze'
                        ? '选词填空'
                        : sec.kind === 'reading'
                        ? '阅读理解'
                        : '其他题型';
                    return (
                      <label
                        key={sec.id}
                        className={`block rounded-2xl border p-3.5 cursor-pointer transition-all ${
                          checked
                            ? isNight
                              ? 'border-sky-500 bg-sky-950/40'
                              : 'border-sky-500 bg-sky-50/70'
                            : isNight
                            ? 'border-slate-800 bg-slate-800/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSection(sec.id)}
                            className="mt-1 rounded accent-sky-600"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold truncate">{sec.title}</span>
                              <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                                {badgeLabel} · {sec.text.length}字
                              </span>
                            </div>
                            <p className="mt-1 text-xs opacity-65 line-clamp-2 font-paper">
                              {sec.text.slice(sec.title.length).trim()}
                            </p>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </>
              )}

              {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{error}</span>
                  </div>
                  {isMissingKey && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                    >
                      填写 Key
                    </button>
                  )}
                </div>
              )}
            </div>

            <div
              className={`px-6 py-4 border-t flex items-center justify-end gap-2 ${
                isNight ? 'border-slate-800' : 'border-slate-100 bg-slate-50/70'
              }`}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
              >
                取消
              </button>
              <button
                type="button"
                disabled={importing || loadingMarkdown || checkedSectionIds.size === 0}
                onClick={handleImportSelected}
                className="inline-flex items-center gap-1.5 px-5 min-h-[40px] rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white shadow-sm"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>AI 正在解析所选篇目...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>解析并打开刷题</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
