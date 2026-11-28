import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  History,
  Info,
  LogOut,
  Menu,
  Minus,
  Plus,
  Repeat,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { MAX_BET, MIN_BET, clampBet } from './BetAmountControl';
import { SmoothWinNumber } from './SmoothSlotReel';
import {
  PG_GAME_CONFIGS,
  PgSymbolTile,
  PgThemeSpinButton,
  type PgGameConfig,
  type PgGameVariant,
  type PgSymbolDef,
} from './pgSoftSymbols';

interface PgSoftSlotCabinetProps {
  gameId: string;
  gameName: string;
  variant: PgGameVariant;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

interface SlotCell {
  uid: number;
  symbolId: string;
  frame: 'none' | 'silver' | 'gold';
}

interface SpinHistoryItem {
  id: number;
  time: string;
  bet: number;
  win: number;
  maxMult: number;
  cascades: number;
}

type DrawerTab = 'none' | 'rules' | 'paytable' | 'history';
type OutcomeTier = 'loss' | 'small' | 'two_x' | 'five_x';

const PG_BET_PRESETS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

let cellUidCounter = 1;

function pickWeightedSymbol(cfg: PgGameConfig, col: number, allowWild: boolean): PgSymbolDef {
  const pool = cfg.symbols.filter((s) => !(s.isWild && !allowWild));
  let total = 0;
  const weights = pool.map((s) => {
    const w = col === 0 && s.isWild ? 0 : s.weight;
    total += w;
    return w;
  });

  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

function makeCell(cfg: PgGameConfig, col: number, allowWild = true): SlotCell {
  const canWild =
    allowWild &&
    (cfg.variant === 'prosperity_tree' || cfg.variant === 'ganesha_gold'
      ? col >= 1 && col <= cfg.cols - 2
      : col >= 1 && col <= cfg.cols - 1);
  const sym = pickWeightedSymbol(cfg, col, canWild);

  let frame: 'none' | 'silver' | 'gold' = 'none';
  if (!sym.isWild) {
    if (cfg.variant === 'mahjong_ways' && col >= 1 && col <= 3) {
      if (Math.random() < 0.22) frame = 'gold';
    } else if (cfg.hasTopReel && col >= 1 && col <= 4) {
      const roll = Math.random();
      if (roll < 0.08) frame = 'gold';
      else if (roll < 0.22) frame = 'silver';
    }
  }
  return { uid: cellUidCounter++, symbolId: sym.id, frame };
}

function createRandomBoard(cfg: PgGameConfig): { grid: SlotCell[][]; topReel: SlotCell[] } {
  const grid: SlotCell[][] = [];
  for (let c = 0; c < cfg.cols; c++) {
    const colCells: SlotCell[] = [];
    for (let r = 0; r < cfg.rows; r++) {
      colCells.push(makeCell(cfg, c));
    }
    grid.push(colCells);
  }
  const topReel: SlotCell[] = cfg.hasTopReel
    ? [1, 2, 3, 4].map((colIdx) => makeCell(cfg, colIdx))
    : [];
  return { grid, topReel };
}

interface WaysEvaluation {
  winningCells: Set<string>;
  activeWays: number;
}

function evaluateWaysMatches(
  cfg: PgGameConfig,
  grid: SlotCell[][],
  topReel: SlotCell[]
): WaysEvaluation {
  const winningCells = new Set<string>();
  const symById = new Map(cfg.symbols.map((s) => [s.id, s]));

  const reelCells: { key: string; cell: SlotCell }[][] = [];
  for (let c = 0; c < cfg.cols; c++) {
    const list: { key: string; cell: SlotCell }[] = [];
    if (cfg.hasTopReel && c >= 1 && c <= 4 && topReel[c - 1]) {
      list.push({ key: `top-${c - 1}`, cell: topReel[c - 1] });
    }
    for (let r = 0; r < cfg.rows; r++) {
      list.push({ key: `${c}-${r}`, cell: grid[c][r] });
    }
    reelCells.push(list);
  }

  const firstReelPayIds = new Set<string>();
  for (const item of reelCells[0]) {
    const def = symById.get(item.cell.symbolId);
    if (def && !def.isWild) firstReelPayIds.add(def.id);
  }

  for (const payId of firstReelPayIds) {
    let matchReels = 0;
    const matchedKeys: string[] = [];

    for (let c = 0; c < cfg.cols; c++) {
      const matchesInCol = reelCells[c].filter((item) => {
        const sDef = symById.get(item.cell.symbolId);
        return item.cell.symbolId === payId || Boolean(sDef?.isWild);
      });
      if (matchesInCol.length === 0) break;
      matchReels++;
      for (const m of matchesInCol) matchedKeys.push(m.key);
    }

    if (matchReels >= 3) {
      for (const k of matchedKeys) winningCells.add(k);
    }
  }

  let activeWays = cfg.baseWays;
  if (cfg.hasTopReel) {
    activeWays = cfg.variant === 'lucky_neko' ? 3600 : 10800;
    if (winningCells.size > 0) {
      activeWays = Math.min(cfg.maxWays, activeWays + winningCells.size * 1800);
    }
  }

  return { winningCells, activeWays };
}

// Guarantees ZERO 3-of-a-kind leftmost ways so losing spins and final cascade stops look 100% honest
function sanitizeBoardToNoWin(
  cfg: PgGameConfig,
  grid: SlotCell[][],
  topReel: SlotCell[]
): { grid: SlotCell[][]; topReel: SlotCell[] } {
  const nextGrid = grid.map((col) => col.map((cell) => ({ ...cell })));
  const nextTop = topReel.map((cell) => ({ ...cell }));
  const payPool = cfg.symbols.filter((s) => !s.isWild);

  const col0Ids = new Set(nextGrid[0].map((c) => c.symbolId));
  const safePool = payPool.filter((s) => !col0Ids.has(s.id));
  const fallbackPool = safePool.length > 0 ? safePool : payPool;

  // Break any 3-reel chain cleanly on reel 2 (index 2) and its topReel slot (index 1)
  const symById = new Map(cfg.symbols.map((s) => [s.id, s]));
  for (let r = 0; r < cfg.rows; r++) {
    const cell = nextGrid[2][r];
    const def = symById.get(cell.symbolId);
    if (col0Ids.has(cell.symbolId) || def?.isWild) {
      const replacement = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      nextGrid[2][r] = { uid: cellUidCounter++, symbolId: replacement.id, frame: 'none' };
    }
  }
  if (cfg.hasTopReel && nextTop[1]) {
    const def = symById.get(nextTop[1].symbolId);
    if (col0Ids.has(nextTop[1].symbolId) || def?.isWild) {
      const replacement = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      nextTop[1] = { uid: cellUidCounter++, symbolId: replacement.id, frame: 'none' };
    }
  }

  return { grid: nextGrid, topReel: nextTop };
}

function createGuaranteedLossBoard(cfg: PgGameConfig): { grid: SlotCell[][]; topReel: SlotCell[] } {
  const base = createRandomBoard(cfg);
  return sanitizeBoardToNoWin(cfg, base.grid, base.topReel);
}

function createGuaranteedWinBoard(
  cfg: PgGameConfig,
  matchLen: number,
  highTier: boolean
): { grid: SlotCell[][]; topReel: SlotCell[] } {
  const { grid, topReel } = createGuaranteedLossBoard(cfg);
  const payPool = cfg.symbols.filter((s) => !s.isWild);
  const candidates = highTier ? payPool.slice(0, Math.max(2, Math.floor(payPool.length / 2))) : payPool;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const len = Math.max(3, Math.min(cfg.cols, matchLen));

  for (let c = 0; c < len; c++) {
    const r = Math.floor(Math.random() * cfg.rows);
    const frame: 'none' | 'silver' | 'gold' =
      cfg.variant === 'mahjong_ways' && c >= 1 && c <= 3 && Math.random() < 0.55
        ? 'gold'
        : cfg.hasTopReel && c >= 1 && c <= 4 && Math.random() < 0.45
        ? Math.random() < 0.5
          ? 'gold'
          : 'silver'
        : 'none';
    grid[c][r] = { uid: cellUidCounter++, symbolId: chosen.id, frame };
  }
  return { grid, topReel };
}

/**
 * Exact PG Soft Outcome Controller:
 * - Win Ratio = 50% (50% clean loss, 50% win)
 * - Normal/Small wins: 0.5x – 1.4x (30.0% of all spins)
 * - Good high wins: 1.6x – 2.0x max (16.67% of all spins)
 * - Rare 5x jackpot: exact 5.0x (~1 in 30 spins = 3.33% of all spins)
 */
function rollPgOutcome(winRatio: number): { tier: OutcomeTier; targetMult: number } {
  const res = rollSpinCasinoOutcome(winRatio);
  if (res.tier === 'five_x_plus') {
    return { tier: 'five_x', targetMult: res.targetMult };
  }
  return { tier: res.tier, targetMult: res.targetMult };
}

export const PgSoftSlotCabinet: React.FC<PgSoftSlotCabinetProps> = ({
  gameId,
  gameName,
  variant,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const cfg = PG_GAME_CONFIGS[variant];
  const initial = useMemo(() => createGuaranteedLossBoard(cfg), [cfg]);

  const [grid, setGrid] = useState<SlotCell[][]>(initial.grid);
  const [topReel, setTopReel] = useState<SlotCell[]>(initial.topReel);
  const [bet, setBet] = useState<number>(10);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('none');
  const [showBetPicker, setShowBetPicker] = useState<boolean>(false);

  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [transformingCells, setTransformingCells] = useState<Set<string>>(new Set());
  const [cascadeStep, setCascadeStep] = useState<number>(0);
  const [activeMultiplier, setActiveMultiplier] = useState<number>(1);
  const [displayedWays, setDisplayedWays] = useState<number>(cfg.baseWays);
  const [roundWin, setRoundWin] = useState<number>(0);
  const [lastCascadeWin, setLastCascadeWin] = useState<number>(0);
  const [megaWinBanner, setMegaWinBanner] = useState<{ label: string; amount: number } | null>(
    null
  );
  const [bannerMsg, setBannerMsg] = useState<string>(cfg.promoText);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);

  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const autoSpinRef = useRef(false);
  const turboRef = useRef(false);
  const mutedRef = useRef(false);
  const betRef = useRef(bet);
  const playableRef = useRef(playable);
  const winRatioRef = useRef(winRatio);

  spinningRef.current = spinning;
  autoSpinRef.current = autoSpin;
  turboRef.current = turbo;
  mutedRef.current = muted;
  betRef.current = bet;
  playableRef.current = playable;
  winRatioRef.current = winRatio;

  const playSfx = useCallback((fn: () => void) => {
    if (!mutedRef.current) fn();
  }, []);

  useEffect(() => {
    const fresh = createGuaranteedLossBoard(cfg);
    setGrid(fresh.grid);
    setTopReel(fresh.topReel);
    setWinningCells(new Set());
    setTransformingCells(new Set());
    setCascadeStep(0);
    setActiveMultiplier(1);
    setDisplayedWays(cfg.baseWays);
    setRoundWin(0);
    setLastCascadeWin(0);
    setMegaWinBanner(null);
    setBannerMsg(cfg.promoText);
    setAutoSpin(false);
    setDrawerTab('none');
  }, [cfg]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => window.setTimeout(resolve, turboRef.current ? ms * 0.5 : ms));

  const buildCascadeRefill = useCallback(
    (
      curGrid: SlotCell[][],
      curTop: SlotCell[],
      winKeys: Set<string>,
      forceNextWin: boolean,
      highTier: boolean
    ): { nextGrid: SlotCell[][]; nextTop: SlotCell[]; transformed: Set<string> } => {
      const wildSym = cfg.symbols.find((s) => s.isWild);
      const payPool = cfg.symbols.filter((s) => !s.isWild);
      const transformed = new Set<string>();

      let nextGrid: SlotCell[][] = [];
      for (let c = 0; c < cfg.cols; c++) {
        const survivors: SlotCell[] = [];
        for (let r = 0; r < cfg.rows; r++) {
          const key = `${c}-${r}`;
          const cell = curGrid[c][r];
          if (!winKeys.has(key)) {
            survivors.push(cell);
          } else if (cell.frame === 'gold' && wildSym) {
            survivors.push({ uid: cellUidCounter++, symbolId: wildSym.id, frame: 'none' });
            transformed.add(key);
          } else if (cell.frame === 'silver') {
            const upgraded = payPool[Math.floor(Math.random() * payPool.length)];
            survivors.push({ uid: cellUidCounter++, symbolId: upgraded.id, frame: 'gold' });
            transformed.add(key);
          }
        }
        const needed = cfg.rows - survivors.length;
        const fresh: SlotCell[] = [];
        for (let k = 0; k < needed; k++) {
          fresh.push(makeCell(cfg, c, forceNextWin));
        }
        nextGrid.push([...fresh, ...survivors]);
      }

      let nextTop: SlotCell[] = [];
      if (cfg.hasTopReel) {
        for (let i = 0; i < curTop.length; i++) {
          nextTop.push(winKeys.has(`top-${i}`) ? makeCell(cfg, i + 1, forceNextWin) : curTop[i]);
        }
      }

      if (!forceNextWin) {
        const clean = sanitizeBoardToNoWin(cfg, nextGrid, nextTop);
        nextGrid = clean.grid;
        nextTop = clean.topReel;
      } else {
        const check = evaluateWaysMatches(cfg, nextGrid, nextTop);
        if (check.winningCells.size === 0) {
          const candidates = highTier ? payPool.slice(0, 4) : payPool;
          const sym = candidates[Math.floor(Math.random() * candidates.length)];
          const matchLen = highTier ? Math.min(cfg.cols, 4) : 3;
          for (let c = 0; c < matchLen; c++) {
            const r = Math.floor(Math.random() * cfg.rows);
            nextGrid[c][r] = { uid: cellUidCounter++, symbolId: sym.id, frame: 'none' };
          }
        }
      }

      return { nextGrid, nextTop, transformed };
    },
    [cfg]
  );

  const runSpin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    setErrorMsg(null);
    setMegaWinBanner(null);
    setShowBetPicker(false);

    const activeBet = betRef.current;
    if (playableRef.current < activeBet) {
      setAutoSpin(false);
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }

    setSpinning(true);
    spinningRef.current = true;
    setWinningCells(new Set());
    setTransformingCells(new Set());
    setCascadeStep(0);
    setLastCascadeWin(0);
    setRoundWin(0);
    setActiveMultiplier(1);
    setBannerMsg(cfg.promoText);
    playSfx(() => casinoAudio.playButtonClick());

    try {
      const updated = await arcadeWager(gameId, gameName, activeBet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to place wager.');
        setSpinning(false);
        spinningRef.current = false;
        setAutoSpin(false);
      }
      return;
    }

    // Smooth rapid reel spin blur
    const spinFrames = turboRef.current ? 3 : 5;
    for (let f = 0; f < spinFrames; f++) {
      if (!mountedRef.current) return;
      const blur = createRandomBoard(cfg);
      setGrid(blur.grid);
      setTopReel(blur.topReel);
      playSfx(() => casinoAudio.playPegTick(1 + f * 0.05));
      await sleep(60);
    }
    if (!mountedRef.current) return;

    // Roll calibrated outcome governed by Admin winRatio | normal wins up to 2x | >5x rare (~1 in 30 spins)
    const { tier, targetMult } = rollPgOutcome(winRatioRef.current);
    const targetTotalWin = Math.round(activeBet * targetMult * 100) / 100;

    // Plan exact cascade steps so displayed wins sum identically to targetTotalWin
    let stepTargets: { mult: number; win: number }[] = [];
    if (tier === 'small') {
      stepTargets = [{ mult: 1, win: targetTotalWin }];
    } else if (tier === 'two_x') {
      if (variant === 'ganesha_gold') {
        stepTargets = [{ mult: 2, win: targetTotalWin }];
      } else {
        const w1 = Math.round(targetTotalWin * 0.38 * 100) / 100;
        const w2 = Math.round((targetTotalWin - w1) * 100) / 100;
        stepTargets = [
          { mult: 1, win: w1 },
          { mult: 2, win: w2 },
        ];
      }
    } else if (tier === 'five_x') {
      if (variant === 'ganesha_gold') {
        stepTargets = [{ mult: 5, win: targetTotalWin }];
      } else {
        const w1 = Math.round(targetTotalWin * 0.16 * 100) / 100;
        const w2 = Math.round(targetTotalWin * 0.28 * 100) / 100;
        const w3 = Math.round((targetTotalWin - w1 - w2) * 100) / 100;
        stepTargets = [
          { mult: 1, win: w1 },
          { mult: 2, win: w2 },
          { mult: 5, win: w3 },
        ];
      }
    }

    let curGrid: SlotCell[][];
    let curTop: SlotCell[];

    if (tier === 'loss') {
      const lossBoard = createGuaranteedLossBoard(cfg);
      curGrid = lossBoard.grid;
      curTop = lossBoard.topReel;
    } else {
      const matchLen = tier === 'five_x' ? Math.min(cfg.cols, 5) : tier === 'two_x' ? 4 : 3;
      const winBoard = createGuaranteedWinBoard(cfg, matchLen, tier !== 'small');
      curGrid = winBoard.grid;
      curTop = winBoard.topReel;
    }

    setGrid(curGrid);
    setTopReel(curTop);

    let runningWin = 0;
    let maxMultReached = 1;

    for (let idx = 0; idx < stepTargets.length; idx++) {
      if (!mountedRef.current) return;
      const step = stepTargets[idx];
      const evalRes = evaluateWaysMatches(cfg, curGrid, curTop);
      setActiveMultiplier(step.mult);
      maxMultReached = Math.max(maxMultReached, step.mult);
      setDisplayedWays(evalRes.activeWays);
      setWinningCells(evalRes.winningCells);
      setCascadeStep(idx + 1);
      setLastCascadeWin(step.win);
      runningWin = Math.round((runningWin + step.win) * 100) / 100;
      setRoundWin(runningWin);
      setBannerMsg(`WIN ${formatINR(step.win)} · ×${step.mult}`);
      playSfx(() => casinoAudio.playPegTick(1.25 + idx * 0.16));

      await sleep(480);
      if (!mountedRef.current) return;

      if (variant === 'ganesha_gold') break;

      const hasMoreSteps = idx < stepTargets.length - 1;
      const { nextGrid, nextTop, transformed } = buildCascadeRefill(
        curGrid,
        curTop,
        evalRes.winningCells,
        hasMoreSteps,
        tier === 'five_x'
      );
      setWinningCells(new Set());
      setTransformingCells(transformed);
      curGrid = nextGrid;
      curTop = nextTop;
      setGrid(curGrid);
      setTopReel(curTop);

      await sleep(310);
      if (!mountedRef.current) return;
      setTransformingCells(new Set());
    }

    // Settle exact payout with wallet
    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        activeBet,
        targetTotalWin,
        `${cfg.title} · ${stepTargets.length} cascades · max ×${maxMultReached}`,
        { returnStakeOnWin: true }
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // non-fatal sync error
    }

    if (!mountedRef.current) return;

    setHistory((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        bet: activeBet,
        win: targetTotalWin,
        maxMult: maxMultReached,
        cascades: stepTargets.length,
      },
      ...prev.slice(0, 19),
    ]);

