import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  FilePlus2,
  FileText,
  FileUp,
  Globe,
  Layers,
  Loader2,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { MissingApiKeyError, parseExamPaper } from '../services/aiClient';
import { parseLocalExamFile } from '../services/fileParser';
import {
  buildPapersFromDrafts,
  splitDocumentIntoDrafts,
  type DocumentSectionDraft,
} from '../services/paperStructurer';
import { fetchWebExamText } from '../services/urlFetcher';
import type { AppSettings, ExamPaper, PaperTheme, PaperType } from '../types';
import { SectionDraftPartitioner } from './SectionDraftPartitioner';

interface ImportPaperModalProps {
  open: boolean;
  paperTheme: PaperTheme;
  settings: AppSettings;
  onImported: (papers: ExamPaper[], options?: { backgroundEnrich?: boolean }) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

type ImportSourceTab = 'paste' | 'file' | 'url';
type ViewStage = 'raw' | 'partition';

const SAMPLE_PASTE_TEMPLATE = `#### Passage One
In an era where artificial intelligence can draft essays in seconds, many universities are rethinking how to assess critical thinking. Rather than relying solely on take-home reports, educators tend to place greater emphasis on oral defense and classroom discussion.

However, experts point out that banning AI tools completely may fall short of preparing students for future workplaces. Instead, learners should learn to take advantage of digital assistants while remaining responsible for verifying facts and building coherent arguments.

46. Why are many universities rethinking assessment methods?
A) Take-home reports take too long to grade.
B) AI can generate essays quickly, challenging traditional evaluation.
C) Students prefer oral discussions over written assignments.
D) Universities want to cut down on classroom expenses.

47. What do experts suggest regarding AI tools in education?
A) Banning them strictly across all campuses.
B) Replacing all classroom discussions with AI software.
C) Guiding students to use AI responsibly while verifying facts.
D) Letting AI evaluate students' critical thinking automatically.`;

export const ImportPaperModal: React.FC<ImportPaperModalProps> = ({
  open,
  paperTheme,
  settings,
  onImported,
  onOpenSettings,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastParsedTextRef = useRef<string>('');
  const [sourceTab, setSourceTab] = useState<ImportSourceTab>('paste');
  const [viewStage, setViewStage] = useState<ViewStage>('raw');
  const [paperTypeHint, setPaperTypeHint] = useState<'auto' | PaperType>('auto');
  const [rawText, setRawText] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [extractProgress, setExtractProgress] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  // 本地瞬时划分草稿状态
  const [drafts, setDrafts] = useState<DocumentSectionDraft[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [splitMode, setSplitMode] = useState<'split' | 'merged'>('split');
  const [globalAnswersCount, setGlobalAnswersCount] = useState(0);

  const hasApiKey = Boolean(settings.apiKey.trim());
  const [backgroundEnrich, setBackgroundEnrich] = useState(hasApiKey);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKey, setIsMissingKey] = useState(false);

  useEffect(() => {
    setBackgroundEnrich(Boolean(settings.apiKey.trim()));
  }, [settings.apiKey]);

  const applyLocalStructurer = (text: string, title?: string, switchToPartition = true) => {
    const trimmed = text.trim();
    if (!trimmed) {
      lastParsedTextRef.current = '';
      setDrafts([]);
      setCheckedIds(new Set());
      setGlobalAnswersCount(0);
      return;
    }
    lastParsedTextRef.current = text;
    const result = splitDocumentIntoDrafts(trimmed, title || docTitle || undefined);
    const adjustedDrafts =
      paperTypeHint === 'auto'
        ? result.drafts
        : result.drafts.map((d) => ({
            ...d,
            kind: paperTypeHint === 'banked_cloze' ? ('banked_cloze' as const) : ('reading' as const),
          }));

    setDrafts(adjustedDrafts);
    setCheckedIds(new Set(adjustedDrafts.filter((d) => d.defaultSelected).map((d) => d.id)));
    setGlobalAnswersCount(result.globalAnswersCount);
    if (switchToPartition && adjustedDrafts.length > 0) {
      setViewStage('partition');
    }
  };

  // 当粘贴区文本变化时（例如手动粘贴大段文本），自动刷新本地划分结果供预览
  useEffect(() => {
    if (!open || !rawText.trim()) {
      lastParsedTextRef.current = '';
      setDrafts([]);
      setCheckedIds(new Set());
      return;
    }
    if (rawText === lastParsedTextRef.current) return;
    const timer = window.setTimeout(() => {
      lastParsedTextRef.current = rawText;
      const result = splitDocumentIntoDrafts(rawText, docTitle || undefined);
      setDrafts(result.drafts);
      setCheckedIds(new Set(result.drafts.filter((d) => d.defaultSelected).map((d) => d.id)));
      setGlobalAnswersCount(result.globalAnswersCount);
    }, 35);
    return () => window.clearTimeout(timer);
  }, [rawText, docTitle, open]);

  const selectedDrafts = useMemo(
    () => drafts.filter((d) => checkedIds.has(d.id)),
    [drafts, checkedIds]
  );

  if (!open) return null;

  const isNight = paperTheme === 'night';

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsMissingKey(false);
    setExtracting(true);
    setExtractProgress(`正在读取 ${file.name}...`);
    try {
      const cleanName = file.name.replace(/\.(pdf|docx|md|txt)$/i, '');
      const extracted = await parseLocalExamFile(file, setExtractProgress);
      lastParsedTextRef.current = extracted;
      setDocTitle(cleanName);
      setRawText(extracted);
      const result = splitDocumentIntoDrafts(extracted, cleanName);
      setDrafts(result.drafts);
      setCheckedIds(new Set(result.drafts.filter((d) => d.defaultSelected).map((d) => d.id)));
      setGlobalAnswersCount(result.globalAnswersCount);
      setViewStage(result.drafts.length > 0 ? 'partition' : 'raw');
      setExtractProgress(
        `已完成提取（${extracted.length} 字符）并瞬时划分为 ${result.drafts.length} 个片段` +
          (result.globalAnswersCount > 0 ? ` · 自动匹配 ${result.globalAnswersCount} 道参考答案` : '')
      );
    } catch (err) {
      setExtractProgress(null);
      setError(err instanceof Error ? err.message : '文件解析失败，请检查文件格式。');
    } finally {
      setExtracting(false);
    }
  };

  const handleFetchUrl = async () => {
    if (!webUrl.trim()) return;
    setError(null);
    setIsMissingKey(false);
    setExtracting(true);
    setExtractProgress('正在抓取并清洗网页正文...');
    try {
      const extracted = await fetchWebExamText(webUrl);
      setRawText(extracted);
      applyLocalStructurer(extracted, undefined, true);
      setExtractProgress(`已抓取 ${extracted.length} 字符并瞬时完成划分`);
    } catch (err) {
      setExtractProgress(null);
      setError(err instanceof Error ? err.message : '网页抓取失败，请检查链接。');
    } finally {
      setExtracting(false);
    }
  };

  const toggleDraftCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleInstantLocalImport = () => {
    setError(null);
    if (selectedDrafts.length === 0) {
      setError('请先粘贴文本或至少勾选 1 个短文片段后再导入。');
      return;
    }
    const papers = buildPapersFromDrafts(selectedDrafts, splitMode, {
      mergedTitle: docTitle || undefined,
    });
    if (papers.length === 0 || papers.every((p) => p.paragraphs.length === 0)) {
      setError('选定片段中未识别到有效英文短文段落，请检查原文或在左侧切换“查看原文”。');
      return;
    }

    onImported(papers, { backgroundEnrich: hasApiKey && backgroundEnrich });
    setRawText('');
    setDocTitle('');
    setWebUrl('');
    setDrafts([]);
    setExtractProgress(null);
    setViewStage('raw');
    onClose();
  };

  const handleAiDeepImport = async () => {
    setError(null);
    setIsMissingKey(false);
    setAiLoading(true);
    try {
      const sourceText =
        selectedDrafts.length > 0 && viewStage === 'partition'
          ? selectedDrafts.map((d) => `${d.title}\n\n${d.rawText}`).join('\n\n---\n\n')
          : rawText;

      const parsed = await parseExamPaper(sourceText, settings, {
        paperTypeHint: paperTypeHint === 'auto' ? undefined : paperTypeHint,
      });
      onImported([parsed], { backgroundEnrich: false });
      setRawText('');
      setDocTitle('');
      setWebUrl('');
      setDrafts([]);
      setExtractProgress(null);
      onClose();
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setIsMissingKey(true);
      }
      setError(err instanceof Error ? err.message : 'AI 解析失败，请重试或直接使用“极速本地导入”。');
    } finally {
      setAiLoading(false);
    }
  };

