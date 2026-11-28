import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Coins,
  Info,
  Play,
  RotateCw,
  Settings,
  Sparkles,
  Square,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { BetAmountControl, clampBet } from './BetAmountControl';
import { SmoothWinNumber } from './SmoothSlotReel';

export type SuperAceVariant = 'sa1' | 'sa2' | 'deluxe';

interface JiliSuperAceCabinetProps extends ArcadeGameCommonProps {
  variant: SuperAceVariant;
}

type CardRank = 'A' | 'K' | 'Q' | 'J' | 'SPADE' | 'HEART' | 'DIAMOND' | 'CLUB' | 'JOKER';

interface CardCell {
  id: number;
  rank: CardRank;
  isGolden: boolean;
  justFlippedWild?: boolean;
}

const RANKS: CardRank[] = ['A', 'K', 'Q', 'J', 'SPADE', 'HEART', 'DIAMOND', 'CLUB'];
const CARD_PAY: Record<CardRank, number> = {
  JOKER: 2.5,
  A: 1.8,
  K: 1.4,
  Q: 1.1,
  J: 0.9,
  SPADE: 0.65,
  HEART: 0.55,
  DIAMOND: 0.45,
  CLUB: 0.4,
};
const QUICK_BETS = [1, 3, 5, 10, 20, 50, 100, 500, 1000, 5000];

let cardUidCounter = 1;

function makeInitialBoard(variant: SuperAceVariant): CardCell[][] {
  // Exact visual opening showcase matching Screenshots 3, 5, 6!
  const cols: CardRank[] = ['A', 'K', 'Q', 'J', 'SPADE'];
  return Array.from({ length: 4 }, (_, r) =>
    cols.map((rank, c) => ({
      id: cardUidCounter++,
      rank,
      isGolden:
        variant === 'sa2'
          ? c === 1 || c === 3
          : variant === 'deluxe'
          ? (c === 1 && (r === 0 || r === 2)) || (c === 2 && (r === 1 || r === 3)) || (c === 3 && (r === 0 || r === 2))
          : c === 1 && r === 0,
    }))
  );
}

