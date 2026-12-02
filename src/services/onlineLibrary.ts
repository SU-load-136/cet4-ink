import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { db } from '../db/dexie';

export interface OnlineExamCatalogItem {
  id: string; // repo:path
  repo: string;
  branch: string;
  path: string;
  title: string;
  yearGroup: string;
}

export interface OnlineRepoCatalogCache {
  repo: string;
  branch: string;
  items: OnlineExamCatalogItem[];
  fetchedAt: number;
}

export interface MarkdownExamSection {
  id: string;
  title: string;
  kind: 'reading' | 'banked_cloze' | 'other';
  text: string;
  defaultSelected: boolean;
}

function normalizeMirrorPrefix(mirrorPrefix?: string): string {
  const trimmed = (mirrorPrefix ?? '').trim();
  if (!trimmed) return '';
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

function raceFirstSuccess<T>(tasks: Promise<T>[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let remaining = tasks.length;
    if (remaining === 0) {
      reject(new Error('网络请求失败，缺少可用数据源。'));
      return;
    }
    let settled = false;
    let firstError: unknown = null;

    tasks.forEach((task) => {
      task.then(
        (value) => {
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          if (firstError === null) firstError = err;
          remaining -= 1;
          if (remaining === 0 && !settled) {
            reject(
              firstError instanceof Error
                ? firstError
                : new Error('网络请求失败，请检查网络连接或镜像地址设置。')
            );
          }
        }
      );
    });
  });
}

async function fetchTextResilient(urls: string[]): Promise<string> {
  if (urls.length === 0) {
    throw new Error('网络请求失败，缺少可用数据源。');
  }

  const fetchOne = async (url: string, signal?: AbortSignal): Promise<string> => {
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({ url, connectTimeout: 8000, readTimeout: 8000 });
      if (res.status >= 200 && res.status < 300) {
        return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      }
      throw new Error(`HTTP ${res.status}`);
    }
    const res = await fetch(url, { signal });
    if (res.ok) {
      return await res.text();
    }
    throw new Error(`HTTP ${res.status}`);
  };

  if (urls.length === 1) {
    return fetchOne(urls[0]);
  }

  // 多 CDN / 镜像并发竞速：谁先成功立即采用并取消其余慢连接
  const controllers = urls.map(() => (typeof AbortController !== 'undefined' ? new AbortController() : null));
  return raceFirstSuccess(
    urls.map((url, idx) =>
      fetchOne(url, controllers[idx]?.signal).then((text) => {
        controllers.forEach((ctrl, cIdx) => {
          if (cIdx !== idx) ctrl?.abort();
        });
        return text;
      })
    )
  );
}

function parseYearAndTitle(path: string): { yearGroup: string; title: string } {
  const yearMatch = path.match(/(20\d{2})[._-]?(06|12|09)?/);
  const yearGroup = yearMatch
    ? yearMatch[2]
      ? `${yearMatch[1]}年${yearMatch[2]}月`
      : `${yearMatch[1]}年`
    : '其他年份';

  const fileName = path.split('/').pop() ?? path;
  const cleanName = fileName.replace(/\.md$/i, '');
  return { yearGroup, title: cleanName };
}

function isCet4ExamMarkdownPath(path: string): boolean {
  if (!/\.md$/i.test(path)) return false;
  if (/readme\.md$/i.test(path)) return false;
  // 若仓库同时包含 CET4 与 CET6，优先保留 CET4 目录或含 cet4 的文件；若无任何 cet4 标记也允许自定义仓库展示
  return /cet[-_]?4/i.test(path) || !/cet[-_]?6/i.test(path);
}

/**
 * 拉取并缓存 GitHub 开源四级 Markdown 真题仓库目录（支持 jsDelivr / 镜像 / GitHub API 多源回退）
 */
