import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  FilePlus2,
  FileUp,
  Globe,
  Loader2,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { parseExamPaper, MissingApiKeyError } from '../services/aiClient';
import { parseLocalExamFile } from '../services/fileParser';
import { fetchWebExamText } from '../services/urlFetcher';
import type { AppSettings, ExamPaper, PaperTheme, PaperType } from '../types';

interface ImportPaperModalProps {
  open: boolean;
  paperTheme: PaperTheme;
  settings: AppSettings;
  onImported: (paper: ExamPaper) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

type ImportSourceTab = 'paste' | 'file' | 'url';

const SAMPLE_PASTE_TEMPLATE = `In an era where artificial intelligence can draft essays in seconds, many universities are rethinking how to assess critical thinking. Rather than relying solely on take-home reports, educators tend to place greater emphasis on oral defense and classroom discussion.

However, experts point out that banning AI tools completely may fall short of preparing students for future workplaces. Instead, learners should learn to take advantage of digital assistants while remaining responsible for verifying facts and building coherent arguments.

1. Why are many universities rethinking assessment methods?
A) Take-home reports take too long to grade.
B) AI can generate essays quickly, challenging traditional evaluation.
C) Students prefer oral discussions over written assignments.
D) Universities want to cut down on classroom expenses.

2. What do experts suggest regarding AI tools in education?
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
  const [sourceTab, setSourceTab] = useState<ImportSourceTab>('paste');
  const [paperTypeHint, setPaperTypeHint] = useState<'auto' | PaperType>('auto');
  const [rawText, setRawText] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [extractProgress, setExtractProgress] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKey, setIsMissingKey] = useState(false);

  if (!open) return null;

  const isNight = paperTheme === 'night';
  const hasApiKey = Boolean(settings.apiKey.trim());

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsMissingKey(false);
    setExtracting(true);
    setExtractProgress(`正在读取 ${file.name}...`);
    try {
      const extracted = await parseLocalExamFile(file, setExtractProgress);
      setRawText(extracted);
      setExtractProgress(`已提取 ${extracted.length} 字符，可在下方微调后一键导入`);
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
      setExtractProgress(`已抓取 ${extracted.length} 字符正文，可在下方预览或裁剪`);
    } catch (err) {
      setExtractProgress(null);
      setError(err instanceof Error ? err.message : '网页抓取失败，请检查链接。');
    } finally {
      setExtracting(false);
    }
  };

  const handleParseAndImport = async () => {
    setError(null);
    setIsMissingKey(false);
    setLoading(true);
    try {
      const parsed = await parseExamPaper(rawText, settings, {
        paperTypeHint: paperTypeHint === 'auto' ? undefined : paperTypeHint,
      });
      onImported(parsed);
      setRawText('');
      setWebUrl('');
      setExtractProgress(null);
      onClose();
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setIsMissingKey(true);
      }
      setError(err instanceof Error ? err.message : '导入解析失败，请稍后重试。');
    } finally {
      setLoading(false);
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
            <FilePlus2 className="w-5 h-5 text-sky-500" />
            <span>导入四级真题（文本 / PDF·Word / 网页）</span>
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

        {/* 来源 Tab + 题型选择 */}
        <div
          className={`px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center gap-1.5">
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

          <select
            value={paperTypeHint}
            onChange={(e) => setPaperTypeHint(e.target.value as 'auto' | PaperType)}
            className={`px-2.5 min-h-[34px] rounded-xl border text-xs font-medium outline-none ${inputCls}`}
            aria-label="真题题型识别提示"
          >
            <option value="auto">题型：自动识别</option>
            <option value="reading">题型：仔细阅读</option>
            <option value="banked_cloze">题型：选词填空 (15选10)</option>
          </select>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto thin-scrollbar">
          {!hasApiKey && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 p-3.5 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <span>提示：AI 结构化整理真题需配置 DeepSeek 或兼容接口 API Key。</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[36px] rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>去设置</span>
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
                支持平板本地已下载的文字版 <strong>.pdf</strong>、Word <strong>.docx</strong>、
                <strong>.md</strong> / <strong>.txt</strong>（纯前端离线提取文字）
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

          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold opacity-85">
              真题文本预览与编辑（支持删去无关页眉/广告后再解析）
            </label>
            <button
              type="button"
              onClick={() => setRawText(SAMPLE_PASTE_TEMPLATE)}
              className="text-xs text-sky-600 hover:underline font-medium"
            >
              填入示例真题片段
            </button>
          </div>

          <textarea
            rows={9}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="粘贴或从上方文件 / 网页提取四级真题原文与题目..."
            className={`w-full rounded-2xl border p-4 text-sm leading-relaxed outline-none resize-y transition-colors ${inputCls}`}
          />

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
          className={`px-6 py-4 border-t flex items-center justify-between gap-3 ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <span className="text-[11px] opacity-60">
            解析后将自动提取固定搭配，并扫描历史生词着色提醒
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[40px] rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleParseAndImport}
              disabled={loading || !rawText.trim()}
              className="inline-flex items-center gap-1.5 px-5 min-h-[40px] rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI 正在结构化解析...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>解析并导入真题</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
