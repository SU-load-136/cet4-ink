import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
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
  InkStroke,
  MasteryLevel,
  PaperTheme,
  StudyMode,
  VocabItem,
  WordContextExplanation,
} from '../types';
import { parseParagraphSentences } from '../utils/textTokenizer';
import { BankedClozeBar } from './BankedClozeBar';
import { CollocationPopover } from './CollocationPopover';
import { createPenSessionState, ParagraphInkLayer } from './ParagraphInkLayer';
import { PinnedSentenceCard } from './PinnedSentenceCard';
import { WordPopover } from './WordPopover';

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
  }, [paper.id, paper.paperType, paper.questions]);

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

  const openWordLookupAtRect = (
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
  };

  const handleWordClick = (
    e: React.MouseEvent<HTMLSpanElement>,
    paraId: string,
    tokenId: string,
    rawWord: string,
    sentenceText: string,
    parentCollocation?: CollocationMark,
    sentenceIndex = 0
  ) => {
    e.stopPropagation();
    // 书写或开启手指书写模式时，不弹出查词浮卡
    if (effectiveAllowFingerDraw) return;

    // 精读模式下点击带虚下划线的固定搭配文字，优先弹出固定搭配卡片（可在卡片内再点查单个词）
    if (studyMode === 'review' && parentCollocation) {
      setSelectedWord(null);
      setSelectedCollocation({
        collocation: parentCollocation,
        sentence: sentenceText.trim(),
        sentenceIndex,
      });
      return;
    }

    openWordLookupAtRect(
      e.currentTarget.getBoundingClientRect(),
      paraId,
      tokenId,
      rawWord,
      sentenceText
    );
  };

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

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  };

  const startSentenceLongPress = (
    e: React.PointerEvent<HTMLSpanElement>,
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
      setSelectedWord(null);
      setSelectedCollocation(null);
      onAnalyzeSentence(paraId, sentenceIndex, sentenceText.trim());
    }, 550);
  };

  const moveSentenceLongPress = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!longPressOriginRef.current || longPressTimerRef.current === null) return;
    const dist = Math.hypot(
      e.clientX - longPressOriginRef.current.x,
      e.clientY - longPressOriginRef.current.y
    );
    if (dist > 8) {
      cancelLongPress();
    }
  };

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

  const effectiveAllowFingerDraw = !settings.stylusOnlyMode && allowFingerDraw;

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

          {/* 段落主体：每段独立 <section data-para-id>，内含文本+SVG手写容器 与 段下贴纸 */}
          <div className="space-y-8">
            {parsedParagraphs.map((para, pIdx) => {
              const paraStrokes = strokesByPara[para.id] ?? [];
              const paraPinnedSentences =
                studyMode === 'review'
                  ? paper.pinnedNotes.filter((n) => n.paraId === para.id && n.type === 'sentence')
                  : [];

              return (
                <section key={para.id} data-para-id={para.id} className="relative group">
                  <div
                    className={`absolute -left-8 top-3 text-[11px] font-bold select-none opacity-45 ${
                      paperTheme === 'night' ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    P{pIdx + 1}
                  </div>

                  {/* 文本层 + 贴合段落的 SVG 手写层（与段下贴纸解耦，展开贴纸时下方段落零偏移同步下移） */}
                  <ParagraphInkLayer
                    paperId={paper.id}
                    paraId={para.id}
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
                    <p className="font-paper paper-paragraph-text text-justify select-none">
                      {para.sentences.map((sent) => {
                        const isJumpTarget =
                          highlightedSentence?.paperId === paper.id &&
                          sent.raw.trim() === highlightedSentence.sentence.trim();

                        return (
                          <span
                            key={`${para.id}-sent-${sent.sentenceIndex}`}
                            data-para-id={para.id}
                            data-sentence-index={sent.sentenceIndex}
                            data-jump-match={isJumpTarget ? 'true' : undefined}
                            onPointerDown={(e) =>
                              startSentenceLongPress(e, para.id, sent.sentenceIndex, sent.raw)
                            }
                            onPointerMove={moveSentenceLongPress}
                            onPointerUp={cancelLongPress}
                            onPointerCancel={cancelLongPress}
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
                                  onClick={
                                    isReviewCollocation &&
                                    span.collocation &&
                                    !effectiveAllowFingerDraw
                                      ? (e) => {
                                          e.stopPropagation();
                                          setSelectedWord(null);
                                          setSelectedCollocation({
                                            collocation: span.collocation!,
                                            sentence: sent.raw.trim(),
                                            sentenceIndex: sent.sentenceIndex,
                                          });
                                        }
                                      : undefined
                                  }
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
                                      const isSubmitted = Boolean(paper.submitted);
                                      const isCorrect =
                                        isSubmitted &&
                                        chosenLabel &&
                                        q?.answer.toUpperCase() === chosenLabel;
                                      const isWrong = isSubmitted && Boolean(q) && !isCorrect;

                                      return (
                                        <button
                                          key={tok.id}
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (effectiveAllowFingerDraw) return;
                                            setActiveBlankNumber(blankNum);
                                          }}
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
                                      studyMode === 'review'
                                        ? wordPinnedGlossMap.get(tok.id)
                                        : undefined;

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

                                    const isSelectedToken = selectedWord?.tokenId === tok.id;

                                    return (
                                      <span
                                        key={tok.id}
                                        data-word={tok.cleanWord}
                                        data-token-id={tok.id}
                                        data-para-id={para.id}
                                        data-sentence-index={sent.sentenceIndex}
                                        onClick={(e) =>
                                          handleWordClick(
                                            e,
                                            para.id,
                                            tok.id,
                                            tok.text,
                                            sent.raw,
                                            span.collocation,
                                            sent.sentenceIndex
                                          )
                                        }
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

                            {/* 精读复盘模式：句末轻量 X 光拆解触发按钮 */}
                            {studyMode === 'review' && (
                              <button
                                type="button"
                                data-sentence-analyze-btn="true"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedWord(null);
                                  setSelectedCollocation(null);
                                  onAnalyzeSentence(para.id, sent.sentenceIndex, sent.raw.trim());
                                }}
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

                  {/* 钉在段下的可折叠语法便利贴（处于 SVG 之下，展开/收起时下方段落与笔迹同步零偏移下移） */}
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
