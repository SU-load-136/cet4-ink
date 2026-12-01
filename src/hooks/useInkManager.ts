import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../db/dexie';
import { AUTO_SAVE_DEBOUNCE_MS } from '../constants/drawing';
import type { InkStroke } from '../types';

export type SaveStatus = 'saved' | 'dirty' | 'saving';

type InkHistoryCommand =
  | { type: 'add'; stroke: InkStroke }
  | { type: 'erase'; strokes: InkStroke[] };

function groupStrokesByPara(strokes: InkStroke[]): Record<string, InkStroke[]> {
  const grouped: Record<string, InkStroke[]> = {};
  for (const stroke of strokes) {
    if (!grouped[stroke.paraId]) {
      grouped[stroke.paraId] = [];
    }
    grouped[stroke.paraId].push(stroke);
  }
  for (const paraId of Object.keys(grouped)) {
    grouped[paraId].sort((a, b) => a.createdAt - b.createdAt);
  }
  return grouped;
}

export function useInkManager(paperId: string) {
  const [strokesByPara, setStrokesByPara] = useState<Record<string, InkStroke[]>>({});
  const [past, setPast] = useState<InkHistoryCommand[]>([]);
  const [future, setFuture] = useState<InkHistoryCommand[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  // 使用同步镜像 Ref，确保 StrictMode 下撤销/重做与擦除历史栈绝对纯洁且不重复入栈
  const strokesRef = useRef<Record<string, InkStroke[]>>({});
  const pastRef = useRef<InkHistoryCommand[]>([]);
  const futureRef = useRef<InkHistoryCommand[]>([]);

  const pendingPutsRef = useRef<Map<string, InkStroke>>(new Map());
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<number | null>(null);
  const loadedPaperIdRef = useRef<string>('');

  const commitInkState = useCallback(
    (
      nextStrokes: Record<string, InkStroke[]>,
      nextPast: InkHistoryCommand[],
      nextFuture: InkHistoryCommand[]
    ) => {
      strokesRef.current = nextStrokes;
      pastRef.current = nextPast;
      futureRef.current = nextFuture;
      setStrokesByPara(nextStrokes);
      setPast(nextPast);
      setFuture(nextFuture);
    },
    []
  );

  const flushNow = useCallback(async () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    const puts = Array.from(pendingPutsRef.current.values());
    const deletes = Array.from(pendingDeletesRef.current.values());
    if (puts.length === 0 && deletes.length === 0) {
      setSaveStatus('saved');
      return;
    }

    pendingPutsRef.current.clear();
    pendingDeletesRef.current.clear();
    setSaveStatus('saving');

    try {
      await db.transaction('rw', db.strokes, async () => {
        if (deletes.length > 0) {
          await db.strokes.bulkDelete(deletes);
        }
        if (puts.length > 0) {
          await db.strokes.bulkPut(puts);
        }
      });
      setSaveStatus('saved');
    } catch (err) {
      console.error('保存手写笔迹失败:', err);
      for (const s of puts) pendingPutsRef.current.set(s.id, s);
      for (const id of deletes) pendingDeletesRef.current.add(id);
      setSaveStatus('dirty');
    }
  }, []);

  const scheduleFlush = useCallback(() => {
    setSaveStatus('dirty');
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
    }
    flushTimerRef.current = window.setTimeout(() => {
      void flushNow();
    }, AUTO_SAVE_DEBOUNCE_MS);
  }, [flushNow]);

  const reloadPaperStrokes = useCallback(
    async (targetPaperId: string) => {
      if (!targetPaperId) {
        commitInkState({}, [], []);
        return;
      }
      const rows = await db.strokes.where('paperId').equals(targetPaperId).toArray();
      commitInkState(groupStrokesByPara(rows), [], []);
    },
    [commitInkState]
  );

  useEffect(() => {
    let cancelled = false;

    async function switchPaper() {
      if (loadedPaperIdRef.current && loadedPaperIdRef.current !== paperId) {
        await flushNow();
      }
      loadedPaperIdRef.current = paperId;

      if (!paperId) {
        if (!cancelled) commitInkState({}, [], []);
        return;
      }

      const rows = await db.strokes.where('paperId').equals(paperId).toArray();
      if (!cancelled) {
        commitInkState(groupStrokesByPara(rows), [], []);
        setSaveStatus('saved');
      }
    }

    void switchPaper();

    return () => {
      cancelled = true;
    };
  }, [paperId, flushNow, commitInkState]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushNow();
      }
    };
    const handlePageHide = () => {
      void flushNow();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      void flushNow();
    };
  }, [flushNow]);

  const queuePutStrokes = useCallback(
    (strokes: InkStroke[]) => {
      for (const s of strokes) {
        pendingDeletesRef.current.delete(s.id);
        pendingPutsRef.current.set(s.id, s);
      }
      scheduleFlush();
    },
    [scheduleFlush]
  );

  const queueDeleteStrokeIds = useCallback(
    (ids: string[]) => {
      for (const id of ids) {
        pendingPutsRef.current.delete(id);
        pendingDeletesRef.current.add(id);
      }
      scheduleFlush();
    },
    [scheduleFlush]
  );

  const addStroke = useCallback(
    (stroke: InkStroke) => {
      const currentMap = strokesRef.current;
      const paraList = currentMap[stroke.paraId] ?? [];
      const nextMap = {
        ...currentMap,
        [stroke.paraId]: [...paraList, stroke],
      };
      const nextPast: InkHistoryCommand[] = [...pastRef.current, { type: 'add', stroke }];
      commitInkState(nextMap, nextPast, []);
      queuePutStrokes([stroke]);
    },
    [commitInkState, queuePutStrokes]
  );

  const eraseStrokes = useCallback(
    (paraId: string, strokeIds: string[]) => {
      if (strokeIds.length === 0) return;
      const targetIdSet = new Set(strokeIds);
      const currentMap = strokesRef.current;
      const paraList = currentMap[paraId] ?? [];
      const removed = paraList.filter((s) => targetIdSet.has(s.id));
      if (removed.length === 0) return;

      const nextMap = {
        ...currentMap,
        [paraId]: paraList.filter((s) => !targetIdSet.has(s.id)),
      };
      const nextPast: InkHistoryCommand[] = [...pastRef.current, { type: 'erase', strokes: removed }];
      commitInkState(nextMap, nextPast, []);
      queueDeleteStrokeIds(removed.map((s) => s.id));
    },
    [commitInkState, queueDeleteStrokeIds]
  );

  const undo = useCallback(() => {
    const currentPast = pastRef.current;
    if (currentPast.length === 0) return;

    const cmd = currentPast[currentPast.length - 1];
    const nextPast = currentPast.slice(0, -1);
    const nextFuture = [...futureRef.current, cmd];
    const nextMap = { ...strokesRef.current };

    if (cmd.type === 'add') {
      const target = cmd.stroke;
      nextMap[target.paraId] = (nextMap[target.paraId] ?? []).filter((s) => s.id !== target.id);
      commitInkState(nextMap, nextPast, nextFuture);
      queueDeleteStrokeIds([target.id]);
    } else {
      for (const s of cmd.strokes) {
        const existing = nextMap[s.paraId] ?? [];
        if (!existing.some((x) => x.id === s.id)) {
          nextMap[s.paraId] = [...existing, s].sort((a, b) => a.createdAt - b.createdAt);
        }
      }
      commitInkState(nextMap, nextPast, nextFuture);
      queuePutStrokes(cmd.strokes);
    }
  }, [commitInkState, queueDeleteStrokeIds, queuePutStrokes]);

  const redo = useCallback(() => {
    const currentFuture = futureRef.current;
    if (currentFuture.length === 0) return;

    const cmd = currentFuture[currentFuture.length - 1];
    const nextFuture = currentFuture.slice(0, -1);
    const nextPast = [...pastRef.current, cmd];
    const nextMap = { ...strokesRef.current };

    if (cmd.type === 'add') {
      const target = cmd.stroke;
      const existing = nextMap[target.paraId] ?? [];
      if (!existing.some((s) => s.id === target.id)) {
        nextMap[target.paraId] = [...existing, target].sort((a, b) => a.createdAt - b.createdAt);
      }
      commitInkState(nextMap, nextPast, nextFuture);
      queuePutStrokes([target]);
    } else {
      const removeIds = new Set(cmd.strokes.map((s) => s.id));
      for (const s of cmd.strokes) {
        nextMap[s.paraId] = (nextMap[s.paraId] ?? []).filter((item) => !removeIds.has(item.id));
      }
      commitInkState(nextMap, nextPast, nextFuture);
      queueDeleteStrokeIds(Array.from(removeIds));
    }
  }, [commitInkState, queueDeleteStrokeIds, queuePutStrokes]);

  return {
    strokesByPara,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    saveStatus,
    addStroke,
    eraseStrokes,
    undo,
    redo,
    flushNow,
    reloadPaperStrokes,
  };
}
