import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Repeat } from 'lucide-react';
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

interface SpribeKenoGameProps {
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

// Authentic Spribe 36-Ball Keno Paytable (10 balls drawn, exact 1-pick = 3.49x from Screenshot 010458!)
const KENO_PAYTABLE: Record<number, { hits: number; mult: number }[]> = {
  1: [{ hits: 1, mult: 3.49 }],
  2: [
    { hits: 1, mult: 1.45 },
    { hits: 2, mult: 8.2 },
  ],
  3: [
    { hits: 1, mult: 1.15 },
    { hits: 2, mult: 3.1 },
    { hits: 3, mult: 24 },
  ],
  4: [
    { hits: 2, mult: 1.9 },
    { hits: 3, mult: 8.5 },
    { hits: 4, mult: 55 },
  ],
  5: [
    { hits: 2, mult: 1.3 },
    { hits: 3, mult: 4.5 },
    { hits: 4, mult: 22 },
    { hits: 5, mult: 90 },
  ],
  6: [
    { hits: 2, mult: 1.2 },
    { hits: 3, mult: 2.8 },
    { hits: 4, mult: 11 },
    { hits: 5, mult: 48 },
    { hits: 6, mult: 100 },
  ],
  7: [
    { hits: 3, mult: 1.8 },
    { hits: 4, mult: 6.5 },
    { hits: 5, mult: 26 },
    { hits: 6, mult: 75 },
    { hits: 7, mult: 100 },
  ],
  8: [
    { hits: 3, mult: 1.2 },
    { hits: 4, mult: 4.2 },
    { hits: 5, mult: 15 },
    { hits: 6, mult: 55 },
    { hits: 7, mult: 90 },
    { hits: 8, mult: 100 },
  ],
  9: [
    { hits: 3, mult: 1.2 },
    { hits: 4, mult: 2.9 },
    { hits: 5, mult: 9.5 },
    { hits: 6, mult: 34 },
    { hits: 7, mult: 80 },
    { hits: 8, mult: 100 },
    { hits: 9, mult: 100 },
  ],
  10: [
    { hits: 3, mult: 1.15 },
    { hits: 4, mult: 2.1 },
    { hits: 5, mult: 6.5 },
    { hits: 6, mult: 22 },
    { hits: 7, mult: 60 },
    { hits: 8, mult: 90 },
    { hits: 9, mult: 100 },
    { hits: 10, mult: 100 },
  ],
};

const NUMBERS_36 = Array.from({ length: 36 }, (_, i) => i + 1);

function drawUnique10(): number[] {
  const pool = [...NUMBERS_36];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 10);
}

