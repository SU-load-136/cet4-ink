import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { PAPER_LOGIC_WIDTH } from '../constants/drawing';
import { lookupLocalWord } from '../data/cet4MiniDict';
import { explainWordInContext, MissingApiKeyError } from '../services/aiClient';
import { findWordVocabRecord, type VocabLookupMaps } from '../services/vocabService';
import type {
  AppSettings,
  CollocationMark,
  DictEntry,
  DrawTool,
  ExamPaper,
  ExamQuestion,
  InkStroke,
  MasteryLevel,
  PaperSection,
  PaperTheme,
  PinnedNote,
  StudyMode,
  VocabItem,
  WordBankItem,
  WordContextExplanation,
} from '../types';
import { parseParagraphSentences, type SentenceSegment } from '../utils/textTokenizer';
import { BankedClozeBar } from './BankedClozeBar';
import { CollocationPopover } from './CollocationPopover';
import { createPenSessionState, ParagraphInkLayer, type PenSessionSharedState } from './ParagraphInkLayer';
import { PinnedSentenceCard } from './PinnedSentenceCard';
import { WordPopover } from './WordPopover';

const EMPTY_STROKES: InkStroke[] = [];
const EMPTY_NOTES: PinnedNote[] = [];
const EMPTY_QUESTIONS: ExamQuestion[] = [];

interface PaperViewportProps {
  paper: ExamPaper;
  paperTheme: PaperTheme;
  studyMode: StudyMode;
  zoom: number;
  settings: AppSettings;
  // 手写层参数
  strokesByPara: Record<string, InkStroke[]>;
  showInk: boolean;
  drawTool: DrawTool;
  penColor: string;
  highlighterColor: string;
  allowFingerDraw: boolean;
  onAddStroke: (stroke: InkStroke) => void;
  onEraseStrokes: (paraId: string, strokeIds: string[]) => void;
  // 词搭 & AI & 贴纸回调
  vocabMaps: VocabLookupMaps;
  onSetWordMastery: (params: {
    word: string;
    sentence: string;
    level: MasteryLevel;
    phonetic?: string;
    basicMeaning: string;
    aiNotes?: string;
  }) => Promise<void>;
  onSetCollocationMastery: (params: {
    collocation: CollocationMark;
    sentence: string;
    level: MasteryLevel;
  }) => Promise<void>;
  onTogglePinWordGloss: (params: {
    paraId: string;
    tokenId: string;
    word: string;
    meaning: string;
  }) => void;
  onAnalyzeSentence: (paraId: string, sentenceIndex: number, sentence: string) => void;
  onToggleCollapsePinnedNote: (noteId: string) => void;
  onDeletePinnedNote: (noteId: string) => void;
  onSelectBlankAnswer?: (blankNumber: number, choiceLabel: string) => void;
  onOpenSettings: () => void;
  onChangeZoom: (nextZoom: number) => void;
  onViewportWidthChange?: (width: number) => void;
  highlightedSentence?: { paperId: string; sentence: string; nonce: number } | null;
  jumpTargetPara?: { paperId: string; paraId: string; quote?: string; nonce: number } | null;
  enrichingAi?: boolean;
  onTriggerAiEnrich?: () => void;
  onJumpToQuestion?: (questionNumber: number) => void;
  onBindQuestionPara?: (questionId: string, paraId: string | undefined) => void;
}

interface SelectedWordState {
  paraId: string;
  tokenId: string;
  word: string;
  sentence: string;
  localEntry: DictEntry | null;
  rect: { top: number; left: number };
}

