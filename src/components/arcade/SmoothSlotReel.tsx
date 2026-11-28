import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * 60fps GPU-Accelerated Mechanical Cylindrical Slot Reel Strip
 *
 * Replaces choppy setInterval symbol swapping with continuous physics-driven
 * vertical scrolling (`translate3d`), subtle anticipation pullback, velocity-linked
 * vertical motion sheen, and weighted mechanical spring overshoot on landing.
 */
interface SmoothSlotReelProps<T> {
  /** Final / idle visible symbols from top to bottom (length === visibleRows) */
  items: T[];
  /** Pool of symbols used to populate the continuous scrolling drum */
  pool: readonly T[];
  /** Whether this reel column is currently spinning */
  spinning: boolean;
  /** Monotonic counter incremented on every spin/respin launch */
  spinId: number;
  /** Number of visible rows in the reel window */
  visibleRows?: number;
  /**
   * When true (ideal for 1-row cylindrical drums like Money Coming & Crazy 777),
   * renders real peeking top & bottom neighboring symbols on the curved drum
   * so they continuously roll into and out of view.
   */
  peekNeighbors?: boolean;
  /** Drum linear cruise speed in cells per second */
  cellsPerSecond?: number;
  /** Optional counter: increments to run a physical vertical Ex-Nudge ratchet slide */
  nudgeKey?: number;
  /** Optional container className */
  className?: string;
  /** Optional inline style on the outer reel window */
  style?: React.CSSProperties;
  /** Render function for each symbol cell */
  renderCell: (
    item: T,
    meta: {
      rowIndex: number; // 0..visibleRows-1 for active visible rows, -1 for drum filler/peek
      isSpinning: boolean;
      isPeek: boolean;
    }
  ) => React.ReactNode;
}

const LOOP_EXTRA_CELLS = 10;

function pickRandom<T>(pool: readonly T[], fallback: T): T {
  if (!pool.length) return fallback;
  return pool[Math.floor(Math.random() * pool.length)];
}

type ReelAnimMode = 'idle' | 'spinning' | 'settling' | 'nudging';

