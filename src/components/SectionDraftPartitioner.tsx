import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Columns2,
  FileStack,
  Layers,
  Merge,
  Scissors,
} from 'lucide-react';
import {
  mergeTwoDrafts,
  splitDraftAtParagraphIndex,
  type DocumentSectionDraft,
  type DraftSectionKind,
} from '../services/paperStructurer';
import type { PaperTheme } from '../types';

interface SectionDraftPartitionerProps {
  drafts: DocumentSectionDraft[];
  checkedIds: Set<string>;
  splitMode: 'split' | 'merged';
  paperTheme: PaperTheme;
  onChangeDrafts: (nextDrafts: DocumentSectionDraft[]) => void;
  onToggleCheck: (id: string) => void;
  onChangeSplitMode: (mode: 'split' | 'merged') => void;
}

const KIND_BADGE_MAP: Record<DraftSectionKind, { label: string; cls: string }> = {
  reading: {
    label: '仔细阅读',
    cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  },
  banked_cloze: {
    label: '选词填空 (15选10)',
    cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  },
  matching: {
    label: '段落信息匹配',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  other: {
    label: '其他/听力写作',
    cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-400',
  },
};

export const SectionDraftPartitioner: React.FC<SectionDraftPartitionerProps> = ({
  drafts,
  checkedIds,
  splitMode,
  paperTheme,
  onChangeDrafts,
  onToggleCheck,
  onChangeSplitMode,
}) => {
  const [expandedDraftId, setExpandedDraftId] = useState<string | null>(null);
  const isNight = paperTheme === 'night';

  const handleUpdateTitle = (id: string, title: string) => {
    onChangeDrafts(drafts.map((d) => (d.id === id ? { ...d, title } : d)));
  };

  const handleUpdateKind = (id: string, kind: DraftSectionKind) => {
    onChangeDrafts(
      drafts.map((d) =>
        d.id === id ? { ...d, kind, skipReason: kind === 'other' ? d.skipReason : undefined } : d
      )
    );
  };

  const handleMergeWithPrev = (idx: number) => {
    if (idx <= 0) return;
    const merged = mergeTwoDrafts(drafts[idx - 1], drafts[idx]);
    const next = [...drafts];
    next.splice(idx - 1, 2, merged);
    onChangeDrafts(next);
  };

  const handleSplitAtPara = (draft: DocumentSectionDraft, paraIdx: number) => {
    const pair = splitDraftAtParagraphIndex(draft, paraIdx);
    if (!pair) return;
    const idx = drafts.findIndex((d) => d.id === draft.id);
    if (idx < 0) return;
    const next = [...drafts];
    next.splice(idx, 1, pair[0], pair[1]);
    onChangeDrafts(next);
    setExpandedDraftId(null);
  };

  const handleBindQuestionPara = (draftId: string, qId: string, paraId: string) => {
    onChangeDrafts(
      drafts.map((d) => {
        if (d.id !== draftId) return d;
        return {
          ...d,
          questions: d.questions.map((q) =>
            q.id === qId
              ? {
                  ...q,
                  paraId: paraId || undefined,
                  paraMatchSource: paraId ? 'manual' : undefined,
                }
              : q
          ),
        };
      })
    );
  };

  const checkedCount = drafts.filter((d) => checkedIds.has(d.id)).length;

  return (
    <div className="space-y-3">
      {/* 顶部划分概览 + 导入方式切换 */}
      <div
        className={`rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
          isNight ? 'border-slate-800 bg-slate-800/50' : 'border-slate-200 bg-slate-50/80'
        }`}
      >
        <div className="text-xs flex items-center gap-2">
          <Layers className="w-4 h-4 text-sky-500 shrink-0" />
          <span>
            已自动识别 <strong>{drafts.length}</strong> 个片段（已选 <strong>{checkedCount}</strong> 篇），核对短文与对应题号无误后即可秒开导入
          </span>
        </div>

        {checkedCount > 1 && (
          <div className="flex items-center gap-1 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-[11px]">
            <button
              type="button"
              onClick={() => onChangeSplitMode('split')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-all ${
                splitMode === 'split'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="勾选的每篇短文单独存为一份真题，互不混杂"
            >
              <FileStack className="w-3 h-3" />
              <span>按篇独立成卷</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSplitMode('merged')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-all ${
                splitMode === 'merged'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="合并到同一份试卷中，保留 Passage 分区筛选与对应"
            >
              <Columns2 className="w-3 h-3" />
              <span>合并保留分区</span>
            </button>
          </div>
        )}
      </div>

      {/* 各篇短文 + 对应题号划分列表 */}
      <div className="space-y-2.5">
        {drafts.map((draft, idx) => {
          const checked = checkedIds.has(draft.id);
          const expanded = expandedDraftId === draft.id;
          const badge = KIND_BADGE_MAP[draft.kind];
          const isSkippedOther = draft.kind === 'other' && !checked;

          return (
            <div
              key={draft.id}
              className={`rounded-2xl border p-3.5 transition-all ${
                checked
                  ? isNight
                    ? 'border-sky-500 bg-sky-950/35'
                    : 'border-sky-500 bg-sky-50/60'
                  : isSkippedOther
                  ? isNight
                    ? 'border-slate-800/70 bg-slate-900/40 opacity-65'
                    : 'border-slate-200/70 bg-slate-50/50 opacity-75'
                  : isNight
                  ? 'border-slate-800 bg-slate-800/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleCheck(draft.id)}
                  aria-label={`选择 ${draft.title}`}
                  className="mt-1.5 w-4 h-4 rounded accent-sky-600 shrink-0 cursor-pointer"
                />

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => handleUpdateTitle(draft.id, e.target.value)}
                      aria-label="篇目标题"
                      className={`flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border text-sm font-semibold outline-none ${
                        isNight
                          ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
                          : 'bg-white/90 border-slate-200 text-slate-900 focus:border-sky-500'
                      }`}
                    />

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <select
                        value={draft.kind}
                        onChange={(e) => handleUpdateKind(draft.id, e.target.value as DraftSectionKind)}
                        aria-label="片段题型"
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border-0 outline-none cursor-pointer ${badge.cls}`}
                      >
                        <option value="reading">仔细阅读</option>
                        <option value="banked_cloze">选词填空</option>
                        <option value="matching">信息匹配</option>
                        <option value="other">其他/跳过</option>
                      </select>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                          draft.questions.length > 0
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-500/10 text-slate-500'
                        }`}
                      >
                        {draft.paragraphs.length} 段 · {draft.questionRangeLabel}
                      </span>
                    </div>
                  </div>

                  {/* 短文首段摘要 + 对应题号胶囊条 */}
                  {draft.paragraphs.length > 0 ? (
                    <p className="text-xs opacity-70 line-clamp-2 font-paper leading-relaxed">
                      {draft.paragraphs[0]}
                    </p>
                  ) : (
                    <p className="text-xs opacity-60 italic">
                      {draft.skipReason ? `${draft.skipReason}：` : ''}
                      {draft.rawText.slice(0, 120)}
                    </p>
                  )}

                  {draft.questions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] opacity-60">题号对应：</span>
                      {draft.questions.map((q) => (
                        <span
                          key={q.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            q.paraId
                              ? isNight
                                ? 'border-sky-700 bg-sky-900/50 text-sky-200'
                                : 'border-sky-200 bg-sky-50 text-sky-700'
                              : isNight
                              ? 'border-slate-700 bg-slate-800 text-slate-300'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          <span>Q{q.number}</span>
                          {q.paraId && <span className="opacity-75">→ {q.paraId.toUpperCase()}</span>}
                          {q.answer && (
                            <span className="text-emerald-600 dark:text-emerald-400">({q.answer})</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 操作栏：与上一篇合并 / 展开微调划分 */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleMergeWithPrev(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="若本文与上一条本属于同一篇（例如上方是短文、本条是对应题目），可一键合并"
                      >
                        <Merge className="w-3 h-3 text-amber-500" />
                        <span>↑ 并入上一篇</span>
                      </button>
                    )}

                    {(draft.paragraphs.length > 1 || draft.questions.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setExpandedDraftId(expanded ? null : draft.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                      >
                        {expanded ? (
                          <>
                            <ChevronUp className="w-3 h-3" />
                            <span>收起划分详情</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" />
                            <span>调整拆分 / 手动绑定段落</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* 展开详情：逐段拆分线 + 逐题手动绑定段落 */}
                  {expanded && (
                    <div
                      className={`mt-2 rounded-xl border p-3 space-y-3 text-xs ${
                        isNight ? 'border-slate-700 bg-slate-900/70' : 'border-slate-200 bg-slate-50/80'
                      }`}
                    >
                      {draft.paragraphs.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="font-semibold opacity-80">
                            短文段落（如两篇粘连，可点击段落之间的「从此处拆开」）
                          </div>
                          {draft.paragraphs.map((pText, pIdx) => (
                            <div key={pIdx} className="space-y-1">
                              {pIdx > 0 && (
                                <div className="flex items-center justify-center py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleSplitAtPara(draft, pIdx)}
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-dashed border-sky-400 text-[10px] font-semibold text-sky-600 dark:text-sky-300 hover:bg-sky-500/10"
                                  >
                                    <Scissors className="w-3 h-3" />
                                    <span>从 P{pIdx + 1} 处拆分为另一篇短文</span>
                                  </button>
                                </div>
                              )}
                              <div
                                className={`p-2 rounded-lg border text-[11px] leading-relaxed ${
                                  isNight ? 'border-slate-800 bg-slate-800/60' : 'border-slate-200 bg-white'
                                }`}
                              >
                                <span className="font-bold text-sky-600 mr-1.5">P{pIdx + 1}</span>
                                <span className="opacity-85 line-clamp-2">{pText}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {draft.questions.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="font-semibold opacity-80">
                            题号与原文段落对应关系
                          </div>
                          <div className="space-y-1.5">
                            {draft.questions.map((q) => (
                              <div
                                key={q.id}
                                className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-[11px] ${
                                  isNight ? 'border-slate-800 bg-slate-800/60' : 'border-slate-200 bg-white'
                                }`}
                              >
                                <div className="min-w-0 flex-1 truncate">
                                  <span className="font-bold text-sky-600 mr-1.5">Q{q.number}</span>
                                  <span className="opacity-85">{q.stem}</span>
                                </div>
                                <select
                                  value={q.paraId ?? ''}
                                  onChange={(e) => handleBindQuestionPara(draft.id, q.id, e.target.value)}
                                  aria-label={`第 ${q.number} 题绑定段落`}
                                  className={`shrink-0 px-2 py-1 rounded-lg border text-[11px] font-semibold outline-none ${
                                    isNight
                                      ? 'bg-slate-900 border-slate-700 text-slate-200'
                                      : 'bg-slate-50 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <option value="">未绑定段落</option>
                                  {draft.paragraphs.map((_, pIdx) => {
                                    const pid = `p${pIdx + 1}`;
                                    return (
                                      <option key={pid} value={pid}>
                                        对应 {pid.toUpperCase()}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
