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
  X,
  Zap,
} from 'lucide-react';
import crystalHeroImg from '../../assets/images/crystal_777_hero_1795407936255.jpg';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import {
  ArcadeShell,
  arcadePayout,
  arcadeWager,
  type ArcadeGameCommonProps,
} from './ArcadeShell';
import { BetAmountControl, clampBet } from './BetAmountControl';
import { SmoothSlotReel, SmoothWinNumber } from './SmoothSlotReel';

export type Crazy777Variant = 'crazy1' | 'crazy2' | 'crystal';

interface JiliCrazy777CabinetProps extends ArcadeGameCommonProps {
  variant: Crazy777Variant;
}

type ClassicSymbol = '777' | '77' | '7' | 'BAR2' | 'BAR' | 'CRYSTAL' | '';
type BonusSymbol = 'NONE' | '2X' | '3X' | '5X' | '10X' | 'CASH10' | 'CASH100' | 'RESPIN';

const QUICK_BETS = [1, 3, 5, 10, 20, 50, 100, 500, 1000, 5000];
const CRAZY_SYMBOLS: ClassicSymbol[] = ['777', '77', '7', 'BAR2', 'BAR', ''];
const CRYSTAL_SYMBOLS: ClassicSymbol[] = ['CRYSTAL', '777', '77', '7', 'BAR2', 'BAR'];
const BONUS_POOL: BonusSymbol[] = ['NONE', '2X', '3X', '5X', '10X', 'CASH10', 'CASH100', 'RESPIN'];

function formatLedNum(val: number): string {
  if (val >= 100000) return `${Math.round(val / 1000)}K`;
  if (val >= 1000 && val % 1000 === 0) return `${val / 1000}K`;
  return String(Math.round(val));
}

const ClassicReelGlyph: React.FC<{
  sym: ClassicSymbol;
  crystal?: boolean;
  small?: boolean;
}> = ({ sym, crystal = false, small = false }) => {
  if (sym === '') {
    return <div className="w-8 h-1 rounded-full bg-slate-400/35" />;
  }

  if (sym === 'CRYSTAL') {
    return (
      <svg viewBox="0 0 80 80" className={small ? 'w-6 h-6' : 'w-14 h-14 drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]'}>
        <defs>
          <linearGradient id="crystStarG" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="40%" stopColor="#38bdf8" />
            <stop offset="75%" stopColor="#e879f9" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
        <polygon
          points="40,4 48,28 74,18 54,40 74,62 48,52 40,76 32,52 6,62 26,40 6,18 32,28"
          fill="url(#crystStarG)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <circle cx="40" cy="40" r="8" fill="#ffffff" opacity="0.85" />
      </svg>
    );
  }

  if (sym === 'BAR' || sym === 'BAR2') {
    const isDouble = sym === 'BAR2';
    const boxCls = crystal
      ? 'bg-gradient-to-b from-[#172554] to-[#0f172a] border-sky-300 text-sky-100'
      : isDouble
      ? 'bg-gradient-to-b from-[#062e14] to-[#021208] border-emerald-400 text-emerald-400'
      : 'bg-gradient-to-b from-[#0c1d3d] to-[#050d1e] border-sky-400 text-sky-400';

    if (isDouble) {
      return (
        <div className="flex flex-col gap-0.5 items-center justify-center">
          {[0, 1].map((i) => (
            <div
              key={i}
              className={`${
                small ? 'px-1.5 py-[1px] text-[8px]' : 'px-2.5 py-0.5 text-sm sm:text-base'
              } rounded border-2 font-black tracking-widest leading-none shadow ${boxCls}`}
            >
              BAR
            </div>
          ))}
        </div>
      );
    }
    return (
      <div
        className={`${
          small ? 'px-1.5 py-[1px] text-[9px]' : 'px-3 py-1 text-base sm:text-lg'
        } rounded border-2 font-black tracking-widest leading-none shadow ${boxCls}`}
      >
        BAR
      </div>
    );
  }

  // Flaming Red-Gold 7 / 77 / 777 OR Crystal Blue 7 / 77 / 777
  const count = sym === '777' ? 3 : sym === '77' ? 2 : 1;
  return (
    <div className="relative flex items-center justify-center">
      {Array.from({ length: count }).map((_, idx) => (
        <span
          key={idx}
          className={`font-black italic leading-none select-none ${
            idx > 0 ? (small ? '-ml-1.5' : '-ml-3.5') : ''
          }`}
          style={{
            fontSize: small
              ? count === 3
                ? '0.95rem'
                : '1.05rem'
              : count === 3
              ? '2.35rem'
              : count === 2
              ? '2.7rem'
              : '3.1rem',
            background: crystal
              ? 'linear-gradient(180deg, #e0f2fe 0%, #38bdf8 40%, #1d4ed8 80%, #1e1b4b 100%)'
              : 'linear-gradient(180deg, #fef08a 0%, #f97316 32%, #dc2626 68%, #7f1d1d 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: crystal
              ? 'drop-shadow(0px 2px 3px rgba(30, 58, 138, 0.85))'
              : 'drop-shadow(0px 2px 3px rgba(245, 158, 11, 0.85))',
          }}
        >
          7
        </span>
      ))}
    </div>
  );
};

