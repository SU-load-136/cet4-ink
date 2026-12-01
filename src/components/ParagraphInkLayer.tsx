import React, { useEffect, useMemo, useRef, useState } from 'react';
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
 * - 内嵌透明 <svg class="ink-layer" viewBox="0 0 800 H"> 默认 pointer-events: none
 * - ResizeObserver 精确跟踪当前段落逻辑高度，保证任意缩放与下方贴纸展开/折叠零偏移
 * - onPointerDownCapture 按 pointerType 分流 pen / touch，实现可调冷却期 + 手掌压屏拦截 + touchmove 锁
 */
export const ParagraphInkLayer: React.FC<ParagraphInkLayerProps> = ({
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
  const [paraLogicHeight, setParaLogicHeight] = useState<number>(180);
  const [draftPoints, setDraftPoints] = useState<[number, number, number][] | null>(null);

  const activeStrokePointsRef = useRef<[number, number, number][]>([]);
  const lastEraserPointRef = useRef<[number, number] | null>(null);
  const isLocalDrawingRef = useRef<boolean>(false);
  const isLocalErasingRef = useRef<boolean>(false);

  // 1. ResizeObserver 跟踪该段落逻辑高度（offsetHeight 不受外层 CSS scale 影响，恒为 800px 逻辑坐标高度）
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateHeight = () => {
      const h = Math.max(48, Math.ceil(el.offsetHeight));
      setParaLogicHeight((prev) => (prev === h ? prev : h));
    };

    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    updateHeight();

    return () => ro.disconnect();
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

  const renderedStrokes = useMemo(() => {
    return strokes.map((stroke) => ({
      stroke,
      d: renderStrokePathData(
        stroke.tool,
        stroke.points,
        stroke.size,
        settings.forceSimulatePressure
      ),
    }));
  }, [strokes, settings.forceSimulatePressure]);

  const draftPathData = useMemo(() => {
    if (!draftPoints || draftPoints.length === 0 || drawTool === 'eraser') return '';
    const size =
      drawTool === 'highlighter'
        ? settings.highlighterSize || HIGHLIGHTER_STROKE_OPTIONS.size
        : settings.penSize || PEN_STROKE_OPTIONS.size;
    return renderStrokePathData(drawTool, draftPoints, size, settings.forceSimulatePressure);
  }, [draftPoints, drawTool, settings.highlighterSize, settings.penSize, settings.forceSimulatePressure]);

  const eraseAtPoints = (samples: [number, number, number][]) => {
    if (samples.length === 0) return;
    const hitSet = new Set<string>();
    for (const [x, y] of samples) {
      const prev = lastEraserPointRef.current ?? [x, y];
      const ids = findHitStrokeIds(prev, [x, y], strokes);
      for (const id of ids) hitSet.add(id);
      lastEraserPointRef.current = [x, y];
    }
    if (hitSet.size > 0) {
      onEraseStrokes(paraId, Array.from(hitSet));
    }
  };

  const sampleCoalescedLogicPoints = (
    e: React.PointerEvent<HTMLDivElement>
  ): [number, number, number][] => {
    const el = containerRef.current;
    if (!el) return [];
    const rect = el.getBoundingClientRect();
    const native = e.nativeEvent;
    const coalesced =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : null;
    const events = coalesced && coalesced.length > 0 ? coalesced : [native];

    return events.map((pt) =>
      clientToLogicPoint(pt.clientX, pt.clientY, pt.pressure, rect, paraLogicHeight)
    );
  };

  const finishActiveStroke = (pointerId: number, el?: HTMLDivElement) => {
    const session = penSessionRef.current;
    if (session.activePenId !== pointerId) return;

    session.activePenId = null;
    session.lastPenUpTime = performance.now();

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
      setDraftPoints(null);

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
      // 触摸/手掌防误触分流：正在书写、抬笔冷却期内、或接触面 > palmMaxSize 直接拦截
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

    // 进入手写 / 擦除模式
    session.activePenId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 兼容部分桌面浏览器合成事件
    }
    e.preventDefault();
    e.stopPropagation();

    const samples = sampleCoalescedLogicPoints(e);
    if (samples.length === 0) return;

    if (drawTool === 'eraser') {
      isLocalErasingRef.current = true;
      lastEraserPointRef.current = [samples[0][0], samples[0][1]];
      eraseAtPoints(samples);
      return;
    }

    isLocalDrawingRef.current = true;
    activeStrokePointsRef.current = samples;
    setDraftPoints([...samples]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    if (session.activePenId !== e.pointerId) return;

    e.preventDefault();
    const samples = sampleCoalescedLogicPoints(e);
    if (samples.length === 0) return;

    if (isLocalErasingRef.current) {
      eraseAtPoints(samples);
      return;
    }

    if (isLocalDrawingRef.current) {
      activeStrokePointsRef.current = [...activeStrokePointsRef.current, ...samples];
      setDraftPoints([...activeStrokePointsRef.current]);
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
      finishActiveStroke(e.pointerId, e.currentTarget);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const session = penSessionRef.current;
    const now = performance.now();
    // 刚结束书写/冷却期/刚发生过手掌拦截，防止触发底层单词弹窗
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

      {/* 段落级矢量手写层：默认 pointer-events: none，不阻塞正常滚动与指点查词 */}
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
        {/* 1. 先绘制荧光笔底色（不遮挡钢笔字迹） */}
        {renderedStrokes
          .filter(({ stroke }) => stroke.tool === 'highlighter')
          .map(({ stroke, d }) => (
            <path
              key={stroke.id}
              d={d}
              fill={stroke.color}
              style={{
                mixBlendMode: highlighterBlend,
                opacity: 0.35,
              }}
            />
          ))}

        {/* 2. 正在书写的荧光笔草稿 */}
        {draftPathData && drawTool === 'highlighter' && (
          <path
            d={draftPathData}
            fill={highlighterColor}
            style={{
              mixBlendMode: highlighterBlend,
              opacity: 0.35,
            }}
          />
        )}

        {/* 3. 再绘制钢笔笔迹 */}
        {renderedStrokes
          .filter(({ stroke }) => stroke.tool === 'pen')
          .map(({ stroke, d }) => (
            <path key={stroke.id} d={d} fill={stroke.color} />
          ))}

        {/* 4. 正在书写的钢笔草稿 */}
        {draftPathData && drawTool === 'pen' && <path d={draftPathData} fill={penColor} />}
      </svg>
    </div>
  );
};