  const inputCls = isNight
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="导入英语四级真题"
    >
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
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
            <FilePlus2 className="w-5 h-5 text-sky-500" />
            <span>导入四级真题（毫秒本地划分 + 可选后台 AI 补全）</span>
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

        {/* 来源 Tab + 视图模式切换 */}
        <div
          className={`px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'paste', label: '粘贴文本', icon: ClipboardPaste },
                { id: 'file', label: '本地文件 (PDF/DOCX)', icon: FileUp },
                { id: 'url', label: '网页链接', icon: Globe },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceTab(tab.id);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl text-xs font-semibold transition-all ${
                    sourceTab === tab.id
                      ? 'bg-sky-600 text-white shadow-xs'
                      : isNight
                      ? 'text-slate-400 hover:bg-slate-800'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {drafts.length > 0 && (
              <div className="flex items-center gap-1 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setViewStage('partition')}
                  className={`inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-lg font-semibold ${
                    viewStage === 'partition'
                      ? 'bg-indigo-600 text-white'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>短文与题号划分 ({drafts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewStage('raw')}
                  className={`inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-lg font-semibold ${
                    viewStage === 'raw' ? 'bg-indigo-600 text-white' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>编辑原文</span>
                </button>
              </div>
            )}

            <select
              value={paperTypeHint}
              onChange={(e) => {
                const nextHint = e.target.value as 'auto' | PaperType;
                setPaperTypeHint(nextHint);
                if (rawText.trim()) {
                  const res = splitDocumentIntoDrafts(rawText, docTitle || undefined);
                  const adjusted =
                    nextHint === 'auto'
                      ? res.drafts
                      : res.drafts.map((d) => ({
                          ...d,
                          kind: nextHint === 'banked_cloze' ? ('banked_cloze' as const) : ('reading' as const),
                        }));
                  setDrafts(adjusted);
                }
              }}
              className={`px-2.5 min-h-[34px] rounded-xl border text-xs font-medium outline-none ${inputCls}`}
              aria-label="真题题型识别提示"
            >
              <option value="auto">题型：自动划分</option>
              <option value="reading">强制：仔细阅读</option>
              <option value="banked_cloze">强制：选词填空</option>
            </select>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto thin-scrollbar flex-1">
          {!hasApiKey && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-800 p-3 flex items-center justify-between gap-3 text-xs text-sky-900 dark:text-sky-200">
              <span>
                <strong>极速离线可用：</strong>无需 API Key 即可毫秒级本地划分短文与题号并手写做题；若需自动生成中文解析与同义替换，可点右侧设置 Key。
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[34px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>设置 Key</span>
              </button>
            </div>
          )}

          {/* 本地文件解析区 */}
          {sourceTab === 'file' && (
            <div
              className={`rounded-2xl border border-dashed p-4 text-center space-y-2.5 ${
                isNight ? 'border-slate-700 bg-slate-800/40' : 'border-slate-300 bg-slate-50/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.md,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFilePick}
                className="hidden"
              />
              <p className="text-xs opacity-75">
                支持平板本地已下载的文字版 <strong>.pdf</strong>（含双栏真题自动分栏）、Word{' '}
                <strong>.docx</strong>、<strong>.md</strong> / <strong>.txt</strong>（提取后即时分篇）
              </p>
              <button
                type="button"
                disabled={extracting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-semibold shadow-xs"
              >
                {extracting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>提取文档中...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4" />
                    <span>从平板选择文件</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* 网页 URL 抓题区 */}
          {sourceTab === 'url' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={webUrl}
                  onChange={(e) => setWebUrl(e.target.value)}
                  placeholder="https://... 粘贴四级真题文章页面网址"
                  className={`flex-1 px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                />
                <button
                  type="button"
                  disabled={extracting || !webUrl.trim()}
                  onClick={handleFetchUrl}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-semibold"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  <span>抓取正文</span>
                </button>
              </div>
              <p className="text-[11px] opacity-60">
                在 Capacitor 安卓 App 中将自动使用原生 HTTP 引擎绕过 CORS 跨域限制直接提取页面正文。
              </p>
            </div>
          )}

          {extractProgress && (
            <div className="text-xs text-sky-600 dark:text-sky-400 font-medium">
              {extractProgress}
            </div>
          )}

          {/* 主视图：短文与题号划分预览 OR 原始文本编辑器 */}
          {viewStage === 'partition' && drafts.length > 0 ? (
            <SectionDraftPartitioner
              drafts={drafts}
              checkedIds={checkedIds}
              splitMode={splitMode}
              paperTheme={paperTheme}
              onChangeDrafts={setDrafts}
              onToggleCheck={toggleDraftCheck}
              onChangeSplitMode={setSplitMode}
            />
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold opacity-85">
                  真题文本预览与编辑（整套卷可自动按 Section/Passage 拆出短文与题号）
                </label>
                <div className="flex items-center gap-3">
                  {drafts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setViewStage('partition')}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      查看已识别的 {drafts.length} 个短文划分 →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRawText(SAMPLE_PASTE_TEMPLATE);
                      applyLocalStructurer(SAMPLE_PASTE_TEMPLATE, '示例四级真题', true);
                    }}
                    className="text-xs text-sky-600 hover:underline font-medium"
                  >
                    填入示例真题片段
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="粘贴或从上方文件 / 网页提取四级真题原文与题目..."
                className={`w-full rounded-2xl border p-4 text-sm leading-relaxed outline-none resize-y transition-colors ${inputCls}`}
              />
            </div>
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
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <div className="flex flex-col gap-1">
            {hasApiKey ? (
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={backgroundEnrich}
                  onChange={(e) => setBackgroundEnrich(e.target.checked)}
                  className="rounded accent-sky-600"
                />
                <span>秒开后后台静默 AI 补全答案、精读定位与搭配（不阻塞做题）</span>
              </label>
            ) : (
              <span className="text-[11px] opacity-65">
                {globalAnswersCount > 0
                  ? `已从原文末尾自动关联 ${globalAnswersCount} 道参考答案`
                  : '纯本地毫秒拆分，进入后可立即手写、划词、绑定段落与做题'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>

            {hasApiKey && rawText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => void handleAiDeepImport()}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold border border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                title="仅在文本格式极其混乱时使用完整 LLM 重排"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>深度重构中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI 慢速全量重排</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleInstantLocalImport}
              disabled={aiLoading || selectedDrafts.length === 0}
              className="inline-flex items-center gap-1.5 px-5 min-h-[40px] rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white shadow-sm"
            >
              <Zap className="w-4 h-4" />
              <span>
                极速秒开导入{selectedDrafts.length > 1 && splitMode === 'split'
                  ? `（拆为 ${selectedDrafts.length} 篇）`
                  : ''}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