export function SmoothSlotReel<T>({
  items,
  pool,
  spinning,
  spinId,
  visibleRows = 1,
  peekNeighbors = false,
  cellsPerSecond = 18,
  nudgeKey = 0,
  className = '',
  style,
  renderCell,
}: SmoothSlotReelProps<T>) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const streakRef = useRef<HTMLDivElement | null>(null);

  const [cellHeight, setCellHeight] = useState<number>(visibleRows === 1 ? 114 : 70);
  const cellHeightRef = useRef<number>(cellHeight);
  cellHeightRef.current = cellHeight;

  const peekPad = peekNeighbors ? 1 : 0;
  const totalWindowCells = visibleRows + peekPad * 2;
  const loopCells = Math.max(LOOP_EXTRA_CELLS, visibleRows + 8);

  // Measure real container height accurately for pixel-exact translate3d scrolling
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight;
      if (h > 10) {
        const nextCellH = h / visibleRows;
        setCellHeight(nextCellH);
        cellHeightRef.current = nextCellH;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visibleRows]);

  const neighborsRef = useRef<{ top: T; bottom: T }>({
    top: pickRandom(pool, items[0]),
    bottom: pickRandom(pool, items[items.length - 1] ?? items[0]),
  });

  const buildIdleStrip = (currentItems: T[]): T[] => {
    if (!peekNeighbors) return [...currentItems];
    return [neighborsRef.current.top, ...currentItems, neighborsRef.current.bottom];
  };

  const [stripState, setStripState] = useState<{
    items: T[];
    mode: ReelAnimMode;
    runToken: number;
  }>(() => ({
    items: buildIdleStrip(items),
    mode: 'idle',
    runToken: 0,
  }));

  const prevSpinningRef = useRef<boolean>(false);
  const prevSpinIdRef = useRef<number>(spinId);
  const prevItemsRef = useRef<T[]>(items);
  const lastNudgeKeyRef = useRef<number>(nudgeKey);
  const rafRef = useRef<number>(0);

  const applyTransform = (yPx: number, blurPx = 0, streakOpacity = 0) => {
    const strip = stripRef.current;
    if (strip) {
      strip.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0)`;
      strip.style.filter = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
    }
    const streak = streakRef.current;
    if (streak) {
      streak.style.opacity = streakOpacity.toFixed(3);
    }
  };

  // Sync idle props when changed externally (e.g. variant switch or initial render)
  useEffect(() => {
    if (!spinning && stripState.mode === 'idle') {
      prevItemsRef.current = items;
      setStripState((prev) => ({
        ...prev,
        items: buildIdleStrip(items),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, spinning, peekNeighbors]);

  // Trigger physical Ex-Nudge vertical slide when nudgeKey increments
  useEffect(() => {
    if (nudgeKey === lastNudgeKeyRef.current) return;
    lastNudgeKeyRef.current = nudgeKey;
    if (spinning) return;

    const oldItems = prevItemsRef.current;
    const nudgeStrip: T[] = [
      ...(peekNeighbors ? [neighborsRef.current.top] : []),
      ...items,
      ...oldItems.slice(0, Math.max(1, visibleRows)),
    ];
    prevItemsRef.current = items;
    setStripState((prev) => ({
      items: nudgeStrip,
      mode: 'nudging',
      runToken: prev.runToken + 1,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nudgeKey]);

  // Detect spin start / stop transitions and prepare exact DOM strips before animation starts
  useEffect(() => {
    const startedNewSpin =
      spinning && (!prevSpinningRef.current || spinId !== prevSpinIdRef.current);
    const stoppedSpinning = !spinning && prevSpinningRef.current;

    prevSpinningRef.current = spinning;
    prevSpinIdRef.current = spinId;

    if (startedNewSpin) {
      const filler: T[] = Array.from({ length: loopCells }, () =>
        pickRandom(pool, prevItemsRef.current[0] ?? items[0])
      );
      const fullStrip: T[] = [
        ...filler,
        ...prevItemsRef.current,
        ...(peekNeighbors ? [neighborsRef.current.bottom] : []),
      ];
      setStripState((prev) => ({
        items: fullStrip,
        mode: 'spinning',
        runToken: prev.runToken + 1,
      }));
    } else if (stoppedSpinning) {
      neighborsRef.current = {
        top: pickRandom(pool, items[0]),
        bottom: pickRandom(pool, items[items.length - 1] ?? items[0]),
      };
      const trailCount = 4;
      const trail: T[] = Array.from({ length: trailCount }, () =>
        pickRandom(pool, items[0])
      );
      const landingStrip: T[] = [
        ...(peekNeighbors ? [neighborsRef.current.top] : []),
        ...items,
        ...trail,
      ];
      prevItemsRef.current = items;
      setStripState((prev) => ({
        items: landingStrip,
        mode: 'settling',
        runToken: prev.runToken + 1,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning, spinId]);

  // Frame-locked layout effect: sets initial transform BEFORE browser paint and drives 60fps RAF
  useLayoutEffect(() => {
    cancelAnimationFrame(rafRef.current);
    const ch = cellHeightRef.current;
    const baseOffset = peekNeighbors ? -ch : 0;

    if (stripState.mode === 'idle') {
      applyTransform(baseOffset, 0, 0);
      return;
    }

    if (stripState.mode === 'spinning') {
      const startAnchorY = -(loopCells * ch);
      const loopSpanPx = loopCells * ch;
      let y = startAnchorY;
      let vel = 0;
      const maxSpeed = cellsPerSecond * ch;
      const launchStart = performance.now();
      let lastTs = launchStart;

      applyTransform(y, 0, 0);

      const tickSpin = (now: number) => {
        const dt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        const elapsedMs = now - launchStart;

        if (elapsedMs < 64) {
          // Mechanical anticipation upward pullback (-8.5px)
          const p = elapsedMs / 64;
          y = startAnchorY - Math.sin(p * Math.PI) * 8.5;
          applyTransform(y, 0, 0);
        } else {
          const accelT = Math.min(1, (elapsedMs - 64) / 145);
          const targetVel = maxSpeed * (0.28 + 0.72 * (1 - Math.pow(1 - accelT, 3)));
          vel += (targetVel - vel) * Math.min(1, dt * 18);

          y += vel * dt;
          while (y >= 0) {
            y -= loopSpanPx;
          }
          const speedRatio = Math.min(1, vel / Math.max(1, maxSpeed));
          applyTransform(y, speedRatio * 1.15, speedRatio * 0.24);
        }
        rafRef.current = requestAnimationFrame(tickSpin);
      };

      rafRef.current = requestAnimationFrame(tickSpin);
      return () => cancelAnimationFrame(rafRef.current);
    }

    if (stripState.mode === 'settling') {
      const trailCount = 4;
      const startY = baseOffset - trailCount * ch;
      const travelDist = baseOffset - startY;
      const settleDuration = cellsPerSecond > 20 ? 275 : 385;
      const settleStart = performance.now();

      applyTransform(startY, 0.9, 0.16);

      const tickSettle = (now: number) => {
        const t = Math.min(1, (now - settleStart) / settleDuration);
        // Mechanical back-out spring curve: smooth deceleration, ~12px downward overshoot, crisp snap back
        const c1 = 1.6;
        const c3 = c1 + 1;
        const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

        const y = startY + travelDist * eased;
        const blur = t < 0.56 ? (1 - t / 0.56) * 0.9 : 0;
        const streak = t < 0.48 ? (1 - t / 0.48) * 0.14 : 0;
        applyTransform(y, blur, streak);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(tickSettle);
        } else {
          applyTransform(baseOffset, 0, 0);
          setStripState((prev) => ({
            items: buildIdleStrip(prevItemsRef.current),
            mode: 'idle',
            runToken: prev.runToken,
          }));
        }
      };

      rafRef.current = requestAnimationFrame(tickSettle);
      return () => cancelAnimationFrame(rafRef.current);
    }

    if (stripState.mode === 'nudging') {
      const startY = baseOffset - Math.max(1, visibleRows) * ch;
      const travelDist = baseOffset - startY;
      const duration = 520;
      const startTs = performance.now();

      applyTransform(startY, 0.6, 0.12);

      const tickNudge = (now: number) => {
        const t = Math.min(1, (now - startTs) / duration);
        const c1 = 2.05;
        const c3 = c1 + 1;
        const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

        const y = startY + travelDist * eased;
        const blur = t < 0.6 ? (1 - t / 0.6) * 0.85 : 0;
        applyTransform(y, blur, t < 0.5 ? (1 - t / 0.5) * 0.16 : 0);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(tickNudge);
        } else {
          applyTransform(baseOffset, 0, 0);
          setStripState((prev) => ({
            items: buildIdleStrip(prevItemsRef.current),
            mode: 'idle',
            runToken: prev.runToken,
          }));
        }
      };

      rafRef.current = requestAnimationFrame(tickNudge);
      return () => cancelAnimationFrame(rafRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripState.mode, stripState.runToken, cellHeight, peekNeighbors]);

  const isMoving = stripState.mode !== 'idle';

  return (
    <div
      ref={viewportRef}
      className={`relative overflow-hidden select-none ${className}`}
      style={style}
    >
      {/* Continuous GPU-Composited Vertical Drum Strip */}
      <div
        ref={stripRef}
        className="w-full will-change-transform"
        style={{
          transform: `translate3d(0, ${peekNeighbors ? -cellHeight : 0}px, 0)`,
        }}
      >
        {stripState.items.map((item, idx) => {
          const isIdlePeekTop = !isMoving && peekNeighbors && idx === 0;
          const isIdlePeekBottom =
            !isMoving && peekNeighbors && idx === totalWindowCells - 1;
          const isPeek = isIdlePeekTop || isIdlePeekBottom;
          const activeRowIdx = !isMoving
            ? peekNeighbors
              ? idx - 1
              : idx
            : -1;

          return (
            <div
              key={idx}
              className="w-full flex items-center justify-center shrink-0"
              style={{
                height: `${cellHeight}px`,
                transform: isIdlePeekTop
                  ? 'translateY(34%) scaleY(0.76)'
                  : isIdlePeekBottom
                  ? 'translateY(-34%) scaleY(0.76)'
                  : undefined,
                opacity: isPeek ? 0.36 : 1,
              }}
            >
              {renderCell(item, {
                rowIndex: activeRowIdx,
                isSpinning: isMoving,
                isPeek,
              })}
            </div>
          );
        })}
      </div>

      {/* Subtle Vertical Motion Speed-Streak Sheen during High-Speed Drum Spin */}
      <div
        ref={streakRef}
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          opacity: 0,
          background:
            'repeating-linear-gradient(90deg, transparent 0px, rgba(255,255,255,0.06) 2px, transparent 8px), linear-gradient(180deg, rgba(255,255,255,0.16) 0%, transparent 30%, rgba(255,255,255,0.14) 50%, transparent 72%, rgba(255,255,255,0.16) 100%)',
        }}
      />
    </div>
  );
}

/**
 * Smooth 60fps Rolling Win Counter — counts up organically instead of snapping
 */
export const SmoothWinNumber: React.FC<{
  value: number;
  formatter: (n: number) => string;
  durationMs?: number;
  className?: string;
}> = ({ value, formatter, durationMs, className = '' }) => {
  const [display, setDisplay] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = value;
    if (Math.abs(endVal - startVal) < 0.005) {
      currentRef.current = endVal;
      setDisplay(endVal);
      return;
    }
    if (endVal === 0) {
      currentRef.current = 0;
      setDisplay(0);
      return;
    }

    let rafId = 0;
    const startTs = performance.now();
    const duration =
      durationMs ?? Math.min(720, Math.max(260, Math.abs(endVal - startVal) * 2.2));

    const step = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
        setDisplay(endVal);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className={className}>{formatter(display)}</span>;
};
