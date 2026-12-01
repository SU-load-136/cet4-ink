import React from 'react';
import {
  AlertCircle,
  Loader2,
  Pin,
  PinOff,
  Settings,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { PaperTheme, SentenceAnalysis, SyntaxTagColor } from '../types';

export interface ActiveSentenceTarget {
  paraId: string;
  sentenceIndex: number;
  sentence: string;
}

interface AiAnalysisPanelProps {
  paperTheme: PaperTheme;
  target: ActiveSentenceTarget | null;
  analysis: SentenceAnalysis | null;
  loading: boolean;
  error: string | null;
  isMissingApiKey: boolean;
  isPinnedUnderPara: boolean;
  onTogglePinUnderPara: () => void;
  onRetry: () => void;
  onOpenSettings: () => void;
}

export const TAG_COLOR_STYLES: Record<
  SyntaxTagColor,
  { badge: string; border: string; bg: string }
> = {
  sky: {
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    border: 'border-l-sky-500',
    bg: 'bg-sky-50/60',
  },
  amber: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    border: 'border-l-amber-500',
    bg: 'bg-amber-50/60',
  },
  emerald: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    border: 'border-l-emerald-500',
    bg: 'bg-emerald-50/60',
  },
  rose: {
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    border: 'border-l-rose-500',
    bg: 'bg-rose-50/60',
  },
  purple: {
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
    border: 'border-l-purple-500',
    bg: 'bg-purple-50/60',
  },
};

export const AiAnalysisPanel: React.FC<AiAnalysisPanelProps> = ({
  paperTheme,
  target,
  analysis,
  loading,
  error,
  isMissingApiKey,
  isPinnedUnderPara,
  onTogglePinUnderPara,
  onRetry,
  onOpenSettings,
}) => {
  const isNight = paperTheme === 'night';

  if (!target) {
    return (
      <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center mb-3">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold">长难句 X 光拆解</h3>
        <p className="mt-2 text-xs leading-relaxed opacity-70 max-w-[270px]">
          切换到顶部「精读复盘」模式后，点击每句话末尾的{' '}
          <span className="font-semibold text-indigo-500">「拆」</span>{' '}
          按钮，或手指长按任意句子，即可在此透视主谓宾主干与从句结构，并一键钉在段下。
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 space-y-4">
      {/* 原句卡片 */}
      <div
        className={`rounded-2xl border p-3.5 ${
          isNight ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-500">
            {target.paraId.toUpperCase()} · 第 {target.sentenceIndex + 1} 句
          </span>
          {analysis && (
            <button
              type="button"
              onClick={onTogglePinUnderPara}
              className={`inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-xl text-xs font-semibold border transition-colors ${
                isPinnedUnderPara
                  ? 'border-amber-400 bg-amber-100 text-amber-900'
                  : 'border-indigo-500 bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {isPinnedUnderPara ? (
                <>
                  <PinOff className="w-3.5 h-3.5" />
                  <span>已钉在段下</span>
                </>
              ) : (
                <>
                  <Pin className="w-3.5 h-3.5" />
                  <span>钉在段下</span>
                </>
              )}
            </button>
          )}
        </div>
        <p className="font-paper text-sm leading-relaxed">{target.sentence}</p>
      </div>

      {/* 加载中 */}
      {loading && (
        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 dark:bg-indigo-950/30 p-6 flex flex-col items-center justify-center gap-2.5 text-center">
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
            正在进行 X 光语法结构拆解...
          </p>
        </div>
      )}

      {/* 异常 / 未配置 API Key 引导 */}
      {error && !loading && (
        <div
          className={`rounded-2xl border p-4 space-y-3 ${
            isNight
              ? 'bg-rose-950/40 border-rose-800 text-rose-200'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2">
            {isMissingApiKey ? (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>打开设置填写 API Key</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onRetry}
                className="px-3 min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                重试拆解
              </button>
            )}
          </div>
        </div>
      )}

      {/* 拆解结果展示 */}
      {analysis && !loading && (
        <>
          {/* 1. 句子主干（主谓宾） */}
          <div
            className={`rounded-2xl border p-3.5 space-y-2 ${
              isNight ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200 shadow-xs'
            }`}
          >
            <div className="text-xs font-bold text-sky-600 dark:text-sky-400">
              句子主干（主谓宾）
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className={`p-2 rounded-xl ${isNight ? 'bg-slate-900' : 'bg-sky-50/70'}`}>
                <div className="text-[10px] opacity-60 mb-0.5">主语 S</div>
                <div className="font-semibold break-words">{analysis.backbone.subject}</div>
              </div>
              <div className={`p-2 rounded-xl ${isNight ? 'bg-slate-900' : 'bg-amber-50/70'}`}>
                <div className="text-[10px] opacity-60 mb-0.5">谓语 V</div>
                <div className="font-semibold break-words">{analysis.backbone.verb}</div>
              </div>
              <div className={`p-2 rounded-xl ${isNight ? 'bg-slate-900' : 'bg-emerald-50/70'}`}>
                <div className="text-[10px] opacity-60 mb-0.5">宾/表 O·C</div>
                <div className="font-semibold break-words">
                  {analysis.backbone.objectOrComplement}
                </div>
              </div>
            </div>
            <div
              className={`p-2.5 rounded-xl text-xs font-paper leading-relaxed ${
                isNight ? 'bg-slate-900 text-sky-200' : 'bg-slate-50 text-slate-800'
              }`}
            >
              主干精简：{analysis.backbone.summary}
            </div>
          </div>

          {/* 2. 彩色从句/修饰成分 */}
          {analysis.clauses.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold opacity-80">修饰与从句成分透视</div>
              {analysis.clauses.map((clause, idx) => {
                const style = TAG_COLOR_STYLES[clause.color] ?? TAG_COLOR_STYLES.sky;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border border-l-4 p-3 space-y-1.5 ${style.border} ${
                      isNight ? 'bg-slate-800/70 border-slate-700' : `${style.bg} border-slate-200`
                    }`}
                  >
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${style.badge}`}
                    >
                      {clause.role}
                    </span>
                    <p className="font-paper text-xs leading-relaxed">{clause.text}</p>
                    <p className="text-xs opacity-80 leading-relaxed">{clause.explanation}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. 四级语法考点 */}
          {analysis.grammarPoints.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold opacity-80 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-indigo-500" />
                <span>涉及四级语法考点</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {analysis.grammarPoints.map((pt, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                  >
                    {pt}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 4. 直白中文翻译 */}
          {analysis.translation && (
            <div
              className={`rounded-2xl border p-3.5 ${
                isNight ? 'bg-slate-800/60 border-slate-700' : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                直白中文翻译
              </div>
              <p className="text-xs leading-relaxed">{analysis.translation}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};