const BonusReelBadge: React.FC<{ token: BonusSymbol }> = ({ token }) => {
  if (token === 'NONE') {
    return <div className="w-8 h-1 rounded-full bg-amber-900/30" />;
  }
  if (token === 'RESPIN') {
    return (
      <div className="px-2 py-1.5 rounded-lg bg-gradient-to-b from-red-500 via-red-600 to-purple-800 border-2 border-yellow-300 shadow-[0_3px_10px_rgba(220,38,38,0.65)]">
        <span className="text-[11px] sm:text-xs font-black tracking-tight text-yellow-200 drop-shadow">
          RESPIN
        </span>
      </div>
    );
  }
  if (token === 'CASH10' || token === 'CASH100') {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-b from-yellow-300 to-amber-600 border-2 border-white flex items-center justify-center shadow-lg">
        <span className="text-sm font-black text-red-700">
          {token === 'CASH100' ? '$$+' : '$+'}
        </span>
      </div>
    );
  }
  const colorMap: Record<'2X' | '3X' | '5X' | '10X', string> = {
    '2X': 'from-emerald-400 to-emerald-700 border-lime-200',
    '3X': 'from-fuchsia-400 to-purple-800 border-pink-200',
    '5X': 'from-sky-400 to-blue-700 border-cyan-200',
    '10X': 'from-amber-300 via-orange-500 to-red-700 border-yellow-100',
  };
  return (
    <div
      className={`w-13 h-13 rounded-full bg-gradient-to-b ${colorMap[token]} border-2 flex flex-col items-center justify-center shadow-lg`}
    >
      <span className="text-base font-black text-white leading-none drop-shadow">
        {token.toLowerCase()}
      </span>
      <span className="text-[7px] font-black text-yellow-100 uppercase">WIN</span>
    </div>
  );
};

