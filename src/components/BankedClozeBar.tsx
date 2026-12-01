import React, { useMemo, useState } from 'react';
import { Columns3, Layers } from 'lucide-react';
import type { ExamQuestion, PaperTheme, StudyMode, WordBankItem } from '../types';

interface BankedClozeBarProps {
  wordBank: WordBankItem[];
  questions: ExamQuestion[];
  activeBlankNumber: number | null;
  studyMode: StudyMode;
  paperTheme: PaperTheme;
  submitted: boolean;
  onSelectWordForActiveBlank: (label: string) => void;
}

type PosBucketId = 'n' | 'v' | 'adj' | 'adv' | 'other';

function classifyPosBucket(pos: string): PosBucketId {
  const lower = pos.trim().toLowerCase();
  if (/^n\b|noun|名词/.test(lower)) return 'n';
  if (/^v[it]?\b|verb|动词/.test(lower)) return 'v';
  if (/^adj|adjective|形容词/.test(lower)) return 'adj';
  if (/^adv|adverb|副词/.test(lower)) return 'adv';
  return 'other';
}

const BUCKET_META: Record<PosBucketId, { label: string; cls: string }> = {
  n: {
    label: '名词 n.',
    cls: 'border-sky-300 bg-sky-50/70 text-sky-900 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-200',
  },
  v: {
    label: '动词 v.',
    cls: 'border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  adj: {
    label: '形容词 adj.',
    cls: 'border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200',
  },
  adv: {
    label: '副词 adv.',
    cls: 'border-purple-300 bg-purple-50/70 text-purple-900 dark:border-purple-700 dark:bg-purple-950/40 dark:text-purple-200',
  },
  other: {
    label: '其他/多词性',
    cls: 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
  },
};

export const BankedClozeBar: React.FC<BankedClozeBarProps> = ({
  wordBank,
  questions,
  activeBlankNumber,
  studyMode,
  paperTheme,
  submitted,
  onSelectWordForActiveBlank,
}) => {
  const [groupByPos, setGroupByPos] = useState(false);
  const isNight = paperTheme === 'night';

  const usedByBlank = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      if (q.userChoice) {
        map.set(q.userChoice.toUpperCase(), q.number);
      }
    }
    return map;
  }, [questions]);

  const buckets = useMemo(() => {
    const grouped: Record<PosBucketId, WordBankItem[]> = {
      n: [],
      v: [],
      adj: [],
      adv: [],
      other: [],
    };
    for (const item of wordBank) {
      grouped[classifyPosBucket(item.pos)].push(item);
    }
    return (Object.entries(grouped) as [PosBucketId, WordBankItem[]][]).filter(
      ([, list]) => list.length > 0
    );
  }, [wordBank]);

  const renderChip = (item: WordBankItem) => {
    const usedBlank = usedByBlank.get(item.label.toUpperCase());
    const isClickable = !submitted && activeBlankNumber !== null;

    return (
      <button
        key={item.label}
        type="button"
        disabled={!isClickable}
        onClick={() => onSelectWordForActiveBlank(item.label)}
        title={item.meaning || item.word}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition-all ${
          usedBlank !== undefined
            ? isNight
              ? 'border-slate-700 bg-slate-800/40 text-slate-500'
              : 'border-slate-200 bg-slate-100/80 text-slate-400'
            : isClickable
            ? isNight
              ? 'border-slate-700 bg-slate-800 hover:border-sky-500 text-slate-100 cursor-pointer'
              : 'border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50 text-slate-800 cursor-pointer shadow-2xs'
            : isNight
            ? 'border-slate-700 bg-slate-800/80 text-slate-200'
            : 'border-slate-200 bg-white text-slate-700'
        }`}
      >
        <span className="font-bold text-sky-600 dark:text-sky-400">{item.label})</span>
        <span className="font-paper font-medium">{item.word}</span>
        {studyMode === 'review' && item.pos && (
          <span className="text-[10px] opacity-65">[{item.pos}]</span>
        )}
        {usedBlank !== undefined && (
          <span className="px-1 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-bold">
            {usedBlank}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`mb-7 rounded-2xl border p-4 space-y-3 ${
        isNight
          ? 'bg-slate-800/50 border-slate-700'
          : paperTheme === 'sepia'
          ? 'bg-[#f4ebd4]/80 border-[#dfd2b5]'
          : 'bg-slate-50/90 border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Columns3 className="w-4 h-4 text-sky-500" />
          <span>选词填空备选词库（A–{wordBank[wordBank.length - 1]?.label ?? 'O'}）</span>
          {activeBlankNumber !== null && !submitted && (
            <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[11px]">
              正在填入第 [{activeBlankNumber}] 空
            </span>
          )}
          {activeBlankNumber === null && !submitted && (
            <span className="text-[11px] font-normal opacity-65">
              先轻点下方段落中的空格编号 [26]，再点选词汇填入
            </span>
          )}
        </div>

        {studyMode === 'review' && (
          <button
            type="button"
            onClick={() => setGroupByPos((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
              groupByPos
                ? 'bg-indigo-600 text-white border-indigo-600'
                : isNight
                ? 'border-slate-700 bg-slate-800 text-slate-300'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{groupByPos ? '已按词性分桶' : '按词性分桶'}</span>
          </button>
        )}
      </div>

      {groupByPos && studyMode === 'review' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {buckets.map(([bucketId, list]) => {
            const meta = BUCKET_META[bucketId];
            return (
              <div key={bucketId} className={`rounded-xl border p-2.5 space-y-2 ${meta.cls}`}>
                <div className="text-[11px] font-bold">
                  {meta.label}（{list.length}）
                </div>
                <div className="flex flex-wrap gap-1.5">{list.map(renderChip)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">{wordBank.map(renderChip)}</div>
      )}
    </div>
  );
};
