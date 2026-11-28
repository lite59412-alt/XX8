import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, Repeat, Sparkles, Zap } from 'lucide-react';
import type { CatalogGame } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';

interface FortuneReelSlotGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

const FOURTH_REEL_MULTS = [1, 2, 3, 5, 10, 15];
const MONEY_DIGITS = ['0', '1', '2', '5', '10', '00', '—'];

// 5 classic 3x3 paylines (indices into flat 3x3 grid: row * 3 + col)
const PAYLINES_3X3: number[][] = [
  [3, 4, 5], // Middle row
  [0, 1, 2], // Top row
  [6, 7, 8], // Bottom row
  [0, 4, 8], // Diagonal TL -> BR
  [6, 4, 2], // Diagonal BL -> TR
];

export const FortuneReelSlotGame: React.FC<FortuneReelSlotGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const mode = game.fortuneMode || 'fortune_gems';
  const isMoneyComing = mode === 'money_coming';
  const isPg3x3 = mode === 'pg_3x3';
  const hasFourthReel = !isPg3x3;

  const symbols = game.theme.symbols;
  const wildSymbol = symbols[0];

  const [bet, setBet] = useState<number>(20);
  const [exBoost, setExBoost] = useState<boolean>(false);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);

  // 3x3 grid for fortune_gems / pg_3x3 / classic_777, OR 3 digits for money_coming
  const [grid, setGrid] = useState<string[]>(() =>
    isMoneyComing
      ? ['1', '0', '0']
      : Array.from({ length: 9 }, (_, i) => symbols[i % symbols.length])
  );
  const [fourthMult, setFourthMult] = useState<number>(2);
  const [fullBoardBonus, setFullBoardBonus] = useState<boolean>(false);
  const [winningCells, setWinningCells] = useState<number[]>([]);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [spinNonce, setSpinNonce] = useState<number>(0);
  const [lastWin, setLastWin] = useState<number>(0);
  const [statusNote, setStatusNote] = useState<string>(game.tagline);
  const [error, setError] = useState<string>('');

  const autoSpinRef = useRef(false);
  const mountedRef = useRef(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const effectiveBet = exBoost && mode === 'fortune_gems' ? Math.round(bet * 1.5) : bet;

  const pickSymbol = useCallback(
    (bias?: number): string => {
      if (typeof bias === 'number') return symbols[bias % symbols.length];
      return symbols[Math.floor(Math.random() * symbols.length)];
    },
    [symbols]
  );

  const runSpin = useCallback(async () => {
    if (spinning) return;
    setError('');
    setSpinning(true);
    setWinningCells([]);
    setFullBoardBonus(false);
    setLastWin(0);
    casinoAudio.unlock();
    casinoAudio.playLeverPull();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, effectiveBet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);

      setSpinNonce((n) => n + 1);
      const durationMs = turbo ? 450 : 950;

      // Determine outcome calibrated cleanly to admin winRatio (normal <= 2x, rare >5x ~1 in 30 spins)
      const outcome = rollSpinCasinoOutcome(winRatio);

      let nextGrid: string[] = [];
      let nextFourth = 1;
      let winCells: number[] = [];
      let totalWin = 0;
      let isFullGrid = false;
      let summary = 'No winning line — spin again!';

      if (isMoneyComing) {
        if (outcome.isWin) {
          const isRare = outcome.tier === 'five_x_plus';
          const chosen: [string, string, string] = isRare
            ? ['5', '0', '—']
            : outcome.tier === 'two_x'
            ? ['2', '0', '—']
            : ['1', '0', '—'];
          nextGrid = [chosen[0], chosen[1], chosen[2]];
          nextFourth = isRare ? 5 : outcome.tier === 'two_x' ? 2 : 1;
          totalWin = calibrateSpinWin(effectiveBet * outcome.targetMult, effectiveBet, outcome);
          winCells = [0, 1, 2];
          summary = `Cash Digits [${chosen[0]}${chosen[1]}${chosen[2]}] × ${nextFourth}× Special Reel!`;
        } else {
          nextGrid = ['—', '—', MONEY_DIGITS[Math.floor(Math.random() * 2)]];
          nextFourth = 1;
        }
      } else {
        // 3x3 Grid
        const nonWilds = symbols.slice(1);
        nextGrid = [
          nonWilds[0], nonWilds[1], nonWilds[2],
          nonWilds[3], nonWilds[4], nonWilds[0],
          nonWilds[1], nonWilds[5] ?? nonWilds[0], nonWilds[2],
        ];

        if (outcome.isWin) {
          const isMega = outcome.tier === 'five_x_plus';
          const symIdx = isMega ? 0 : Math.floor(Math.random() * symbols.length);
          const winSym = symbols[symIdx];

          if (isPg3x3 && isMega) {
            nextGrid = Array.from({ length: 9 }, () => winSym);
            isFullGrid = true;
            winCells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
            totalWin = calibrateSpinWin(effectiveBet * outcome.targetMult, effectiveBet, outcome);
            summary = `FULL SCREEN ${winSym} SUPER FORTUNE WIN!`;
          } else {
            const lineIdx = Math.floor(Math.random() * PAYLINES_3X3.length);
            const line = PAYLINES_3X3[lineIdx];
            line.forEach((cell) => {
              nextGrid[cell] = winSym;
            });
            winCells = [...line];
            nextFourth = isMega ? 5 : outcome.tier === 'two_x' ? 2 : 1;
            totalWin = calibrateSpinWin(effectiveBet * outcome.targetMult, effectiveBet, outcome);
            summary = hasFourthReel
              ? `Matched ${winSym} × ${nextFourth}× Multiplier Reel!`
              : `Matched ${winSym} payline!`;
          }
        } else {
          nextFourth = 1;
        }
      }

      timerRef.current = window.setTimeout(async () => {
        if (!mountedRef.current) return;
        setGrid(nextGrid);
        setFourthMult(nextFourth);
        setWinningCells(winCells);
        setFullBoardBonus(isFullGrid);
        setLastWin(totalWin);
        setStatusNote(summary);
        casinoAudio.playReelStop(2);
        if (totalWin > 0) casinoAudio.playWinFanfare();
        else casinoAudio.playLossThud();

        try {
          const settledWallet = await arcadePayout(
            game.id,
            game.name,
            effectiveBet,
            totalWin,
            summary,
            { returnStakeOnWin: true }
          );
          if (mountedRef.current) onWalletUpdated(settledWallet);
        } catch (err) {
          if (mountedRef.current) {
            setError(err instanceof Error ? err.message : 'Settlement error.');
          }
        } finally {
          if (mountedRef.current) {
            setSpinning(false);
            if (autoSpinRef.current) {
              timerRef.current = window.setTimeout(() => {
                if (mountedRef.current && autoSpinRef.current) {
                  void runSpin();
                }
              }, turbo ? 550 : 1050);
            }
          }
        }
      }, durationMs);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Insufficient balance or network error.');
        setSpinning(false);
        setAutoSpin(false);
      }
    }
  }, [
    effectiveBet,
    exBoost,
    game.id,
    game.name,
    hasFourthReel,
    isMoneyComing,
    isPg3x3,
    onWalletUpdated,
    pickSymbol,
    spinning,
    symbols,
    turbo,
    wildSymbol,
    winRatio,
  ]);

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
      <div className="max-w-2xl mx-auto px-3 sm:px-4 pt-3 pb-6 space-y-4">
        {/* Main Reel Cabinet */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-800/60 overflow-hidden shadow-2xl">
          {/* Cabinet Header */}
          <div
            className="px-4 py-3 flex items-center justify-between gap-2 border-b border-blue-900/60"
            style={{
              background: `linear-gradient(120deg, ${game.theme.bgFrom}, ${game.theme.bgVia})`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl">{game.theme.emblem}</span>
              <div className="min-w-0">
                <p className="text-sm font-black text-white truncate">{game.name}</p>
                <p className="text-[11px] text-blue-100/80 truncate">
                  {isMoneyComing
                    ? '3-Digit Cash Drums + Multiplier Reel'
                    : isPg3x3
                    ? '3×3 Fortune Grid · Full Screen 10×'
                    : '3×3 Reels + 4th Multiplier Reel'}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-semibold uppercase text-blue-100/75">Last Win</p>
              <p className="text-base font-black font-mono-num text-amber-300">
                {formatINR(lastWin)}
              </p>
            </div>
          </div>

          {/* Reels Stage */}
          <div className="p-4 sm:p-5 bg-gradient-to-b from-[#08152E] via-[#0B1C3D] to-[#071126] space-y-3">
            {fullBoardBonus && (
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-center py-2 text-xs sm:text-sm shadow-lg"
              >
                FULL BOARD 10× FORTUNE MULTIPLIER TRIGGERED!
              </motion.div>
            )}

            <div className={`grid gap-2.5 ${hasFourthReel ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {/* Primary 3 Columns */}
              <div className={hasFourthReel ? 'col-span-3' : 'col-span-3'}>
                {isMoneyComing ? (
                  <div className="grid grid-cols-3 gap-2">
                    {grid.slice(0, 3).map((digit, idx) => (
                      <motion.div
                        key={`${spinNonce}-${idx}`}
                        initial={{ y: -22, opacity: 0.45 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: turbo ? 0.2 : 0.38, delay: idx * 0.08 }}
                        className={`h-28 sm:h-32 rounded-2xl bg-gradient-to-b from-[#132954] to-[#08152E] border flex items-center justify-center shadow-inner ${
                          winningCells.includes(idx)
                            ? 'border-amber-400 ring-2 ring-amber-400/50'
                            : 'border-blue-800/70'
                        }`}
                      >
                        <span className="text-4xl sm:text-5xl font-black font-mono-num text-emerald-300 drop-shadow">
                          {spinning ? '•' : digit}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {grid.map((sym, idx) => {
                      const col = idx % 3;
                      const isHit = winningCells.includes(idx);
                      return (
                        <motion.div
                          key={`${spinNonce}-${idx}`}
                          initial={{ y: -16, opacity: 0.5 }}
                          animate={{ y: 0, opacity: 1 }}
                          transition={{
                            duration: turbo ? 0.18 : 0.34,
                            delay: col * 0.07,
                          }}
                          className={`aspect-square rounded-2xl bg-gradient-to-b from-[#132954] to-[#08152E] border flex items-center justify-center text-3xl sm:text-4xl shadow-inner transition-all ${
                            isHit
                              ? 'border-amber-400 ring-2 ring-amber-400/60 bg-amber-500/15 scale-[1.03]'
                              : 'border-blue-800/60'
                          }`}
                        >
                          <span className={spinning ? 'blur-[2px] opacity-60' : ''}>{sym}</span>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4th Special Multiplier Reel */}
              {hasFourthReel && (
                <div className="col-span-1 flex flex-col justify-center">
                  <div className="h-full rounded-2xl bg-gradient-to-b from-amber-500/20 via-[#152B58] to-blue-950 border-2 border-amber-400/60 p-2 flex flex-col items-center justify-between text-center shadow-[0_0_24px_rgba(251,191,36,0.2)]">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                      MULT REEL
                    </span>
                    <motion.div
                      key={`mult-${spinNonce}`}
                      initial={{ scale: 0.7, opacity: 0.4 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: turbo ? 0.2 : 0.42, delay: 0.18 }}
                      className="my-2"
                    >
                      <span className="text-2xl sm:text-3xl font-black font-mono-num text-amber-300 drop-shadow">
                        {spinning ? '?×' : `${fourthMult}×`}
                      </span>
                    </motion.div>
                    <span className="text-[10px] font-semibold text-blue-200/80">
                      {exBoost ? 'EX NUDGE' : 'WIN BOOST'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Live Win Banner */}
            <div className="rounded-2xl bg-[#071126] border border-blue-900/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className={lastWin > 0 ? 'font-bold text-emerald-300' : 'text-slate-300'}>
                {statusNote}
              </span>
              <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                Wild: {wildSymbol}
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Controls Card */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {mode === 'fortune_gems' && (
              <button
                type="button"
                disabled={spinning}
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setExBoost((v) => !v);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  exBoost
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-[#071126] border-blue-900/60 text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Extra Bet (1.5×) {exBoost ? 'ON' : 'OFF'}</span>
              </button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setTurbo((v) => !v);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  turbo
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#071126] border-blue-900/60 text-slate-300'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Turbo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  casinoAudio.playButtonClick();
                  setAutoSpin((v) => !v);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  autoSpin
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#071126] border-blue-900/60 text-slate-300'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{autoSpin ? 'Auto ON' : 'Auto'}</span>
              </button>
            </div>
          </div>

          <BetAmountControl
            value={bet}
            onChange={setBet}
            disabled={spinning}
            label={exBoost && mode === 'fortune_gems' ? `Total Stake (${formatINR(effectiveBet)})` : 'Bet Amount'}
          />

          <button
            type="button"
            disabled={spinning}
            onClick={() => void runSpin()}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-55 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition"
          >
            <RefreshCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'SPINNING...' : `SPIN · ${formatINR(effectiveBet)}`}</span>
          </button>
        </div>
      </div>
    </ArcadeShell>
  );
};