    if (tier === 'five_x') {
      setMegaWinBanner({ label: '5× JACKPOT WIN', amount: targetTotalWin });
      playSfx(() => casinoAudio.playWinFanfare());
      await sleep(1650);
      if (mountedRef.current) setMegaWinBanner(null);
    } else if (tier === 'two_x' && targetMult >= 2) {
      setMegaWinBanner({ label: '2× BIG WIN', amount: targetTotalWin });
      playSfx(() => casinoAudio.playCashout());
      await sleep(1050);
      if (mountedRef.current) setMegaWinBanner(null);
    } else if (targetTotalWin > 0) {
      playSfx(() => casinoAudio.playCashout());
    } else {
      setBannerMsg(cfg.promoText);
    }

    setWinningCells(new Set());
    setSpinning(false);
    spinningRef.current = false;
  }, [buildCascadeRefill, cfg, gameId, gameName, onWalletUpdated, playSfx, variant]);

  useEffect(() => {
    if (spinning || !autoSpin) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && autoSpinRef.current && !spinningRef.current) {
        void runSpin();
      }
    }, turbo ? 460 : 880);
    return () => window.clearTimeout(id);
  }, [autoSpin, runSpin, spinning, turbo]);

  const stepBet = (dir: 1 | -1) => {
    if (spinning) return;
    playSfx(() => casinoAudio.playButtonClick());
    if (dir === 1) {
      const next = PG_BET_PRESETS.find((p) => p > bet);
      setBet(clampBet(next ?? Math.min(MAX_BET, bet + 500)));
    } else {
      const prev = [...PG_BET_PRESETS].reverse().find((p) => p < bet);
      setBet(clampBet(prev ?? MIN_BET));
    }
  };

  // Distinct Reel Matrix Styling per PG Game
  const reelChamberClass =
    variant === 'mahjong_ways'
      ? 'bg-[radial-gradient(ellipse_at_center,#2d7a2b_0%,#1c521c_75%,#123613_100%)] border-y-[3px] border-amber-500/80 shadow-[inset_0_0_24px_rgba(0,0,0,0.45)]'
      : variant === 'prosperity_tree'
      ? 'bg-gradient-to-b from-[#fefce8] via-[#ecfdf5] to-[#d1fae5] border-y-[3px] border-amber-400 shadow-[inset_0_0_16px_rgba(16,185,129,0.22)]'
      : variant === 'treasures_aztec'
      ? 'bg-[linear-gradient(180deg,#1a2626_0%,#0f1719_100%)] border-y-[3px] border-teal-500/60 shadow-[inset_0_0_28px_rgba(0,0,0,0.75)]'
      : variant === 'ganesha_fortune'
      ? 'bg-gradient-to-b from-[#fffbeb] via-[#fdf2f8] to-[#fce7f3] border-y-[3px] border-amber-400 shadow-[inset_0_0_18px_rgba(190,24,93,0.16)]'
      : variant === 'lucky_neko'
      ? 'bg-gradient-to-b from-[#7c3f26] via-[#5c2c1a] to-[#3f1c10] border-y-[3px] border-red-500/75 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]'
      : 'bg-[radial-gradient(circle_at_50%_40%,#321242_0%,#180821_100%)] border-y-[3px] border-amber-400/85 shadow-[inset_0_0_30px_rgba(0,0,0,0.7)]';

  // Distinct Bottom Console HUD Cell Style per PG Game
  const hudBoxClass =
    variant === 'treasures_aztec'
      ? 'rounded-[5px] bg-[#0e191c] border border-teal-400/45'
      : variant === 'mahjong_ways'
      ? 'rounded-lg bg-[#230e05] border border-amber-500/55 shadow-inner'
      : variant === 'prosperity_tree'
      ? 'rounded-xl bg-[#05291d] border border-emerald-400/45'
      : variant === 'ganesha_fortune'
      ? 'rounded-t-xl rounded-b-md bg-[#2b0920] border border-amber-300/55'
      : variant === 'lucky_neko'
      ? 'rounded-md bg-[#0f172a] border border-red-400/50'
      : 'rounded-full bg-black/55 border border-amber-400/45';

  return (
    <ArcadeShell
      gameId={gameId}
      title={gameName}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div
        className={`relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none ${cfg.cabinetBgClass}`}
      >
        {/* ================================================================= */}
        {/* 1. SIX COMPLETELY DISTINCT HANDCRAFTED PG SOFT HEADER STAGES      */}
        {/* ================================================================= */}

        {/* 1A. MAHJONG WAYS: Lacquered Chinese Mahogany Roof + Carved Wood Multiplier Plaque */}
        {variant === 'mahjong_ways' && (
          <div className="relative shrink-0 pt-2 pb-2 px-2.5 overflow-hidden bg-[linear-gradient(180deg,#6e2612_0%,#42170a_100%)] border-b-2 border-amber-500/70">
            {/* Decorative Gold Pagoda Cornice Bar */}
            <div className="flex items-center justify-between text-[10px] font-black tracking-widest text-amber-200/90 mb-1.5">
              <div className="flex items-center gap-1">
                <span className="w-4 h-4 rounded-full bg-gradient-to-b from-yellow-200 to-amber-600 border border-amber-900 inline-flex items-center justify-center text-[8px] text-amber-950">
                  發
                </span>
                <span className="text-amber-300/90">MAHJONG PARLOR</span>
              </div>
              <span className="font-mono-num text-yellow-200">1,024 WAYS</span>
            </div>

            {/* Carved Rosewood & Brass Multiplier Score Rack */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#281006] border border-amber-500/50 shadow-inner">
              {cfg.multiplierTrack.map((m) => {
                const isLit = activeMultiplier === m;
                return (
                  <div
                    key={m}
                    className={`py-1 rounded-md text-center font-black italic transition-all duration-200 ${
                      isLit
                        ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 text-red-950 shadow-[0_0_12px_rgba(250,204,21,0.75)] scale-[1.03]'
                        : 'bg-[#3d1a0b] text-amber-400/55'
                    }`}
                  >
                    <span className="text-lg leading-none">×{m}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 1B. PROSPERITY FORTUNE TREE: Bright Sunlit Canopy + Hanging Gold Coin Charms */}
        {variant === 'prosperity_tree' && (
          <div className="relative shrink-0 h-[106px] overflow-hidden border-b-2 border-amber-400 bg-gradient-to-b from-[#0284c7] via-[#059669] to-[#064e3b]">
            <img
              src={cfg.backdropImg}
              alt="Prosperity Fortune Tree"
              className="w-full h-full object-cover object-top opacity-85 brightness-110"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-sky-900/15 via-emerald-900/20 to-emerald-950/75" />

            {/* Hanging Golden Coin Multiplier Charms */}
            <div className="absolute inset-x-5 top-2 flex items-start justify-around">
              {cfg.multiplierTrack.map((m, i) => {
                const isLit = activeMultiplier === m;
                return (
                  <div key={m} className="flex flex-col items-center">
                    <span className={`w-0.5 ${i === 1 ? 'h-3' : 'h-1.5'} bg-amber-300/80`} />
                    <div
                      className={`w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-all duration-200 ${
                        isLit
                          ? 'bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border-white text-emerald-950 scale-115 shadow-[0_0_18px_#fde047]'
                          : 'bg-emerald-950/80 border-amber-300/60 text-amber-200'
                      }`}
                    >
                      <span className="text-base font-black leading-none">×{m}</span>
                      <span className="text-[7px] font-bold uppercase opacity-80">
                        {m === 5 ? 'RARE' : 'TREE'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="absolute bottom-1 inset-x-0 text-center">
              <span className="text-[11px] font-black tracking-[0.2em] text-yellow-200 [text-shadow:0_1px_4px_#000]">
                4,096 WAYS · FORTUNE CANOPY
              </span>
            </div>
          </div>
        )}

        {/* 1C. TREASURES OF AZTEC: Mossy Mayan Stone Pyramid + Torch Braziers + Stone Lintel Top Reel */}
        {variant === 'treasures_aztec' && (
          <div className="relative shrink-0 pt-2 pb-1.5 px-2 overflow-hidden bg-gradient-to-b from-[#173630] via-[#1c2b2b] to-[#111b1d] border-b border-teal-500/40">
            <img
              src={cfg.backdropImg}
              alt="Treasures of Aztec"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-top opacity-35 mix-blend-luminosity"
            />
            {/* Stepped Mayan Ziggurat Header Bar */}
            <div className="relative z-10 flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1 text-[10px] font-black tracking-wider text-teal-200">
                <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 shadow-[0_0_8px_#f59e0b]" />
                <span>{displayedWays.toLocaleString('en-IN')} WAYS</span>
              </div>

              {/* Center Carved Aztec Sun-Stone Multiplier Dial */}
              <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-[4px] bg-[#0c1a1c] border-2 border-amber-400/80 shadow">
                {cfg.multiplierTrack.map((m) => (
                  <span
                    key={m}
                    className={`px-1.5 py-0.5 text-[11px] font-black transition-all ${
                      activeMultiplier === m
                        ? 'bg-amber-400 text-slate-950 rounded-[2px]'
                        : 'text-teal-200/55'
                    }`}
                  >
                    ×{m}
                  </span>
                ))}
              </div>
            </div>

            {/* Carved Limestone 4-Slot Extra Top Reel */}
            <div className="relative z-10 grid grid-cols-6 gap-1 px-0.5 py-1 rounded-[4px] bg-[#0c1416]/90 border border-teal-500/40">
              <div className="flex items-center justify-center text-[9px] font-black text-amber-400/90 border-r border-teal-500/30">
                AZTEC
              </div>
              {topReel.map((cell, idx) => (
                <div key={cell.uid} className="h-[40px]">
                  <PgSymbolTile
                    symbolId={cell.symbolId}
                    frame={cell.frame}
                    isWinning={winningCells.has(`top-${idx}`)}
                    compact
                  />
                </div>
              ))}
              <div className="flex items-center justify-center text-[10px] font-black text-teal-300 border-l border-teal-500/30">
                ×{activeMultiplier}
              </div>
            </div>
          </div>
        )}

        {/* 1D. GANESHA FORTUNE: Sunlit Rose-Gold Marble Palace Arch + Scalloped Royal Canopy */}
        {variant === 'ganesha_fortune' && (
          <div className="relative shrink-0 pt-2 pb-1.5 px-2 overflow-hidden bg-gradient-to-b from-[#9d174d] via-[#701a75] to-[#4a044e] border-b-2 border-amber-300/80">
            <img
              src={cfg.backdropImg}
              alt="Ganesha Fortune"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-top opacity-45"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-amber-500/15 via-fuchsia-950/35 to-purple-950/85" />

            {/* Royal Mughal Arch Crest */}
            <div className="relative z-10 flex items-center justify-between mb-1.5 px-1">
              <span className="text-[10px] font-serif font-black tracking-widest text-amber-200">
                ROYAL PALACE
              </span>
              <div className="px-3 py-0.5 rounded-t-xl rounded-b-sm bg-gradient-to-b from-[#fffbeb] to-[#fde68a] border border-amber-500 text-purple-950 text-[11px] font-black shadow">
                {displayedWays.toLocaleString('en-IN')} WAYS
              </div>
              <span className="text-xs font-black text-yellow-300">×{activeMultiplier}</span>
            </div>

            {/* Cream-Marble 4-Slot Arch Top Reel */}
            <div className="relative z-10 grid grid-cols-6 gap-1 p-1 rounded-t-2xl rounded-b-md bg-[#fffbeb]/20 border border-amber-300/60 backdrop-blur-[1px]">
              <div className="flex flex-col items-center justify-center text-[8px] font-black text-amber-200 leading-tight">
                <span>LOTUS</span>
                <span className="text-yellow-300 text-[10px]">×{activeMultiplier}</span>
              </div>
              {topReel.map((cell, idx) => (
                <div key={cell.uid} className="h-[40px]">
                  <PgSymbolTile
                    symbolId={cell.symbolId}
                    frame={cell.frame}
                    isWinning={winningCells.has(`top-${idx}`)}
                    compact
                  />
                </div>
              ))}
              <div className="flex items-center justify-center">
                <div className="flex flex-col items-center gap-0.5">
                  {cfg.multiplierTrack.map((m) => (
                    <span
                      key={m}
                      className={`text-[8px] font-black px-1 rounded ${
                        activeMultiplier === m ? 'bg-amber-300 text-purple-950' : 'text-amber-100/60'
                      }`}
                    >
                      ×{m}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 1E. LUCKY NEKO: Kyoto Vermilion Torii Gate + Sakura Blossoms + Cedar Noren Top Reel */}
        {variant === 'lucky_neko' && (
          <div className="relative shrink-0 pt-2 pb-1.5 px-2 overflow-hidden bg-gradient-to-b from-[#991b1b] via-[#7f1d1d] to-[#3f1512] border-b-2 border-amber-400/75">
            {/* Vermilion Torii Gate Top Beam */}
            <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-red-500 via-rose-400 to-red-500 shadow mb-1.5" />

            <div className="relative z-10 flex items-center justify-between px-1 mb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-red-950 text-[9px] font-black tracking-wider">
                  招き猫
                </span>
                <span className="text-[11px] font-black text-amber-100">
                  {displayedWays.toLocaleString('en-IN')} WAYS
                </span>
              </div>
              <div className="flex items-center gap-1">
                {cfg.multiplierTrack.map((m) => (
                  <span
                    key={m}
                    className={`px-1.5 py-0.5 rounded-sm text-[10px] font-black transition-all ${
                      activeMultiplier === m
                        ? 'bg-yellow-300 text-red-950 shadow-[0_0_8px_#fde047]'
                        : 'bg-black/35 text-amber-200/70'
                    }`}
                  >
                    ×{m}
                  </span>
                ))}
              </div>
            </div>

            {/* Cedar Wood Noren 4-Slot Top Reel */}
            <div className="relative z-10 grid grid-cols-6 gap-1 p-1 rounded-md bg-[#4a2215] border border-amber-300/50">
              <div className="flex items-center justify-center rounded-sm bg-red-800/80 text-[9px] font-black text-amber-200">
                NEKO
              </div>
              {topReel.map((cell, idx) => (
                <div key={cell.uid} className="h-[40px]">
                  <PgSymbolTile
                    symbolId={cell.symbolId}
                    frame={cell.frame}
                    isWinning={winningCells.has(`top-${idx}`)}
                    compact
                  />
                </div>
              ))}
              <div className="flex items-center justify-center rounded-sm bg-indigo-950/90 text-[10px] font-black text-yellow-300">
                ×{activeMultiplier}
              </div>
            </div>
          </div>
        )}

        {/* 1F. GANESHA GOLD: Candlelit Midnight-Amethyst Full-Art Sanctum Header */}
        {variant === 'ganesha_gold' && (
          <div className="relative shrink-0 h-[182px] sm:h-[202px] overflow-hidden">
            <img
              src={cfg.backdropImg}
              alt="Lord Ganesha Sanctum"
              className="w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-purple-950/15 via-transparent to-[#1a0a21]" />

            {/* Candlelit Multiplier Diya Ribbon */}
            <div className="absolute bottom-1.5 inset-x-3 py-1.5 px-3 rounded-xl bg-gradient-to-r from-[#280b36] via-[#4a1263] to-[#280b36] border-2 border-amber-400/85 flex items-center justify-between shadow-[0_4px_16px_rgba(0,0,0,0.75)]">
              <span className="text-xs font-serif font-black tracking-wider text-amber-200">
                {roundWin > 0 ? `WIN ${formatINR(roundWin)}` : '243 WAYS SANCTUM'}
              </span>
              <div className="flex items-center gap-1">
                {cfg.multiplierTrack.map((m) => (
                  <span
                    key={m}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                      activeMultiplier === m
                        ? 'bg-amber-300 text-purple-950 shadow-[0_0_8px_#fde047]'
                        : 'text-amber-300/60'
                    }`}
                  >
                    ×{m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* 2. MAIN REELS MATRIX (Themed Material & Proportions Per Game)     */}
        {/* ================================================================= */}
        <div className={`relative flex-1 flex flex-col justify-center px-1.5 py-1.5 ${reelChamberClass}`}>
          <div
            className={`grid w-full h-full max-h-[318px] ${
              variant === 'ganesha_gold' ? 'gap-1.5' : 'gap-1'
            }`}
            style={{
              gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
            }}
          >
            {grid.map((colCells, cIdx) => (
              <div
                key={cIdx}
                className={`flex flex-col ${variant === 'ganesha_gold' ? 'gap-1.5' : 'gap-1'} ${
                  variant === 'ganesha_gold'
                    ? 'border-r border-amber-500/30 last:border-r-0 px-0.5'
                    : variant === 'lucky_neko'
                    ? 'border-r border-amber-900/40 last:border-r-0'
                    : ''
                }`}
              >
                {colCells.map((cell, rIdx) => {
                  const key = `${cIdx}-${rIdx}`;
                  return (
                    <div
                      key={cell.uid}
                      className={`flex-1 ${
                        cfg.rows === 3
                          ? 'min-h-[74px]'
                          : cfg.rows === 4
                          ? 'min-h-[55px]'
                          : 'min-h-[45px]'
                      }`}
                    >
                      <PgSymbolTile
                        symbolId={cell.symbolId}
                        frame={cell.frame}
                        isWinning={winningCells.has(key)}
                        isTransforming={transformingCells.has(key)}
                        compact={cfg.rows >= 5}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Floating PG Rules / Menu Button */}
          <button
            type="button"
            onClick={() => {
              playSfx(() => casinoAudio.playButtonClick());
              setDrawerTab('rules');
            }}
            aria-label="Game Menu and Rules"
            className="absolute top-1.5 right-1.5 z-20 w-7 h-7 rounded-full bg-black/70 hover:bg-black/90 border border-amber-300/60 flex items-center justify-center text-amber-200 shadow"
          >
            <Menu className="w-3.5 h-3.5" />
          </button>

          {/* 2x BIG WIN / 5x JACKPOT Celebration Overlay */}
          {megaWinBanner && (
            <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[1px]">
              <div className="relative px-6 py-4 rounded-3xl bg-gradient-to-b from-amber-300/30 via-amber-500/20 to-black/80 border-2 border-yellow-300 shadow-[0_0_45px_rgba(250,204,21,0.75)] text-center animate-bounce">
                <div className="text-[11px] font-black tracking-[0.22em] text-yellow-200 uppercase">
                  {cfg.title}
                </div>
                <div className="mt-0.5 text-2xl sm:text-3xl font-black italic tracking-tight text-white [text-shadow:0_2px_0_#78350f,0_0_16px_#fde047]">
                  {megaWinBanner.label}
                </div>
                <div className="mt-1 text-3xl sm:text-4xl font-black font-mono-num text-yellow-300 [text-shadow:0_3px_0_#7c2d12,0_0_20px_#f59e0b]">
                  <SmoothWinNumber
                    value={megaWinBanner.amount}
                    formatter={(v) => `₹${v.toFixed(2)}`}
                    durationMs={580}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 3. COMPACT STATUS RIBBON (NO FEATURE BUY, NO FREE SPINS)          */}
        {/* ================================================================= */}
        {variant !== 'ganesha_gold' && (
          <div className="shrink-0 px-2.5 py-1 bg-black/25 border-b border-white/10">
            <div
              className={`w-full py-1 px-3 text-center ${
                variant === 'mahjong_ways'
                  ? 'rounded-md bg-[#6b1912] border border-amber-400/70'
                  : variant === 'prosperity_tree'
                  ? 'rounded-full bg-[#064e3b] border border-amber-300/70'
                  : variant === 'treasures_aztec'
                  ? 'rounded-[3px] bg-[#0f2f36] border border-teal-400/60'
                  : variant === 'ganesha_fortune'
                  ? 'rounded-t-lg bg-[#581c87] border border-amber-300/70'
                  : 'rounded-sm bg-[#7f1d1d] border border-amber-300/65'
              }`}
            >
              <span className="text-[10.5px] font-black tracking-wide text-amber-200">
                {lastCascadeWin > 0 && cascadeStep > 0
                  ? `WIN ${formatINR(lastCascadeWin)} · CASCADE ×${activeMultiplier}`
                  : bannerMsg}
              </span>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* 4. THEME-STYLESPG BOTTOM CONTROL CONSOLE                          */}
        {/* ================================================================= */}
        <div className={`shrink-0 px-2.5 pt-2 pb-2.5 space-y-2 ${cfg.consoleBgClass}`}>
          {errorMsg && (
            <div className="rounded-lg bg-rose-500/25 border border-rose-400/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          {/* Wallet | Win / Title | Bet Selector */}
          <div className="grid grid-cols-3 gap-1.5 items-center">
            <div className={`h-8 px-2 flex items-center justify-between gap-1 ${hudBoxClass}`}>
              <User className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="text-[11px] font-black font-mono-num text-amber-300 truncate">
                ₹{playable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className={`h-8 px-2 flex flex-col items-center justify-center leading-none ${hudBoxClass}`}>
              {roundWin > 0 ? (
                <>
                  <span className="text-[8px] font-extrabold text-slate-300 uppercase">WIN</span>
                  <span className="text-[11px] font-black font-mono-num text-amber-300">
                    <SmoothWinNumber
                      value={roundWin}
                      formatter={(v) => `₹${v.toFixed(2)}`}
                      durationMs={240}
                    />
                  </span>
                </>
              ) : (
                <span className="text-[9.5px] font-black tracking-wider text-amber-200/85 truncate max-w-full">
                  {cfg.waysLabel}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={spinning}
              onClick={() => {
                playSfx(() => casinoAudio.playButtonClick());
                setShowBetPicker((v) => !v);
              }}
              className={`h-8 px-2 flex items-center justify-between gap-1 disabled:opacity-55 transition hover:brightness-115 ${hudBoxClass}`}
            >
              <span className="text-[11px] font-black font-mono-num text-amber-300 truncate pl-1">
                ₹{bet.toFixed(2)}
              </span>
              <span className="w-4 h-4 rounded-full border border-amber-300/60 text-[9px] font-black text-amber-200 inline-flex items-center justify-center shrink-0">
                ₹
              </span>
            </button>
          </div>

          {showBetPicker && (
            <div className="grid grid-cols-5 gap-1 p-1.5 rounded-xl bg-black/65 border border-amber-400/35">
              {PG_BET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    playSfx(() => casinoAudio.playButtonClick());
                    setBet(amt);
                    setShowBetPicker(false);
                  }}
                  className={`py-1 rounded-lg text-[11px] font-black font-mono-num transition ${
                    bet === amt
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          )}

          {/* Main 5-Button Spin Row: Turbo | - | Bespoke Spin Button | + | Auto */}
          <div className="flex items-center justify-between px-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                playSfx(() => casinoAudio.playButtonClick());
                setTurbo((t) => !t);
              }}
              aria-label="Turbo Spin"
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition ${
                turbo
                  ? 'bg-amber-400/25 border-amber-300 text-amber-300 shadow-[0_0_12px_rgba(250,204,21,0.4)]'
                  : 'bg-black/45 border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={spinning}
              onClick={() => stepBet(-1)}
              aria-label="Decrease Bet"
              className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 flex items-center justify-center text-slate-200 disabled:opacity-40 transition"
            >
              <Minus className="w-4 h-4" />
            </button>

            <PgThemeSpinButton
              variant={variant}
              spinning={spinning}
              disabled={spinning}
              onSpin={() => void runSpin()}
            />

            <button
              type="button"
              disabled={spinning}
              onClick={() => stepBet(1)}
              aria-label="Increase Bet"
              className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 flex items-center justify-center text-slate-200 disabled:opacity-40 transition"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playSfx(() => casinoAudio.playButtonClick());
                setAutoSpin((a) => !a);
              }}
              aria-label="Auto Spin"
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition ${
                autoSpin
                  ? 'bg-emerald-500/30 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                  : 'bg-black/45 border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 5. PG SOFT RULES / PAYTABLE / HISTORY DRAWER                      */}
        {/* ================================================================= */}
        {drawerTab !== 'none' && (
          <div className="absolute inset-0 z-40 bg-[#1e1f26] text-slate-200 flex flex-col">
            <div className="shrink-0 px-3 py-3 bg-[#282a34] border-b border-white/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDrawerTab('none')}
                className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="text-sm font-black tracking-wide text-white">
                {drawerTab === 'rules'
                  ? 'Game Rules'
                  : drawerTab === 'paytable'
                  ? 'Paytable'
                  : 'Spin History'}
              </span>
              <div className="w-8" />
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs leading-relaxed">
              {drawerTab === 'rules' && (
                <>
                  <h3 className="text-center text-sm font-black text-white">{cfg.title}</h3>
                  <ul className="space-y-2.5 text-slate-300 list-disc pl-4">
                    {cfg.rulesBullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                    <li>All wins are shown in cash (₹) and credited directly to your wallet.</li>
                  </ul>
                </>
              )}

              {drawerTab === 'paytable' && (
                <div className="grid grid-cols-2 gap-2">
                  {cfg.symbols.map((sym) => (
                    <div
                      key={sym.id}
                      className="p-2 rounded-xl bg-[#2a2c38] border border-white/10 flex items-center gap-2.5"
                    >
                      <div className="w-11 h-11 shrink-0">
                        <PgSymbolTile symbolId={sym.id} compact />
                      </div>
                      <div className="min-w-0 text-[10px]">
                        <div className="font-black text-amber-200 truncate">{sym.label}</div>
                        {sym.isWild ? (
                          <div className="text-slate-300">Substitutes for all symbols</div>
                        ) : (
                          <div className="font-mono-num text-slate-300">
                            5×: {sym.payouts[2]} · 4×: {sym.payouts[1]} · 3×: {sym.payouts[0]}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {drawerTab === 'history' && (
                <div className="space-y-2">
                  {history.length === 0 ? (
                    <p className="text-center text-slate-400 py-8">No spins played yet this session.</p>
                  ) : (
                    history.map((h) => (
                      <div
                        key={h.id}
                        className="px-3 py-2 rounded-xl bg-[#2a2c38] border border-white/10 flex items-center justify-between text-[11px]"
                      >
                        <div>
                          <div className="font-bold text-white">{h.time}</div>
                          <div className="text-[10px] text-slate-400">
                            Bet ₹{h.bet.toFixed(2)} · Max ×{h.maxMult}
                          </div>
                        </div>
                        <div
                          className={`font-black font-mono-num ${
                            h.win > 0 ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {h.win > 0 ? `+₹${h.win.toFixed(2)}` : '₹0.00'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 px-3 py-2.5 bg-[#282a34] border-t border-white/10 grid grid-cols-5 gap-1">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="flex flex-col items-center gap-1 text-[10px] font-bold text-slate-300"
              >
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </span>
                <span>Sound</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('paytable')}
                className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
                  drawerTab === 'paytable' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </span>
                <span>Paytable</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('rules')}
                className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
                  drawerTab === 'rules' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                  <Info className="w-4 h-4" />
                </span>
                <span>Rules</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('history')}
                className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
                  drawerTab === 'history' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                  <History className="w-4 h-4" />
                </span>
                <span>History</span>
              </button>

              <button
                type="button"
                onClick={onBack}
                className="flex flex-col items-center gap-1 text-[10px] font-bold text-slate-300"
              >
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">
                  <LogOut className="w-4 h-4" />
                </span>
                <span>Quit</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </ArcadeShell>
  );
};
