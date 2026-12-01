/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

declare module 'mammoth/mammoth.browser' {
  const mammoth: {
    extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  export default mammoth;
}
