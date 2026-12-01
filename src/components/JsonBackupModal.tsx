import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  HardDriveDownload,
  Upload,
  X,
} from 'lucide-react';
import type { PaperTheme } from '../types';
import {
  exportFullBackup,
  exportSinglePaperBackup,
  importBackupFromJsonText,
  triggerJsonDownload,
  type ImportBackupResult,
} from '../utils/jsonBackup';

interface JsonBackupModalProps {
  open: boolean;
  initialMode: 'export' | 'import';
  activePaperId: string;
  activePaperTitle: string;
  paperTheme: PaperTheme;
  onBeforeExportFlush: () => Promise<void>;
  onImportComplete: (result: ImportBackupResult) => Promise<void>;
  onClose: () => void;
}

export const JsonBackupModal: React.FC<JsonBackupModalProps> = ({
  open,
  initialMode,
  activePaperId,
  activePaperTitle,
  paperTheme,
  onBeforeExportFlush,
  onImportComplete,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [includeApiKey, setIncludeApiKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const isNight = paperTheme === 'night';
  const safeSlug = activePaperTitle.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 28) || 'paper';

  const handleExportSingle = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onBeforeExportFlush();
      const payload = await exportSinglePaperBackup(activePaperId);
      const dateStr = new Date().toISOString().slice(0, 10);
      await triggerJsonDownload(payload, `CET4-Ink_${safeSlug}_${dateStr}.json`);
      setStatusMsg(`已导出当前真题（含 ${payload.strokes.length} 条笔迹与全部贴纸）`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导出失败');
    } finally {
      setBusy(false);
    }
  };

  const handleExportFull = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onBeforeExportFlush();
      const payload = await exportFullBackup(includeApiKey);
      const dateStr = new Date().toISOString().slice(0, 10);
      await triggerJsonDownload(payload, `CET4-Ink_全量备份_${dateStr}.json`);
      setStatusMsg(
        `已导出全量备份：${payload.papers.length} 套真题、${payload.strokes.length} 条笔迹、${payload.vocabItems.length} 条词搭`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导出失败');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const result = await importBackupFromJsonText(text);
      await onImportComplete(result);
      setStatusMsg(
        result.kind === 'single'
          ? `已恢复单套真题（含 ${result.strokeCount} 条笔迹）`
          : `已恢复全量数据：${result.paperCount} 套真题、${result.strokeCount} 条笔迹、${result.vocabCount} 条词搭`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导入失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="JSON 数据存档与恢复"
    >
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden ${
          isNight
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            isNight ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-base">
            <FileJson className="w-5 h-5 text-sky-500" />
            <span>{initialMode === 'import' ? '导入 JSON 备份文件' : 'JSON 数据存档与迁移'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 opacity-70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* 导出区 */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              isNight ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs font-bold flex items-center gap-1.5">
              <HardDriveDownload className="w-4 h-4 text-sky-500" />
              <span>导出备份（无损包含笔迹、作答、贴纸）</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportSingle}
                className="min-h-[44px] px-3.5 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>导出当前真题</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleExportFull}
                className="min-h-[44px] px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>导出全量数据</span>
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs opacity-80 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeApiKey}
                onChange={(e) => setIncludeApiKey(e.target.checked)}
                className="rounded accent-sky-600"
              />
              <span>全量导出时同时包含我的 API Key（分享给他人建议保持不勾选）</span>
            </label>
          </div>

          {/* 导入区 */}
          <div
            className={`rounded-2xl border border-dashed p-5 text-center space-y-3 ${
              isNight
                ? 'border-slate-700 bg-slate-800/30'
                : 'border-slate-300 bg-slate-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="text-xs opacity-75 leading-relaxed">
              支持选择任意单套真题 `.json` 或全量备份 `.json` 文件，自动合并还原至本地 IndexedDB。
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                isNight
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800 shadow-xs'
              }`}
            >
              <Upload className="w-4 h-4 text-emerald-500" />
              <span>选择 .json 文件并导入恢复</span>
            </button>
          </div>

          {statusMsg && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-700 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-700 p-3 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
