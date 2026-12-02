import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Loader2,
  MapPin,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  DrawerTab,
  ExamPaper,
  ExamQuestion,
  MasteryLevel,
  PaperTheme,
  SentenceAnalysis,
  StudyMode,
  SynonymPair,
  VocabItem,
} from '../types';
import { AiAnalysisPanel, type ActiveSentenceTarget } from './AiAnalysisPanel';
import { SynonymPanel } from './SynonymPanel';
import { VocabNotebookPanel } from './VocabNotebookPanel';

interface RightDrawerProps {
  paper: ExamPaper;
  paperTheme: PaperTheme;
  studyMode: StudyMode;
  isLandscape: boolean;
  activeTab: DrawerTab;
  onChangeTab: (tab: DrawerTab) => void;
  // 答题卡
  onSelectAnswer: (questionId: string, choice: string) => void;
  onChangeReason: (questionId: string, reason: string) => void;
  onSubmitPaper: () => void;
  onResetPaper: () => void;
  focusedQuestion?: { id: string; nonce: number } | null;
  onJumpToPara?: (paraId: string, quote?: string) => void;
  onBindQuestionPara?: (questionId: string, paraId: string | undefined) => void;
  enrichingAi?: boolean;
  onTriggerAiEnrich?: () => void;
  // 同义替换
  synonymsLoading: boolean;
  synonymsError: string | null;
  synonymsMissingKey: boolean;
  onExtractSynonyms: () => void;
  onSaveSynonymToVocab: (pair: SynonymPair) => void;
  // AI 精析
  activeSentenceTarget: ActiveSentenceTarget | null;
  sentenceAnalysis: SentenceAnalysis | null;
  sentenceLoading: boolean;
  sentenceError: string | null;
  sentenceMissingApiKey: boolean;
  isSentencePinned: boolean;
  onTogglePinSentence: () => void;
  onRetrySentenceAnalysis: () => void;
  onOpenSettings: () => void;
  // 词搭本 & 复习单
  vocabItems: VocabItem[];
  onUpdateVocabLevel: (key: string, level: MasteryLevel) => void;
  onDeleteVocabItem: (key: string) => void;
  onJumpToContext: (paperId: string, sentence: string) => void;
  onOpenReviewSheet: () => void;
}

