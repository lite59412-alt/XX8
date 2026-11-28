import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Flame, Gauge, History, Repeat } from 'lucide-react';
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

interface SpribeHotlineGameProps {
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

type HotlineSegment = 'red' | 'black' | 'hot' | 'miss';
type HotlineChoice = 'red' | 'hot' | 'black';

const TILE_WIDTH = 56; // px
const TILE_GAP = 6; // px
const TILE_STRIDE = TILE_WIDTH + TILE_GAP;
const STRIP_LEN = 54;
const LAND_INDEX = 40;

function generateTileStrip(highRisk: boolean, forcedWinner?: HotlineSegment): HotlineSegment[] {
  const arr: HotlineSegment[] = [];
  for (let i = 0; i < STRIP_LEN; i++) {
    if (highRisk) {
      if (i % 17 === 7) arr.push('hot');
      else if (i % 4 === 0) arr.push('red');
      else if (i % 4 === 2) arr.push('black');
      else arr.push('miss');
    } else {
      if (i % 15 === 6) arr.push('hot');
      else arr.push(i % 2 === 0 ? 'red' : 'black');
    }
  }
  if (forcedWinner) {
    arr[LAND_INDEX] = forcedWinner;
  }
  return arr;
}

function rollHotlineOutcome(highRisk: boolean): HotlineSegment {
  const r = Math.random();
  if (!highRisk) {
    // Standard mode: RED X2 (48.4%), BLACK X2 (48.4%), HOT X32 (3.2%)
    if (r < 0.032) return 'hot';
    if (r < 0.516) return 'red';
    return 'black';
  }
  // High Risk Mode: RED X4.12 (23.5%), BLACK X4.12 (23.5%), HOT X64 (1.5%), MISS (51.5%)
  if (r < 0.015) return 'hot';
  if (r < 0.25) return 'red';
  if (r < 0.485) return 'black';
  return 'miss';
}

const HotlineTile: React.FC<{ seg: HotlineSegment; highlighted?: boolean }> = ({
  seg,
  highlighted = false,
}) => {
  const style =
    seg === 'red'
      ? 'bg-[#e11d48] border-[#fb7185]/40'
      : seg === 'black'
      ? 'bg-[#0f243d] border-[#335275]/50'
      : seg === 'hot'
      ? 'bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#d97706] border-[#fef08a]'
      : 'bg-[#1e3a6e] border-[#3b5d9c]/45';

  return (
    <div
      style={{ width: TILE_WIDTH, height: TILE_WIDTH }}
      className={`shrink-0 rounded-lg border-2 flex items-center justify-center shadow-md transition-all ${style} ${
        highlighted
          ? 'ring-[3px] ring-yellow-300 border-yellow-300 scale-105 shadow-[0_0_18px_rgba(250,204,21,0.75)]'
          : ''
      }`}
    >
      {seg === 'hot' ? (
        <Flame className="w-7 h-7 text-red-600 fill-red-500 drop-shadow" />
      ) : seg === 'miss' ? (
        <span className="w-3 h-3 rounded-full bg-blue-300/25" />
      ) : (
        <span
          className={`w-6 h-6 rounded-full ${
            seg === 'red' ? 'bg-[#ff4d72]' : 'bg-[#254466]'
          }`}
        />
      )}
    </div>
  );
};

export const SpribeHotlineGame: React.FC<SpribeHotlineGameProps> = ({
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
  const [highRisk, setHighRisk] = useState<boolean>(false);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [lastChoice, setLastChoice] = useState<HotlineChoice>('red');
  const [strip, setStrip] = useState<HotlineSegment[]>(() => generateTileStrip(false));
  const [trackOffset, setTrackOffset] = useState<number>(4 * TILE_STRIDE);
  const [transitioning, setTransitioning] = useState<boolean>(false);
  const [landedIndex, setLandedIndex] = useState<number | null>(4);
  const [recentDots, setRecentDots] = useState<HotlineSegment[]>([
    'red',
    'hot',
    'hot',
    'hot',
    'black',
  ]);
  const [showAllDots, setShowAllDots] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [winToast, setWinToast] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [history, setHistory] = useState<SpribeHistoryEntry[]>([]);

  const mountedRef = useRef(true);
  const spinningRef = useRef(false);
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

  const multRed = highRisk ? 4.12 : 2;
  const multHot = highRisk ? 64 : 32;
  const multBlack = highRisk ? 4.12 : 2;

  const spinForChoice = useCallback(
    async (choice: HotlineChoice) => {
      if (spinningRef.current) return;
      casinoAudio.unlock();
      setErrorMsg(null);
      setWinToast(null);
      setLastChoice(choice);

      if (playable < bet) {
        setAutoPlay(false);
        setErrorMsg('Insufficient balance. Tap Deposit to add funds.');
        playSfx(() => casinoAudio.playLossThud());
        return;
      }

      setSpinning(true);
      spinningRef.current = true;
      setLandedIndex(null);
      playSfx(() => casinoAudio.playButtonClick());

      try {
        const updated = await arcadeWager(gameId, gameName, bet);
        if (!mountedRef.current) return;
        onWalletUpdated(updated);
      } catch (err) {
        if (mountedRef.current) {
          setAutoPlay(false);
          setErrorMsg(err instanceof Error ? err.message : 'Unable to place bet.');
          setSpinning(false);
          spinningRef.current = false;
        }
        return;
      }

      const outcome = rollHotlineOutcome(highRisk);
      const nextStrip = generateTileStrip(highRisk, outcome);
      setTransitioning(false);
      setStrip(nextStrip);
      setTrackOffset(3 * TILE_STRIDE);

      // Force browser layout frame before gliding smoothly to LAND_INDEX
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => resolve());
        });
      });
      if (!mountedRef.current) return;

      setTransitioning(true);
      setTrackOffset(LAND_INDEX * TILE_STRIDE);

      // Subtle slot glide ticks
      const tickTimers: number[] = [];
      for (let i = 0; i < 8; i++) {
        tickTimers.push(
          window.setTimeout(() => {
            if (mountedRef.current) playSfx(() => casinoAudio.playPegTick(1.0 + i * 0.04));
          }, i * 180)
        );
      }

      await new Promise<void>((r) => window.setTimeout(r, 1780));
      tickTimers.forEach((t) => window.clearTimeout(t));
      if (!mountedRef.current) return;

      setLandedIndex(LAND_INDEX);
      setRecentDots((prev) => [outcome, ...prev.slice(0, 19)]);

      const won = outcome === choice;
      const mult = choice === 'hot' ? multHot : choice === 'red' ? multRed : multBlack;
      const payout = won ? Math.round(bet * mult * 100) / 100 : 0;

      try {
        const updated = await arcadePayout(
          gameId,
          gameName,
          bet,
          payout,
          `Hotline ${choice.toUpperCase()} vs ${outcome.toUpperCase()}`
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
          detail: `Hotline · Pick ${choice.toUpperCase()} → ${outcome.toUpperCase()}`,
        },
        ...prev.slice(0, 19),
      ]);

      if (won) {
        setWinToast(payout);
        playSfx(() => (choice === 'hot' ? casinoAudio.playWinFanfare() : casinoAudio.playCashout()));
        window.setTimeout(() => {
          if (mountedRef.current) setWinToast(null);
        }, 2200);
      } else {
        playSfx(() => casinoAudio.playLossThud());
      }

      setSpinning(false);
      spinningRef.current = false;
    },
    [bet, gameId, gameName, highRisk, multBlack, multHot, multRed, onWalletUpdated, playSfx, playable]
  );

  useEffect(() => {
    if (!autoPlay || spinning) return;
    const id = window.setTimeout(() => {
      if (mountedRef.current && !spinningRef.current) {
        void spinForChoice(lastChoice);
      }
    }, 650);
    return () => window.clearTimeout(id);
  }, [autoPlay, lastChoice, spinForChoice, spinning]);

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
      <div className="relative flex-1 flex flex-col justify-between max-w-md w-full mx-auto overflow-hidden select-none bg-gradient-to-b from-[#23438f] via-[#1c48ab] to-[#0f41c2]">
        {/* TOP HISTORY DOTS BAR (Exact Screenshot 010406) */}
        <div className="shrink-0 px-2.5 py-2 bg-black/20 border-b border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {recentDots.slice(0, showAllDots ? 18 : 8).map((d, idx) => (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full shrink-0 border border-black/30 shadow-sm ${
                    d === 'red'
                      ? 'bg-[#e11d48]'
                      : d === 'hot'
                      ? 'bg-[#f59e0b]'
                      : d === 'black'
                      ? 'bg-[#0b192c]'
                      : 'bg-slate-400/50'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAllDots((v) => !v)}
              aria-label="Toggle Results History"
              className="px-2 py-1 rounded-full bg-[#153985] border border-white/25 text-white flex items-center gap-1 shrink-0"
            >
              <History className="w-3.5 h-3.5" />
              <ChevronDown className={`w-3 h-3 transition-transform ${showAllDots ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* CENTER HORIZONTAL SLIDING TILE TRACK (Exact Screenshot 010406) */}
        <div className="flex-1 flex flex-col items-center justify-center px-2.5 gap-4">
          <div className="relative w-full h-[142px] rounded-xl bg-[#102d6b]/85 border border-white/15 shadow-inner overflow-hidden">
            {/* Subtle vertical center sightline aligned with top & bottom arrows */}
            <div className="pointer-events-none absolute inset-y-2 left-1/2 -translate-x-1/2 z-10 w-[2px] bg-white/30" />

            {/* Subtle left/right edge fade */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#102d6b] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#102d6b] to-transparent z-10" />

            {/* Top Center White Pointer Triangle */}
            <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[12px] border-l-transparent border-r-transparent border-t-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]" />
            {/* Bottom Center White Pointer Triangle */}
            <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-30 w-0 h-0 border-l-[10px] border-r-[10px] border-b-[12px] border-l-transparent border-r-transparent border-b-white drop-shadow-[0_-2px_4px_rgba(0,0,0,0.65)]" />

            {/* Sliding Tiles Track — anchored at parent's exact horizontal center (left-1/2) */}
            <div
              className="absolute left-1/2 top-1/2 z-20 flex items-center will-change-transform"
              style={{
                gap: `${TILE_GAP}px`,
                transform: `translate3d(${-(trackOffset + TILE_WIDTH / 2)}px, -50%, 0)`,
                transition: transitioning
                  ? 'transform 1.72s cubic-bezier(0.12, 0.85, 0.18, 1)'
                  : 'none',
              }}
            >
              {strip.map((seg, i) => (
                <HotlineTile key={i} seg={seg} highlighted={landedIndex === i} />
              ))}
            </div>
          </div>

          {/* Crisp Landed Color Indicator Pill so player clearly sees what color stopped under the arrow */}
          <div className="h-7 flex items-center justify-center">
            {spinning ? (
              <span className="px-3.5 py-1 rounded-full bg-black/30 border border-white/15 text-[11px] font-bold tracking-wider text-blue-100/80 uppercase">
                Spinning...
              </span>
            ) : landedIndex !== null && strip[landedIndex] ? (
              (() => {
                const seg = strip[landedIndex];
                const label =
                  seg === 'red'
                    ? 'RED'
                    : seg === 'black'
                    ? 'BLACK'
                    : seg === 'hot'
                    ? 'HOT 🔥'
                    : 'MISS';
                const dotCls =
                  seg === 'red'
                    ? 'bg-[#e11d48]'
                    : seg === 'black'
                    ? 'bg-[#0f243d] ring-1 ring-slate-400/60'
                    : seg === 'hot'
                    ? 'bg-[#f59e0b]'
                    : 'bg-slate-400/70';
                return (
                  <div className="px-3.5 py-1 rounded-full bg-black/35 border border-white/20 flex items-center gap-2 shadow">
                    <span className={`w-3 h-3 rounded-full ${dotCls}`} />
                    <span className="text-[11px] font-black tracking-wider text-white uppercase">
                      Result: {label}
                    </span>
                  </div>
                );
              })()
            ) : null}
          </div>
        </div>

        {/* HIGH RISK MODE TOGGLE PILL (Exact Screenshot 010406) */}
        <div className="shrink-0 pb-2.5 flex justify-center">
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              playSfx(() => casinoAudio.playButtonClick());
              const next = !highRisk;
              setHighRisk(next);
              setStrip(generateTileStrip(next));
              setLandedIndex(4);
              setTransitioning(false);
              setTrackOffset(4 * TILE_STRIDE);
            }}
            className="px-3.5 py-1.5 rounded-full bg-black/30 border border-white/15 flex items-center gap-2.5 text-xs font-semibold text-white disabled:opacity-55"
          >
            <Gauge className={`w-4 h-4 ${highRisk ? 'text-rose-400' : 'text-rose-500/80'}`} />
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                highRisk ? 'bg-rose-500' : 'bg-white/25'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  highRisk ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
            <span>High risk mode</span>
          </button>
        </div>

        {/* BOTTOM BET BUTTONS: AUTO | RED | HOT | BLACK (Exact Screenshot 010406) */}
        <div className="shrink-0 px-3 pt-2.5 pb-2 bg-black/25 border-t border-white/15 space-y-2">
          {errorMsg && (
            <div className="rounded-lg bg-rose-950/85 border border-rose-400/60 px-2.5 py-1 text-[11px] font-bold text-rose-200 text-center">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-center gap-2">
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
              disabled={spinning}
              onClick={() => void spinForChoice('red')}
              className="flex-1 h-11 rounded-2xl bg-gradient-to-b from-[#e11d48] to-[#9f092b] border-2 border-black/75 shadow-[0_4px_10px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)] text-white flex flex-col items-center justify-center leading-tight active:scale-95 disabled:opacity-55 transition"
            >
              <span className="text-[11px] font-black tracking-wide">RED</span>
              <span className="text-xs font-black font-mono-num">X{multRed}</span>
            </button>

            <button
              type="button"
              disabled={spinning}
              onClick={() => void spinForChoice('hot')}
              className="flex-1 h-11 rounded-2xl bg-gradient-to-b from-[#eab308] to-[#a16207] border-2 border-black/75 shadow-[0_4px_10px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)] text-white flex flex-col items-center justify-center leading-tight active:scale-95 disabled:opacity-55 transition"
            >
              <Flame className="w-3.5 h-3.5 text-red-600 fill-red-500 -mb-0.5" />
              <span className="text-xs font-black font-mono-num">X{multHot}</span>
            </button>

            <button
              type="button"
              disabled={spinning}
              onClick={() => void spinForChoice('black')}
              className="flex-1 h-11 rounded-2xl bg-gradient-to-b from-[#1e293b] to-[#020617] border-2 border-black/80 shadow-[0_4px_10px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.2)] text-white flex flex-col items-center justify-center leading-tight active:scale-95 disabled:opacity-55 transition"
            >
              <span className="text-[11px] font-black tracking-wide">BLACK</span>
              <span className="text-xs font-black font-mono-num">X{multBlack}</span>
            </button>
          </div>

          <SpribeBetPill
            bet={bet}
            disabled={spinning}
            themeBgClass="bg-[#1848a8]/90"
            themeBorderClass="border-white/20"
            onChangeBet={setBet}
            muted={muted}
          />
        </div>

        <SpribeBottomBar
          gameLabel="HOTLINE"
          balance={playable}
          lastWinToast={winToast}
          pillBgClass="bg-[#16429e]"
          onOpenRules={() => setShowRules(true)}
          onOpenMenu={() => setShowMenu(true)}
        />

        <SpribeRulesModal
          open={showRules}
          onClose={() => setShowRules(false)}
          spec={{
            title: 'HOTLINE',
            accentColor: '#3b82f6',
            icon: <Flame className="w-5 h-5" />,
            hasAutoPlay: true,
            introBullets: [
              'In Hotline, player can bet on Red, Black or Hot (Flame) segment of the line. He wins if he guesses the outcome;',
              'Player can increase overall multipliers and game risk by activating "High risk mode";',
              'Outcomes of previous rounds appear in the "Last results" bar at the top.',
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
