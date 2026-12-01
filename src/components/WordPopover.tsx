import React from 'react';
import {
  BookMarked,
  Loader2,
  Pin,
  PinOff,
  Settings,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { DictEntry, MasteryLevel, VocabItem, WordContextExplanation } from '../types';

interface WordPopoverProps {
  word: string;
  sentence: string;
  position: { top: number; left: number };
  localEntry: DictEntry | null;
  vocabRecord?: VocabItem;
  aiResult: WordContextExplanation | null;
  aiLoading: boolean;
  aiError: string | null;
  isMissingApiKey: boolean;
  isPinnedInline: boolean;
  onSpeak: (word: string) => void;
  onSetMastery: (level: MasteryLevel) => void;
  onAskAi: () => void;
  onTogglePinInline: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

const MASTERY_OPTIONS: { level: MasteryLevel; label: string; activeCls: string }[] = [
  { level: 1, label: '1 陌生', activeCls: 'bg-rose-500 text-white border-rose-500' },
  { level: 2, label: '2 眼熟', activeCls: 'bg-amber-400 text-slate-900 border-amber-400' },
  { level: 3, label: '3 已掌握', activeCls: 'bg-emerald-500 text-white border-emerald-500' },
];

export const WordPopover: React.FC<WordPopoverProps> = ({
  word,
  position,
  localEntry,
  vocabRecord,
  aiResult,
  aiLoading,
  aiError,
  isMissingApiKey,
  isPinnedInline,
  onSpeak,
  onSetMastery,
  onAskAi,
  onTogglePinInline,
  onOpenSettings,
  onClose,
}) => {
  const phonetic = aiResult?.phonetic || localEntry?.phonetic || vocabRecord?.phonetic;
  const currentLevel = vocabRecord?.level;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{ top: position.top, left: position.left }}
      className="fixed z-40 w-[348px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md p-4 shadow-2xl text-slate-800"
    >
      {/* 头部：单词 + 音标 + 发音 + 关闭 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-lg font-bold text-slate-900">{word}</span>
            {phonetic && (
              <span className="text-xs text-slate-500 font-mono">{phonetic}</span>
            )}
          </div>
          {localEntry ? (
            <p className="mt-1 text-sm text-slate-700 leading-relaxed">{localEntry.meaning}</p>
          ) : vocabRecord?.basicMeaning ? (
            <p className="mt-1 text-sm text-slate-700 leading-relaxed">
              {vocabRecord.basicMeaning}
            </p>
          ) : (
            <p className="mt-1 text-xs text-amber-600">
              本地四级轻量词典未收录，可点击下方「AI 语境深析」获取释义。
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onSpeak(word)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-sky-50 text-sky-600 transition-colors"
            title="朗读发音"
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-400"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 档熟知度切换 */}
      <div className="mt-3">
        <div className="text-[11px] font-medium text-slate-400 mb-1.5 flex items-center gap-1">
          <BookMarked className="w-3 h-3 text-sky-500" />
          <span>熟知度标记（跨真题联动着色）</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {MASTERY_OPTIONS.map((opt) => {
            const active = currentLevel === opt.level;
            return (
              <button
                key={opt.level}
                type="button"
                onClick={() => onSetMastery(opt.level)}
                className={`min-h-[36px] rounded-xl border text-xs font-semibold transition-all ${
                  active
                    ? opt.activeCls
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* AI 语境深析结果区 */}
      {aiResult && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-700">
              AI 语境释义 {aiResult.pos ? `(${aiResult.pos})` : ''}
            </span>
            <span className="text-[10px] text-indigo-500">已缓存本地</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">{aiResult.contextMeaning}</p>
          {aiResult.polysemyTip && (
            <p className="text-slate-600 leading-relaxed">提示：{aiResult.polysemyTip}</p>
          )}
          {aiResult.synonyms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="text-[11px] text-slate-500">同义替换：</span>
              {aiResult.synonyms.map((syn) => (
                <span
                  key={syn}
                  className="px-1.5 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 font-medium"
                >
                  {syn}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {aiError && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 space-y-2">
          <p>{aiError}</p>
          {isMissingApiKey && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>前往设置填写 API Key</span>
            </button>
          )}
        </div>
      )}

      {/* 底部操作按钮：AI 语境深析 + 钉到行间 */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
        <button
          type="button"
          onClick={onAskAi}
          disabled={aiLoading}
          className="flex-1 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          {aiLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>AI 语境分析中...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiResult ? '查看 AI 语境释义' : 'AI 语境深析'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onTogglePinInline}
          className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors ${
            isPinnedInline
              ? 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
          title="在单词上方钉上极简行间小注"
        >
          {isPinnedInline ? (
            <>
              <PinOff className="w-3.5 h-3.5" />
              <span>取消钉注</span>
            </>
          ) : (
            <>
              <Pin className="w-3.5 h-3.5" />
              <span>钉到行间</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
