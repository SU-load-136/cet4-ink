import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  HIGHLIGHTER_STROKE_OPTIONS,
  PALM_MAX_SIZE,
  PAPER_LOGIC_WIDTH,
  PEN_COOLDOWN_MS,
  PEN_STROKE_OPTIONS,
} from '../constants/drawing';
import type { AppSettings, DrawTool, InkStroke, PaperTheme } from '../types';
import {
  clientToLogicPoint,
  findHitStrokeIds,
  getCachedStrokePathData,
  renderStrokePathData,
} from '../utils/strokeMath';

export interface PenSessionSharedState {
  activePenId: number | null;
  lastPenUpTime: number;
  suppressedTouchIds: Set<number>;
  lastSuppressionTime: number;
}

export function createPenSessionState(): PenSessionSharedState {
  return {
    activePenId: null,
    lastPenUpTime: 0,
    suppressedTouchIds: new Set<number>(),
    lastSuppressionTime: 0,
  };
}

interface ParagraphInkLayerProps {
  paperId: string;
  paraId: string;
  paperTheme: PaperTheme;
  strokes: InkStroke[];
  showInk: boolean;
  drawTool: DrawTool;
  penColor: string;
  highlighterColor: string;
  allowFingerDraw: boolean;
  settings: AppSettings;
  penSessionRef: React.MutableRefObject<PenSessionSharedState>;
  onAddStroke: (stroke: InkStroke) => void;
  onEraseStrokes: (paraId: string, strokeIds: string[]) => void;
  children: React.ReactNode;
}

/**
 * 段落级手写画布与「笔指分离 + 防误触」容器：
 * - 历史笔画通过 WeakMap 缓存 SVG path（O(1) 命中）
 * - 书写过程中使用 requestAnimationFrame + 原生 SVG DOM 直绘草稿路径，彻底消除高频 pointermove 的 React 重渲染
 */
