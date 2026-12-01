import React from 'react';
import { ChevronDown, ChevronRight, Sparkles, Trash2 } from 'lucide-react';
import type { PaperTheme, PinnedNote, SentenceAnalysis } from '../types';
import { TAG_COLOR_STYLES } from './AiAnalysisPanel';

interface PinnedSentenceCardProps {
  note: PinnedNote;
  paperTheme: PaperTheme;
  onToggleCollapse: (noteId: string) => void;
  onDelete: (noteId: string) => void;
}

export const PinnedSentenceCard: React.FC<PinnedSentenceCardProps> = ({
  note,
  paperTheme,
  onToggleCollapse,
  onDelete,
}) => {
  const isNight = paperTheme === 'night';
  const collapsed = Boolean(note.collapsed);

  let parsed: SentenceAnalysis | null = null;
  try {
    parsed = JSON.parse(note.content) as SentenceAnalysis;
  } catch {
    parsed = null;
  }

  return (
    <div
      className={`mt-3 rounded-2xl border transition-all select-none ${
        isNight
          ? 'bg-slate-800/80 border-indigo-700/60 text-slate-200'
          : 'bg-indigo-50/70 border-indigo-200/90 text-slate-800'
      }`}
    >
      {/* 便利贴标题栏：点击折叠/展开，下方段落手写笔迹随之同步下移且零偏移 */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => onToggleCollapse(note.id)}
          className="flex-1 min-w-0 flex items-center gap-2 text-left"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 text-indigo-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-indigo-500 shrink-0" />
          )}
          <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-300 shrink-0">
            段下语法贴纸
          </span>
          <span className="text-xs opacity-75 truncate">{note.title}</span>
        </button>

        <button
          type="button"
          onClick={() => onDelete(note.id)}
          className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-500 transition-colors shrink-0"
          title="撕掉该便利贴"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {!collapsed && parsed && (
        <div
          className={`px-4 pb-3.5 pt-2 border-t space-y-2.5 text-xs ${
            isNight ? 'border-indigo-800/50' : 'border-indigo-200/70'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {parsed.grammarPoints.map((tag, i) => (
              <span
                key={i}
                className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[11px] font-semibold"
              >
                {tag}
              </span>
            ))}
          </div>

          <div
            className={`p-2.5 rounded-xl leading-relaxed ${
              isNight ? 'bg-slate-900/70' : 'bg-white/90'
            }`}
          >
            <span className="font-bold text-sky-600 dark:text-sky-400 mr-1.5">主干：</span>
            <span className="font-paper">{parsed.backbone.summary}</span>
          </div>

          {parsed.clauses.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {parsed.clauses.map((c, idx) => {
                const st = TAG_COLOR_STYLES[c.color] ?? TAG_COLOR_STYLES.sky;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border border-l-4 p-2 ${st.border} ${
                      isNight ? 'bg-slate-900/60 border-slate-700' : 'bg-white/85 border-slate-200'
                    }`}
                  >
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold mb-1 ${st.badge}`}
                    >
                      {c.role}
                    </span>
                    <div className="opacity-85 leading-snug">{c.explanation}</div>
                  </div>
                );
              })}
            </div>
          )}

          {parsed.translation && (
            <div className="leading-relaxed opacity-90">
              <span className="font-bold text-amber-600 dark:text-amber-400 mr-1">译文：</span>
              {parsed.translation}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
