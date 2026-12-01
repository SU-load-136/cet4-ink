import React from 'react';
import { BookMarked, Sparkles, X } from 'lucide-react';
import type { CollocationMark, MasteryLevel, VocabItem } from '../types';

interface CollocationPopoverProps {
  collocation: CollocationMark;
  vocabRecord?: VocabItem;
  onSetMastery: (level: MasteryLevel) => void;
  onInspectWord?: (word: string, rect: DOMRect) => void;
  onAnalyzeSentence?: () => void;
  onClose: () => void;
}

const LEVEL_BUTTONS: { level: MasteryLevel; label: string; activeCls: string }[] = [
  { level: 1, label: '1 陌生', activeCls: 'bg-rose-500 text-white border-rose-500' },
  { level: 2, label: '2 眼熟', activeCls: 'bg-amber-400 text-slate-900 border-amber-400' },
  { level: 3, label: '3 已掌握', activeCls: 'bg-emerald-500 text-white border-emerald-500' },
];

export const CollocationPopover: React.FC<CollocationPopoverProps> = ({
  collocation,
  vocabRecord,
  onSetMastery,
  onInspectWord,
  onAnalyzeSentence,
  onClose,
}) => {
  const constituentWords = collocation.phrase.match(/[A-Za-z]+(?:[-'][A-Za-z]+)*/g) ?? [];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed bottom-5 left-5 z-40 w-[380px] max-w-[calc(100vw-32px)] rounded-2xl border border-sky-200 bg-white/95 backdrop-blur-md p-4 shadow-2xl text-slate-800"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-block px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[11px] font-semibold">
              四级高频固定搭配
            </span>
            {vocabRecord && (
              <span className="text-[11px] text-slate-400">
                已收藏 · {vocabRecord.level === 1 ? '陌生' : vocabRecord.level === 2 ? '眼熟' : '已掌握'}
              </span>
            )}
          </div>
          <h4 className="text-base font-bold text-slate-900">{collocation.phrase}</h4>
          <p className="mt-1 text-sm text-slate-700 leading-relaxed">{collocation.meaning}</p>
          {collocation.examTip && (
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              四级考点：{collocation.examTip}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭搭配弹窗"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-400 shrink-0"
          title="关闭"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 组成词单点速查入口 */}
      {onInspectWord && constituentWords.length > 0 && (
        <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-slate-400">查单个词：</span>
          {constituentWords.map((w, idx) => (
            <button
              key={`${w}-${idx}`}
              type="button"
              onClick={(e) => onInspectWord(w, e.currentTarget.getBoundingClientRect())}
              className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-700 text-xs font-medium transition-colors"
            >
              {w}
            </button>
          ))}
        </div>
      )}

      {/* 3 档熟知度标记 */}
      <div className="mt-3 pt-3 border-t border-slate-100">
        <div className="text-[11px] text-slate-400 mb-1.5 flex items-center gap-1">
          <BookMarked className="w-3 h-3 text-sky-500" />
          <span>加入词搭本并同步跨真题高亮</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {LEVEL_BUTTONS.map((btn) => {
            const active = vocabRecord?.level === btn.level;
            return (
              <button
                key={btn.level}
                type="button"
                onClick={() => onSetMastery(btn.level)}
                className={`min-h-[36px] rounded-xl border text-xs font-semibold transition-all ${
                  active
                    ? btn.activeCls
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {onAnalyzeSentence && (
        <button
          type="button"
          onClick={onAnalyzeSentence}
          className="mt-2.5 w-full min-h-[36px] rounded-xl border border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>同时 X 光拆解所在整句语法</span>
        </button>
      )}
    </div>
  );
};