export const SpribeKenoGame: React.FC<SpribeKenoGameProps> = ({
  gameId,
  gameName,
  wallet,
  onlinePlayers,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onWalletUpdated,
}) => {
  const [bet, setBet] = useState<number>(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [drawn, setDrawn] = useState<Set<number>>(new Set());
  const [drawing, setDrawing] = useState<boolean>(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [lastHits, setLastHits] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [winToast, setWinToast] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [history, setHistory] = useState<SpribeHistoryEntry[]>([]);

  const mountedRef = useRef(true);
  const drawingRef = useRef(false);
  const playable = Math.round((wallet.availableBalance + wallet.bonusBalance) * 100) / 100;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const playSfx = useCallback(
    (fn: () => void) => {
      if (!muted) fn();
    },
    [muted]
  );

  const toggleNumber = (n: number) => {
    if (drawing) return;
    playSfx(() => casinoAudio.playPegTick(1.15));
    setDrawn(new Set());
    setLastHits(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(n)) {
        next.delete(n);
      } else if (next.size < 10) {
        next.add(n);
      }
      return next;
    });
  };

  const handleRandom = () => {
    if (drawing) return;
    playSfx(() => casinoAudio.playButtonClick());
    setDrawn(new Set());
    setLastHits(null);
    const count = selected.size > 0 ? selected.size : 5;
    const pool = drawUnique10().slice(0, count);
    setSelected(new Set(pool));
  };

  const handleClear = () => {
    if (drawing) return;
    playSfx(() => casinoAudio.playButtonClick());
    setSelected(new Set());
    setDrawn(new Set());
    setLastHits(null);
  };

  const runDraw = useCallback(async () => {
    if (drawingRef.current) return;
    if (selected.size === 0) {
      setErrorMsg('Pick 1 to 10 numbers first (or tap RANDOM).');
      return;
    }
    casinoAudio.unlock();
    setErrorMsg(null);
    setWinToast(null);

    if (playable < bet) {
      setAutoPlay(false);
      setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
      playSfx(() => casinoAudio.playLossThud());
      return;
    }

    setDrawing(true);
    drawingRef.current = true;
    setDrawn(new Set());
    setLastHits(null);
    playSfx(() => casinoAudio.playButtonClick());

    try {
      const updated = await arcadeWager(gameId, gameName, bet);
      if (!mountedRef.current) return;
      onWalletUpdated(updated);
    } catch (err) {
      if (mountedRef.current) {
        setAutoPlay(false);
        setErrorMsg(err instanceof Error ? err.message : 'Unable to start draw.');
        setDrawing(false);
        drawingRef.current = false;
      }
      return;
    }

    const winning10 = drawUnique10();
    const revealed = new Set<number>();

    for (let i = 0; i < winning10.length; i++) {
      if (!mountedRef.current) return;
      const num = winning10[i];
      revealed.add(num);
      setDrawn(new Set(revealed));
      const isMatch = selected.has(num);
      playSfx(() => casinoAudio.playPegTick(isMatch ? 1.55 : 1.05));
      await new Promise<void>((r) => window.setTimeout(r, 92));
    }

    if (!mountedRef.current) return;

    let hitCount = 0;
    selected.forEach((n) => {
      if (revealed.has(n)) hitCount++;
    });
    setLastHits(hitCount);

    const rows = KENO_PAYTABLE[selected.size] ?? [];
    const matchedTier = rows.find((r) => r.hits === hitCount);
    const mult = matchedTier ? matchedTier.mult : 0;
    const payout = Math.round(bet * mult * 100) / 100;

    try {
      const updated = await arcadePayout(
        gameId,
        gameName,
        bet,
        payout,
        `Keno · ${hitCount}/${selected.size} hits (${mult}x)`
      );
      if (mountedRef.current) onWalletUpdated(updated);
    } catch {
      // non-fatal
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
        bet,
        win: payout,
        detail: `Keno · ${hitCount}/${selected.size} hits (${mult}x)`,
      },
      ...prev.slice(0, 19),
    ]);

    if (payout > 0) {
      setWinToast(payout);
      playSfx(() => (mult >= 10 ? casinoAudio.playWinFanfare() : casinoAudio.playCashout()));
      window.setTimeout(() => {
        if (mountedRef.current) setWinToast(null);
      }, 2400);
    } else {
      playSfx(() => casinoAudio.playLossThud());
    }

    setDrawing(false);
    drawingRef.current = false;
  }, [bet, gameId, gameName, onWalletUpdated, playSfx, playable, selected]);

  useEffect(() => {
    if (!autoPlay || drawing) return;
    if (selected.size === 0) {
      setAutoPlay(false);
      return;
    }
    const id = window.setTimeout(() => {
      if (mountedRef.current && !drawingRef.current) {
        void runDraw();
      }
    }, 850);
    return () => window.clearTimeout(id);
  }, [autoPlay, drawing, runDraw, selected.size]);

  const paytableRows = selected.size > 0 ? KENO_PAYTABLE[selected.size] ?? [] : [];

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#8b0737] via-[#aa0841] to-[#940437]">
        {/* TOP BANNER (Exact Screenshot 010447) */}
        <div className="shrink-0 py-1.5 px-3 bg-black/25 border-b border-white/10 text-center">
          <span className="text-[11px] font-black tracking-wider uppercase text-emerald-400">
            {selected.size === 0
              ? 'PICK NUMBERS FOR START'
              : lastHits !== null
              ? `${lastHits} OF ${selected.size} NUMBERS HIT`
              : `${selected.size} / 10 NUMBERS SELECTED`}
          </span>
        </div>

        {/* CENTER 6x6 NUMBER GRID + RIGHT PAYTABLE BOX (Exact Screenshots 010447 & 010458) */}
        <div className="flex-1 flex items-center justify-center px-2.5 py-2 gap-2">
          {/* 6x6 Keno Balls Grid (1..36) */}
          <div className="flex-1 grid grid-cols-6 gap-1.5">
            {NUMBERS_36.map((num) => {
              const isSelected = selected.has(num);
              const isDrawn = drawn.has(num);
              const isHit = isSelected && isDrawn;

              return (
                <button
                  key={num}
                  type="button"
                  disabled={drawing}
                  onClick={() => toggleNumber(num)}
                  className={`aspect-square rounded-full flex items-center justify-center text-xs sm:text-sm font-black font-mono-num transition-all duration-150 active:scale-90 ${
                    isHit
                      ? 'bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#7a062f] border-2 border-yellow-100 shadow-[0_0_16px_rgba(250,204,21,0.9)] scale-105'
                      : isDrawn
                      ? 'bg-[#1f0610] text-white border-[2.5px] border-yellow-300 shadow-[0_0_10px_rgba(253,224,71,0.55)]'
                      : isSelected
                      ? 'bg-[#380b1d] text-yellow-200 border-[2.5px] border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                      : 'bg-gradient-to-b from-[#2b0916] to-[#130309] text-white/90 border border-black/60 shadow-[inset_0_1px_2px_rgba(255,255,255,0.2)] hover:border-white/40'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>

          {/* Right Translucent Ruby Paytable Column */}
          <div className="w-[74px] self-stretch max-h-[268px] my-auto rounded-lg bg-black/15 border border-white/20 px-1.5 py-2 flex flex-col justify-center gap-1.5 overflow-y-auto">
            {paytableRows.length === 0 ? (
              <span className="text-[9px] text-center text-white/45 font-semibold leading-tight">
                Select 1–10 balls
              </span>
            ) : (
              paytableRows.map((row) => {
                const isLit = lastHits === row.hits;
                return (
                  <div
                    key={row.hits}
                    className={`flex items-center justify-between gap-1 px-1 py-0.5 rounded-md transition ${
                      isLit ? 'bg-amber-400/20' : ''
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                        isLit
                          ? 'bg-amber-400 text-slate-950 shadow'
                          : 'bg-black/35 text-white/80'
                      }`}
                    >
                      {row.hits}
                    </span>
                    <span
                      className={`text-[10px] font-black font-mono-num ${
                        isLit ? 'text-yellow-300' : 'text-white/90'
                      }`}
                    >
                      {row.mult}x
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RANDOM / CLEAR PILL ROW (Exact Screenshot 010447) */}
        <div className="shrink-0 px-3 pb-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={drawing}
            onClick={handleRandom}
            className="h-9 rounded-full bg-[#b80c49]/75 hover:bg-[#c91152] border border-white/25 text-white text-xs font-black tracking-wider uppercase active:scale-95 disabled:opacity-45 transition shadow"
          >
            RANDOM
          </button>
          <button
            type="button"
            disabled={drawing || selected.size === 0}
            onClick={handleClear}
            className="h-9 rounded-full bg-[#b80c49]/75 hover:bg-[#c91152] border border-white/25 text-white text-xs font-black tracking-wider uppercase active:scale-95 disabled:opacity-45 transition shadow"
          >
            CLEAR
          </button>
        </div>

        {/* BOTTOM BET CONSOLE */}
        <div className="shrink-0 px-3 pt-2.5 pb-2 bg-black/25 border-t border-white/15 space-y-2">
          {errorMsg && (
            <div className="rounded-lg bg-black/70 border border-amber-400/60 px-2.5 py-1 text-[11px] font-bold text-amber-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-center gap-2.5 max-w-[290px] mx-auto">
            <button
              type="button"
              onClick={() => setAutoPlay((a) => !a)}
              aria-label="Auto Play"
              className={`w-11 h-11 shrink-0 rounded-full border-2 border-black/65 flex items-center justify-center text-white shadow active:scale-95 transition ${
                autoPlay
                  ? 'bg-gradient-to-b from-amber-400 to-orange-600'
                  : 'bg-gradient-to-b from-[#1a78eb] to-[#08469e]'
              }`}
            >
              <Repeat className="w-5 h-5" />
            </button>

            <button
              type="button"
              disabled={drawing || selected.size === 0}
              onClick={() => void runDraw()}
              className="flex-1 h-11 rounded-full bg-gradient-to-b from-[#4da300] to-[#2e6b00] border-2 border-black/75 shadow-[0_4px_12px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)] text-white font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 transition"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{drawing ? 'DRAWING...' : 'BET'}</span>
            </button>
          </div>

          <SpribeBetPill
            bet={bet}
            disabled={drawing}
            themeBgClass="bg-[#b50b47]/85"
            themeBorderClass="border-white/25"
            onChangeBet={setBet}
            muted={muted}
          />
        </div>

        <SpribeBottomBar
          gameLabel="KENO"
          balance={playable}
          lastWinToast={winToast}
          pillBgClass="bg-[#b50b47]"
          onOpenRules={() => setShowRules(true)}
          onOpenMenu={() => setShowMenu(true)}
        />

        <SpribeRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          spec={{
            title: 'KENO',
            accentColor: '#f43f5e',
            icon: <span className="text-xl font-black">🎱</span>,
            hasAutoPlay: true,
            introBullets: [
              'Pick between 1 and 10 numbers on the 36-number Keno board, or tap RANDOM for quick picks;',
              'Press BET to draw 10 random winning numbers from 1 to 36;',
              'Matched numbers turn glowing gold — payouts follow the live Paytable on the right (up to 100x)!',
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
