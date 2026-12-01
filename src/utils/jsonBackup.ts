import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db } from '../db/dexie';
import type { AiCacheItem, ExamPaper, InkStroke, SettingItem, VocabItem } from '../types';

export interface SinglePaperBackupV1 {
  schema: 'cet4-ink-paper-v1';
  exportedAt: number;
  paper: ExamPaper;
  strokes: InkStroke[];
}

export interface FullBackupV1 {
  schema: 'cet4-ink-full-v1';
  exportedAt: number;
  papers: ExamPaper[];
  strokes: InkStroke[];
  vocabItems: VocabItem[];
  aiCache: AiCacheItem[];
  settings: SettingItem[];
}

export type AnyBackupPayload = SinglePaperBackupV1 | FullBackupV1;

export async function exportSinglePaperBackup(paperId: string): Promise<SinglePaperBackupV1> {
  const paper = await db.papers.get(paperId);
  if (!paper) {
    throw new Error('未找到当前真题试卷，无法导出。');
  }
  const strokes = await db.strokes.where('paperId').equals(paperId).toArray();
  return {
    schema: 'cet4-ink-paper-v1',
    exportedAt: Date.now(),
    paper,
    strokes,
  };
}

export async function exportFullBackup(includeApiKey = false): Promise<FullBackupV1> {
  const [papers, strokes, vocabItems, aiCache, rawSettings] = await Promise.all([
    db.papers.toArray(),
    db.strokes.toArray(),
    db.vocabItems.toArray(),
    db.aiCache.toArray(),
    db.settings.toArray(),
  ]);

  const settings = includeApiKey
    ? rawSettings
    : rawSettings.filter((s) => s.key !== 'apiKey');

  return {
    schema: 'cet4-ink-full-v1',
    exportedAt: Date.now(),
    papers,
    strokes,
    vocabItems,
    aiCache,
    settings,
  };
}

export async function triggerJsonDownload(
  payload: AnyBackupPayload,
  filename: string
): Promise<void> {
  const jsonStr = JSON.stringify(payload, null, 2);

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: jsonStr,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: filename,
      text: 'CET4-Ink 离线真题备份文件',
      url: written.uri,
      dialogTitle: '保存或分享 JSON 备份',
    });
    return;
  }

  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ImportBackupResult {
  kind: 'single' | 'full';
  paperCount: number;
  strokeCount: number;
  vocabCount: number;
  focusPaperId?: string;
}

function isValidPaper(obj: unknown): obj is ExamPaper {
  if (!obj || typeof obj !== 'object') return false;
  const p = obj as Partial<ExamPaper>;
  return (
    typeof p.id === 'string' &&
    typeof p.title === 'string' &&
    Array.isArray(p.paragraphs) &&
    Array.isArray(p.questions)
  );
}

export async function importBackupFromJsonText(jsonText: string): Promise<ImportBackupResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 文件格式损坏，无法解析。');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('无效的备份文件结构。');
  }

  const data = parsed as Partial<AnyBackupPayload>;

  if (data.schema === 'cet4-ink-paper-v1') {
    const single = data as Partial<SinglePaperBackupV1>;
    if (!isValidPaper(single.paper)) {
      throw new Error('单卷备份中缺少有效的试卷数据结构。');
    }
    const strokes = Array.isArray(single.strokes) ? single.strokes : [];
    const normalizedPaper: ExamPaper = {
      ...single.paper,
      collocations: Array.isArray(single.paper.collocations) ? single.paper.collocations : [],
      pinnedNotes: Array.isArray(single.paper.pinnedNotes) ? single.paper.pinnedNotes : [],
    };

    await db.transaction('rw', db.papers, db.strokes, async () => {
      await db.papers.put(normalizedPaper);
      // 替换该试卷的旧笔迹以避免残余孤儿笔迹
      await db.strokes.where('paperId').equals(normalizedPaper.id).delete();
      if (strokes.length > 0) {
        await db.strokes.bulkPut(strokes);
      }
    });

    return {
      kind: 'single',
      paperCount: 1,
      strokeCount: strokes.length,
      vocabCount: 0,
      focusPaperId: normalizedPaper.id,
    };
  }

  if (data.schema === 'cet4-ink-full-v1') {
    const full = data as Partial<FullBackupV1>;
    const papers = (Array.isArray(full.papers) ? full.papers : [])
      .filter(isValidPaper)
      .map((p) => ({
        ...p,
        collocations: Array.isArray(p.collocations) ? p.collocations : [],
        pinnedNotes: Array.isArray(p.pinnedNotes) ? p.pinnedNotes : [],
      }));
    const strokes = Array.isArray(full.strokes) ? full.strokes : [];
    const vocabItems = Array.isArray(full.vocabItems) ? full.vocabItems : [];
    const aiCache = Array.isArray(full.aiCache) ? full.aiCache : [];
    const settings = Array.isArray(full.settings) ? full.settings : [];

    if (papers.length === 0 && vocabItems.length === 0 && strokes.length === 0) {
      throw new Error('全量备份中没有可恢复的数据记录。');
    }

    await db.transaction(
      'rw',
      [db.papers, db.strokes, db.vocabItems, db.aiCache, db.settings],
      async () => {
        if (papers.length > 0) await db.papers.bulkPut(papers);
        if (strokes.length > 0) await db.strokes.bulkPut(strokes);
        if (vocabItems.length > 0) await db.vocabItems.bulkPut(vocabItems);
        if (aiCache.length > 0) await db.aiCache.bulkPut(aiCache);
        if (settings.length > 0) await db.settings.bulkPut(settings);
      }
    );

    return {
      kind: 'full',
      paperCount: papers.length,
      strokeCount: strokes.length,
      vocabCount: vocabItems.length,
      focusPaperId: papers[0]?.id,
    };
  }

  throw new Error('未能识别该 JSON 文件：请确认其为 CET4-Ink 导出的单卷或全量备份文件。');
}
