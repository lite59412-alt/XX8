import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import type { PragmaticGameProps } from './PragmaticClassicCabinets';
import {
  PragmaticBetSheet,
  PragmaticBottomFooter,
  PragmaticRulesModal,
  PragmaticSpinCluster,
  PragmaticWinBanner,
  formatInr,
  getPpCellMotion,
} from './PragmaticSharedUi';

const getPlayable = (w: WalletSummary) =>
  Math.round((w.availableBalance + w.bonusBalance) * 100) / 100;

async function safeWager(gameId: string, gameName: string, amount: number): Promise<WalletSummary | null> {
  try {
    return await arcadeWager(gameId, gameName, amount);
  } catch {
    return null;
  }
}

async function safePayout(
  gameId: string,
  gameName: string,
  betAmount: number,
  winAmount: number,
  detail: string
): Promise<WalletSummary | null> {
  try {
    return await arcadePayout(gameId, gameName, betAmount, winAmount, detail, {
      returnStakeOnWin: true,
    });
  } catch {
    return null;
  }
}

const playWinSfx = (big: boolean) => {
  if (big) casinoAudio.playWinFanfare();
  else casinoAudio.playCashout();
};

// Shared glossy balloon royals for Big Bass Boxing & Big Bass 3 Reeler
const BalloonRoyalArt: React.FC<{ letter: 'A' | 'K' | 'Q' | 'J' | '10'; compact?: boolean }> = ({
  letter,
  compact = false,
}) => {
  const palette: Record<'A' | 'K' | 'Q' | 'J' | '10', { fill: string; stroke: string; glow: string }> = {
    A: { fill: 'from-fuchsia-300 via-purple-400 to-purple-700', stroke: '#4c1d95', glow: '#e879f9' },
    K: { fill: 'from-sky-300 via-blue-400 to-indigo-700', stroke: '#1e3a8a', glow: '#60a5fa' },
    Q: { fill: 'from-rose-300 via-red-400 to-rose-700', stroke: '#881337', glow: '#fb7185' },
    J: { fill: 'from-lime-300 via-green-400 to-emerald-700', stroke: '#14532d', glow: '#4ade80' },
    '10': { fill: 'from-yellow-200 via-amber-300 to-amber-600', stroke: '#78350f', glow: '#fde047' },
  };
  const p = palette[letter];
  return (
    <div className={`flex items-center justify-center select-none ${compact ? 'scale-75' : ''}`}>
      <span
        className={`bg-gradient-to-b ${p.fill} bg-clip-text text-transparent font-black ${
          letter === '10' ? 'text-[28px]' : 'text-[34px]'
        } leading-none tracking-tight`}
        style={{
          WebkitTextStroke: `2px ${p.stroke}`,
          filter: `drop-shadow(0 2px 3px rgba(0,0,0,0.6)) drop-shadow(0 0 6px ${p.glow}66)`,
        }}
      >
        {letter}
      </span>
    </div>
  );
};

// Shared Gorilla Crown Spin Badge for Reel Kingdom Big Bass games
const GorillaCrownBadge: React.FC = () => (
  <div className="w-7 h-7 rounded-full bg-slate-950/90 border border-amber-400/70 flex flex-col items-center justify-center shadow-inner">
    <span className="text-[9px] leading-none -mb-0.5">👑</span>
    <span className="text-[11px] leading-none">🦍</span>
  </div>
);

// ============================================================================
// 5. SWEET BONANZA SUPER SCATTER (Pragmatic Play — Screenshots 111435 & 111441)
// ============================================================================
type SweetSym =
  | 'SCATTER'
  | 'BOMB'
  | 'HEART'
  | 'PURPLE_SQ'
  | 'GREEN_PENT'
  | 'BLUE_OVAL'
  | 'APPLE'
  | 'PLUM'
  | 'WATERMELON'
  | 'GRAPES'
  | 'BANANA';

interface SweetCell {
  sym: SweetSym;
  bombMult?: number;
}

const SWEET_REG_POOL: Exclude<SweetSym, 'SCATTER' | 'BOMB'>[] = [
  'BANANA', 'BANANA', 'BANANA', 'BANANA', 'BANANA',
  'GRAPES', 'GRAPES', 'GRAPES', 'GRAPES', 'GRAPES',
  'WATERMELON', 'WATERMELON', 'WATERMELON', 'WATERMELON',
  'PLUM', 'PLUM', 'PLUM', 'PLUM',
  'APPLE', 'APPLE', 'APPLE',
  'BLUE_OVAL', 'BLUE_OVAL', 'BLUE_OVAL',
  'GREEN_PENT', 'GREEN_PENT',
  'PURPLE_SQ', 'PURPLE_SQ',
  'HEART',
];

// Exact pay-anywhere multipliers from screenshot 111441 (bet 1.00 ₹)
function getSweetPayMult(sym: Exclude<SweetSym, 'SCATTER' | 'BOMB'>, count: number): number {
  if (count < 8) return 0;
  const tier = count >= 12 ? 2 : count >= 10 ? 1 : 0;
  const table: Record<Exclude<SweetSym, 'SCATTER' | 'BOMB'>, [number, number, number]> = {
    HEART: [10, 25, 50],
    PURPLE_SQ: [2.5, 10, 25],
    GREEN_PENT: [2, 5, 15],
    BLUE_OVAL: [1.5, 2, 12],
    APPLE: [1, 1.5, 10],
    PLUM: [0.8, 1.2, 8],
    WATERMELON: [0.5, 1, 5],
    GRAPES: [0.4, 0.9, 4],
    BANANA: [0.25, 0.75, 2],
  };
  return table[sym][tier];
}

