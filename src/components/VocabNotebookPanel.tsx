import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Layers,
  RotateCw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { MasteryLevel, PaperTheme, VocabItem } from '../types';

interface VocabNotebookPanelProps {
  items: VocabItem[];
  paperTheme: PaperTheme;
  onUpdateLevel: (key: string, level: MasteryLevel) => void;
  onDeleteItem: (key: string) => void;
  onJumpToContext: (paperId: string, sentence: string) => void;
  onOpenReviewSheet: () => void;
}

type TypeFilter = 'all' | 'word' | 'collocation';
type LevelFilter = 'all' | MasteryLevel;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildClozeSentence(sentence: string, targetKey: string): string {
  const escaped = escapeRegExp(targetKey.trim());
  if (!escaped) return sentence;
  // 匹配精确词或常见词尾变化以便自然挖空
  const pattern = new RegExp(`\\b${escaped}(?:s|es|ed|ing|d)?\\b`, 'gi');
  const replaced = sentence.replace(pattern, ' ______ ');
  return replaced === sentence ? `${sentence} （挖空提示：______）` : replaced;
}

const LEVEL_BADGES: Record<MasteryLevel, { label: string; cls: string }> = {
  1: { label: '陌生', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-300/60' },
  2: {
    label: '眼熟',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/60',
  },
  3: {
    label: '已掌握',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/60',
  },
};

export const VocabNotebookPanel: React.FC<VocabNotebookPanelProps> = ({
  items,
  paperTheme,
  onUpdateLevel,
  onDeleteItem,
  onJumpToContext,
  onOpenReviewSheet,
}) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 5 分钟速刷闪卡状态
  const [flashcardActive, setFlashcardActive] = useState(false);
  const [flashQueue, setFlashQueue] = useState<string[]>([]);
  const [flashIndex, setFlashIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const isNight = paperTheme === 'night';

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (q) {
        const hit =
          item.key.toLowerCase().includes(q) ||
          item.basicMeaning.toLowerCase().includes(q) ||
          (item.aiNotes ?? '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, typeFilter, levelFilter, searchQuery]);

  const counts = useMemo(() => {
    let weak = 0;
    let familiar = 0;
    let mastered = 0;
    for (const item of items) {
      if (item.level === 1) weak += 1;
      else if (item.level === 2) familiar += 1;
      else mastered += 1;
    }
    return { weak, familiar, mastered };
  }, [items]);

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  };

  const startFlashcards = () => {
    // 优先抽取筛选池中「陌生 + 眼熟」条目；若全已掌握则抽取全部筛选条目
    const priority = filteredItems.filter((i) => i.level === 1 || i.level === 2);
    const pool = priority.length > 0 ? priority : filteredItems;
    if (pool.length === 0) return;

    setFlashQueue(pool.slice(0, 25).map((i) => i.key));
    setFlashIndex(0);
    setFlipped(false);
    setFlashcardActive(true);
  };

  // === 闪卡模式界面 ===
  if (flashcardActive) {
    const currentKey = flashQueue[flashIndex];
    const currentCard = items.find((i) => i.key === currentKey);
    const isFinished = flashIndex >= flashQueue.length || !currentCard;

    if (isFinished) {
      return (
        <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold">本轮 5 分钟速刷完成！</h3>
            <p className="mt-1.5 text-xs opacity-70">
              共复习 {flashQueue.length} 个词搭，熟知度已实时同步到真题纸面着色。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFlashcardActive(false)}
            className="px-5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            返回词搭列表
          </button>
        </div>
      );
    }

    const firstContext = currentCard.contexts[0]?.sentence;
    const clozeText = firstContext ? buildClozeSentence(firstContext, currentCard.key) : null;

    const handleCardGrade = (level: MasteryLevel) => {
      onUpdateLevel(currentCard.key, level);
      setFlipped(false);
      setFlashIndex((idx) => idx + 1);
    };

    return (
      <div className="flex-1 flex flex-col p-4 overflow-y-auto thin-scrollbar">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => setFlashcardActive(false)}
            className="inline-flex items-center gap-1 text-xs font-semibold opacity-75 hover:opacity-100 min-h-[36px] px-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>退出闪卡</span>
          </button>
          <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            第 {flashIndex + 1} / {flashQueue.length} 张
          </span>
        </div>

        {/* 翻转卡片 */}
        <div
          onClick={() => setFlipped((f) => !f)}
          className={`flex-1 min-h-[260px] rounded-3xl border p-5 flex flex-col justify-between cursor-pointer select-none transition-all ${
            isNight
              ? 'bg-slate-800/80 border-slate-700 hover:border-emerald-500/60'
              : 'bg-gradient-to-br from-white to-emerald-50/40 border-slate-200 shadow-sm hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              {currentCard.type === 'collocation' ? '固定搭配挖空' : '生词原句挖空'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakText(currentCard.key);
              }}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-sky-500/15 text-sky-500"
              title="朗读单词/搭配"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="my-4 space-y-3 text-center">
            {clozeText ? (
              <p className="font-paper text-base leading-relaxed text-left">{clozeText}</p>
            ) : (
              <div className="text-2xl font-bold tracking-tight">{currentCard.key}</div>
            )}

            {flipped && (
              <div
                className={`mt-4 pt-4 border-t text-left space-y-2 ${
                  isNight ? 'border-slate-700' : 'border-emerald-200/70'
                }`}
              >
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-bold text-emerald-600 dark:text-emerald-300">
                    {currentCard.key}
                  </span>
                  {currentCard.phonetic && (
                    <span className="text-xs font-mono opacity-65">{currentCard.phonetic}</span>
                  )}
                </div>
                <p className="text-sm font-medium">{currentCard.basicMeaning}</p>
                {currentCard.aiNotes && (
                  <p className="text-xs opacity-75 leading-relaxed">{currentCard.aiNotes}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] opacity-55">
            <RotateCw className="w-3.5 h-3.5" />
            <span>{flipped ? '点击正面可再次遮挡' : '点击卡片任意位置翻转看答案'}</span>
          </div>
        </div>

        {/* 底部熟知度实时判定 */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleCardGrade(1)}
            className="min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-xs"
          >
            1 陌生
          </button>
          <button
            type="button"
            onClick={() => handleCardGrade(2)}
            className="min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-semibold shadow-xs"
          >
            2 眼熟
          </button>
          <button
            type="button"
            onClick={() => handleCardGrade(3)}
            className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
          >
            3 已掌握
          </button>
        </div>
      </div>
    );
  }

  // === 词搭本列表模式 ===
  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* 统计与速刷入口 */}
      <div
        className={`p-3.5 border-b space-y-2.5 ${
          isNight ? 'border-slate-800' : 'border-slate-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs opacity-75 tabular-nums">
            共 {items.length} · 陌生 {counts.weak} · 眼熟 {counts.familiar}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenReviewSheet}
              className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
              title="导出精读复习单 (Markdown / 打印)"
            >
              <FileDown className="w-3.5 h-3.5 text-sky-500" />
              <span>复习单</span>
            </button>
            <button
              type="button"
              disabled={filteredItems.length === 0}
              onClick={startFlashcards}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-semibold shadow-xs"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>5分钟闪卡</span>
            </button>
          </div>
        </div>

        {/* 搜索框 */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-45" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索单词、搭配或中文释义..."
            className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs outline-none ${
              isNight
                ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500'
                : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white'
            }`}
          />
        </div>

        {/* 筛选胶囊：类型 + 熟知度 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'word', label: '生词' },
              { id: 'collocation', label: '固定搭配' },
            ] as { id: TypeFilter; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                typeFilter === t.id
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : isNight
                  ? 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}

          <span className="opacity-30 text-xs">|</span>

          {(
            [
              { id: 'all', label: '全等级' },
              { id: 1, label: '陌生' },
              { id: 2, label: '眼熟' },
              { id: 3, label: '已掌握' },
            ] as { id: LevelFilter; label: string }[]
          ).map((lv) => (
            <button
              key={String(lv.id)}
              type="button"
              onClick={() => setLevelFilter(lv.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                levelFilter === lv.id
                  ? 'bg-emerald-600 text-white'
                  : isNight
                  ? 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lv.label}
            </button>
          ))}
        </div>
      </div>

      {/* 条目列表 */}
      <div className="flex-1 overflow-y-auto thin-scrollbar p-3.5 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="py-12 text-center space-y-2 opacity-65">
            <BookMarked className="w-8 h-8 mx-auto text-emerald-500 opacity-70" />
            <p className="text-xs">
              {items.length === 0
                ? '词搭本暂空。在左侧纸面轻点任意单词或固定搭配并标记「陌生/眼熟」，即可自动汇总到这里。'
                : '当前筛选条件下没有匹配记录。'}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const badge = LEVEL_BADGES[item.level];
            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-3.5 space-y-2 ${
                  isNight ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold">{item.key}</span>
                      {item.phonetic && (
                        <span className="text-[11px] font-mono opacity-60">{item.phonetic}</span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {item.type === 'collocation' && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-semibold">
                          搭配
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">{item.basicMeaning}</p>
                    {item.aiNotes && (
                      <p className="mt-1 text-[11px] text-indigo-600 dark:text-indigo-300 leading-relaxed">
                        {item.aiNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakText(item.key)}
                      className="p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-sky-500/15 text-sky-500"
                      title="发音"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.key)}
                      className="p-1.5 rounded-lg opacity-50 hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-500"
                      title="移出词搭本"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 快速切换熟知度 */}
                <div className="flex items-center gap-1.5">
                  {([1, 2, 3] as MasteryLevel[]).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => onUpdateLevel(item.key, lv)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                        item.level === lv
                          ? LEVEL_BADGES[lv].cls
                          : 'border-transparent opacity-55 hover:opacity-100'
                      }`}
                    >
                      {lv === 1 ? '1 陌生' : lv === 2 ? '2 眼熟' : '3 已掌握'}
                    </button>
                  ))}
                </div>

                {/* 出处真题原句（点击跳转高亮定位） */}
                {item.contexts.length > 0 && (
                  <div className="pt-1 space-y-1">
                    {item.contexts.slice(0, 2).map((ctx, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onJumpToContext(ctx.paperId, ctx.sentence)}
                        className={`w-full text-left p-2 rounded-xl text-[11px] leading-relaxed flex items-start gap-1.5 transition-colors ${
                          isNight
                            ? 'bg-slate-900/70 hover:bg-slate-900 text-slate-300'
                            : 'bg-white hover:bg-sky-50/80 text-slate-600 border border-slate-200/70'
                        }`}
                        title="点击跳转定位到该真题原句"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 text-sky-500" />
                        <span className="line-clamp-2 font-paper">{ctx.sentence}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
