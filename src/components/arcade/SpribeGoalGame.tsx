import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Play, Repeat, Shuffle } from 'lucide-react';
import { casinoAudio } from '../../lib/casinoAudio';
import type { WalletSummary } from '../../types';
import { ArcadeShell, arcadePayout, arcadeWager } from './ArcadeShell';
import {
  SpribeBetPill,
  SpribeBottomBar,
  SpribeMenuModal,
  SpribeRulesModal,
  type SpribeHistoryEntry,
} from './SpribeSharedUi';

interface SpribeGoalGameProps {
  gameId: string;
  gameName: string;
  wallet: WalletSummary;
  onlinePlayers: number;
  winRatio: number;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onWalletUpdated: (w: WalletSummary) => void;
}

type FieldSize = 'small' | 'medium' | 'big';

interface FieldSpec {
  label: string;
  rows: number;
  cols: number;
  multipliers: number[];
}

// Exact Spribe Goal multipliers from Screenshots 010220 (max 9.03x), 010229 (1.29x), 010247 (5.45x), 010253 (7.26x)
const FIELD_SPECS: Record<FieldSize, FieldSpec> = {
  small: {
    label: 'Small (3×4)',
    rows: 3,
    cols: 4,
    multipliers: [1.45, 2.18, 3.27, 4.9],
  },
  medium: {
    label: 'Medium (4×7)',
    rows: 4,
    cols: 7,
    multipliers: [1.29, 1.72, 2.29, 3.06, 4.08, 5.45, 7.26],
  },
  big: {
    label: 'Big (5×10)',
    rows: 5,
    cols: 10,
    multipliers: [1.21, 1.51, 1.89, 2.36, 2.95, 3.69, 4.61, 5.77, 7.21, 9.03],
  },
};

const BombSvg: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-7 h-7 drop-shadow">
    <circle cx="19" cy="24" r="11" fill="#111827" />
    <ellipse cx="15" cy="20" rx="3.5" ry="2.2" fill="#4b5563" transform="rotate(-30 15 20)" />
    <rect x="16" y="10" width="6" height="4" rx="1" fill="#1f2937" />
    <path d="M19 10 C20 5, 26 5, 29 8" fill="none" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="29" cy="8" r="2.2" fill="#f59e0b" />
  </svg>
);

const SoccerBallSvg: React.FC = () => (
  <svg viewBox="0 0 40 40" className="w-7 h-7 drop-shadow">
    <circle cx="20" cy="20" r="14" fill="#ffffff" stroke="#1e293b" strokeWidth="1.8" />
    <polygon points="20,12 26,17 24,24 16,24 14,17" fill="#1e293b" />
    <polygon points="20,6 24,10 16,10" fill="#1e293b" />
    <polygon points="32,16 30,22 26,17" fill="#1e293b" />
    <polygon points="8,16 10,22 14,17" fill="#1e293b" />
    <polygon points="13,31 16,25 20,29" fill="#1e293b" />
    <polygon points="27,31 24,25 20,29" fill="#1e293b" />
  </svg>
);

