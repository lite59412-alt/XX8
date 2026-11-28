import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Coins, RefreshCw, Repeat, Trophy, Zap } from 'lucide-react';
import type { CatalogGame } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';

interface HoldAndWinSlotGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

interface CellData {
  symbol: string;
  isCoin: boolean;
  coinMult?: number;
  jackpotTag?: 'MINI' | 'MINOR' | 'MAJOR';
}

const COIN_VALUES = [1, 2, 3, 4, 5, 8, 10, 15];

export const HoldAndWinSlotGame: React.FC<HoldAndWinSlotGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const is3x3 = game.holdWinMode === '3x3';
  const cols = is3x3 ? 3 : 5;
  const rows = 3;
  const totalCells = cols * rows;
  const symbols = game.theme.symbols;

  const [bet, setBet] = useState<number>(20);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);

  const [cells, setCells] = useState<CellData[]>(() =>
    Array.from({ length: totalCells }, (_, i) => ({
      symbol: symbols[i % symbols.length],
      isCoin: false,
    }))
  );
  const [spinning, setSpinning] = useState<boolean>(false);
  const [spinNonce, setSpinNonce] = useState<number>(0);
  const [coinBurstHit, setCoinBurstHit] = useState<boolean>(false);
  const [lastWin, setLastWin] = useState<number>(0);
  const [winningIndices, setWinningIndices] = useState<number[]>([]);
  const [bannerText, setBannerText] = useState<string>(game.tagline);
  const [error, setError] = useState<string>('');

  const mountedRef = useRef(true);
  const autoSpinRef = useRef(false);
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

  const makeRandomCoin = useCallback((mult = 1): CellData => {
    return { symbol: '🪙', isCoin: true, coinMult: mult };
  }, []);

  const handleSpin = useCallback(async () => {
    if (spinning) return;
    setError('');
    setSpinning(true);
    setWinningIndices([]);
    setCoinBurstHit(false);
    setLastWin(0);
    casinoAudio.unlock();
    casinoAudio.playLeverPull();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setSpinNonce((n) => n + 1);

      const durationMs = turbo ? 420 : 860;
      const outcome = rollSpinCasinoOutcome(winRatio);

      timerRef.current = window.setTimeout(async () => {
        if (!mountedRef.current) return;

        // Build deterministic non-matching base grid first
        const nextCells: CellData[] = Array.from({ length: totalCells }, (_, idx) => ({
          symbol: symbols[(idx + Math.floor(idx / cols) * 2) % symbols.length],
          isCoin: false,
        }));

        let winAmount = 0;
        let hitCells: number[] = [];
        let msg = 'Spin again to match symbols or Gold Coins!';
        let isCoinBurst = false;

        if (outcome.tier === 'five_x_plus') {
          // Instant Gold Coin Jackpot Burst (no free respins)
          isCoinBurst = true;
          const coinCount = is3x3 ? 3 : 4;
          const perCoin = Math.round((outcome.targetMult / coinCount) * 100) / 100;
          const indices = new Set<number>();
          while (indices.size < coinCount) {
            indices.add(Math.floor(Math.random() * totalCells));
          }
          indices.forEach((idx) => {
            nextCells[idx] = makeRandomCoin(perCoin);
            hitCells.push(idx);
          });
          winAmount = calibrateSpinWin(bet * outcome.targetMult, bet, outcome);
          msg = `GOLD COIN BURST! ${coinCount} Coins collected — ${formatINR(winAmount)}!`;
        } else if (outcome.isWin) {
          const row = Math.floor(Math.random() * rows);
          const matchLen = is3x3 ? 3 : outcome.tier === 'two_x' ? 4 : 3;
          const symIdx = Math.floor(Math.random() * symbols.length);
          const winSym = symbols[symIdx];
          for (let c = 0; c < matchLen; c++) {
            const idx = row * cols + c;
            nextCells[idx] = { symbol: winSym, isCoin: false };
            hitCells.push(idx);
          }
          winAmount = calibrateSpinWin(bet * outcome.targetMult, bet, outcome);
          msg = `${matchLen}× ${winSym} Win — ${formatINR(winAmount)}!`;
        }

        setCells(nextCells);
        setWinningIndices(hitCells);
        setCoinBurstHit(isCoinBurst);
        setLastWin(winAmount);
        setBannerText(msg);
        casinoAudio.playReelStop(2);
        if (winAmount > 0) casinoAudio.playWinFanfare();
        else casinoAudio.playLossThud();

        try {
          const settled = await arcadePayout(game.id, game.name, bet, winAmount, msg, {
            returnStakeOnWin: true,
          });
          if (mountedRef.current) onWalletUpdated(settled);
        } catch (err) {
          if (mountedRef.current) {
            setError(err instanceof Error ? err.message : 'Unable to settle spin.');
          }
        } finally {
          if (mountedRef.current) {
            setSpinning(false);
            if (autoSpinRef.current) {
              timerRef.current = window.setTimeout(() => {
                if (mountedRef.current && autoSpinRef.current) {
                  void handleSpin();
                }
              }, turbo ? 520 : 1000);
            }
          }
        }
      }, durationMs);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Insufficient balance.');
        setSpinning(false);
        setAutoSpin(false);
      }
    }
  }, [
    bet,
    cols,
    game.id,
    game.name,
    is3x3,
    makeRandomCoin,
    onWalletUpdated,
    rows,
    spinning,
    symbols,
    totalCells,
    turbo,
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
      <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-3 pb-6 space-y-3.5">
        {/* 4-Tier Live Hold & Win Jackpot Strip */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'MINI', mult: 20, cls: 'from-sky-600/35 to-blue-900/60 border-sky-400/50 text-sky-200' },
            { label: 'MINOR', mult: 50, cls: 'from-emerald-600/35 to-teal-900/60 border-emerald-400/50 text-emerald-200' },
            { label: 'MAJOR', mult: 150, cls: 'from-purple-600/35 to-indigo-900/60 border-purple-400/50 text-purple-200' },
            { label: 'GRAND', mult: 1000, cls: 'from-amber-500/35 to-orange-900/60 border-amber-400/70 text-amber-200' },
          ].map((jp) => (
            <div
              key={jp.label}
              className={`rounded-2xl bg-gradient-to-b ${jp.cls} border px-2 py-2 text-center shadow`}
            >
              <p className="text-[10px] font-black tracking-wider">{jp.label}</p>
              <p className="text-xs sm:text-sm font-black font-mono-num text-white truncate">
                {formatINR(bet * jp.mult)}
              </p>
            </div>
          ))}
        </div>

        {/* Main Reel Cabinet */}
        <div
          className={`rounded-3xl bg-[#0D1B38] border overflow-hidden shadow-2xl transition-all ${
            coinBurstHit
              ? 'border-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.28)]'
              : 'border-blue-800/60'
          }`}
        >
          {/* Header */}
          <div
            className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-blue-900/60"
            style={{
              background: `linear-gradient(120deg, ${game.theme.bgFrom}, ${game.theme.bgVia})`,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl">{game.theme.emblem}</span>
              <div className="min-w-0">
                <p className="text-sm font-black text-white truncate">{game.name}</p>
                <p className="text-[11px] text-amber-200/90 font-semibold">
                  {cols}×{rows} Gold Coin Reels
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

          {/* Reel Grid */}
          <div className="p-3.5 sm:p-4 bg-gradient-to-b from-[#08152E] via-[#0B1C3D] to-[#071126] space-y-3">
            <div
              className={`grid gap-2 ${is3x3 ? 'grid-cols-3 max-w-sm mx-auto' : 'grid-cols-5'}`}
            >
              {cells.map((cell, idx) => {
                const col = idx % cols;
                const isHit = winningIndices.includes(idx);
                return (
                  <motion.div
                    key={`${spinNonce}-${idx}`}
                    initial={{ y: -16, opacity: 0.45 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: turbo ? 0.16 : 0.3, delay: col * 0.05 }}
                    className={`aspect-square rounded-2xl border flex flex-col items-center justify-center relative overflow-hidden transition-all ${
                      cell.isCoin
                        ? 'bg-gradient-to-b from-amber-500/30 via-yellow-600/25 to-amber-950 border-amber-400 ring-1 ring-amber-300/60 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                        : isHit
                        ? 'bg-blue-500/25 border-sky-300 ring-2 ring-sky-400/50 scale-[1.03]'
                        : 'bg-gradient-to-b from-[#132954] to-[#08152E] border-blue-800/60'
                    }`}
                  >
                    {cell.isCoin ? (
                      <>
                        <span className="text-xl sm:text-2xl leading-none">🪙</span>
                        <span className="text-[10px] sm:text-xs font-black font-mono-num text-amber-200 mt-0.5 leading-none">
                          {cell.jackpotTag || formatINR(bet * (cell.coinMult || 1))}
                        </span>
                      </>
                    ) : (
                      <span
                        className={`text-2xl sm:text-3xl ${
                          spinning ? 'blur-[2px] opacity-60' : ''
                        }`}
                      >
                        {cell.symbol}
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Live Status Bar */}
            <div className="rounded-2xl bg-[#071126] border border-blue-900/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {coinBurstHit ? (
                  <Coins className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
                ) : (
                  <Trophy className="w-4 h-4 text-blue-400 shrink-0" />
                )}
                <span
                  className={`truncate ${
                    coinBurstHit || lastWin > 0 ? 'font-bold text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {bannerText}
                </span>
              </div>
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                Instant Coin Pay
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-900/60 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Spin Controls</span>
            <div className="flex items-center gap-2">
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

          <BetAmountControl value={bet} onChange={setBet} disabled={spinning} />

          <button
            type="button"
            disabled={spinning}
            onClick={() => void handleSpin()}
            className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 hover:brightness-110 active:scale-[0.98] disabled:opacity-55 text-white font-black text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition"
          >
            <RefreshCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'SPINNING...' : `SPIN · ${formatINR(bet)}`}</span>
          </button>
        </div>
      </div>
    </ArcadeShell>
  );
};
