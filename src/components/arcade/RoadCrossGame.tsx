import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Footprints, Play, ShieldAlert, Trophy } from 'lucide-react';
import type { CatalogGame, RoadCrossTheme } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';

interface RoadCrossGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

type DifficultyKey = 'easy' | 'medium' | 'hard' | 'daredevil';

interface DifficultyConfig {
  label: string;
  baseCrashChance: number;
  multipliers: number[];
  badgeColor: string;
}

const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  easy: {
    label: 'Easy',
    baseCrashChance: 0.14,
    multipliers: [1.09, 1.24, 1.43, 1.68, 2.01, 2.45, 3.05, 3.88, 5.05, 6.8, 9.5, 14.2, 24.0],
    badgeColor: 'text-emerald-300',
  },
  medium: {
    label: 'Medium',
    baseCrashChance: 0.24,
    multipliers: [1.22, 1.56, 2.04, 2.75, 3.82, 5.45, 8.1, 12.5, 20.0, 34.0, 60.0, 110.0],
    badgeColor: 'text-sky-300',
  },
  hard: {
    label: 'Hard',
    baseCrashChance: 0.36,
    multipliers: [1.45, 2.25, 3.6, 5.9, 10.2, 18.5, 35.0, 68.0, 140.0, 320.0],
    badgeColor: 'text-amber-300',
  },
  daredevil: {
    label: 'Daredevil',
    baseCrashChance: 0.5,
    multipliers: [1.9, 3.9, 8.4, 19.0, 46.0, 120.0, 350.0, 1000.0],
    badgeColor: 'text-rose-300',
  },
};

const THEME_CONFIG: Record<
  RoadCrossTheme,
  {
    hero: string;
    hazard: string;
    safeToken: string;
    laneBg: string;
    surfaceLabel: string;
    crashText: string;
  }
> = {
  chicken: {
    hero: '🐔',
    hazard: '🔥',
    safeToken: '🥚',
    laneBg: 'from-slate-800 via-slate-900 to-slate-950',
    surfaceLabel: 'HOT ROAD LANES',
    crashText: 'ROASTED!',
  },
  chicken_ice: {
    hero: '🐧',
    hazard: '🦈',
    safeToken: '❄️',
    laneBg: 'from-sky-900 via-blue-950 to-slate-950',
    surfaceLabel: 'FROZEN ICE FLOES',
    crashText: 'SHARK TRAP!',
  },
  chicken_vegas: {
    hero: '🐔',
    hazard: '⚡',
    safeToken: '🎰',
    laneBg: 'from-indigo-950 via-purple-950 to-slate-950',
    surfaceLabel: 'VEGAS STRIP LANES',
    crashText: 'ZAPPED!',
  },
  chicken_gold: {
    hero: '🐔',
    hazard: '💣',
    safeToken: '🪙',
    laneBg: 'from-amber-950 via-yellow-950/80 to-slate-950',
    surfaceLabel: 'GOLDEN VAULT RUN',
    crashText: 'VAULT TRAP!',
  },
  chicken_race: {
    hero: '🏎️',
    hazard: '🚧',
    safeToken: '🏁',
    laneBg: 'from-rose-950 via-slate-900 to-slate-950',
    surfaceLabel: 'TURBO TRACK LANES',
    crashText: 'CRASHED!',
  },
  chicken_zombie: {
    hero: '🐔',
    hazard: '🧟',
    safeToken: '💰',
    laneBg: 'from-emerald-950 via-slate-900 to-slate-950',
    surfaceLabel: 'ZOMBIE ALLEY',
    crashText: 'CAUGHT!',
  },
  rabbit: {
    hero: '🐰',
    hazard: '🕳️',
    safeToken: '🥕',
    laneBg: 'from-emerald-950 via-teal-950 to-slate-950',
    surfaceLabel: 'CARROT GARDEN',
    crashText: 'TRAPPED!',
  },
  fish: {
    hero: '🐠',
    hazard: '🦈',
    safeToken: '🫧',
    laneBg: 'from-cyan-950 via-blue-950 to-slate-950',
    surfaceLabel: 'CORAL REEF CHANNEL',
    crashText: 'SHARK BITE!',
  },
  cricket: {
    hero: '🏏',
    hazard: '💥',
    safeToken: '🏆',
    laneBg: 'from-emerald-950 via-green-950 to-slate-950',
    surfaceLabel: 'CRICKET PITCH',
    crashText: 'BOWLED OUT!',
  },
  squid: {
    hero: '🏃',
    hazard: '💥',
    safeToken: '🔺',
    laneBg: 'from-slate-900 via-rose-950/60 to-slate-950',
    surfaceLabel: 'GLASS BRIDGE',
    crashText: 'ELIMINATED!',
  },
  hamster: {
    hero: '🐹',
    hazard: '⚡',
    safeToken: '🪙',
    laneBg: 'from-indigo-950 via-blue-950 to-slate-950',
    surfaceLabel: 'TURBO SPRINT TRACK',
    crashText: 'SHOCKED!',
  },
};

