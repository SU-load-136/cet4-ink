import React from 'react';
import {
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  FileDown,
  FileText,
  Trash2,
  X,
} from 'lucide-react';
import type { ExamPaper, PaperTheme } from '../types';
import { DEMO_PAPER_ID } from '../data/demoPaper';

interface PaperLibraryDrawerProps {
  open: boolean;
  papers: ExamPaper[];
  activePaperId: string;
  paperTheme: PaperTheme;
  onSelectPaper: (paperId: string) => void;
  onDeletePaper: (paperId: string) => void;
  onOpenOnlineLibrary: () => void;
  onOpenReviewSheet: () => void;
  onClose: () => void;
}

export const PaperLibraryDrawer: React.FC<PaperLibraryDrawerProps> = ({
  open,
  papers,
  activePaperId,
  paperTheme,
  onSelectPaper,
  onDeletePaper,
  onOpenOnlineLibrary,
  onOpenReviewSheet,
  onClose,
}) => {
  if (!open) return null;

  const isNight = paperTheme === 'night';

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="四级真题卷库"
    >
      <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <aside
        className={`relative z-10 w-80 max-w-[85vw] h-full shadow-2xl border-r flex flex-col ${
          isNight
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div
          className={`px-4 py-3.5 border-b flex items-center justify-between ${
            isNight ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-sm">
            <BookOpen className="w-4 h-4 text-sky-500" />
            <span>四级真题卷库（{papers.length}）</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl ${
              isNight ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 在线书架 + 复习单快捷入口 */}
        <div
          className={`p-3 border-b grid grid-cols-2 gap-2 ${
            isNight ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenOnlineLibrary();
            }}
            className="min-h-[38px] px-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <BookOpenCheck className="w-3.5 h-3.5" />
            <span>在线书架</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReviewSheet();
            }}
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
              isNight
                ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <FileDown className="w-3.5 h-3.5 text-emerald-500" />
            <span>导出复习单</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 thin-scrollbar">
          {papers.map((item) => {
            const isActive = item.id === activePaperId;
            const correctCount = item.submitted
              ? item.questions.filter((q) => q.userChoice === q.answer).length
              : 0;
            const canDelete = papers.length > 1 && item.id !== DEMO_PAPER_ID;

            return (
              <div
                key={item.id}
                className={`w-full rounded-2xl border transition-all ${
                  isActive
                    ? isNight
                      ? 'border-sky-500 bg-sky-950/50'
                      : 'border-sky-500 bg-sky-50/70 shadow-xs'
                    : isNight
                    ? 'border-slate-800 bg-slate-800/50 hover:bg-slate-800'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectPaper(item.id);
                    onClose();
                  }}
                  className="w-full text-left p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                      <span className="text-sm font-semibold leading-snug line-clamp-2">
                        {item.title}
                      </span>
                    </div>
                    {item.submitted && (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        {correctCount}/{item.questions.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] opacity-60">
                    <span>
                      {item.paperType === 'banked_cloze' ? '选词填空 · ' : ''}
                      {item.paragraphs.length} 段 · {item.questions.length} 题 ·{' '}
                      {item.collocations.length} 搭配
                    </span>
                    <span>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                </button>

                {canDelete && (
                  <div className="px-3.5 pb-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onDeletePaper(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-500 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>删除真题</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
