import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { AUTO_SAVE_DEBOUNCE_MS, HIGHLIGHTER_COLORS, PEN_COLORS } from './constants/drawing';
import { registerExternalDict } from './data/cet4MiniDict';
import {
  DEFAULT_APP_SETTINGS,
  db,
  ensureInitialData,
  loadAppSettings,
  loadExternalDictFromDb,
  saveAppSettings,
  saveSetting,
} from './db/dexie';
import { useInkManager } from './hooks/useInkManager';
import { useIsLandscape } from './hooks/useIsLandscape';
import { usePwaInstall } from './hooks/usePwaInstall';
import { usePwaUpdate } from './hooks/usePwaUpdate';
import {
  analyzeLongSentence,
  enrichPaperWithAi,
  extractPaperSynonyms,
  MissingApiKeyError,
} from './services/aiClient';
import {
  buildVocabLookupMaps,
  deleteVocabItem,
  loadAllVocabItems,
  scanPaperWeakVocabCount,
  upsertVocabItem,
} from './services/vocabService';
import type {
  AppSettings,
  CollocationMark,
  DrawerTab,
  DrawTool,
  ExamPaper,
  MasteryLevel,
  PaperTheme,
  PinnedNote,
  SentenceAnalysis,
  StudyMode,
  SynonymPair,
  VocabItem,
} from './types';
import type { ImportBackupResult } from './utils/jsonBackup';
import type { ActiveSentenceTarget } from './components/AiAnalysisPanel';
import { PaperLibraryDrawer } from './components/PaperLibraryDrawer';
import { PaperViewport } from './components/PaperViewport';
import { RightDrawer } from './components/RightDrawer';
import { Toolbar } from './components/Toolbar';

