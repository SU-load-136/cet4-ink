export const PAPER_LOGIC_WIDTH = 800;
export const PEN_COOLDOWN_MS = 300;
export const PALM_MAX_SIZE = 28;
export const AUTO_SAVE_DEBOUNCE_MS = 5000;

export const PEN_COLORS = [
  { label: '墨黑', value: '#1e293b' },
  { label: '深蓝', value: '#2563eb' },
  { label: '批改红', value: '#dc2626' },
] as const;

export const HIGHLIGHTER_COLORS = [
  { label: '荧光黄', value: '#fde047' },
  { label: '樱花粉', value: '#f9a8d4' },
  { label: '晴空蓝', value: '#7dd3fc' },
] as const;

export const PEN_STROKE_OPTIONS = {
  size: 3.2,
  thinning: 0.55,
  smoothing: 0.5,
  streamline: 0.5,
} as const;

export const HIGHLIGHTER_STROKE_OPTIONS = {
  size: 18,
  thinning: 0,
  smoothing: 0.6,
  streamline: 0.6,
} as const;
