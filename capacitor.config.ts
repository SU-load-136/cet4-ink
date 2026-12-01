import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cet4ink.app',
  appName: 'CET4-Ink',
  webDir: 'dist',
  server: {
    // 使用 https://localhost 原点运行，保证 IndexedDB / ServiceWorker / 剪贴板 API 行为与 PWA 一致
    androidScheme: 'https',
  },
  android: {
    // 允许接入局域网内 HTTP 本地部署大模型（如 Ollama / LM Studio）
    allowMixedContent: true,
    backgroundColor: '#f8fafc',
  },
};

export default config;