export const RightDrawer: React.FC<RightDrawerProps> = ({
  paper,
  paperTheme,
  studyMode,
  isLandscape,
  activeTab,
  onChangeTab,
  // 答题卡交互 & 双向定位
  onSelectAnswer,
  onChangeReason,
  onSubmitPaper,
  onResetPaper,
  focusedQuestion,
  onJumpToPara,
  onBindQuestionPara,
  enrichingAi,
  onTriggerAiEnrich,
  synonymsLoading,
  synonymsError,
  synonymsMissingKey,
  onExtractSynonyms,
  onSaveSynonymToVocab,
  activeSentenceTarget,
  sentenceAnalysis,
  sentenceLoading,
  sentenceError,
  sentenceMissingApiKey,
  isSentencePinned,
  onTogglePinSentence,
  onRetrySentenceAnalysis,
  onOpenSettings,
  vocabItems,
  onUpdateVocabLevel,
  onDeleteVocabItem,
  onJumpToContext,
  onOpenReviewSheet,
}) => {
  // 竖屏半屏高度可切换：标准半屏(45dvh) / 扩展(68dvh)
  const [portraitTall, setPortraitTall] = useState(false);
  const [activeSectionFilter, setActiveSectionFilter] = useState<string>('all');
  const [flashedQuestionId, setFlashedQuestionId] = useState<string | null>(null);
  const answerScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveSectionFilter('all');
  }, [paper.id]);

  useEffect(() => {
    if (!focusedQuestion) return;
    setActiveSectionFilter('all');
    const timer = window.setTimeout(() => {
      const container = answerScrollRef.current;
      if (!container) return;
      const el = container.querySelector(`[data-question-card-id="${focusedQuestion.id}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setFlashedQuestionId(focusedQuestion.id);
    }, 60);
    const clearTimer = window.setTimeout(() => {
      setFlashedQuestionId((prev) => (prev === focusedQuestion.id ? null : prev));
    }, 2300);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedQuestion]);

  const sections = useMemo(() => {
    if (paper.sections && paper.sections.length > 1) return paper.sections;
    return [];
  }, [paper.sections]);

  const sectionTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sec of paper.sections ?? []) {
      map.set(sec.id, sec.title);
    }
    return map;
  }, [paper.sections]);

  const visibleQuestions = useMemo(() => {
    if (activeSectionFilter === 'all' || sections.length === 0) return paper.questions;
    const sec = sections.find((s) => s.id === activeSectionFilter);
    if (!sec) return paper.questions;
    const numSet = new Set(sec.questionNumbers);
    return paper.questions.filter(
      (q) => q.sectionId === activeSectionFilter || numSet.has(q.number)
    );
  }, [paper.questions, activeSectionFilter, sections]);

  const hasMissingAnswers =
    paper.questions.length > 0 && paper.questions.some((q) => !q.answer?.trim());

  const isNight = paperTheme === 'night';
  const isBankedCloze = paper.paperType === 'banked_cloze';

  const containerCls = isNight
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-800';

  const subCardCls = isNight
    ? 'bg-slate-800/70 border-slate-700/80'
    : 'bg-slate-50/80 border-slate-200/80';

  const answeredCount = paper.questions.filter((q) => Boolean(q.userChoice)).length;
  const totalCount = paper.questions.length;
  const correctCount = paper.submitted
    ? paper.questions.filter((q) => q.userChoice?.toUpperCase() === q.answer.toUpperCase()).length
    : 0;

  const layoutCls = isLandscape
    ? 'w-[35%] min-w-[300px] max-w-[440px] h-full border-l'
    : `w-full border-t rounded-t-3xl shadow-2xl transition-[height] duration-200 ${
        portraitTall ? 'h-[68dvh]' : 'h-[44dvh]'
      }`;

  return (
    <aside
      style={{ touchAction: 'manipulation' }}
      className={`${layoutCls} flex flex-col shrink-0 transition-colors print:hidden ${containerCls}`}
    >
      {/* 竖屏模式：顶部拖拽/展开条 */}
      {!isLandscape && (
        <button
          type="button"
          onClick={() => setPortraitTall((v) => !v)}
          className="w-full py-1.5 flex items-center justify-center gap-1.5 text-[11px] opacity-60 hover:opacity-100 border-b border-slate-100 dark:border-slate-800"
          title={portraitTall ? '收窄为半屏抽屉' : '拉高底部抽屉'}
        >
          <span className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
          {portraitTall ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {/* Tab 切换栏 */}
      <div
        className={`flex items-center gap-1 p-2 border-b ${
          isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50/70'
        }`}
      >
        <button
          type="button"
          onClick={() => onChangeTab('answer')}
          className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'answer'
              ? 'bg-sky-600 text-white shadow-sm'
              : isNight
              ? 'text-slate-400 hover:bg-slate-800'
              : 'text-slate-600 hover:bg-white'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>答题卡</span>
          <span className="text-[10px] opacity-85 tabular-nums">
            ({answeredCount}/{totalCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('ai')}
          className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'ai'
              ? 'bg-indigo-600 text-white shadow-sm'
              : isNight
              ? 'text-slate-400 hover:bg-slate-800'
              : 'text-slate-600 hover:bg-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>AI 精析</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('vocab')}
          className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'vocab'
              ? 'bg-emerald-600 text-white shadow-sm'
              : isNight
              ? 'text-slate-400 hover:bg-slate-800'
              : 'text-slate-600 hover:bg-white'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          <span>词搭本</span>
          {vocabItems.length > 0 && (
            <span className="text-[10px] opacity-85 tabular-nums">({vocabItems.length})</span>
          )}
        </button>
      </div>

      {/* Tab 1：答题卡 + 阅读同义替换清单 */}
      {activeTab === 'answer' && (
        <>
          <div
            className={`px-4 py-3 border-b space-y-2.5 ${
              isNight ? 'border-slate-800' : 'border-slate-100'
            }`}
          >
            {paper.submitted ? (
              <div
                className={`rounded-xl p-3 flex items-center justify-between ${
                  isNight
                    ? 'bg-emerald-950/60 border border-emerald-800/70'
                    : 'bg-emerald-50 border border-emerald-200'
                }`}
              >
                <div>
                  <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    已完成批改 · 解析与同义替换已解锁
                  </div>
                  <div className="text-lg font-bold mt-0.5 tabular-nums">
                    得分 {correctCount} / {totalCount}
                    <span className="ml-2 text-xs font-medium opacity-75">
                      （正确率 {totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0}%）
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResetPaper}
                  className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-lg text-xs font-semibold bg-white/90 text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重做</span>
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium opacity-80">
                    {isBankedCloze ? '选词填空作答进度' : '逐题精做进度'}
                  </span>
                  <span className="font-semibold tabular-nums text-sky-600">
                    {answeredCount} / {totalCount} 题
                  </span>
                </div>
                <div
                  className={`h-2 rounded-full overflow-hidden ${
                    isNight ? 'bg-slate-800' : 'bg-slate-100'
                  }`}
                >
                  <div
                    className="h-full bg-sky-500 transition-all duration-300"
                    style={{
                      width: `${totalCount > 0 ? (answeredCount / totalCount) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* 多篇合卷时：短文题组快速筛选 + 联动滚动左栏短文 */}
            {sections.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto thin-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setActiveSectionFilter('all')}
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    activeSectionFilter === 'all'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : isNight
                      ? 'border-slate-700 bg-slate-800 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  全部 ({paper.questions.length})
                </button>
                {sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setActiveSectionFilter(sec.id);
                      if (sec.paraIds[0]) {
                        onJumpToPara?.(sec.paraIds[0]);
                      }
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      activeSectionFilter === sec.id
                        ? 'bg-sky-600 text-white border-sky-600'
                        : isNight
                        ? 'border-slate-700 bg-slate-800 text-slate-300 hover:border-sky-500'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400'
                    }`}
                  >
                    {sec.title} ({sec.questionNumbers.length})
                  </button>
                ))}
              </div>
            )}

            {/* 本地秒开导入尚无标准答案时：提示 AI 补全答案与段落定位 */}
            {(enrichingAi || hasMissingAnswers) && onTriggerAiEnrich && (
              <button
                type="button"
                disabled={enrichingAi}
                onClick={onTriggerAiEnrich}
                className={`w-full py-1.5 px-3 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  isNight
                    ? 'border-indigo-700/80 bg-indigo-950/50 text-indigo-300 hover:bg-indigo-900/60'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                {enrichingAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>AI 正在生成标准答案、定位段落与搭配...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>✨ AI 一键补全答案、中文解析与精准段落定位</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div
            ref={answerScrollRef}
            className="flex-1 overflow-y-auto thin-scrollbar p-4 space-y-4"
          >
            {visibleQuestions.length === 0 ? (
              <div className="py-10 text-center text-xs opacity-65">
                本篇暂未附带选择题，可直接在纸面手写批注与精读拆解。
              </div>
            ) : (
              visibleQuestions.map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  sectionTitle={
                    sections.length > 1 && q.sectionId
                      ? sectionTitleMap.get(q.sectionId)
                      : undefined
                  }
                  paragraphsCount={paper.paragraphs.length}
                  isFlashed={flashedQuestionId === q.id}
                  isBankedCloze={isBankedCloze}
                  submitted={Boolean(paper.submitted)}
                  isNight={isNight}
                  subCardCls={subCardCls}
                  onSelectAnswer={onSelectAnswer}
                  onChangeReason={onChangeReason}
                  onJumpToPara={onJumpToPara}
                  onBindQuestionPara={onBindQuestionPara}
                />
              ))
            )}

            {/* 交卷后或精读模式下展示「同义替换清单」提取与闪卡入口 */}
            {!isBankedCloze && (paper.submitted || studyMode === 'review') && paper.questions.length > 0 && (
              <SynonymPanel
                synonyms={paper.synonyms ?? []}
                paperTheme={paperTheme}
                loading={synonymsLoading}
                error={synonymsError}
                isMissingApiKey={synonymsMissingKey}
                onExtractSynonyms={onExtractSynonyms}
                onSaveToVocab={onSaveSynonymToVocab}
                onOpenSettings={onOpenSettings}
              />
            )}
          </div>

          {!paper.submitted && paper.questions.length > 0 && (
            <div
              className={`safe-bottom-pad p-3 border-t ${
                isNight ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-white'
              }`}
            >
              <button
                type="button"
                onClick={onSubmitPaper}
                disabled={answeredCount === 0}
                className="w-full min-h-[44px] rounded-xl font-semibold text-sm bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-500 text-white shadow-sm transition-colors"
              >
                {answeredCount < totalCount
                  ? `交卷核对答案（还有 ${totalCount - answeredCount} 题未选）`
                  : '交卷并解锁全部解析'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Tab 2：AI 精析 */}
      {activeTab === 'ai' && (
        <AiAnalysisPanel
          paperTheme={paperTheme}
          target={activeSentenceTarget}
          analysis={sentenceAnalysis}
          loading={sentenceLoading}
          error={sentenceError}
          isMissingApiKey={sentenceMissingApiKey}
          isPinnedUnderPara={isSentencePinned}
          onTogglePinUnderPara={onTogglePinSentence}
          onRetry={onRetrySentenceAnalysis}
          onOpenSettings={onOpenSettings}
        />
      )}

      {/* Tab 3：词搭本 */}
      {activeTab === 'vocab' && (
        <VocabNotebookPanel
          items={vocabItems}
          paperTheme={paperTheme}
          onUpdateLevel={onUpdateVocabLevel}
          onDeleteItem={onDeleteVocabItem}
          onJumpToContext={onJumpToContext}
          onOpenReviewSheet={onOpenReviewSheet}
        />
      )}
    </aside>
  );
};

interface QuestionCardProps {
  question: ExamQuestion;
  sectionTitle?: string;
  paragraphsCount: number;
  isFlashed: boolean;
  isBankedCloze: boolean;
  submitted: boolean;
  isNight: boolean;
  subCardCls: string;
  onSelectAnswer: (questionId: string, choice: string) => void;
  onChangeReason: (questionId: string, reason: string) => void;
  onJumpToPara?: (paraId: string, quote?: string) => void;
  onBindQuestionPara?: (questionId: string, paraId: string | undefined) => void;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  sectionTitle,
  paragraphsCount,
  isFlashed,
  isBankedCloze,
  submitted,
  isNight,
  subCardCls,
  onSelectAnswer,
  onChangeReason,
  onJumpToPara,
  onBindQuestionPara,
}) => {
  const hasTrueAnswer = Boolean(question.answer?.trim());
  const isCorrect =
    submitted &&
    hasTrueAnswer &&
    question.userChoice?.toUpperCase() === question.answer.toUpperCase();
  const isWrong = submitted && hasTrueAnswer && !isCorrect;

  return (
    <div
      data-question-card-id={question.id}
      className={`rounded-2xl border p-3.5 transition-all ${subCardCls} ${
        isFlashed ? 'ring-2 ring-sky-500 shadow-md' : ''
      }`}
    >
      {/* 所属短文分区 + 题号 <-> 原文段落 双向定位条 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {sectionTitle && (
            <span className="px-2 py-0.5 rounded-md bg-slate-500/15 text-[10px] font-semibold opacity-80">
              {sectionTitle}
            </span>
          )}
          {question.paraId && (
            <button
              type="button"
              onClick={() => onJumpToPara?.(question.paraId!, question.evidenceQuote)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                question.paraMatchSource === 'manual'
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : question.paraMatchSource === 'ai'
                  ? 'border-indigo-400/70 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-sky-400/70 bg-sky-500/15 text-sky-700 dark:text-sky-300'
              }`}
              title="点击滚动左栏文章至对应段落"
            >
              <MapPin className="w-3 h-3" />
              <span>定位 {question.paraId.toUpperCase()}</span>
              <span className="text-[9px] opacity-75">
                {question.paraMatchSource === 'manual'
                  ? '手动'
                  : question.paraMatchSource === 'ai'
                  ? 'AI'
                  : '预判'}
              </span>
            </button>
          )}
        </div>

        {onBindQuestionPara && paragraphsCount > 0 && (
          <select
            value={question.paraId ?? ''}
            onChange={(e) => onBindQuestionPara(question.id, e.target.value || undefined)}
            aria-label={`修改第 ${question.number} 题关联段落`}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-medium outline-none cursor-pointer ${
              isNight
                ? 'border-slate-700 bg-slate-900 text-slate-300'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <option value="">归属段落：未绑定</option>
            {Array.from({ length: paragraphsCount }, (_, idx) => {
              const pid = `p${idx + 1}`;
              return (
                <option key={pid} value={pid}>
                  对应 {pid.toUpperCase()}
                </option>
              );
            })}
          </select>
        )}
      </div>

      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="text-sm font-semibold leading-snug">
          <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-lg bg-sky-600/15 text-sky-600 dark:text-sky-400 text-xs font-bold mr-2">
            {question.number}
          </span>
          {question.stem}
        </div>
        {submitted && hasTrueAnswer && (
          <span className="shrink-0 mt-0.5">
            {isCorrect ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            ) : isWrong ? (
              <XCircle className="w-5 h-5 text-rose-500" />
            ) : null}
          </span>
        )}
      </div>

      {/* 选词填空 / 信息匹配（A-O 多项）使用紧凑下拉；仔细阅读（A-D）使用标准大触控选项 */}
      {(isBankedCloze || question.options.length > 4) ? (
        <div className="space-y-2">
          <select
            disabled={submitted}
            value={question.userChoice ?? ''}
            onChange={(e) => onSelectAnswer(question.id, e.target.value)}
            className={`w-full px-3 min-h-[40px] rounded-xl border text-xs font-semibold outline-none ${
              isNight
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <option value="">请选择对应字母词汇...</option>
            {question.options.map((opt) => (
              <option key={opt.label} value={opt.label}>
                {opt.label}) {opt.text}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="space-y-1.5">
          {question.options.map((opt) => {
            const isSelected = question.userChoice === opt.label;
            const isTrueAnswer = submitted && question.answer === opt.label;
            const isWrongSelected = submitted && isSelected && !isTrueAnswer;

            let optClasses = isNight
              ? 'border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-200'
              : 'border-slate-200 bg-white hover:bg-sky-50/60 text-slate-700';

            if (isTrueAnswer) {
              optClasses = isNight
                ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
                : 'border-emerald-500 bg-emerald-50 text-emerald-900';
            } else if (isWrongSelected) {
              optClasses = isNight
                ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                : 'border-rose-400 bg-rose-50 text-rose-900';
            } else if (isSelected) {
              optClasses = isNight
                ? 'border-sky-500 bg-sky-950/70 text-sky-200'
                : 'border-sky-500 bg-sky-50 text-sky-900';
            }

            return (
              <button
                key={opt.label}
                type="button"
                disabled={submitted}
                onClick={() => onSelectAnswer(question.id, opt.label)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs leading-relaxed flex items-start gap-2.5 transition-all ${optClasses}`}
              >
                <span
                  className={`shrink-0 w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center mt-0.5 ${
                    isTrueAnswer
                      ? 'bg-emerald-500 text-white'
                      : isWrongSelected
                      ? 'bg-rose-500 text-white'
                      : isSelected
                      ? 'bg-sky-600 text-white'
                      : isNight
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {opt.label}
                </span>
                <span className="flex-1">{opt.text}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-2.5">
        <input
          type="text"
          value={question.userReason ?? ''}
          onChange={(e) => onChangeReason(question.id, e.target.value)}
          disabled={submitted}
          placeholder="可选：填写一句原文定位或词性依据..."
          className={`w-full px-3 py-2 rounded-xl border text-xs outline-none transition-colors ${
            isNight
              ? 'bg-slate-900 border-slate-700 text-slate-200 placeholder:text-slate-500 focus:border-sky-500'
              : 'bg-white border-slate-200 text-slate-700 placeholder:text-slate-400 focus:border-sky-500'
          }`}
        />
      </div>

      {submitted && (
        <div
          className={`mt-3 rounded-xl p-3 text-xs leading-relaxed border ${
            isNight
              ? 'bg-slate-900/90 border-slate-700 text-slate-300'
              : 'bg-amber-50/70 border-amber-200/80 text-slate-700'
          }`}
        >
          <div className="font-semibold mb-1 flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            {hasTrueAnswer ? (
              <>
                <span>正确答案：{question.answer}</span>
                {question.userChoice && (
                  <span className="opacity-75">· 你的选择：{question.userChoice}</span>
                )}
              </>
            ) : (
              <span>
                尚未录入标准答案
                {question.userChoice ? ` · 你的选择：${question.userChoice}` : ''}
              </span>
            )}
          </div>
          <p>
            {question.explanation ||
              (hasTrueAnswer
                ? '可结合上方对应原文段落与固定搭配复盘作答思路。'
                : '可点击顶部「AI 一键补全答案与原文定位」自动生成标准答案与解析。')}
          </p>
        </div>
      )}
    </div>
  );
};