export const JiliCrazy777Cabinet: React.FC<JiliCrazy777CabinetProps> = ({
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
  const isCrystal = variant === 'crystal';
  const [bet, setBet] = useState<number>(3);
  const [reels, setReels] = useState<[ClassicSymbol, ClassicSymbol, ClassicSymbol]>(
    isCrystal ? ['BAR', '77', '7'] : variant === 'crazy2' ? ['BAR2', '777', '77'] : ['7', 'BAR', 'BAR']
  );
  const [bottomPeek, setBottomPeek] = useState<[ClassicSymbol, ClassicSymbol, ClassicSymbol]>(
    isCrystal ? ['7', 'BAR2', 'BAR'] : ['BAR2', 'BAR', 'BAR']
  );
  const [bonusSym, setBonusSym] = useState<BonusSymbol>('RESPIN');
  const [spinningCols, setSpinningCols] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinId, setSpinId] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [bannerText, setBannerText] = useState('');
  const [autoSpin, setAutoSpin] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [showBetModal, setShowBetModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hitLines, setHitLines] = useState<number[]>([]);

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

  // Dynamic paytable numbers scaled cleanly by bet (matches Bet 3 screenshot numbers!)
  const payScale = bet / 3;
  const payNums = useMemo(
    () => ({
      s777: Math.round(1000 * payScale),
      s77: Math.round(200 * payScale),
      s7: Math.round(100 * payScale),
      bar2: Math.round(40 * payScale),
      bar: Math.round(20 * payScale),
      any7: Math.round(40 * payScale),
      anyBar: Math.round(10 * payScale),
      any: Math.round(4 * payScale),
      cash100: Math.round(100 * payScale),
      cash10: Math.round(10 * payScale),
      crystLine1: Math.round(1200 * payScale),
      crystLine23: Math.round(240 * payScale),
      crystLine49: Math.round(90 * payScale),
    }),
    [payScale]
  );

  const runSpinRef = useRef<() => void>(() => {});

  const computeSpin = useCallback(
    (wager: number) => {
      const rolled = rollSpinCasinoOutcome(winRatio);

      if (!rolled.isWin) {
        const misses: [ClassicSymbol, ClassicSymbol, ClassicSymbol][] = isCrystal
          ? [
              ['BAR', '77', '7'],
              ['7', 'BAR2', 'BAR'],
              ['BAR2', '7', 'CRYSTAL'],
            ]
          : [
              ['BAR2', '', 'BAR'],
              ['7', 'BAR', ''],
              ['', '77', 'BAR2'],
            ];
        return {
          syms: misses[Math.floor(Math.random() * misses.length)],
          bonus: 'NONE' as BonusSymbol,
          winAmt: 0,
          lines: [] as number[],
        };
      }

      const winAmt = Math.round(wager * rolled.targetMult * 100) / 100;
      let syms: [ClassicSymbol, ClassicSymbol, ClassicSymbol];
      let bonus: BonusSymbol = 'NONE';
      let lines: number[] = [1];

      if (rolled.tier === 'five_x_plus') {
        syms = isCrystal ? ['777', '777', '777'] : ['77', '77', '77'];
        bonus = isCrystal ? 'NONE' : '5X';
        lines = [1, 2];
      } else if (rolled.tier === 'two_x') {
        syms = ['BAR2', 'BAR2', 'BAR2'];
        bonus = isCrystal ? 'NONE' : '2X';
        lines = [1];
      } else {
        syms = ['BAR', 'BAR', 'BAR'];
        bonus = 'NONE';
        lines = [1];
      }

      return { syms, bonus, winAmt, lines };
    },
    [isCrystal, winRatio]
  );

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
    setHitLines([]);
    spinningRef.current = true;
    setIsSpinning(true);
    setSpinId((id) => id + 1);
    setSpinningCols([true, true, true, !isCrystal]);
    casinoAudio.playLeverPull();

    try {
      const updated = await arcadeWager(gameId, gameName, wager);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      spinningRef.current = false;
      setIsSpinning(false);
      setSpinningCols([false, false, false, false]);
      setAutoSpin(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet');
      return;
    }

    const res = computeSpin(wager);
    const fast = turboRef.current;
    const stops = fast ? [280, 440, 600, 770] : [540, 840, 1140, 1460];
    const pool = isCrystal ? CRYSTAL_SYMBOLS : CRAZY_SYMBOLS;

    // Pre-commit target symbols so each continuous drum lands seamlessly onto its exact outcome
    setReels(res.syms);
    setBottomPeek([
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
      pool[Math.floor(Math.random() * pool.length)],
    ]);
    if (!isCrystal) {
      setBonusSym(res.bonus);
    }

    schedule(() => {
      casinoAudio.playReelStop(0);
      setSpinningCols((s) => [false, s[1], s[2], s[3]]);
    }, stops[0]);

    schedule(() => {
      casinoAudio.playReelStop(1);
      setSpinningCols((s) => [s[0], false, s[2], s[3]]);
    }, stops[1]);

    schedule(() => {
      casinoAudio.playReelStop(2);
      setSpinningCols((s) => [s[0], s[1], false, s[3]]);
    }, stops[2]);

    schedule(async () => {
      if (!isCrystal) casinoAudio.playReelStop(3);
      setSpinningCols([false, false, false, false]);
      setHitLines(res.lines);

      setLastWin(res.winAmt);
      if (res.winAmt > 0) {
        setBannerText(
          res.bonus !== 'NONE'
            ? `${res.bonus} BOOST • WIN ${formatINR(res.winAmt)}`
            : `WIN ${formatINR(res.winAmt)}`
        );
        casinoAudio.playWinFanfare();
      } else {
        casinoAudio.playLossThud();
      }

      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          wager,
          res.winAmt,
          res.winAmt > 0 ? `${gameName} ${res.syms.join('-')}` : `${gameName} Spin`,
          { returnStakeOnWin: true }
        );
        if (mountedRef.current) onWalletUpdated(updated);
      } catch {
        // ignore
      }

      setIsSpinning(false);
      spinningRef.current = false;
      if (autoSpinRef.current) schedule(() => runSpinRef.current(), fast ? 450 : 900);
    }, isCrystal ? stops[2] + 60 : stops[3]);
  }, [computeSpin, gameId, gameName, isCrystal, onWalletUpdated, playableBalance, schedule]);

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
      <div
        className="flex-1 flex flex-col justify-between relative overflow-hidden"
        style={{
          background: isCrystal
            ? 'linear-gradient(180deg, #2e1065 0%, #4c1d95 55%, #1e1b4b 100%)'
            : variant === 'crazy2'
            ? 'linear-gradient(180deg, #4a044e 0%, #2e1065 40%, #14121d 100%)'
            : 'linear-gradient(180deg, #7c2d12 0%, #451008 35%, #120d10 100%)',
        }}
      >
        {/* Left Floating JILI Side Tab */}
        <div
          className="absolute left-0 top-20 z-30 px-1 py-2.5 rounded-r-lg border-y border-r border-amber-400/75 bg-gradient-to-b from-[#5c2c0e] via-[#3a1608] to-[#5c2c0e] shadow-lg"
          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
        >
          <span className="text-[10px] font-black tracking-[0.2em] text-amber-300">JILI</span>
        </div>

        {/* ============================================================
            VARIANT A: CRYSTAL 777 DELUXE (Exact Screenshot 2 Proportions)
           ============================================================ */}
        {isCrystal ? (
          <>
            {/* Top 46% Crystal Vault Hero */}
            <div className="relative w-full flex-1 min-h-[230px] max-h-[320px] overflow-hidden border-b-4 border-slate-300/75">
              <img
                src={crystalHeroImg}
                alt="Crystal 777 Deluxe"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center animate-hero-float"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-purple-950/35 via-transparent to-indigo-950/55" />

              {/* Top Crystal 777 Deluxe Crest */}
              <div className="relative z-20 pt-5 flex flex-col items-center pointer-events-none">
                <span className="px-2.5 py-0.5 rounded bg-slate-950/80 border border-sky-300/70 text-[10px] font-black tracking-[0.18em] text-white uppercase">
                  CRYSTAL
                </span>
                <span
                  className="text-3xl font-black italic leading-none -mt-1"
                  style={{
                    background: 'linear-gradient(180deg, #fffbeb 0%, #f59e0b 55%, #dc2626 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0px 3px 4px rgba(0,0,0,0.9))',
                  }}
                >
                  777
                </span>
                <span className="text-sm font-black italic text-cyan-200 -mt-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                  Deluxe
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setShowInfoModal(true);
                }}
                aria-label="Info"
                className="absolute bottom-2 right-2 z-30 w-7 h-7 rounded-full bg-indigo-500 border-2 border-purple-200 text-white flex items-center justify-center shadow-lg"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Column Crystal Jackpot Strip */}
            <div className="shrink-0 grid grid-cols-3 gap-1 px-1.5 py-1.5 bg-gradient-to-b from-slate-700 via-slate-900 to-purple-950 border-b-2 border-purple-400/50">
              <div className="rounded bg-[#120826] border border-fuchsia-400/60 p-1 text-center">
                <div className="text-[7.5px] font-black text-fuchsia-200 truncate">
                  3 CRYSTAL ON 2~3 LINES
                </div>
                <div className="text-sm font-black font-mono-num text-amber-300">
                  {payNums.crystLine23}
                </div>
              </div>
              <div className="rounded bg-[#190a14] border-2 border-amber-300 p-1 text-center shadow-[0_0_12px_rgba(250,204,21,0.35)]">
                <div className="text-[8px] font-black text-amber-200 truncate">
                  3 CRYSTAL ON LINE 1
                </div>
                <div className="text-base font-black font-mono-num text-yellow-300">
                  {payNums.crystLine1}
                </div>
              </div>
              <div className="rounded bg-[#120826] border border-sky-400/60 p-1 text-center">
                <div className="text-[7.5px] font-black text-sky-200 truncate">
                  3 CRYSTAL ON 4~9 LINES
                </div>
                <div className="text-sm font-black font-mono-num text-amber-300">
                  {payNums.crystLine49}
                </div>
              </div>
            </div>

            {/* 9-Payline Left Markers + 3 Wide Chrome-Violet Crystal Reels */}
            <div className="shrink-0 flex items-stretch gap-1 px-1.5 py-2 bg-gradient-to-b from-[#3b2170] via-[#58339c] to-[#2e1a59]">
              {/* Left 9 Payline Chips */}
              <div className="w-5 shrink-0 flex flex-col justify-between py-1">
                {[4, 2, 9, 7, 1, 6, 8, 3, 5].map((l) => (
                  <span
                    key={l}
                    className={`w-4 h-4 rounded-full text-[8px] font-black flex items-center justify-center border ${
                      hitLines.includes(l)
                        ? 'bg-yellow-300 text-purple-950 border-white scale-110'
                        : 'bg-indigo-950 text-sky-200 border-sky-400/60'
                    }`}
                  >
                    {l}
                  </span>
                ))}
              </div>

              {/* 3 Tall Silver-Blue Crystal Drums — 60fps Continuous Smooth Scrolling */}
              <div className="flex-1 grid grid-cols-3 gap-2">
                {reels.map((sym, idx) => (
                  <div
                    key={idx}
                    className="h-[154px] sm:h-[168px] rounded-xl p-[3px] bg-gradient-to-b from-fuchsia-400 via-purple-600 to-indigo-800 shadow-[0_6px_16px_rgba(0,0,0,0.7)]"
                  >
                    <div
                      className="w-full h-full rounded-[9px] relative overflow-hidden"
                      style={{
                        background:
                          'linear-gradient(180deg, #94a3b8 0%, #f8fafc 24%, #ffffff 50%, #cbd5e1 80%, #64748b 100%)',
                      }}
                    >
                      <SmoothSlotReel
                        items={[sym, bottomPeek[idx]]}
                        pool={CRYSTAL_SYMBOLS}
                        spinning={spinningCols[idx]}
                        spinId={spinId}
                        visibleRows={2}
                        cellsPerSecond={turbo ? 25 : 18 + idx * 1.3}
                        className="w-full h-full"
                        renderCell={(tok, { rowIndex, isSpinning: moving }) => (
                          <div className={!moving && rowIndex === 1 ? 'opacity-90' : ''}>
                            <ClassicReelGlyph sym={tok} crystal />
                          </div>
                        )}
                      />
                      <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_18px_18px_rgba(30,27,75,0.44),inset_0_-18px_18px_rgba(30,27,75,0.48)]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          /* ============================================================
             VARIANT B & C: CRAZY777 & CRAZY777 2 (Exact Screenshots 1 & 4)
             ============================================================ */
          <>
            {/* Top Curtain / Sunburst Backdrop */}
            <div
              className="relative w-full h-[84px] sm:h-[96px] shrink-0 overflow-hidden flex items-end justify-center pb-1"
              style={{
                background:
                  variant === 'crazy2'
                    ? 'radial-gradient(ellipse at 50% 100%, #ec4899 0%, #9d174d 45%, #3b0764 100%)'
                    : 'repeating-linear-gradient(90deg, #7c2d12 0px, #9a3412 18px, #431407 36px)',
              }}
            >
              {/* Marquee Logo Bar */}
              <div
                className={`relative z-10 w-[92%] max-w-[390px] py-1.5 px-3 rounded-xl border-2 text-center shadow-xl ${
                  variant === 'crazy2'
                    ? 'bg-gradient-to-b from-[#4a1040] to-[#230624] border-amber-300/80'
                    : 'bg-gradient-to-r from-[#521407] via-[#b45309] to-[#521407] border-slate-300/75'
                }`}
              >
                <span
                  className="text-2xl sm:text-3xl font-black italic tracking-tight"
                  style={{
                    background: 'linear-gradient(180deg, #fffbeb 0%, #fde047 45%, #f97316 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.95))',
                  }}
                >
                  {variant === 'crazy2' ? 'Crazy 777 2' : 'Crazy777'}
                </span>
              </div>
            </div>

            {/* Authentic Digital LED Paytable Panel */}
            <div className="shrink-0 mx-auto w-full max-w-[404px] px-2 pt-1">
              <div
                className={`rounded-2xl p-2 border-[3px] shadow-[0_8px_24px_rgba(0,0,0,0.85)] relative ${
                  variant === 'crazy2'
                    ? 'bg-gradient-to-b from-[#3b0764] via-[#2e1065] to-[#1e1b4b] border-amber-400/75'
                    : 'bg-gradient-to-b from-[#6b0d24] via-[#4c081a] to-[#2e0510] border-slate-500/70'
                }`}
              >
                {/* Top Rows: 777, 77, 7 + BAR BAR, BAR */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    {[
                      { s: '777' as ClassicSymbol, v: payNums.s777 },
                      { s: '77' as ClassicSymbol, v: payNums.s77 },
                      { s: '7' as ClassicSymbol, v: payNums.s7 },
                    ].map((row) => (
                      <div
                        key={row.s}
                        className="flex items-center justify-between gap-1 bg-black/45 rounded px-1.5 py-0.5 border border-white/10"
                      >
                        <div className="flex items-center gap-0.5">
                          <ClassicReelGlyph sym={row.s} small />
                          <ClassicReelGlyph sym={row.s} small />
                          <ClassicReelGlyph sym={row.s} small />
                        </div>
                        <span className="font-mono-num text-xs sm:text-sm font-black text-yellow-300 tracking-wider">
                          {formatLedNum(row.v)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between bg-black/45 rounded px-1.5 py-0.5 border border-white/10">
                      <span className="text-[9px] font-black text-emerald-400">BAR2 ×3</span>
                      <span className="font-mono-num text-xs sm:text-sm font-black text-yellow-300">
                        {formatLedNum(payNums.bar2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between bg-black/45 rounded px-1.5 py-0.5 border border-white/10">
                      <span className="text-[9px] font-black text-sky-400">BAR ×3</span>
                      <span className="font-mono-num text-xs sm:text-sm font-black text-yellow-300">
                        {formatLedNum(payNums.bar)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-center">
                      <div className="bg-black/50 rounded py-0.5 border border-amber-400/25">
                        <div className="text-[7px] font-bold text-amber-200">ANY 7</div>
                        <div className="text-[10px] font-black font-mono-num text-yellow-300">
                          {formatLedNum(payNums.any7)}
                        </div>
                      </div>
                      <div className="bg-black/50 rounded py-0.5 border border-sky-400/25">
                        <div className="text-[7px] font-bold text-sky-200">ANY BAR</div>
                        <div className="text-[10px] font-black font-mono-num text-yellow-300">
                          {formatLedNum(payNums.anyBar)}
                        </div>
                      </div>
                      <div className="bg-black/50 rounded py-0.5 border border-white/15">
                        <div className="text-[7px] font-bold text-white/80">ANY</div>
                        <div className="text-[10px] font-black font-mono-num text-yellow-300">
                          {formatLedNum(payNums.any)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Lower Half: Multiple + $$+ / $+ + RESPIN */}
                <div className="mt-1.5 pt-1.5 border-t border-white/15 grid grid-cols-3 gap-1.5 items-center text-center">
                  <div className="bg-black/35 rounded-lg p-1 border border-white/10">
                    <div className="text-[9px] font-black text-amber-200 uppercase">Multiple</div>
                    <div className="flex items-center justify-center gap-1 mt-0.5">
                      <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-[9px] font-black text-yellow-200">
                        10x
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-[9px] font-black text-yellow-200">
                        5x
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-[9px] font-black text-yellow-200">
                        2x
                      </span>
                    </div>
                  </div>

                  <div className="bg-black/35 rounded-lg p-1 border border-white/10 space-y-0.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-black text-yellow-300">$$+</span>
                      <span className="font-mono-num text-[11px] font-black text-yellow-200">
                        {formatLedNum(payNums.cash100)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-black text-emerald-300">$+</span>
                      <span className="font-mono-num text-[11px] font-black text-yellow-200">
                        {formatLedNum(payNums.cash10)}
                      </span>
                    </div>
                  </div>

                  <div className="bg-black/35 rounded-lg p-1 border border-amber-400/35">
                    <div className="text-[8.5px] font-black text-amber-200 uppercase">Respins</div>
                    <div className="inline-block mt-0.5 px-2 py-0.5 rounded bg-gradient-to-b from-red-600 to-purple-800 border border-yellow-300 text-[9px] font-black text-yellow-200">
                      RESPIN
                    </div>
                    <div className="text-[8px] font-bold text-sky-300 mt-0.5">Get 1~5</div>
                  </div>
                </div>

                {/* Info Button */}
                <button
                  type="button"
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setShowInfoModal(true);
                  }}
                  aria-label="Paytable"
                  className="absolute -bottom-2.5 right-2 z-20 w-6 h-6 rounded-full bg-gradient-to-b from-amber-300 to-amber-600 border border-yellow-100 text-red-950 flex items-center justify-center shadow"
                >
                  <Info className="w-3.5 h-3.5 stroke-[2.8]" />
                </button>
              </div>
            </div>

            {/* 3 White Cylindrical Mechanical Reels + 4th Golden Bonus Reel */}
            <div className="shrink-0 mx-auto w-full max-w-[404px] px-2 mt-2">
              <div className="rounded-xl p-[3px] bg-gradient-to-b from-slate-300 via-slate-600 to-slate-900 shadow-[0_10px_24px_rgba(0,0,0,0.9)] relative">
                {/* Golden Center Payline Laser + Side Arrows */}
                <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-yellow-300/85 z-20 shadow-[0_0_8px_rgba(250,204,21,0.9)]" />
                <div
                  className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-2.5 h-4 bg-yellow-300 z-20"
                  style={{ clipPath: 'polygon(0 0, 100% 50%, 0 100%)' }}
                />
                <div
                  className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-4 bg-yellow-300 z-20"
                  style={{ clipPath: 'polygon(100% 0, 0 50%, 100% 100%)' }}
                />

                <div className="grid grid-cols-4 gap-[3px] bg-slate-950 rounded-[9px] overflow-hidden h-[112px] sm:h-[122px]">
                  {reels.map((sym, idx) => (
                    <div
                      key={idx}
                      className="relative overflow-hidden h-full"
                      style={{
                        background:
                          'linear-gradient(180deg, #94a3b8 0%, #f1f5f9 22%, #ffffff 50%, #e2e8f0 78%, #64748b 100%)',
                      }}
                    >
                      <SmoothSlotReel
                        items={[sym]}
                        pool={CRAZY_SYMBOLS}
                        spinning={spinningCols[idx]}
                        spinId={spinId}
                        visibleRows={1}
                        peekNeighbors
                        cellsPerSecond={turbo ? 25 : 18 + idx * 1.2}
                        className="w-full h-full"
                        renderCell={(tok) => <ClassicReelGlyph sym={tok} />}
                      />
                      <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_18px_18px_rgba(15,23,42,0.52),inset_0_-18px_18px_rgba(15,23,42,0.58)]" />
                    </div>
                  ))}

                  {/* 4th Golden Bonus / Respin Reel — 60fps Continuous Smooth Scrolling */}
                  <div
                    className="relative border-l-[3px] border-amber-400 overflow-hidden h-full"
                    style={{
                      background:
                        'linear-gradient(180deg, #a16207 0%, #fef9c3 25%, #ffffff 50%, #fde68a 75%, #854d0e 100%)',
                    }}
                  >
                    <SmoothSlotReel
                      items={[bonusSym]}
                      pool={BONUS_POOL}
                      spinning={spinningCols[3]}
                      spinId={spinId}
                      visibleRows={1}
                      peekNeighbors
                      cellsPerSecond={turbo ? 26 : 20}
                      className="w-full h-full"
                      renderCell={(tok) => <BonusReelBadge token={tok} />}
                    />
                    <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_16px_16px_rgba(0,0,0,0.48),inset_0_-16px_16px_rgba(0,0,0,0.54)]" />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Status / Win Ribbon */}
        <div className="min-h-[22px] flex items-center justify-center px-2">
          {(bannerText || errorMsg) && (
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
          )}
        </div>

        {/* ============================================================
            AUTHENTIC JILI BOTTOM CONTROL BAR
           ============================================================ */}
        <div
          className={`shrink-0 px-3 pt-1.5 pb-2.5 border-t ${
            isCrystal
              ? 'bg-gradient-to-b from-[#4c3b7a] to-[#241a47] border-purple-300/40'
              : 'bg-gradient-to-b from-[#1f1c24] to-[#0b0a0e] border-white/10'
          }`}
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
                className="w-11 h-11 rounded-full bg-white/10 border-2 border-white/25 flex items-center justify-center text-slate-200 active:scale-95 transition"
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
                <div className="w-11 h-11 rounded-full bg-white/10 border-2 border-amber-300/50 flex items-center justify-center text-emerald-300">
                  <Coins className="w-5 h-5" />
                </div>
                <span className="mt-0.5 text-[11px] font-black font-mono-num text-white">
                  Bet ₹{bet}
                </span>
              </button>

              {/* Center JILI Spin Button: Gold for Crystal 777, Glossy Green for Crazy 777 & 2 */}
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => void runSpin()}
                aria-label="Spin"
                className="relative w-[78px] h-[78px] rounded-full p-[4px] shadow-[0_8px_22px_rgba(0,0,0,0.85)] active:scale-95 transition disabled:opacity-75"
                style={{
                  background: isCrystal
                    ? 'linear-gradient(180deg, #fef9c3 0%, #eab308 55%, #854d0e 100%)'
                    : 'linear-gradient(180deg, #d9f99d 0%, #22c55e 55%, #14532d 100%)',
                }}
              >
                <div
                  className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden border-2 border-white/40"
                  style={{
                    background: isCrystal
                      ? 'radial-gradient(circle at 35% 25%, #fef08a 0%, #eab308 45%, #b45309 85%, #451a03 100%)'
                      : 'radial-gradient(circle at 35% 25%, #86efac 0%, #22c55e 45%, #15803d 85%, #052e16 100%)',
                  }}
                >
                  <RotateCw
                    className={`w-11 h-11 text-white/45 absolute ${isSpinning ? 'animate-spin' : ''}`}
                  />
                  <span
                    className={`relative z-10 text-base font-black tracking-wider drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] ${
                      isCrystal ? 'text-amber-950' : 'text-yellow-300'
                    }`}
                  >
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
                    : 'bg-white/10 border-amber-300/50 text-amber-200'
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
                aria-label="Turbo Spin"
                className={`w-11 h-11 rounded-full border-2 flex items-center justify-center active:scale-95 transition ${
                  turbo
                    ? 'bg-amber-400 border-white text-red-950 shadow-[0_0_14px_rgba(250,204,21,0.8)]'
                    : 'bg-white/10 border-amber-300/50 text-amber-300'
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
                className="w-full max-w-[420px] rounded-2xl bg-[#1a1326] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3.5"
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
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-black text-sm"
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
                className="w-full max-w-[390px] rounded-2xl bg-[#1a1326] border-2 border-amber-400/75 p-4 shadow-2xl space-y-3"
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
                  {isCrystal
                    ? 'Match 3 Crystal Stars on Line 1 for the 400× Grand Crystal Jackpot, or land Triple Crystal 777 & BAR combos across 9 active paylines!'
                    : 'Match 3 Flaming 7s or BARs across the center golden laser payline. The 4th Bonus Reel awards instant win multipliers and cash boosts!'}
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
