import React from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Check,
  CloudUpload,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  Focus,
  Hand,
  Highlighter,
  Loader2,
  Minimize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Redo2,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HIGHLIGHTER_COLORS, PEN_COLORS } from '../constants/drawing';
import type { SaveStatus } from '../hooks/useInkManager';
import type { DrawTool, PaperTheme, StudyMode } from '../types';

interface ToolbarProps {
  paperTitle: string;
  paperTheme: PaperTheme;
  onChangeTheme: (theme: PaperTheme) => void;
  studyMode: StudyMode;
  onChangeStudyMode: (mode: StudyMode) => void;
  zoom: number;
  onChangeZoom: (zoom: number) => void;
  onFitWidth: () => void;
  drawTool: DrawTool;
  penColor: string;
  highlighterColor: string;
  showInk: boolean;
  allowFingerDraw: boolean;
  stylusOnlyMode: boolean;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  canUndo: boolean;
  canRedo: boolean;
  saveStatus: SaveStatus;
  onSelectDrawTool: (tool: DrawTool) => void;
  onSelectPenColor: (color: string) => void;
  onSelectHighlighterColor: (color: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleShowInk: () => void;
  onToggleAllowFingerDraw: () => void;
  onOpenLibrary: () => void;
  onOpenOnlineLibrary: () => void;
  onOpenImportPaper: () => void;
  onOpenExportBackup: () => void;
  onOpenImportBackup: () => void;
  onOpenSettings: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  paperTitle,
  paperTheme,
  onChangeTheme,
  studyMode,
  onChangeStudyMode,
  zoom,
  onChangeZoom,
  onFitWidth,
  drawTool,
  penColor,
  highlighterColor,
  showInk,
  allowFingerDraw,
  stylusOnlyMode,
  focusMode,
  onToggleFocusMode,
  canUndo,
  canRedo,
  saveStatus,
  onSelectDrawTool,
  onSelectPenColor,
  onSelectHighlighterColor,
  onUndo,
  onRedo,
  onToggleShowInk,
  onToggleAllowFingerDraw,
  onOpenLibrary,
  onOpenOnlineLibrary,
  onOpenImportPaper,
  onOpenExportBackup,
  onOpenImportBackup,
  onOpenSettings,
  canInstallApp,
  onInstallApp,
  drawerOpen,
  onToggleDrawer,
}) => {
  const isNight = paperTheme === 'night';

  const barBg = isNight
    ? 'bg-slate-900/95 border-slate-700/80 text-slate-100'
    : 'bg-white/95 border-slate-200/90 text-slate-800';

  const groupBg = isNight ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-100/90 border-slate-200/80';

  const btnBase =
    'inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-xs font-medium transition-colors select-none touch-manipulation';

  const subtleBtn = isNight
    ? `${btnBase} hover:bg-slate-800 text-slate-300 disabled:opacity-35 disabled:pointer-events-none`
    : `${btnBase} hover:bg-slate-100 text-slate-600 disabled:opacity-35 disabled:pointer-events-none`;

  const effectiveFinger = !stylusOnlyMode && allowFingerDraw;

  return (
    <header
      style={{ touchAction: 'manipulation' }}
      className={`safe-top-pad safe-x-pad shrink-0 z-30 border-b backdrop-blur-md shadow-sm transition-colors select-none print:hidden ${barBg}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 py-1.5">
        {/* 左侧：卷库、在线书架、标题、纸张主题（专注模式时极简化） */}
        {!focusMode && (
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onOpenLibrary}
              className={`px-2.5 gap-1 border ${
                isNight
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              } ${btnBase}`}
              title="打开本地真题卷库"
            >
              <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="hidden sm:inline">卷库</span>
            </button>

            <button
              type="button"
              onClick={onOpenOnlineLibrary}
              className={`px-2.5 gap-1 border ${
                isNight
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-sky-300'
                  : 'border-sky-200 bg-sky-50/70 hover:bg-sky-100 text-sky-700'
              } ${btnBase}`}
              title="从开源仓库在线获取历年四级真题"
            >
              <BookOpenCheck className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">书架</span>
            </button>

            <div className="min-w-0 max-w-[125px] lg:max-w-[185px]">
              <div className="text-xs font-semibold truncate" title={paperTitle}>
                {paperTitle}
              </div>
              <div className="flex items-center gap-1 text-[10px] opacity-65 truncate">
                {saveStatus === 'saving' ? (
                  <>
                    <Loader2 className="w-2.5 h-2.5 animate-spin text-sky-500" />
                    <span>正在同步至本地...</span>
                  </>
                ) : saveStatus === 'dirty' ? (
                  <>
                    <CloudUpload className="w-2.5 h-2.5 text-amber-500" />
                    <span>待自动保存</span>
                  </>
                ) : (
                  <>
                    <Check className="w-2.5 h-2.5 text-emerald-500" />
                    <span>已离线保存</span>
                  </>
                )}
              </div>
            </div>

            {/* 纸张主题切换 */}
            <div className={`flex items-center p-0.5 rounded-xl border ${groupBg}`} title="切换纸张主题">
              <button
                type="button"
                onClick={() => onChangeTheme('white')}
                className={`min-h-[34px] px-2 rounded-lg text-xs font-medium flex items-center gap-1 transition-all touch-manipulation ${
                  paperTheme === 'white'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                title="纯白纸面"
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">纯白</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('sepia')}
                className={`min-h-[34px] px-2 rounded-lg text-xs font-medium flex items-center gap-1 transition-all touch-manipulation ${
                  paperTheme === 'sepia'
                    ? 'bg-[#f5ebd6] text-[#433422] shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                title="护眼米黄"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">米黄</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('night')}
                className={`min-h-[34px] px-2 rounded-lg text-xs font-medium flex items-center gap-1 transition-all touch-manipulation ${
                  paperTheme === 'night'
                    ? 'bg-slate-700 text-sky-300 shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                title="暗夜护眼"
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">暗夜</span>
              </button>
            </div>
          </div>
        )}

        {/* 中间：自由笔记风格绘图工具组 */}
        <div
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded-2xl border ${groupBg}`}
          aria-label="手写绘图工具栏"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDrawTool('pen')}
              className={`${btnBase} px-2 gap-1 ${
                drawTool === 'pen'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : isNight
                  ? 'text-slate-300 hover:bg-slate-700'
                  : 'text-slate-700 hover:bg-white'
              }`}
              title="钢笔（压感笔锋）"
            >
              <PenTool className="w-4 h-4" />
              <span className="hidden 2xl:inline">钢笔</span>
            </button>
            <div className="flex items-center gap-1 px-0.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    onSelectPenColor(c.value);
                    onSelectDrawTool('pen');
                  }}
                  title={`钢笔 · ${c.label}`}
                  className={`w-5 h-5 rounded-full border-2 transition-transform touch-manipulation ${
                    drawTool === 'pen' && penColor === c.value
                      ? 'scale-110 border-sky-500 ring-2 ring-sky-400/40'
                      : 'border-white/80 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          </div>

          <div className={`w-px h-5 ${isNight ? 'bg-slate-700' : 'bg-slate-300/80'}`} />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDrawTool('highlighter')}
              className={`${btnBase} px-2 gap-1 ${
                drawTool === 'highlighter'
                  ? 'bg-amber-400 text-slate-900 shadow-sm'
                  : isNight
                  ? 'text-slate-300 hover:bg-slate-700'
                  : 'text-slate-700 hover:bg-white'
              }`}
              title="荧光笔（半透明叠色）"
            >
              <Highlighter className="w-4 h-4" />
              <span className="hidden 2xl:inline">荧光</span>
            </button>
            <div className="flex items-center gap-1 px-0.5">
              {HIGHLIGHTER_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    onSelectHighlighterColor(c.value);
                    onSelectDrawTool('highlighter');
                  }}
                  title={`荧光笔 · ${c.label}`}
                  className={`w-5 h-5 rounded-full border-2 transition-transform touch-manipulation ${
                    drawTool === 'highlighter' && highlighterColor === c.value
                      ? 'scale-110 border-amber-500 ring-2 ring-amber-400/40'
                      : 'border-white/80 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          </div>

          <div className={`w-px h-5 ${isNight ? 'bg-slate-700' : 'bg-slate-300/80'}`} />

          <button
            type="button"
            onClick={() => onSelectDrawTool('eraser')}
            className={`${btnBase} ${
              drawTool === 'eraser'
                ? 'bg-rose-500 text-white shadow-sm'
                : isNight
                ? 'text-slate-300 hover:bg-slate-700'
                : 'text-slate-700 hover:bg-white'
            }`}
            title="按笔画橡皮擦"
          >
            <Eraser className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className={subtleBtn}
            title="撤销上一笔"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className={subtleBtn}
            title="重做"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleShowInk}
            className={`${btnBase} ${
              !showInk
                ? 'bg-slate-600 text-white'
                : isNight
                ? 'text-slate-300 hover:bg-slate-700'
                : 'text-slate-700 hover:bg-white'
            }`}
            title={showInk ? '隐藏笔迹' : '显示笔迹'}
          >
            {showInk ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          {!stylusOnlyMode && (
            <button
              type="button"
              onClick={onToggleAllowFingerDraw}
              className={`${btnBase} px-2 gap-1 ${
                effectiveFinger
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : isNight
                  ? 'text-slate-300 hover:bg-slate-700'
                  : 'text-slate-700 hover:bg-white'
              }`}
              title="允许手指/鼠标书写开关（无压感笔调试可用）"
            >
              <Hand className="w-4 h-4" />
              <span className="hidden 2xl:inline text-[11px]">手指写字</span>
            </button>
          )}
        </div>

        {/* 右侧：双模式切换 + 专注模式 + 扩展工具 */}
        <div className="flex items-center gap-1.5">
          <div className={`flex items-center p-0.5 rounded-xl border ${groupBg}`}>
            <button
              type="button"
              onClick={() => onChangeStudyMode('exam')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-all touch-manipulation ${
                studyMode === 'exam'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              做题模式
            </button>
            <button
              type="button"
              onClick={() => onChangeStudyMode('review')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all touch-manipulation ${
                studyMode === 'review'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>精读复盘</span>
            </button>
          </div>

          {!focusMode && (
            <>
              <div
                className={`hidden md:flex items-center gap-1 px-2 min-h-[40px] rounded-xl border ${groupBg}`}
              >
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.max(0.55, +(zoom - 0.1).toFixed(2)))}
                  className="p-1.5 opacity-75 hover:opacity-100"
                  title="缩小纸面"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={55}
                  max={180}
                  step={5}
                  value={Math.round(zoom * 100)}
                  onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
                  className="w-16 accent-sky-600 cursor-pointer"
                  aria-label="纸面缩放比例"
                />
                <button
                  type="button"
                  onClick={() => onChangeZoom(Math.min(1.8, +(zoom + 0.1).toFixed(2)))}
                  className="p-1.5 opacity-75 hover:opacity-100"
                  title="放大纸面"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onFitWidth}
                  className="text-[11px] font-semibold tabular-nums px-1.5 py-1 rounded bg-sky-500/10 text-sky-600 hover:bg-sky-500/20"
                  title="点击自适应当前窗口宽度"
                >
                  {Math.round(zoom * 100)}%
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenImportPaper}
                className={subtleBtn}
                title="导入新真题（文本 / PDF / Word / 网页）"
              >
                <FilePlus2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenExportBackup}
                className={subtleBtn}
                title="导出 JSON 备份"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenImportBackup}
                className={subtleBtn}
                title="导入 JSON 备份"
              >
                <Upload className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className={subtleBtn}
                title="API、手感调参与词库设置"
              >
                <Settings className="w-4 h-4" />
              </button>

              {canInstallApp && onInstallApp && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors touch-manipulation"
                  title="一键安装为平板桌面独立应用"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">安装应用</span>
                </button>
              )}
            </>
          )}

          {/* 一键专注模式 */}
          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`${btnBase} px-2.5 gap-1 border ${
              focusMode
                ? 'border-amber-400 bg-amber-500 text-white shadow-sm'
                : isNight
                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
            title={focusMode ? '退出专注模式，恢复完整工具栏' : '开启专注刷题模式（收起多余按钮）'}
          >
            {focusMode ? <Minimize2 className="w-4 h-4" /> : <Focus className="w-4 h-4" />}
            {focusMode && <span className="text-[11px]">退出专注</span>}
          </button>

          <button
            type="button"
            onClick={onToggleDrawer}
            className={`px-2 border ${
              isNight
                ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            } ${btnBase}`}
            title={drawerOpen ? '收起抽屉' : '展开抽屉'}
          >
            {drawerOpen ? (
              <PanelRightClose className="w-4 h-4 text-sky-500" />
            ) : (
              <PanelRightOpen className="w-4 h-4 text-sky-500" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
