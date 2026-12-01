import Dexie, { type Table } from 'dexie';
import type {
  AiCacheItem,
  AppSettings,
  CustomAiPrompts,
  DictEntry,
  ExamPaper,
  InkStroke,
  SettingItem,
  VocabItem,
} from '../types';
import { DEMO_PAPER } from '../data/demoPaper';

export const EXTERNAL_DICT_SETTINGS_KEY = 'cet4ExternalDictMap';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  apiBaseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  apiModel: 'deepseek-chat',
  paperTheme: 'white',
  zoom: 1,
  allowFingerDraw: false,
  palmCooldownMs: 300,
  palmSizeThreshold: 28,
  penSize: 3.2,
  highlighterSize: 18,
  forceSimulatePressure: false,
  stylusOnlyMode: false,
  onlineRepo: 'wamich/english-exem-md',
  githubMirrorPrefix: '',
  customPrompts: {},
};

export class CET4InkDatabase extends Dexie {
  papers!: Table<ExamPaper, string>;
  strokes!: Table<InkStroke, string>;
  vocabItems!: Table<VocabItem, string>;
  aiCache!: Table<AiCacheItem, string>;
  settings!: Table<SettingItem, string>;

  constructor() {
    super('cet4_ink_db');

    // version(1) 严格锁定，绝不修改既有表定义
    this.version(1).stores({
      papers: 'id, createdAt',
      strokes: 'id, [paperId+paraId], paperId, createdAt',
      vocabItems: 'key, type, level, updatedAt',
      aiCache: 'hash, createdAt',
      settings: 'key',
    });

    // version(2) 增量迁移：新增 ExamPaper 可选字段 (paperType/wordBank/synonyms/sourceRef) 与扩展设置
    this.version(2)
      .stores({
        papers: 'id, createdAt',
        strokes: 'id, [paperId+paraId], paperId, createdAt',
        vocabItems: 'key, type, level, updatedAt',
        aiCache: 'hash, createdAt',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        await tx
          .table('papers')
          .toCollection()
          .modify((paper: ExamPaper) => {
            if (!paper.paperType) {
              paper.paperType = 'reading';
            }
          });
      });
  }
}

export const db = new CET4InkDatabase();

let initPromise: Promise<void> | null = null;

/**
 * 幂等初始化数据库：首次启动写入内置 Demo 真题与默认配置。
 * 使用单例 Promise 防止 React 18 StrictMode 双调用竞态。
 */
export function ensureInitialData(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const paperCount = await db.papers.count();
      if (paperCount === 0) {
        await db.papers.put(structuredClone(DEMO_PAPER));
      }

      const existingSettings = await db.settings.toArray();
      const existingKeys = new Set(existingSettings.map((item) => item.key));
      const missingDefaults: SettingItem[] = (
        Object.entries(DEFAULT_APP_SETTINGS) as [keyof AppSettings, AppSettings[keyof AppSettings]][]
      )
        .filter(([key]) => !existingKeys.has(key))
        .map(([key, value]) => ({ key, value }));

      if (missingDefaults.length > 0) {
        await db.settings.bulkPut(missingDefaults);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function loadAppSettings(): Promise<AppSettings> {
  await ensureInitialData();
  const rows = await db.settings.toArray();
  const merged: AppSettings = { ...DEFAULT_APP_SETTINGS, customPrompts: {} };

  for (const row of rows) {
    if (row.key === EXTERNAL_DICT_SETTINGS_KEY || row.key.startsWith('onlineCatalog:')) {
      continue;
    }
    if (row.key === 'apiBaseUrl' && typeof row.value === 'string') {
      merged.apiBaseUrl = row.value;
    } else if (row.key === 'apiKey' && typeof row.value === 'string') {
      merged.apiKey = row.value;
    } else if (row.key === 'apiModel' && typeof row.value === 'string') {
      merged.apiModel = row.value;
    } else if (
      row.key === 'paperTheme' &&
      (row.value === 'white' || row.value === 'sepia' || row.value === 'night')
    ) {
      merged.paperTheme = row.value;
    } else if (row.key === 'zoom' && typeof row.value === 'number') {
      merged.zoom = Math.min(1.8, Math.max(0.55, row.value));
    } else if (row.key === 'allowFingerDraw' && typeof row.value === 'boolean') {
      merged.allowFingerDraw = row.value;
    } else if (row.key === 'palmCooldownMs' && typeof row.value === 'number') {
      merged.palmCooldownMs = Math.min(600, Math.max(100, row.value));
    } else if (row.key === 'palmSizeThreshold' && typeof row.value === 'number') {
      merged.palmSizeThreshold = Math.min(48, Math.max(16, row.value));
    } else if (row.key === 'penSize' && typeof row.value === 'number') {
      merged.penSize = Math.min(5.5, Math.max(2.0, row.value));
    } else if (row.key === 'highlighterSize' && typeof row.value === 'number') {
      merged.highlighterSize = Math.min(28, Math.max(12, row.value));
    } else if (row.key === 'forceSimulatePressure' && typeof row.value === 'boolean') {
      merged.forceSimulatePressure = row.value;
    } else if (row.key === 'stylusOnlyMode' && typeof row.value === 'boolean') {
      merged.stylusOnlyMode = row.value;
    } else if (row.key === 'onlineRepo' && typeof row.value === 'string') {
      merged.onlineRepo = row.value;
    } else if (row.key === 'githubMirrorPrefix' && typeof row.value === 'string') {
      merged.githubMirrorPrefix = row.value;
    } else if (row.key === 'customPrompts' && row.value && typeof row.value === 'object') {
      merged.customPrompts = row.value as CustomAiPrompts;
    }
  }

  return merged;
}

export async function saveSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K]
): Promise<void> {
  await db.settings.put({ key, value });
}

export async function saveAppSettings(next: Partial<AppSettings>): Promise<void> {
  const entries = Object.entries(next).map(([key, value]) => ({ key, value }));
  if (entries.length > 0) {
    await db.settings.bulkPut(entries);
  }
}

export async function saveExternalDictToDb(
  entries: Record<string, Omit<DictEntry, 'word'>>
): Promise<void> {
  await db.settings.put({ key: EXTERNAL_DICT_SETTINGS_KEY, value: entries });
}

export async function loadExternalDictFromDb(): Promise<Record<string, Omit<DictEntry, 'word'>>> {
  const row = await db.settings.get(EXTERNAL_DICT_SETTINGS_KEY);
  if (row && row.value && typeof row.value === 'object') {
    return row.value as Record<string, Omit<DictEntry, 'word'>>;
  }
  return {};
}
