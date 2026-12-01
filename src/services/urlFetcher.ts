import { Capacitor, CapacitorHttp } from '@capacitor/core';

function extractCleanTextFromHtml(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const removeSelectors = [
    'script',
    'style',
    'noscript',
    'iframe',
    'svg',
    'nav',
    'header',
    'footer',
    'aside',
    '.ad',
    '.ads',
    '.advertisement',
    '.sidebar',
    '.comment',
    '.comments',
    '[role="navigation"]',
    '[role="banner"]',
  ];
  for (const sel of removeSelectors) {
    doc.querySelectorAll(sel).forEach((el) => el.remove());
  }

  const root =
    doc.querySelector('article') ||
    doc.querySelector('main') ||
    doc.querySelector('.article-content, .post-content, .entry-content, #content') ||
    doc.body;

  const blocks: string[] = [];
  const blockNodes = root.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, pre');
  if (blockNodes.length > 0) {
    blockNodes.forEach((node) => {
      const txt = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt.length >= 2) {
        blocks.push(txt);
      }
    });
  } else {
    const fallback = (root.textContent ?? '').replace(/\r\n/g, '\n');
    blocks.push(fallback);
  }

  const cleaned = blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.replace(/\s+/g, '').length < 40) {
    throw new Error('网页正文字数过少，可能该页面需登录或为动态渲染页面，建议手动复制正文导入。');
  }
  return cleaned;
}

export async function fetchWebExamText(rawUrl: string): Promise<string> {
  const url = rawUrl.trim();
  if (!/^https?:\/\/.+/i.test(url)) {
    throw new Error('请输入以 http:// 或 https:// 开头的有效网页链接。');
  }

  let html = '';
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 13; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      connectTimeout: 15000,
      readTimeout: 15000,
    });
    if (res.status < 200 || res.status >= 400) {
      throw new Error(`抓取网页失败（HTTP ${res.status}）`);
    }
    html = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  } else {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`抓取网页失败（HTTP ${res.status}）`);
      }
      html = await res.text();
    } catch (err) {
      if (err instanceof TypeError) {
        throw new Error(
          '当前浏览器受跨域策略（CORS）限制无法直接抓取该站点；请安装安卓 APK 版直抓，或复制网页正文切回「粘贴文本」导入。'
        );
      }
      throw err;
    }
  }

  if (/<html|<body|<div|<p/i.test(html)) {
    return extractCleanTextFromHtml(html);
  }
  return html.trim();
}