interface SelectedCollocationState {
  collocation: CollocationMark;
  sentence: string;
  sentenceIndex: number;
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

function toConciseInlineGloss(rawMeaning: string): string {
  const firstClause = rawMeaning
    .replace(/^[a-z./]+\s+/i, '')
    .split(/[；;，,（(]/)[0]
    .trim();
  const base = firstClause || rawMeaning.trim();
  return base.length > 10 ? `${base.slice(0, 10)}…` : base;
}

export const PaperViewport: React.FC<PaperViewportProps> = ({
  paper,
  paperTheme,
  studyMode,
  zoom,
  settings,
  strokesByPara,
  showInk,
  drawTool,
  penColor,
  highlighterColor,
  allowFingerDraw,
  onAddStroke,
  onEraseStrokes,
  vocabMaps,
  onSetWordMastery,
  onSetCollocationMastery,
  onTogglePinWordGloss,
  onAnalyzeSentence,
  onToggleCollapsePinnedNote,
  onDeletePinnedNote,
  onSelectBlankAnswer,
  onOpenSettings,
  onChangeZoom,
  onViewportWidthChange,
  highlightedSentence,
  jumpTargetPara,
  enrichingAi,
  onTriggerAiEnrich,
  onJumpToQuestion,
  onBindQuestionPara,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const penSessionRef = useRef(createPenSessionState());

  // 双指捏合缩放仅作用于纸面区域
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  // 长按句子拆解定时器
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [paperHeight, setPaperHeight] = useState<number>(1120);
  const [selectedWord, setSelectedWord] = useState<SelectedWordState | null>(null);
  const [wordAiResult, setWordAiResult] = useState<WordContextExplanation | null>(null);
  const [wordAiLoading, setWordAiLoading] = useState(false);
  const [wordAiError, setWordAiError] = useState<string | null>(null);
  const [wordMissingApiKey, setWordMissingApiKey] = useState(false);

  const [selectedCollocation, setSelectedCollocation] = useState<SelectedCollocationState | null>(
    null
  );
  const [activeBlankNumber, setActiveBlankNumber] = useState<number | null>(null);
  const [flashedParaId, setFlashedParaId] = useState<string | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !onViewportWidthChange) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        onViewportWidthChange(entry.contentRect.width);
      }
    });
    ro.observe(el);
    onViewportWidthChange(el.clientWidth);
    return () => ro.disconnect();
  }, [onViewportWidthChange]);

  useEffect(() => {
    const el = paperRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => {
      setPaperHeight(Math.ceil(el.scrollHeight));
    });
    ro.observe(el);
    setPaperHeight(Math.ceil(el.scrollHeight));
    return () => ro.disconnect();
  }, [paper, studyMode]);

  // 切换试卷时清除旧弹窗状态
  useEffect(() => {
    setSelectedWord(null);
    setSelectedCollocation(null);
    setActiveBlankNumber(
      paper.paperType === 'banked_cloze' && paper.questions.length > 0
        ? paper.questions[0].number
        : null
    );
  }, [paper.id, paper.paperType, paper.questions.length]);

  // 从词搭本跳转原句定位滚动
  useEffect(() => {
    if (!highlightedSentence || highlightedSentence.paperId !== paper.id) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const targetEl = container.querySelector('[data-jump-match="true"]');
    if (targetEl instanceof HTMLElement) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedSentence, paper.id]);

  // 从答题卡题号反向定位滚动到对应短文/段落
  useEffect(() => {
    if (!jumpTargetPara || jumpTargetPara.paperId !== paper.id) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const paraEl = container.querySelector(`[data-para-id="${jumpTargetPara.paraId}"]`);
    if (paraEl instanceof HTMLElement) {
      paraEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlashedParaId(jumpTargetPara.paraId);
      const timer = window.setTimeout(() => {
        setFlashedParaId((prev) => (prev === jumpTargetPara.paraId ? null : prev));
      }, 2400);
      return () => window.clearTimeout(timer);
    }
  }, [jumpTargetPara, paper.id]);

  const parsedParagraphs = useMemo(() => {
    return paper.paragraphs.map((para) => {
      const paraCols = paper.collocations.filter((c) => c.paraId === para.id);
      return {
        ...para,
        sentences: parseParagraphSentences(
          para.id,
          para.text,
          paraCols,
          paper.paperType ?? 'reading'
        ),
      };
    });
  }, [paper.paragraphs, paper.collocations, paper.paperType]);

  const questionsByParaId = useMemo(() => {
    const map = new Map<string, typeof paper.questions>();
    for (const q of paper.questions) {
      if (!q.paraId) continue;
      const list = map.get(q.paraId) ?? [];
      list.push(q);
      map.set(q.paraId, list);
    }
    return map;
  }, [paper.questions]);

  const sectionStartByParaId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof paper.sections>[number]>();
    if (!paper.sections || paper.sections.length === 0) return map;
    for (const sec of paper.sections) {
      const firstParaId = sec.paraIds[0];
      if (firstParaId) map.set(firstParaId, sec);
    }
    return map;
  }, [paper.sections]);

  const wordPinnedGlossMap = useMemo(() => {
    const map = new Map<string, { id: string; content: string }>();
    for (const note of paper.pinnedNotes) {
      if (note.type === 'word') {
        map.set(note.targetKey, { id: note.id, content: note.content });
      }
    }
    return map;
  }, [paper.pinnedNotes]);

  const deskClasses =
    paperTheme === 'night'
      ? 'bg-slate-950'
      : paperTheme === 'sepia'
      ? 'bg-[#e7dec9]'
      : 'bg-[#e8edf4]';

  const sheetClasses =
    paperTheme === 'night'
      ? 'bg-[#17202e] text-slate-100 border-slate-800 shadow-2xl'
      : paperTheme === 'sepia'
      ? 'bg-[#faf4e6] text-[#33291d] border-[#e2d5b8] shadow-xl'
      : 'bg-white text-slate-900 border-slate-200/80 shadow-xl';

  const speakWord = (word: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-US';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const openWordLookupAtRect = useCallback(
    (
      targetRect: DOMRect,
      paraId: string,
      tokenId: string,
      rawWord: string,
      sentenceText: string
    ) => {
      const paneRect = scrollContainerRef.current?.getBoundingClientRect();
      const maxRight = paneRect ? paneRect.right : window.innerWidth;
      const minLeft = paneRect ? paneRect.left + 12 : 16;
      const localEntry = lookupLocalWord(rawWord);

      setSelectedCollocation(null);
      setWordAiResult(null);
      setWordAiError(null);
      setWordMissingApiKey(false);
      setSelectedWord({
        paraId,
        tokenId,
        word: rawWord,
        sentence: sentenceText.trim(),
        localEntry,
        rect: {
          top: Math.min(window.innerHeight - 310, Math.max(16, targetRect.bottom + 10)),
          left: Math.min(maxRight - 360, Math.max(minLeft, targetRect.left - 24)),
        },
      });
    },
    []
  );

  const openCollocationAtSentence = useCallback(
    (collocation: CollocationMark, sentenceText: string, sentenceIndex: number) => {
      setSelectedWord(null);
      setSelectedCollocation({
        collocation,
        sentence: sentenceText.trim(),
        sentenceIndex,
      });
    },
    []
  );

  const triggerSentenceAnalyze = useCallback(
    (paraId: string, sentenceIndex: number, sentenceText: string) => {
      setSelectedWord(null);
      setSelectedCollocation(null);
      onAnalyzeSentence(paraId, sentenceIndex, sentenceText.trim());
    },
    [onAnalyzeSentence]
  );

  const handleAskWordAi = async () => {
    if (!selectedWord) return;
    setWordAiLoading(true);
    setWordAiError(null);
    setWordMissingApiKey(false);

    try {
      const result = await explainWordInContext(selectedWord.word, selectedWord.sentence, settings);
      setWordAiResult(result);
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setWordMissingApiKey(true);
      }
      setWordAiError(err instanceof Error ? err.message : 'AI 语境深析失败，请重试。');
    } finally {
      setWordAiLoading(false);
    }
  };

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const effectiveAllowFingerDraw = !settings.stylusOnlyMode && allowFingerDraw;

  const startSentenceLongPress = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      paraId: string,
      sentenceIndex: number,
      sentenceText: string
    ) => {
      if (studyMode !== 'review' || effectiveAllowFingerDraw) return;
      if (e.pointerType !== 'touch' && e.pointerType !== 'mouse') return;
      if (penSessionRef.current.activePenId !== null) return;

      cancelLongPress();
      longPressOriginRef.current = { x: e.clientX, y: e.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        triggerSentenceAnalyze(paraId, sentenceIndex, sentenceText);
      }, 550);
    },
    [studyMode, effectiveAllowFingerDraw, cancelLongPress, triggerSentenceAnalyze]
  );

  const moveSentenceLongPress = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!longPressOriginRef.current || longPressTimerRef.current === null) return;
      const dist = Math.hypot(
        e.clientX - longPressOriginRef.current.x,
        e.clientY - longPressOriginRef.current.y
      );
      if (dist > 8) {
        cancelLongPress();
      }
    },
    [cancelLongPress]
  );

  // 双指捏合仅缩放左侧纸面区域
  const handleContainerTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && penSessionRef.current.activePenId === null) {
      pinchStartRef.current = {
        dist: getTouchDistance(e.touches[0], e.touches[1]),
        zoom,
      };
    }
  };

  const handleContainerTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      e.touches.length === 2 &&
      pinchStartRef.current &&
      penSessionRef.current.activePenId === null
    ) {
      const currentDist = getTouchDistance(e.touches[0], e.touches[1]);
      if (pinchStartRef.current.dist > 0) {
        const ratio = currentDist / pinchStartRef.current.dist;
        const nextZoom = Math.min(1.8, Math.max(0.55, +(pinchStartRef.current.zoom * ratio).toFixed(2)));
        onChangeZoom(nextZoom);
      }
    }
  };

  const handleContainerTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  const selectedWordVocab: VocabItem | undefined = selectedWord
    ? findWordVocabRecord(selectedWord.word, vocabMaps.wordItems)
    : undefined;

  const selectedColVocab: VocabItem | undefined = selectedCollocation
    ? vocabMaps.collocationItems.get(selectedCollocation.collocation.phrase.trim().toLowerCase())
    : undefined;

  const pinnedSentencesByPara = useMemo(() => {
    const map = new Map<string, PinnedNote[]>();
    if (studyMode !== 'review') return map;
    for (const note of paper.pinnedNotes) {
      if (note.type !== 'sentence') continue;
      const list = map.get(note.paraId) ?? [];
      list.push(note);
      map.set(note.paraId, list);
    }
    return map;
  }, [paper.pinnedNotes, studyMode]);

  const questionByNumber = useMemo(() => {
    const m = new Map<number, (typeof paper.questions)[number]>();
    for (const q of paper.questions) {
      m.set(q.number, q);
    }
    return m;
  }, [paper.questions]);

  const wordBankByLabel = useMemo(() => {
    const m = new Map<string, NonNullable<typeof paper.wordBank>[number]>();
    for (const wb of paper.wordBank ?? []) {
      m.set(wb.label.toUpperCase(), wb);
    }
    return m;
  }, [paper.wordBank]);

  return (
    <div
      ref={scrollContainerRef}
      onClick={() => {
        setSelectedWord(null);
        setSelectedCollocation(null);
      }}
      onTouchStart={handleContainerTouchStart}
      onTouchMove={handleContainerTouchMove}
      onTouchEnd={handleContainerTouchEnd}
      className={`relative flex-1 h-full overflow-auto thin-scrollbar p-3 sm:p-4 transition-colors print:hidden ${deskClasses}`}
    >
      {/* 缩放占位盒：固定逻辑宽度 800px * zoom，严禁内部文字重排换行 */}
      <div
        className="mx-auto relative"
        style={{
          width: `${PAPER_LOGIC_WIDTH * zoom}px`,
          height: `${paperHeight * zoom}px`,
        }}
      >
        <article
          ref={paperRef}
          style={{
            width: `${PAPER_LOGIC_WIDTH}px`,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className={`rounded-2xl border px-12 py-10 transition-colors ${sheetClasses}`}
        >
          {/* 卷头 */}
          <header
            className={`pb-6 mb-7 border-b ${
              paperTheme === 'night'
                ? 'border-slate-700/80'
                : paperTheme === 'sepia'
                ? 'border-[#dfd2b5]'
                : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-4 mb-3">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  studyMode === 'exam'
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {studyMode === 'exam'
                  ? '做题模式 · 纯净考场卷面 + 自由手写'
                  : '精读复盘模式 · 词搭着色 + 长难句 X 光透视'}
              </span>
              <span className="text-xs opacity-60">
                逻辑纸宽 800px · 2.5× 行距 · {paper.paragraphs.length} 段 / {paper.questions.length} 题
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight leading-snug">{paper.title}</h1>
            <p className="mt-2 text-xs opacity-65">
              {studyMode === 'exam'
                ? '考场模式已隐藏历史生词底色与固定搭配下划线；支持手写笔直接批注，轻点单词可秒查词义。'
                : '轻点单词可标熟知度或 AI 语境深析；点击蓝色虚线搭配可收藏；长按句子或点击句末「拆」可做语法拆解。'}
            </p>

            {/* 极速本地秒开后的 AI 增量补全提示条 */}
            {(enrichingAi ||
              (paper.aiStatus === 'local_only' &&
                paper.questions.some((q) => !q.answer))) &&
              onTriggerAiEnrich && (
                <div
                  className={`mt-3 rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    paperTheme === 'night'
                      ? 'border-indigo-800/80 bg-indigo-950/50 text-indigo-200'
                      : 'border-indigo-200 bg-indigo-50/70 text-indigo-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {enrichingAi ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                        <span>后台正在 AI 补全答案、原文定位与高频搭配，您可立即手写或做题...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                        <span>已通过本地划分秒开本篇；如需自动补全标准答案、段落精确定位与固定搭配：</span>
                      </>
                    )}
                  </div>
                  {!enrichingAi && (
                    <button
                      type="button"
                      onClick={onTriggerAiEnrich}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
                    >
                      AI 一键补全本篇
                    </button>
                  )}
                </div>
              )}
          </header>

          {/* 选词填空（Banked Cloze）备选词池 + 精读模式词性分桶 */}
          {paper.paperType === 'banked_cloze' && paper.wordBank && paper.wordBank.length > 0 && (
            <BankedClozeBar
              wordBank={paper.wordBank}
              questions={paper.questions}
              activeBlankNumber={activeBlankNumber}
              studyMode={studyMode}
              paperTheme={paperTheme}
              submitted={Boolean(paper.submitted)}
              onSelectWordForActiveBlank={(label) => {
                if (activeBlankNumber === null || !onSelectBlankAnswer) return;
                onSelectBlankAnswer(activeBlankNumber, label);
                // 自动跳至下一处未填空格
                const nextUnfilled = paper.questions.find(
                  (q) => q.number > activeBlankNumber && !q.userChoice
                );
                if (nextUnfilled) {
                  setActiveBlankNumber(nextUnfilled.number);
                }
              }}
            />
          )}

          {/* 段落主体：Memoized + 事件委托，添加笔迹/查词/跳题时零无关段落重渲染 */}
          <div className="space-y-8">
            {parsedParagraphs.map((para, pIdx) => {
              const sectionStart = sectionStartByParaId.get(para.id);
              const showSectionBanner =
                Boolean(sectionStart) && (paper.sections?.length ?? 0) > 1;
              const isFlashed = flashedParaId === para.id;

              return (
                <ParagraphSectionCard
                  key={para.id}
                  paperId={paper.id}
                  paraId={para.id}
                  pIdx={pIdx}
                  sentences={para.sentences}
                  paperTheme={paperTheme}
                  studyMode={studyMode}
                  submitted={Boolean(paper.submitted)}
                  paraStrokes={strokesByPara[para.id] ?? EMPTY_STROKES}
                  paraPinnedSentences={pinnedSentencesByPara.get(para.id) ?? EMPTY_NOTES}
                  linkedQuestions={questionsByParaId.get(para.id) ?? EMPTY_QUESTIONS}
                  allQuestions={paper.questions}
                  sectionStart={showSectionBanner ? sectionStart : undefined}
                  isFlashed={isFlashed}
                  flashQuote={isFlashed ? jumpTargetPara?.quote : undefined}
                  highlightedSentenceText={
                    highlightedSentence?.paperId === paper.id
                      ? highlightedSentence.sentence
                      : undefined
                  }
                  selectedTokenId={selectedWord?.paraId === para.id ? selectedWord.tokenId : null}
                  activeBlankNumber={paper.paperType === 'banked_cloze' ? activeBlankNumber : null}
                  effectiveAllowFingerDraw={effectiveAllowFingerDraw}
                  drawTool={drawTool}
                  penColor={penColor}
                  highlighterColor={highlighterColor}
                  showInk={showInk}
                  allowFingerDraw={allowFingerDraw}
                  settings={settings}
                  penSessionRef={penSessionRef}
                  vocabMaps={vocabMaps}
                  wordPinnedGlossMap={wordPinnedGlossMap}
                  questionByNumber={questionByNumber}
                  wordBankByLabel={wordBankByLabel}
                  onAddStroke={onAddStroke}
                  onEraseStrokes={onEraseStrokes}
                  onToggleCollapsePinnedNote={onToggleCollapsePinnedNote}
                  onDeletePinnedNote={onDeletePinnedNote}
                  onSelectBlankNumber={setActiveBlankNumber}
                  onOpenWord={openWordLookupAtRect}
                  onOpenCollocation={openCollocationAtSentence}
                  onAnalyzeSentence={triggerSentenceAnalyze}
                  onStartSentenceLongPress={startSentenceLongPress}
                  onMoveSentenceLongPress={moveSentenceLongPress}
                  onCancelSentenceLongPress={cancelLongPress}
                  onJumpToQuestion={onJumpToQuestion}
                  onBindQuestionPara={onBindQuestionPara}
                />
              );
            })}
          </div>
        </article>
      </div>

      {/* 混合查词悬浮卡 */}
      {selectedWord && (
        <WordPopover
          word={selectedWord.word}
          sentence={selectedWord.sentence}
          position={selectedWord.rect}
          localEntry={selectedWord.localEntry}
          vocabRecord={selectedWordVocab}
          aiResult={wordAiResult}
          aiLoading={wordAiLoading}
          aiError={wordAiError}
          isMissingApiKey={wordMissingApiKey}
          isPinnedInline={wordPinnedGlossMap.has(selectedWord.tokenId)}
          onSpeak={speakWord}
          onSetMastery={(level) => {
            const basicMeaning =
              wordAiResult?.contextMeaning ||
              selectedWord.localEntry?.meaning ||
              selectedWordVocab?.basicMeaning ||
              '自定义生词';
            const aiNotes = wordAiResult
              ? `${wordAiResult.pos ? `(${wordAiResult.pos}) ` : ''}${wordAiResult.contextMeaning}${
                  wordAiResult.polysemyTip ? `；${wordAiResult.polysemyTip}` : ''
                }`
              : undefined;
            void onSetWordMastery({
              word: selectedWord.word,
              sentence: selectedWord.sentence,
              level,
              phonetic: wordAiResult?.phonetic || selectedWord.localEntry?.phonetic,
              basicMeaning,
              aiNotes,
            });
          }}
          onAskAi={handleAskWordAi}
          onTogglePinInline={() => {
            const rawMeaning =
              wordAiResult?.contextMeaning ||
              selectedWord.localEntry?.meaning ||
              selectedWordVocab?.basicMeaning ||
              selectedWord.word;
            onTogglePinWordGloss({
              paraId: selectedWord.paraId,
              tokenId: selectedWord.tokenId,
              word: selectedWord.word,
              meaning: toConciseInlineGloss(rawMeaning),
            });
          }}
          onOpenSettings={() => {
            setSelectedWord(null);
            onOpenSettings();
          }}
          onClose={() => setSelectedWord(null)}
        />
      )}

      {/* 精读模式：固定搭配弹窗 */}
      {selectedCollocation && (
        <CollocationPopover
          collocation={selectedCollocation.collocation}
          vocabRecord={selectedColVocab}
          onSetMastery={(level) => {
            void onSetCollocationMastery({
              collocation: selectedCollocation.collocation,
              sentence: selectedCollocation.sentence,
              level,
            });
          }}
          onInspectWord={(w, rect) => {
            const { collocation, sentence } = selectedCollocation;
            openWordLookupAtRect(
              rect,
              collocation.paraId,
              `col-${collocation.id}-${w.toLowerCase()}`,
              w,
              sentence
            );
          }}
          onAnalyzeSentence={() => {
            const { collocation, sentence, sentenceIndex } = selectedCollocation;
            setSelectedCollocation(null);
            onAnalyzeSentence(collocation.paraId, sentenceIndex, sentence);
          }}
          onClose={() => setSelectedCollocation(null)}
        />
      )}
    </div>
  );
};

