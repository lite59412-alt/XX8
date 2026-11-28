import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, RefreshCw, Repeat, Sparkles, Zap } from 'lucide-react';
import type { CatalogGame } from '../../data/providerGamesCatalog';
import { formatINR } from '../../lib/api';
import { casinoAudio } from '../../lib/casinoAudio';
import { calibrateSpinWin, rollSpinCasinoOutcome } from '../../lib/spinPayoutMath';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import { BetAmountControl } from './BetAmountControl';

interface CascadeBonanzaSlotGameProps {
  game: CatalogGame;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

interface TileCell {
  symbol: string;
  isWild?: boolean;
  isGold?: boolean;
  orbMult?: number;
  duelMult?: number;
  popping?: boolean;
}

const COLS = 5;
const ROWS = 4;
const TOTAL = COLS * ROWS;
const COMBO_STEPS = [1, 2, 3, 5, 10];

export const CascadeBonanzaSlotGame: React.FC<CascadeBonanzaSlotGameProps> = ({
  game,
  wallet,
  onlinePlayers,
  winRatio,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const mode = game.cascadeMode || 'classic_5x3';
  const isOlympusOrSweet = mode === 'olympus' || mode === 'sweet';
  const isDuelWild = mode === 'duel_wild' || mode === 'starburst';
  const isSuperAceOrMahjong = mode === 'super_ace' || mode === 'mahjong';
  const symbols = game.theme.symbols;

  const [bet, setBet] = useState<number>(20);
  const [turbo, setTurbo] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);

  const [tiles, setTiles] = useState<TileCell[]>(() =>
    Array.from({ length: TOTAL }, (_, i) => ({
      symbol: symbols[i % symbols.length],
    }))
  );
  const [comboIndex, setComboIndex] = useState<number>(0);
  const [runningWin, setRunningWin] = useState<number>(0);
  const [lastWin, setLastWin] = useState<number>(0);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [spinKey, setSpinKey] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>(game.tagline);
  const [error, setError] = useState<string>('');

  const mountedRef = useRef(true);
  const autoSpinRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  const makeRandomBoard = useCallback((): TileCell[] => {
    return Array.from({ length: TOTAL }, () => ({
      symbol: symbols[Math.floor(Math.random() * symbols.length)],
      isGold: isSuperAceOrMahjong && Math.random() < 0.14,
    }));
  }, [isSuperAceOrMahjong, symbols]);

  const handleSpin = useCallback(async () => {
    if (spinning) return;
    setError('');
    setSpinning(true);
    setComboIndex(0);
    setRunningWin(0);
    setLastWin(0);
    casinoAudio.unlock();
    casinoAudio.playLeverPull();

    try {
      const nextWallet = await arcadeWager(game.id, game.name, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(nextWallet);
      setSpinKey((k) => k + 1);

      const stepMs = turbo ? 360 : 680;
      const outcome = rollSpinCasinoOutcome(winRatio);

      if (!outcome.isWin) {
        // Build a clean non-matching board
        const lossBoard: TileCell[] = Array.from({ length: TOTAL }, (_, i) => ({
          symbol: symbols[(i + Math.floor(i / COLS) * 2) % symbols.length],
        }));
        schedule(async () => {
          if (!mountedRef.current) return;
          setTiles(lossBoard);
          setStatusText('No cascade combo — try next spin!');
          casinoAudio.playReelStop(2);
          casinoAudio.playLossThud();
          try {
            const settled = await arcadePayout(game.id, game.name, bet, 0, 'No combo');
            if (mountedRef.current) onWalletUpdated(settled);
          } catch {
            // already wagered
          } finally {
            if (mountedRef.current) {
              setSpinning(false);
              if (autoSpinRef.current) {
                schedule(() => {
                  if (mountedRef.current && autoSpinRef.current) void handleSpin();
                }, turbo ? 450 : 900);
              }
            }
          }
        }, stepMs);
        return;
      }

      const finalTargetWin = calibrateSpinWin(bet * outcome.targetMult, bet, outcome);
      const waveCount = outcome.tier === 'five_x_plus' ? 3 : outcome.tier === 'two_x' ? 2 : 1;

      const executeWave = (waveIdx: number) => {
        if (!mountedRef.current) return;
        const board = makeRandomBoard();
        const winSym = symbols[Math.floor(Math.random() * Math.min(5, symbols.length))];
        const comboMult = COMBO_STEPS[Math.min(waveIdx, COMBO_STEPS.length - 1)];
        const isLastWave = waveIdx + 1 === waveCount;
        const waveShare = isLastWave
          ? finalTargetWin
          : Math.round(finalTargetWin * ((waveIdx + 1) / (waveCount + 0.5)) * 100) / 100;

        const hitIndices = new Set<number>();

        if (isDuelWild && waveIdx === 0 && outcome.tier === 'five_x_plus') {
          const wildCol = 1 + Math.floor(Math.random() * 3);
          const duelMult = 5;
          for (let r = 0; r < ROWS; r++) {
            const idx = r * COLS + wildCol;
            board[idx] = { symbol: '⚡', isWild: true, duelMult, popping: true };
            hitIndices.add(idx);
          }
          for (let c = 0; c < COLS; c++) {
            if (c !== wildCol) {
              const idx = COLS + c;
              board[idx] = { symbol: winSym, popping: true };
              hitIndices.add(idx);
            }
          }
          setStatusText(`EXPANDING ${duelMult}× WILD REEL! ${formatINR(waveShare)}`);
        } else {
          const matchCount = isOlympusOrSweet ? 6 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 3);
          while (hitIndices.size < matchCount) {
            hitIndices.add(Math.floor(Math.random() * TOTAL));
          }
          hitIndices.forEach((idx) => {
            board[idx] = {
              symbol: winSym,
              isGold: isSuperAceOrMahjong && Math.random() < 0.35,
              popping: true,
            };
          });

          let orbBonus = 1;
          if (isOlympusOrSweet && outcome.tier === 'five_x_plus' && isLastWave) {
            const orbIdx = Array.from({ length: TOTAL }, (_, i) => i).find((i) => !hitIndices.has(i));
            if (orbIdx !== undefined) {
              orbBonus = 6;
              board[orbIdx] = { symbol: '🔮', orbMult: orbBonus, popping: true };
            }
          }

          setStatusText(
            orbBonus > 1
              ? `Cascade #${waveIdx + 1} (${comboMult}×) + ${orbBonus}× Orb! ${formatINR(waveShare)}`
              : `Cascade #${waveIdx + 1} · ${matchCount}× ${winSym} (${comboMult}×) ${formatINR(waveShare)}`
          );
        }

        setSpinKey((k) => k + 1);
        setComboIndex(Math.min(waveIdx, COMBO_STEPS.length - 1));
        setTiles(board);
        setRunningWin(waveShare);
        casinoAudio.playReelStop(Math.min(waveIdx, 3));
        casinoAudio.playPegTick(1 + waveIdx * 0.16);

        if (waveIdx + 1 < waveCount) {
          schedule(() => executeWave(waveIdx + 1), stepMs + 140);
        } else {
          schedule(async () => {
            if (!mountedRef.current) return;
            setLastWin(finalTargetWin);
            setStatusText(
              `${waveCount} Cascade${waveCount > 1 ? 's' : ''} Complete · Won ${formatINR(finalTargetWin)}!`
            );
            casinoAudio.playWinFanfare();
            try {
              const settled = await arcadePayout(
                game.id,
                game.name,
                bet,
                finalTargetWin,
                `${waveCount}× Cascade Combo (${COMBO_STEPS[Math.min(waveIdx, COMBO_STEPS.length - 1)]}×)`,
                { returnStakeOnWin: true }
              );
              if (mountedRef.current) onWalletUpdated(settled);
            } catch (err) {
              if (mountedRef.current) {
                setError(err instanceof Error ? err.message : 'Unable to credit cascade win.');
              }
            } finally {
              if (mountedRef.current) {
                setSpinning(false);
                if (autoSpinRef.current) {
                  schedule(() => {
                    if (mountedRef.current && autoSpinRef.current) void handleSpin();
                  }, turbo ? 520 : 1000);
                }
              }
            }
          }, stepMs);
        }
      };

      schedule(() => executeWave(0), turbo ? 260 : 520);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Insufficient balance.');
        setSpinning(false);
        setAutoSpin(false);
      }
    }
  }, [
    bet,
    game.id,
    game.name,
    isDuelWild,
    isOlympusOrSweet,
    isSuperAceOrMahjong,
    makeRandomBoard,
    onWalletUpdated,
    schedule,
    spinning,
    symbols,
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
        {/* Combo Multiplier Trail */}
        <div className="rounded-2xl bg-[#0D1B38] border border-blue-900/60 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-blue-200 flex items-center gap-1.5 shrink-0">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>COMBO</span>
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {COMBO_STEPS.map((mult, idx) => (
              <span
                key={mult}
                className={`px-2.5 py-1 rounded-lg text-xs font-black font-mono-num transition-all ${
                  comboIndex === idx && (spinning || lastWin > 0)
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 scale-105 shadow'
                    : idx < comboIndex && (spinning || lastWin > 0)
                    ? 'bg-blue-600/40 text-sky-200'
                    : 'bg-[#071126] text-slate-400'
                }`}
              >
                {mult}×
              </span>
            ))}
          </div>
          <span className="text-xs font-black font-mono-num text-emerald-300 shrink-0">
            {formatINR(spinning ? runningWin : lastWin)}
          </span>
        </div>

        {/* 5x4 Tumbling Reel Cabinet */}
        <div className="rounded-3xl bg-[#0D1B38] border border-blue-800/60 overflow-hidden shadow-2xl">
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
                <p className="text-[11px] text-blue-100/80 truncate">
                  {isOlympusOrSweet
                    ? 'Scatter Pays · Tumbling Multiplier Orbs'
                    : isDuelWild
                    ? 'Expanding Duel Wild Reels · High Volatility'
                    : '5×4 Cascading Reels · Combo Multipliers'}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-extrabold text-amber-300 font-mono-num shrink-0">
              {game.providerBadge}
            </span>
          </div>

          <div className="p-3 sm:p-4 bg-gradient-to-b from-[#08152E] via-[#0B1C3D] to-[#071126] space-y-3">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {tiles.map((tile, idx) => {
                const col = idx % COLS;
                return (
                  <motion.div
                    key={`${spinKey}-${idx}`}
                    initial={{ y: -18, opacity: 0.45 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: turbo ? 0.16 : 0.28, delay: col * 0.04 }}
                    className={`aspect-square rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center relative transition-all ${
                      tile.isWild
                        ? 'bg-gradient-to-b from-amber-400/35 to-orange-600/35 border-amber-300 ring-2 ring-amber-400/70'
                        : tile.orbMult
                        ? 'bg-gradient-to-b from-sky-500/35 to-indigo-700/40 border-sky-300 ring-2 ring-sky-400/70'
                        : tile.popping
                        ? 'bg-blue-500/30 border-amber-400 ring-2 ring-amber-400/60 scale-[1.03]'
                        : tile.isGold
                        ? 'bg-gradient-to-b from-amber-900/40 to-[#112247] border-amber-500/50'
                        : 'bg-gradient-to-b from-[#132954] to-[#08152E] border-blue-800/55'
                    }`}
                  >
                    <span className="text-xl sm:text-3xl leading-none">{tile.symbol}</span>
                    {tile.duelMult && (
                      <span className="text-[10px] font-black font-mono-num text-amber-200 mt-0.5 leading-none">
                        WILD {tile.duelMult}×
                      </span>
                    )}
                    {tile.orbMult && (
                      <span className="text-[10px] font-black font-mono-num text-sky-200 mt-0.5 leading-none">
                        {tile.orbMult}×
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#071126] border border-blue-900/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                <span className={`truncate ${lastWin > 0 || runningWin > 0 ? 'font-bold text-emerald-300' : 'text-slate-300'}`}>
                  {statusText}
                </span>
              </div>
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">5×4 Grid</span>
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
            <span className="text-xs font-semibold text-slate-300">Cascade Controls</span>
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
            <span>{spinning ? 'CASCADING...' : `SPIN · ${formatINR(bet)}`}</span>
          </button>
        </div>
      </div>
    </ArcadeShell>
  );
};