export const SpribeGoalGame: React.FC<SpribeGoalGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [fieldSize, setFieldSize] = useState<FieldSize>('medium');
  const [showFieldMenu, setShowFieldMenu] = useState<boolean>(false);
  const [bet, setBet] = useState<number>(10);
  const [roundActive, setRoundActive] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [autoGame, setAutoGame] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [winToast, setWinToast] = useState<number | null>(null);
  const [history, setHistory] = useState<SpribeHistoryEntry[]>([]);

  // Per-column bomb row index (length === spec.cols)
  const [bombs, setBombs] = useState<number[]>([]);
  // Chosen safe row index for each cleared column (length === activeCol)
  const [safeChoices, setSafeChoices] = useState<number[]>([]);
  // Hit bomb coordinate if busted
  const [explodedAt, setExplodedAt] = useState<{ col: number; row: number } | null>(null);
  const [revealAll, setRevealAll] = useState<boolean>(false);

  const activeBetRef = useRef<number>(10);
  const spec = FIELD_SPECS[fieldSize];
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  const clearedCols = safeChoices.length;
  const currentMult = clearedCols > 0 ? spec.multipliers[clearedCols - 1] : 0;
  const nextMult = spec.multipliers[Math.min(clearedCols, spec.cols - 1)];
  const currentCashout = Math.round(activeBetRef.current * currentMult * 100) / 100;

  const playSfx = useCallback(
    (fn: () => void) => {
      if (!muted) fn();
    },
    [muted]
  );

  const changeField = (next: FieldSize) => {
    if (roundActive || busy) return;
    setFieldSize(next);
    setShowFieldMenu(false);
    setBombs([]);
    setSafeChoices([]);
    setExplodedAt(null);
    setRevealAll(false);
  };

  const startRound = useCallback(async () => {
    if (roundActive || busy) return;
    casinoAudio.unlock();
    setErrorMsg(null);
    setWinToast(null);

    if (playable < bet) {
      setAutoGame(false);
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }

    setBusy(true);
    playSfx(() => casinoAudio.playButtonClick());

    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      onWalletUpdated(updated);
      activeBetRef.current = bet;
      const newBombs = Array.from({ length: spec.cols }, () =>
        Math.floor(Math.random() * spec.rows)
      );
      setBombs(newBombs);
      setSafeChoices([]);
      setExplodedAt(null);
      setRevealAll(false);
      setRoundActive(true);
    } catch (err) {
      setAutoGame(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start round.');
    } finally {
      setBusy(false);
    }
  }, [bet, busy, gameId, gameName, onWalletUpdated, playSfx, playable, roundActive, spec.cols, spec.rows]);

  const settleRound = useCallback(
    async (payout: number, detail: string) => {
      const stake = activeBetRef.current;
      try {
        const updated = await arcadePayout(gameId, gameName, stake, payout, detail);
        onWalletUpdated(updated);
      } catch {
        // non-fatal
      }
      setHistory((prev) => [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          bet: stake,
          win: payout,
          detail,
        },
        ...prev.slice(0, 19),
      ]);
      if (payout > 0) {
        setWinToast(payout);
        window.setTimeout(() => setWinToast(null), 2600);
      }
    },
    [gameId, gameName, onWalletUpdated]
  );

  const pickTile = useCallback(
    async (col: number, row: number) => {
      if (!roundActive || busy || col !== safeChoices.length) return;
      setBusy(true);

      const isBomb = bombs[col] === row;
      if (isBomb) {
        setExplodedAt({ col, row });
        setRevealAll(true);
        setRoundActive(false);
        playSfx(() => casinoAudio.playLossThud());
        await settleRound(0, `Goal · Mine hit on step ${col + 1}`);
        setBusy(false);
        return;
      }

      const nextChoices = [...safeChoices, row];
      setSafeChoices(nextChoices);
      playSfx(() => casinoAudio.playPegTick(1.2 + nextChoices.length * 0.08));

      // Cleared final column -> automatic full GOAL win!
      if (nextChoices.length === spec.cols) {
        const winMult = spec.multipliers[spec.cols - 1];
        const payout = Math.round(activeBetRef.current * winMult * 100) / 100;
        setRevealAll(true);
        setRoundActive(false);
        playSfx(() => casinoAudio.playWinFanfare());
        await settleRound(payout, `Goal · Cleared field (${winMult.toFixed(2)}x)`);
      }

      setBusy(false);
    },
    [bombs, busy, playSfx, roundActive, safeChoices, settleRound, spec.cols, spec.multipliers]
  );

  const handleCashOut = async () => {
    if (!roundActive || busy || clearedCols === 0) return;
    setBusy(true);
    const payout = currentCashout;
    setRevealAll(true);
    setRoundActive(false);
    playSfx(() => casinoAudio.playCashout());
    await settleRound(payout, `Goal · Cashout step ${clearedCols} (${currentMult.toFixed(2)}x)`);
    setBusy(false);
  };

  const handleRandomPick = () => {
    if (!roundActive || busy) return;
    const col = safeChoices.length;
    const r = Math.floor(Math.random() * spec.rows);
    void pickTile(col, r);
  };

  // Optional Auto Game stepping (advances 2 columns then cashes out, repeating cleanly)
  useEffect(() => {
    if (!autoGame || busy) return;
    const id = window.setTimeout(() => {
      if (!roundActive) {
        void startRound();
      } else if (safeChoices.length >= 2) {
        void handleCashOut();
      } else {
        const col = safeChoices.length;
        const r = Math.floor(Math.random() * spec.rows);
        void pickTile(col, r);
      }
    }, 620);
    return () => window.clearTimeout(id);
  }, [autoGame, busy, pickTile, roundActive, safeChoices.length, spec.rows, startRound]);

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#254913] via-[#3a750a] to-[#529e04]">
        {/* TOP STRIP: Field Selector Dropdown + Next Multiplier Pill (Exact Screenshot 010229) */}
        <div className="relative shrink-0 px-2.5 pt-2 pb-1 flex items-center justify-between">
          <div className="relative">
            <button
              type="button"
              disabled={roundActive || busy}
              onClick={() => setShowFieldMenu((v) => !v)}
              className="px-3 py-1 rounded-full bg-black/35 border border-white/25 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-60"
            >
              <span>Field:</span>
              <span className="inline-flex gap-0.5">
                <span className="w-2 h-2 bg-white/90 rounded-[1px]" />
                <span className="w-2 h-2 bg-white/90 rounded-[1px]" />
                {fieldSize === 'big' && <span className="w-2 h-2 bg-white/90 rounded-[1px]" />}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {showFieldMenu && !roundActive && (
              <div className="absolute left-0 top-full mt-1.5 z-30 w-40 rounded-xl bg-[#1b2e10] border border-white/20 shadow-xl overflow-hidden">
                {(['small', 'medium', 'big'] as FieldSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => changeField(sz)}
                    className={`w-full px-3 py-2 text-left text-xs font-bold flex items-center justify-between ${
                      fieldSize === sz ? 'bg-lime-500/25 text-lime-200' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    <span>{FIELD_SPECS[sz].label}</span>
                    <span className="text-[10px] font-mono-num text-amber-300">
                      {FIELD_SPECS[sz].multipliers[FIELD_SPECS[sz].cols - 1]}x
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="px-3.5 py-1 rounded-full bg-[#f59e0b] text-slate-950 text-xs font-black font-mono-num shadow">
            Next: {nextMult.toFixed(2)}x
          </span>
        </div>

        {/* CENTER FOOTBALL PITCH GRID (Horizontal Left -> Right Columns!) */}
        <div className="flex-1 flex flex-col items-center justify-center px-2.5 py-2">
          <div
            className="grid gap-1.5 w-full"
            style={{
              gridTemplateColumns: `repeat(${spec.cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: spec.rows }).map((_, rIdx) =>
              Array.from({ length: spec.cols }).map((__, cIdx) => {
                const isActiveCol = roundActive && cIdx === clearedCols;
                const isClearedCol = cIdx < clearedCols;
                const isSafeChosen = isClearedCol && safeChoices[cIdx] === rIdx;
                const isBallHere = isSafeChosen && cIdx === clearedCols - 1;
                const isBombHere = bombs[cIdx] === rIdx;
                const showBomb = (isClearedCol || revealAll) && isBombHere;
                const isExploded = explodedAt?.col === cIdx && explodedAt?.row === rIdx;

                return (
                  <button
                    key={`${cIdx}-${rIdx}`}
                    type="button"
                    disabled={!isActiveCol || busy}
                    onClick={() => void pickTile(cIdx, rIdx)}
                    className={`aspect-square rounded-[5px] border flex items-center justify-center transition-all duration-150 ${
                      isExploded
                        ? 'bg-rose-500 border-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.85)] scale-105'
                        : isActiveCol
                        ? 'bg-[#f4f7f1] border-white shadow-[0_3px_10px_rgba(0,0,0,0.28)] hover:scale-[1.04] active:scale-95 cursor-pointer'
                        : 'bg-[#94b87c]/75 border-white/65'
                    }`}
                  >
                    {isBallHere ? (
                      <SoccerBallSvg />
                    ) : isSafeChosen ? (
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
                    ) : showBomb ? (
                      <BombSvg />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* SUB-CONTROLS: RANDOM + AUTO GAME (Exact Screenshot 010229) */}
        <div className="shrink-0 px-3 pb-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!roundActive || busy}
            onClick={handleRandomPick}
            className="h-9 rounded-full bg-black/25 hover:bg-black/35 border border-white/25 text-white text-xs font-black tracking-wider uppercase flex items-center justify-center gap-1.5 disabled:opacity-45 active:scale-95 transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>RANDOM</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoGame((a) => !a)}
            className="h-9 px-3 rounded-full bg-black/25 border border-white/20 text-white text-xs font-bold flex items-center justify-between"
          >
            <span className="flex items-center gap-1.5">
              <Repeat className="w-3.5 h-3.5 text-lime-200" />
              <span>Auto Game</span>
            </span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                autoGame ? 'bg-lime-400' : 'bg-white/25'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  autoGame ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        {/* BOTTOM BET / CASHOUT PANEL */}
        <div className="shrink-0 px-3 pt-2.5 pb-2 bg-black/25 border-t border-white/15 space-y-2">
          {errorMsg && (
            <div className="rounded-lg bg-rose-950/85 border border-rose-400/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-center gap-2.5 max-w-[290px] mx-auto">
            <button
              type="button"
              onClick={() => setAutoGame((a) => !a)}
              aria-label="Toggle Auto Play"
              className={`w-11 h-11 shrink-0 rounded-full border-2 border-black/65 flex items-center justify-center text-white shadow-md active:scale-95 transition ${
                autoGame
                  ? 'bg-gradient-to-b from-amber-400 to-orange-600'
                  : 'bg-gradient-to-b from-[#1d7ce0] to-[#0a4ca0]'
              }`}
            >
              <Repeat className="w-5 h-5" />
            </button>

            {!roundActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startRound()}
                className="flex-1 h-11 rounded-full bg-gradient-to-b from-[#4da300] to-[#2e6b00] border-2 border-black/75 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)] text-white font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-55 transition"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>BET</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || clearedCols === 0}
                onClick={() => void handleCashOut()}
                className="flex-1 h-11 rounded-full bg-gradient-to-b from-[#d89e4b] to-[#a86e24] border-2 border-black/75 shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)] text-white font-black text-xs tracking-wider uppercase flex flex-col items-center justify-center leading-tight active:scale-[0.98] disabled:opacity-55 transition"
              >
                <span>CASH OUT</span>
                <span className="px-2.5 py-[1px] mt-0.5 rounded-full bg-black/35 font-mono-num text-[11px]">
                  {clearedCols > 0 ? `${currentCashout.toFixed(2)} INR` : 'SELECT TILE'}
                </span>
              </button>
            )}
          </div>

          <SpribeBetPill
            bet={bet}
            disabled={roundActive || busy}
            themeBgClass="bg-[#346909]/90"
            themeBorderClass="border-black/25"
            onChangeBet={setBet}
            muted={muted}
          />
        </div>

        <SpribeBottomBar
          gameLabel="GOAL"
          balance={playable}
          lastWinToast={winToast}
          pillBgClass="bg-[#2c5e08]"
          onOpenRules={() => setShowRules(true)}
          onOpenMenu={() => setShowMenu(true)}
        />

        <SpribeRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          spec={{
            title: 'GOAL',
            accentColor: '#22c55e',
            icon: <span className="text-xl">⚽</span>,
            hasAutoPlay: true,
            introBullets: [
              'Go through the football field left-to-right and avoid hidden mines. With each revealed column, payout multiplier increases;',
              'Tiles can be revealed by tapping a glowing tile in the active column or clicking the "RANDOM" button;',
              'Player can cash out winnings at any time by clicking the "Cash Out" button;',
              'Field size can be adjusted from the top-left dropdown (Small 3×4, Medium 4×7, Big 5×10) up to 9.03x max multiplier!',
            ],
          }}
        />

        <SpribeMenuModal
          open={showMenu}
          muted={muted}
          history={history}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenRules={() => setShowRules(true)}
          onClose={() => setShowMenu(false)}
        />
      </div>
    </ArcadeShell>
  );
};