interface ParagraphSectionCardProps {
  paperId: string;
  paraId: string;
  pIdx: number;
  sentences: SentenceSegment[];
  paperTheme: PaperTheme;
  studyMode: StudyMode;
  submitted: boolean;
  paraStrokes: InkStroke[];
  paraPinnedSentences: PinnedNote[];
  linkedQuestions: ExamQuestion[];
  allQuestions: ExamQuestion[];
  sectionStart?: PaperSection;
  isFlashed: boolean;
  flashQuote?: string;
  highlightedSentenceText?: string;
  selectedTokenId: string | null;
  activeBlankNumber: number | null;
  effectiveAllowFingerDraw: boolean;
  drawTool: DrawTool;
  penColor: string;
  highlighterColor: string;
  showInk: boolean;
  allowFingerDraw: boolean;
  settings: AppSettings;
  penSessionRef: React.MutableRefObject<PenSessionSharedState>;
  vocabMaps: VocabLookupMaps;
  wordPinnedGlossMap: Map<string, { id: string; content: string }>;
  questionByNumber: Map<number, ExamQuestion>;
  wordBankByLabel: Map<string, WordBankItem>;
  onAddStroke: (stroke: InkStroke) => void;
  onEraseStrokes: (paraId: string, strokeIds: string[]) => void;
  onToggleCollapsePinnedNote: (noteId: string) => void;
  onDeletePinnedNote: (noteId: string) => void;
  onSelectBlankNumber: (num: number) => void;
  onOpenWord: (
    targetRect: DOMRect,
    paraId: string,
    tokenId: string,
    rawWord: string,
    sentenceText: string
  ) => void;
  onOpenCollocation: (
    collocation: CollocationMark,
    sentenceText: string,
    sentenceIndex: number
  ) => void;
  onAnalyzeSentence: (paraId: string, sentenceIndex: number, sentenceText: string) => void;
  onStartSentenceLongPress: (
    e: React.PointerEvent<HTMLElement>,
    paraId: string,
    sentenceIndex: number,
    sentenceText: string
  ) => void;
  onMoveSentenceLongPress: (e: React.PointerEvent<HTMLElement>) => void;
  onCancelSentenceLongPress: () => void;
  onJumpToQuestion?: (questionNumber: number) => void;
  onBindQuestionPara?: (questionId: string, paraId: string | undefined) => void;
}