export async function fetchOnlineRepoCatalog(
  rawRepo: string,
  mirrorPrefix = '',
  forceRefresh = false
): Promise<OnlineRepoCatalogCache> {
  const repo = rawRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '') || 'wamich/english-exem-md';
  const cacheKey = `onlineCatalog:${repo}`;

  if (!forceRefresh) {
    const cachedRow = await db.settings.get(cacheKey);
    if (cachedRow && cachedRow.value && typeof cachedRow.value === 'object') {
      const cache = cachedRow.value as OnlineRepoCatalogCache;
      if (Array.isArray(cache.items) && cache.items.length > 0) {
        return cache;
      }
    }
  }

  const mirror = normalizeMirrorPrefix(mirrorPrefix);
  let resolvedBranch = 'main';
  let filePaths: string[] = [];

  for (const branch of ['main', 'master']) {
    try {
      const jsonText = await fetchTextResilient([
        `https://data.jsdelivr.com/v1/package/gh/${repo}@${branch}/flat`,
        ...(mirror ? [`${mirror}https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`] : []),
        `https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`,
      ]);
      const data = JSON.parse(jsonText) as {
        files?: Array<{ name?: string }>;
        tree?: Array<{ path?: string; type?: string }>;
      };

      if (Array.isArray(data.files)) {
        filePaths = data.files
          .map((f) => (f.name ?? '').replace(/^\/+/, ''))
          .filter(isCet4ExamMarkdownPath);
      } else if (Array.isArray(data.tree)) {
        filePaths = data.tree
          .filter((n) => n.type === 'blob' && n.path)
          .map((n) => n.path!)
          .filter(isCet4ExamMarkdownPath);
      }

      if (filePaths.length > 0) {
        resolvedBranch = branch;
        break;
      }
    } catch {
      // 尝试下一个分支
    }
  }

  if (filePaths.length === 0) {
    throw new Error(
      `未能从仓库 ${repo} 读取到 .md 真题目录，请检查网络、仓库名或尝试在设置中填写加速镜像前缀。`
    );
  }

  const items: OnlineExamCatalogItem[] = filePaths
    .sort((a, b) => b.localeCompare(a, 'en'))
    .map((path) => {
      const { yearGroup, title } = parseYearAndTitle(path);
      return {
        id: `${repo}:${path}`,
        repo,
        branch: resolvedBranch,
        path,
        title,
        yearGroup,
      };
    });

  const payload: OnlineRepoCatalogCache = {
    repo,
    branch: resolvedBranch,
    items,
    fetchedAt: Date.now(),
  };

  await db.settings.put({ key: cacheKey, value: payload });
  return payload;
}

export async function fetchOnlineMarkdownFile(
  item: OnlineExamCatalogItem,
  mirrorPrefix = ''
): Promise<string> {
  const mirror = normalizeMirrorPrefix(mirrorPrefix);
  const rawUrl = `https://raw.githubusercontent.com/${item.repo}/${item.branch}/${item.path}`;
  const jsdUrl = `https://cdn.jsdelivr.net/gh/${item.repo}@${item.branch}/${item.path}`;
  const fastlyJsdUrl = `https://fastly.jsdelivr.net/gh/${item.repo}@${item.branch}/${item.path}`;

  const candidates = mirror
    ? [`${mirror}${rawUrl}`, fastlyJsdUrl, jsdUrl, rawUrl]
    : [fastlyJsdUrl, jsdUrl, rawUrl];
  return fetchTextResilient(candidates);
}

/**
 * 将整套四级 Markdown 试卷按题型/篇目智能拆分，便于单篇仔细阅读或选词填空精准解析，防止单次 AI Token 截断
 */
export function splitExamMarkdownSections(rawMarkdown: string): MarkdownExamSection[] {
  const normalized = rawMarkdown.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n');

  const sections: MarkdownExamSection[] = [];
  let currentTitle = '整卷前言 / 综合部分';
  let currentBuf: string[] = [];

  const classify = (title: string, body: string): { kind: MarkdownExamSection['kind']; defaultSelected: boolean } => {
    const combined = `${title}\n${body.slice(0, 300)}`;
    if (/section\s*a|banked\s*cloze|选词填空|\[\s*26\s*\]|26\./i.test(combined)) {
      return { kind: 'banked_cloze', defaultSelected: false };
    }
    if (/section\s*c|passage\s*(one|two|1|2)|仔细阅读|reading\s*comprehension/i.test(combined)) {
      return { kind: 'reading', defaultSelected: true };
    }
    if (/writing|listening|translation|写作|听力|翻译|section\s*b|长篇阅读|信息匹配/i.test(title)) {
      return { kind: 'other', defaultSelected: false };
    }
    return { kind: 'reading', defaultSelected: false };
  };

  const flush = () => {
    const body = currentBuf.join('\n').trim();
    if (body.length < 60) return;
    const { kind, defaultSelected } = classify(currentTitle, body);
    sections.push({
      id: `sec-${sections.length + 1}`,
      title: currentTitle,
      kind,
      text: `${currentTitle}\n\n${body}`,
      defaultSelected,
    });
  };

  const headingRegex = /^(#{1,3})\s+(.+)$/;
  const passageSplitRegex = /^(?:Passage\s+(?:One|Two|1|2)|Section\s+[ABC]|Part\s+[IVX]+)\b/i;

  for (const line of lines) {
    const trimmed = line.trim();
    const hMatch = trimmed.match(headingRegex);
    if (hMatch || passageSplitRegex.test(trimmed)) {
      flush();
      currentTitle = hMatch ? hMatch[2].trim() : trimmed;
      currentBuf = [];
    } else {
      currentBuf.push(line);
    }
  }
  flush();

  if (sections.length === 0) {
    return [
      {
        id: 'sec-1',
        title: '全文内容',
        kind: 'reading',
        text: normalized,
        defaultSelected: true,
      },
    ];
  }

  // 若未检测到任何 Section C / Passage，默认勾选第一篇有较长英文的片段
  if (!sections.some((s) => s.defaultSelected)) {
    const best = sections.find((s) => s.text.length > 300) ?? sections[0];
    best.defaultSelected = true;
  }

  return sections;
}
