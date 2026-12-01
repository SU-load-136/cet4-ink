import { getStroke } from 'perfect-freehand';
import type { InkStroke } from '../types';
import {
  HIGHLIGHTER_STROKE_OPTIONS,
  PAPER_LOGIC_WIDTH,
  PEN_STROKE_OPTIONS,
} from '../constants/drawing';

function average(a: number, b: number): number {
  return (a + b) / 2;
}

/**
 * 将 perfect-freehand 返回的轮廓点转为二次贝塞尔平滑 SVG path
 */
export function getSvgPathFromStroke(points: number[][]): string {
  const len = points.length;
  if (len === 0) return '';
  if (len === 1) {
    const [x, y] = points[0];
    return `M ${x.toFixed(2)} ${y.toFixed(2)} a 1 1 0 1 0 0.01 0 Z`;
  }

  let a = points[0];
  let b = points[1];
  const c = points[2];

  if (!c) {
    return `M ${a[0].toFixed(2)} ${a[1].toFixed(2)} L ${b[0].toFixed(2)} ${b[1].toFixed(2)} Z`;
  }

  let result = `M ${a[0].toFixed(2)} ${a[1].toFixed(2)} Q ${b[0].toFixed(2)} ${b[1].toFixed(2)} ${average(
    b[0],
    c[0]
  ).toFixed(2)} ${average(b[1], c[1]).toFixed(2)} T`;

  for (let i = 2, max = len - 1; i < max; i++) {
    a = points[i];
    b = points[i + 1];
    result += ` ${average(a[0], b[0]).toFixed(2)} ${average(a[1], b[1]).toFixed(2)}`;
  }

  result += ' Z';
  return result;
}

/**
 * 检测压感数组是否为无真实压感的默认设备（pressure 全为 0 或 0.5）
 */
export function shouldSimulatePressure(points: [number, number, number][]): boolean {
  if (points.length === 0) return true;
  return points.every(([, , p]) => p === 0 || p === 0.5);
}

/**
 * 基于 PRD 参数生成钢笔 / 荧光笔矢量 SVG 路径
 */
export function renderStrokePathData(
  tool: 'pen' | 'highlighter',
  points: [number, number, number][],
  customSize?: number,
  forceSimulatePressure = false
): string {
  if (points.length === 0) return '';

  if (tool === 'highlighter') {
    const outline = getStroke(points, {
      ...HIGHLIGHTER_STROKE_OPTIONS,
      size: customSize ?? HIGHLIGHTER_STROKE_OPTIONS.size,
      simulatePressure: false,
    });
    return getSvgPathFromStroke(outline);
  }

  const outline = getStroke(points, {
    ...PEN_STROKE_OPTIONS,
    size: customSize ?? PEN_STROKE_OPTIONS.size,
    simulatePressure: forceSimulatePressure || shouldSimulatePressure(points),
  });
  return getSvgPathFromStroke(outline);
}

/**
 * 将屏幕指针坐标等比换算为 800px 逻辑坐标 [xLogic, yLogic, pressure]
 */
export function clientToLogicPoint(
  clientX: number,
  clientY: number,
  pressure: number,
  rect: DOMRect,
  paraLogicHeight: number
): [number, number, number] {
  const safeWidth = Math.max(1, rect.width);
  const safeHeight = Math.max(1, rect.height);
  const safeLogicHeight = Math.max(1, paraLogicHeight);

  const xLogic = Math.min(
    PAPER_LOGIC_WIDTH,
    Math.max(0, ((clientX - rect.left) / safeWidth) * PAPER_LOGIC_WIDTH)
  );
  const yLogic = Math.min(
    safeLogicHeight,
    Math.max(0, ((clientY - rect.top) / safeHeight) * safeLogicHeight)
  );

  return [Number(xLogic.toFixed(2)), Number(yLogic.toFixed(2)), Number((pressure ?? 0.5).toFixed(3))];
}

function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ox = px - ax;
    const oy = py - ay;
    return ox * ox + oy * oy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const rx = px - projX;
  const ry = py - projY;
  return rx * rx + ry * ry;
}

/**
 * 判断逻辑坐标点是否命中某条笔画（用于按笔画橡皮擦）
 */
export function isPointNearStroke(xLogic: number, yLogic: number, stroke: InkStroke): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;

  const hitRadius = stroke.tool === 'highlighter' ? 16 : 10;
  const hitRadiusSq = hitRadius * hitRadius;

  if (pts.length === 1) {
    const dx = xLogic - pts[0][0];
    const dy = yLogic - pts[0][1];
    return dx * dx + dy * dy <= hitRadiusSq;
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = distToSegmentSq(xLogic, yLogic, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (dSq <= hitRadiusSq) return true;
  }
  return false;
}

/**
 * 连续滑动橡皮擦线段采样命中，避免快速滑动漏擦笔画
 */
export function findHitStrokeIds(
  fromPt: [number, number],
  toPt: [number, number],
  strokes: InkStroke[]
): string[] {
  if (strokes.length === 0) return [];
  const dx = toPt[0] - fromPt[0];
  const dy = toPt[1] - fromPt[1];
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 6));

  const hitIds = new Set<string>();
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = fromPt[0] + dx * t;
    const py = fromPt[1] + dy * t;
    for (const stroke of strokes) {
      if (!hitIds.has(stroke.id) && isPointNearStroke(px, py, stroke)) {
        hitIds.add(stroke.id);
      }
    }
  }
  return Array.from(hitIds);
}