const SweetSymbolArt: React.FC<{ cell: SweetCell; compact?: boolean }> = ({ cell, compact = false }) => {
  const { sym, bombMult } = cell;
  const sz = compact ? 'w-10 h-10' : 'w-11 h-10';
  if (sym === 'SCATTER') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]`}>
        <line x1="36" y1="36" x2="50" y2="52" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
        <circle cx="24" cy="24" r="19" fill="#ec4899" stroke="#ffffff" strokeWidth="2.5" />
        <path
          d="M24 24 m-13 0 a13 13 0 1 1 26 0 a9 9 0 1 1 -18 0 a5 5 0 1 1 10 0"
          fill="none"
          stroke="#fdf2f8"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (sym === 'BOMB') {
    return (
      <div className="relative flex items-center justify-center">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-300 via-pink-500 to-indigo-600 border-2 border-yellow-100 shadow-[0_0_12px_rgba(250,204,21,0.85)] flex items-center justify-center">
          <span className="text-[11px] font-black text-white drop-shadow">{bombMult ?? 10}×</span>
        </div>
      </div>
    );
  }
  if (sym === 'HEART') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <path d="M28 48 C10 35, 6 22, 13 14 C18 8, 26 11, 28 17 C30 11, 38 8, 43 14 C50 22, 46 35, 28 48 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.2" />
        <path d="M28 42 C15 32, 12 23, 17 17 C20 14, 25 16, 28 21 C31 16, 36 14, 39 17 C44 23, 41 32, 28 42 Z" fill="#f87171" opacity="0.6" />
      </svg>
    );
  }
  if (sym === 'PURPLE_SQ') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <rect x="8" y="8" width="40" height="40" rx="10" fill="#c026d3" stroke="#701a75" strokeWidth="2.2" />
        <rect x="15" y="15" width="26" height="26" rx="5" fill="#f0abfc" opacity="0.6" />
      </svg>
    );
  }
  if (sym === 'GREEN_PENT') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <polygon points="28,5 50,21 42,48 14,48 6,21" fill="#16a34a" stroke="#14532d" strokeWidth="2.2" />
        <polygon points="28,13 42,24 37,41 19,41 14,24" fill="#86efac" opacity="0.65" />
      </svg>
    );
  }
  if (sym === 'BLUE_OVAL') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <rect x="7" y="14" width="42" height="28" rx="14" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.2" transform="rotate(32 28 28)" />
        <rect x="14" y="20" width="28" height="16" rx="8" fill="#93c5fd" opacity="0.6" transform="rotate(32 28 28)" />
      </svg>
    );
  }
  if (sym === 'APPLE') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <path d="M28 16 C16 14, 10 24, 12 36 C14 46, 22 50, 28 47 C34 50, 42 46, 44 36 C46 24, 40 14, 28 16 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
        <path d="M28 16 C31 9, 38 7, 42 10 C38 14, 34 16, 28 16 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
        <ellipse cx="21" cy="26" rx="3" ry="6" fill="#fca5a5" opacity="0.65" />
      </svg>
    );
  }
  if (sym === 'PLUM') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <circle cx="28" cy="31" r="18" fill="#9333ea" stroke="#4c1d95" strokeWidth="2" />
        <path d="M28 13 C24 23, 24 38, 28 49" stroke="#581c87" strokeWidth="2" fill="none" />
        <path d="M28 13 C20 8, 16 11, 17 14 C21 15, 25 15, 28 13 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.2" />
      </svg>
    );
  }
  if (sym === 'WATERMELON') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <ellipse cx="28" cy="29" rx="20" ry="15" fill="#15803d" stroke="#052e16" strokeWidth="2" transform="rotate(-18 28 29)" />
        <path d="M13 28 Q28 21 43 26 M15 35 Q28 30 42 33" stroke="#86efac" strokeWidth="2.5" fill="none" opacity="0.7" />
      </svg>
    );
  }
  if (sym === 'GRAPES') {
    return (
      <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
        <path d="M28 8 C35 6, 40 10, 38 15 C34 15, 30 13, 28 8 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
        {[[20, 22], [28, 20], [36, 22], [17, 30], [25, 29], [33, 29], [21, 38], [29, 38], [24, 45]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="5.5" fill="#4f46e5" stroke="#1e1b4b" strokeWidth="1.4" />
        ))}
      </svg>
    );
  }
  // BANANA
  return (
    <svg viewBox="0 0 56 56" className={`${sz} drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]`}>
      <path d="M10 38 C20 44, 42 36, 44 12 C48 22, 46 42, 24 46 C15 47, 10 43, 10 38 Z" fill="#facc15" stroke="#a16207" strokeWidth="2" />
      <path d="M12 31 C22 36, 38 29, 41 11 C43 20, 38 35, 20 38 C14 39, 11 35, 12 31 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.8" />
    </svg>
  );
};

function makeSweetCell(allowBomb: boolean, anteBet: boolean): SweetCell {
  if (allowBomb && Math.random() < 0.06) {
    const mults = [5, 6, 8];
    return { sym: 'BOMB', bombMult: mults[Math.floor(Math.random() * mults.length)] };
  }
  if (Math.random() < (anteBet ? 0.025 : 0.015)) {
    return { sym: 'SCATTER' };
  }
  return { sym: SWEET_REG_POOL[Math.floor(Math.random() * SWEET_REG_POOL.length)] };
}

function createSweetLossBoard(): SweetCell[][] {
  const syms: Exclude<SweetSym, 'SCATTER' | 'BOMB'>[] = [
    'BANANA', 'GRAPES', 'WATERMELON', 'PLUM', 'APPLE', 'BLUE_OVAL', 'GREEN_PENT', 'PURPLE_SQ', 'HEART',
  ];
  const board: SweetCell[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: SweetCell[] = [];
    for (let c = 0; c < 6; c++) {
      // Each of 9 symbols appears at most 4 times across 30 cells -> guaranteed zero 8+ match & zero scatters
      row.push({ sym: syms[(r * 6 + c) % syms.length] });
    }
    board.push(row);
  }
  return board;
}

function createSweetBoard(outcomeTier: 'loss' | 'small' | 'two_x' | 'five_x_plus', anteBet: boolean): SweetCell[][] {
  if (outcomeTier === 'loss') return createSweetLossBoard();
  const board: SweetCell[][] = createSweetLossBoard();
  const pool: Exclude<SweetSym, 'SCATTER' | 'BOMB'>[] =
    outcomeTier === 'five_x_plus'
      ? ['HEART', 'PURPLE_SQ', 'GREEN_PENT']
      : outcomeTier === 'two_x'
      ? ['APPLE', 'BLUE_OVAL', 'PLUM']
      : ['BANANA', 'GRAPES', 'WATERMELON'];
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const targetCount = outcomeTier === 'five_x_plus' ? 10 : outcomeTier === 'two_x' ? 9 : 8;
  let placed = 0;
  while (placed < targetCount) {
    const r = Math.floor(Math.random() * 5);
    const c = Math.floor(Math.random() * 6);
    if (board[r][c].sym !== chosen) {
      board[r][c] = { sym: chosen };
      placed++;
    }
  }
  if (outcomeTier === 'five_x_plus') {
    // Drop a visual multiplier bomb on rare 5x+ hits
    for (let r = 0; r < 5; r++) {
      let placedBomb = false;
      for (let c = 0; c < 6; c++) {
        if (board[r][c].sym !== chosen) {
          board[r][c] = { sym: 'BOMB', bombMult: anteBet ? 8 : 6 };
          placedBomb = true;
          break;
        }
      }
      if (placedBomb) break;
    }
  }
  return board;
}

export const PragmaticSweetBonanzaGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [anteBet, setAnteBet] = useState(false);
  const [board, setBoard] = useState<SweetCell[][]>(() => createSweetLossBoard());
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [tumbleSum, setTumbleSum] = useState(0);
  const [activeBombMult, setActiveBombMult] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };
  useEffect(() => clearTimers, []);

  const effectiveBet = anteBet ? Math.round(bet * 1.25 * 100) / 100 : bet;

  const runSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, effectiveBet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setTumbleSum(0);
    setActiveBombMult(0);
    setStatusText('TUMBLING SWEETS...');

    const outcome = rollSpinCasinoOutcome(winRatio);
    const delay = turbo ? 240 : 520;
    const t0 = window.setTimeout(() => {
      let curBoard = createSweetBoard(outcome.tier, anteBet);
      setBoard(curBoard);
      setSpinNonce((n) => n + 1);
      let tumbleTotal = 0;

      const runTumble = async (depth: number) => {
        const counts = new Map<Exclude<SweetSym, 'SCATTER' | 'BOMB'>, [number, number][]>();
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 6; c++) {
            const s = curBoard[r][c].sym;
            if (s !== 'SCATTER' && s !== 'BOMB') {
              const list = counts.get(s) ?? [];
              list.push([r, c]);
              counts.set(s, list);
            }
          }
        }

        const hitSet = new Set<string>();
        let stepWin = 0;
        counts.forEach((coords, sym) => {
          if (coords.length >= 8) {
            stepWin += effectiveBet * getSweetPayMult(sym, coords.length);
            coords.forEach(([r, c]) => hitSet.add(`${r}-${c}`));
          }
        });

        const maxDepth = outcome.tier === 'five_x_plus' ? 2 : 1;
        if (hitSet.size === 0 || depth >= maxDepth || !outcome.isWin) {
          const flat = curBoard.flat();
          const bombSum = flat.reduce((acc, c) => acc + (c.sym === 'BOMB' ? c.bombMult ?? 0 : 0), 0);
          setActiveBombMult(outcome.tier === 'five_x_plus' ? bombSum : 0);

          const rawWin = bombSum > 0 && tumbleTotal > 0 ? tumbleTotal * bombSum : tumbleTotal;
          const totalSpinWin = calibrateSpinWin(rawWin, effectiveBet, outcome);

          if (totalSpinWin > 0) {
            if (!muted) playWinSfx(outcome.tier === 'five_x_plus');
            setLastWin(totalSpinWin);
            setTumbleSum(totalSpinWin);
            const pw = await safePayout(gameId, gameName, effectiveBet, totalSpinWin, `${gameName} tumble win`);
            if (pw) onWalletUpdated(pw);
          }

          setStatusText(
            totalSpinWin > 0
              ? outcome.tier === 'five_x_plus'
                ? `SUPER BOMB WIN ${formatInr(totalSpinWin)}!`
                : `WIN ${formatInr(totalSpinWin)}`
              : 'PLACE YOUR BETS!'
          );
          setSpinning(false);
          return;
        }

        tumbleTotal = Math.round((tumbleTotal + stepWin) * 100) / 100;
        setTumbleSum(Math.min(tumbleTotal, Math.round(effectiveBet * outcome.targetMult * 100) / 100));
        setWinCells(hitSet);
        setStatusText('TUMBLE MATCH!');
        if (!muted) playWinSfx(false);

        const tDrop = window.setTimeout(() => {
          const nextB = curBoard.map((row) => [...row]);
          for (let c = 0; c < 6; c++) {
            const kept: SweetCell[] = [];
            for (let r = 4; r >= 0; r--) {
              if (!hitSet.has(`${r}-${c}`)) kept.push(nextB[r][c]);
            }
            while (kept.length < 5) {
              kept.push(makeSweetCell(false, anteBet));
            }
            for (let r = 4; r >= 0; r--) {
              nextB[r][c] = kept[4 - r];
            }
          }
          curBoard = nextB;
          setBoard(curBoard);
          setSpinNonce((n) => n + 1);
          setWinCells(new Set());
          runTumble(depth + 1);
        }, delay);
        timersRef.current.push(tDrop);
      };

      runTumble(0);
    }, delay);
    timersRef.current.push(t0);
  }, [spinning, effectiveBet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio, anteBet]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const t = window.setTimeout(() => runSpin(), turbo ? 400 : 900);
    return () => window.clearTimeout(t);
  }, [autoPlay, spinning, runSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <SweetSymbolArt cell={{ sym: 'HEART' }} compact />, lines: [`12+ ${formatInr(bet * 50)}`, `8-9 ${formatInr(bet * 10)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'PURPLE_SQ' }} compact />, lines: [`12+ ${formatInr(bet * 25)}`, `8-9 ${formatInr(bet * 2.5)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'GREEN_PENT' }} compact />, lines: [`12+ ${formatInr(bet * 15)}`, `8-9 ${formatInr(bet * 2)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'BLUE_OVAL' }} compact />, lines: [`12+ ${formatInr(bet * 12)}`, `8-9 ${formatInr(bet * 1.5)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'APPLE' }} compact />, lines: [`12+ ${formatInr(bet * 10)}`, `8-9 ${formatInr(bet * 1)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'PLUM' }} compact />, lines: [`12+ ${formatInr(bet * 8)}`, `8-9 ${formatInr(bet * 0.8)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'WATERMELON' }} compact />, lines: [`12+ ${formatInr(bet * 5)}`, `8-9 ${formatInr(bet * 0.5)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'GRAPES' }} compact />, lines: [`12+ ${formatInr(bet * 4)}`, `8-9 ${formatInr(bet * 0.4)}`] },
      { symbol: <SweetSymbolArt cell={{ sym: 'BANANA' }} compact />, lines: [`12+ ${formatInr(bet * 2)}`, `8-9 ${formatInr(bet * 0.25)}`] },
    ],
    [bet]
  );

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
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#38bdf8] via-[#f9a8d4] to-[#be185d] select-none">
        {/* TOP LOGO: SWEET BONANZA SUPER SCATTER */}
        <div className="relative z-10 flex flex-col items-center pt-1 pb-0.5 px-3">
          <div className="text-center leading-none">
            <div
              className="text-base font-black tracking-tight bg-gradient-to-b from-yellow-200 via-pink-400 to-fuchsia-600 bg-clip-text text-transparent"
              style={{ WebkitTextStroke: '0.8px #701a75' }}
            >
              SWEET BONANZA
            </div>
            <div className="inline-block -mt-0.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-red-600 border border-amber-300 shadow text-[9px] font-black tracking-wider text-yellow-200 uppercase">
              SUPER SCATTER
            </div>
          </div>
        </div>

        {/* CENTER 6×5 CANDY-CANE FRAMED TUMBLING GRID */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 min-h-0">
          {/* Frosting top strip */}
          <div className="w-full max-w-[380px] rounded-t-xl bg-gradient-to-r from-pink-100 via-white to-pink-100 border-x-[3px] border-t-[3px] border-pink-500 px-2 py-0.5 text-center shadow">
            <span className="text-[10px] font-black tracking-wide text-fuchsia-700 uppercase">
              8+ SYMBOLS PAY ANYWHERE • TUMBLE WINS
            </span>
          </div>

          <div
            className="w-full max-w-[380px] rounded-b-2xl p-[3.5px] shadow-[0_14px_30px_rgba(131,24,67,0.58)]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, #ec4899 0px, #ec4899 8px, #ffffff 8px, #ffffff 16px)',
            }}
          >
            <div className="relative rounded-xl bg-white/92 backdrop-blur-xs grid grid-cols-6 gap-0.5 p-1 overflow-hidden">
              {board.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const key = `${rIdx}-${cIdx}`;
                  const isWin = winCells.has(key);
                  const motion = getPpCellMotion(spinning && winCells.size === 0, isWin, cIdx, rIdx, spinNonce, 'tumble');
                  return (
                    <div
                      key={spinning && winCells.size === 0 ? `spin-${key}` : `settle-${key}-${spinNonce}`}
                      style={motion.style}
                      className={`h-[44px] sm:h-[48px] flex items-center justify-center rounded-md ${motion.className} ${
                        isWin ? 'bg-pink-300/85 ring-2 ring-fuchsia-500 shadow-[0_0_12px_rgba(217,70,239,0.55)]' : 'bg-pink-50/75'
                      }`}
                    >
                      <SweetSymbolArt cell={cell} />
                    </div>
                  );
                })
              )}
              <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
            </div>
          </div>

          <div className="mt-1 text-center">
            <span className="px-3 py-0.5 rounded-full bg-black/50 border border-pink-200/40 text-[11px] font-black text-white tracking-wide uppercase shadow">
              {statusText}
            </span>
          </div>
        </div>

        {/* BOTTOM FEATURE CARDS: ANTE BET / TUMBLE TRACKER */}
        <div className="relative z-10 grid grid-cols-2 gap-2 px-3 pt-1">
          {/* Left Green Ante Bet Card */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setAnteBet((a) => !a);
            }}
            className="rounded-xl bg-gradient-to-b from-lime-500 via-green-600 to-emerald-800 border-2 border-amber-300 px-2 py-1.5 flex items-center justify-between text-left shadow active:scale-95 disabled:opacity-45 transition"
          >
            <div>
              <div className="text-[9px] font-black text-yellow-200 leading-none">ANTE BET</div>
              <div className="text-xs font-black text-white font-mono-num leading-tight">
                {formatInr(bet * 1.25)}
              </div>
              <div className="text-[7px] font-extrabold text-lime-100 leading-tight uppercase">
                BOOSTED ODDS
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                anteBet ? 'bg-yellow-300 text-emerald-950' : 'bg-black/45 text-white'
              }`}
            >
              {anteBet ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Right Glossy Magenta Tumble / Multiplier Box */}
          <div className="rounded-xl bg-gradient-to-b from-fuchsia-600 via-purple-700 to-purple-900 border-2 border-pink-300 p-1.5 flex flex-col items-center justify-center text-center shadow-inner">
            <span className="text-[8px] font-black text-pink-200 uppercase leading-none">
              {activeBombMult > 0 ? 'BOMB MULT' : 'TUMBLE WIN'}
            </span>
            <span className="text-sm font-black text-yellow-200 font-mono-num leading-tight mt-0.5">
              {activeBombMult > 0
                ? `×${activeBombMult}`
                : tumbleSum > 0
                ? formatInr(tumbleSum)
                : lastWin > 0
                ? formatInr(lastWin)
                : '0.00 ₹'}
            </span>
          </div>
        </div>

        {/* SPIN CLUSTER */}
        <div className="relative z-10 py-1">
          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => runSpin()}
            onChangeBet={setBet}
            disabledBetChange={spinning}
          />
        </div>

        {/* FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={effectiveBet}
            studioLabel="PRAGMATIC PLAY • SWEET BONANZA SUPER SCATTER"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="Symbols pay anywhere on the screen. 8 or more matching symbols pay and tumble!"
          columns={3}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <SweetSymbolArt cell={{ sym: 'BOMB', bombMult: 8 }} compact />,
              text: 'Rainbow Multiplier Bombs boost rare high-multiplier tumble payouts directly on the spin!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 6. BIG BASS BOXING BONUS ROUND (Pragmatic Play — Screenshots 111456 & 111500)
// ============================================================================
type BoxingSym =
  | 'SCATTER'
  | 'WILD_RED'
  | 'WILD_BLUE'
  | 'GLOVE'
  | 'BOOTS'
  | 'ROPE'
  | 'MEDKIT'
  | 'FISH'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | '10';

interface BoxingCell {
  sym: BoxingSym;
  fishCash?: number;
}

const BOXING_LINES: [number, number][][] = [
  [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]],
  [[0, 0], [1, 1], [2, 2], [1, 3], [0, 4]],
  [[2, 0], [1, 1], [0, 2], [1, 3], [2, 4]],
  [[0, 0], [0, 1], [1, 2], [2, 3], [2, 4]],
  [[2, 0], [2, 1], [1, 2], [0, 3], [0, 4]],
  [[1, 0], [0, 1], [1, 2], [2, 3], [1, 4]],
  [[1, 0], [2, 1], [1, 2], [0, 3], [1, 4]],
  [[0, 0], [1, 1], [1, 2], [1, 3], [0, 4]],
];

// Exact paytable multipliers from screenshot 111500 (bet 0.50 -> multiply by 2)
function getBoxingLineMult(sym: BoxingSym, count: number): number {
  if (sym === 'GLOVE') {
    if (count === 2) return 0.5;
    if (count === 3) return 5;
    if (count === 4) return 20;
    if (count >= 5) return 200;
  }
  if (count < 3) return 0;
  const idx = count >= 5 ? 2 : count === 4 ? 1 : 0;
  const table: Partial<Record<BoxingSym, [number, number, number]>> = {
    BOOTS: [3, 15, 100],
    ROPE: [2, 10, 50],
    MEDKIT: [2, 10, 50],
    FISH: [1, 5, 20],
    A: [0.2, 2.5, 10],
    K: [0.2, 2.5, 10],
    Q: [0.2, 1, 5],
    J: [0.2, 1, 5],
    '10': [0.2, 1, 5],
  };
  return table[sym]?.[idx] ?? 0;
}

const BOXING_BASE_POOL: BoxingSym[] = [
  '10', '10', '10', '10', 'J', 'J', 'J', 'J', 'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K', 'A', 'A', 'A',
  'FISH', 'FISH', 'FISH', 'MEDKIT', 'MEDKIT', 'ROPE', 'ROPE', 'BOOTS', 'BOOTS', 'GLOVE',
];

const FISH_CASH_MULTS = [2, 5, 10, 15, 20, 25, 50, 100];

const BoxingSymbolArt: React.FC<{ cell: BoxingCell; compact?: boolean }> = ({ cell, compact = false }) => {
  const { sym, fishCash } = cell;
  const sz = compact ? 'scale-75' : '';
  if (sym === 'A' || sym === 'K' || sym === 'Q' || sym === 'J' || sym === '10') {
    return <BalloonRoyalArt letter={sym} compact={compact} />;
  }
  if (sym === 'WILD_RED' || sym === 'WILD_BLUE') {
    const isRed = sym === 'WILD_RED';
    return (
      <div
        className={`relative w-12 h-12 rounded-lg border-2 ${
          isRed
            ? 'bg-gradient-to-b from-red-600 to-red-950 border-red-300 shadow-[0_0_12px_rgba(239,68,68,0.65)]'
            : 'bg-gradient-to-b from-sky-500 to-blue-950 border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.65)]'
        } flex flex-col items-center justify-center overflow-hidden ${sz}`}
      >
        <span className="text-xl leading-none">{isRed ? '🥊' : '🧔'}</span>
        <span className="text-[9px] font-black text-amber-300 bg-black/75 px-1 rounded leading-tight">
          WILD
        </span>
      </div>
    );
  }
  if (sym === 'SCATTER') {
    return (
      <div className={`relative flex flex-col items-center justify-center ${sz}`}>
        <svg viewBox="0 0 56 52" className="w-12 h-11 drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]">
          <ellipse cx="28" cy="24" rx="22" ry="16" fill="#f59e0b" stroke="#fef08a" strokeWidth="2.2" />
          <path d="M12 24 Q28 10 44 22 Q32 34 12 24 Z" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="36" cy="20" r="2.2" fill="#1c1917" />
        </svg>
        <span className="absolute -bottom-0.5 text-[8px] font-black text-amber-200 bg-amber-900/95 border border-amber-300 px-1.5 rounded">
          SCATTER
        </span>
      </div>
    );
  }
  if (sym === 'GLOVE') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] ${sz}`}>
        <path d="M14 26 C12 12, 30 8, 38 18 L44 36 L28 46 L16 38 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="2.2" />
        <rect x="28" y="36" width="16" height="10" rx="3" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.6" transform="rotate(-24 36 41)" />
        <circle cx="27" cy="22" r="5" fill="#475569" stroke="#facc15" strokeWidth="1.2" />
      </svg>
    );
  }
  if (sym === 'BOOTS') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] ${sz}`}>
        <path d="M12 14 H26 V32 L38 36 V44 H10 Z" fill="#475569" stroke="#e2e8f0" strokeWidth="1.8" />
        <path d="M26 16 H40 V34 L50 38 V46 H24 Z" fill="#334155" stroke="#facc15" strokeWidth="1.8" />
        <line x1="28" y1="22" x2="36" y2="22" stroke="#facc15" strokeWidth="2" />
        <line x1="28" y1="27" x2="36" y2="27" stroke="#facc15" strokeWidth="2" />
      </svg>
    );
  }
  if (sym === 'ROPE') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] ${sz}`}>
        <ellipse cx="28" cy="20" rx="18" ry="12" fill="none" stroke="#e2e8f0" strokeWidth="3" />
        <rect x="12" y="34" width="16" height="7" rx="3" fill="#a855f7" stroke="#fde047" strokeWidth="1.4" transform="rotate(-35 20 37)" />
        <rect x="28" y="34" width="16" height="7" rx="3" fill="#a855f7" stroke="#fde047" strokeWidth="1.4" transform="rotate(35 36 37)" />
      </svg>
    );
  }
  if (sym === 'MEDKIT') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] ${sz}`}>
        <rect x="10" y="18" width="36" height="28" rx="5" fill="#f8fafc" stroke="#dc2626" strokeWidth="2.5" />
        <rect x="14" y="12" width="28" height="10" rx="3" fill="#ef4444" stroke="#991b1b" strokeWidth="1.6" />
        <path d="M28 24 V38 M21 31 H35" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  // FISH MONEY SYMBOL
  return (
    <div className={`relative flex flex-col items-center justify-center ${sz}`}>
      <svg viewBox="0 0 56 46" className="w-12 h-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
        <path d="M10 24 Q24 8 44 18 L52 12 L48 24 L52 36 L44 30 Q24 40 10 24 Z" fill="#22c55e" stroke="#facc15" strokeWidth="2" />
        <path d="M14 24 Q26 16 38 22" stroke="#f97316" strokeWidth="3" fill="none" />
        <circle cx="19" cy="21" r="2.2" fill="#1c1917" />
      </svg>
      {fishCash !== undefined && (
        <span className="absolute -bottom-0.5 px-1 rounded bg-slate-950/90 border border-amber-300 text-[9px] font-black text-amber-300 font-mono-num leading-tight">
          {formatInr(fishCash)}
        </span>
      )}
    </div>
  );
};

export const PragmaticBigBassBoxingGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [anteBet, setAnteBet] = useState(false);
  const [grid, setGrid] = useState<BoxingCell[][]>(() => [
    [{ sym: 'GLOVE' }, { sym: 'J' }, { sym: 'FISH', fishCash: 25 }, { sym: 'ROPE' }, { sym: 'A' }],
    [{ sym: 'BOOTS' }, { sym: '10' }, { sym: 'BOOTS' }, { sym: 'MEDKIT' }, { sym: 'K' }],
    [{ sym: 'GLOVE' }, { sym: 'A' }, { sym: 'GLOVE' }, { sym: 'GLOVE' }, { sym: 'A' }],
  ]);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const effectiveBet = anteBet ? Math.round(bet * 1.5 * 100) / 100 : bet;

  const runSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, effectiveBet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setStatusText('FIGHT!');

    const outcome = rollSpinCasinoOutcome(winRatio);
    const duration = turbo ? 260 : 620;
    timerRef.current = window.setTimeout(async () => {
      const loseSyms: BoxingSym[] = ['10', 'J', 'Q', 'K', 'A', 'ROPE', 'MEDKIT', 'BOOTS'];
      const nextGrid: BoxingCell[][] = Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 5 }, (_, c) => ({
          sym: loseSyms[(r * 3 + c * 2) % loseSyms.length],
        }))
      );

      const cells = new Set<string>();
      let lineWin = 0;
      let fishCollect = 0;

      if (outcome.isWin) {
        const line = BOXING_LINES[Math.floor(Math.random() * BOXING_LINES.length)];
        const pool: BoxingSym[] =
          outcome.tier === 'five_x_plus'
            ? ['GLOVE', 'BOOTS', 'ROPE']
            : outcome.tier === 'two_x'
            ? ['MEDKIT', 'FISH', 'A', 'K']
            : ['10', 'J', 'Q', 'K', 'A'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const len = outcome.tier === 'five_x_plus' ? 4 : 3;
        for (let i = 0; i < len; i++) {
          const [r, c] = line[i];
          nextGrid[r][c] =
            chosen === 'FISH'
              ? { sym: 'FISH', fishCash: Math.round(effectiveBet * 2 * 100) / 100 }
              : { sym: chosen };
          cells.add(`${r}-${c}`);
        }
        lineWin = effectiveBet * Math.max(0.5, getBoxingLineMult(chosen, len));

        if (outcome.tier === 'five_x_plus') {
          // Boxer Wild collects Fish Money directly on rare >5x hits (no free spins)
          const wildSym: BoxingSym = Math.random() < 0.5 ? 'WILD_RED' : 'WILD_BLUE';
          nextGrid[0][4] = { sym: wildSym };
          nextGrid[2][4] = { sym: 'FISH', fishCash: Math.round(effectiveBet * outcome.targetMult * 100) / 100 };
          cells.add('0-4');
          cells.add('2-4');
          fishCollect = effectiveBet * outcome.targetMult;
        }
      }

      const totalWin = calibrateSpinWin(lineWin + fishCollect, effectiveBet, outcome);
      setGrid(nextGrid);
      setSpinNonce((n) => n + 1);
      setWinCells(totalWin > 0 ? cells : new Set());
      setSpinning(false);

      if (totalWin > 0) {
        if (!muted) playWinSfx(outcome.tier === 'five_x_plus');
        setLastWin(totalWin);
        const pw = await safePayout(gameId, gameName, effectiveBet, totalWin, `${gameName} win`);
        if (pw) onWalletUpdated(pw);
        setStatusText(
          outcome.tier === 'five_x_plus'
            ? `KNOCKOUT COLLECT! +${formatInr(totalWin)}`
            : `WIN ${formatInr(totalWin)}`
        );
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, effectiveBet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const t = window.setTimeout(() => runSpin(), turbo ? 400 : 900);
    return () => window.clearTimeout(t);
  }, [autoPlay, spinning, runSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <BoxingSymbolArt cell={{ sym: 'GLOVE' }} compact />, lines: [`5 - ${formatInr(bet * 200)}`, `3 - ${formatInr(bet * 5)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'BOOTS' }} compact />, lines: [`5 - ${formatInr(bet * 100)}`, `3 - ${formatInr(bet * 3)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'ROPE' }} compact />, lines: [`5 - ${formatInr(bet * 50)}`, `3 - ${formatInr(bet * 2)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'MEDKIT' }} compact />, lines: [`5 - ${formatInr(bet * 50)}`, `3 - ${formatInr(bet * 2)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'FISH' }} compact />, lines: [`5 - ${formatInr(bet * 20)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'A' }} compact />, lines: [`5 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 0.2)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'K' }} compact />, lines: [`5 - ${formatInr(bet * 10)}`, `3 - ${formatInr(bet * 0.2)}`] },
      { symbol: <BoxingSymbolArt cell={{ sym: 'Q' }} compact />, lines: [`5 - ${formatInr(bet * 5)}`, `3 - ${formatInr(bet * 0.2)}`] },
    ],
    [bet]
  );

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
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#0f172a] via-[#130c1d] to-[#07070c] select-none">
        {/* Blue & Red Stadium Arena Spotlights */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_5%,rgba(59,130,246,0.55),transparent_46%),radial-gradient(ellipse_at_90%_5%,rgba(239,68,68,0.55),transparent_46%)]" />

        {/* TOP BOXERS + BIG BASS BOXING BONUS ROUND LOGO */}
        <div className="relative z-10 flex flex-col items-center pt-1.5 px-3">
          <div className="flex items-center justify-center gap-3">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-gradient-to-b from-red-500 to-red-900 border-2 border-red-300 flex items-center justify-center text-lg shadow-lg">
                🥊
              </div>
            </div>
            <div className="text-center leading-none">
              <div
                className="text-base font-black tracking-tight bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 bg-clip-text text-transparent"
                style={{ WebkitTextStroke: '0.7px #7f1d1d' }}
              >
                BIG BASS
              </div>
              <div className="text-[11px] font-black tracking-widest text-white uppercase">BOXING</div>
              <div className="inline-block px-2 py-0.5 rounded bg-gradient-to-r from-amber-500 to-orange-600 text-[8px] font-black text-slate-950 uppercase">
                KNOCKOUT REELS
              </div>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-gradient-to-b from-sky-500 to-blue-900 border-2 border-sky-300 flex items-center justify-center text-lg shadow-lg">
                🧔
              </div>
            </div>
          </div>
        </div>

        {/* CENTER 5×3 STITCHED BOXING RING CANVAS WITH RED/WHITE/BLUE ROPES */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 py-1 min-h-0">
          <div className="w-full max-w-[384px] rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.78)] border-x-2 border-slate-400/70">
            {/* Top Boxing Ring Ropes */}
            <div className="h-1 bg-gradient-to-r from-red-700 via-red-500 to-red-700" />
            <div className="h-1 bg-gradient-to-r from-slate-300 via-white to-slate-300" />
            <div className="h-1 bg-gradient-to-r from-blue-700 via-sky-400 to-blue-700" />

            <div className="relative bg-gradient-to-b from-[#1a1f28] via-[#212733] to-[#161a22] grid grid-cols-5 divide-x divide-dashed divide-white/15 p-1 overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/10 to-transparent z-10" />
              {[0, 1, 2, 3, 4].map((col) => (
                <div key={col} className="flex flex-col gap-0.5 overflow-hidden">
                  {[0, 1, 2].map((row) => {
                    const cell = grid[row][col];
                    const isWin = winCells.has(`${row}-${col}`);
                    const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                        style={motion.style}
                        className={`h-[64px] sm:h-[70px] flex items-center justify-center rounded-md ${motion.className} ${
                          isWin ? 'bg-amber-400/30 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.55)]' : ''
                        }`}
                      >
                        <BoxingSymbolArt cell={cell} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
            </div>

            {/* Bottom Boxing Ring Ropes */}
            <div className="h-1 bg-gradient-to-r from-blue-700 via-sky-400 to-blue-700" />
            <div className="h-1 bg-gradient-to-r from-slate-300 via-white to-slate-300" />
            <div className="h-1 bg-gradient-to-r from-red-700 via-red-500 to-red-700" />
          </div>

          <div className="mt-1.5 text-center">
            <span className={`px-3 py-0.5 rounded-full bg-black/50 border border-amber-400/30 text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-amber-400'}`}>
              {statusText}
            </span>
          </div>
        </div>

        {/* BOTTOM FEATURE ROW: ANTE BET | SPIN | LAST WIN */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1">
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setAnteBet((a) => !a);
            }}
            className="w-[100px] rounded-xl bg-fuchsia-950/85 border-2 border-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.45)] px-1.5 py-1.5 text-center active:scale-95 disabled:opacity-45 transition"
          >
            <div className="text-[10px] font-black text-white font-mono-num leading-none">
              BET {formatInr(bet * 1.5)}
            </div>
            <div className="text-[7px] font-bold text-fuchsia-200 uppercase leading-tight mt-0.5">
              ANTE BOOST
            </div>
            <div
              className={`mt-1 inline-block px-2 py-0.5 rounded-full text-[8px] font-black ${
                anteBet ? 'bg-emerald-400 text-slate-950' : 'bg-black/60 text-white'
              }`}
            >
              {anteBet ? 'ON' : 'OFF'}
            </div>
          </button>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => runSpin()}
            onChangeBet={setBet}
            centerBadge={<GorillaCrownBadge />}
            disabledBetChange={spinning}
          />

          <div className="w-[100px] rounded-xl bg-slate-950/85 border-2 border-amber-400/70 px-1.5 py-2 text-center">
            <div className="text-[8px] font-black text-amber-300 uppercase leading-none">LAST WIN</div>
            <div className="text-xs font-black text-white font-mono-num leading-tight mt-1">
              {formatInr(lastWin)}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={effectiveBet}
            studioLabel="BIG BASS BOXING KNOCKOUT"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay from left to right on 10 adjacent paylines starting from the leftmost reel."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <BoxingSymbolArt cell={{ sym: 'WILD_RED' }} compact />,
              text: 'Red & Blue Boxer WILDs substitute for regular symbols and collect Fish Money cash values on rare knockout hits!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 7. BIG BASS BONANZA 3 REELER (Reel Kingdom / PP — Screenshots 113928 & 113932)