// High-Craft Illustrated Playing Card Component (Exact Super Ace Art Style)
const PlayingCardTile: React.FC<{
  cell: CardCell;
  isWin: boolean;
}> = ({ cell, isWin }) => {
  const { rank, isGolden } = cell;

  const cardBg =
    rank === 'JOKER'
      ? 'linear-gradient(180deg, #fef08a 0%, #f59e0b 45%, #b91c1c 100%)'
      : isGolden
      ? 'linear-gradient(180deg, #fef9c3 0%, #facc15 45%, #ca8a04 100%)'
      : 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 65%, #cbd5e1 100%)';

  const borderCls =
    rank === 'JOKER'
      ? 'border-yellow-200 ring-2 ring-amber-400'
      : isGolden
      ? 'border-amber-400 ring-1 ring-yellow-200 shadow-[0_0_10px_rgba(250,204,21,0.5)]'
      : 'border-slate-300/90';

  return (
    <div
      className={`relative w-full h-full rounded-[7px] border-2 ${borderCls} overflow-hidden flex flex-col items-center justify-center select-none shadow-[0_3px_8px_rgba(0,0,0,0.65)] transition-transform duration-200 will-change-transform ${
        isWin
          ? 'ring-2 ring-yellow-300 shadow-[0_0_20px_rgba(250,204,21,0.98)] scale-[1.04] animate-symbol-win'
          : ''
      }`}
      style={{ background: cardBg }}
    >
      {/* Subtle diagonal foil gloss sweep on Golden & Wild Joker cards */}
      {(isGolden || rank === 'JOKER') && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -inset-y-2 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-metallic-sheen" />
        </div>
      )}

      {/* Top-left rank corner */}
      {(rank === 'A' || rank === 'K' || rank === 'Q' || rank === 'J') && (
        <span
          className={`absolute top-0.5 left-1 text-[11px] sm:text-xs font-black leading-none ${
            rank === 'Q' ? 'text-red-700' : 'text-slate-900'
          }`}
          style={{ fontFamily: 'Georgia, serif' }}
        >
          {rank}
        </span>
      )}

      {/* Golden card corner sheen triangles */}
      {isGolden && (
        <span className="absolute top-0 right-0 w-2.5 h-2.5 bg-amber-600/70 [clip-path:polygon(100%_0,0_0,100%_100%)]" />
      )}

      {/* Card Center Artwork */}
      {rank === 'JOKER' && (
        <div className="flex flex-col items-center justify-center">
          <svg viewBox="0 0 60 60" className="w-10 h-10 drop-shadow">
            <path d="M10 34 L16 14 L30 24 L44 14 L50 34 Z" fill="#fef08a" stroke="#7c2d12" strokeWidth="2.5" />
            <circle cx="16" cy="12" r="4" fill="#ef4444" />
            <circle cx="30" cy="10" r="4.5" fill="#22c55e" />
            <circle cx="44" cy="12" r="4" fill="#3b82f6" />
            <rect x="12" y="34" width="36" height="8" rx="3" fill="#b91c1c" stroke="#fef08a" strokeWidth="1.5" />
          </svg>
          <span className="px-1.5 py-[0.5px] rounded bg-red-900 border border-yellow-200 text-[8px] font-black tracking-wider text-yellow-200">
            WILD
          </span>
        </div>
      )}

      {rank === 'A' && (
        <svg viewBox="0 0 64 72" className="w-11 h-12 sm:w-12 sm:h-14 mt-1 drop-shadow">
          <path
            d="M32 6 C18 22 8 32 8 44 C8 53 15 58 23 56 C27 55 29 52 30 50 L24 64 H40 L34 50 C35 52 37 55 41 56 C49 58 56 53 56 44 C56 32 46 22 32 6 Z"
            fill="#0f172a"
            stroke="#eab308"
            strokeWidth="3"
          />
          <text
            x="32"
            y="43"
            textAnchor="middle"
            fill="#fde047"
            fontSize="11"
            fontWeight="900"
            fontFamily="Georgia, serif"
          >
            ACE
          </text>
        </svg>
      )}

      {rank === 'K' && (
        <svg viewBox="0 0 64 74" className="w-12 h-14 mt-1">
          {/* Crown */}
          <path d="M16 24 L20 10 L32 18 L44 10 L48 24 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
          {/* Face + Beard */}
          <ellipse cx="32" cy="40" rx="14" ry="15" fill="#fef3c7" stroke="#78350f" strokeWidth="1.8" />
          <path d="M18 42 Q32 60 46 42 Q44 57 32 58 Q20 57 18 42 Z" fill="#f8fafc" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="27" cy="36" r="1.8" fill="#1e293b" />
          <circle cx="37" cy="36" r="1.8" fill="#1e293b" />
          {/* Royal blue shoulders */}
          <path d="M10 72 Q14 56 32 56 Q50 56 54 72 Z" fill="#1d4ed8" stroke="#f59e0b" strokeWidth="2" />
        </svg>
      )}

      {rank === 'Q' && (
        <svg viewBox="0 0 64 74" className="w-12 h-14 mt-1">
          {/* Crimson Velvet Headdress & Tiara */}
          <path d="M16 26 L18 14 Q32 8 46 14 L48 26 Z" fill="#991b1b" stroke="#fef08a" strokeWidth="1.8" />
          <ellipse cx="32" cy="40" rx="13" ry="15" fill="#fff7ed" stroke="#450a0a" strokeWidth="1.6" />
          <circle cx="27" cy="37" r="1.8" fill="#1e293b" />
          <circle cx="37" cy="37" r="1.8" fill="#1e293b" />
          <path d="M29 45 Q32 48 35 45" stroke="#dc2626" strokeWidth="1.8" fill="none" />
          <path d="M10 72 Q15 55 32 55 Q49 55 54 72 Z" fill="#dc2626" stroke="#fde047" strokeWidth="2" />
        </svg>
      )}

      {rank === 'J' && (
        <svg viewBox="0 0 64 74" className="w-12 h-14 mt-1">
          {/* Blue Beret */}
          <path d="M16 22 Q32 10 48 22 L46 28 H18 Z" fill="#1e3a8a" stroke="#fde047" strokeWidth="1.8" />
          <ellipse cx="32" cy="40" rx="13" ry="14" fill="#ffedd5" stroke="#1e293b" strokeWidth="1.6" />
          <circle cx="26" cy="37" r="1.8" fill="#1e293b" />
          <path d="M40 28 Q47 38 42 50" stroke="#ca8a04" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M12 72 Q16 56 32 56 Q48 56 52 72 Z" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="2" />
        </svg>
      )}

      {rank === 'SPADE' && (
        <svg viewBox="0 0 60 64" className="w-9 h-10 drop-shadow">
          <path
            d="M30 8 C17 22 9 31 9 41 C9 49 16 53 23 51 C26 50 28 48 29 46 L23 58 H37 L31 46 C32 48 34 50 37 51 C44 53 51 49 51 41 C51 31 43 22 30 8 Z"
            fill="#0f172a"
          />
        </svg>
      )}

      {rank === 'HEART' && (
        <svg viewBox="0 0 60 60" className="w-9 h-9 drop-shadow">
          <path
            d="M30 52 C14 40 8 31 8 21 C8 13 14 8 21 8 C26 8 29 11 30 15 C31 11 34 8 39 8 C46 8 52 13 52 21 C52 31 46 40 30 52 Z"
            fill="#dc2626"
          />
        </svg>
      )}

      {rank === 'DIAMOND' && (
        <svg viewBox="0 0 60 60" className="w-9 h-9 drop-shadow">
          <polygon points="30,6 52,30 30,54 8,30" fill="#e11d48" />
        </svg>
      )}

      {rank === 'CLUB' && (
        <svg viewBox="0 0 60 64" className="w-9 h-10 drop-shadow">
          <circle cx="30" cy="20" r="11" fill="#0f172a" />
          <circle cx="19" cy="36" r="11" fill="#0f172a" />
          <circle cx="41" cy="36" r="11" fill="#0f172a" />
          <path d="M26 42 L22 57 H38 L34 42 Z" fill="#0f172a" />
        </svg>
      )}
    </div>
  );
};