const ParagraphSectionCard: React.FC<ParagraphSectionCardProps> = memo(
  ({
    paperId,
    paraId,
    pIdx,
    sentences,
    paperTheme,
    studyMode,
    submitted,
    paraStrokes,
    paraPinnedSentences,
    linkedQuestions,
    allQuestions,
    sectionStart,
    isFlashed,
    flashQuote,
    highlightedSentenceText,
    selectedTokenId,
    activeBlankNumber,
    effectiveAllowFingerDraw,
    drawTool,
    penColor,
    highlighterColor,
    showInk,
    allowFingerDraw,
    settings,
    penSessionRef,
    vocabMaps,
    wordPinnedGlossMap,
    questionByNumber,
    wordBankByLabel,
    onAddStroke,
    onEraseStrokes,
    onToggleCollapsePinnedNote,
    onDeletePinnedNote,
    onSelectBlankNumber,
    onOpenWord,
    onOpenCollocation,
    onAnalyzeSentence,
    onStartSentenceLongPress,
    onMoveSentenceLongPress,
    onCancelSentenceLongPress,
    onJumpToQuestion,
    onBindQuestionPara,
  }) => {
    const sentenceByIndex = useMemo(() => {
      const m = new Map<number, SentenceSegment>();
      for (const s of sentences) m.set(s.sentenceIndex, s);
      return m;
    }, [sentences]);

    const collocationById = useMemo(() => {
      const m = new Map<string, CollocationMark>();
      for (const s of sentences) {
        for (const sp of s.spans) {
          if (sp.collocation) m.set(sp.collocation.id, sp.collocation);
        }
      }
      return m;
    }, [sentences]);

    // 事件委托：段落级单 handler 接管所有划词、搭配、空格选择与拆句按钮，消除上千个闭包分配
    const handleParagraphClick = (e: React.MouseEvent<HTMLParagraphElement>) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const analyzeBtn = target.closest('[data-sentence-analyze-btn]') as HTMLElement | null;
      if (analyzeBtn) {
        e.stopPropagation();
        const sIdx = Number(analyzeBtn.dataset.sentenceIndex ?? '0');
        const sent = sentenceByIndex.get(sIdx);
        if (sent) onAnalyzeSentence(paraId, sIdx, sent.raw.trim());
        return;
      }

      const blankBtn = target.closest('[data-blank-num]') as HTMLElement | null;
      if (blankBtn) {
        e.stopPropagation();
        if (effectiveAllowFingerDraw) return;
        onSelectBlankNumber(Number(blankBtn.dataset.blankNum));
        return;
      }

      const colEl = target.closest('[data-col-id]') as HTMLElement | null;
      if (colEl && studyMode === 'review' && !effectiveAllowFingerDraw) {
        e.stopPropagation();
        const col = collocationById.get(colEl.dataset.colId ?? '');
        const sentEl = colEl.closest('[data-sentence-index]') as HTMLElement | null;
        const sIdx = Number(sentEl?.dataset.sentenceIndex ?? '0');
        const sent = sentenceByIndex.get(sIdx);
        if (col && sent) {
          onOpenCollocation(col, sent.raw, sIdx);
          return;
        }
      }

      const tokEl = target.closest('[data-token-id]') as HTMLElement | null;
      if (tokEl) {
        e.stopPropagation();
        if (effectiveAllowFingerDraw) return;
        const tokenId = tokEl.dataset.tokenId ?? '';
        const wordRaw = tokEl.dataset.wordRaw ?? tokEl.textContent ?? '';
        const sIdx = Number(tokEl.dataset.sentenceIndex ?? '0');
        const sent = sentenceByIndex.get(sIdx);
        onOpenWord(
          tokEl.getBoundingClientRect(),
          paraId,
          tokenId,
          wordRaw,
          sent?.raw ?? ''
        );
      }
    };

    const handleParagraphPointerDown = (e: React.PointerEvent<HTMLParagraphElement>) => {
      if (studyMode !== 'review' || effectiveAllowFingerDraw) return;
      const target = e.target as HTMLElement | null;
      const sentEl = target?.closest('[data-sentence-index]') as HTMLElement | null;
      if (!sentEl) return;
      const sIdx = Number(sentEl.dataset.sentenceIndex ?? '0');
      const sent = sentenceByIndex.get(sIdx);
      if (sent) {
        onStartSentenceLongPress(e, paraId, sIdx, sent.raw);
      }
    };

    const flashQuoteLower = flashQuote?.toLowerCase().slice(0, 32);

    return (
      <section
        data-para-id={paraId}
        className={`relative group rounded-xl transition-all ${
          isFlashed ? 'ring-2 ring-sky-400 bg-sky-400/10 p-1.5 -m-1.5' : ''
        }`}
      >
        {sectionStart && (
          <div
            className={`mb-3 px-3.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
              paperTheme === 'night'
                ? 'border-sky-800/80 bg-sky-950/40 text-sky-200'
                : 'border-sky-200 bg-sky-50/80 text-sky-900'
            }`}
          >
            <span className="text-xs font-bold">📄 {sectionStart.title}</span>
            {sectionStart.questionNumbers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] opacity-75">对应题号：</span>
                {sectionStart.questionNumbers.map((qNum) => (
                  <button
                    key={qNum}
                    type="button"
                    onClick={() => onJumpToQuestion?.(qNum)}
                    className="px-2 py-0.5 rounded-md bg-sky-600/15 hover:bg-sky-600 hover:text-white text-sky-700 dark:text-sky-300 text-[11px] font-bold transition-colors"
                    title={`点击跳转到第 ${qNum} 题作答`}
                  >
                    Q{qNum}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 段落编号 + 关联题号标记条 */}
        <div className="mb-1 flex flex-wrap items-center gap-1.5 select-none">
          <span
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold ${
              paperTheme === 'night'
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            P{pIdx + 1}
          </span>

          {linkedQuestions.map((lq) => (
            <button
              key={lq.id}
              type="button"
              onClick={() => onJumpToQuestion?.(lq.number)}
              title={`第 ${lq.number} 题定位到本段（点击右侧跳转至第 ${lq.number} 题）`}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors ${
                lq.paraMatchSource === 'manual'
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : lq.paraMatchSource === 'ai'
                  ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-sky-400/60 bg-sky-500/15 text-sky-700 dark:text-sky-300'
              }`}
            >
              <span>对应 Q{lq.number}</span>
              {lq.userChoice && <span className="opacity-75">· {lq.userChoice}</span>}
            </button>
          ))}

          {allQuestions.length > 0 && onBindQuestionPara && (
            <select
              value=""
              onChange={(e) => {
                const qId = e.target.value;
                if (!qId) return;
                onBindQuestionPara(qId, paraId);
              }}
              aria-label={`为 P${pIdx + 1} 绑定题号`}
              className={`px-1.5 py-0.5 rounded border text-[10px] font-medium outline-none opacity-65 hover:opacity-100 cursor-pointer ${
                paperTheme === 'night'
                  ? 'border-slate-700 bg-slate-900 text-slate-300'
                  : 'border-slate-200 bg-white/80 text-slate-600'
              }`}
            >
              <option value="">+ 标记题号</option>
              {allQuestions.map((q) => (
                <option key={q.id} value={q.id}>
                  Q{q.number}
                  {q.paraId === paraId
                    ? ' (已在本段)'
                    : q.paraId
                    ? ` (原:${q.paraId.toUpperCase()})`
                    : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <ParagraphInkLayer
          paperId={paperId}
          paraId={paraId}
          paperTheme={paperTheme}
          strokes={paraStrokes}
          showInk={showInk}
          drawTool={drawTool}
          penColor={penColor}
          highlighterColor={highlighterColor}
          allowFingerDraw={allowFingerDraw}
          settings={settings}
          penSessionRef={penSessionRef}
          onAddStroke={onAddStroke}
          onEraseStrokes={onEraseStrokes}
        >
          <p
            onClick={handleParagraphClick}
            onPointerDown={handleParagraphPointerDown}
            onPointerMove={onMoveSentenceLongPress}
            onPointerUp={onCancelSentenceLongPress}
            onPointerCancel={onCancelSentenceLongPress}
            className="font-paper paper-paragraph-text text-justify select-none"
          >
            {sentences.map((sent) => {
              const isVocabJumpTarget =
                Boolean(highlightedSentenceText) &&
                sent.raw.trim() === highlightedSentenceText!.trim();
              const isQuestionQuoteTarget =
                Boolean(flashQuoteLower) &&
                sent.raw.toLowerCase().includes(flashQuoteLower!);
              const isJumpTarget = isVocabJumpTarget || isQuestionQuoteTarget;

              return (
                <span
                  key={`${paraId}-sent-${sent.sentenceIndex}`}
                  data-para-id={paraId}
                  data-sentence-index={sent.sentenceIndex}
                  data-jump-match={isJumpTarget ? 'true' : undefined}
                  className={
                    isJumpTarget
                      ? 'rounded bg-sky-300/35 ring-2 ring-sky-400/70 transition-all'
                      : undefined
                  }
                >
                  {sent.spans.map((span) => {
                    const isReviewCollocation =
                      studyMode === 'review' && Boolean(span.collocation);
                    const colVocab = span.collocation
                      ? vocabMaps.collocationItems.get(
                          span.collocation.phrase.trim().toLowerCase()
                        )
                      : undefined;

                    let colClass = '';
                    if (isReviewCollocation) {
                      const levelTone =
                        colVocab?.level === 1
                          ? 'bg-rose-200/70 dark:bg-rose-500/30'
                          : colVocab?.level === 2
                          ? 'bg-amber-200/70 dark:bg-amber-500/30'
                          : 'bg-sky-400/10';
                      colClass = `border-b-2 border-dashed border-sky-400/90 ${levelTone} rounded-sm px-0.5 cursor-pointer`;
                    }

                    return (
                      <span
                        key={span.id}
                        data-col-id={isReviewCollocation ? span.collocation?.id : undefined}
                        className={colClass || undefined}
                        title={
                          isReviewCollocation && span.collocation
                            ? `固定搭配：${span.collocation.phrase}（${span.collocation.meaning}）`
                            : undefined
                        }
                      >
                        {span.tokens.map((tok) => {
                          if (tok.isBlank && tok.blankNumber !== undefined) {
                            const blankNum = tok.blankNumber;
                            const q = questionByNumber.get(blankNum);
                            const chosenLabel = q?.userChoice?.toUpperCase();
                            const chosenWord = chosenLabel
                              ? wordBankByLabel.get(chosenLabel)
                              : undefined;
                            const isBlankActive = activeBlankNumber === blankNum;
                            const isCorrect =
                              submitted &&
                              chosenLabel &&
                              q?.answer.toUpperCase() === chosenLabel;
                            const isWrong = submitted && Boolean(q) && !isCorrect;

                            return (
                              <button
                                key={tok.id}
                                type="button"
                                data-blank-num={blankNum}
                                className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-lg border font-sans text-xs font-semibold align-baseline transition-all ${
                                  isCorrect
                                    ? 'border-emerald-500 bg-emerald-100 text-emerald-800'
                                    : isWrong
                                    ? 'border-rose-400 bg-rose-100 text-rose-800'
                                    : isBlankActive
                                    ? 'border-sky-500 bg-sky-100 text-sky-900 ring-2 ring-sky-400/40'
                                    : chosenWord
                                    ? 'border-sky-300 bg-sky-50 text-sky-800'
                                    : 'border-dashed border-slate-400 bg-slate-100/70 text-slate-700'
                                }`}
                                title={
                                  isWrong && q
                                    ? `正确答案：${q.answer}) ${
                                        wordBankByLabel.get(q.answer.toUpperCase())?.word ?? ''
                                      }`
                                    : '点击选中此空，然后在上方备选词库点选词汇'
                                }
                              >
                                <span>[{blankNum}]</span>
                                {chosenWord && (
                                  <span className="font-paper font-bold">
                                    {chosenLabel}. {chosenWord.word}
                                  </span>
                                )}
                                {isWrong && q && (
                                  <span className="text-[10px] text-emerald-700 font-bold">
                                    (正:{q.answer})
                                  </span>
                                )}
                              </button>
                            );
                          }

                          if (!tok.isWord) {
                            return <React.Fragment key={tok.id}>{tok.text}</React.Fragment>;
                          }

                          const wordVocab =
                            studyMode === 'review'
                              ? findWordVocabRecord(tok.text, vocabMaps.wordItems)
                              : undefined;
                          const inlineGloss =
                            studyMode === 'review' ? wordPinnedGlossMap.get(tok.id) : undefined;

                          let masteryTone = '';
                          if (wordVocab?.level === 1) {
                            masteryTone =
                              paperTheme === 'night'
                                ? 'bg-rose-500/30 text-rose-100'
                                : 'bg-rose-200/75 text-slate-900';
                          } else if (wordVocab?.level === 2) {
                            masteryTone =
                              paperTheme === 'night'
                                ? 'bg-amber-500/30 text-amber-100'
                                : 'bg-amber-200/75 text-slate-900';
                          }

                          const isSelectedToken = selectedTokenId === tok.id;

                          return (
                            <span
                              key={tok.id}
                              data-word={tok.cleanWord}
                              data-word-raw={tok.text}
                              data-token-id={tok.id}
                              data-para-id={paraId}
                              data-sentence-index={sent.sentenceIndex}
                              className={`${
                                inlineGloss ? 'relative inline-block' : ''
                              } cursor-pointer rounded px-[1.5px] transition-colors ${
                                isSelectedToken
                                  ? 'bg-amber-300/80 text-slate-900'
                                  : masteryTone
                                  ? masteryTone
                                  : paperTheme === 'night'
                                  ? 'hover:bg-sky-500/25'
                                  : 'hover:bg-sky-100/90'
                              }`}
                            >
                              {inlineGloss && (
                                <span className="pointer-events-none select-none absolute left-1/2 -translate-x-1/2 -top-3.5 whitespace-nowrap px-1.5 py-[1px] rounded bg-indigo-600/90 text-white font-sans text-[10px] leading-tight font-medium shadow-xs z-10">
                                  {inlineGloss.content}
                                </span>
                              )}
                              {tok.text}
                            </span>
                          );
                        })}
                      </span>
                    );
                  })}

                  {studyMode === 'review' && (
                    <button
                      type="button"
                      data-sentence-analyze-btn="true"
                      data-sentence-index={sent.sentenceIndex}
                      title="AI 长难句 X 光拆解"
                      className="inline-flex items-center gap-0.5 ml-1 mr-1.5 px-1.5 py-0.5 align-middle rounded-md border border-indigo-300/80 bg-indigo-50/90 hover:bg-indigo-100 text-indigo-600 font-sans text-[10px] font-semibold leading-none transition-colors"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>拆</span>
                    </button>
                  )}
                </span>
              );
            })}
          </p>
        </ParagraphInkLayer>

        {paraPinnedSentences.length > 0 && (
          <div className="space-y-2">
            {paraPinnedSentences.map((note) => (
              <PinnedSentenceCard
                key={note.id}
                note={note}
                paperTheme={paperTheme}
                onToggleCollapse={onToggleCollapsePinnedNote}
                onDelete={onDeletePinnedNote}
              />
            ))}
          </div>
        )}
      </section>
    );
  }
);

ParagraphSectionCard.displayName = 'ParagraphSectionCard';