// ============================================================================
type Bass3Sym =
  | 'SCATTER'
  | 'WILD'
  | 'BOBBER'
  | 'ROD'
  | 'DRAGONFLY'
  | 'TACKLE'
  | 'FISH'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | '10';

interface Bass3Cell {
  sym: Bass3Sym;
  fishCash?: number;
}

const BASS3_LINES: [number, number][][] = [
  [[1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [0, 2]],
  [[2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[2, 0], [1, 1], [0, 2]],
];

// Exact paytable multipliers from screenshot 113932 (bet 0.50 -> multiply by 2)
const BASS3_MULT: Partial<Record<Bass3Sym, number>> = {
  BOBBER: 100,
  ROD: 30,
  DRAGONFLY: 10,
  TACKLE: 5,
  FISH: 2,
  A: 1,
  K: 0.5,
  Q: 0.5,
  J: 0.5,
  '10': 0.5,
};

const BASS3_BASE_POOL: Bass3Sym[] = [
  '10', '10', '10', '10', 'J', 'J', 'J', 'J', 'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K', 'A', 'A', 'A',
  'FISH', 'FISH', 'FISH', 'TACKLE', 'TACKLE', 'DRAGONFLY', 'DRAGONFLY', 'ROD', 'BOBBER',
];

const Bass3SymbolArt: React.FC<{ cell: Bass3Cell; compact?: boolean }> = ({ cell, compact = false }) => {
  const { sym, fishCash } = cell;
  const sz = compact ? 'scale-75' : '';
  if (sym === 'A' || sym === 'K' || sym === 'Q' || sym === 'J' || sym === '10') {
    return <BalloonRoyalArt letter={sym} compact={compact} />;
  }
  if (sym === 'WILD') {
    return (
      <div className={`relative w-14 h-14 rounded-xl bg-gradient-to-b from-amber-300 via-orange-400 to-emerald-700 border-2 border-yellow-200 shadow-[0_0_14px_rgba(250,204,21,0.65)] flex flex-col items-center justify-center ${sz}`}>
        <span className="text-2xl leading-none">🧔‍♂️</span>
        <span className="text-[9px] font-black text-amber-200 bg-slate-950/85 px-1.5 rounded leading-tight">
          WILD
        </span>
      </div>
    );
  }
  if (sym === 'SCATTER') {
    return (
      <div className={`relative flex flex-col items-center justify-center ${sz}`}>
        <svg viewBox="0 0 60 52" className="w-14 h-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.6)]">
          <circle cx="30" cy="24" r="20" fill="#fb923c" stroke="#fef08a" strokeWidth="2.2" />
          <path d="M14 26 Q30 8 44 18 Q40 34 18 34 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
          <circle cx="36" cy="18" r="2.2" fill="#1c1917" />
        </svg>
        <span className="absolute -bottom-0.5 text-[8px] font-black text-amber-200 bg-slate-950/90 border border-amber-300 px-1.5 rounded">
          SCATTER
        </span>
      </div>
    );
  }
  if (sym === 'BOBBER') {
    return (
      <svg viewBox="0 0 56 56" className={`w-13 h-13 drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)] ${sz}`}>
        <line x1="12" y1="46" x2="44" y2="10" stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="44" cy="10" r="4.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
        <ellipse cx="28" cy="28" rx="11" ry="15" fill="#22c55e" stroke="#ffffff" strokeWidth="1.8" transform="rotate(42 28 28)" />
        <path d="M19 32 L32 39 C26 42, 18 38, 19 32 Z" fill="#ef4444" />
      </svg>
    );
  }
  if (sym === 'ROD') {
    return (
      <svg viewBox="0 0 56 56" className={`w-13 h-13 drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)] ${sz}`}>
        <path d="M8 14 Q28 6 48 44" fill="none" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
        <circle cx="34" cy="30" r="9" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
        <circle cx="34" cy="30" r="4" fill="#38bdf8" />
        <line x1="8" y1="14" x2="10" y2="38" stroke="#e2e8f0" strokeWidth="1.5" />
      </svg>
    );
  }
  if (sym === 'DRAGONFLY') {
    return (
      <svg viewBox="0 0 56 56" className={`w-13 h-13 drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)] ${sz}`}>
        <ellipse cx="20" cy="20" rx="14" ry="5" fill="#67e8f9" stroke="#0e7490" strokeWidth="1.4" transform="rotate(-25 20 20)" opacity="0.85" />
        <ellipse cx="36" cy="20" rx="14" ry="5" fill="#67e8f9" stroke="#0e7490" strokeWidth="1.4" transform="rotate(25 36 20)" opacity="0.85" />
        <line x1="28" y1="14" x2="28" y2="48" stroke="#1e3a8a" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="28" cy="14" r="4.5" fill="#38bdf8" stroke="#1e3a8a" strokeWidth="1.5" />
      </svg>
    );
  }
  if (sym === 'TACKLE') {
    return (
      <svg viewBox="0 0 56 56" className={`w-13 h-13 drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)] ${sz}`}>
        <rect x="12" y="24" width="32" height="22" rx="4" fill="#475569" stroke="#0f172a" strokeWidth="2" />
        <path d="M12 24 L8 12 H36 L44 24 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
        <rect x="16" y="20" width="24" height="7" rx="2" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
      </svg>
    );
  }
  // FISH MONEY SCHOOL
  return (
    <div className={`relative flex flex-col items-center justify-center ${sz}`}>
      <svg viewBox="0 0 56 46" className="w-13 h-11 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
        <path d="M10 22 Q24 8 42 18 L50 12 L46 22 L50 32 L42 26 Q24 36 10 22 Z" fill="#16a34a" stroke="#fef08a" strokeWidth="1.8" />
        <circle cx="19" cy="19" r="2" fill="#1c1917" />
      </svg>
      {fishCash !== undefined && (
        <span className="absolute -bottom-0.5 px-1.5 rounded bg-slate-950/90 border border-amber-300 text-[9px] font-black text-amber-300 font-mono-num leading-tight">
          {formatInr(fishCash)}
        </span>
      )}
    </div>
  );
};

export const PragmaticBigBass3ReelerGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [anteBet, setAnteBet] = useState(false);
  const [grid, setGrid] = useState<Bass3Cell[][]>(() => [
    [{ sym: '10' }, { sym: 'TACKLE' }, { sym: 'ROD' }],
    [{ sym: 'Q' }, { sym: 'BOBBER' }, { sym: 'BOBBER' }],
    [{ sym: '10' }, { sym: 'A' }, { sym: 'A' }],
  ]);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const effectiveBet = anteBet ? Math.round(bet * 1.5 * 100) / 100 : bet;

  const runSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, effectiveBet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setStatusText('CASTING LINE...');

    const outcome = rollSpinCasinoOutcome(winRatio);
    const duration = turbo ? 260 : 620;
    timerRef.current = window.setTimeout(async () => {
      const loseSyms: Bass3Sym[] = ['10', 'J', 'Q', 'K', 'A', 'TACKLE', 'DRAGONFLY', 'ROD'];
      const nextGrid: Bass3Cell[][] = [
        [{ sym: loseSyms[0] }, { sym: loseSyms[1] }, { sym: loseSyms[2] }],
        [{ sym: loseSyms[3] }, { sym: loseSyms[4] }, { sym: loseSyms[5] }],
        [{ sym: loseSyms[6] }, { sym: loseSyms[7] }, { sym: loseSyms[0] }],
      ];

      const cells = new Set<string>();
      let rawWin = 0;

      if (outcome.isWin) {
        const line = BASS3_LINES[Math.floor(Math.random() * BASS3_LINES.length)];
        const pool: Bass3Sym[] =
          outcome.tier === 'five_x_plus'
            ? ['BOBBER', 'ROD', 'DRAGONFLY']
            : outcome.tier === 'two_x'
            ? ['FISH', 'TACKLE', 'A']
            : ['10', 'J', 'Q', 'K', 'A'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        for (const [r, c] of line) {
          nextGrid[r][c] =
            chosen === 'FISH'
              ? { sym: 'FISH', fishCash: Math.round(effectiveBet * 2 * 100) / 100 }
              : { sym: chosen };
          cells.add(`${r}-${c}`);
        }
        rawWin = effectiveBet * (BASS3_MULT[chosen] ?? 1);
        if (outcome.tier === 'five_x_plus') {
          nextGrid[1][1] = { sym: 'WILD' };
          cells.add('1-1');
        }
      }

      const totalWin = calibrateSpinWin(rawWin, effectiveBet, outcome);
      setGrid(nextGrid);
      setSpinNonce((n) => n + 1);
      setWinCells(totalWin > 0 ? cells : new Set());
      setSpinning(false);

      if (totalWin > 0) {
        if (!muted) playWinSfx(outcome.tier === 'five_x_plus');
        setLastWin(totalWin);
        const pw = await safePayout(gameId, gameName, effectiveBet, totalWin, `${gameName} win`);
        if (pw) onWalletUpdated(pw);
        setStatusText(
          outcome.tier === 'five_x_plus'
            ? `BIG CATCH! +${formatInr(totalWin)}`
            : `WIN ${formatInr(totalWin)}`
        );
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, effectiveBet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const t = window.setTimeout(() => runSpin(), turbo ? 400 : 900);
    return () => window.clearTimeout(t);
  }, [autoPlay, spinning, runSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <Bass3SymbolArt cell={{ sym: 'BOBBER' }} compact />, lines: [`3 - ${formatInr(bet * 100)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'ROD' }} compact />, lines: [`3 - ${formatInr(bet * 30)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'DRAGONFLY' }} compact />, lines: [`3 - ${formatInr(bet * 10)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'TACKLE' }} compact />, lines: [`3 - ${formatInr(bet * 5)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'FISH' }} compact />, lines: [`3 - ${formatInr(bet * 2)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'A' }} compact />, lines: [`3 - ${formatInr(bet * 1)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'K' }} compact />, lines: [`3 - ${formatInr(bet * 0.5)}`] },
      { symbol: <Bass3SymbolArt cell={{ sym: 'Q' }} compact />, lines: [`3 - ${formatInr(bet * 0.5)}`] },
    ],
    [bet]
  );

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
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#38bdf8] via-[#0369a1] to-[#082f49] select-none">
        {/* Sunny sky top band & ocean surface line */}
        <div className="pointer-events-none absolute top-0 inset-x-0 h-[76px] bg-gradient-to-b from-[#bae6fd] via-[#7dd3fc] to-[#0284c7]/40" />

        {/* TOP BIG BASS BONANZA 3 REELER LOGO */}
        <div className="relative z-10 flex flex-col items-center pt-1.5 px-3">
          <div className="text-center leading-none">
            <div className="text-lg leading-none">🐟</div>
            <div
              className="text-base font-black tracking-tight bg-gradient-to-b from-yellow-200 via-orange-400 to-red-600 bg-clip-text text-transparent"
              style={{ WebkitTextStroke: '0.7px #450a0a' }}
            >
              BIG BASS
            </div>
            <div className="text-[10px] font-black tracking-widest text-lime-300 drop-shadow uppercase">
              BONANZA 3 REELER
            </div>
          </div>
        </div>

        {/* CENTER 3×3 UNDERWATER REELS SEPARATED BY BUBBLE COLUMNS */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 py-1 min-h-0">
          <div className="relative w-full max-w-[356px] rounded-2xl bg-sky-950/35 border border-cyan-300/35 backdrop-blur-xs p-2 shadow-[0_14px_32px_rgba(0,0,0,0.45)]">
            <div className="grid grid-cols-[1fr_10px_1fr_10px_1fr] items-stretch">
              {[0, 1, 2].map((col) => (
                <React.Fragment key={col}>
                  <div className="flex flex-col gap-1 overflow-hidden">
                    {[0, 1, 2].map((row) => {
                      const cell = grid[row][col];
                      const isWin = winCells.has(`${row}-${col}`);
                      const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                      return (
                        <div
                          key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                          style={motion.style}
                          className={`h-[74px] sm:h-[80px] flex items-center justify-center rounded-xl ${motion.className} ${
                            isWin ? 'bg-cyan-300/40 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(34,211,238,0.55)]' : 'bg-sky-950/35 border border-cyan-200/10'
                          }`}
                        >
                          <Bass3SymbolArt cell={cell} />
                        </div>
                      );
                    })}
                  </div>
                  {col < 2 && (
                    <div className="flex flex-col items-center justify-around py-2 opacity-80">
                      {[0, 1, 2, 3, 4, 5, 6].map((b) => (
                        <span
                          key={b}
                          className="w-2 h-2 rounded-full border border-white/80 bg-cyan-200/45 shadow-[0_0_6px_rgba(103,232,249,0.6)]"
                        />
                      ))}
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
            <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
          </div>

          <div className="mt-1.5 text-center">
            <span className="px-3 py-0.5 rounded-full bg-black/45 border border-cyan-300/35 text-xs font-black tracking-wide uppercase text-amber-300">
              {statusText}
            </span>
          </div>
        </div>

        {/* BOTTOM FEATURE STRIP: ANTE | SPIN | LAST WIN */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1">
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setAnteBet((a) => !a);
            }}
            className="w-[88px] rounded-lg bg-sky-900/80 border border-sky-300/75 px-1.5 py-1.5 text-center active:scale-95 disabled:opacity-45 transition"
          >
            <div className="text-[8px] font-black text-sky-200 leading-none">ANTE BET</div>
            <div className="text-[10px] font-black text-white font-mono-num leading-tight">
              {formatInr(bet * 1.5)}
            </div>
            <div
              className={`mt-0.5 inline-block px-1.5 py-0.5 rounded text-[8px] font-black ${
                anteBet ? 'bg-emerald-400 text-slate-950' : 'bg-black/55 text-white'
              }`}
            >
              {anteBet ? 'ON' : 'OFF'}
            </div>
          </button>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => runSpin()}
            onChangeBet={setBet}
            centerBadge={<GorillaCrownBadge />}
            disabledBetChange={spinning}
          />

          <div className="w-[88px] rounded-lg bg-slate-950/75 border border-cyan-300/60 px-1.5 py-2 text-center">
            <div className="text-[8px] font-black text-cyan-200 leading-none uppercase">LAST WIN</div>
            <div className="text-[11px] font-black text-amber-300 font-mono-num leading-tight mt-0.5">
              {formatInr(lastWin)}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={effectiveBet}
            studioLabel="REEL KINGDOM • BIG BASS BONANZA 3 REELER"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay from left to right on 5 adjacent paylines across the 3×3 reels."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <Bass3SymbolArt cell={{ sym: 'WILD' }} compact />,
              text: 'Fisherman WILD substitutes for regular symbols and awards rare high-multiplier Big Catch payouts!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};

// ============================================================================
// 8. GREEDY FORTUNE PIG (Pragmatic Play — Exact Screenshots 113806 & 113809)
// ============================================================================
type GreedyPigSym =
  | 'BONUS'
  | 'WILD'
  | 'MONEY_BAG'
  | 'POT'
  | 'COINS'
  | 'FROG'
  | 'SCROLL'
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | '10';

interface GreedyPigCell {
  sym: GreedyPigSym;
  bagCash?: number;
}

// Exact paytable multipliers from screenshot 113809 (bet 0.50 -> multiply by 2)
function getGreedyPigLineMult(sym: GreedyPigSym, count: number): number {
  if (count < 3) return 0;
  const idx = count >= 5 ? 2 : count === 4 ? 1 : 0;
  const table: Partial<Record<GreedyPigSym, [number, number, number]>> = {
    POT: [2, 6, 20],
    COINS: [1, 4, 8],
    FROG: [1, 3, 6],
    SCROLL: [0.8, 2, 4],
    A: [0.6, 1, 3],
    K: [0.6, 0.8, 3],
    Q: [0.4, 0.6, 2],
    J: [0.4, 0.6, 2],
    '10': [0.2, 0.4, 1],
  };
  return table[sym]?.[idx] ?? 0;
}

const GREEDY_PIG_POOL: GreedyPigSym[] = [
  '10', '10', '10', '10', 'J', 'J', 'J', 'J', 'Q', 'Q', 'Q', 'Q',
  'K', 'K', 'K', 'A', 'A', 'A',
  'SCROLL', 'SCROLL', 'FROG', 'FROG', 'COINS', 'COINS', 'POT', 'MONEY_BAG', 'MONEY_BAG',
];

const BAG_CASH_MULTS = [1, 2, 4, 8, 10, 20, 40];

const GreedyPigSymbolArt: React.FC<{ cell: GreedyPigCell; compact?: boolean }> = ({ cell, compact = false }) => {
  const { sym, bagCash } = cell;
  const sz = compact ? 'scale-75' : '';
  if (sym === 'A' || sym === 'K' || sym === 'Q' || sym === 'J' || sym === '10') {
    const pal: Record<'A' | 'K' | 'Q' | 'J' | '10', { fill: string; stroke: string }> = {
      A: { fill: 'from-red-400 via-red-600 to-rose-900', stroke: '#fde047' },
      K: { fill: 'from-emerald-300 via-green-600 to-emerald-950', stroke: '#fde047' },
      Q: { fill: 'from-fuchsia-400 via-purple-600 to-purple-950', stroke: '#fde047' },
      J: { fill: 'from-sky-300 via-blue-600 to-indigo-950', stroke: '#fde047' },
      '10': { fill: 'from-yellow-200 via-amber-400 to-amber-700', stroke: '#78350f' },
    };
    const p = pal[sym];
    return (
      <div className={`flex items-center justify-center select-none ${sz}`}>
        <span
          className={`bg-gradient-to-b ${p.fill} bg-clip-text text-transparent font-black ${
            sym === '10' ? 'text-[27px]' : 'text-[34px]'
          } leading-none`}
          style={{ WebkitTextStroke: `1.5px ${p.stroke}`, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.75))' }}
        >
          {sym}
        </span>
      </div>
    );
  }
  if (sym === 'WILD') {
    return (
      <div className={`relative w-12 h-14 rounded-lg bg-gradient-to-b from-amber-300 via-yellow-500 to-amber-700 border-2 border-yellow-100 shadow-[0_0_14px_rgba(250,204,21,0.75)] flex flex-col items-center justify-center ${sz}`}>
        <span className="text-2xl leading-none">🐷</span>
        <span className="text-[9px] font-black text-red-700 bg-yellow-100 px-1 rounded leading-tight">
          WILD
        </span>
      </div>
    );
  }
  if (sym === 'BONUS') {
    return (
      <div className={`relative w-12 h-12 rounded-lg bg-gradient-to-b from-amber-400 via-yellow-500 to-amber-800 border-2 border-yellow-200 shadow-[0_0_12px_rgba(250,204,21,0.65)] flex flex-col items-center justify-center ${sz}`}>
        <span className="text-2xl leading-none">🐖</span>
        <span className="text-[8px] font-black text-amber-100 bg-red-800/95 px-1 rounded leading-tight">
          BONUS
        </span>
      </div>
    );
  }
  if (sym === 'MONEY_BAG') {
    return (
      <div className={`relative flex flex-col items-center justify-center rounded-lg border border-amber-400/80 bg-red-950/60 p-0.5 ${sz}`}>
        <svg viewBox="0 0 52 44" className="w-11 h-9">
          <ellipse cx="26" cy="28" rx="18" ry="13" fill="#dc2626" stroke="#facc15" strokeWidth="1.8" />
          <circle cx="20" cy="14" r="5" fill="#facc15" stroke="#92400e" />
          <circle cx="27" cy="12" r="5.5" fill="#fde047" stroke="#92400e" />
          <circle cx="33" cy="14" r="5" fill="#f59e0b" stroke="#92400e" />
          <path d="M18 19 H34" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        {bagCash !== undefined && (
          <span className="px-1 rounded bg-emerald-950 border border-amber-300 text-[9px] font-black text-amber-300 font-mono-num leading-tight">
            {formatInr(bagCash)}
          </span>
        )}
      </div>
    );
  }
  if (sym === 'POT') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${sz}`}>
        <ellipse cx="28" cy="34" rx="19" ry="14" fill="#ca8a04" stroke="#fef08a" strokeWidth="2" />
        <ellipse cx="28" cy="20" rx="15" ry="6" fill="#facc15" stroke="#78350f" strokeWidth="1.8" />
        <circle cx="23" cy="19" r="3.5" fill="#fef08a" />
        <circle cx="29" cy="18" r="4" fill="#fde047" />
        <circle cx="34" cy="19" r="3.5" fill="#f59e0b" />
      </svg>
    );
  }
  if (sym === 'COINS') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${sz}`}>
        <circle cx="22" cy="34" r="12" fill="#facc15" stroke="#dc2626" strokeWidth="2.2" />
        <circle cx="35" cy="34" r="12" fill="#facc15" stroke="#dc2626" strokeWidth="2.2" />
        <circle cx="28" cy="21" r="12" fill="#fde047" stroke="#dc2626" strokeWidth="2.2" />
        <rect x="24" y="17" width="8" height="8" fill="#dc2626" />
      </svg>
    );
  }
  if (sym === 'FROG') {
    return (
      <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${sz}`}>
        <ellipse cx="28" cy="35" rx="17" ry="13" fill="#eab308" stroke="#713f12" strokeWidth="2" />
        <circle cx="21" cy="22" r="5" fill="#fde047" stroke="#713f12" strokeWidth="1.5" />
        <circle cx="35" cy="22" r="5" fill="#fde047" stroke="#713f12" strokeWidth="1.5" />
        <circle cx="21" cy="22" r="2" fill="#dc2626" />
        <circle cx="35" cy="22" r="2" fill="#dc2626" />
      </svg>
    );
  }
  // SCROLL
  return (
    <svg viewBox="0 0 56 56" className={`w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${sz}`}>
      <rect x="12" y="14" width="32" height="28" rx="4" fill="#fef3c7" stroke="#dc2626" strokeWidth="2.2" />
      <rect x="10" y="11" width="36" height="5" rx="2" fill="#dc2626" stroke="#facc15" strokeWidth="1.2" />
      <rect x="10" y="40" width="36" height="5" rx="2" fill="#dc2626" stroke="#facc15" strokeWidth="1.2" />
      <path d="M23 23 H33 M28 20 V35" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

export const PragmaticGreedyFortunePigGame: React.FC<PragmaticGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState(5);
  const [anteBet, setAnteBet] = useState(false);
  const [grid, setGrid] = useState<GreedyPigCell[][]>(() => [
    [{ sym: 'POT' }, { sym: '10' }, { sym: 'MONEY_BAG', bagCash: 10 }, { sym: 'A' }, { sym: '10' }],
    [{ sym: 'SCROLL' }, { sym: 'J' }, { sym: 'Q' }, { sym: 'FROG' }, { sym: 'J' }],
    [{ sym: 'A' }, { sym: '10' }, { sym: 'COINS' }, { sym: 'A' }, { sym: 'MONEY_BAG', bagCash: 5 }],
  ]);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('PLACE YOUR BETS!');
  const [spinNonce, setSpinNonce] = useState(0);

  const [autoPlay, setAutoPlay] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [betOpen, setBetOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const effectiveBet = anteBet ? Math.round(bet * 1.5 * 100) / 100 : bet;

  const runSpin = useCallback(async () => {
    if (spinning) return;
    const w = await safeWager(gameId, gameName, effectiveBet);
    if (!w) {
      setAutoPlay(false);
      setStatusText('INSUFFICIENT BALANCE');
      return;
    }
    onWalletUpdated(w);

    if (!muted) casinoAudio.playButtonClick();
    setSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    setStatusText('SPINNING FORTUNE...');

    const outcome = rollSpinCasinoOutcome(winRatio);
    const duration = turbo ? 260 : 620;
    timerRef.current = window.setTimeout(async () => {
      const loseSyms: GreedyPigSym[] = ['10', 'J', 'Q', 'K', 'A', 'SCROLL', 'FROG', 'COINS'];
      const nextGrid: GreedyPigCell[][] = Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 5 }, (_, c) => ({
          sym: loseSyms[(r * 3 + c * 2) % loseSyms.length],
        }))
      );

      const cells = new Set<string>();
      let rawWin = 0;

      if (outcome.isWin) {
        const line = BOXING_LINES[Math.floor(Math.random() * BOXING_LINES.length)];
        const pool: GreedyPigSym[] =
          outcome.tier === 'five_x_plus'
            ? ['POT', 'COINS', 'FROG']
            : outcome.tier === 'two_x'
            ? ['SCROLL', 'A', 'K']
            : ['10', 'J', 'Q', 'K', 'A'];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const len = outcome.tier === 'five_x_plus' ? 4 : 3;
        for (let i = 0; i < len; i++) {
          const [r, c] = line[i];
          nextGrid[r][c] = { sym: chosen };
          cells.add(`${r}-${c}`);
        }
        rawWin = effectiveBet * Math.max(0.5, getGreedyPigLineMult(chosen, len));

        if (outcome.tier === 'five_x_plus') {
          // Expanding Greedy Pig Wild + instant Money Bag collect (zero free respins)
          nextGrid[0][2] = { sym: 'WILD' };
          nextGrid[1][2] = { sym: 'WILD' };
          nextGrid[2][2] = { sym: 'WILD' };
          nextGrid[0][4] = { sym: 'MONEY_BAG', bagCash: Math.round(effectiveBet * outcome.targetMult * 100) / 100 };
          cells.add('0-2');
          cells.add('1-2');
          cells.add('2-2');
          cells.add('0-4');
          rawWin += effectiveBet * outcome.targetMult;
        }
      }

      const totalWin = calibrateSpinWin(rawWin, effectiveBet, outcome);
      setGrid(nextGrid);
      setSpinNonce((n) => n + 1);
      setWinCells(totalWin > 0 ? cells : new Set());
      setSpinning(false);

      if (totalWin > 0) {
        if (!muted) playWinSfx(outcome.tier === 'five_x_plus');
        setLastWin(totalWin);
        const pw = await safePayout(gameId, gameName, effectiveBet, totalWin, `${gameName} win`);
        if (pw) onWalletUpdated(pw);
        setStatusText(
          outcome.tier === 'five_x_plus'
            ? `PIG FORTUNE COLLECT! +${formatInr(totalWin)}`
            : `WIN ${formatInr(totalWin)}`
        );
      } else {
        setStatusText('PLACE YOUR BETS!');
      }
    }, duration);
  }, [spinning, effectiveBet, gameId, gameName, onWalletUpdated, muted, turbo, winRatio]);

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const t = window.setTimeout(() => runSpin(), turbo ? 400 : 900);
    return () => window.clearTimeout(t);
  }, [autoPlay, spinning, runSpin, turbo]);

  const rulesPaytable = useMemo(
    () => [
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'POT' }} compact />, lines: [`5 - ${formatInr(bet * 20)}`, `3 - ${formatInr(bet * 2)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'COINS' }} compact />, lines: [`5 - ${formatInr(bet * 8)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'FROG' }} compact />, lines: [`5 - ${formatInr(bet * 6)}`, `3 - ${formatInr(bet * 1)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'SCROLL' }} compact />, lines: [`5 - ${formatInr(bet * 4)}`, `3 - ${formatInr(bet * 0.8)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'A' }} compact />, lines: [`5 - ${formatInr(bet * 3)}`, `3 - ${formatInr(bet * 0.6)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'K' }} compact />, lines: [`5 - ${formatInr(bet * 3)}`, `3 - ${formatInr(bet * 0.6)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: 'Q' }} compact />, lines: [`5 - ${formatInr(bet * 2)}`, `3 - ${formatInr(bet * 0.4)}`] },
      { symbol: <GreedyPigSymbolArt cell={{ sym: '10' }} compact />, lines: [`5 - ${formatInr(bet * 1)}`, `3 - ${formatInr(bet * 0.2)}`] },
    ],
    [bet]
  );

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
      <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-gradient-to-b from-[#c7d2fe] via-[#fbcfe8] to-[#b48a78] select-none">
        {/* TOP LOGO: GREEDY FORTUNE PIG + RED PAGODA ROOF EAVES */}
        <div className="relative z-10 flex flex-col items-center pt-1.5 px-2">
          <div className="px-4 py-1 rounded-xl bg-gradient-to-b from-emerald-900 to-teal-950 border-2 border-amber-300 shadow-lg text-center leading-none">
            <div className="text-xs font-black tracking-wide text-lime-300">GREEDY</div>
            <div className="text-sm font-black tracking-tight bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent">
              FORTUNE PIG
            </div>
          </div>

          {/* Red ceramic tiled Chinese roof bar */}
          <div
            className="mt-1.5 w-full max-w-[384px] h-4 rounded-t-lg border-t-2 border-amber-400 shadow"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, #b91c1c 0px, #dc2626 10px, #7f1d1d 12px, #f59e0b 14px)',
            }}
          />
        </div>

        {/* CENTER 5×3 DEEP FOREST-GREEN CHINESE PALACE REEL FRAME */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 min-h-0">
          <div className="relative w-full max-w-[384px] rounded-b-2xl overflow-hidden border-x-2 border-b-[3px] border-amber-300 bg-gradient-to-b from-[#0a2910] via-[#13421a] to-[#071c0b] shadow-[0_14px_34px_rgba(0,0,0,0.68)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/12 to-transparent z-10" />
            <div className="relative grid grid-cols-5 divide-x divide-amber-400/25 p-1 overflow-hidden">
              {[0, 1, 2, 3, 4].map((col) => (
                <div key={col} className="flex flex-col gap-0.5 overflow-hidden">
                  {[0, 1, 2].map((row) => {
                    const cell = grid[row][col];
                    const isWin = winCells.has(`${row}-${col}`);
                    const motion = getPpCellMotion(spinning, isWin, col, row, spinNonce);
                    return (
                      <div
                        key={spinning ? `spin-${row}` : `settle-${row}-${spinNonce}`}
                        style={motion.style}
                        className={`h-[64px] sm:h-[70px] flex items-center justify-center rounded-md ${motion.className} ${
                          isWin ? 'bg-amber-300/40 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.55)]' : ''
                        }`}
                      >
                        <GreedyPigSymbolArt cell={cell} />
                      </div>
                    );
                  })}
                </div>
              ))}
              <PragmaticWinBanner amount={lastWin} bet={effectiveBet} visible={!spinning && lastWin > 0} />
            </div>

            {/* Dark wood status bar */}
            <div className="bg-gradient-to-b from-[#4a1414] to-[#2e0b0b] border-t-2 border-amber-400/80 py-1 px-3 text-center">
              <span className={`text-xs font-black tracking-wide uppercase ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>
                {statusText}
              </span>
            </div>
          </div>
        </div>

        {/* BOTTOM HANGING RED SCROLLS + SPIN CLUSTER */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-1">
          {/* Left Red Hanging Scroll: Ante Bet 1.5x */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              casinoAudio.playButtonClick();
              setAnteBet((a) => !a);
            }}
            className="w-[92px] rounded-md bg-gradient-to-b from-red-600 via-red-700 to-red-900 border-y-[4px] border-x border-amber-300 px-1.5 py-1.5 text-center shadow-lg active:scale-95 disabled:opacity-45 transition"
          >
            <div className="text-[9px] font-black text-yellow-200 leading-none">BET {formatInr(bet * 1.5)}</div>
            <div className="text-[7px] font-bold text-amber-100 uppercase leading-tight mt-0.5">ANTE BOOST</div>
            <div
              className={`mt-1 inline-block px-2 py-0.5 rounded-full text-[8px] font-black ${
                anteBet ? 'bg-lime-400 text-slate-950' : 'bg-amber-950 text-amber-200'
              }`}
            >
              {anteBet ? 'ON' : 'OFF'}
            </div>
          </button>

          <PragmaticSpinCluster
            spinning={spinning}
            bet={bet}
            onSpin={() => runSpin()}
            onChangeBet={setBet}
            disabledBetChange={spinning}
          />

          {/* Right Red Hanging Scroll: Last Win */}
          <div className="w-[92px] rounded-md bg-gradient-to-b from-red-700 via-red-800 to-red-950 border-y-[4px] border-x border-amber-300 px-1.5 py-2 text-center shadow-lg">
            <div className="text-[8px] font-black text-yellow-200 leading-tight uppercase">LAST WIN</div>
            <div className="text-[11px] font-black text-amber-200 font-mono-num leading-tight mt-0.5">
              {formatInr(lastWin)}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="relative z-10">
          <PragmaticBottomFooter
            credit={getPlayable(wallet)}
            bet={effectiveBet}
            studioLabel="PRAGMATIC PLAY • GREEDY FORTUNE PIG"
            autoPlay={autoPlay}
            turbo={turbo}
            muted={muted}
            disabled={spinning}
            onOpenRules={() => setRulesOpen(true)}
            onToggleAuto={() => setAutoPlay((a) => !a)}
            onToggleTurbo={() => setTurbo((t) => !t)}
            onOpenBet={() => setBetOpen(true)}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        <PragmaticRulesModal
          open={rulesOpen}
          onClose={() => setRulesOpen(false)}
          subtitle="All symbols pay from left to right on 10 adjacent paylines starting from the leftmost reel."
          columns={4}
          paytable={rulesPaytable}
          specials={[
            {
              symbol: <GreedyPigSymbolArt cell={{ sym: 'WILD' }} compact />,
              text: 'Expanding Greedy Pig WILD fills the reel and collects Red Money Bag cash prizes on rare big hits!',
            },
          ]}
        />
        <PragmaticBetSheet open={betOpen} bet={bet} onSelectBet={setBet} onClose={() => setBetOpen(false)} />
      </div>
    </ArcadeShell>
  );
};
