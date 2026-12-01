import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, Printer, X } from 'lucide-react';
import {
  buildStudyReviewMarkdown,
  exportMarkdownStudySheet,
} from '../services/studySheetExporter';
import type { ExamPaper, PaperTheme, VocabItem } from '../types';

interface ReviewSheetModalProps {
  open: boolean;
  paperTheme: PaperTheme;
  activePaper: ExamPaper;
  allPapers: ExamPaper[];
  vocabItems: VocabItem[];
  onClose: () => void;
}

export const ReviewSheetModal: React.FC<ReviewSheetModalProps> = ({
  open,
  paperTheme,
  activePaper,
  allPapers,
  vocabItems,
  onClose,
}) => {
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const markdownText = useMemo(() => {
    if (!open) return '';
    return buildStudyReviewMarkdown({
      scope,
      activePaper,
      allPapers,
      vocabItems,
    });
  }, [open, scope, activePaper, allPapers, vocabItems]);

  if (!open) return null;

  const isNight = paperTheme === 'night';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdownText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg('复制失败，请尝试导出 .md 文件');
    }
  };

  const handleExportMd = async () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename =
      scope === 'current'
        ? `CET4-Ink_复习单_${dateStr}.md`
        : `CET4-Ink_全量复习单_${dateStr}.md`;
    await exportMarkdownStudySheet(markdownText, filename);
    setStatusMsg('已导出考前精读复习单 (.md)');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 print:static print:block print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="导出考前精读复习单"
    >
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs print:hidden" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:border-none ${
          isNight
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between print:hidden ${
            isNight ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-base">
            <FileText className="w-5 h-5 text-emerald-500" />
            <span>考前「精读复习单」导出</span>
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

        <div
          className={`px-6 py-3 border-b flex items-center justify-between gap-3 print:hidden ${
            isNight ? 'border-slate-800' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope('current')}
              className={`px-3 min-h-[34px] rounded-xl text-xs font-semibold ${
                scope === 'current'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 opacity-80'
              }`}
            >
              仅当前真题
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 min-h-[34px] rounded-xl text-xs font-semibold ${
                scope === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 opacity-80'
              }`}
            >
              全真题汇总（{allPapers.length} 卷）
            </button>
          </div>
          {statusMsg && <span className="text-xs text-emerald-600 font-medium">{statusMsg}</span>}
        </div>

        <div className="flex-1 overflow-y-auto thin-scrollbar p-6">
          <pre
            className={`whitespace-pre-wrap font-sans text-xs leading-relaxed p-4 rounded-2xl border print:border-none print:p-0 print:bg-white print:text-black ${
              isNight
                ? 'bg-slate-800/60 border-slate-700 text-slate-200'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            {markdownText}
          </pre>
        </div>

        <div
          className={`px-6 py-4 border-t flex flex-wrap items-center justify-end gap-2 print:hidden ${
            isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? '已复制 Markdown' : '复制 Markdown'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="w-4 h-4 text-sky-500" />
            <span>打印 / 存为 PDF</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportMd()}
            className="inline-flex items-center gap-1.5 px-5 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>导出 .md 文件</span>
          </button>
        </div>
      </div>
    </div>
  );
};
