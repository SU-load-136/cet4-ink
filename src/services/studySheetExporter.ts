import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { ExamPaper, SentenceAnalysis, VocabItem } from '../types';

export interface StudySheetOptions {
  scope: 'current' | 'all';
  activePaper: ExamPaper;
  allPapers: ExamPaper[];
  vocabItems: VocabItem[];
}

export function buildStudyReviewMarkdown({
  scope,
  activePaper,
  allPapers,
  vocabItems,
}: StudySheetOptions): string {
  const targetPapers = scope === 'current' ? [activePaper] : allPapers;
  const targetPaperIds = new Set(targetPapers.map((p) => p.id));
  const lines: string[] = [];

  lines.push(
    `# CET4-Ink 考前精读复习单${scope === 'current' ? ` · ${activePaper.title}` : '（全真题汇总）'}`
  );
  lines.push(`> 导出时间：${new Date().toLocaleString('zh-CN')}`);
  lines.push('');

  // 1. 陌生与眼熟单词
  const weakWords = vocabItems.filter((item) => {
    if (item.type !== 'word' || item.level === 3) return false;
    if (scope === 'all') return true;
    return item.contexts.some((c) => targetPaperIds.has(c.paperId));
  });

  lines.push(`## 一、重点生词清单（${weakWords.length} 词）`);
  if (weakWords.length === 0) {
    lines.push('- 暂无标记为「陌生 / 眼熟」的生词。');
  } else {
    for (const w of weakWords) {
      const levelLabel = w.level === 1 ? '🔴 陌生' : '🟡 眼熟';
      lines.push(
        `- **${w.key}** ${w.phonetic ? `\`${w.phonetic}\`` : ''} [${levelLabel}]：${w.basicMeaning}${
          w.aiNotes ? `（AI 注解：${w.aiNotes}）` : ''
        }`
      );
      if (w.contexts[0]?.sentence) {
        lines.push(`  - 原句：${w.contexts[0].sentence}`);
      }
    }
  }
  lines.push('');

  // 2. 固定搭配
  const weakCols = vocabItems.filter((item) => {
    if (item.type !== 'collocation' || item.level === 3) return false;
    if (scope === 'all') return true;
    return item.contexts.some((c) => targetPaperIds.has(c.paperId));
  });

  lines.push(`## 二、高频固定搭配（${weakCols.length} 组）`);
  if (weakCols.length === 0) {
    lines.push('- 暂无标记为「陌生 / 眼熟」的固定搭配。');
  } else {
    for (const c of weakCols) {
      const levelLabel = c.level === 1 ? '🔴 陌生' : '🟡 眼熟';
      lines.push(`- **${c.key}** [${levelLabel}]：${c.basicMeaning}`);
      if (c.aiNotes) lines.push(`  - 考点：${c.aiNotes}`);
      if (c.contexts[0]?.sentence) lines.push(`  - 原句：${c.contexts[0].sentence}`);
    }
  }
  lines.push('');

  // 3. 同义替换汇总
  const allSynonyms = targetPapers.flatMap((p) =>
    (p.synonyms ?? []).map((s) => ({ paperTitle: p.title, ...s }))
  );
  lines.push(`## 三、核心同义替换对（${allSynonyms.length} 组）`);
  if (allSynonyms.length === 0) {
    lines.push('- 暂无已提取的同义替换记录。');
  } else {
    for (const s of allSynonyms) {
      lines.push(`- Q${s.questionNum}：**${s.original}** ↔ **${s.optionWord}**（${s.note}）`);
    }
  }
  lines.push('');

  // 4. 钉在段下的长难句 X 光拆解
  const pinnedSentences = targetPapers.flatMap((p) =>
    p.pinnedNotes
      .filter((n) => n.type === 'sentence')
      .map((n) => ({ paperTitle: p.title, note: n }))
  );

  lines.push(`## 四、长难句 X 光语法拆解（${pinnedSentences.length} 句）`);
  if (pinnedSentences.length === 0) {
    lines.push('- 暂无钉在段下的长难句拆解卡片。');
  } else {
    for (const item of pinnedSentences) {
      let parsed: SentenceAnalysis | null = null;
      try {
        parsed = JSON.parse(item.note.content) as SentenceAnalysis;
      } catch {
        parsed = null;
      }
      if (parsed) {
        lines.push(`### ${parsed.sentence}`);
        lines.push(`- **主干**：${parsed.backbone.summary}`);
        if (parsed.grammarPoints.length > 0) {
          lines.push(`- **四级考点**：${parsed.grammarPoints.join('、')}`);
        }
        if (parsed.translation) {
          lines.push(`- **参考译文**：${parsed.translation}`);
        }
      } else {
        lines.push(`- ${item.note.title}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export async function exportMarkdownStudySheet(
  markdownText: string,
  filename: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: markdownText,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: filename,
      text: 'CET4-Ink 考前精读复习单',
      url: written.uri,
      dialogTitle: '保存或分享 Markdown 复习单',
    });
    return;
  }

  const blob = new Blob([markdownText], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