export const JiliSuperAceCabinet: React.FC<JiliSuperAceCabinetProps> = ({
  gameId,
  gameName,
  variant,
  wallet,
  onlinePlayers,
  winRatio = 45,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const multSteps = useMemo(
    () => (variant === 'deluxe' ? [1, 2, 3, 5, 10] : [1, 2, 3, 5]),
    [variant]
  );

  const [bet, setBet] = useState<number>(3);
  const [board, setBoard] = useState<CardCell[][]>(() => makeInitialBoard(variant));
  const [comboIdx, setComboIdx] = useState<number>(0);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [bannerText, setBannerText] = useState('');
  const [autoSpin, setAutoSpin] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [showBetModal, setShowBetModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
  const autoSpinRef = useRef(false);
  const betRef = useRef(bet);
  const turboRef = useRef(turbo);

  betRef.current = bet;
  turboRef.current = turbo;
  autoSpinRef.current = autoSpin;

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const playableBalance = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  // Evaluate 1024 Ways (left-to-right across reels 0,1,2... for any matching rank or JOKER)
  const evaluateWays = useCallback((b: CardCell[][], wager: number, mult: number) => {
    const winningKeys = new Set<string>();
    let totalPay = 0;

    for (const rank of RANKS) {
      let colCount = 0;
      let ways = 1;
      const matchedCoords: string[] = [];

      for (let c = 0; c < 5; c++) {
        const hits: number[] = [];
        for (let r = 0; r < 4; r++) {
          if (b[r][c].rank === rank || b[r][c].rank === 'JOKER') {
            hits.push(r);
          }
        }
        if (hits.length === 0) break;
        colCount++;
        ways *= hits.length;
        hits.forEach((r) => matchedCoords.push(`${r}-${c}`));
      }

      if (colCount >= 3) {
        const colBoost = colCount === 5 ? 3.2 : colCount === 4 ? 1.8 : 1;
        const pay = (wager / 4) * CARD_PAY[rank] * Math.min(ways, 6) * colBoost * mult;
        totalPay += pay;
        matchedCoords.forEach((k) => winningKeys.add(k));
      }
    }

    return {
      winAmt: Math.round(totalPay * 100) / 100,
      winningKeys,
    };
  }, []);

  const makeRandomBoard = useCallback(
    (forceWin: boolean): CardCell[][] => {
      const goldenChance = variant === 'sa2' ? 0.34 : variant === 'deluxe' ? 0.28 : 0.2;
      const b: CardCell[][] = Array.from({ length: 4 }, () =>
        Array.from({ length: 5 }, (_, c) => ({
          id: cardUidCounter++,
          rank: RANKS[Math.floor(Math.random() * RANKS.length)],
          isGolden: c >= 1 && c <= 3 && Math.random() < goldenChance,
        }))
      );

      // In Super Ace 2 Stack, occasionally stack an entire golden column!
      if (variant === 'sa2' && Math.random() < 0.45) {
        const stackCol = 1 + Math.floor(Math.random() * 3);
        const stackRank = RANKS[Math.floor(Math.random() * 4)];
        for (let r = 0; r < 4; r++) {
          b[r][stackCol] = { id: cardUidCounter++, rank: stackRank, isGolden: true };
        }
      }

      if (forceWin) {
        const pickRank = RANKS[Math.floor(Math.random() * RANKS.length)];
        const colsToMatch = Math.random() < 0.25 ? 4 : 3;
        for (let c = 0; c < colsToMatch; c++) {
          const row = Math.floor(Math.random() * 4);
          b[row][c] = {
            id: cardUidCounter++,
            rank: pickRank,
            isGolden: c >= 1 && c <= 3 && Math.random() < 0.55,
          };
        }
      } else {
        // Ensure zero accidental 3-reel match
        const safeLeft: CardRank[] = ['A', 'K', 'Q', 'J'];
        const safeMid: CardRank[] = ['SPADE', 'HEART', 'DIAMOND', 'CLUB'];
        for (let r = 0; r < 4; r++) {
          b[r][0] = { id: cardUidCounter++, rank: safeLeft[r], isGolden: false };
          b[r][1] = { id: cardUidCounter++, rank: safeMid[r], isGolden: false };
        }
      }
      return b;
    },
    [variant]
  );

  // Cascade drop: golden winning cells transform into WILD JOKER; regular winning cells shatter & drop new cards
  const applyCascade = useCallback(
    (prev: CardCell[][], winKeys: Set<string>): CardCell[][] => {
      const next: CardCell[][] = Array.from({ length: 4 }, () => new Array<CardCell>(5));

      for (let c = 0; c < 5; c++) {
        const survivors: CardCell[] = [];
        for (let r = 3; r >= 0; r--) {
          const key = `${r}-${c}`;
          if (winKeys.has(key)) {
            if (prev[r][c].isGolden && prev[r][c].rank !== 'JOKER') {
              // Golden Card flips into Wild Joker with 3D card turn!
              survivors.push({
                id: cardUidCounter++,
                rank: 'JOKER',
                isGolden: false,
                justFlippedWild: true,
              });
            }
          } else {
            survivors.push(
              prev[r][c].justFlippedWild
                ? { ...prev[r][c], justFlippedWild: false }
                : prev[r][c]
            );
          }
        }
        while (survivors.length < 4) {
          survivors.push({
            id: cardUidCounter++,
            rank: RANKS[Math.floor(Math.random() * RANKS.length)],
            isGolden: c >= 1 && c <= 3 && Math.random() < 0.18,
          });
        }
        for (let r = 3; r >= 0; r--) {
          next[r][c] = survivors[3 - r];
        }
      }
      return next;
    },
    []
  );

  const runSpinRef = useRef<() => void>(() => {});

  const runSpin = useCallback(async () => {
    if (spinningRef.current) return;
    casinoAudio.unlock();
    const wager = betRef.current;

    if (playableBalance < wager) {
      setAutoSpin(false);
      setErrorMsg('Insufficient balance. Tap Add to deposit.');
      casinoAudio.playLossThud();
      return;
    }

    setErrorMsg(null);
    setBannerText('');
    setLastWin(0);
    setWinCells(new Set());
    setComboIdx(0);
    spinningRef.current = true;
    setIsSpinning(true);
    casinoAudio.playCardWhoosh();

    try {
      const afterWager = await arcadeWager(gameId, gameName, wager);
      if (!mountedRef.current) return;
      onWalletUpdated(afterWager);
    } catch (err) {
      spinningRef.current = false;
      setIsSpinning(false);
      setAutoSpin(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet');
      return;
    }

    const rolled = rollSpinCasinoOutcome(winRatio);
    const initialBoard = makeRandomBoard(rolled.isWin);
    const maxSteps =
      rolled.tier === 'five_x_plus' ? 3 : rolled.tier === 'two_x' ? 2 : rolled.isWin ? 1 : 0;
    const fast = turboRef.current;

    schedule(() => {
      setBoard(initialBoard);
      casinoAudio.playCardSnap();

      let currentBoard = initialBoard;
      let step = 0;
      let rawCumulative = 0;

      const runCascadeStep = () => {
        const activeMult = multSteps[Math.min(step, multSteps.length - 1)];
        const evalRes = evaluateWays(currentBoard, wager, activeMult);

        if (rolled.isWin && evalRes.winAmt > 0 && step < maxSteps) {
          rawCumulative = Math.round((rawCumulative + evalRes.winAmt) * 100) / 100;
          const displayWin = calibrateSpinWin(rawCumulative, wager, rolled);
          setComboIdx(Math.min(step, multSteps.length - 1));
          setWinCells(evalRes.winningKeys);
          setLastWin(displayWin);
          setBannerText(`COMBO ×${activeMult} • ${formatINR(displayWin)}`);
          casinoAudio.playCoinRing();

          schedule(() => {
            currentBoard = applyCascade(currentBoard, evalRes.winningKeys);
            setWinCells(new Set());
            setBoard(currentBoard);
            casinoAudio.playCardWhoosh();
            step++;
            schedule(runCascadeStep, fast ? 300 : 520);
          }, fast ? 420 : 680);
        } else {
          const finalWin = rolled.isWin ? calibrateSpinWin(rawCumulative, wager, rolled) : 0;
          setLastWin(finalWin);
          void (async () => {
            if (finalWin > 0) {
              setBannerText(`WIN ${formatINR(finalWin)}`);
              casinoAudio.playWinFanfare();
            } else {
              casinoAudio.playLossThud();
            }
            try {
              const updated = await arcadePayout(
                gameId,
                gameName,
                wager,
                finalWin,
                finalWin > 0
                  ? `${gameName} Cascade ×${multSteps[Math.min(step, multSteps.length - 1)]}`
                  : `${gameName} Spin`,
                { returnStakeOnWin: true }
              );
              if (mountedRef.current) onWalletUpdated(updated);
            } catch {
              // ignore
            }

            setIsSpinning(false);
            spinningRef.current = false;

            if (autoSpinRef.current) {
              schedule(() => runSpinRef.current(), fast ? 450 : 900);
            }
          })();
        }
      };

      schedule(runCascadeStep, fast ? 240 : 420);
    }, fast ? 220 : 380);
  }, [
    applyCascade,
    evaluateWays,
    gameId,
    gameName,
    makeRandomBoard,
    multSteps,
    onWalletUpdated,
    playableBalance,
    schedule,
    winRatio,
  ]);

  useEffect(() => {
    runSpinRef.current = () => {
      void runSpin();
    };
  }, [runSpin]);

  const toggleAutoSpin = () => {
    casinoAudio.playButtonClick();
    setAutoSpin((prev) => {
      const next = !prev;
      if (next && !spinningRef.current) schedule(() => runSpinRef.current(), 120);
      return next;
    });
  };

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
      {/* Royal Damask & Mahogany Casino Card Table */}
      <div
        className="flex-1 flex flex-col justify-between relative overflow-hidden"
        style={{
          backgroundColor: '#0c1020',
          backgroundImage:
            'radial-gradient(circle at 50% 45%, #0b4a4c 0%, #092c34 55%, #0a0f1f 100%)',
        }}
      >
        {/* Left Floating JILI Tab */}
        <div
          className="absolute left-0 top-24 z-30 px-1 py-2.5 rounded-r-lg border-y border-r border-amber-400/75 bg-gradient-to-b from-[#5c2c0e] via-[#3a1608] to-[#5c2c0e] shadow-lg"
          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
        >
          <span className="text-[10px] font-black tracking-[0.2em] text-amber-300">JILI</span>
        </div>

        {/* ============================================================
            1. TOP MAHOGANY TABLE EDGE + BUY BONUS + LOGO + MULTIPLIER BAR
           ============================================================ */}
        <div className="shrink-0 relative">
          {/* Dark Navy Damask Header Strip */}
          <div className="h-6 bg-gradient-to-b from-[#0b1024] to-[#131936] flex items-center justify-end px-2.5 relative" />

          {/* Mahogany Wood Rail + SuperAce Logo + Combo Bar */}
          <div
            className="px-2 pt-1.5 pb-1.5 border-y-2 border-amber-600/70 shadow-lg flex flex-col items-center relative"
            style={{
              background:
                'linear-gradient(180deg, #5c2410 0%, #3d1508 55%, #260c04 100%)',
            }}
          >
            {/* Title Logo */}
            <div className="flex flex-col items-center leading-none">
              <div className="flex items-center gap-1">
                <span
                  className="text-2xl sm:text-[26px] font-black tracking-tight"
                  style={{
                    background: 'linear-gradient(180deg, #fffbeb 0%, #fde047 50%, #d97706 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.95))',
                  }}
                >
                  SuperAce
                </span>
                {variant === 'sa2' && (
                  <span className="text-2xl font-black italic text-red-500 drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
                    2
                  </span>
                )}
              </div>
              {variant === 'sa2' && (
                <span className="px-2.5 py-[1px] rounded-full bg-red-600 border border-yellow-300 text-[9px] font-black text-white -mt-0.5">
                  Stack
                </span>
              )}
              {variant === 'deluxe' && (
                <span className="px-2.5 py-[1px] rounded-full bg-gradient-to-r from-red-700 via-red-600 to-red-700 border border-amber-300 text-[9px] font-black tracking-wider text-yellow-200 -mt-0.5">
                  DELUXE ★
                </span>
              )}
            </div>

            {/* Golden Combo Multiplier Pill Bar with smooth sliding highlight */}
            <div className="mt-1.5 flex items-center gap-1.5">
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-b from-[#d9a441] via-[#b87f24] to-[#7c4e0e] border-2 border-yellow-200/80 shadow-inner">
                {multSteps.map((m, idx) => {
                  const active = idx === comboIdx;
                  const multVal = m;
                  return (
                    <span
                      key={m}
                      className={`relative px-2 py-0.5 rounded-full text-sm sm:text-base font-black font-mono-num transition-colors duration-200 ${
                        active ? 'text-red-900' : 'text-amber-950/80'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={`superAceComboPill-${gameId}`}
                          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                          className="absolute inset-0 rounded-full bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_12px_rgba(250,204,21,0.95)]"
                        />
                      )}
                      <span className="relative z-10">×{multVal}</span>
                    </span>
                  );
                })}
              </div>

              {variant === 'deluxe' ? (
                <div className="w-8 h-9 rounded-md bg-gradient-to-b from-yellow-200 to-amber-500 border-2 border-white flex items-center justify-center shadow-lg">
                  <Star className="w-5 h-5 text-amber-800 fill-amber-300" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setShowInfoModal(true);
                  }}
                  aria-label="Info"
                  className="w-6 h-6 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-100 text-red-950 flex items-center justify-center shadow"
                >
                  <Info className="w-3.5 h-3.5 stroke-[2.8]" />
                </button>
              )}
            </div>

            {/* 5 Dealer Card Shoes Peeking Above Grid */}
            <div className="w-full max-w-[404px] grid grid-cols-5 gap-1.5 mt-1.5 px-1">
              {[0, 1, 2, 3, 4].map((shoe) => (
                <div
                  key={shoe}
                  className="h-4 rounded-t bg-gradient-to-b from-slate-300 via-slate-400 to-slate-600 border border-slate-200/60 flex items-end justify-center pb-0.5 shadow-inner"
                >
                  <div className="w-4/5 h-1.5 rounded-full bg-red-900/65" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ============================================================
            2. FULL-WIDTH 5×4 PLAYING CARD GRID ON EMERALD CASINO FELT
           ============================================================ */}
        <div className="flex-1 flex flex-col justify-center px-1.5 py-1.5">
          <div className="mx-auto w-full max-w-[412px] grid grid-cols-5 gap-1 sm:gap-1.5 perspective-800">
            <AnimatePresence mode="popLayout" initial={false}>
              {board.map((row, rIdx) =>
                row.map((cell, cIdx) => {
                  const key = `${rIdx}-${cIdx}`;
                  const isWin = winCells.has(key);
                  const dealDelay =
                    (cIdx * 0.04 + (3 - rIdx) * 0.016) * (turbo ? 0.42 : 1);
                  return (
                    <motion.div
                      key={cell.id}
                      layout="position"
                      initial={
                        cell.justFlippedWild
                          ? { rotateY: 180, scale: 1.16, opacity: 0.9 }
                          : { y: -92, rotateX: -22, opacity: 0.2 }
                      }
                      animate={{ y: 0, rotateX: 0, rotateY: 0, scale: 1, opacity: 1 }}
                      exit={{
                        scale: 0.62,
                        opacity: 0,
                        rotateZ: 10,
                        transition: { duration: turbo ? 0.12 : 0.2, ease: 'easeIn' },
                      }}
                      transition={
                        cell.justFlippedWild
                          ? {
                              type: 'spring',
                              stiffness: turbo ? 460 : 300,
                              damping: turbo ? 26 : 20,
                            }
                          : {
                              type: 'spring',
                              stiffness: turbo ? 480 : 330,
                              damping: turbo ? 32 : 25,
                              mass: 0.78,
                              delay: dealDelay,
                            }
                      }
                      className="h-[74px] sm:h-[84px] preserve-3d will-change-transform"
                    >
                      <PlayingCardTile cell={cell} isWin={isWin} />
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>

          {(bannerText || errorMsg) && (
            <div className="mt-1.5 flex items-center justify-center">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-black shadow ${
                  errorMsg
                    ? 'bg-red-950/95 border border-red-400/60 text-red-200'
                    : 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-red-950 border border-yellow-100'
                }`}
              >
                {!errorMsg && <Sparkles className="w-3.5 h-3.5" />}
                {errorMsg || bannerText}
              </span>
            </div>
          )}
        </div>

        {/* ============================================================
            3. CURVED MAHOGANY RAIL + GOLDEN JILI CONTROL DECK
           ============================================================ */}
        <div
          className="shrink-0 px-3 pt-1.5 pb-2.5 border-t-[4px] border-amber-700/80"
          style={{
            background:
              'linear-gradient(180deg, #471c0c 0%, #1d0c08 32%, #0e1326 100%)',
          }}
        >
          <div className="mx-auto w-full max-w-[396px]">
            <div className="flex items-center justify-center gap-3 mb-1.5">
              <span className="text-sm font-black tracking-wider text-amber-400">WIN</span>
              <SmoothWinNumber
                value={lastWin}
                formatter={formatINR}
                className="text-lg font-black font-mono-num text-white"
              />
            </div>

            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowInfoModal(true);
                }}
                aria-label="Settings"
                className="w-11 h-11 rounded-full bg-white/10 border-2 border-white/20 flex items-center justify-center text-slate-200 active:scale-95 transition"
              >
                <Settings className="w-5 h-5" />
              </button>

              <button
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowBetModal(true);
                }}
                className="flex flex-col items-center active:scale-95 transition disabled:opacity-55"
              >
                <div className="w-11 h-11 rounded-full bg-white/10 border-2 border-amber-300/60 flex items-center justify-center text-emerald-300">
                  <Coins className="w-5 h-5" />
                </div>
                <span className="mt-0.5 text-[11px] font-black font-mono-num text-white">
                  Bet ₹{bet}
                </span>
              </button>

              {/* Glossy Golden JILI Spin Button */}
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => void runSpin()}
                aria-label="Spin"
                className="relative w-[78px] h-[78px] rounded-full p-[4px] shadow-[0_8px_22px_rgba(0,0,0,0.85),0_0_20px_rgba(250,204,21,0.45)] active:scale-95 transition disabled:opacity-75"
                style={{
                  background:
                    'linear-gradient(180deg, #fef9c3 0%, #f59e0b 52%, #78350f 100%)',
                }}
              >
                <div
                  className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden border-2 border-yellow-100/85"
                  style={{
                    background:
                      'radial-gradient(circle at 35% 25%, #fffbeb 0%, #facc15 45%, #d97706 85%, #78350f 100%)',
                  }}
                >
                  <RotateCw
                    className={`w-11 h-11 text-amber-950/35 absolute ${
                      isSpinning ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="relative z-10 text-base font-black tracking-wider text-amber-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
                    JILI
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={toggleAutoSpin}
                aria-label="Auto Spin"
                className={`w-11 h-11 rounded-full border-2 flex items-center justify-center active:scale-95 transition ${
                  autoSpin
                    ? 'bg-emerald-500 border-yellow-200 text-white shadow-[0_0_14px_rgba(52,211,153,0.75)]'
                    : 'bg-white/10 border-amber-300/60 text-amber-200'
                }`}
              >
                {autoSpin ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setTurbo((t) => !t);
                }}
                aria-label="Turbo"
                className={`w-11 h-11 rounded-full border-2 flex items-center justify-center active:scale-95 transition ${
                  turbo
                    ? 'bg-amber-400 border-white text-red-950 shadow-[0_0_14px_rgba(250,204,21,0.85)]'
                    : 'bg-white/10 border-amber-300/60 text-amber-300'
                }`}
              >
                <Zap className="w-5 h-5 fill-current" />
              </button>
            </div>

            <div className="mt-1.5 flex items-center justify-center gap-2 text-xs font-black font-mono-num">
              <span className="text-amber-300">Balance</span>
              <span className="text-white">{formatINR(playableBalance)}</span>
            </div>
          </div>
        </div>

        {/* BET MODAL */}
        <AnimatePresence>
          {showBetModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
              onClick={() => setShowBetModal(false)}
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[420px] rounded-2xl bg-[#11192e] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-amber-300">Select Bet Amount</h3>
                  <button
                    type="button"
                    onClick={() => setShowBetModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <BetAmountControl
                  value={bet}
                  onChange={(v) => setBet(clampBet(v))}
                  label="Custom Stake"
                />
                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_BETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        casinoAudio.playButtonClick();
                        setBet(amt);
                      }}
                      className={`min-h-[38px] rounded-xl text-xs font-black font-mono-num border transition ${
                        bet === amt
                          ? 'bg-amber-400 text-red-950 border-yellow-100'
                          : 'bg-white/10 text-white border-white/15'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowBetModal(false)}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-red-950 font-black text-sm"
                >
                  Confirm Bet ₹{bet}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* INFO MODAL */}
        <AnimatePresence>
          {showInfoModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowInfoModal(false)}
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[390px] rounded-2xl bg-[#11192e] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-2">
                  <h3 className="text-base font-black text-amber-300">{gameName} Rules</h3>
                  <button
                    type="button"
                    onClick={() => setShowInfoModal(false)}
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>1,024 Ways to Win:</strong> Match 3+ cards from left to right. Winning
                  cards cascade out while the top multiplier climbs{' '}
                  <strong>{multSteps.map((m) => `×${m}`).join(' → ')}</strong>! Winning{' '}
                  <strong className="text-amber-300">Golden Cards</strong> transform into{' '}
                  <strong className="text-amber-300">WILD Jokers</strong> for chain combos.
                </p>
                <button
                  type="button"
                  onClick={() => setShowInfoModal(false)}
                  className="w-full min-h-[42px] rounded-xl bg-amber-400 text-red-950 font-black text-sm"
                >
                  Back to Game
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ArcadeShell>
  );
};
