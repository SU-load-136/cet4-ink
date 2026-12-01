import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookPlus,
  Layers,
  Loader2,
  RotateCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { PaperTheme, SynonymPair } from '../types';

interface SynonymPanelProps {
  synonyms: SynonymPair[];
  paperTheme: PaperTheme;
  loading: boolean;
  error: string | null;
  isMissingApiKey: boolean;
  onExtractSynonyms: () => void;
  onSaveToVocab: (pair: SynonymPair) => void;
  onOpenSettings: () => void;
}

export const SynonymPanel: React.FC<SynonymPanelProps> = ({
  synonyms,
  paperTheme,
  loading,
  error,
  isMissingApiKey,
  onExtractSynonyms,
  onSaveToVocab,
  onOpenSettings,
}) => {
  const [flashActive, setFlashActive] = useState(false);
  const [flashIdx, setFlashIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const isNight = paperTheme === 'night';

  if (flashActive && synonyms.length > 0) {
    const card = synonyms[flashIdx % synonyms.length];
    return (
      <div className="mt-4 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3.5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setFlashActive(false)}
            className="inline-flex items-center gap-1 font-semibold opacity-75 hover:opacity-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回替换表</span>
          </button>
          <span className="font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
            同义闪卡 {flashIdx + 1} / {synonyms.length}
          </span>
        </div>

        <div
          onClick={() => setFlipped((f) => !f)}
          className={`rounded-2xl border p-4 cursor-pointer select-none space-y-2 ${
            isNight ? 'bg-slate-900 border-slate-700' : 'bg-white border-indigo-200'
          }`}
        >
          <div className="text-[11px] font-semibold text-sky-600">
            第 {card.questionNum} 题 · 原文定位表达
          </div>
          <div className="font-paper text-sm font-semibold">{card.original}</div>

          {flipped ? (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1">
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                正确选项同义替换
              </div>
              <div className="font-paper text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {card.optionWord}
              </div>
              <div className="text-xs opacity-75">{card.note}</div>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[11px] opacity-55 pt-1">
              <RotateCw className="w-3 h-3" />
              <span>想一想对应同义替换，点击翻转查看</span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setFlipped(false);
              setFlashIdx((i) => (i + 1) % synonyms.length);
            }}
            className="flex-1 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            下一对
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mt-4 rounded-2xl border p-3.5 space-y-3 ${
        isNight ? 'bg-slate-800/60 border-slate-700' : 'bg-indigo-50/40 border-indigo-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold flex items-center gap-1.5 text-indigo-600 dark:text-indigo-300">
          <Sparkles className="w-4 h-4" />
          <span>阅读高频同义替换清单</span>
        </div>

        <div className="flex items-center gap-1.5">
          {synonyms.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFlashIdx(0);
                setFlipped(false);
                setFlashActive(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
            >
              <Layers className="w-3 h-3" />
              <span>闪卡速刷</span>
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={onExtractSynonyms}
            className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-semibold"
          >
            {loading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{synonyms.length > 0 ? '重新提取' : '提取同义替换'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-2.5 text-xs text-rose-700 dark:text-rose-200 space-y-2">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
          {isMissingApiKey && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
            >
              <Settings className="w-3 h-3" />
              <span>去设置填写 Key</span>
            </button>
          )}
        </div>
      )}

      {synonyms.length === 0 ? (
        <p className="text-xs opacity-65 leading-relaxed">
          点击「提取同义替换」，由 AI 自动沉淀每道题「原文定位表达 ↔ 正确选项替换词」，支持一键收入词搭本与考前闪卡速刷。
        </p>
      ) : (
        <div className="space-y-2">
          {synonyms.map((pair) => {
            const added = savedIds.has(pair.id);
            return (
              <div
                key={pair.id}
                className={`rounded-xl border p-2.5 text-xs space-y-1 ${
                  isNight ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-bold">
                    Q{pair.questionNum}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToVocab(pair);
                      setSavedIds((prev) => new Set(prev).add(pair.id));
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                      added
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : 'bg-slate-100 hover:bg-sky-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <BookPlus className="w-3 h-3" />
                    <span>{added ? '已收入词搭本' : '加入词搭本'}</span>
                  </button>
                </div>
                <div className="font-paper leading-snug">
                  <span className="opacity-75">{pair.original}</span>
                  <span className="mx-1.5 text-indigo-500 font-bold">↔</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-300">
                    {pair.optionWord}
                  </span>
                </div>
                <div className="text-[11px] opacity-65">{pair.note}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