export const RoadCrossGame: React.FC<RoadCrossGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState<number>(20);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'crashed' | 'cashed'>('idle');
  const [currentStep, setCurrentStep] = useState<number>(-1); // -1 = start curb
  const [crashedStep, setCrashedStep] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastWin, setLastWin] = useState<number>(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const diffCfg = DIFFICULTIES[difficulty];
  const themeCfg = THEME_CONFIG[game.roadTheme || 'chicken'];

  const currentMultiplier = useMemo(() => {
    if (currentStep < 0) return 1;
    return diffCfg.multipliers[Math.min(currentStep, diffCfg.multipliers.length - 1)] || 1;
  }, [currentStep, diffCfg.multipliers]);

  const potentialPayout = Math.round(bet * currentMultiplier * 100) / 100;

  // Keep active step centered inside horizontal lane viewport
  useEffect(() => {
    if (!trackRef.current) return;
    const targetIdx = Math.max(0, currentStep + 1);
    const laneWidth = 88;
    trackRef.current.scrollTo({
      left: Math.max(0, targetIdx * laneWidth - 110),
      behavior: 'smooth',
    });
  }, [currentStep, phase]);

  const computeStepCrashProbability = (stepIndex: number): number => {
    const base = diffCfg.baseCrashChance;
    // Slightly scale with admin winRatio (higher winRatio => safer steps; lower winRatio => deadlier steps)
    const ratioFactor = Math.max(0.45, Math.min(1.6, (100 - winRatio) / 55));
    const stepEscalation = 1 + stepIndex * 0.03;
    return Math.max(0.06, Math.min(0.88, base * ratioFactor * stepEscalation));
  };

  const handleStartRound = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    casinoAudio.unlock();
    casinoAudio.playButtonClick();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setCurrentStep(-1);
      setCrashedStep(null);
      setLastWin(0);
      setPhase('playing');
      // Immediately hop to lane 0 on Start just like real Chicken Road
      await performHop(0);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to place bet.');
        setPhase('idle');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const performHop = async (targetStep: number) => {
    const crashProb = computeStepCrashProbability(targetStep);
    const didCrash = Math.random() < crashProb;

    if (didCrash) {
      setCrashedStep(targetStep);
      setCurrentStep(targetStep);
      setPhase('crashed');
      casinoAudio.playLossThud();
      try {
        const nextWallet = await arcadePayout(
          game.id,
          game.name,
          bet,
          0,
          `${diffCfg.label} · ${themeCfg.crashText} at lane ${targetStep + 1}`
        );
        if (mountedRef.current) onWalletUpdated(nextWallet);
      } catch {
        // wallet already deducted on wager
      }
      return;
    }

    // Safe step!
    setCurrentStep(targetStep);
    casinoAudio.playPegTick(1 + targetStep * 0.08);

    // Auto-cashout if reached the very last golden finish lane!
    if (targetStep >= diffCfg.multipliers.length - 1) {
      const topMult = diffCfg.multipliers[targetStep];
      const payout = Math.round(bet * topMult * 100) / 100;
      setLastWin(payout);
      setPhase('cashed');
      casinoAudio.playWinFanfare();
      try {
        const nextWallet = await arcadePayout(
          game.id,
          game.name,
          bet,
          payout,
          `${diffCfg.label} · Cleared all lanes at ${topMult.toFixed(2)}×`
        );
        if (mountedRef.current) onWalletUpdated(nextWallet);
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Payout sync error.');
        }
      }
    }
  };

  const handleNextStep = async () => {
    if (busy || phase !== 'playing') return;
    setBusy(true);
    try {
      await performHop(currentStep + 1);
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleCashOut = async () => {
    if (busy || phase !== 'playing' || currentStep < 0) return;
    setBusy(true);
    setError('');
    casinoAudio.playWinFanfare();
    const payout = potentialPayout;
    try {
      const nextWallet = await arcadePayout(
        game.id,
        game.name,
        bet,
        payout,
        `${diffCfg.label} · Cashed out at lane ${currentStep + 1} (${currentMultiplier.toFixed(2)}×)`
      );
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setLastWin(payout);
      setPhase('cashed');
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to settle cashout.');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  return (
    <ArcadeShell
      gameId={game.id}
      title={game.name}
      wallet={wallet}
      onlinePlayers={onlinePlayers}
      onBack={onBack}
      onOpenDeposit={onOpenDeposit}
      onOpenWithdraw={onOpenWithdraw}
      onWalletUpdated={onWalletUpdated}
    >
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-3 pb-6 space-y-4">
        {/* Top Live Stage Header */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-800/60 overflow-hidden shadow-2xl">
          <div
            className="px-4 py-3 flex items-center justify-between gap-2 border-b border-blue-900/60"
            style={{
              background: `linear-gradient(120deg, ${game.theme.bgFrom}, ${game.theme.bgVia})`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl leading-none">{themeCfg.hero}</span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white truncate">{game.name}</p>
                <p className="text-[11px] text-blue-100/80 truncate">{themeCfg.surfaceLabel}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-semibold text-blue-100/75 uppercase">Live Multiplier</p>
              <p className="text-lg font-black font-mono-num text-amber-300 leading-tight">
                {currentMultiplier.toFixed(2)}×
              </p>
            </div>
          </div>

          {/* Interactive Horizontal Road Track */}
          <div className={`relative bg-gradient-to-b ${themeCfg.laneBg} px-3 py-5`}>
            <div
              ref={trackRef}
              className="flex items-stretch gap-2.5 overflow-x-auto pb-2 snap-x"
            >
              {/* Start Safe Curb */}
              <div className="w-[74px] shrink-0 rounded-2xl bg-[#102347] border border-blue-700/50 flex flex-col items-center justify-between py-3 px-1.5 snap-start">
                <span className="text-[10px] font-bold text-blue-300">START</span>
                <div className="h-12 flex items-center justify-center">
                  {currentStep === -1 && (
                    <motion.span
                      animate={{ y: [0, -5, 0] }}
                      transition={{ repeat: Infinity, duration: 1.2 }}
                      className="text-3xl drop-shadow"
                    >
                      {themeCfg.hero}
                    </motion.span>
                  )}
                </div>
                <span className="text-[10px] font-mono-num text-slate-400">1.00×</span>
              </div>

              {/* Stepping Multiplier Lanes */}
              {diffCfg.multipliers.map((mult, idx) => {
                const isPassed = currentStep > idx;
                const isCurrent = currentStep === idx;
                const isCrashTile = crashedStep === idx;
                const isNextClickable = phase === 'playing' && idx === currentStep + 1;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isNextClickable || busy}
                    onClick={() => {
                      if (isNextClickable) void handleNextStep();
                    }}
                    className={`relative w-[82px] shrink-0 rounded-2xl border px-1.5 py-3 flex flex-col items-center justify-between transition-all snap-center ${
                      isCrashTile
                        ? 'bg-rose-950/90 border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                        : isCurrent
                        ? 'bg-gradient-to-b from-blue-600/45 to-sky-700/45 border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.35)]'
                        : isPassed
                        ? 'bg-emerald-950/60 border-emerald-500/50'
                        : isNextClickable
                        ? 'bg-[#132954] border-sky-400/80 hover:bg-[#19356B] cursor-pointer shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                        : 'bg-[#0B1730]/90 border-blue-900/50 opacity-75'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-300 font-mono-num">
                      #{idx + 1}
                    </span>

                    <div className="h-14 flex flex-col items-center justify-center">
                      {isCrashTile ? (
                        <motion.span
                          initial={{ scale: 0.4, rotate: -15 }}
                          animate={{ scale: 1.2, rotate: 0 }}
                          className="text-3xl"
                        >
                          {themeCfg.hazard}
                        </motion.span>
                      ) : isCurrent ? (
                        <motion.span
                          initial={{ scale: 0.7, y: -14 }}
                          animate={{ scale: 1.1, y: 0 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                          className="text-3xl drop-shadow"
                        >
                          {themeCfg.hero}
                        </motion.span>
                      ) : isPassed ? (
                        <span className="text-2xl">{themeCfg.safeToken}</span>
                      ) : isNextClickable ? (
                        <span className="text-xs font-extrabold text-sky-300 animate-pulse">
                          TAP GO
                        </span>
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-950/80 border border-blue-800/60 flex items-center justify-center text-[11px] font-bold text-blue-300/70">
                          {idx === diffCfg.multipliers.length - 1 ? '🏆' : '•'}
                        </div>
                      )}
                    </div>

                    <span
                      className={`text-xs font-black font-mono-num px-1.5 py-0.5 rounded-lg ${
                        isCrashTile
                          ? 'bg-rose-500/25 text-rose-200'
                          : isCurrent || isPassed
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-[#071126]/80 text-white'
                      }`}
                    >
                      {mult >= 100 ? `${Math.round(mult)}×` : `${mult.toFixed(2)}×`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Status Strip */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              {phase === 'crashed' ? (
                <div className="flex items-center gap-1.5 text-rose-300 font-bold">
                  <Flame className="w-4 h-4" />
                  <span>{themeCfg.crashText} Better luck on the next run.</span>
                </div>
              ) : phase === 'cashed' ? (
                <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                  <Trophy className="w-4 h-4" />
                  <span>Cashed out {formatINR(lastWin)} at {currentMultiplier.toFixed(2)}×!</span>
                </div>
              ) : phase === 'playing' ? (
                <div className="flex items-center gap-1.5 text-sky-300 font-semibold">
                  <Footprints className="w-4 h-4" />
                  <span>Tap GO for lane #{currentStep + 2} or Cash Out {formatINR(potentialPayout)} now</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-slate-300">
                  <ShieldAlert className="w-4 h-4 text-blue-400" />
                  <span>Pick difficulty &amp; stake, then step across lanes to multiply your bet.</span>
                </div>
              )}
              <span className="text-[11px] font-mono-num text-slate-400">
                Max: {diffCfg.multipliers[diffCfg.multipliers.length - 1]}×
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Controls Panel */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-4 space-y-4">
          {/* Difficulty Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Difficulty Mode</span>
              <span className={`font-bold ${diffCfg.badgeColor}`}>
                {diffCfg.label} · Up to {diffCfg.multipliers[diffCfg.multipliers.length - 1]}×
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-[#071126] border border-blue-900/60">
              {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={phase === 'playing'}
                  onClick={() => {
                    casinoAudio.playButtonClick();
                    setDifficulty(key);
                    setCurrentStep(-1);
                    setCrashedStep(null);
                    setPhase('idle');
                  }}
                  className={`min-h-[38px] rounded-xl text-xs font-bold transition-all disabled:opacity-50 ${
                    difficulty === key
                      ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {DIFFICULTIES[key].label}
                </button>
              ))}
            </div>
          </div>

          <BetAmountControl
            value={bet}
            onChange={setBet}
            disabled={phase === 'playing' || busy}
            label="Bet Amount"
          />

          {/* Primary Play / Step / Cashout Action Buttons */}
          {phase === 'playing' ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleNextStep}
                className="min-h-[54px] rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-blue-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition"
              >
                <Footprints className="w-5 h-5" />
                <span>
                  GO ({diffCfg.multipliers[Math.min(currentStep + 1, diffCfg.multipliers.length - 1)]?.toFixed(2)}×)
                </span>
              </button>

              <button
                type="button"
                disabled={busy || currentStep < 0}
                onClick={handleCashOut}
                className="min-h-[54px] rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 text-white font-black text-sm sm:text-base flex flex-col items-center justify-center leading-tight shadow-xl shadow-emerald-600/30 transition"
              >
                <span>CASH OUT</span>
                <span className="text-xs font-mono-num text-emerald-50">
                  {formatINR(potentialPayout)}
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartRound}
              className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                {busy
                  ? 'Starting Run...'
                  : phase === 'idle'
                  ? `PLAY · ${formatINR(bet)}`
                  : `PLAY AGAIN · ${formatINR(bet)}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </ArcadeShell>
  );
};