export const ParagraphInkLayer: React.FC<ParagraphInkLayerProps> = memo(({
  paperId,
  paraId,
  paperTheme,
  strokes,
  showInk,
  drawTool,
  penColor,
  highlighterColor,
  allowFingerDraw,
  settings,
  penSessionRef,
  onAddStroke,
  onEraseStrokes,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const draftHighlighterRef = useRef<SVGPathElement>(null);
  const draftPenRef = useRef<SVGPathElement>(null);
  const cachedRectRef = useRef<DOMRect | null>(null);
  const draftRafRef = useRef<number | null>(null);

  const [paraLogicHeight, setParaLogicHeight] = useState<number>(180);

  const activeStrokePointsRef = useRef<[number, number, number][]>([]);
  const lastEraserPointRef = useRef<[number, number] | null>(null);
  const isLocalDrawingRef = useRef<boolean>(false);
  const isLocalErasingRef = useRef<boolean>(false);

  // 1. ResizeObserver 跟踪该段落逻辑高度，并使当前缓存容器矩形失效
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateHeight = () => {
      cachedRectRef.current = null;
      const h = Math.max(48, Math.ceil(el.offsetHeight));
      setParaLogicHeight((prev) => (prev === h ? prev : h));
    };

    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    updateHeight();

    return () => {
      ro.disconnect();
      if (draftRafRef.current !== null) {
        cancelAnimationFrame(draftRafRef.current);
        draftRafRef.current = null;
      }
    };
  }, []);

  // 2. 挂载非被动 touchmove 监听，防止 iPadOS Safari 手写笔书写时触发页面橡皮筋滚动
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleTouchMove = (ev: TouchEvent) => {
      if (penSessionRef.current.activePenId !== null) {
        ev.preventDefault();
      }
    };

    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, [penSessionRef]);

  const palmCooldownMs = settings.palmCooldownMs || PEN_COOLDOWN_MS;
  const palmMaxSize = settings.palmSizeThreshold || PALM_MAX_SIZE;
  const effectiveAllowFinger = !settings.stylusOnlyMode && allowFingerDraw;

  // 单次遍历分类并读取 WeakMap 缓存 SVG 路径
  const { highlighterPaths, penPaths } = useMemo(() => {
    const hList: { id: string; d: string; color: string }[] = [];
    const pList: { id: string; d: string; color: string }[] = [];
    for (let i = 0; i < strokes.length; i++) {
      const stroke = strokes[i];
      const d = getCachedStrokePathData(stroke, settings.forceSimulatePressure);
      const item = { id: stroke.id, d, color: stroke.color };
      if (stroke.tool === 'highlighter') {
        hList.push(item);
      } else {
        pList.push(item);
      }
    }
    return { highlighterPaths: hList, penPaths: pList };
  }, [strokes, settings.forceSimulatePressure]);

  const clearDraftPathsImmediate = () => {
    if (draftRafRef.current !== null) {
      cancelAnimationFrame(draftRafRef.current);
      draftRafRef.current = null;
    }
    draftHighlighterRef.current?.setAttribute('d', '');
    draftPenRef.current?.setAttribute('d', '');
  };

  const flushDraftPathFrame = () => {
    draftRafRef.current = null;
    const pts = activeStrokePointsRef.current;
    if (pts.length === 0 || drawTool === 'eraser') return;

    const isHighlighter = drawTool === 'highlighter';
    const size = isHighlighter
      ? settings.highlighterSize || HIGHLIGHTER_STROKE_OPTIONS.size
      : settings.penSize || PEN_STROKE_OPTIONS.size;

    const d = renderStrokePathData(drawTool, pts, size, settings.forceSimulatePressure);
    const targetEl = isHighlighter ? draftHighlighterRef.current : draftPenRef.current;
    const otherEl = isHighlighter ? draftPenRef.current : draftHighlighterRef.current;
    targetEl?.setAttribute('d', d);
    otherEl?.setAttribute('d', '');
  };

  const scheduleDraftPathFrame = () => {
    if (draftRafRef.current !== null) return;
    draftRafRef.current = requestAnimationFrame(flushDraftPathFrame);
  };

  const eraseAtPoints = (samples: [number, number, number][]) => {
    if (samples.length === 0) return;
    const hitSet = new Set<string>();
    for (let i = 0; i < samples.length; i++) {
      const [x, y] = samples[i];
      const prev = lastEraserPointRef.current ?? [x, y];
      const ids = findHitStrokeIds(prev, [x, y], strokes);
      for (let j = 0; j < ids.length; j++) hitSet.add(ids[j]);
      lastEraserPointRef.current = [x, y];
    }
    if (hitSet.size > 0) {
      onEraseStrokes(paraId, Array.from(hitSet));
    }
  };

  const sampleCoalescedLogicPoints = (
    e: React.PointerEvent<HTMLDivElement>,
    forceRefreshRect = false
  ): [number, number, number][] => {
    const el = containerRef.current;
    if (!el) return [];
    let rect = cachedRectRef.current;
    if (!rect || forceRefreshRect) {
      rect = el.getBoundingClientRect();
      cachedRectRef.current = rect;
    }
    const native = e.nativeEvent;
    const coalesced =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : null;
    const events = coalesced && coalesced.length > 0 ? coalesced : [native];

    const out = new Array<[number, number, number]>(events.length);
    for (let i = 0; i < events.length; i++) {
      const pt = events[i];
      out[i] = clientToLogicPoint(pt.clientX, pt.clientY, pt.pressure, rect, paraLogicHeight);
    }
    return out;
  };

  const finishActiveStroke = (pointerId: number, el?: HTMLDivElement) => {
    const session = penSessionRef.current;
    if (session.activePenId !== pointerId) return;

    session.activePenId = null;
    session.lastPenUpTime = performance.now();
    cachedRectRef.current = null;

    if (el && el.hasPointerCapture(pointerId)) {
      try {
        el.releasePointerCapture(pointerId);
      } catch {
        // 忽略已经释放的指针捕获
      }
    }

    if (isLocalErasingRef.current) {
      isLocalErasingRef.current = false;
      lastEraserPointRef.current = null;
      return;
    }

    if (isLocalDrawingRef.current) {
      isLocalDrawingRef.current = false;
      const pts = activeStrokePointsRef.current;
      activeStrokePointsRef.current = [];
      clearDraftPathsImmediate();

      if (pts.length > 0 && drawTool !== 'eraser') {
        const isHighlighter = drawTool === 'highlighter';
        const stroke: InkStroke = {
          id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          paperId,
          paraId,
          tool: isHighlighter ? 'highlighter' : 'pen',
          color: isHighlighter ? highlighterColor : penColor,
          size: isHighlighter
            ? settings.highlighterSize || HIGHLIGHTER_STROKE_OPTIONS.size
            : settings.penSize || PEN_STROKE_OPTIONS.size,
          points: pts,
          createdAt: Date.now(),
        };
        onAddStroke(stroke);
      }
    }
  };

  const handlePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    const now = performance.now();
    const isDrawingInput =
      e.pointerType === 'pen' ||
      (effectiveAllowFinger && (e.pointerType === 'touch' || e.pointerType === 'mouse'));

    if (!isDrawingInput) {
      if (e.pointerType === 'touch') {
        const isPalm = e.width > palmMaxSize || e.height > palmMaxSize;
        const inCooldown = now - session.lastPenUpTime < palmCooldownMs;
        const penBusy = session.activePenId !== null;
        if (penBusy || inCooldown || isPalm) {
          session.suppressedTouchIds.add(e.pointerId);
          session.lastSuppressionTime = now;
          e.stopPropagation();
        }
      }
      return;
    }

    session.activePenId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 兼容部分桌面浏览器合成事件
    }
    e.preventDefault();
    e.stopPropagation();

    const samples = sampleCoalescedLogicPoints(e, true);
    if (samples.length === 0) return;

    if (drawTool === 'eraser') {
      isLocalErasingRef.current = true;
      lastEraserPointRef.current = [samples[0][0], samples[0][1]];
      eraseAtPoints(samples);
      return;
    }

    isLocalDrawingRef.current = true;
    activeStrokePointsRef.current = samples;
    flushDraftPathFrame();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    if (session.activePenId !== e.pointerId) return;

    e.preventDefault();
    const samples = sampleCoalescedLogicPoints(e, false);
    if (samples.length === 0) return;

    if (isLocalErasingRef.current) {
      eraseAtPoints(samples);
      return;
    }

    if (isLocalDrawingRef.current) {
      activeStrokePointsRef.current.push(...samples);
      scheduleDraftPathFrame();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    if (session.suppressedTouchIds.has(e.pointerId)) {
      session.suppressedTouchIds.delete(e.pointerId);
      e.stopPropagation();
      return;
    }
    if (session.activePenId === e.pointerId) {
      e.preventDefault();
      e.stopPropagation();
      finishActiveStroke(e.pointerId, e.currentTarget);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    session.suppressedTouchIds.delete(e.pointerId);
    if (session.activePenId === e.pointerId) {
      cachedRectRef.current = null;
      finishActiveStroke(e.pointerId, e.currentTarget);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    const now = performance.now();
    if (
      session.activePenId !== null ||
      now - session.lastPenUpTime < palmCooldownMs ||
      now - session.lastSuppressionTime < palmCooldownMs
    ) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const highlighterBlend = paperTheme === 'night' ? 'screen' : 'multiply';

  return (
    <div
      ref={containerRef}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClickCapture={handleClickCapture}
      style={{
        touchAction: effectiveAllowFinger ? 'none' : 'pan-x pan-y',
      }}
      className="relative py-1"
    >
      {children}

      {/* 段落级矢量手写层：历史笔画缓存 + 原生 DOM rAF 草稿双层隔离 */}
      <svg
        className={`ink-layer absolute inset-0 w-full h-full pointer-events-none select-none overflow-visible transition-opacity duration-150 ${
          showInk ? 'opacity-100' : 'opacity-0'
        }`}
        viewBox={`0 0 ${PAPER_LOGIC_WIDTH} ${paraLogicHeight}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {highlighterPaths.map((p) => (
          <path
            key={p.id}
            d={p.d}
            fill={p.color}
            style={{
              mixBlendMode: highlighterBlend,
              opacity: 0.35,
            }}
          />
        ))}

        <path
          ref={draftHighlighterRef}
          d=""
          fill={highlighterColor}
          style={{
            mixBlendMode: highlighterBlend,
            opacity: 0.35,
          }}
        />

        {penPaths.map((p) => (
          <path key={p.id} d={p.d} fill={p.color} />
        ))}

        <path ref={draftPenRef} d="" fill={penColor} />
      </svg>
    </div>
  );
});

ParagraphInkLayer.displayName = 'ParagraphInkLayer';