// 弹窗级重型组件（含 PDF/Word/图谱导出等）全部按需懒加载，显著压缩首屏 JS 解析体积
const ImportPaperModal = lazy(() =>
  import('./components/ImportPaperModal').then((m) => ({ default: m.ImportPaperModal }))
);
const OnlineLibraryModal = lazy(() =>
  import('./components/OnlineLibraryModal').then((m) => ({ default: m.OnlineLibraryModal }))
);
const ReviewSheetModal = lazy(() =>
  import('./components/ReviewSheetModal').then((m) => ({ default: m.ReviewSheetModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const JsonBackupModal = lazy(() =>
  import('./components/JsonBackupModal').then((m) => ({ default: m.JsonBackupModal }))
);

export function App() {
  const [loading, setLoading] = useState(true);
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [activePaperId, setActivePaperId] = useState<string>('');
  const [vocabItems, setVocabItems] = useState<VocabItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  const [studyMode, setStudyMode] = useState<StudyMode>('exam');
  const [focusMode, setFocusMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('answer');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [onlineLibraryOpen, setOnlineLibraryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importPaperOpen, setImportPaperOpen] = useState(false);
  const [reviewSheetOpen, setReviewSheetOpen] = useState(false);
  const [backupModal, setBackupModal] = useState<{ open: boolean; mode: 'export' | 'import' }>({
    open: false,
    mode: 'export',
  });

  // 手写绘图工具状态
  const [drawTool, setDrawTool] = useState<DrawTool>('pen');
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].value);
  const [highlighterColor, setHighlighterColor] = useState<string>(HIGHLIGHTER_COLORS[0].value);
  const [showInk, setShowInk] = useState(true);

  // 长难句 X 光拆解状态（右侧 AI 精析 Tab）
  const [activeSentenceTarget, setActiveSentenceTarget] = useState<ActiveSentenceTarget | null>(null);
  const [sentenceAnalysis, setSentenceAnalysis] = useState<SentenceAnalysis | null>(null);
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceError, setSentenceError] = useState<string | null>(null);
  const [sentenceMissingKey, setSentenceMissingKey] = useState(false);

  // 同义替换提取状态
  const [synonymsLoading, setSynonymsLoading] = useState(false);
  const [synonymsError, setSynonymsError] = useState<string | null>(null);
  const [synonymsMissingKey, setSynonymsMissingKey] = useState(false);

  // 词搭本原句高亮跳转定位 & 题号<->段落双向锚定
  const [highlightedSentence, setHighlightedSentence] = useState<{
    paperId: string;
    sentence: string;
    nonce: number;
  } | null>(null);
  const [focusedQuestion, setFocusedQuestion] = useState<{ id: string; nonce: number } | null>(null);
  const [jumpTargetPara, setJumpTargetPara] = useState<{
    paperId: string;
    paraId: string;
    quote?: string;
    nonce: number;
  } | null>(null);
  const [enrichingPaperIds, setEnrichingPaperIds] = useState<string[]>([]);

  // 纸面容器宽度与自适应缩放
  const [viewportWidth, setViewportWidth] = useState<number>(0);
  const [autoFitEnabled, setAutoFitEnabled] = useState<boolean>(true);
  const [paperSaveDirty, setPaperSaveDirty] = useState<boolean>(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingPapersRef = useRef<Map<string, ExamPaper>>(new Map());
  const savePaperTimerRef = useRef<number | null>(null);

  const activePaper = papers.find((p) => p.id === activePaperId) ?? papers[0] ?? null;

  const {
    strokesByPara,
    canUndo,
    canRedo,
    saveStatus: inkSaveStatus,
    addStroke,
    eraseStrokes,
    undo,
    redo,
    flushNow: flushInkNow,
    reloadPaperStrokes,
  } = useInkManager(activePaper?.id ?? '');

  const vocabMaps = useMemo(() => buildVocabLookupMaps(vocabItems), [vocabItems]);
  const { canInstall, promptInstall } = usePwaInstall();
  const { hasUpdate, applyUpdate, dismissUpdate } = usePwaUpdate();
  const isLandscape = useIsLandscape();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const computeFitZoom = useCallback((width: number) => {
    const usable = Math.max(320, width - 32);
    return Math.min(1, Math.max(0.55, Math.floor((usable / 800) * 100) / 100));
  }, []);

  const flushPendingPapers = useCallback(async () => {
    if (savePaperTimerRef.current !== null) {
      window.clearTimeout(savePaperTimerRef.current);
      savePaperTimerRef.current = null;
    }
    const items = Array.from(pendingPapersRef.current.values());
    if (items.length === 0) {
      setPaperSaveDirty(false);
      return;
    }
    pendingPapersRef.current.clear();
    await db.papers.bulkPut(items);
    setPaperSaveDirty(false);
  }, []);

  const flushAllNow = useCallback(async () => {
    await Promise.all([flushInkNow(), flushPendingPapers()]);
  }, [flushInkNow, flushPendingPapers]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      await ensureInitialData();
      const [loadedPapers, loadedSettings, loadedVocab, externalDict] = await Promise.all([
        db.papers.orderBy('createdAt').reverse().toArray(),
        loadAppSettings(),
        loadAllVocabItems(),
        loadExternalDictFromDb(),
      ]);
      if (cancelled) return;

      if (Object.keys(externalDict).length > 0) {
        registerExternalDict(externalDict);
      }

      setPapers(loadedPapers);
      if (loadedPapers.length > 0) {
        setActivePaperId(loadedPapers[0].id);
      }
      setSettings(loadedSettings);
      setVocabItems(loadedVocab);
      if (loadedSettings.zoom !== DEFAULT_APP_SETTINGS.zoom) {
        setAutoFitEnabled(false);
      }
      setLoading(false);
    }

    bootstrap().catch((err) => {
      console.error('初始化应用数据失败:', err);
      if (!cancelled) setLoading(false);
    });

    const handlePageHide = () => {
      void flushAllNow();
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', handlePageHide);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (savePaperTimerRef.current) window.clearTimeout(savePaperTimerRef.current);
    };
  }, [flushAllNow]);

  // 纸张自适应宽度等比缩放
  useEffect(() => {
    if (loading || !autoFitEnabled || viewportWidth <= 0) return;
    const fitted = computeFitZoom(viewportWidth);
    setSettings((prev) => (prev.zoom === fitted ? prev : { ...prev, zoom: fitted }));
  }, [loading, autoFitEnabled, viewportWidth, computeFitZoom]);

  const schedulePersistPaper = useCallback(
    (updatedPaper: ExamPaper) => {
      pendingPapersRef.current.set(updatedPaper.id, updatedPaper);
      setPaperSaveDirty(true);
      if (savePaperTimerRef.current !== null) {
        window.clearTimeout(savePaperTimerRef.current);
      }
      savePaperTimerRef.current = window.setTimeout(() => {
        void flushPendingPapers();
      }, AUTO_SAVE_DEBOUNCE_MS);
    },
    [flushPendingPapers]
  );

  const updateActivePaper = useCallback(
    (updater: (prev: ExamPaper) => ExamPaper, immediate = false) => {
      const targetId = activePaper?.id ?? '';
      if (!targetId) return;

      setPapers((prevList) =>
        prevList.map((paper) => {
          if (paper.id !== targetId) return paper;
          const next = updater(paper);
          if (immediate) {
            pendingPapersRef.current.delete(next.id);
            void db.papers.put(next);
            setPaperSaveDirty(pendingPapersRef.current.size > 0);
          } else {
            schedulePersistPaper(next);
          }
          return next;
        })
      );
    },
    [activePaper?.id, schedulePersistPaper]
  );

  const handleChangeTheme = (theme: PaperTheme) => {
    setSettings((prev) => ({ ...prev, paperTheme: theme }));
    void saveSetting('paperTheme', theme);
  };

  const handleChangeZoom = (zoom: number) => {
    const clamped = Math.min(1.8, Math.max(0.55, zoom));
    setAutoFitEnabled(false);
    setSettings((prev) => ({ ...prev, zoom: clamped }));
    void saveSetting('zoom', clamped);
  };

  const handleFitWidth = () => {
    if (viewportWidth <= 0) return;
    const usable = Math.max(320, viewportWidth - 32);
    const fitted = Math.min(1.4, Math.max(0.55, Math.floor((usable / 800) * 100) / 100));
    setAutoFitEnabled(true);
    setSettings((prev) => ({ ...prev, zoom: fitted }));
    void saveSetting('zoom', DEFAULT_APP_SETTINGS.zoom);
    showToast(`已按当前视口自动适配为 ${Math.round(fitted * 100)}%`);
  };

  const handleToggleAllowFingerDraw = () => {
    const nextVal = !settings.allowFingerDraw;
    setSettings((prev) => ({ ...prev, allowFingerDraw: nextVal }));
    void saveSetting('allowFingerDraw', nextVal);
    showToast(
      nextVal
        ? '已开启「允许手指写字」（手指/鼠标可直接书写）'
        : '已切回「仅手写笔书写」（手指恢复滚动与点词）'
    );
  };

  const handleSaveSettings = (nextSettings: AppSettings) => {
    setSettings(nextSettings);
    void saveAppSettings(nextSettings);
    showToast('设置已保存至本地 IndexedDB');
  };

  // === 答题卡交互（支持阅读 A-D 与选词填空 A-O） ===
  const handleSelectAnswer = (questionId: string, choice: string) => {
    updateActivePaper((paper) => ({
      ...paper,
      questions: paper.questions.map((q) =>
        q.id === questionId ? { ...q, userChoice: choice } : q
      ),
    }));
  };

  const handleSelectBlankAnswer = (blankNumber: number, choiceLabel: string) => {
    updateActivePaper((paper) => ({
      ...paper,
      questions: paper.questions.map((q) =>
        q.number === blankNumber ? { ...q, userChoice: choiceLabel } : q
      ),
    }));
  };

  const handleExtractSynonyms = async () => {
    if (!activePaper) return;
    setSynonymsLoading(true);
    setSynonymsError(null);
    setSynonymsMissingKey(false);
    try {
      const pairs = await extractPaperSynonyms(activePaper, settings);
      updateActivePaper(
        (paper) => ({
          ...paper,
          synonyms: pairs,
        }),
        true
      );
      showToast(`已提取本篇 ${pairs.length} 组核心同义替换`);
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setSynonymsMissingKey(true);
      }
      setSynonymsError(err instanceof Error ? err.message : '提取同义替换失败，请重试。');
    } finally {
      setSynonymsLoading(false);
    }
  };

  const handleSaveSynonymToVocab = async (pair: SynonymPair) => {
    if (!activePaper) return;
    await upsertVocabItem({
      key: pair.original.toLowerCase(),
      type: 'collocation',
      level: 1,
      basicMeaning: `同义替换：${pair.optionWord}`,
      aiNotes: `Q${pair.questionNum} · ${pair.note}`,
      context: { paperId: activePaper.id, sentence: `${pair.original} ↔ ${pair.optionWord}` },
    });
    setVocabItems(await loadAllVocabItems());
    showToast(`已将「${pair.original}」收入词搭本`);
  };

  const handleChangeReason = (questionId: string, reason: string) => {
    updateActivePaper((paper) => ({
      ...paper,
      questions: paper.questions.map((q) =>
        q.id === questionId ? { ...q, userReason: reason } : q
      ),
    }));
  };

  const handleSubmitPaper = () => {
    updateActivePaper((paper) => ({ ...paper, submitted: true }), true);
    showToast('已交卷批改，所有题目解析与同义替换已解锁');
  };

  const handleResetPaper = () => {
    updateActivePaper(
      (paper) => ({
        ...paper,
        submitted: false,
        questions: paper.questions.map((q) => ({
          ...q,
          userChoice: undefined,
          userReason: '',
        })),
      }),
      true
    );
    showToast('已重置本卷作答记录');
  };

  // === 词汇与固定搭配熟知度联动 ===
  const handleSetWordMastery = async (params: {
    word: string;
    sentence: string;
    level: MasteryLevel;
    phonetic?: string;
    basicMeaning: string;
    aiNotes?: string;
  }) => {
    if (!activePaper) return;
    await upsertVocabItem({
      key: params.word,
      type: 'word',
      level: params.level,
      phonetic: params.phonetic,
      basicMeaning: params.basicMeaning,
      aiNotes: params.aiNotes,
      context: { paperId: activePaper.id, sentence: params.sentence },
    });
    setVocabItems(await loadAllVocabItems());
    const label = params.level === 1 ? '陌生' : params.level === 2 ? '眼熟' : '已掌握';
    showToast(`已将「${params.word}」标记为 ${label}`);
  };

  const handleSetCollocationMastery = async (params: {
    collocation: CollocationMark;
    sentence: string;
    level: MasteryLevel;
  }) => {
    if (!activePaper) return;
    await upsertVocabItem({
      key: params.collocation.phrase,
      type: 'collocation',
      level: params.level,
      basicMeaning: params.collocation.meaning,
      aiNotes: params.collocation.examTip,
      context: { paperId: activePaper.id, sentence: params.sentence },
    });
    setVocabItems(await loadAllVocabItems());
    const label = params.level === 1 ? '陌生' : params.level === 2 ? '眼熟' : '已掌握';
    showToast(`搭配「${params.collocation.phrase}」已标为 ${label}`);
  };

  const handleUpdateVocabLevel = async (key: string, level: MasteryLevel) => {
    const existing = vocabItems.find((i) => i.key === key);
    if (!existing) return;
    await upsertVocabItem({
      key,
      type: existing.type,
      level,
      phonetic: existing.phonetic,
      basicMeaning: existing.basicMeaning,
      aiNotes: existing.aiNotes,
    });
    setVocabItems(await loadAllVocabItems());
  };

  const handleDeleteVocabItem = async (key: string) => {
    await deleteVocabItem(key);
    setVocabItems(await loadAllVocabItems());
    showToast(`已从词搭本移出「${key}」`);
  };

  // === 行间单词微注 & 段下语法贴纸 ===
  const handleTogglePinWordGloss = (params: {
    paraId: string;
    tokenId: string;
    word: string;
    meaning: string;
  }) => {
    updateActivePaper((paper) => {
      const exists = paper.pinnedNotes.some(
        (n) => n.type === 'word' && n.targetKey === params.tokenId
      );
      if (exists) {
        showToast(`已取消「${params.word}」的行间小注`);
        return {
          ...paper,
          pinnedNotes: paper.pinnedNotes.filter(
            (n) => !(n.type === 'word' && n.targetKey === params.tokenId)
          ),
        };
      }
      const note: PinnedNote = {
        id: `pin-w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        paraId: params.paraId,
        type: 'word',
        targetKey: params.tokenId,
        title: params.word,
        content: params.meaning,
      };
      showToast(`已将「${params.word}」钉到行间`);
      return {
        ...paper,
        pinnedNotes: [...paper.pinnedNotes, note],
      };
    }, true);
  };

  const runSentenceAnalysis = useCallback(
    async (paraId: string, sentenceIndex: number, sentence: string) => {
      setDrawerOpen(true);
      setDrawerTab('ai');
      setActiveSentenceTarget({ paraId, sentenceIndex, sentence });
      setSentenceLoading(true);
      setSentenceError(null);
      setSentenceMissingKey(false);
      setSentenceAnalysis(null);

      try {
        const result = await analyzeLongSentence(sentence, settings);
        setSentenceAnalysis(result);
      } catch (err) {
        if (err instanceof MissingApiKeyError) {
          setSentenceMissingKey(true);
        }
        setSentenceError(err instanceof Error ? err.message : '长难句解析失败，请稍后重试。');
      } finally {
        setSentenceLoading(false);
      }
    },
    [settings]
  );

  const sentenceTargetKey = activeSentenceTarget
    ? `${activeSentenceTarget.paraId}-sent-${activeSentenceTarget.sentenceIndex}`
    : '';

  const isSentencePinned = Boolean(
    activePaper &&
      sentenceTargetKey &&
      activePaper.pinnedNotes.some(
        (n) => n.type === 'sentence' && n.targetKey === sentenceTargetKey
      )
  );

  const handleTogglePinSentence = () => {
    if (!activePaper || !activeSentenceTarget || !sentenceAnalysis) return;
    const key = `${activeSentenceTarget.paraId}-sent-${activeSentenceTarget.sentenceIndex}`;

    updateActivePaper((paper) => {
      const exists = paper.pinnedNotes.some(
        (n) => n.type === 'sentence' && n.targetKey === key
      );
      if (exists) {
        showToast('已从段下取下该语法便利贴');
        return {
          ...paper,
          pinnedNotes: paper.pinnedNotes.filter(
            (n) => !(n.type === 'sentence' && n.targetKey === key)
          ),
        };
      }

      const note: PinnedNote = {
        id: `pin-s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        paraId: activeSentenceTarget.paraId,
        type: 'sentence',
        targetKey: key,
        title:
          activeSentenceTarget.sentence.length > 52
            ? `${activeSentenceTarget.sentence.slice(0, 52)}...`
            : activeSentenceTarget.sentence,
        content: JSON.stringify(sentenceAnalysis),
        collapsed: false,
      };
      showToast('已钉在段落底部（可随时展开/收起，笔迹同步下移零偏移）');
      return {
        ...paper,
        pinnedNotes: [...paper.pinnedNotes, note],
      };
    }, true);
  };

  const handleToggleCollapsePinnedNote = useCallback(
    (noteId: string) => {
      updateActivePaper(
        (paper) => ({
          ...paper,
          pinnedNotes: paper.pinnedNotes.map((n) =>
            n.id === noteId ? { ...n, collapsed: !n.collapsed } : n
          ),
        }),
        true
      );
    },
    [updateActivePaper]
  );

  const handleDeletePinnedNote = useCallback(
    (noteId: string) => {
      updateActivePaper(
        (paper) => ({
          ...paper,
          pinnedNotes: paper.pinnedNotes.filter((n) => n.id !== noteId),
        }),
        true
      );
      showToast('已移除段下贴纸');
    },
    [updateActivePaper, showToast]
  );

  // === 导入新真题（秒开批量拆分）& 后台增量 AI 补全 & 题号段落绑定 ===
  const runPaperAiEnrichment = useCallback(
    async (targetPaper: ExamPaper, interactive = true) => {
      if (!settings.apiKey.trim()) {
        if (interactive) {
          showToast('请先配置 API Key，即可使用 AI 自动生成答案、解析与原文定位');
          setSettingsOpen(true);
        }
        return;
      }
      setEnrichingPaperIds((prev) =>
        prev.includes(targetPaper.id) ? prev : [...prev, targetPaper.id]
      );
      try {
        const enriched = await enrichPaperWithAi(targetPaper, settings);
        // 安全增量合入最新内存与 IndexedDB 状态，绝不覆盖用户已经做的选项、手动段落绑定和贴纸
        const latestDbPaper = await db.papers.get(targetPaper.id);
        const basePaper = latestDbPaper ?? targetPaper;

        const enrichedQMap = new Map(enriched.questions.map((q) => [q.number, q]));
        const mergedQuestions = basePaper.questions.map((q) => {
          const aiQ = enrichedQMap.get(q.number);
          if (!aiQ) return q;
          return {
            ...q,
            answer: q.answer || aiQ.answer,
            explanation: q.explanation || aiQ.explanation,
            paraId: q.paraMatchSource === 'manual' ? q.paraId : aiQ.paraId || q.paraId,
            evidenceQuote:
              q.paraMatchSource === 'manual' ? q.evidenceQuote : aiQ.evidenceQuote || q.evidenceQuote,
            paraMatchSource:
              q.paraMatchSource === 'manual' ? 'manual' : aiQ.paraMatchSource ?? q.paraMatchSource,
          };
        });

        const existingCols = new Set(basePaper.collocations.map((c) => c.phrase.toLowerCase()));
        const mergedCols = [
          ...basePaper.collocations,
          ...enriched.collocations.filter((c) => !existingCols.has(c.phrase.toLowerCase())),
        ];

        const mergedPaper: ExamPaper = {
          ...basePaper,
          title: enriched.title || basePaper.title,
          questions: mergedQuestions,
          collocations: mergedCols,
          aiStatus: 'ready',
        };

        await db.papers.put(mergedPaper);
        setPapers((prev) => prev.map((p) => (p.id === mergedPaper.id ? mergedPaper : p)));
        showToast(
          `✨ 已补全「${mergedPaper.title}」答案、段落定位与 ${mergedPaper.collocations.length} 个搭配`
        );
      } catch (err) {
        if (interactive) {
          if (err instanceof MissingApiKeyError) {
            setSettingsOpen(true);
          }
          showToast(err instanceof Error ? err.message : 'AI 补全失败，请稍后重试');
        }
      } finally {
        setEnrichingPaperIds((prev) => prev.filter((id) => id !== targetPaper.id));
      }
    },
    [settings, showToast]
  );

  const handlePapersImported = async (
    newPapers: ExamPaper[],
    options?: { backgroundEnrich?: boolean }
  ) => {
    if (newPapers.length === 0) return;
    await db.papers.bulkPut(newPapers);
    const updatedPapers = await db.papers.orderBy('createdAt').reverse().toArray();
    setPapers(updatedPapers);
    const firstPaper = newPapers[0];
    setActivePaperId(firstPaper.id);
    setStudyMode(firstPaper.collocations.length > 0 ? 'review' : 'exam');

    const { weakWords, weakCollocations } = scanPaperWeakVocabCount(firstPaper, vocabItems);
    if (newPapers.length > 1) {
      showToast(
        `⚡ 已秒开拆分导入 ${newPapers.length} 篇独立短文，当前打开「${firstPaper.title}」`
      );
    } else if (weakWords > 0 || weakCollocations > 0) {
      showToast(
        `⚡ 秒开成功！含 ${weakWords} 个历史生词、${weakCollocations} 个搭配，已自动匹配题号与短文`
      );
    } else {
      showToast(
        `⚡ 已秒开导入「${firstPaper.title}」（${firstPaper.paragraphs.length} 段 / ${firstPaper.questions.length} 题）`
      );
    }

    if (options?.backgroundEnrich && settings.apiKey.trim()) {
      void (async () => {
        for (const p of newPapers) {
          if (p.aiStatus !== 'ready' || p.collocations.length === 0) {
            await runPaperAiEnrichment(p, false);
          }
        }
      })();
    }
  };

  const handleBindQuestionPara = useCallback(
    (questionId: string, paraId: string | undefined) => {
      updateActivePaper(
        (paper) => ({
          ...paper,
          questions: paper.questions.map((q) =>
            q.id === questionId
              ? {
                  ...q,
                  paraId,
                  paraMatchSource: paraId ? 'manual' : undefined,
                }
              : q
          ),
        }),
        true
      );
      const targetQ = activePaper?.questions.find((q) => q.id === questionId);
      if (targetQ) {
        showToast(
          paraId
            ? `已将 Q${targetQ.number} 对应至 ${paraId.toUpperCase()}`
            : `已取消 Q${targetQ.number} 段落绑定`
        );
      }
    },
    [updateActivePaper, activePaper?.questions, showToast]
  );

  const handleJumpToQuestion = useCallback(
    (questionNumber: number) => {
      if (!activePaper) return;
      const q = activePaper.questions.find((item) => item.number === questionNumber);
      if (!q) return;
      setDrawerOpen(true);
      setDrawerTab('answer');
      setFocusedQuestion({ id: q.id, nonce: Date.now() });
    },
    [activePaper]
  );

  const handleJumpToPara = (paraId: string, quote?: string) => {
    if (!activePaper) return;
    setJumpTargetPara({
      paperId: activePaper.id,
      paraId,
      quote,
      nonce: Date.now(),
    });
  };

  const handleDeletePaper = async (paperId: string) => {
    await db.transaction('rw', db.papers, db.strokes, async () => {
      await db.papers.delete(paperId);
      await db.strokes.where('paperId').equals(paperId).delete();
    });
    const updated = await db.papers.orderBy('createdAt').reverse().toArray();
    setPapers(updated);
    if (activePaperId === paperId && updated.length > 0) {
      setActivePaperId(updated[0].id);
    }
    showToast('已删除该真题及关联手写笔迹');
  };

  const handleSelectPaper = (paperId: string) => {
    setActivePaperId(paperId);
    setActiveSentenceTarget(null);
    setSentenceAnalysis(null);
    const target = papers.find((p) => p.id === paperId);
    if (target) {
      const { weakWords, weakCollocations } = scanPaperWeakVocabCount(target, vocabItems);
      if (weakWords > 0 || weakCollocations > 0) {
        showToast(`已切换试卷 · 含 ${weakWords} 个陌生/眼熟词、${weakCollocations} 个待巩固搭配`);
        return;
      }
    }
    showToast('已切换真题试卷');
  };

  const handleBackupImported = async (result: ImportBackupResult) => {
    const [loadedPapers, loadedSettings, loadedVocab] = await Promise.all([
      db.papers.orderBy('createdAt').reverse().toArray(),
      loadAppSettings(),
      loadAllVocabItems(),
    ]);
    setPapers(loadedPapers);
    setSettings(loadedSettings);
    setVocabItems(loadedVocab);

    if (result.focusPaperId) {
      setActivePaperId(result.focusPaperId);
      await reloadPaperStrokes(result.focusPaperId);
    } else if (activePaper) {
      await reloadPaperStrokes(activePaper.id);
    }
    showToast('JSON 备份已恢复至本地数据库');
  };

  const handleJumpToContext = (paperId: string, sentence: string) => {
    const exists = papers.some((p) => p.id === paperId);
    if (!exists) {
      showToast('该词条对应的真题已从卷库删除');
      return;
    }
    setActivePaperId(paperId);
    setStudyMode('review');
    setHighlightedSentence({ paperId, sentence, nonce: Date.now() });
    showToast('已定位至出处真题原句');
  };

  const combinedSaveStatus =
    inkSaveStatus === 'saving'
      ? 'saving'
      : inkSaveStatus === 'dirty' || paperSaveDirty
      ? 'dirty'
      : 'saved';

  if (loading || !activePaper) {
    return (
      <div className="h-[100dvh] w-full flex flex-col items-center justify-center bg-slate-100 text-slate-700 gap-3">
        <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white font-bold flex items-center justify-center shadow-lg animate-pulse">
          笔
        </div>
        <p className="text-sm font-medium">正在加载 CET4-Ink 本地真题库...</p>
      </div>
    );
  }

  return (
    <div
      className={`h-[100dvh] w-full flex flex-col overflow-hidden ${
        settings.paperTheme === 'night'
          ? 'bg-slate-950 text-slate-100'
          : 'bg-[#e8edf4] text-slate-900'
      }`}
    >
      {/* PWA 新版本更新提示条 */}
      {hasUpdate && (
        <div className="bg-sky-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-between gap-2 print:hidden">
          <span className="flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>发现 CET4-Ink 新版本，点击立即刷新以应用更新</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyUpdate}
              className="px-2.5 py-0.5 rounded-lg bg-white text-sky-700 font-bold hover:bg-sky-50"
            >
              点击刷新
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              aria-label="忽略更新提示"
              className="p-0.5 opacity-80 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <Toolbar
        paperTitle={activePaper.title}
        paperTheme={settings.paperTheme}
        onChangeTheme={handleChangeTheme}
        studyMode={studyMode}
        onChangeStudyMode={(mode) => {
          setStudyMode(mode);
          showToast(
            mode === 'exam'
              ? '已切换为「做题模式」（隐藏辅助底色与搭配线）'
              : '已切换为「精读复盘模式」（点亮词搭着色与长难句拆解）'
          );
        }}
        zoom={settings.zoom}
        onChangeZoom={handleChangeZoom}
        onFitWidth={handleFitWidth}
        drawTool={drawTool}
        penColor={penColor}
        highlighterColor={highlighterColor}
        showInk={showInk}
        allowFingerDraw={settings.allowFingerDraw}
        stylusOnlyMode={settings.stylusOnlyMode}
        focusMode={focusMode}
        onToggleFocusMode={() => {
          setFocusMode((v) => !v);
          showToast(focusMode ? '已退出专注模式' : '已开启专注刷题模式（精简工具栏）');
        }}
        canUndo={canUndo}
        canRedo={canRedo}
        saveStatus={combinedSaveStatus}
        onSelectDrawTool={setDrawTool}
        onSelectPenColor={setPenColor}
        onSelectHighlighterColor={setHighlighterColor}
        onUndo={undo}
        onRedo={redo}
        onToggleShowInk={() => {
          setShowInk((v) => !v);
          showToast(showInk ? '已隐藏手写笔迹' : '已显示手写笔迹');
        }}
        onToggleAllowFingerDraw={handleToggleAllowFingerDraw}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenOnlineLibrary={() => setOnlineLibraryOpen(true)}
        onOpenImportPaper={() => setImportPaperOpen(true)}
        onOpenExportBackup={() => setBackupModal({ open: true, mode: 'export' })}
        onOpenImportBackup={() => setBackupModal({ open: true, mode: 'import' })}
        onOpenSettings={() => setSettingsOpen(true)}
        canInstallApp={canInstall}
        onInstallApp={() => {
          void promptInstall().then((outcome) => {
            if (outcome === 'accepted') {
              showToast('已开始安装 CET4-Ink 至桌面！');
            }
          });
        }}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
      />

      {/* 横屏左右双栏 / 竖屏上下半屏抽屉自适应布局 */}
      <main
        className={`flex-1 min-h-0 flex overflow-hidden ${
          isLandscape ? 'flex-row' : 'flex-col'
        }`}
      >
        <PaperViewport
          paper={activePaper}
          paperTheme={settings.paperTheme}
          studyMode={studyMode}
          zoom={settings.zoom}
          settings={settings}
          strokesByPara={strokesByPara}
          showInk={showInk}
          drawTool={drawTool}
          penColor={penColor}
          highlighterColor={highlighterColor}
          allowFingerDraw={settings.allowFingerDraw}
          onAddStroke={addStroke}
          onEraseStrokes={eraseStrokes}
          vocabMaps={vocabMaps}
          onSetWordMastery={handleSetWordMastery}
          onSetCollocationMastery={handleSetCollocationMastery}
          onTogglePinWordGloss={handleTogglePinWordGloss}
          onAnalyzeSentence={(paraId, idx, sent) => void runSentenceAnalysis(paraId, idx, sent)}
          onToggleCollapsePinnedNote={handleToggleCollapsePinnedNote}
          onDeletePinnedNote={handleDeletePinnedNote}
          onSelectBlankAnswer={handleSelectBlankAnswer}
          onOpenSettings={() => setSettingsOpen(true)}
          onChangeZoom={handleChangeZoom}
          onViewportWidthChange={setViewportWidth}
          highlightedSentence={highlightedSentence}
          jumpTargetPara={jumpTargetPara}
          enrichingAi={enrichingPaperIds.includes(activePaper.id)}
          onTriggerAiEnrich={() => void runPaperAiEnrichment(activePaper, true)}
          onJumpToQuestion={handleJumpToQuestion}
          onBindQuestionPara={handleBindQuestionPara}
        />

        {drawerOpen && (
          <RightDrawer
            paper={activePaper}
            paperTheme={settings.paperTheme}
            studyMode={studyMode}
            isLandscape={isLandscape}
            activeTab={drawerTab}
            onChangeTab={setDrawerTab}
            onSelectAnswer={handleSelectAnswer}
            onChangeReason={handleChangeReason}
            onSubmitPaper={handleSubmitPaper}
            onResetPaper={handleResetPaper}
            focusedQuestion={focusedQuestion}
            onJumpToPara={handleJumpToPara}
            onBindQuestionPara={handleBindQuestionPara}
            enrichingAi={enrichingPaperIds.includes(activePaper.id)}
            onTriggerAiEnrich={() => void runPaperAiEnrichment(activePaper, true)}
            synonymsLoading={synonymsLoading}
            synonymsError={synonymsError}
            synonymsMissingKey={synonymsMissingKey}
            onExtractSynonyms={() => void handleExtractSynonyms()}
            onSaveSynonymToVocab={(pair) => void handleSaveSynonymToVocab(pair)}
            activeSentenceTarget={activeSentenceTarget}
            sentenceAnalysis={sentenceAnalysis}
            sentenceLoading={sentenceLoading}
            sentenceError={sentenceError}
            sentenceMissingApiKey={sentenceMissingKey}
            isSentencePinned={isSentencePinned}
            onTogglePinSentence={handleTogglePinSentence}
            onRetrySentenceAnalysis={() => {
              if (activeSentenceTarget) {
                void runSentenceAnalysis(
                  activeSentenceTarget.paraId,
                  activeSentenceTarget.sentenceIndex,
                  activeSentenceTarget.sentence
                );
              }
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            vocabItems={vocabItems}
            onUpdateVocabLevel={(key, lv) => void handleUpdateVocabLevel(key, lv)}
            onDeleteVocabItem={(key) => void handleDeleteVocabItem(key)}
            onJumpToContext={handleJumpToContext}
            onOpenReviewSheet={() => setReviewSheetOpen(true)}
          />
        )}
      </main>

      <PaperLibraryDrawer
        open={libraryOpen}
        papers={papers}
        activePaperId={activePaper.id}
        paperTheme={settings.paperTheme}
        onSelectPaper={handleSelectPaper}
        onDeletePaper={(id) => void handleDeletePaper(id)}
        onOpenOnlineLibrary={() => setOnlineLibraryOpen(true)}
        onOpenReviewSheet={() => setReviewSheetOpen(true)}
        onClose={() => setLibraryOpen(false)}
      />

      <Suspense fallback={null}>
        {onlineLibraryOpen && (
          <OnlineLibraryModal
            open={onlineLibraryOpen}
            paperTheme={settings.paperTheme}
            settings={settings}
            existingPapers={papers}
            onImported={(list, opts) => void handlePapersImported(list, opts)}
            onOpenSettings={() => setSettingsOpen(true)}
            onClose={() => setOnlineLibraryOpen(false)}
          />
        )}

        {reviewSheetOpen && (
          <ReviewSheetModal
            open={reviewSheetOpen}
            paperTheme={settings.paperTheme}
            activePaper={activePaper}
            allPapers={papers}
            vocabItems={vocabItems}
            onClose={() => setReviewSheetOpen(false)}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            settings={settings}
            onSave={handleSaveSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {importPaperOpen && (
          <ImportPaperModal
            open={importPaperOpen}
            paperTheme={settings.paperTheme}
            settings={settings}
            onImported={(list, opts) => void handlePapersImported(list, opts)}
            onOpenSettings={() => setSettingsOpen(true)}
            onClose={() => setImportPaperOpen(false)}
          />
        )}

        {backupModal.open && (
          <JsonBackupModal
            open={backupModal.open}
            initialMode={backupModal.mode}
            activePaperId={activePaper.id}
            activePaperTitle={activePaper.title}
            paperTheme={settings.paperTheme}
            onBeforeExportFlush={flushAllNow}
            onImportComplete={handleBackupImported}
            onClose={() => setBackupModal((prev) => ({ ...prev, open: false }))}
          />
        )}
      </Suspense>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow-lg backdrop-blur-sm pointer-events-none print:hidden">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
